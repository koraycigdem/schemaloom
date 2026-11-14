import type { Dialect } from '../types'

export const mysql: Dialect = {
  id: 'mysql',
  label: 'MySQL',
  quote: (name) => `\`${name.replace(/`/g, '``')}\``,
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
        return 'DOUBLE'
      case 'varchar':
        return `VARCHAR(${t.length ?? 255})`
      case 'char':
        return `CHAR(${t.length ?? 1})`
      case 'text':
        return 'TEXT'
      case 'boolean':
        return 'BOOLEAN' // alias of TINYINT(1)
      case 'date':
        return 'DATE'
      case 'time':
        return 'TIME'
      case 'datetime':
        return 'DATETIME'
      case 'uuid':
        return 'CHAR(36)' // MySQL has no native UUID type
      case 'json':
        return 'JSON'
      case 'binary':
        return 'BLOB'
    }
  },
  autoIncrement: 'AUTO_INCREMENT',
  autoIncrementPosition: 'after-null',
  mapDefault: (value) => value,
  mapAction: (action) => action.toUpperCase(),
}
