import { describe, expect, it } from 'vitest'
import { checkSchema } from '../core/lint'
import { generateSql } from '../core/sql/generator'
import { importSql } from '../core/sql/parser/parse'
import { EXAMPLES } from './index'

// The examples are the first thing people see; they have to be exemplary.
describe.each(EXAMPLES)('the $label example', (example) => {
  it('passes every design check', async () => {
    expect(checkSchema(await example.load())).toEqual([])
  })

  it('round-trips through SQL in every dialect', async () => {
    const schema = await example.load()
    for (const dialect of ['postgres', 'mysql', 'mssql'] as const) {
      const sql = generateSql(schema, dialect)
      const { warnings, schema: imported } = await importSql(sql, dialect)
      expect(warnings, dialect).toEqual([])
      expect(generateSql(imported, dialect), dialect).toBe(sql)
    }
  })
})
