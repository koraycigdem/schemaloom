import { describe, expect, it } from 'vitest'
import { librarySchema } from '../../examples/library'
import { checkSchema } from '../lint'
import { generateSql } from '../sql/generator'
import { libraryProposal, pc } from './fixtures'
import { parseProposal, PROPOSAL_INPUT_SCHEMA, proposalToSchema } from './proposal'

describe('PROPOSAL_INPUT_SCHEMA', () => {
  // Strict tool use needs closed objects; optional fields count toward a small limit.
  it('closes every object and makes every field required', () => {
    const visit = (node: Record<string, unknown>) => {
      if (node.type === 'object') {
        expect(node.additionalProperties).toBe(false)
        expect(node.required).toEqual(Object.keys(node.properties as object))
        Object.values(node.properties as Record<string, Record<string, unknown>>).forEach(visit)
      }
      if (node.type === 'array') visit(node.items as Record<string, unknown>)
    }
    visit(PROPOSAL_INPUT_SCHEMA)
  })
})

describe('parseProposal', () => {
  it('accepts a well-formed proposal and normalises enum casing', () => {
    const input = structuredClone(libraryProposal) as unknown as { tables: { columns: { type: string }[] }[] }
    input.tables[0].columns[0].type = 'INTEGER'
    expect(parseProposal(input).tables[0].columns[0].type).toBe('integer')
  })

  it('rejects anything else', () => {
    expect(() => parseProposal({ tables: 'nope' })).toThrow()
  })
})

describe('proposalToSchema', () => {
  it('builds tables, columns and relations from names', () => {
    const { schema, warnings } = proposalToSchema(libraryProposal)
    expect(warnings).toEqual([])
    expect(schema.tables.map((t) => t.name)).toEqual(['members', 'books', 'authors', 'book_authors', 'loans'])
    expect(schema.relations).toHaveLength(4)
    const members = schema.tables[0]
    expect(members.columns[0]).toMatchObject({ name: 'id', primaryKey: true, autoIncrement: true, nullable: false })
    expect(members.columns[2]).toMatchObject({ name: 'email', unique: true })
  })

  it('produces a schema that passes every design check', () => {
    // Indexes are added for every foreign key, so nothing should be flagged.
    expect(checkSchema(proposalToSchema(libraryProposal).schema)).toEqual([])
  })

  it('produces SQL in every dialect', () => {
    const { schema } = proposalToSchema(libraryProposal)
    for (const d of ['postgres', 'mysql', 'mssql'] as const) {
      expect(generateSql(schema, d)).toContain('CREATE TABLE book_authors')
    }
  })

  it('lays the tables out without leaving them stacked at the origin', () => {
    const { schema } = proposalToSchema(libraryProposal)
    const spots = new Set(schema.tables.map((t) => `${t.position.x},${t.position.y}`))
    expect(spots.size).toBe(schema.tables.length)
  })

  it('gives a foreign key column the exact type of the key it references', () => {
    const p = structuredClone(libraryProposal)
    p.tables[0].columns[0].type = 'bigint'
    const { schema } = proposalToSchema(p)
    const memberId = schema.tables.find((t) => t.name === 'loans')!.columns.find((c) => c.name === 'member_id')!
    expect(memberId.type).toEqual({ kind: 'bigint' })
  })

  it('skips relations to tables or columns that do not exist, with a warning', () => {
    const p = structuredClone(libraryProposal)
    p.relations.push(
      { kind: 'one-to-many', from_table: 'loans', from_column: 'book_id', to_table: 'shelves', to_column: 'id', on_delete: 'cascade' },
      { kind: 'one-to-many', from_table: 'loans', from_column: 'nope', to_table: 'books', to_column: 'id', on_delete: 'cascade' },
    )
    const { schema, warnings } = proposalToSchema(p)
    expect(schema.relations).toHaveLength(4)
    expect(warnings).toHaveLength(2)
  })

  it('downgrades SET NULL on a NOT NULL foreign key, which would fail at the first delete', () => {
    const p = structuredClone(libraryProposal)
    p.relations[2].on_delete = 'set null'
    const { schema } = proposalToSchema(p)
    const loansMember = schema.relations.find((r) => r.onDelete !== 'cascade' && r.onDelete !== 'restrict')
    expect(loansMember?.onDelete).toBe('no action')
  })

  it('fills sensible sizes when Claude leaves them at 0', () => {
    const { schema } = proposalToSchema({
      name: 'x',
      tables: [{ name: 'things', columns: [pc('id', { primary_key: true }), pc('code', { type: 'varchar' }), pc('price', { type: 'decimal', scale: 2 })] }],
      relations: [],
      notes: '',
    })
    expect(schema.tables[0].columns[1].type).toEqual({ kind: 'varchar', length: 255 })
    expect(schema.tables[0].columns[2].type).toEqual({ kind: 'decimal', precision: 10, scale: 2 })
  })

  it('extends an existing schema: new tables may reference existing ones', () => {
    const { schema, warnings } = proposalToSchema(
      {
        name: 'Reviews',
        tables: [
          {
            name: 'reviews',
            columns: [pc('id', { primary_key: true, auto_increment: true }), pc('book_id'), pc('stars', { type: 'smallint' })],
          },
          // Claude repeating an existing table must not duplicate it.
          { name: 'books', columns: [pc('id', { primary_key: true })] },
        ],
        relations: [{ kind: 'one-to-many', from_table: 'reviews', from_column: 'book_id', to_table: 'books', to_column: 'id', on_delete: 'cascade' }],
        notes: '',
      },
      librarySchema,
    )
    expect(schema.tables.map((t) => t.name)).toEqual(['reviews'])
    expect(warnings[0]).toContain('"books"')
    const books = librarySchema.tables.find((t) => t.name === 'books')!
    expect(schema.relations[0].to.tableId).toBe(books.id)
  })
})
