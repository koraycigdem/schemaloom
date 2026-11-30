import { MousePointerClick } from 'lucide-react'
import { checkSchemaCached } from '../../core/lint'
import { useSchemaStore } from '../../store/schemaStore'
import { type DockTab, useUiStore } from '../../store/uiStore'
import { cx } from '../../lib/cx'
import { ChecksPanel } from './ChecksPanel'
import { RelationEditor } from './RelationEditor'
import { SqlPanel } from './SqlPanel'
import { TableEditor } from './TableEditor'

const TABS: { id: DockTab; label: string }[] = [
  { id: 'design', label: 'Design' },
  { id: 'sql', label: 'SQL' },
  { id: 'checks', label: 'Checks' },
]

/** Errors and warnings; hints are left out of the badge so it is not always lit. */
function ChecksBadge() {
  const issues = useSchemaStore((s) => checkSchemaCached(s.schema))
  const errors = issues.filter((i) => i.severity === 'error').length
  const count = errors + issues.filter((i) => i.severity === 'warning').length
  if (count === 0) return null
  return (
    <span
      className="ml-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold text-white"
      style={{ background: errors > 0 ? 'var(--danger)' : 'var(--thread-2)' }}
      aria-label={`${count} problem${count === 1 ? '' : 's'}`}
    >
      {count}
    </span>
  )
}

function DesignTab() {
  const schema = useSchemaStore((s) => s.schema)
  const selection = useUiStore((s) => s.selection)

  if (selection?.type === 'table') {
    const table = schema.tables.find((t) => t.id === selection.id)
    // `key` resets the editor's inputs when a different table is selected.
    if (table) return <TableEditor key={table.id} table={table} />
  }
  if (selection?.type === 'relation') {
    const relation = schema.relations.find((r) => r.id === selection.id)
    if (relation) return <RelationEditor key={relation.id} relation={relation} />
  }
  return (
    <div className="px-6 py-10 text-center text-muted">
      <MousePointerClick size={22} className="mx-auto mb-3" />
      <p className="font-medium text-ink">Nothing selected</p>
      <p className="mt-1 text-[13px]">
        Click a table to edit its columns, or a relation line to change its type.
      </p>
    </div>
  )
}

/** The side panel: edits the selection on one tab, shows the generated SQL on the other. */
export function Dock() {
  const tab = useUiStore((s) => s.dockTab)
  const setTab = useUiStore((s) => s.setDockTab)
  const open = useUiStore((s) => s.dockOpen)
  if (!open) return null

  return (
    // Beside the canvas on wide screens; on narrow ones it floats over the canvas's right edge.
    <aside className="flex w-[340px] shrink-0 flex-col border-l border-line bg-raised max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:w-[min(380px,92vw)] max-lg:shadow-2xl xl:w-[440px]">
      <div role="tablist" aria-label="Side panel" className="flex border-b border-line bg-surface px-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cx(
              '-mb-px h-10 border-b-2 px-3 text-[13px] font-medium transition-colors',
              tab === t.id
                ? 'border-accent text-ink'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t.label}
            {t.id === 'checks' && <ChecksBadge />}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'design' ? <DesignTab /> : tab === 'sql' ? <SqlPanel /> : <ChecksPanel />}
      </div>
    </aside>
  )
}
