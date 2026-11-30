import hljs from 'highlight.js/lib/core'
import sql from 'highlight.js/lib/languages/sql'
import { Check, Copy, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DIALECT_IDS, DIALECTS, generateSql } from '../../core/sql/generator'
import { downloadText, fileSlug } from '../../lib/download'
import { useSchemaStore } from '../../store/schemaStore'
import { useUiStore } from '../../store/uiStore'
import { Button, Segmented } from '../ui/controls'

// Registering only the SQL grammar keeps highlight.js to a few kilobytes.
hljs.registerLanguage('sql', sql)

const DIALECT_OPTIONS = DIALECT_IDS.map((id) => ({ value: id, label: DIALECTS[id].label }))

export function SqlPanel() {
  const schema = useSchemaStore((s) => s.schema)
  const dialect = useUiStore((s) => s.dialect)
  const setDialect = useUiStore((s) => s.setDialect)
  const [copied, setCopied] = useState(false)

  // The SQL is never stored: it is recomputed from the schema, so it cannot go stale.
  const code = useMemo(() => generateSql(schema, dialect), [schema, dialect])
  // highlight.js escapes the code itself, so its output is safe to inject as HTML.
  const html = useMemo(() => hljs.highlight(code, { language: 'sql' }).value, [code])

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <Segmented
          label="SQL dialect"
          value={dialect}
          options={DIALECT_OPTIONS}
          onChange={setDialect}
        />
        <div className="ml-auto flex gap-1.5">
          <Button onClick={copy} aria-live="polite">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button onClick={() => downloadText(`${fileSlug(schema.name)}.${dialect}.sql`, code)}>
            <Download size={14} /> Download .sql
          </Button>
        </div>
      </div>
      <pre translate="no" className="flex-1 overflow-auto p-4 font-mono text-[12.5px] leading-[1.65]">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  )
}
