import { FileUp, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { mergeSchemas } from '../../core/model/operations'
import { DIALECT_IDS, DIALECTS, type DialectId } from '../../core/sql/generator'
import { detectDialect, type ImportResult } from '../../core/sql/parser'
import { cx } from '../../lib/cx'
import { pickTextFile } from '../../lib/download'
import { useSchemaStore } from '../../store/schemaStore'
import { toast } from '../../store/toastStore'
import { useUiStore } from '../../store/uiStore'
import { Button, Segmented } from '../ui/controls'

const DIALECT_OPTIONS = DIALECT_IDS.map((id) => ({ value: id, label: DIALECTS[id].label }))

type Mode = 'replace' | 'add'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * Paste or open a SQL script and turn it into a diagram. The dialect is
 * detected from the text until the user picks one; after the import, any
 * statements that were skipped or approximated are listed before closing.
 */
export function ImportSqlDialog({ initialSql, onImported }: { initialSql: string; onImported: () => void }) {
  const close = useUiStore((s) => s.setImportDialog)
  const apply = useSchemaStore((s) => s.apply)
  const hasTables = useSchemaStore((s) => s.schema.tables.length > 0)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [sql, setSql] = useState(initialSql)
  const [chosenDialect, setChosenDialect] = useState<DialectId | null>(null)
  const [mode, setMode] = useState<Mode>('replace')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<ImportResult | null>(null)

  const detected = detectDialect(sql)
  const dialect = chosenDialect ?? detected

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const openFile = async () => {
    const file = await pickTextFile('.sql,.txt,.ddl')
    if (file) {
      setSql(file.text)
      setError(null)
    }
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      // Loaded on demand: the SQL grammar and layout engine are most of the import's weight.
      const { importSql } = await import('../../core/sql/parser/parse')
      const result = await importSql(sql, dialect)
      if (result.schema.tables.length === 0) {
        setError(
          result.warnings[0] ??
            'No CREATE TABLE statements were found. Paste the part of the script that defines tables.',
        )
        return
      }
      apply((current) => (mode === 'add' ? mergeSchemas(current, result.schema) : result.schema))
      onImported()
      const summary = `Imported ${plural(result.schema.tables.length, 'table')} and ${plural(result.schema.relations.length, 'relation')}.`
      // A clean import closes right away; one with notes stays open to show them.
      if (result.warnings.length === 0) {
        toast(summary)
        close(null)
      } else {
        setReport(result)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => close(null)}
      className="m-auto w-[min(680px,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      {report ? (
        <div className="p-5">
          <h2 className="text-base font-semibold">
            Imported {plural(report.schema.tables.length, 'table')} and{' '}
            {plural(report.schema.relations.length, 'relation')}
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Some parts of the script need a look. Everything else is on the canvas.
          </p>
          <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto rounded-md border border-line bg-raised p-3 text-[13px]">
            {report.warnings.map((w, i) => (
              <li key={i} className="flex gap-2">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--thread-2)' }} />
                <span className="break-words">{w}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end">
            <Button variant="primary" autoFocus onClick={() => close(null)}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault()
            void run()
          }}
        >
          <h2 className="text-base font-semibold">Import SQL</h2>
          <p className="mt-1 text-[13px] text-muted">
            Paste CREATE TABLE statements or open a .sql file. Foreign keys and indexes come along;
            INSERTs and other statements are skipped.
          </p>

          <textarea
            aria-label="SQL to import"
            autoFocus
            spellCheck={false}
            value={sql}
            onChange={(e) => {
              setSql(e.target.value)
              setError(null)
            }}
            placeholder={'CREATE TABLE customers (\n  id INT PRIMARY KEY,\n  email VARCHAR(255) NOT NULL\n);'}
            className="mt-3 h-64 w-full resize-y rounded-md border border-line bg-raised p-3 font-mono text-[12.5px] leading-relaxed text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Segmented
              label="SQL dialect"
              value={dialect}
              options={DIALECT_OPTIONS}
              onChange={setChosenDialect}
            />
            <span className="text-xs text-muted">
              {chosenDialect ? 'Chosen by you' : sql.trim() ? 'Detected from the script' : ''}
            </span>
          </div>

          {hasTables && (
            <fieldset className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
              <legend className="sr-only">What to do with the current schema</legend>
              {(
                [
                  ['replace', 'Replace the current schema'],
                  ['add', 'Add to the current schema'],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="import-mode"
                    className="accent-(--accent)"
                    checked={mode === value}
                    onChange={() => setMode(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}

          {error && (
            <p role="alert" className="mt-3 text-[13px] text-danger">
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center gap-2">
            <Button onClick={openFile}>
              <FileUp size={14} /> Open .sql file
            </Button>
            <div className="ml-auto flex gap-2">
              <Button onClick={() => close(null)}>Cancel</Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!sql.trim() || busy}
                className={cx(busy && 'cursor-wait')}
              >
                {busy ? 'Importing…' : 'Import'}
              </Button>
            </div>
          </div>
          {mode === 'replace' && hasTables && (
            <p className="mt-2 text-right text-xs text-muted">You can undo the import with Ctrl+Z.</p>
          )}
        </form>
      )}
    </dialog>
  )
}
