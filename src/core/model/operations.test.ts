import { describe, expect, it } from 'vitest'
import {
  addColumn,
  addIndex,
  addRelation,
  addTable,
  createJunctionTable,
  emptySchema,
  foreignKeyColumnIds,
  removeColumn,
  removeTable,
  singularize,
  uniqueName,
  updateColumn,
} from './operations'
import type { Schema } from './types'

/** Two tables, each with the default `id` primary key. */
function twoTables(): { schema: Schema; a: string; b: string } {
  const first = addTable(emptySchema(), { x: 0, y: 0 }, { name: 'students' })
  const second = addTable(first.schema, { x: 400, y: 0 }, { name: 'courses' })
  return { schema: second.schema, a: first.table.id, b: second.table.id }
}

describe('naming helpers', () => {
  it('uniqueName appends a counter only when needed', () => {
    expect(uniqueName('orders', ['users'])).toBe('orders')
    expect(uniqueName('orders', ['Orders', 'orders_2'])).toBe('orders_3')
  })

  it('singularize handles the common plural endings', () => {
    expect(singularize('books')).toBe('book')
    expect(singularize('categories')).toBe('category')
    expect(singularize('classes')).toBe('class')
    expect(singularize('courses')).toBe('course')
    expect(singularize('address')).toBe('address')
  })
})

describe('tables and columns', () => {
  it('a new table starts with an auto-increment id primary key', () => {
    const { table } = addTable(emptySchema(), { x: 0, y: 0 })
    expect(table.columns).toHaveLength(1)
    expect(table.columns[0]).toMatchObject({ name: 'id', primaryKey: true, nullable: false })
  })

  it('does not mutate the schema it is given', () => {
    const before = emptySchema()
    addTable(before, { x: 0, y: 0 })
    expect(before.tables).toHaveLength(0)
  })

  it('marking a column as primary key makes it NOT NULL', () => {
    const { schema, a } = twoTables()
    const withCol = addColumn(schema, a, { name: 'code' })
    const colId = withCol.tables[0].columns[1].id
    const next = updateColumn(withCol, a, colId, { primaryKey: true })
    expect(next.tables[0].columns[1].nullable).toBe(false)
  })

  it('changing an auto-increment column to a text type clears auto-increment', () => {
    const { schema, a } = twoTables()
    const idCol = schema.tables[0].columns[0].id
    const next = updateColumn(schema, a, idCol, { type: { kind: 'varchar', length: 20 } })
    expect(next.tables[0].columns[0].autoIncrement).toBe(false)
  })

  it('removing a table removes the relations that touch it', () => {
    const { schema, a, b } = twoTables()
    const withFk = addColumn(schema, b, { name: 'student_id', type: { kind: 'integer' } })
    const fkCol = withFk.tables[1].columns[1].id
    const related = addRelation(withFk, {
      kind: 'one-to-many',
      from: { tableId: b, columnIds: [fkCol] },
      to: { tableId: a, columnIds: [withFk.tables[0].columns[0].id] },
    })
    expect(removeTable(related, a).relations).toHaveLength(0)
  })

  it('removing a column removes its relations and trims its indexes', () => {
    const { schema, a, b } = twoTables()
    let s = addColumn(schema, b, { name: 'student_id', type: { kind: 'integer' } })
    s = addColumn(s, b, { name: 'title' })
    const [, fkCol, titleCol] = s.tables[1].columns.map((c) => c.id)
    s = addRelation(s, {
      kind: 'one-to-many',
      from: { tableId: b, columnIds: [fkCol] },
      to: { tableId: a, columnIds: [s.tables[0].columns[0].id] },
    })
    s = addIndex(s, b, [fkCol, titleCol])
    s = addIndex(s, b, [fkCol])

    const next = removeColumn(s, b, fkCol)
    expect(next.relations).toHaveLength(0)
    // The two-column index keeps its other column; the single-column one is gone.
    expect(next.tables[1].indexes).toHaveLength(1)
    expect(next.tables[1].indexes[0].columnIds).toEqual([titleCol])
  })
})

describe('createJunctionTable', () => {
  it('creates a table with a composite primary key and two cascading foreign keys', () => {
    const { schema, a, b } = twoTables()
    const result = createJunctionTable(schema, a, b)
    expect(result).not.toBeNull()
    const { schema: next, table } = result!

    expect(table.name).toBe('student_courses')
    expect(table.columns.map((c) => c.name)).toEqual(['student_id', 'course_id'])
    expect(table.columns.every((c) => c.primaryKey && !c.nullable)).toBe(true)

    expect(next.relations).toHaveLength(2)
    expect(next.relations.every((r) => r.kind === 'one-to-many')).toBe(true)
    expect(next.relations.every((r) => r.from.tableId === table.id)).toBe(true)
    expect(next.relations.every((r) => r.onDelete === 'cascade')).toBe(true)
    expect(next.relations.map((r) => r.to.tableId)).toEqual([a, b])
  })

  it('replaces the conceptual many-to-many relation it implements', () => {
    const { schema, a, b } = twoTables()
    const conceptual = addRelation(schema, {
      kind: 'many-to-many',
      from: { tableId: a, columnIds: [schema.tables[0].columns[0].id] },
      to: { tableId: b, columnIds: [schema.tables[1].columns[0].id] },
    })
    const result = createJunctionTable(conceptual, a, b, conceptual.relations[0].id)!
    expect(result.schema.relations.some((r) => r.kind === 'many-to-many')).toBe(false)
  })

  it('copies the type of the referenced primary key', () => {
    const { schema, a, b } = twoTables()
    const idCol = schema.tables[0].columns[0].id
    const uuidPk = updateColumn(schema, a, idCol, { type: { kind: 'uuid' } })
    const { table } = createJunctionTable(uuidPk, a, b)!
    expect(table.columns[0].type.kind).toBe('uuid')
    // The copy must not auto-increment: its values come from the parent table.
    expect(table.columns[0].autoIncrement).toBe(false)
  })

  it('returns null when a table has no primary key to reference', () => {
    const { schema, a, b } = twoTables()
    const idCol = schema.tables[0].columns[0].id
    const noPk = updateColumn(schema, a, idCol, { primaryKey: false })
    expect(createJunctionTable(noPk, a, b)).toBeNull()
  })

  it('keeps column names distinct for a self-referencing many-to-many', () => {
    const { schema, a } = twoTables()
    const { table } = createJunctionTable(schema, a, a)!
    expect(table.columns.map((c) => c.name)).toEqual(['student_id', 'student_id_2'])
  })
})

describe('foreignKeyColumnIds', () => {
  it('lists foreign key columns but ignores conceptual many-to-many relations', () => {
    const { schema, a, b } = twoTables()
    const aId = schema.tables[0].columns[0].id
    const bId = schema.tables[1].columns[0].id
    let s = addRelation(schema, {
      kind: 'many-to-many',
      from: { tableId: a, columnIds: [aId] },
      to: { tableId: b, columnIds: [bId] },
    })
    expect(foreignKeyColumnIds(s).size).toBe(0)
    s = addRelation(s, {
      kind: 'one-to-one',
      from: { tableId: b, columnIds: [bId] },
      to: { tableId: a, columnIds: [aId] },
    })
    expect([...foreignKeyColumnIds(s)]).toEqual([bId])
  })
})
