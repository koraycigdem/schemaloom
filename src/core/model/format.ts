import type { LogicalType, RelationKind } from './types'

/** Human-readable type, e.g. `varchar(255)` or `decimal(10,2)`. */
export function formatType(type: LogicalType): string {
  if (type.kind === 'varchar' || type.kind === 'char') return `${type.kind}(${type.length ?? 255})`
  if (type.kind === 'decimal') return `decimal(${type.precision ?? 10},${type.scale ?? 2})`
  return type.kind
}

export const RELATION_LABELS: Record<RelationKind, string> = {
  'one-to-one': '1 : 1',
  'one-to-many': '1 : N',
  'many-to-many': 'N : N',
}
