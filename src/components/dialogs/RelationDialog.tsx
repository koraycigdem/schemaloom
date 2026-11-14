import { ArrowLeftRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { addRelation, createJunctionTable, primaryKeyColumns } from '../../core/model/operations'
import type { RelationKind } from '../../core/model/types'
import { useSchemaStore } from '../../store/schemaStore'
import { type PendingConnection, useUiStore } from '../../store/uiStore'
import { KIND_OPTIONS } from '../panels/relationOptions'
import { Button, IconButton, Segmented } from '../ui/controls'

/**
 * Opens after the user draws a line between two columns and asks what the
 * line means. For many-to-many it offers to build the junction table.
 */
export function RelationDialog({ pending }: { pending: PendingConnection }) {
  const schema = useSchemaStore((s) => s.schema)
  const apply = useSchemaStore((s) => s.apply)
  const select = useUiStore((s) => s.select)
  const close = useUiStore((s) => s.setPendingConnection)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const column = (end: PendingConnection['from']) => {
    const table = schema.tables.find((t) => t.id === end.tableId)
    return { table, column: table?.columns.find((c) => c.id === end.columnId) }
  }

  // The user may draw the line in either direction. If they started on a
  // primary key and ended on a plain column, the plain column is the foreign
  // key, so we flip the ends for them. They can still swap manually.
  const [swapped, setSwapped] = useState(() => {
    const start = column(pending.from).column
    const end = column(pending.to).column
    return Boolean(start?.primaryKey && !end?.primaryKey)
  })
  const [kind, setKind] = useState<RelationKind>('one-to-many')
  const [withJunction, setWithJunction] = useState(true)

  // <dialog>.showModal() gives us focus trapping, Esc to close and a backdrop for free.
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const fromEnd = swapped ? pending.to : pending.from
  const toEnd = swapped ? pending.from : pending.to
  const from = column(fromEnd)
  const to = column(toEnd)
  if (!from.table || !from.column || !to.table || !to.column) return null

  const isManyToMany = kind === 'many-to-many'
  const canBuildJunction =
    primaryKeyColumns(from.table).length > 0 && primaryKeyColumns(to.table).length > 0

  const confirm = () => {
    if (isManyToMany && withJunction && canBuildJunction) {
      const result = createJunctionTable(schema, from.table!.id, to.table!.id)
      if (result) {
        apply(() => result.schema)
        select({ type: 'table', id: result.table.id })
      }
    } else {
      apply((s) =>
        addRelation(s, {
          kind,
          from: { tableId: fromEnd.tableId, columnIds: [fromEnd.columnId] },
          to: { tableId: toEnd.tableId, columnIds: [toEnd.columnId] },
        }),
      )
    }
    close(null)
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => close(null)}
      // Clicking the backdrop (the dialog element itself, outside its content) closes it.
      onClick={(e) => e.target === e.currentTarget && close(null)}
      className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <form
        method="dialog"
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault()
          confirm()
        }}
      >
        <h2 className="text-base font-semibold">New relation</h2>

        {!isManyToMany && (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-raised p-2 font-mono text-xs">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-muted">Foreign key</div>
              <div className="truncate">
                {from.table.name}.{from.column.name}
              </div>
            </div>
            <IconButton label="Swap direction" onClick={() => setSwapped((s) => !s)}>
              <ArrowLeftRight size={15} />
            </IconButton>
            <div className="min-w-0 flex-1 text-right">
              <div className="text-[11px] text-muted">References</div>
              <div className="truncate">
                {to.table.name}.{to.column.name}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4">
          <Segmented label="Relation type" value={kind} options={KIND_OPTIONS} onChange={setKind} />
        </div>

        <p className="mt-3 min-h-10 text-[13px] text-muted">
          {kind === 'one-to-one' &&
            `Each ${to.table.name} row has at most one ${from.table.name} row.`}
          {kind === 'one-to-many' &&
            `One ${to.table.name} row can have many ${from.table.name} rows.`}
          {isManyToMany &&
            `Many ${from.table.name} rows relate to many ${to.table.name} rows. A relational database stores this in a third table that links the two.`}
        </p>

        {isManyToMany && (
          <label className="mt-2 flex items-start gap-2 rounded-md border border-line p-3 text-[13px]">
            <input
              type="checkbox"
              className="mt-0.5 accent-(--accent)"
              checked={withJunction && canBuildJunction}
              disabled={!canBuildJunction}
              onChange={(e) => setWithJunction(e.target.checked)}
            />
            <span>
              <span className="font-medium">Create the junction table for me</span>
              <span className="block text-muted">
                {canBuildJunction
                  ? 'Adds a table with a foreign key to each side and a composite primary key.'
                  : 'Not available: both tables need a primary key first.'}
              </span>
            </span>
          </label>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => close(null)}>Cancel</Button>
          <Button type="submit" variant="primary" autoFocus>
            {isManyToMany && withJunction && canBuildJunction
              ? 'Create junction table'
              : 'Add relation'}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
