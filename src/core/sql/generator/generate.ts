import type { Column, Relation, Schema, Table } from '../../model/types'
import { mssql } from './dialects/mssql'
import { mysql } from './dialects/mysql'
import { postgres } from './dialects/postgres'
import { RESERVED_WORDS } from './reserved'
import type { Dialect, DialectId } from './types'

export const DIALECTS: Record<DialectId, Dialect> = { postgres, mysql, mssql }
export const DIALECT_IDS: DialectId[] = ['postgres', 'mysql', 'mssql']

const INDENT = '  '

/** Quotes a name only when it has to be, to keep the output easy to read. */
function ident(dialect: Dialect, name: string): string {
  const plain = /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !RESERVED_WORDS.has(name.toLowerCase())
  return plain ? name : dialect.quote(name)
}

/** Turns a name into something safe to embed in a constraint name. */
function slug(name: string): string {
  return name.replace(/[^A-Za-z0-9_]+/g, '_')
}

function columnLine(dialect: Dialect, column: Column): string {
  const parts = [ident(dialect, column.name), dialect.mapType(column.type)]
  const identity = column.autoIncrement ? dialect.autoIncrement : null

  if (identity && dialect.autoIncrementPosition === 'before-null') parts.push(identity)
  if (!column.nullable) parts.push('NOT NULL')
  // An auto-increment column gets its value from the database, so a default would conflict.
  const def = column.defaultValue?.trim()
  if (def && !identity) parts.push(`DEFAULT ${dialect.mapDefault(def, column.type)}`)
  if (identity && dialect.autoIncrementPosition === 'after-null') parts.push(identity)

  return parts.join(' ')
}

/** Resolves column ids to names; returns null if any id no longer exists. */
function columnNames(table: Table, ids: string[]): string[] | null {
  const names: string[] = []
  for (const id of ids) {
    const column = table.columns.find((c) => c.id === id)
    if (!column) return null
    names.push(column.name)
  }
  return names.length > 0 ? names : null
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x))
}

/**
 * The UNIQUE constraints of a table: one per column marked unique, plus one
 * for every one-to-one relation. A one-to-one is a foreign key that is also
 * unique: without the constraint the database would happily accept many rows
 * pointing at the same parent, which is one-to-many.
 */
function uniqueConstraints(dialect: Dialect, table: Table, relations: Relation[]): string[] {
  const pkIds = table.columns.filter((c) => c.primaryKey).map((c) => c.id)
  const groups: string[][] = table.columns
    .filter((c) => c.unique && !(c.primaryKey && pkIds.length === 1))
    .map((c) => [c.id])

  for (const r of relations) {
    if (r.kind !== 'one-to-one' || r.from.tableId !== table.id) continue
    const ids = r.from.columnIds
    // Already guaranteed unique by the primary key or an existing constraint.
    if (sameSet(ids, pkIds) || groups.some((g) => sameSet(g, ids))) continue
    groups.push(ids)
  }

  const lines: string[] = []
  for (const ids of groups) {
    const names = columnNames(table, ids)
    if (!names) continue
    const name = `uq_${slug(table.name)}_${names.map(slug).join('_')}`
    const cols = names.map((n) => ident(dialect, n)).join(', ')
    lines.push(`CONSTRAINT ${ident(dialect, name)} UNIQUE (${cols})`)
  }
  return lines
}

function createTable(dialect: Dialect, table: Table, relations: Relation[]): string {
  const lines = table.columns.map((c) => columnLine(dialect, c))

  const pk = table.columns.filter((c) => c.primaryKey)
  if (pk.length > 0) {
    const cols = pk.map((c) => ident(dialect, c.name)).join(', ')
    lines.push(`CONSTRAINT ${ident(dialect, `pk_${slug(table.name)}`)} PRIMARY KEY (${cols})`)
  }
  lines.push(...uniqueConstraints(dialect, table, relations))

  const body = lines.map((l) => INDENT + l).join(',\n')
  return `CREATE TABLE ${ident(dialect, table.name)} (\n${body}\n);`
}

function foreignKey(dialect: Dialect, schema: Schema, relation: Relation): string | null {
  const from = schema.tables.find((t) => t.id === relation.from.tableId)
  const to = schema.tables.find((t) => t.id === relation.to.tableId)
  if (!from || !to) return null
  const fromCols = columnNames(from, relation.from.columnIds)
  const toCols = columnNames(to, relation.to.columnIds)
  if (!fromCols || !toCols || fromCols.length !== toCols.length) return null

  const name = `fk_${slug(from.name)}_${fromCols.map(slug).join('_')}`
  const list = (names: string[]) => names.map((n) => ident(dialect, n)).join(', ')
  const lines = [
    `ALTER TABLE ${ident(dialect, from.name)}`,
    `${INDENT}ADD CONSTRAINT ${ident(dialect, name)}`,
    `${INDENT}FOREIGN KEY (${list(fromCols)})`,
    `${INDENT}REFERENCES ${ident(dialect, to.name)} (${list(toCols)})`,
  ]
  // NO ACTION is the default everywhere, so it is left out. On SQL Server
  // RESTRICT also maps to NO ACTION, which is why the check is on the mapped value.
  const action = dialect.mapAction(relation.onDelete)
  if (action !== 'NO ACTION') lines.push(`${INDENT}ON DELETE ${action}`)
  return lines.join('\n') + ';'
}

function createIndexes(dialect: Dialect, table: Table): string[] {
  const out: string[] = []
  for (const index of table.indexes) {
    const names = columnNames(table, index.columnIds)
    if (!names) continue
    const name = `${index.unique ? 'uidx' : 'idx'}_${slug(table.name)}_${names.map(slug).join('_')}`
    const cols = names.map((n) => ident(dialect, n)).join(', ')
    const unique = index.unique ? 'UNIQUE ' : ''
    out.push(
      `CREATE ${unique}INDEX ${ident(dialect, name)} ON ${ident(dialect, table.name)} (${cols});`,
    )
  }
  return out
}

/**
 * Generates the full DDL script for a schema.
 *
 * The script has three passes: every CREATE TABLE first, then foreign keys as
 * ALTER TABLE statements, then indexes. Adding foreign keys afterwards means
 * the order of tables never matters and circular references (A -> B -> A)
 * just work, which they would not with inline REFERENCES clauses.
 */
export function generateSql(schema: Schema, dialectId: DialectId): string {
  const dialect = DIALECTS[dialectId]
  const out: string[] = [`-- ${schema.name}`, `-- Generated by SchemaLoom for ${dialect.label}`]

  if (schema.tables.length === 0) {
    out.push('', '-- The schema has no tables yet.')
    return out.join('\n') + '\n'
  }

  const section = (title: string, statements: string[]) => {
    if (statements.length === 0) return
    out.push('', `-- ${title}`, '', statements.join('\n\n'))
  }

  const tables: string[] = []
  const notes: string[] = []
  for (const table of schema.tables) {
    if (table.columns.length === 0) {
      notes.push(`-- Skipped table "${table.name}": it has no columns.`)
      continue
    }
    tables.push(createTable(dialect, table, schema.relations))
  }

  const foreignKeys: string[] = []
  for (const relation of schema.relations) {
    if (relation.kind === 'many-to-many') {
      const a = schema.tables.find((t) => t.id === relation.from.tableId)?.name
      const b = schema.tables.find((t) => t.id === relation.to.tableId)?.name
      notes.push(
        `-- Skipped the many-to-many relation between "${a}" and "${b}": it needs a junction table.`,
      )
      continue
    }
    const fk = foreignKey(dialect, schema, relation)
    if (fk) foreignKeys.push(fk)
  }

  section('Tables', tables)
  section('Foreign keys', foreignKeys)
  // Indexes are single-line statements, so they read better without blank lines between them.
  const indexes = schema.tables.flatMap((t) => createIndexes(dialect, t))
  if (indexes.length > 0) out.push('', '-- Indexes', '', indexes.join('\n'))
  if (notes.length > 0) out.push('', '-- Notes', '', notes.join('\n'))

  return out.join('\n') + '\n'
}
