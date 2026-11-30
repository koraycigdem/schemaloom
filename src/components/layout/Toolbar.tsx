import { useReactFlow } from '@xyflow/react'
import {
  FileCode2,
  FileJson,
  FilePlus2,
  FolderOpen,
  ImageDown,
  BookOpen,
  LayoutGrid,
  PanelRightClose,
  PanelRightOpen,
  MessageSquareText,
  Moon,
  Plus,
  Redo2,
  Sun,
  Undo2,
} from 'lucide-react'
import { useStore } from 'zustand'
import { parseProject, ProjectFileError } from '../../core/io/projectFile'
import { emptySchema } from '../../core/model/operations'
import { downloadText, downloadUrl, fileSlug, pickTextFile } from '../../lib/download'
import { schemaToSvg } from '../../core/export/svg'
import { currentPalette, exportPng } from '../../lib/exportImage'
import { openExample, saveProject } from '../../lib/projectActions'
import { EXAMPLES } from '../../examples'
import { redo, undo, useSchemaStore } from '../../store/schemaStore'
import { toast, toastError } from '../../store/toastStore'
import { useUiStore } from '../../store/uiStore'
import { Button, IconButton } from '../ui/controls'
import { Menu } from '../ui/Menu'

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

export function Toolbar({ onAddTable, fitDiagram }: { onAddTable: () => void; fitDiagram: () => void }) {
  const name = useSchemaStore((s) => s.schema.name)
  const apply = useSchemaStore((s) => s.apply)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const select = useUiStore((s) => s.select)
  const openImport = useUiStore((s) => s.setImportDialog)
  const openGenerate = useUiStore((s) => s.setGenerateOpen)
  const dockOpen = useUiStore((s) => s.dockOpen)
  const setDockOpen = useUiStore((s) => s.setDockOpen)
  const { getNodes } = useReactFlow()
  // Subscribing to the history store keeps the undo/redo buttons' disabled state live.
  const canUndo = useStore(useSchemaStore.temporal, (s) => s.pastStates.length > 0)
  const canRedo = useStore(useSchemaStore.temporal, (s) => s.futureStates.length > 0)

  const slug = () => fileSlug(useSchemaStore.getState().schema.name)

  const openProject = async () => {
    const file = await pickTextFile('.json,application/json')
    if (!file) return
    try {
      const { schema, repaired } = parseProject(file.text)
      apply(() => schema)
      select(null)
      fitDiagram()
      toast(
        repaired > 0
          ? `Opened ${file.name}. Removed ${repaired} broken reference${repaired === 1 ? '' : 's'}.`
          : `Opened ${file.name}.`,
      )
    } catch (e) {
      toastError(e instanceof ProjectFileError ? e.message : 'This file could not be opened.')
    }
  }

  const exportImage = async (format: 'png' | 'svg') => {
    try {
      if (format === 'png') {
        downloadUrl(`${slug()}.png`, await exportPng(getNodes()))
      } else {
        const svg = schemaToSvg(useSchemaStore.getState().schema, currentPalette())
        downloadText(`${slug()}.svg`, svg, 'image/svg+xml')
      }
    } catch (e) {
      toastError(e instanceof Error ? e.message : 'The image could not be created.')
    }
  }

  const tidyUp = async () => {
    // The layout engine (dagre) is loaded the first time it is needed.
    const { layoutSchema } = await import('../../core/layout/autoLayout')
    apply(layoutSchema)
    fitDiagram()
  }

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-3">
      <Logo />
      <span className="ml-0.5 text-[15px] font-semibold tracking-tight max-md:hidden">SchemaLoom</span>
      <span className="mx-1.5 h-5 w-px bg-line max-md:hidden" />
      <Menu
        label="File"
        items={[
          {
            label: 'New empty schema',
            icon: <FilePlus2 size={15} />,
            onSelect: () => {
              apply(() => emptySchema())
              select(null)
              toast('Started a new schema. Ctrl+Z brings the old one back.')
            },
          },
          { label: 'Open project…', icon: <FolderOpen size={15} />, onSelect: openProject },
          { label: 'Save project', icon: <FileJson size={15} />, onSelect: saveProject },
          {
            label: 'Import SQL…',
            icon: <FileCode2 size={15} />,
            onSelect: () => openImport({ initialSql: '' }),
            separated: true,
          },
          {
            label: 'Export as PNG',
            icon: <ImageDown size={15} />,
            onSelect: () => exportImage('png'),
            separated: true,
          },
          { label: 'Export as SVG', icon: <ImageDown size={15} />, onSelect: () => exportImage('svg') },
          ...EXAMPLES.map((example, i) => ({
            label: `Example: ${example.label}`,
            icon: <BookOpen size={15} />,
            separated: i === 0,
            onSelect: () => openExample(example.id, fitDiagram),
          })),
        ]}
      />
      <input
        aria-label="Schema name"
        className="h-8 w-44 min-w-0 rounded-md max-sm:hidden border border-transparent bg-transparent px-2 text-[13px] font-medium hover:border-line focus:border-accent focus:outline-none"
        value={name}
        spellCheck={false}
        onChange={(e) => apply((s) => ({ ...s, name: e.target.value }))}
      />

      <div className="ml-auto flex items-center gap-1">
        <IconButton label="Tidy up the layout" onClick={tidyUp}>
          <LayoutGrid size={16} />
        </IconButton>
        <span className="mx-1 h-5 w-px bg-line" />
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
        <IconButton
          label={dockOpen ? 'Hide the side panel' : 'Show the side panel'}
          onClick={() => setDockOpen(!dockOpen)}
        >
          {dockOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
        </IconButton>
        <Button className="ml-1" onClick={() => openGenerate(true)} title="Describe a system and let Claude propose the tables">
          <MessageSquareText size={15} /> <span className="max-lg:hidden">Describe</span>
        </Button>
        <Button variant="primary" className="ml-1" onClick={onAddTable}>
          <Plus size={15} /> Add table
        </Button>
      </div>
    </header>
  )
}
