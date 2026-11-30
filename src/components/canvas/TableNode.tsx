import { Handle, type Node, type NodeProps, Position } from '@xyflow/react'
import { KeyRound, Link2 } from 'lucide-react'
import { memo } from 'react'
import { formatType } from '../../core/model/format'
import type { Table } from '../../core/model/types'
import { cx } from '../../lib/cx'
import { useUiStore } from '../../store/uiStore'
import { SeverityIcon } from '../ui/SeverityIcon'
import { handleId, TABLE_NODE_WIDTH } from './handles'

export type TableNodeType = Node<
  {
    table: Table
    fkColumnIds: string[]
    /** Columns to highlight because the user clicked an issue about them. */
    highlightColumnIds: string[]
    /** The worst error or warning on this table, shown as a marker in the header. */
    problem: { severity: 'error' | 'warning'; count: number } | null
  },
  'table'
>

/**
 * One table on the canvas. Every column has a connection point on both sides,
 * so a relation line can leave from whichever side faces the other table.
 */
function TableNodeComponent({ data, selected }: NodeProps<TableNodeType>) {
  const { table, fkColumnIds, highlightColumnIds, problem } = data
  const openChecks = useUiStore((s) => s.setDockTab)
  const thread = `var(--thread-${table.color})`

  return (
    // translate="no": browser translation must not rename tables, columns or types.
    <div
      translate="no"
      className={cx(
        'rounded-lg border bg-surface shadow-[0_1px_2px_rgb(15_25_40/0.08),0_6px_16px_-8px_rgb(15_25_40/0.25)] transition-shadow',
        selected ? 'border-accent ring-2 ring-accent/30' : 'border-line',
      )}
      style={{ width: TABLE_NODE_WIDTH }}
    >
      <div
        className="flex h-9 items-center rounded-t-[7px] border-b border-line px-3"
        style={{ boxShadow: `inset 0 3px 0 ${thread}` }}
      >
        <span className="truncate pt-0.5 text-[13px] font-semibold">{table.name}</span>
        {problem && (
          <button
            type="button"
            // nodrag: let the click through instead of starting a drag of the table.
            className="nodrag ml-auto -mr-1 flex items-center gap-1 rounded px-1 py-0.5 text-[11px] font-semibold hover:bg-raised"
            style={{ color: problem.severity === 'error' ? 'var(--danger)' : 'var(--thread-2)' }}
            title={`${problem.count} problem${problem.count === 1 ? '' : 's'}: open Checks`}
            onClick={(e) => {
              // Opening Checks should not also count as clicking the table.
              e.stopPropagation()
              openChecks('checks')
            }}
          >
            <SeverityIcon severity={problem.severity} size={13} />
            {problem.count}
          </button>
        )}
      </div>

      {table.columns.length === 0 && (
        <p className="px-3 py-2 text-xs text-muted">No columns yet</p>
      )}

      <ul className="py-1">
        {table.columns.map((column) => {
          const isFk = fkColumnIds.includes(column.id)
          return (
            <li
              key={column.id}
              className={cx(
                'relative flex h-7 items-center gap-2 px-3 text-[13px] transition-colors',
                highlightColumnIds.includes(column.id) && 'bg-accent-soft',
              )}
            >
              <Handle
                type="source"
                position={Position.Left}
                id={handleId(column.id, 'l')}
                className="sl-handle"
              />
              <span className="flex w-4 shrink-0 justify-center">
                {column.primaryKey ? (
                  <KeyRound size={13} style={{ color: 'var(--thread-2)' }} aria-label="Primary key" />
                ) : isFk ? (
                  <Link2 size={13} className="text-muted" aria-label="Foreign key" />
                ) : null}
              </span>
              <span className={cx('truncate', column.primaryKey && 'font-medium')}>
                {column.name}
              </span>
              <span className="ml-auto shrink-0 pl-2 font-mono text-[11.5px] text-muted">
                {formatType(column.type)}
                {/* Same convention as TypeScript: `?` marks a value that may be missing. */}
                {column.nullable && <span title="Nullable">?</span>}
              </span>
              <Handle
                type="source"
                position={Position.Right}
                id={handleId(column.id, 'r')}
                className="sl-handle"
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export const TableNode = memo(TableNodeComponent)
