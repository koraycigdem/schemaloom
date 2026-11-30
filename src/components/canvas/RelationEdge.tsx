import { BaseEdge, type Edge, type EdgeProps, getSmoothStepPath } from '@xyflow/react'
import { memo } from 'react'
import type { RelationKind } from '../../core/model/types'
import { THREAD_COLOR_COUNT } from '../../core/model/operations'

export type RelationEdgeType = Edge<{ kind: RelationKind; color: number }, 'relation'>

/**
 * Line endings in crow's foot notation: a bar means "one", a three-pronged
 * foot means "many". There is one pair per thread colour because an SVG
 * marker cannot inherit the colour of the line it is attached to in every browser.
 */
export function RelationMarkers() {
  return (
    // The id lets the image export copy these definitions into the exported picture.
    <svg id="sl-markers" className="pointer-events-none absolute size-0" aria-hidden>
      <defs>
        {Array.from({ length: THREAD_COLOR_COUNT }, (_, color) => (
          <g key={color} stroke={`var(--thread-${color})`} strokeWidth="1.6" fill="none">
            <marker
              id={`sl-one-${color}`}
              viewBox="0 0 14 14"
              markerWidth="14"
              markerHeight="14"
              refX="13"
              refY="7"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M6 2V12" strokeLinecap="round" />
            </marker>
            <marker
              id={`sl-many-${color}`}
              viewBox="0 0 14 14"
              markerWidth="14"
              markerHeight="14"
              refX="13"
              refY="7"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M3 7L13 2M3 7L13 12" strokeLinecap="round" />
            </marker>
          </g>
        ))}
      </defs>
    </svg>
  )
}

function RelationEdgeComponent({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<RelationEdgeType>) {
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 12,
    offset: 22,
  })
  const kind = data?.kind ?? 'one-to-many'
  const color = data?.color ?? 0

  // The edge runs from the foreign key side (source) to the referenced side (target).
  const sourceEnd = kind === 'one-to-one' ? 'one' : 'many'
  const targetEnd = kind === 'many-to-many' ? 'many' : 'one'

  return (
    <BaseEdge
      path={path}
      interactionWidth={18}
      markerStart={`url(#sl-${sourceEnd}-${color})`}
      markerEnd={`url(#sl-${targetEnd}-${color})`}
      style={{
        stroke: `var(--thread-${color})`,
        strokeWidth: selected ? 2.6 : 1.6,
        // Dashed = conceptual: a many-to-many with no junction table produces no SQL.
        strokeDasharray: kind === 'many-to-many' ? '6 5' : undefined,
      }}
    />
  )
}

export const RelationEdge = memo(RelationEdgeComponent)
