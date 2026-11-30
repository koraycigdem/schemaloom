import { useReactFlow } from '@xyflow/react'
import { CircleCheck, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { type Issue, type Severity, checkSchemaCached } from '../../core/lint'
import { cx } from '../../lib/cx'
import { useSchemaStore } from '../../store/schemaStore'
import { toast } from '../../store/toastStore'
import { useUiStore } from '../../store/uiStore'
import { Button } from '../ui/controls'
import { SeverityIcon } from '../ui/SeverityIcon'

const FILTERS: { severity: Severity; label: string }[] = [
  { severity: 'error', label: 'Errors' },
  { severity: 'warning', label: 'Warnings' },
  { severity: 'hint', label: 'Hints' },
]

const CATEGORY_LABELS: Record<Issue['category'], string> = {
  integrity: 'Integrity',
  performance: 'Performance',
  naming: 'Naming',
  normalization: 'Normalization',
}

/**
 * Issue messages quote names: "orders", "customer_id". The sentence may be
 * translated by the browser, but the quoted names must stay as they are.
 */
function ProtectNames({ text }: { text: string }) {
  return text.split(/("[^"]*")/).map((part, i) =>
    part.startsWith('"') ? (
      <span key={i} translate="no">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/**
 * The design checks, re-run on every edit. Clicking an issue selects its
 * table, pans the canvas to it and highlights the columns involved; the
 * explanation and the quick fix, if there is one, unfold underneath.
 */
export function ChecksPanel() {
  const schema = useSchemaStore((s) => s.schema)
  const apply = useSchemaStore((s) => s.apply)
  const focus = useUiStore((s) => s.focus)
  const focusIssue = useUiStore((s) => s.focusIssue)
  const select = useUiStore((s) => s.select)
  const { getNode, setCenter, getZoom } = useReactFlow()
  const [hidden, setHidden] = useState<Set<Severity>>(new Set())

  const issues = checkSchemaCached(schema)
  const counts = useMemo(() => {
    const c: Record<Severity, number> = { error: 0, warning: 0, hint: 0 }
    for (const i of issues) c[i.severity]++
    return c
  }, [issues])
  const visible = issues.filter((i) => !hidden.has(i.severity))
  const tableName = (id: string) => schema.tables.find((t) => t.id === id)?.name ?? ''

  const show = (issue: Issue) => {
    focusIssue({ issueId: issue.id, tableId: issue.tableId, columnIds: issue.columnIds })
    const node = getNode(issue.tableId)
    if (node) {
      const w = node.measured?.width ?? 264
      const h = node.measured?.height ?? 200
      // Keep the user's zoom unless they are zoomed out too far to read the table.
      setCenter(node.position.x + w / 2, node.position.y + h / 2, {
        zoom: Math.max(getZoom(), 0.9),
        duration: 400,
      })
    }
  }

  if (issues.length === 0) {
    return (
      <div className="px-6 py-10 text-center">
        <CircleCheck size={24} className="mx-auto mb-3" style={{ color: 'var(--thread-5)' }} />
        <p className="font-medium">No problems found</p>
        <p className="mt-1 text-[13px] text-muted">
          Checks run as you edit: keys, foreign key indexes, types, naming and normalization.
        </p>
      </div>
    )
  }

  return (
    <div className="p-3">
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Show issues by severity">
        {FILTERS.map(({ severity, label }) => {
          const on = !hidden.has(severity)
          return (
            <button
              key={severity}
              type="button"
              aria-pressed={on}
              disabled={counts[severity] === 0}
              onClick={() =>
                setHidden((h) => {
                  const next = new Set(h)
                  if (on) next.add(severity)
                  else next.delete(severity)
                  return next
                })
              }
              className={cx(
                'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors disabled:opacity-40',
                on ? 'border-line bg-surface text-ink' : 'border-transparent text-muted line-through',
              )}
            >
              <SeverityIcon severity={severity} size={13} />
              {label} {counts[severity]}
            </button>
          )
        })}
      </div>

      {visible.length === 0 && (
        <p className="px-1 py-4 text-[13px] text-muted">All issues are filtered out.</p>
      )}

      <ul className="space-y-1.5">
        {visible.map((issue) => {
          const active = focus?.issueId === issue.id
          return (
            <li
              key={issue.id}
              className={cx(
                'rounded-md border bg-surface transition-colors',
                active ? 'border-accent' : 'border-line hover:border-muted/60',
              )}
            >
              <button
                type="button"
                onClick={() => show(issue)}
                aria-expanded={active}
                className="flex w-full items-start gap-2 p-2.5 text-left"
              >
                <SeverityIcon severity={issue.severity} size={15} className="mt-0.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-snug">
                    <ProtectNames text={issue.message} />
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {CATEGORY_LABELS[issue.category]} in{' '}
                    <span translate="no" className="font-mono">
                      {tableName(issue.tableId)}
                    </span>
                  </span>
                </span>
              </button>
              {active && (
                <div className="border-t border-line px-2.5 py-2.5 pl-[33px]">
                  <p className="text-[13px] leading-relaxed text-muted">{issue.why}</p>
                  {issue.fix && (
                    <Button
                      className="mt-2.5"
                      onClick={() => {
                        apply(issue.fix!.apply)
                        // The issue is gone now; keep the table selected but drop the highlight.
                        select({ type: 'table', id: issue.tableId })
                        toast(`${issue.fix!.done} Ctrl+Z undoes it.`)
                      }}
                    >
                      <Wrench size={14} /> {issue.fix.label}
                    </Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
