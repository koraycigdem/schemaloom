import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react'
import { RELATION_LABELS } from '../../core/model/format'
import {
  addColumn,
  addIndex,
  isIntegerKind,
  moveColumn,
  removeColumn,
  removeIndex,
  removeTable,
  THREAD_COLOR_COUNT,
  updateColumn,
  updateIndex,
  updateTable,
} from '../../core/model/operations'
import { type Column, type Table, TYPE_KINDS, type TypeKind } from '../../core/model/types'
import { useSchemaStore } from '../../store/schemaStore'
import { useUiStore } from '../../store/uiStore'
import { cx } from '../../lib/cx'
import { Button, IconButton, Input, Select, Toggle } from '../ui/controls'

/** Sensible starting sizes when the user switches a column to a sized type. */
function defaultsFor(kind: TypeKind): Column['type'] {
  if (kind === 'varchar') return { kind, length: 255 }
  if (kind === 'char') return { kind, length: 10 }
  if (kind === 'decimal') return { kind, precision: 10, scale: 2 }
  return { kind }
}

const toPositiveInt = (value: string, fallback: number) => {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-[13px] font-semibold">{children}</h3>
}

function ColumnEditor({
  table,
  column,
  index,
}: {
  table: Table
  column: Column
  index: number
}) {
  const apply = useSchemaStore((s) => s.apply)
  const patch = (p: Partial<Omit<Column, 'id'>>) =>
    apply((s) => updateColumn(s, table.id, column.id, p))
  const { type } = column

  return (
    <li className="rounded-md border border-line bg-surface p-2">
      <div className="flex items-center gap-1.5">
        <Input
          aria-label="Column name"
          className="flex-1 font-medium"
          value={column.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <Select
          aria-label="Data type"
          className="w-[104px] font-mono text-xs"
          value={type.kind}
          onChange={(e) => patch({ type: defaultsFor(e.target.value as TypeKind) })}
        >
          {TYPE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind}
            </option>
          ))}
        </Select>
        {(type.kind === 'varchar' || type.kind === 'char') && (
          <Input
            aria-label="Length"
            title="Length"
            type="number"
            min={1}
            className="w-16 font-mono text-xs"
            value={type.length ?? 255}
            onChange={(e) => patch({ type: { ...type, length: toPositiveInt(e.target.value, 1) } })}
          />
        )}
        {type.kind === 'decimal' && (
          <>
            <Input
              aria-label="Precision (total digits)"
              title="Precision (total digits)"
              type="number"
              min={1}
              className="w-12 font-mono text-xs"
              value={type.precision ?? 10}
              onChange={(e) =>
                patch({ type: { ...type, precision: toPositiveInt(e.target.value, 10) } })
              }
            />
            <Input
              aria-label="Scale (digits after the point)"
              title="Scale (digits after the point)"
              type="number"
              min={0}
              className="w-11 font-mono text-xs"
              value={type.scale ?? 2}
              onChange={(e) => patch({ type: { ...type, scale: toPositiveInt(e.target.value, 2) } })}
            />
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Toggle pressed={column.primaryKey} onChange={(v) => patch({ primaryKey: v })}>
          Primary key
        </Toggle>
        <Toggle
          pressed={!column.nullable}
          onChange={(v) => patch({ nullable: !v })}
          disabled={column.primaryKey}
          title={column.primaryKey ? 'A primary key is always NOT NULL' : undefined}
        >
          Not null
        </Toggle>
        <Toggle pressed={column.unique} onChange={(v) => patch({ unique: v })}>
          Unique
        </Toggle>
        <Toggle
          pressed={column.autoIncrement}
          onChange={(v) => patch({ autoIncrement: v })}
          disabled={!isIntegerKind(type)}
          title={isIntegerKind(type) ? undefined : 'Only whole-number types can auto-increment'}
        >
          Auto-increment
        </Toggle>
      </div>

      <div className="mt-2 flex items-center gap-1">
        <Input
          aria-label="Default value"
          placeholder="Default value, e.g. 0 or 'active'"
          className="flex-1 font-mono text-xs"
          value={column.defaultValue ?? ''}
          disabled={column.autoIncrement}
          onChange={(e) => patch({ defaultValue: e.target.value || undefined })}
        />
        <IconButton
          label="Move up"
          disabled={index === 0}
          onClick={() => apply((s) => moveColumn(s, table.id, column.id, -1))}
        >
          <ChevronUp size={15} />
        </IconButton>
        <IconButton
          label="Move down"
          disabled={index === table.columns.length - 1}
          onClick={() => apply((s) => moveColumn(s, table.id, column.id, 1))}
        >
          <ChevronDown size={15} />
        </IconButton>
        <IconButton
          label={`Delete column ${column.name}`}
          className="hover:text-danger"
          onClick={() => apply((s) => removeColumn(s, table.id, column.id))}
        >
          <Trash2 size={15} />
        </IconButton>
      </div>
    </li>
  )
}

function IndexesSection({ table }: { table: Table }) {
  const apply = useSchemaStore((s) => s.apply)

  return (
    <section>
      <SectionTitle>Indexes</SectionTitle>
      {table.indexes.length === 0 && (
        <p className="mb-2 text-[13px] text-muted">
          No indexes. Index the columns you filter or join on, foreign keys included.
        </p>
      )}
      <ul className="space-y-2">
        {table.indexes.map((index) => (
          <li key={index.id} className="rounded-md border border-line bg-surface p-2">
            <div className="flex flex-wrap gap-1.5">
              {/* Click a column to add it to or remove it from this index. */}
              {table.columns.map((column) => {
                const included = index.columnIds.includes(column.id)
                return (
                  <Toggle
                    key={column.id}
                    pressed={included}
                    // The last column cannot be removed; delete the index instead.
                    disabled={included && index.columnIds.length === 1}
                    onChange={(on) =>
                      apply((s) =>
                        updateIndex(s, table.id, index.id, {
                          columnIds: on
                            ? [...index.columnIds, column.id]
                            : index.columnIds.filter((id) => id !== column.id),
                        }),
                      )
                    }
                  >
                    {column.name}
                  </Toggle>
                )
              })}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[13px] text-muted">
                <input
                  type="checkbox"
                  className="accent-(--accent)"
                  checked={index.unique}
                  onChange={(e) =>
                    apply((s) => updateIndex(s, table.id, index.id, { unique: e.target.checked }))
                  }
                />
                Unique index
              </label>
              <IconButton
                label="Delete index"
                className="hover:text-danger"
                onClick={() => apply((s) => removeIndex(s, table.id, index.id))}
              >
                <X size={15} />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
      <Button
        className="mt-2"
        disabled={table.columns.length === 0}
        onClick={() => {
          // Start with the first column that is not the primary key: the PK is indexed already.
          const first = table.columns.find((c) => !c.primaryKey) ?? table.columns[0]
          apply((s) => addIndex(s, table.id, [first.id]))
        }}
      >
        <Plus size={14} /> Add index
      </Button>
    </section>
  )
}

function RelationsSection({ table }: { table: Table }) {
  const schema = useSchemaStore((s) => s.schema)
  const select = useUiStore((s) => s.select)
  const relations = schema.relations.filter(
    (r) => r.from.tableId === table.id || r.to.tableId === table.id,
  )
  const columnName = (tableId: string, columnId: string) => {
    const t = schema.tables.find((x) => x.id === tableId)
    return `${t?.name}.${t?.columns.find((c) => c.id === columnId)?.name}`
  }

  return (
    <section>
      <SectionTitle>Relations</SectionTitle>
      {relations.length === 0 ? (
        <p className="text-[13px] text-muted">
          None yet. On the canvas, drag from a column of this table to a column of another.
        </p>
      ) : (
        <ul className="space-y-1">
          {relations.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => select({ type: 'relation', id: r.id })}
                className="flex w-full items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5 text-left font-mono text-xs hover:border-muted/60"
              >
                <span translate="no" className="truncate">
                  {columnName(r.from.tableId, r.from.columnIds[0])} →{' '}
                  {columnName(r.to.tableId, r.to.columnIds[0])}
                </span>
                <span className="ml-auto shrink-0 text-muted">{RELATION_LABELS[r.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function TableEditor({ table }: { table: Table }) {
  const apply = useSchemaStore((s) => s.apply)
  const select = useUiStore((s) => s.select)

  return (
    <div className="space-y-6 p-3">
      <section>
        <label className="mb-1 block text-[13px] font-semibold" htmlFor="table-name">
          Table name
        </label>
        <Input
          id="table-name"
          className="w-full font-medium"
          value={table.name}
          onChange={(e) => apply((s) => updateTable(s, table.id, { name: e.target.value }))}
        />
        <div className="mt-2 flex items-center gap-1.5" role="radiogroup" aria-label="Table colour">
          {Array.from({ length: THREAD_COLOR_COUNT }, (_, color) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={table.color === color}
              aria-label={`Colour ${color + 1}`}
              onClick={() => apply((s) => updateTable(s, table.id, { color }))}
              className={cx(
                'size-5 rounded-full border-2 border-surface transition-shadow',
                table.color === color && 'ring-2 ring-ink',
              )}
              style={{ background: `var(--thread-${color})` }}
            />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>
          Columns <span className="font-normal text-muted">({table.columns.length})</span>
        </SectionTitle>
        <ul className="space-y-2">
          {table.columns.map((column, index) => (
            <ColumnEditor key={column.id} table={table} column={column} index={index} />
          ))}
        </ul>
        <Button className="mt-2" onClick={() => apply((s) => addColumn(s, table.id))}>
          <Plus size={14} /> Add column
        </Button>
      </section>

      <IndexesSection table={table} />
      <RelationsSection table={table} />

      <section className="border-t border-line pt-3">
        <Button
          variant="danger"
          onClick={() => {
            apply((s) => removeTable(s, table.id))
            select(null)
          }}
        >
          <Trash2 size={14} /> Delete table
        </Button>
        <p className="mt-1 text-xs text-muted">
          Also removes its relations. Undo with Ctrl+Z.
        </p>
      </section>
    </div>
  )
}
