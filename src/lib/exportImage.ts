import { getNodesBounds, type Node } from '@xyflow/react'
import type { SvgPalette } from '../core/export/svg'
import { THREAD_COLOR_COUNT } from '../core/model/operations'

const PADDING = 48

/**
 * Renders the whole diagram (not just the visible part) to a PNG data URL.
 *
 * html-to-image copies the DOM of React Flow's viewport into an SVG
 * <foreignObject>, inlining computed styles, and draws that onto a canvas.
 * (SVG export does not use this; see core/export/svg.ts.) We size the picture to the bounding box of all tables and move the
 * viewport so that box starts at the padding, at zoom 1, so the export does
 * not depend on how far the user happens to be zoomed in.
 *
 * The library is loaded on first use so it costs nothing until someone exports.
 */
export async function exportPng(nodes: Node[]): Promise<string> {
  const { toPng } = await import('html-to-image')
  const viewport = document.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport || nodes.length === 0) throw new Error('There is nothing to export yet.')

  const bounds = getNodesBounds(nodes)
  const width = Math.ceil(bounds.width + PADDING * 2)
  const height = Math.ceil(bounds.height + PADDING * 2)
  const background = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()

  // Relation line endings are SVG markers defined outside the viewport; the
  // copy would lose them, so a copy of the definitions goes in for the export.
  const markers = document.getElementById('sl-markers')?.cloneNode(true) as Element | undefined
  if (markers) viewport.prepend(markers)

  try {
    const options = {
      backgroundColor: background,
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${PADDING - bounds.x}px, ${PADDING - bounds.y}px) scale(1)`,
      },
      // Embed only the woff2 font files; the woff copies are never needed.
      preferredFontFormat: 'woff2',
      // Connection dots are editing UI, not part of the diagram.
      filter: (node: HTMLElement) => !node.classList?.contains('react-flow__handle'),
    }
    return await toPng(viewport, { ...options, pixelRatio: 2 })
  } finally {
    markers?.remove()
  }
}

/** The current theme's colours, read from the CSS variables, for the SVG export. */
export function currentPalette(): SvgPalette {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    canvas: v('--canvas'),
    surface: v('--surface'),
    line: v('--line'),
    ink: v('--ink'),
    muted: v('--muted'),
    threads: Array.from({ length: THREAD_COLOR_COUNT }, (_, i) => v(`--thread-${i}`)),
  }
}
