import { RESERVED_WORDS } from '../../sql/generator/reserved'
import { isPlural, isUnsafeName, type NameStyle, nameStyle } from '../names'
import { issue, type Issue, type Rule } from '../types'

/** Spaces, dashes or a leading digit: legal only when quoted, everywhere, forever. */
export const unsafeNames: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const out: Issue[] = []
    if (t.name && isUnsafeName(t.name)) {
      out.push(
        issue('unsafe-name', {
          severity: 'warning',
          category: 'naming',
          tableId: t.id,
          columnIds: [],
          message: `Table name "${t.name}" contains characters that need quoting.`,
          why: 'Every query will have to quote it, and the quote characters differ between databases. Letters, digits and underscores avoid that.',
        }),
      )
    }
    const bad = t.columns.filter((c) => c.name && isUnsafeName(c.name))
    if (bad.length > 0) {
      out.push(
        issue('unsafe-name', {
          severity: 'warning',
          category: 'naming',
          tableId: t.id,
          columnIds: bad.map((c) => c.id),
          message: `"${t.name}" has column names that need quoting: ${bad.map((c) => `"${c.name}"`).join(', ')}.`,
          why: 'Every query will have to quote them, and the quote characters differ between databases. Letters, digits and underscores avoid that.',
        }),
      )
    }
    return out
  })

export const reservedWords: Rule = (schema) =>
  schema.tables.flatMap((t) => {
    const tableReserved = RESERVED_WORDS.has(t.name.toLowerCase())
    const cols = t.columns.filter((c) => RESERVED_WORDS.has(c.name.toLowerCase()))
    if (!tableReserved && cols.length === 0) return []
    const names = [...(tableReserved ? [t.name] : []), ...cols.map((c) => c.name)]
    return [
      issue('reserved-word', {
        severity: 'hint',
        category: 'naming',
        tableId: t.id,
        columnIds: cols.map((c) => c.id),
        message: `${names.map((n) => `"${n}"`).join(', ')} ${names.length === 1 ? 'is a' : 'are'} reserved SQL word${names.length === 1 ? '' : 's'}.`,
        why: 'Reserved words work only when quoted, which is easy to forget in hand-written queries. A name like "app_user" or "sort_order" avoids it.',
      }),
    ]
  })

/**
 * Mixed conventions (customer_id next to orderDate). The majority style of
 * the schema wins; tables with names in another style are reported.
 */
export const namingStyle: Rule = (schema) => {
  const counts = new Map<NameStyle, number>()
  const all = schema.tables.flatMap((t) => [t.name, ...t.columns.map((c) => c.name)])
  for (const name of all) {
    const style = nameStyle(name)
    if (style && style !== 'other') counts.set(style, (counts.get(style) ?? 0) + 1)
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  if (ranked.length < 2) return [] // one style (or none) in use: consistent

  const [majority] = ranked[0]
  return schema.tables.flatMap((t) => {
    const tableOff = ![null, majority, 'other'].includes(nameStyle(t.name))
    const cols = t.columns.filter((c) => ![null, majority, 'other'].includes(nameStyle(c.name)))
    if (!tableOff && cols.length === 0) return []
    const names = [...(tableOff ? [t.name] : []), ...cols.map((c) => c.name)]
    return [
      issue('naming-style', {
        severity: 'hint',
        category: 'naming',
        tableId: t.id,
        columnIds: cols.map((c) => c.id),
        message: `${names.map((n) => `"${n}"`).join(', ')} ${names.length === 1 ? 'does' : 'do'} not follow the schema's ${majority} style.`,
        why: 'One naming convention makes names predictable: you can write a query without looking up whether it was orderDate or order_date.',
      }),
    ]
  })
}

/** Some table names plural (orders), some singular (customer). */
export const tablePlurality: Rule = (schema) => {
  const named = schema.tables.filter((t) => t.name.trim())
  const plural = named.filter((t) => isPlural(t.name))
  const singular = named.filter((t) => !isPlural(t.name))
  if (plural.length === 0 || singular.length === 0) return []
  const minority = plural.length >= singular.length ? singular : plural
  const majorityForm = plural.length >= singular.length ? 'plural' : 'singular'
  return minority.map((t) =>
    issue('table-plurality', {
      severity: 'hint',
      category: 'naming',
      tableId: t.id,
      columnIds: [],
      message: `"${t.name}" is ${majorityForm === 'plural' ? 'singular' : 'plural'}; most tables here are ${majorityForm}.`,
      why: 'Either convention is fine; mixing them means guessing between customer and customers in every query.',
    }),
  )
}
