import { addIndex, findTable } from '../../model/operations'
import type { Relation, Table } from '../../model/types'
import { issue, type Rule } from '../types'

/**
 * Is there an index whose leading columns are exactly these? A B-tree index
 * on (a, b) also serves lookups on a alone, but not on b alone, which is why
 * only the leading columns count.
 */
export function isIndexed(table: Table, columnIds: string[], relations: Relation[]): boolean {
  const leadingMatch = (indexColumns: string[]) =>
    columnIds.length <= indexColumns.length &&
    columnIds.every((id) => indexColumns.slice(0, columnIds.length).includes(id))

  // The primary key and UNIQUE constraints are backed by an index.
  const pk = table.columns.filter((c) => c.primaryKey).map((c) => c.id)
  if (pk.length > 0 && leadingMatch(pk)) return true
  if (columnIds.length === 1 && table.columns.find((c) => c.id === columnIds[0])?.unique) return true
  if (table.indexes.some((i) => leadingMatch(i.columnIds))) return true
  // A one-to-one relation gets a UNIQUE constraint on its foreign key when generated.
  return relations.some(
    (r) =>
      r.kind === 'one-to-one' &&
      r.from.tableId === table.id &&
      r.from.columnIds.length === columnIds.length &&
      r.from.columnIds.every((id) => columnIds.includes(id)),
  )
}

export const unindexedForeignKey: Rule = (schema) =>
  schema.relations.flatMap((r) => {
    if (r.kind === 'many-to-many') return []
    const table = findTable(schema, r.from.tableId)
    if (!table || isIndexed(table, r.from.columnIds, schema.relations)) return []
    const names = r.from.columnIds
      .map((id) => table.columns.find((c) => c.id === id)?.name)
      .join(', ')
    return [
      issue('unindexed-foreign-key', {
        severity: 'warning',
        category: 'performance',
        tableId: table.id,
        columnIds: r.from.columnIds,
        message: `Foreign key "${table.name}(${names})" has no index.`,
        why: 'Joins on this column and deletes in the referenced table must scan the whole table without one. MySQL adds this index automatically; PostgreSQL and SQL Server do not.',
        fix: {
          label: 'Add index',
          done: `Added an index on ${table.name}(${names}).`,
          apply: (s) => addIndex(s, table.id, r.from.columnIds),
        },
      }),
    ]
  })
