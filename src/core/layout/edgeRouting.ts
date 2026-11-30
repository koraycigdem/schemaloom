import { TABLE_WIDTH } from './geometry'

export type Side = 'l' | 'r'

/**
 * Which side of each table a relation line leaves from. Each end uses the
 * side that faces the other table; when the tables are stacked (or it is a
 * self-reference) both ends use the right side so the line loops around.
 *
 * Shared by the live canvas and the SVG export so both draw the same lines.
 */
export function edgeSides(fromX: number, toX: number): { source: Side; target: Side } {
  const fromCenter = fromX + TABLE_WIDTH / 2
  const toCenter = toX + TABLE_WIDTH / 2
  const stacked = Math.abs(fromCenter - toCenter) < TABLE_WIDTH * 0.75
  return {
    source: stacked || fromCenter < toCenter ? 'r' : 'l',
    target: stacked || fromCenter >= toCenter ? 'r' : 'l',
  }
}
