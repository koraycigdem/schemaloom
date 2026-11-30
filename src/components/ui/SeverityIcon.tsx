import { CircleAlert, Lightbulb, TriangleAlert } from 'lucide-react'
import type { Severity } from '../../core/lint'

/** Shape and colour both encode severity, so it reads without colour vision too. */
export function SeverityIcon({
  severity,
  size = 14,
  className,
}: {
  severity: Severity
  size?: number
  className?: string
}) {
  const props = { size, className, 'aria-label': severity }
  if (severity === 'error') return <CircleAlert {...props} style={{ color: 'var(--danger)' }} />
  if (severity === 'warning') return <TriangleAlert {...props} style={{ color: 'var(--thread-2)' }} />
  return <Lightbulb {...props} style={{ color: 'var(--accent)' }} />
}
