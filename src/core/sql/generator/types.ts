import type { LogicalType, ReferentialAction } from '../../model/types'

export type DialectId = 'postgres' | 'mysql' | 'mssql'

/**
 * Everything that differs between SQL dialects lives behind this interface
 * (the Strategy pattern). The generator in `generate.ts` contains the shared
 * algorithm and never checks which dialect it is talking to, so supporting a
 * new database means adding one file that implements this interface.
 */
export interface Dialect {
  id: DialectId
  label: string
  /** Wraps an identifier in the dialect's quote characters, escaping as needed. */
  quote(name: string): string
  /** Maps a dialect-independent type to the dialect's own type name. */
  mapType(type: LogicalType): string
  /** The clause that makes a column auto-incrementing. */
  autoIncrement: string
  /** Whether the auto-increment clause goes before or after NOT NULL. */
  autoIncrementPosition: 'before-null' | 'after-null'
  /** Lets a dialect rewrite a default value, e.g. `true` -> `1` on SQL Server. */
  mapDefault(value: string, type: LogicalType): string
  /** Maps ON DELETE actions; SQL Server, for one, has no RESTRICT. */
  mapAction(action: ReferentialAction): string
}
