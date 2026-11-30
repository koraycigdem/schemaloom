import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DialectId } from '../core/sql/generator'

export type Selection = { type: 'table' | 'relation'; id: string } | null
export type DockTab = 'design' | 'sql' | 'checks'

/** The issue the user clicked in the Checks panel, and what it points at. */
export interface Focus {
  issueId: string
  tableId: string
  columnIds: string[]
}

/** A connection the user just drew, waiting for the relation dialog to confirm it. */
export interface PendingConnection {
  from: { tableId: string; columnId: string }
  to: { tableId: string; columnId: string }
}

interface UiState {
  theme: 'light' | 'dark'
  dialect: DialectId
  dockTab: DockTab
  /** The side panel can be hidden to give the canvas the whole width (tablets). */
  dockOpen: boolean
  selection: Selection
  pendingConnection: PendingConnection | null
  /** The import dialog, optionally pre-filled with the text of an opened .sql file. */
  importDialog: { initialSql: string } | null
  focus: Focus | null
  generateOpen: boolean
  setTheme: (theme: 'light' | 'dark') => void
  setDialect: (dialect: DialectId) => void
  setDockTab: (tab: DockTab) => void
  setDockOpen: (open: boolean) => void
  select: (selection: Selection) => void
  setPendingConnection: (pending: PendingConnection | null) => void
  setImportDialog: (dialog: { initialSql: string } | null) => void
  /** Selects the issue's table and highlights its columns, without leaving the Checks tab. */
  focusIssue: (focus: Focus) => void
  setGenerateOpen: (open: boolean) => void
}

/**
 * UI state lives apart from the schema on purpose: selecting a table or
 * switching theme is not part of the document, so it must not create undo
 * steps or end up in an exported file.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      dialect: 'postgres',
      dockTab: 'sql',
      // Start closed on narrow screens, where the panel would cover the canvas.
      dockOpen: window.innerWidth >= 1024,
      selection: null,
      pendingConnection: null,
      importDialog: null,
      focus: null,
      generateOpen: false,
      setTheme: (theme) => set({ theme }),
      setDialect: (dialect) => set({ dialect }),
      // Asking for a tab means wanting to see it, so the panel opens too.
      setDockTab: (dockTab) => set({ dockTab, dockOpen: true }),
      setDockOpen: (dockOpen) => set({ dockOpen }),
      // Any other selection ends the highlight of a clicked issue.
      select: (selection) => set({ selection, focus: null }),
      setGenerateOpen: (generateOpen) => set({ generateOpen }),
      focusIssue: (focus) => set({ focus, selection: { type: 'table', id: focus.tableId } }),
      setPendingConnection: (pendingConnection) => set({ pendingConnection }),
      setImportDialog: (importDialog) => set({ importDialog }),
    }),
    {
      name: 'schemaloom:ui',
      // Only preferences are remembered between visits.
      partialize: (s) => ({ theme: s.theme, dialect: s.dialect, dockTab: s.dockTab }),
    },
  ),
)
