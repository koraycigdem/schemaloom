/**
 * The schema model: the single source of truth for the whole app.
 *
 * Everything else is derived from it: the diagram (React Flow nodes and
 * edges), the generated SQL and, later, the design warnings. The model knows
 * nothing about React or about any specific SQL dialect, which is what makes
 * the core logic testable without a browser.
 */

/** Dialect-independent column types. Each SQL dialect maps these to its own names. */
export const TYPE_KINDS = [
  'integer',
  'bigint',
  'smallint',
  'decimal',
  'float',
  'varchar',
  'char',
  'text',
  'boolean',
  'date',
  'time',
  'datetime',
  'uuid',
  'json',
  'binary',
] as const

export type TypeKind = (typeof TYPE_KINDS)[number]

export interface LogicalType {
  kind: TypeKind
  /** Used by varchar and char. */
  length?: number
  /** Used by decimal: total number of digits. */
  precision?: number
  /** Used by decimal: digits after the decimal point. */
  scale?: number
}

export interface Column {
  id: string
  name: string
  type: LogicalType
  /** More than one primaryKey column in a table means a composite primary key. */
  primaryKey: boolean
  nullable: boolean
  unique: boolean
  /** IDENTITY in SQL Server, GENERATED AS IDENTITY in PostgreSQL, AUTO_INCREMENT in MySQL. */
  autoIncrement: boolean
  /** Raw SQL expression, e.g. `0`, `'active'` or `CURRENT_TIMESTAMP`. */
  defaultValue?: string
}

export interface Index {
  id: string
  columnIds: string[]
  unique: boolean
}

export interface Table {
  id: string
  name: string
  columns: Column[]
  indexes: Index[]
  /** Where the table sits on the canvas. */
  position: { x: number; y: number }
  /** Index into the thread palette; used for the header and incoming relation lines. */
  color: number
}

export type RelationKind = 'one-to-one' | 'one-to-many' | 'many-to-many'

export type ReferentialAction = 'no action' | 'cascade' | 'set null' | 'restrict'

/**
 * A relation between two tables.
 *
 * For one-to-one and one-to-many, `from` is the side that holds the foreign
 * key and `to` is the side being referenced (usually a primary key).
 *
 * A many-to-many relation cannot be expressed with a foreign key alone. Until
 * the user turns it into a junction table it stays conceptual: it is drawn on
 * the diagram but produces no SQL.
 *
 * Relations point at table and column ids, never names, so renaming a table
 * or a column can never break a relation.
 */
export interface Relation {
  id: string
  kind: RelationKind
  from: { tableId: string; columnIds: string[] }
  to: { tableId: string; columnIds: string[] }
  onDelete: ReferentialAction
}

export interface Schema {
  name: string
  tables: Table[]
  relations: Relation[]
}
