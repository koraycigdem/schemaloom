import type { ReferentialAction, RelationKind } from '../../core/model/types'

export const KIND_OPTIONS: { value: RelationKind; label: string }[] = [
  { value: 'one-to-one', label: 'One to one' },
  { value: 'one-to-many', label: 'One to many' },
  { value: 'many-to-many', label: 'Many to many' },
]

export const ACTION_OPTIONS: { value: ReferentialAction; label: string }[] = [
  { value: 'no action', label: 'No action (block the delete)' },
  { value: 'restrict', label: 'Restrict (block the delete)' },
  { value: 'cascade', label: 'Cascade (delete these rows too)' },
  { value: 'set null', label: 'Set null (keep rows, clear the link)' },
]
