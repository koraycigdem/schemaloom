import { getSmoothStepPath, Position } from '@xyflow/system'
import { edgeSides } from '../layout/edgeRouting'
import { TABLE_WIDTH } from '../layout/geometry'
import { formatType } from '../model/format'
import { foreignKeyColumnIds, THREAD_COLOR_COUNT } from '../model/operations'
import type { Schema, Table } from '../model/types'

/**
 * Schema -> standalone SVG drawing.
 *
 * A screenshot-style export (HTML wrapped in <foreignObject>) is large and
 * opens badly in design tools. This draws the diagram with real SVG shapes
 * and text instead, so the file is small and every table, line and label
 * stays editable in Figma, Illustrator or Inkscape.
 *
 * The geometry mirrors TableNode: a 36px header, then 28px rows.
 */

export interface SvgPalette {
  canvas: string
  surface: string
  line: string
  ink: string
  muted: string
  /** One colour per thread index. */
  threads: string[]
}

const HEADER = 36
const ROW = 28
const PAD_Y = 4
const PADDING = 48

const tableHeight = (t: Table) => HEADER + PAD_Y * 2 + Math.max(t.columns.length, 1) * ROW
/** Vertical centre of a column row, relative to the table's top edge. */
const rowCenter = (index: number) => HEADER + PAD_Y + index * ROW + ROW / 2

/** Escapes text for use inside XML. */
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const n = (v: number) => Math.round(v * 10) / 10

// Icon outlines from Lucide (ISC licence), the icon set used in the app.
const KEY_ICON =
  'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z'
const LINK_ICON = 'M9 17H7A5 5 0 0 1 7 7h2M15 7h2a5 5 0 1 1 0 10h-2M8 12h8'

function icon(path: string, x: number, y: number, color: string): string {
  // Lucide icons are drawn on a 24px grid; scale to 13px and centre on (x, y).
  const s = 13 / 24
  return `<path d="${path}" transform="translate(${n(x - 6.5)} ${n(y - 6.5)}) scale(${n(s * 1000) / 1000})" fill="none" stroke="${color}" stroke-width="${n(2 / s / 1.1)}" stroke-linecap="round" stroke-linejoin="round"/>`
}

function markerDefs(palette: SvgPalette): string {
  const defs: string[] = []
  for (let c = 0; c < THREAD_COLOR_COUNT; c++) {
    const color = palette.threads[c]
    const common = `viewBox="0 0 14 14" markerWidth="14" markerHeight="14" refX="13" refY="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse"`
    defs.push(
      `<marker id="one-${c}" ${common}><path d="M6 2V12" stroke="${color}" stroke-width="1.6" stroke-linecap="round" fill="none"/></marker>`,
      `<marker id="many-${c}" ${common}><path d="M3 7L13 2M3 7L13 12" stroke="${color}" stroke-width="1.6" stroke-linecap="round" fill="none"/></marker>`,
    )
  }
  return defs.join('')
}

function drawTable(table: Table, x: number, y: number, fkIds: Set<string>, p: SvgPalette): string {
  const h = tableHeight(table)
  const thread = p.threads[table.color % THREAD_COLOR_COUNT]
  const out: string[] = [`<g id="table-${esc(table.id)}">`]

  // The table card, its coloured top edge and the header divider.
  out.push(
    `<rect x="${x}" y="${y}" width="${TABLE_WIDTH}" height="${h}" rx="8" fill="${p.surface}" stroke="${p.line}"/>`,
    `<path d="M${x + 0.5} ${y + 8}a7.5 7.5 0 0 1 7.5-7.5h${TABLE_WIDTH - 16}a7.5 7.5 0 0 1 7.5 7.5" fill="none" stroke="${thread}" stroke-width="3"/>`,
    `<line x1="${x}" y1="${y + HEADER}" x2="${x + TABLE_WIDTH}" y2="${y + HEADER}" stroke="${p.line}"/>`,
    `<text x="${x + 12}" y="${y + 23}" font-size="13" font-weight="600" fill="${p.ink}">${esc(table.name)}</text>`,
  )

  table.columns.forEach((column, i) => {
    const cy = y + rowCenter(i)
    if (column.primaryKey) out.push(icon(KEY_ICON, x + 20, cy, p.threads[2]))
    else if (fkIds.has(column.id)) out.push(icon(LINK_ICON, x + 20, cy, p.muted))
    out.push(
      `<text x="${x + 36}" y="${cy + 4.5}" font-size="13"${column.primaryKey ? ' font-weight="500"' : ''} fill="${p.ink}">${esc(column.name)}</text>`,
      `<text x="${x + TABLE_WIDTH - 12}" y="${cy + 4}" font-size="11.5" font-family="'IBM Plex Mono', ui-monospace, monospace" text-anchor="end" fill="${p.muted}">${esc(formatType(column.type))}${column.nullable ? '?' : ''}</text>`,
    )
  })

  out.push('</g>')
  return out.join('')
}

export function schemaToSvg(schema: Schema, palette: SvgPalette): string {
  if (schema.tables.length === 0) throw new Error('There is nothing to export yet.')

  // Shift everything so the drawing starts at the padding.
  const minX = Math.min(...schema.tables.map((t) => t.position.x))
  const minY = Math.min(...schema.tables.map((t) => t.position.y))
  const maxX = Math.max(...schema.tables.map((t) => t.position.x + TABLE_WIDTH))
  const maxY = Math.max(...schema.tables.map((t) => t.position.y + tableHeight(t)))
  // Lines that loop around the right side need a little extra room.
  const width = Math.ceil(maxX - minX + PADDING * 2 + 24)
  const height = Math.ceil(maxY - minY + PADDING * 2)
  const ox = PADDING - minX
  const oy = PADDING - minY

  const tables = new Map(schema.tables.map((t) => [t.id, t]))
  const edges: string[] = []
  for (const r of schema.relations) {
    const from = tables.get(r.from.tableId)
    const to = tables.get(r.to.tableId)
    if (!from || !to) continue
    const fromRow = from.columns.findIndex((c) => c.id === r.from.columnIds[0])
    const toRow = to.columns.findIndex((c) => c.id === r.to.columnIds[0])
    if (fromRow < 0 || toRow < 0) continue

    const sides = edgeSides(from.position.x, to.position.x)
    const [path] = getSmoothStepPath({
      sourceX: from.position.x + ox + (sides.source === 'r' ? TABLE_WIDTH : 0),
      sourceY: from.position.y + oy + rowCenter(fromRow),
      sourcePosition: sides.source === 'r' ? Position.Right : Position.Left,
      targetX: to.position.x + ox + (sides.target === 'r' ? TABLE_WIDTH : 0),
      targetY: to.position.y + oy + rowCenter(toRow),
      targetPosition: sides.target === 'r' ? Position.Right : Position.Left,
      borderRadius: 12,
      offset: 22,
    })
    const color = to.color % THREAD_COLOR_COUNT
    const sourceEnd = r.kind === 'one-to-one' ? 'one' : 'many'
    const targetEnd = r.kind === 'many-to-many' ? 'many' : 'one'
    const dash = r.kind === 'many-to-many' ? ' stroke-dasharray="6 5"' : ''
    edges.push(
      `<path d="${path}" fill="none" stroke="${palette.threads[color]}" stroke-width="1.6"${dash} marker-start="url(#${sourceEnd}-${color})" marker-end="url(#${targetEnd}-${color})"/>`,
    )
  }

  const fkIds = foreignKeyColumnIds(schema)
  const body = schema.tables
    .map((t) => drawTable(t, t.position.x + ox, t.position.y + oy, fkIds, palette))
    .join('\n')

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'IBM Plex Sans', system-ui, sans-serif">`,
    `<title>${esc(schema.name)}</title>`,
    `<defs>${markerDefs(palette)}</defs>`,
    `<rect width="100%" height="100%" fill="${palette.canvas}"/>`,
    `<g id="relations">${edges.join('')}</g>`,
    `<g id="tables">\n${body}\n</g>`,
    '</svg>',
    '',
  ].join('\n')
}
