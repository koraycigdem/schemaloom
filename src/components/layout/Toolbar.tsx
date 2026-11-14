import { Moon, Plus, Redo2, Sun, Undo2 } from 'lucide-react'
import { useStore } from 'zustand'
import { redo, undo, useSchemaStore } from '../../store/schemaStore'
import { useUiStore } from '../../store/uiStore'
import { Button, IconButton } from '../ui/controls'

function Logo() {
  // Three warp threads crossed by two coloured weft threads: a loom, and also a table grid.
  return (
    <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <g fill="none" strokeWidth="2.6" strokeLinecap="round">
        <path d="M9 7v18M16 7v18M23 7v18" stroke="var(--accent-ink)" opacity=".9" />
        <path d="M5 12h22" stroke="var(--thread-2)" />
        <path d="M5 20h22" stroke="var(--thread-3)" />
      </g>
    </svg>
  )
}

export function Toolbar({ onAddTable }: { onAddTable: () => void }) {
  const name = useSchemaStore((s) => s.schema.name)
  const apply = useSchemaStore((s) => s.apply)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  // Subscribing to the history store keeps the undo/redo buttons' disabled state live.
  const canUndo = useStore(useSchemaStore.temporal, (s) => s.pastStates.length > 0)
  const canRedo = useStore(useSchemaStore.temporal, (s) => s.futureStates.length > 0)

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-3">
      <Logo />
      <span className="text-[15px] font-semibold tracking-tight max-md:hidden">SchemaLoom</span>
      <span className="mx-1 h-5 w-px bg-line max-md:hidden" />
      <input
        aria-label="Schema name"
        className="h-8 w-44 min-w-0 rounded-md border border-transparent bg-transparent px-2 text-[13px] font-medium hover:border-line focus:border-accent focus:outline-none"
        value={name}
        spellCheck={false}
        onChange={(e) => apply((s) => ({ ...s, name: e.target.value }))}
      />

      <div className="ml-auto flex items-center gap-1">
        <IconButton label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
          <Undo2 size={16} />
        </IconButton>
        <IconButton label="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo}>
          <Redo2 size={16} />
        </IconButton>
        <IconButton
          label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </IconButton>
        <Button variant="primary" className="ml-1" onClick={onAddTable}>
          <Plus size={15} /> Add table
        </Button>
      </div>
    </header>
  )
}
