import { describe, expect, it } from 'vitest'
import { librarySchema } from '../../examples/library'
import { parseProject, ProjectFileError, serializeProject } from './projectFile'

describe('project files', () => {
  it('round-trips a schema through JSON', () => {
    const { schema, repaired } = parseProject(serializeProject(librarySchema))
    expect(schema).toEqual(librarySchema)
    expect(repaired).toBe(0)
  })

  it('accepts a bare schema object without the wrapper', () => {
    expect(parseProject(JSON.stringify(librarySchema)).schema.name).toBe('Library')
  })

  it('rejects text that is not JSON, or JSON that is not a schema', () => {
    expect(() => parseProject('{nope')).toThrow(ProjectFileError)
    expect(() => parseProject('{"tables": 3}')).toThrow('not a SchemaLoom project')
  })

  it('rejects files from a newer version instead of misreading them', () => {
    const future = JSON.stringify({ format: 'schemaloom', version: 99, schema: librarySchema })
    expect(() => parseProject(future)).toThrow('newer version')
  })

  it('drops relations and index columns that point at things that do not exist', () => {
    const broken = structuredClone(librarySchema)
    broken.relations[0].to.tableId = 'missing'
    broken.tables[1].indexes[0].columnIds = ['missing']
    const { schema, repaired } = parseProject(JSON.stringify(broken))
    expect(schema.relations).toHaveLength(librarySchema.relations.length - 1)
    expect(schema.tables[1].indexes).toHaveLength(librarySchema.tables[1].indexes.length - 1)
    expect(repaired).toBe(2)
  })
})
