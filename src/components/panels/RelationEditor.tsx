import { Trash2, Waypoints } from 'lucide-react'
import {
  createJunctionTable,
  primaryKeyColumns,
  removeRelation,
  updateRelation,
} from '../../core/model/operations'
import type { ReferentialAction, Relation } from '../../core/model/types'
import { useSchemaStore } from '../../store/schemaStore'
import { useUiStore } from '../../store/uiStore'
import { Button, Segmented, Select } from '../ui/controls'
import { ACTION_OPTIONS, KIND_OPTIONS } from './relationOptions'

export function RelationEditor({ relation }: { relation: Relation }) {
  const schema = useSchemaStore((s) => s.schema)
  const apply = useSchemaStore((s) => s.apply)
  const select = useUiStore((s) => s.select)

  const from = schema.tables.find((t) => t.id === relation.from.tableId)
  const to = schema.tables.find((t) => t.id === relation.to.tableId)
  if (!from || !to) return null
  const names = (table: typeof from, ids: string[]) =>
    ids.map((id) => table.columns.find((c) => c.id === id)?.name).join(', ')
  const isManyToMany = relation.kind === 'many-to-many'
  const canBuildJunction = primaryKeyColumns(from).length > 0 && primaryKeyColumns(to).length > 0

  return (
    <div className="space-y-5 p-3">
      <section>
        <h3 className="mb-1 text-[13px] font-semibold">Relation</h3>
        <p translate="no" className="font-mono text-xs leading-relaxed">
          {from.name}.{names(from, relation.from.columnIds)}
          <span className="text-muted"> {isManyToMany ? '↔' : 'references'} </span>
          {to.name}.{names(to, relation.to.columnIds)}
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-[13px] font-semibold">Type</h3>
        <Segmented
          label="Relation type"
          value={relation.kind}
          options={KIND_OPTIONS}
          onChange={(kind) => apply((s) => updateRelation(s, relation.id, { kind }))}
        />
        <p className="mt-2 text-[13px] text-muted">
          {relation.kind === 'one-to-one' &&
            `Each ${to.name} row has at most one ${from.name} row. The foreign key gets a UNIQUE constraint.`}
          {relation.kind === 'one-to-many' &&
            `One ${to.name} row can have many ${from.name} rows. ${from.name} holds the foreign key.`}
          {isManyToMany &&
            'A foreign key alone cannot express this. Until it has a junction table, this relation is only drawn and produces no SQL.'}
        </p>
        {isManyToMany && (
          <>
            <Button
              variant="primary"
              className="mt-3"
              disabled={!canBuildJunction}
              onClick={() => {
                const result = createJunctionTable(schema, from.id, to.id, relation.id)
                if (!result) return
                apply(() => result.schema)
                select({ type: 'table', id: result.table.id })
              }}
            >
              <Waypoints size={14} /> Create junction table
            </Button>
            {!canBuildJunction && (
              <p className="mt-1 text-xs text-danger">
                Both tables need a primary key for the junction table to reference.
              </p>
            )}
          </>
        )}
      </section>

      {!isManyToMany && (
        <section>
          <label className="mb-1 block text-[13px] font-semibold" htmlFor="on-delete">
            When a {to.name} row is deleted
          </label>
          <Select
            id="on-delete"
            className="w-full"
            value={relation.onDelete}
            onChange={(e) =>
              apply((s) =>
                updateRelation(s, relation.id, { onDelete: e.target.value as ReferentialAction }),
              )
            }
          >
            {ACTION_OPTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
        </section>
      )}

      <section className="border-t border-line pt-3">
        <Button
          variant="danger"
          onClick={() => {
            apply((s) => removeRelation(s, relation.id))
            select(null)
          }}
        >
          <Trash2 size={14} /> Delete relation
        </Button>
      </section>
    </div>
  )
}
