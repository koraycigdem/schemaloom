import {
  Background,
  BackgroundVariant,
  type Connection,
  ConnectionMode,
  Controls,
  MiniMap,
  Position,
  ReactFlow,
  useNodesState,
} from '@xyflow/react'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  foreignKeyColumnIds,
  removeRelation,
  removeTable,
  updateTable,
} from '../../core/model/operations'
import { EXAMPLES } from '../../examples'
import { useSchemaStore } from '../../store/schemaStore'
import { useUiStore } from '../../store/uiStore'
import { cx } from '../../lib/cx'
import { Button } from '../ui/controls'
import { RelationEdge, type RelationEdgeType, RelationMarkers } from './RelationEdge'
import { edgeSides } from '../../core/layout/edgeRouting'
import { checkSchemaCached } from '../../core/lint'
import { columnIdFromHandle, handleId } from './handles'
import { TableNode, type TableNodeType } from './TableNode'

// Defined outside the component so React Flow gets the same objects on every render.
const nodeTypes = { table: TableNode }
const edgeTypes = { relation: RelationEdge }

export function Canvas({
  onAddTable,
  onOpenExample,
}: {
  onAddTable: () => void
  onOpenExample: (id: string) => void
}) {
  const schema = useSchemaStore((s) => s.schema)
  const apply = useSchemaStore((s) => s.apply)
  const theme = useUiStore((s) => s.theme)
  const selection = useUiStore((s) => s.selection)
  const select = useUiStore((s) => s.select)
  const setDockTab = useUiStore((s) => s.setDockTab)
  const setPendingConnection = useUiStore((s) => s.setPendingConnection)
  const [connecting, setConnecting] = useState(false)

  /*
   * React Flow keeps its own copy of the nodes so dragging stays smooth: while
   * a table is being dragged only this local copy changes. The schema is
   * updated once, when the drag ends (see onNodeDragStop), which also means
   * one drag is one undo step. Whenever the schema changes, the effect below
   * rebuilds the local copy from it.
   */
  const [nodes, setNodes, onNodesChange] = useNodesState<TableNodeType>([])

  const focus = useUiStore((s) => s.focus)

  useEffect(() => {
    const fkColumnIds = [...foreignKeyColumnIds(schema)]
    // Errors and warnings per table, for the marker in each table header.
    const problems = new Map<string, { severity: 'error' | 'warning'; count: number }>()
    for (const issue of checkSchemaCached(schema)) {
      if (issue.severity === 'hint') continue
      const current = problems.get(issue.tableId)
      problems.set(issue.tableId, {
        severity: current?.severity === 'error' ? 'error' : issue.severity,
        count: (current?.count ?? 0) + 1,
      })
    }
    setNodes((previous) =>
      schema.tables.map((table) => ({
        // Keeping the previous node preserves its measured size, so nothing flickers.
        ...previous.find((n) => n.id === table.id),
        id: table.id,
        type: 'table' as const,
        position: table.position,
        data: {
          table,
          fkColumnIds,
          highlightColumnIds: focus?.tableId === table.id ? focus.columnIds : [],
          problem: problems.get(table.id) ?? null,
        },
        selected: selection?.type === 'table' && selection.id === table.id,
      })),
    )
  }, [schema, selection, focus, setNodes])

  const edges = useMemo<RelationEdgeType[]>(() => {
    // Live node positions, so lines follow a table while it is being dragged.
    const x = (tableId: string) => nodes.find((n) => n.id === tableId)?.position.x ?? 0

    return schema.relations.map((relation) => {
      const { source: sourceSide, target: targetSide } = edgeSides(
        x(relation.from.tableId),
        x(relation.to.tableId),
      )
      const color = schema.tables.find((t) => t.id === relation.to.tableId)?.color ?? 0

      return {
        id: relation.id,
        type: 'relation' as const,
        source: relation.from.tableId,
        target: relation.to.tableId,
        sourceHandle: handleId(relation.from.columnIds[0], sourceSide),
        targetHandle: handleId(relation.to.columnIds[0], targetSide),
        sourcePosition: sourceSide === 'r' ? Position.Right : Position.Left,
        targetPosition: targetSide === 'r' ? Position.Right : Position.Left,
        data: { kind: relation.kind, color },
        selected: selection?.type === 'relation' && selection.id === relation.id,
      }
    })
  }, [schema, nodes, selection])

  // Drawing a line does not create the relation yet: the dialog asks what kind it is.
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.sourceHandle || !connection.targetHandle) return
      setPendingConnection({
        from: { tableId: connection.source, columnId: columnIdFromHandle(connection.sourceHandle) },
        to: { tableId: connection.target, columnId: columnIdFromHandle(connection.targetHandle) },
      })
    },
    [setPendingConnection],
  )

  return (
    <div className={cx('relative size-full', connecting && 'sl-connecting')}>
      <RelationMarkers />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode={theme}
        // Loose mode lets any connection point connect to any other one.
        connectionMode={ConnectionMode.Loose}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        // Both keys delete the selection; keyboards differ in which one people reach for.
        deleteKeyCode={['Backspace', 'Delete']}
        onConnectStart={() => setConnecting(true)}
        onConnectEnd={() => setConnecting(false)}
        isValidConnection={(c) =>
          // A column cannot reference itself.
          columnIdFromHandle(c.sourceHandle ?? '') !== columnIdFromHandle(c.targetHandle ?? '')
        }
        onNodeClick={(_, node) => {
          select({ type: 'table', id: node.id })
          setDockTab('design')
        }}
        onNodeDragStop={(_, node) => {
          const position = { x: Math.round(node.position.x), y: Math.round(node.position.y) }
          const before = schema.tables.find((t) => t.id === node.id)?.position
          // A click without movement also ends a "drag"; skip it to keep undo history clean.
          if (before?.x === position.x && before.y === position.y) return
          apply((s) => updateTable(s, node.id, { position }))
        }}
        onEdgeClick={(_, edge) => {
          select({ type: 'relation', id: edge.id })
          setDockTab('design')
        }}
        onPaneClick={() => select(null)}
        onNodesDelete={(deleted) => {
          apply((s) => deleted.reduce((acc, n) => removeTable(acc, n.id), s))
          select(null)
        }}
        onEdgesDelete={(deleted) => {
          apply((s) => deleted.reduce((acc, e) => removeRelation(acc, e.id), s))
          select(null)
        }}
        fitView
        fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
        minZoom={0.25}
        maxZoom={1.75}
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          className="max-xl:hidden"
          nodeColor={(node) => `var(--thread-${(node as TableNodeType).data.table.color})`}
          nodeBorderRadius={4}
        />
      </ReactFlow>

      {schema.tables.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
          <div className="pointer-events-auto max-w-sm text-center">
            <h2 className="text-lg font-semibold">Start with a table</h2>
            <p className="mt-1 mb-4 text-muted">
              Add your first table, then drag from one column to another to relate them. Or open
              an example to see how a finished schema looks.
            </p>
            <Button variant="primary" onClick={onAddTable}>
              <Plus size={15} /> Add table
            </Button>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  title={example.description}
                  onClick={() => onOpenExample(example.id)}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-[13px] text-muted hover:border-muted/60 hover:text-ink"
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
