import type { Dialect } from '../types'

export const mssql: Dialect = {
  id: 'mssql',
  label: 'SQL Server',
  quote: (name) => `[${name.replace(/]/g, ']]')}]`,
  mapType(t) {
    switch (t.kind) {
      case 'integer':
        return 'INT'
      case 'bigint':
        return 'BIGINT'
      case 'smallint':
        return 'SMALLINT'
      case 'decimal':
        return `DECIMAL(${t.precision ?? 10}, ${t.scale ?? 2})`
      case 'float':
        return 'FLOAT'
      // The N-prefixed types store Unicode, the safe default for user-facing text.
      case 'varchar':
        return `NVARCHAR(${t.length ?? 255})`
      case 'char':
        return `NCHAR(${t.length ?? 1})`
      case 'text':
        return 'NVARCHAR(MAX)'
      case 'boolean':
        return 'BIT'
      case 'date':
        return 'DATE'
      case 'time':
        return 'TIME'
      case 'datetime':
        return 'DATETIME2'
      case 'uuid':
        return 'UNIQUEIDENTIFIER'
      case 'json':
        return 'NVARCHAR(MAX)' // JSON is stored as text on most SQL Server versions
      case 'binary':
        return 'VARBINARY(MAX)'
    }
  },
  autoIncrement: 'IDENTITY(1,1)',
  autoIncrementPosition: 'before-null',
  // BIT columns take 1/0, not true/false.
  mapDefault(value, type) {
    if (type.kind !== 'boolean') return value
    if (/^true$/i.test(value)) return '1'
    if (/^false$/i.test(value)) return '0'
    return value
  },
  // SQL Server has no RESTRICT; NO ACTION is its closest equivalent.
  mapAction: (action) => (action === 'restrict' ? 'NO ACTION' : action.toUpperCase()),
}
