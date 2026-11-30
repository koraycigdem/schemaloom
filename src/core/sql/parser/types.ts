import type { LogicalType } from '../../model/types'

/** The part of node-sql-parser's column definition we read. */
export interface DataTypeNode {
  dataType: string
  length?: number | string | null
  scale?: number | null
  suffix?: string[] | null
}

export interface MappedType {
  type: LogicalType
  /** SERIAL and friends imply an auto-increment column. */
  autoIncrement: boolean
  /** Set when the type had no close match and was approximated. */
  approximated?: string
}

const toInt = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : Number.parseInt(String(v), 10)
  return Number.isFinite(n) ? n : undefined
}

/**
 * Maps a dialect type name to our dialect-independent type. This is the
 * reverse of `Dialect.mapType` in the generator, but more forgiving: it
 * accepts every common spelling from all three databases (INT4, INTEGER,
 * CHARACTER VARYING...), since imported SQL was not written by us.
 */
export function mapDataType(node: DataTypeNode): MappedType {
  const name = node.dataType.toUpperCase().replace(/\s+/g, ' ')
  const length = toInt(node.length)
  const plain = (type: LogicalType): MappedType => ({ type, autoIncrement: false })

  switch (name) {
    case 'SERIAL':
    case 'SERIAL4':
      return { type: { kind: 'integer' }, autoIncrement: true }
    case 'BIGSERIAL':
    case 'SERIAL8':
      return { type: { kind: 'bigint' }, autoIncrement: true }
    case 'SMALLSERIAL':
    case 'SERIAL2':
      return { type: { kind: 'smallint' }, autoIncrement: true }

    case 'INT':
    case 'INTEGER':
    case 'INT4':
    case 'MEDIUMINT':
      return plain({ kind: 'integer' })
    case 'BIGINT':
    case 'INT8':
      return plain({ kind: 'bigint' })
    case 'SMALLINT':
    case 'INT2':
      return plain({ kind: 'smallint' })
    case 'TINYINT':
      // MySQL's BOOLEAN is literally TINYINT(1), and that is how it comes back from dumps.
      return plain(length === 1 ? { kind: 'boolean' } : { kind: 'smallint' })

    case 'DECIMAL':
    case 'NUMERIC':
    case 'DEC':
      return plain({ kind: 'decimal', precision: length ?? 10, scale: toInt(node.scale) ?? 0 })
    case 'FLOAT':
    case 'FLOAT4':
    case 'FLOAT8':
    case 'DOUBLE':
    case 'DOUBLE PRECISION':
    case 'REAL':
      return plain({ kind: 'float' })

    case 'VARCHAR':
    case 'CHARACTER VARYING':
    case 'VARCHAR2':
      // VARCHAR with no length is unbounded in PostgreSQL, i.e. TEXT.
      return plain(length ? { kind: 'varchar', length } : { kind: 'text' })
    case 'CHAR':
    case 'CHARACTER':
    case 'BPCHAR':
      return plain({ kind: 'char', length: length ?? 1 })
    case 'TEXT':
    case 'TINYTEXT':
    case 'MEDIUMTEXT':
    case 'LONGTEXT':
    case 'CLOB':
    case 'CITEXT':
      return plain({ kind: 'text' })

    case 'BOOLEAN':
    case 'BOOL':
      return plain({ kind: 'boolean' })

    case 'DATE':
      return plain({ kind: 'date' })
    case 'TIME':
    case 'TIMETZ':
      return plain({ kind: 'time' })
    case 'TIMESTAMP':
    case 'TIMESTAMPTZ':
    case 'DATETIME':
      return plain({ kind: 'datetime' })

    case 'UUID':
      return plain({ kind: 'uuid' })
    case 'JSON':
    case 'JSONB':
      return plain({ kind: 'json' })
    case 'BYTEA':
    case 'BLOB':
    case 'TINYBLOB':
    case 'MEDIUMBLOB':
    case 'LONGBLOB':
    case 'BINARY':
    case 'VARBINARY':
      return plain({ kind: 'binary' })
  }

  // ENUM, SET, arrays, geometry... have no portable equivalent. Keep the
  // column so relations still work, and tell the user what we changed.
  return { type: { kind: 'varchar', length: 255 }, autoIncrement: false, approximated: name }
}
