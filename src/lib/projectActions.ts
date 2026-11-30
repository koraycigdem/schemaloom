import { serializeProject } from '../core/io/projectFile'
import { EXAMPLES } from '../examples'
import { useUiStore } from '../store/uiStore'
import { useSchemaStore } from '../store/schemaStore'
import { toast } from '../store/toastStore'
import { downloadText, fileSlug } from './download'

/** Shared by the File menu and the Ctrl+S shortcut. */
export function saveProject(): void {
  const { schema } = useSchemaStore.getState()
  const filename = `${fileSlug(schema.name)}.schemaloom.json`
  downloadText(filename, serializeProject(schema), 'application/json')
  toast(`Saved ${filename}.`)
}

/** Replaces the schema with an example. Undo brings the previous schema back. */
export async function openExample(id: string, afterOpen: () => void): Promise<void> {
  const example = EXAMPLES.find((e) => e.id === id)
  if (!example) return
  const schema = await example.load()
  useSchemaStore.getState().apply(() => schema)
  useUiStore.getState().select(null)
  afterOpen()
  toast(`Opened the ${example.label} example. Ctrl+Z brings your previous schema back.`)
}
