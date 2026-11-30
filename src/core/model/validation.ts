import { z } from 'zod/mini'
import { TYPE_KINDS, type Schema } from './types'

/**
 * Runtime validation for schemas that come from outside the app: an imported
 * JSON file or whatever is in localStorage. TypeScript types disappear at
 * runtime, so without this a hand-edited file could crash the editor.
 *
 * zod/mini is the tree-shakable build of zod: same checks, a fraction of the
 * bundle size, which matters because this runs on every page load.
 */
const id = z.string().check(z.minLength(1))
const positiveInt = z.int().check(z.positive())

const columnSchema = z.object({
  id,
  name: z.string(),
  type: z.object({
    kind: z.enum(TYPE_KINDS),
    length: z.optional(positiveInt),
    precision: z.optional(positiveInt),
    scale: z.optional(z.int().check(z.nonnegative())),
  }),
  primaryKey: z.boolean(),
  nullable: z.boolean(),
  unique: z.boolean(),
  autoIncrement: z.boolean(),
  defaultValue: z.optional(z.string()),
})

const tableSchema = z.object({
  id,
  name: z.string(),
  columns: z.array(columnSchema),
  indexes: z.array(z.object({ id, columnIds: z.array(z.string()), unique: z.boolean() })),
  position: z.object({ x: z.number(), y: z.number() }),
  color: z.int().check(z.nonnegative()),
})

const endSchema = z.object({
  tableId: z.string(),
  columnIds: z.array(z.string()).check(z.minLength(1)),
})

const relationSchema = z.object({
  id,
  kind: z.enum(['one-to-one', 'one-to-many', 'many-to-many']),
  from: endSchema,
  to: endSchema,
  onDelete: z.enum(['no action', 'cascade', 'set null', 'restrict']),
})

export const schemaSchema = z.object({
  name: z.string(),
  tables: z.array(tableSchema),
  relations: z.array(relationSchema),
})

/**
 * Validates the shape, then drops references that point nowhere: a relation
 * to a deleted table, an index on a missing column. The shape check rejects
 * the file; the reference check repairs it, because a mostly-valid file is
 * still worth opening.
 */
export function validateSchema(input: unknown): { schema: Schema; repaired: number } {
  const schema = schemaSchema.parse(input) as Schema
  let repaired = 0

  const columnsOf = new Map(schema.tables.map((t) => [t.id, new Set(t.columns.map((c) => c.id))]))
  const tables = schema.tables.map((t) => {
    const ids = columnsOf.get(t.id)!
    const indexes = t.indexes
      .map((i) => ({ ...i, columnIds: i.columnIds.filter((id) => ids.has(id)) }))
      .filter((i) => i.columnIds.length > 0)
    repaired += t.indexes.length - indexes.length
    return { ...t, indexes }
  })
  const relations = schema.relations.filter((r) => {
    const ok = [r.from, r.to].every((end) => {
      const ids = columnsOf.get(end.tableId)
      return ids !== undefined && end.columnIds.every((id) => ids.has(id))
    })
    if (!ok) repaired++
    return ok
  })

  return { schema: { ...schema, tables, relations }, repaired }
}
