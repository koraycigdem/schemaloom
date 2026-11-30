import dagre from '@dagrejs/dagre'
import type { Schema } from '../model/types'
import { estimatedTableHeight, TABLE_WIDTH } from './geometry'

export { estimatedTableHeight, TABLE_WIDTH }

/**
 * Places every table automatically, using dagre's layered graph layout.
 *
 * Tables become graph nodes and foreign keys become edges pointing from the
 * referenced (parent) table to the table holding the key. Dagre then puts
 * parents to the left of their children and orders each column of tables to
 * cross as few lines as possible, which is what a person would do by hand.
 *
 * Used after importing SQL (which has no positions) and by the "Tidy up" button.
 */
export function layoutSchema(schema: Schema): Schema {
  if (schema.tables.length === 0) return schema

  const graph = new dagre.graphlib.Graph()
  graph.setGraph({ rankdir: 'LR', nodesep: 48, ranksep: 110, marginx: 40, marginy: 40 })
  graph.setDefaultEdgeLabel(() => ({}))

  for (const table of schema.tables) {
    graph.setNode(table.id, { width: TABLE_WIDTH, height: estimatedTableHeight(table) })
  }
  for (const relation of schema.relations) {
    // A self-reference adds nothing to the ordering and dagre handles it poorly.
    if (relation.from.tableId === relation.to.tableId) continue
    graph.setEdge(relation.to.tableId, relation.from.tableId)
  }

  dagre.layout(graph)

  return {
    ...schema,
    tables: schema.tables.map((table) => {
      const node = graph.node(table.id)
      // Dagre gives the centre of each node; the canvas wants the top-left corner.
      return {
        ...table,
        position: {
          x: Math.round(node.x - TABLE_WIDTH / 2),
          y: Math.round(node.y - estimatedTableHeight(table) / 2),
        },
      }
    }),
  }
}
