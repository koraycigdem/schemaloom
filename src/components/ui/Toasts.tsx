import { X } from 'lucide-react'
import { cx } from '../../lib/cx'
import { useToastStore } from '../../store/toastStore'

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    // aria-live makes screen readers announce each new message.
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={cx(
            'pointer-events-auto flex max-w-[min(480px,calc(100vw-2rem))] items-center gap-2 rounded-lg py-2 pr-2 pl-3.5 text-[13px] shadow-lg',
            t.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-surface',
          )}
        >
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
