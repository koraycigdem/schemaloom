/**
 * Schema operations.
 *
 * Every function here is pure: it takes a schema and returns a new one
 * without touching the original. That gives us three things for free:
 * the store stays tiny, undo/redo is just "keep the previous object",
 * and every editing rule can be unit tested without rendering anything.
 */
import { estimatedTableHeight, TABLE_WIDTH } from '../layout/geometry'
import { newId } from './ids'
import type { Column, Index, LogicalType, Relation, RelationKind, Schema, Table } from './types'

export const THREAD_COLOR_COUNT = 6

export function emptySchema(name = 'Untitled schema'): Schema {
  return { name, tables: [], relations: [] }
}

export function makeColumn(partial: Partial<Column> = {}): Column {
  return {
    id: newId(),
    name: 'column',
    type: { kind: 'varchar', length: 255 },
    primaryKey: false,
    nullable: true,
    unique: false,
    autoIncrement: false,
    ...partial,
  }
}

/** The conventional surrogate key every new table starts with. */
export function makeIdColumn(): Column {
  return makeColumn({
    name: 'id',
    type: { kind: 'integer' },
    primaryKey: true,
    nullable: false,
    autoIncrement: true,
  })
}

/** Returns `base`, or `base_2`, `base_3`... if the name is already taken. */
export function uniqueName(base: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(base.toLowerCase())) return base
  let n = 2
  while (used.has(`${base}_${n}`.toLowerCase())) n++
  return `${base}_${n}`
}

export function findTable(schema: Schema, tableId: string): Table | undefined {
  return schema.tables.find((t) => t.id === tableId)
}

export function primaryKeyColumns(table: Table): Column[] {
  return table.columns.filter((c) => c.primaryKey)
}

function mapTable(schema: Schema, tableId: string, fn: (t: Table) => Table): Schema {
  return { ...schema, tables: schema.tables.map((t) => (t.id === tableId ? fn(t) : t)) }
}

// ── Tables ──────────────────────────────────────────────────────────────

export function addTable(
  schema: Schema,
  position: { x: number; y: number },
  partial: Partial<Table> = {},
): { schema: Schema; table: Table } {
  const table: Table = {
    id: newId(),
    name: uniqueName(
      'new_table',
      schema.tables.map((t) => t.name),
    ),
    columns: [makeIdColumn()],
    indexes: [],
    position,
    color: schema.tables.length % THREAD_COLOR_COUNT,
    ...partial,
  }
  return { schema: { ...schema, tables: [...schema.tables, table] }, table }
}

export function updateTable(
  schema: Schema,
  tableId: string,
  patch: Partial<Pick<Table, 'name' | 'position' | 'color'>>,
): Schema {
  return mapTable(schema, tableId, (t) => ({ ...t, ...patch }))
}

/** Removes a table together with every relation that touches it. */
export function removeTable(schema: Schema, tableId: string): Schema {
  return {
    ...schema,
    tables: schema.tables.filter((t) => t.id !== tableId),
    relations: schema.relations.filter(
      (r) => r.from.tableId !== tableId && r.to.tableId !== tableId,
    ),
  }
}

// ── Columns ─────────────────────────────────────────────────────────────

export function addColumn(schema: Schema, tableId: string, partial: Partial<Column> = {}): Schema {
  return mapTable(schema, tableId, (t) => {
    const name = uniqueName(
      partial.name ?? 'column',
      t.columns.map((c) => c.name),
    )
    return { ...t, columns: [...t.columns, makeColumn({ ...partial, name })] }
  })
}

export function updateColumn(
  schema: Schema,
  tableId: string,
  columnId: string,
  patch: Partial<Omit<Column, 'id'>>,
): Schema {
  return mapTable(schema, tableId, (t) => ({
    ...t,
    columns: t.columns.map((c) => {
      if (c.id !== columnId) return c
      const next = { ...c, ...patch }
      // A primary key column can never be NULL, so keep the two flags consistent.
      if (next.primaryKey) next.nullable = false
      // Auto-increment only makes sense on whole-number types.
      if (!isIntegerKind(next.type)) next.autoIncrement = false
      return next
    }),
  }))
}

export function isIntegerKind(type: LogicalType): boolean {
  return type.kind === 'integer' || type.kind === 'bigint' || type.kind === 'smallint'
}

/**
 * Removes a column and cleans up everything that referred to it:
 * relations using the column are dropped, and indexes lose the column
 * (an index left with no columns is dropped too).
 */
export function removeColumn(schema: Schema, tableId: string, columnId: string): Schema {
  const next = mapTable(schema, tableId, (t) => ({
    ...t,
    columns: t.columns.filter((c) => c.id !== columnId),
    indexes: t.indexes
      .map((i) => ({ ...i, columnIds: i.columnIds.filter((id) => id !== columnId) }))
      .filter((i) => i.columnIds.length > 0),
  }))
  return {
    ...next,
    relations: next.relations.filter(
      (r) =>
        !(r.from.tableId === tableId && r.from.columnIds.includes(columnId)) &&
        !(r.to.tableId === tableId && r.to.columnIds.includes(columnId)),
    ),
  }
}

export function moveColumn(schema: Schema, tableId: string, columnId: string, dir: -1 | 1): Schema {
  return mapTable(schema, tableId, (t) => {
    const i = t.columns.findIndex((c) => c.id === columnId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= t.columns.length) return t
    const columns = [...t.columns]
    ;[columns[i], columns[j]] = [columns[j], columns[i]]
    return { ...t, columns }
  })
}

// ── Indexes ─────────────────────────────────────────────────────────────

export function addIndex(schema: Schema, tableId: string, columnIds: string[]): Schema {
  if (columnIds.length === 0) return schema
  const index: Index = { id: newId(), columnIds, unique: false }
  return mapTable(schema, tableId, (t) => ({ ...t, indexes: [...t.indexes, index] }))
}

export function updateIndex(
  schema: Schema,
  tableId: string,
  indexId: string,
  patch: Partial<Omit<Index, 'id'>>,
): Schema {
  return mapTable(schema, tableId, (t) => ({
    ...t,
    indexes: t.indexes.map((i) => (i.id === indexId ? { ...i, ...patch } : i)),
  }))
}

export function removeIndex(schema: Schema, tableId: string, indexId: string): Schema {
  return mapTable(schema, tableId, (t) => ({
    ...t,
    indexes: t.indexes.filter((i) => i.id !== indexId),
  }))
}

// ── Relations ───────────────────────────────────────────────────────────

export interface RelationInput {
  kind: RelationKind
  from: { tableId: string; columnIds: string[] }
  to: { tableId: string; columnIds: string[] }
  onDelete?: Relation['onDelete']
}

export function addRelation(schema: Schema, input: RelationInput): Schema {
  const relation: Relation = { id: newId(), onDelete: 'no action', ...input }
  return { ...schema, relations: [...schema.relations, relation] }
}

export function updateRelation(
  schema: Schema,
  relationId: string,
  patch: Partial<Pick<Relation, 'kind' | 'onDelete'>>,
): Schema {
  return {
    ...schema,
    relations: schema.relations.map((r) => (r.id === relationId ? { ...r, ...patch } : r)),
  }
}

export function removeRelation(schema: Schema, relationId: string): Schema {
  return { ...schema, relations: schema.relations.filter((r) => r.id !== relationId) }
}

/** `books` -> `book`, `categories` -> `category`. Good enough for naming FK columns. */
export function singularize(name: string): string {
  if (/ies$/i.test(name)) return name.replace(/ies$/i, 'y')
  if (/(sses|xes|zes|ches|shes)$/i.test(name)) return name.replace(/es$/i, '')
  if (/s$/i.test(name) && !/ss$/i.test(name)) return name.replace(/s$/i, '')
  return name
}

/**
 * Builds the junction table that implements a many-to-many relation.
 *
 * For tables A and B it creates a table `a_b` with one foreign key column per
 * primary key column of A and B. Those columns together form the composite
 * primary key, so the same pair can never be linked twice. Deleting a row on
 * either side cascades to its links.
 *
 * If `replaceRelationId` is given, that conceptual many-to-many relation is
 * removed, since the junction table now does its job.
 *
 * Returns `null` when either table has no primary key: there would be nothing
 * for the foreign keys to reference.
 */
export function createJunctionTable(
  schema: Schema,
  tableAId: string,
  tableBId: string,
  replaceRelationId?: string,
): { schema: Schema; table: Table } | null {
  const a = findTable(schema, tableAId)
  const b = findTable(schema, tableBId)
  if (!a || !b) return null
  const aPk = primaryKeyColumns(a)
  const bPk = primaryKeyColumns(b)
  if (aPk.length === 0 || bPk.length === 0) return null

  const taken: string[] = []
  // One FK column per referenced PK column, e.g. `student_id` for students.id.
  const fkColumns = (target: Table, pk: Column[]): Column[] =>
    pk.map((pkCol) => {
      const name = uniqueName(`${singularize(target.name)}_${pkCol.name}`, taken)
      taken.push(name)
      return makeColumn({ name, type: { ...pkCol.type }, primaryKey: true, nullable: false })
    })
  const aCols = fkColumns(a, aPk)
  const bCols = fkColumns(b, bPk)

  const table: Table = {
    id: newId(),
    name: uniqueName(
      `${singularize(a.name)}_${b.name}`,
      schema.tables.map((t) => t.name),
    ),
    columns: [...aCols, ...bCols],
    indexes: [],
    // Horizontally between the two tables, and below both so it does not cover them.
    position: {
      x: Math.round((a.position.x + b.position.x) / 2),
      y: Math.max(a.position.y + estimatedTableHeight(a), b.position.y + estimatedTableHeight(b)) + 60,
    },
    color: schema.tables.length % THREAD_COLOR_COUNT,
  }

  let next: Schema = { ...schema, tables: [...schema.tables, table] }
  if (replaceRelationId) next = removeRelation(next, replaceRelationId)
  next = addRelation(next, {
    kind: 'one-to-many',
    from: { tableId: table.id, columnIds: aCols.map((c) => c.id) },
    to: { tableId: a.id, columnIds: aPk.map((c) => c.id) },
    onDelete: 'cascade',
  })
  next = addRelation(next, {
    kind: 'one-to-many',
    from: { tableId: table.id, columnIds: bCols.map((c) => c.id) },
    to: { tableId: b.id, columnIds: bPk.map((c) => c.id) },
    onDelete: 'cascade',
  })
  return { schema: next, table }
}

/** Ids of columns that hold a foreign key, used to badge them on the diagram. */
export function foreignKeyColumnIds(schema: Schema): Set<string> {
  const ids = new Set<string>()
  for (const r of schema.relations) {
    if (r.kind === 'many-to-many') continue
    for (const id of r.from.columnIds) ids.add(id)
  }
  return ids
}

/**
 * Adds the tables and relations of `incoming` to `base`, to the right of the
 * existing tables. Clashing table names get a numeric suffix; ids are already
 * unique, so relations inside `incoming` keep working.
 */
export function mergeSchemas(base: Schema, incoming: Schema): Schema {
  const rightEdge = Math.max(0, ...base.tables.map((t) => t.position.x + TABLE_WIDTH))
  const offset = base.tables.length > 0 ? rightEdge + 120 : 0
  const taken = base.tables.map((t) => t.name)

  const tables = incoming.tables.map((t, i) => {
    const name = uniqueName(t.name, taken)
    taken.push(name)
    return {
      ...t,
      name,
      position: { x: t.position.x + offset, y: t.position.y },
      color: (base.tables.length + i) % THREAD_COLOR_COUNT,
    }
  })
  return {
    ...base,
    tables: [...base.tables, ...tables],
    relations: [...base.relations, ...incoming.relations],
  }
}
