import type { Table } from '../model/types'

/**
 * Table geometry shared by the canvas, the layout engine and schema
 * operations. Kept apart from autoLayout.ts so that using these numbers does
 * not pull the layout library into the main bundle.
 */

/** Must match the rendered table width in the canvas. */
export const TABLE_WIDTH = 264
const HEADER_HEIGHT = 44
const ROW_HEIGHT = 28

export function estimatedTableHeight(table: Table): number {
  return HEADER_HEIGHT + Math.max(table.columns.length, 1) * ROW_HEIGHT
}
