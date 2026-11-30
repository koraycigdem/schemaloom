import type { Schema } from '../model/types'
import {
  conceptualManyToMany,
  duplicateNames,
  emptyTable,
  foreignKeyTargets,
  missingPrimaryKey,
} from './rules/integrity'
import { namingStyle, reservedWords, tablePlurality, unsafeNames } from './rules/naming'
import {
  multiValuedColumns,
  partialDependency,
  repeatingGroups,
  transitiveDependency,
} from './rules/normalization'
import { unindexedForeignKey } from './rules/performance'
import type { Issue, Rule, Severity } from './types'

export type { Category, Issue, QuickFix, Severity } from './types'

/** Every rule, in the order their issues are listed within a severity. */
export const RULES: Rule[] = [
  emptyTable,
  duplicateNames,
  foreignKeyTargets,
  missingPrimaryKey,
  conceptualManyToMany,
  unindexedForeignKey,
  unsafeNames,
  repeatingGroups,
  multiValuedColumns,
  partialDependency,
  transitiveDependency,
  reservedWords,
  namingStyle,
  tablePlurality,
]

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, hint: 2 }

/**
 * Runs every rule and sorts the result: errors first, then by the table's
 * position in the schema so related issues sit together.
 */
export function checkSchema(schema: Schema): Issue[] {
  const tableOrder = new Map(schema.tables.map((t, i) => [t.id, i]))
  const issues = RULES.flatMap((rule) => rule(schema))
  // Sort is stable, so rule order is kept inside each severity and table.
  return issues.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      (tableOrder.get(a.tableId) ?? 0) - (tableOrder.get(b.tableId) ?? 0),
  )
}

/**
 * Memoised per schema object. The schema is immutable, so a new object means
 * a change and the same object means the same issues; the canvas and the
 * panel can both ask without running the rules twice.
 */
const cache = new WeakMap<Schema, Issue[]>()
export function checkSchemaCached(schema: Schema): Issue[] {
  let issues = cache.get(schema)
  if (!issues) {
    issues = checkSchema(schema)
    cache.set(schema, issues)
  }
  return issues
}
