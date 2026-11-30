import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { cx } from '../../lib/cx'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  /** Draws a divider above this item. */
  separated?: boolean
}

/**
 * A dropdown menu following the WAI-ARIA menu button pattern: Enter or a
 * click opens it, arrow keys move between items, Esc and clicks outside close it.
 */
export function Menu({ label, icon, items }: { label: string; icon?: ReactNode; items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (!open) return
    itemRefs.current[0]?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    const index = itemRefs.current.findIndex((el) => el === document.activeElement)
    const count = items.length
    if (e.key === 'Escape') {
      setOpen(false)
      buttonRef.current?.focus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      itemRefs.current[(index + step + count) % count]?.focus()
    }
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-raised',
          open && 'bg-raised',
        )}
      >
        {icon}
        {label}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute top-full left-0 z-40 mt-1 w-60 rounded-lg border border-line bg-surface p-1 shadow-xl"
        >
          {items.map((item, i) => (
            <div key={item.label}>
              {item.separated && <div className="my-1 h-px bg-line" role="separator" />}
              <button
                ref={(el) => {
                  itemRefs.current[i] = el
                }}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
                className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-ink hover:bg-raised focus:bg-raised focus:outline-none"
              >
                <span className="flex w-4 justify-center text-muted">{item.icon}</span>
                {item.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
