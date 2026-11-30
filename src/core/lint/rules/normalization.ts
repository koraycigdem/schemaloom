import { primaryKeyColumns, singularize } from '../../model/operations'
import type { Column } from '../../model/types'
import { entityOfKey, words } from '../names'
import { issue, type Issue, type Rule } from '../types'

/*
 * Normalization hints.
 *
 * Real 2NF/3NF analysis needs functional dependencies: knowledge of which
 * values determine which, which lives in the data and in the domain, not in
 * the schema. These rules can only read names, so they look for the naming
 * patterns that usually come with a violation and report them as hints, not
 * errors. A false alarm costs a glance; a missed one costs update anomalies.
 */

/**
 * 1NF: repeating groups. phone1, phone2, phone3 is a list stored as columns:
 * a fourth number needs a schema change, and "find this phone" must search
 * every column.
 */
export const repeatingGroups: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const groups = new Map<string, Column[]>()
    for (const c of t.columns) {
      const m = c.name.match(/^(.*?[A-Za-z])_?(\d+)$/)
      if (!m) continue
      const base = m[1].toLowerCase()
      groups.set(base, [...(groups.get(base) ?? []), c])
    }
    return [...groups.entries()]
      .filter(([, cols]) => cols.length >= 2)
      .map(([base, cols]) =>
        issue('repeating-group', {
          severity: 'hint',
          category: 'normalization',
          tableId: t.id,
          columnIds: cols.map((c) => c.id),
          message: `${cols.map((c) => `"${c.name}"`).join(', ')} look like a repeating group (1NF).`,
          why: `A list stored as numbered columns has a fixed length and is hard to search. Move "${base}" into its own table with one row per value and a foreign key back to "${t.name}".`,
        }),
      )
  })

/** 1NF: one column holding several values, e.g. tags = 'red,blue'. */
export const multiValuedColumns: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const cols = t.columns.filter((c) => {
      if (!['varchar', 'text', 'char'].includes(c.type.kind)) return false
      const w = words(c.name)
      const last = w.at(-1) ?? ''
      return ['list', 'csv', 'ids'].includes(last) || (w.length === 1 && last === 'tags')
    })
    if (cols.length === 0) return []
    return [
      issue('multi-valued-column', {
        severity: 'hint',
        category: 'normalization',
        tableId: t.id,
        columnIds: cols.map((c) => c.id),
        message: `${cols.map((c) => `"${c.name}"`).join(', ')} may store several values in one column (1NF).`,
        why: 'Comma-separated values cannot be indexed, joined or constrained by a foreign key. A separate table with one row per value can.',
      }),
    ]
  })

/**
 * 2NF: in a table with a composite primary key, a column that describes only
 * one part of the key. In enrollments(student_id, course_id), course_title
 * depends on course_id alone, so it repeats for every student in the course.
 */
export const partialDependency: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const pk = primaryKeyColumns(t)
    if (pk.length < 2) return []
    const out: Issue[] = []
    for (const key of pk) {
      const entity = entityOfKey(key.name)
      if (!entity) continue
      const dependents = t.columns.filter(
        (c) => !c.primaryKey && !entityOfKey(c.name) && words(c.name).join('_').startsWith(`${entity}_`),
      )
      if (dependents.length === 0) continue
      out.push(
        issue('partial-dependency', {
          severity: 'hint',
          category: 'normalization',
          tableId: t.id,
          columnIds: dependents.map((c) => c.id),
          message: `${dependents.map((c) => `"${c.name}"`).join(', ')} seem${dependents.length === 1 ? 's' : ''} to depend only on "${key.name}", part of the key (2NF).`,
          why: `Every non-key column should depend on the whole primary key. These values repeat on every row with the same ${key.name}; keep them once, in the table that ${key.name} refers to.`,
        }),
      )
    }
    return out
  })

/**
 * 3NF: a column that describes another entity than its table. In
 * orders(customer_id, customer_name), customer_name depends on customer_id,
 * not on the order, so renaming a customer means updating every order.
 */
export const transitiveDependency: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const pkIds = new Set(primaryKeyColumns(t).map((c) => c.id))
    // Only foreign keys that are not part of the key; those are the 2NF case.
    const fks = t.columns.filter((c) => !pkIds.has(c.id) && entityOfKey(c.name))
    const out: Issue[] = []
    for (const fk of fks) {
      const entity = entityOfKey(fk.name)!
      const dependents = t.columns.filter(
        (c) =>
          c !== fk &&
          !c.primaryKey &&
          !entityOfKey(c.name) &&
          words(c.name).join('_').startsWith(`${entity}_`),
      )
      if (dependents.length === 0) continue
      out.push(
        issue('transitive-dependency', {
          severity: 'hint',
          category: 'normalization',
          tableId: t.id,
          columnIds: dependents.map((c) => c.id),
          message: `${dependents.map((c) => `"${c.name}"`).join(', ')} seem${dependents.length === 1 ? 's' : ''} to describe the ${entity}, not the ${singularize(t.name)} (3NF).`,
          why: `These values depend on ${fk.name}, not on the primary key. Store them once in the ${entity} table and read them with a join; otherwise one change has to be made in many rows.`,
        }),
      )
    }
    return out
  })
