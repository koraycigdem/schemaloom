import { ReactFlowProvider, useReactFlow } from '@xyflow/react'
import { useCallback, useEffect, useRef } from 'react'
import { Canvas } from './components/canvas/Canvas'
import { TABLE_NODE_WIDTH } from './components/canvas/handles'
import { GenerateDialog } from './components/dialogs/GenerateDialog'
import { ImportSqlDialog } from './components/dialogs/ImportSqlDialog'
import { RelationDialog } from './components/dialogs/RelationDialog'
import { Toolbar } from './components/layout/Toolbar'
import { Dock } from './components/panels/Dock'
import { Toasts } from './components/ui/Toasts'
import { addTable } from './core/model/operations'
import { redo, undo, useSchemaStore } from './store/schemaStore'
import { openExample, saveProject } from './lib/projectActions'
import { useUiStore } from './store/uiStore'

function Workspace() {
  const theme = useUiStore((s) => s.theme)
  const pending = useUiStore((s) => s.pendingConnection)
  const importDialog = useUiStore((s) => s.importDialog)
  const generateOpen = useUiStore((s) => s.generateOpen)
  const canvasRef = useRef<HTMLDivElement>(null)
  const { screenToFlowPosition, fitView } = useReactFlow()

  /** Zooms to show every table, once React Flow has rendered the new layout. */
  const fitDiagram = useCallback(() => {
    setTimeout(() => void fitView({ padding: 0.15, maxZoom: 1, duration: 300 }), 50)
  }, [fitView])

  // The theme is a class on <html> so that plain CSS variables can switch with it.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  // Global shortcuts. Ctrl+Z / Ctrl+Shift+Z undo and redo, except while
  // typing, where inputs keep their own native undo. Ctrl+S saves the project.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() === 's') {
        e.preventDefault() // instead of the browser's "save page as"
        saveProject()
        return
      }
      if (e.key.toLowerCase() !== 'z') return
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  /** Adds a table in the middle of what the user currently sees, then selects it. */
  const handleAddTable = useCallback(() => {
    const box = canvasRef.current?.getBoundingClientRect()
    const center = screenToFlowPosition({
      x: (box?.left ?? 0) + (box?.width ?? 800) / 2,
      y: (box?.top ?? 0) + (box?.height ?? 600) / 2,
    })
    const { schema } = useSchemaStore.getState()
    // Nudge each new table so several clicks in a row do not stack them exactly.
    const nudge = (schema.tables.length % 5) * 24
    const result = addTable(schema, {
      x: Math.round(center.x - TABLE_NODE_WIDTH / 2 + nudge),
      y: Math.round(center.y - 60 + nudge),
    })
    useSchemaStore.getState().apply(() => result.schema)
    useUiStore.getState().select({ type: 'table', id: result.table.id })
    useUiStore.getState().setDockTab('design')
  }, [screenToFlowPosition])

  return (
    <div className="flex h-full flex-col">
      <Toolbar onAddTable={handleAddTable} fitDiagram={fitDiagram} />
      <div className="relative flex min-h-0 flex-1">
        <main ref={canvasRef} className="min-w-0 flex-1">
          <Canvas onAddTable={handleAddTable} onOpenExample={(id) => openExample(id, fitDiagram)} />
        </main>
        <Dock />
      </div>
      {/* `key` gives every new connection a fresh dialog with fresh state. */}
      {pending && (
        <RelationDialog
          key={`${pending.from.columnId}-${pending.to.columnId}`}
          pending={pending}
        />
      )}
      {importDialog && (
        <ImportSqlDialog initialSql={importDialog.initialSql} onImported={fitDiagram} />
      )}
      {generateOpen && <GenerateDialog onGenerated={fitDiagram} />}
      <Toasts />
    </div>
  )
}

export default function App() {
  // The provider lets components outside the canvas (the toolbar) talk to React Flow.
  return (
    <ReactFlowProvider>
      <Workspace />
    </ReactFlowProvider>
  )
}
