import type { Schema } from '../model/types'

/**
 * - error: the generated SQL will fail, or data integrity is not enforced.
 * - warning: works, but is a design or performance problem.
 * - hint: a convention or normalization question worth a second look.
 */
export type Severity = 'error' | 'warning' | 'hint'

export type Category = 'integrity' | 'performance' | 'naming' | 'normalization'

export interface QuickFix {
  /** Button text, e.g. "Add index". */
  label: string
  /** Confirmation after the fix, e.g. "Added an index on orders(customer_id)." */
  done: string
  apply: (schema: Schema) => Schema
}

export interface Issue {
  /** Stable across re-runs, so the UI can keep track of a selected issue. */
  id: string
  rule: string
  severity: Severity
  category: Category
  /** The table to highlight when the issue is clicked. */
  tableId: string
  /** Columns to highlight inside that table. */
  columnIds: string[]
  /** One sentence: what is wrong. */
  message: string
  /** Why it matters, in plain words. Doubles as a short lesson. */
  why: string
  fix?: QuickFix
}

/**
 * A rule is a pure function from a schema to the issues it finds. Rules know
 * nothing about each other or about React, so adding one means writing one
 * function and listing it in `index.ts`.
 */
export type Rule = (schema: Schema) => Issue[]

export function issue(
  rule: string,
  fields: Omit<Issue, 'id' | 'rule'>,
): Issue {
  return {
    id: `${rule}:${fields.tableId}:${fields.columnIds.join(',')}`,
    rule,
    ...fields,
  }
}
