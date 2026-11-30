import { describe, expect, it } from 'vitest'
import { librarySchema } from '../../examples/library'
import { schemaToSvg, type SvgPalette } from './svg'

const palette: SvgPalette = {
  canvas: '#eee',
  surface: '#fff',
  line: '#ccc',
  ink: '#111',
  muted: '#666',
  threads: ['#a00', '#0a0', '#00a', '#aa0', '#0aa', '#a0a'],
}

describe('schemaToSvg', () => {
  it('draws one group per table and one path per relation', () => {
    const svg = schemaToSvg(librarySchema, palette)
    expect(svg.match(/<g id="table-/g)).toHaveLength(librarySchema.tables.length)
    expect(svg.match(/marker-end=/g)).toHaveLength(librarySchema.relations.length)
    expect(svg).toContain('>loans</text>')
  })

  it('produces well-formed XML even with special characters in names', () => {
    const schema = structuredClone(librarySchema)
    schema.name = 'R&D <draft>'
    schema.tables[0].name = 'a<b & "c"'
    const svg = schemaToSvg(schema, palette)
    expect(svg).toContain('<title>R&amp;D &lt;draft&gt;</title>')
    expect(svg).toContain('a&lt;b &amp; &quot;c&quot;')
    // With every tag removed, no raw < or bare & may remain in the text.
    const text = svg.replace(/<[^>]*>/g, '')
    expect(text).not.toContain('<')
    expect(text).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/)
  })

  it('stays small: a real vector drawing, not an embedded web page', () => {
    expect(schemaToSvg(librarySchema, palette).length).toBeLessThan(30_000)
  })

  it('refuses an empty schema', () => {
    expect(() => schemaToSvg({ name: 'x', tables: [], relations: [] }, palette)).toThrow()
  })
})
