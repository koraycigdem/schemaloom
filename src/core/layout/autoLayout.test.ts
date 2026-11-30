import { describe, expect, it } from 'vitest'
import { librarySchema } from '../../examples/library'
import { estimatedTableHeight, layoutSchema, TABLE_WIDTH } from './autoLayout'

describe('layoutSchema', () => {
  it('places tables without any two overlapping', () => {
    const { tables } = layoutSchema(librarySchema)
    for (const a of tables) {
      for (const b of tables) {
        if (a === b) continue
        const apart =
          a.position.x + TABLE_WIDTH <= b.position.x ||
          b.position.x + TABLE_WIDTH <= a.position.x ||
          a.position.y + estimatedTableHeight(a) <= b.position.y ||
          b.position.y + estimatedTableHeight(b) <= a.position.y
        expect(apart, `${a.name} overlaps ${b.name}`).toBe(true)
      }
    }
  })

  it('puts referenced tables to the left of the tables that reference them', () => {
    const { tables } = layoutSchema(librarySchema)
    const x = (name: string) => tables.find((t) => t.name === name)!.position.x
    expect(x('members')).toBeLessThan(x('loans'))
    expect(x('books')).toBeLessThan(x('book_authors'))
  })

  it('leaves an empty schema alone', () => {
    const empty = { name: 'x', tables: [], relations: [] }
    expect(layoutSchema(empty)).toBe(empty)
  })
})
