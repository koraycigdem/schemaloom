import {
  createJunctionTable,
  findTable,
  isIntegerKind,
  makeIdColumn,
  primaryKeyColumns,
} from '../../model/operations'
import type { Column, LogicalType, Schema } from '../../model/types'
import { issue, type Rule } from '../types'

/** A table with no columns cannot be created; the generator skips it. */
export const emptyTable: Rule = (schema) =>
  schema.tables
    .filter((t) => t.columns.length === 0)
    .map((t) =>
      issue('empty-table', {
        severity: 'error',
        category: 'integrity',
        tableId: t.id,
        columnIds: [],
        message: `"${t.name}" has no columns.`,
        why: 'A table needs at least one column, so it is left out of the generated SQL.',
      }),
    )

/** Names must be unique (case-insensitively, as databases compare them) and non-empty. */
export const duplicateNames: Rule = (schema) => {
  const out = []
  const seen = new Map<string, string>()
  for (const t of schema.tables) {
    const key = t.name.trim().toLowerCase()
    if (!key) {
      out.push(
        issue('empty-name', {
          severity: 'error',
          category: 'integrity',
          tableId: t.id,
          columnIds: [],
          message: 'A table has no name.',
          why: 'Every table needs a name to be created.',
        }),
      )
    } else if (seen.has(key)) {
      out.push(
        issue('duplicate-table', {
          severity: 'error',
          category: 'integrity',
          tableId: t.id,
          columnIds: [],
          message: `Two tables are named "${t.name}".`,
          why: 'Table names must be unique; the second CREATE TABLE would fail.',
        }),
      )
    } else {
      seen.set(key, t.id)
    }

    const columns = new Map<string, Column[]>()
    for (const c of t.columns) {
      const k = c.name.trim().toLowerCase()
      columns.set(k, [...(columns.get(k) ?? []), c])
    }
    for (const [k, cols] of columns) {
      if (!k) {
        out.push(
          issue('empty-name', {
            severity: 'error',
            category: 'integrity',
            tableId: t.id,
            columnIds: cols.map((c) => c.id),
            message: `"${t.name}" has a column with no name.`,
            why: 'Every column needs a name to be created.',
          }),
        )
      } else if (cols.length > 1) {
        out.push(
          issue('duplicate-column', {
            severity: 'error',
            category: 'integrity',
            tableId: t.id,
            columnIds: cols.map((c) => c.id),
            message: `"${t.name}" has ${cols.length} columns named "${cols[0].name}".`,
            why: 'Column names must be unique within a table; CREATE TABLE would fail.',
          }),
        )
      }
    }
  }
  return out
}

export const missingPrimaryKey: Rule = (schema) =>
  schema.tables
    .filter((t) => t.columns.length > 0 && primaryKeyColumns(t).length === 0)
    .map((t) => {
      const idColumn = t.columns.find((c) => c.name.toLowerCase() === 'id')
      return issue('missing-primary-key', {
        severity: 'warning',
        category: 'integrity',
        tableId: t.id,
        columnIds: idColumn ? [idColumn.id] : [],
        message: `"${t.name}" has no primary key.`,
        why: 'Without one, two rows can be identical, a single row cannot be updated or deleted reliably, and no foreign key can point at this table.',
        fix: {
          label: idColumn ? 'Make "id" the primary key' : 'Add an id primary key',
          done: idColumn
            ? `"${t.name}.id" is now the primary key.`
            : `Added an id primary key to "${t.name}".`,
          apply: (s) => addIdPrimaryKey(s, t.id),
        },
      })
    })

/** Marks an existing `id` column as primary key, or adds one at the top of the table. */
function addIdPrimaryKey(schema: Schema, tableId: string): Schema {
  return {
    ...schema,
    tables: schema.tables.map((t) => {
      if (t.id !== tableId) return t
      const existing = t.columns.find((c) => c.name.toLowerCase() === 'id')
      if (existing) {
        return {
          ...t,
          columns: t.columns.map((c) =>
            c === existing ? { ...c, primaryKey: true, nullable: false } : c,
          ),
        }
      }
      const id = makeIdColumn()
      return { ...t, columns: [id, ...t.columns] }
    }),
  }
}

/** Broad type families: values move freely within a family, not between them. */
function family(type: LogicalType): string {
  if (isIntegerKind(type)) return 'integer'
  if (type.kind === 'varchar' || type.kind === 'char' || type.kind === 'text') return 'text'
  if (type.kind === 'date' || type.kind === 'datetime') return 'date'
  return type.kind
}

/**
 * A foreign key must reference a primary key or a unique column, and should
 * have the same type as what it references.
 */
export const foreignKeyTargets: Rule = (schema) => {
  const out = []
  for (const r of schema.relations) {
    if (r.kind === 'many-to-many') continue
    const from = findTable(schema, r.from.tableId)
    const to = findTable(schema, r.to.tableId)
    if (!from || !to) continue
    const fromCols = r.from.columnIds.map((id) => from.columns.find((c) => c.id === id))
    const toCols = r.to.columnIds.map((id) => to.columns.find((c) => c.id === id))
    if (fromCols.some((c) => !c) || toCols.some((c) => !c)) continue

    const targetIds = r.to.columnIds
    const pkIds = primaryKeyColumns(to).map((c) => c.id)
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
    const targetIsKey =
      same(targetIds, pkIds) ||
      (targetIds.length === 1 && toCols[0]!.unique) ||
      to.indexes.some((i) => i.unique && same(i.columnIds, targetIds))

    if (!targetIsKey) {
      const names = toCols.map((c) => c!.name).join(', ')
      out.push(
        issue('fk-target-not-unique', {
          severity: 'error',
          category: 'integrity',
          tableId: from.id,
          columnIds: r.from.columnIds,
          message: `A foreign key in "${from.name}" references ${to.name}(${names}), which is not a primary key or unique.`,
          why: 'A foreign key must point at exactly one row, so the database rejects references to columns that can hold duplicates.',
        }),
      )
    }

    fromCols.forEach((fc, i) => {
      const tc = toCols[i]!
      if (family(fc!.type) !== family(tc.type)) {
        out.push(
          issue('fk-type-mismatch', {
            severity: 'error',
            category: 'integrity',
            tableId: from.id,
            columnIds: [fc!.id],
            message: `"${from.name}.${fc!.name}" is ${fc!.type.kind} but references ${tc.type.kind} "${to.name}.${tc.name}".`,
            why: 'Most databases refuse a foreign key between incompatible types, and the rest compare values by converting them, which is slow and error-prone.',
          }),
        )
      } else if (fc!.type.kind !== tc.type.kind) {
        out.push(
          issue('fk-type-mismatch', {
            severity: 'warning',
            category: 'integrity',
            tableId: from.id,
            columnIds: [fc!.id],
            message: `"${from.name}.${fc!.name}" is ${fc!.type.kind} but "${to.name}.${tc.name}" is ${tc.type.kind}.`,
            why: 'Use exactly the same type on both sides; a smaller type can run out of room when the referenced values grow.',
          }),
        )
      }
    })
  }
  return out
}

/** A many-to-many line without a junction table produces no SQL at all. */
export const conceptualManyToMany: Rule = (schema) =>
  schema.relations
    .filter((r) => r.kind === 'many-to-many')
    .flatMap((r) => {
      const a = findTable(schema, r.from.tableId)
      const b = findTable(schema, r.to.tableId)
      if (!a || !b) return []
      return [
        issue('many-to-many-without-junction', {
          severity: 'warning',
          category: 'integrity',
          tableId: a.id,
          columnIds: [],
          message: `The many-to-many relation between "${a.name}" and "${b.name}" has no junction table.`,
          why: 'A relational database stores many-to-many links in a third table; until it exists, this relation is not in the SQL.',
          fix: {
            label: 'Create junction table',
            done: `Created a junction table for "${a.name}" and "${b.name}".`,
            apply: (s) => createJunctionTable(s, a.id, b.id, r.id)?.schema ?? s,
          },
        }),
      ]
    })
