import { ExternalLink, KeyRound, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Proposal } from '../../core/ai/proposal'
import { mergeSchemas } from '../../core/model/operations'
import { looksLikeApiKey, loadApiKey, maskApiKey, removeApiKey, saveApiKey } from '../../lib/apiKey'
import { useSchemaStore } from '../../store/schemaStore'
import { toast } from '../../store/toastStore'
import { useUiStore } from '../../store/uiStore'
import { Button, Input, Segmented } from '../ui/controls'

type ModelId = 'claude-sonnet-5-5' | 'claude-haiku-5-5' | 'claude-opus-5-5'

// Kept here as plain data so the dialog does not pull in the API client
// (and its prompt and converter) until the user actually generates.
const MODEL_OPTIONS: { value: ModelId; label: string }[] = [
  { value: 'claude-sonnet-5-5', label: 'Sonnet 5.5' },
  { value: 'claude-haiku-5-5', label: 'Haiku 5.5' },
  { value: 'claude-opus-5-5', label: 'Opus 5.5' },
]

const EXAMPLES = [
  'A library lending system: members borrow books, books have several authors, and late returns are fined.',
  'An online shop with customers, products in categories, orders with order lines, and product reviews.',
  'A school: students enrol in courses taught by teachers, and get a grade per course each term.',
]

type Mode = 'new' | 'extend'

interface Result {
  proposal: Proposal
  tables: number
  relations: number
  warnings: string[]
}

/** Where the user puts their own Claude API key. Shown instead of the form until one is saved. */
function KeySetup({
  notice,
  onSaved,
  onCancel,
}: {
  /** Why the user is here again, e.g. after the saved key was rejected. */
  notice: string | null
  onSaved: (key: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(notice)

  return (
    <form
      className="p-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!looksLikeApiKey(value)) {
          setError('That does not look like a Claude API key. Keys start with sk-ant-.')
          return
        }
        if (!saveApiKey(value)) {
          setError('This browser does not allow saving data for this site, so the key cannot be stored.')
          return
        }
        onSaved(value.trim())
      }}
    >
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <KeyRound size={17} /> Connect your Claude API key
      </h2>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Describing a system in plain language uses the Claude API with your own key. The key is
        stored only in this browser and sent only to api.anthropic.com. It is never included in
        saved project files. Requests are billed to your Anthropic account.
      </p>
      <label className="mt-4 block text-[13px] font-medium" htmlFor="api-key">
        API key
      </label>
      <Input
        id="api-key"
        type="password"
        autoFocus
        className="mt-1 w-full font-mono"
        placeholder="sk-ant-..."
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
      />
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {error}
        </p>
      )}
      <a
        href="https://console.anthropic.com/settings/keys"
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
      >
        Create a key in the Anthropic Console <ExternalLink size={13} />
      </a>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!value.trim()}>
          Save key
        </Button>
      </div>
    </form>
  )
}

/**
 * Describe a system in words; Claude proposes the tables. Without a saved
 * key this dialog only offers to add one, so the rest of the app never
 * depends on the API.
 */
export function GenerateDialog({ onGenerated }: { onGenerated: () => void }) {
  const close = useUiStore((s) => s.setGenerateOpen)
  const select = useUiStore((s) => s.select)
  const apply = useSchemaStore((s) => s.apply)
  const hasTables = useSchemaStore((s) => s.schema.tables.length > 0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const [apiKey, setApiKey] = useState(loadApiKey)
  const [description, setDescription] = useState('')
  const [model, setModel] = useState<ModelId>('claude-sonnet-5-5')
  const [mode, setMode] = useState<Mode>('new')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
    // Closing the dialog mid-request cancels the request.
    return () => abortRef.current?.abort()
  }, [])

  const generate = async () => {
    if (!apiKey) return
    setBusy(true)
    setError(null)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      // Loaded on demand: the prompt, client and converter are only needed here.
      const [{ AiError, generateProposal }, { proposalToSchema }] = await Promise.all([
        import('../../core/ai/client'),
        import('../../core/ai/proposal'),
      ])
      const base = mode === 'extend' ? useSchemaStore.getState().schema : undefined
      try {
        const proposal = await generateProposal({ apiKey, model, description, base, signal: controller.signal })
        const { schema, warnings } = proposalToSchema(proposal, base)
        if (schema.tables.length === 0) {
          setError('Claude did not propose any new tables. Try describing the system in more detail.')
          return
        }
        apply((current) => (mode === 'extend' ? mergeSchemas(current, schema) : schema))
        select(null)
        onGenerated()
        setResult({ proposal, tables: schema.tables.length, relations: schema.relations.length, warnings })
      } catch (e) {
        if (e instanceof AiError) {
          if (e.kind !== 'cancelled') setError(e.message)
          // A rejected key is useless; ask for a new one next time.
          if (e.kind === 'auth') {
            removeApiKey()
            setApiKey(null)
          }
        } else {
          setError('Something went wrong while building the schema. Try again.')
        }
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => close(false)}
      className="m-auto w-[min(620px,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      {!apiKey ? (
        <KeySetup
          notice={error}
          onSaved={(key) => {
            setError(null)
            setApiKey(key)
          }}
          onCancel={() => close(false)}
        />
      ) : result ? (
        <div className="p-5">
          <h2 className="text-base font-semibold">
            {mode === 'extend' ? 'Added' : 'Created'} {result.tables} table{result.tables === 1 ? '' : 's'}{' '}
            and {result.relations} relation{result.relations === 1 ? '' : 's'}
          </h2>
          {result.proposal.notes && (
            <p className="mt-3 rounded-md bg-raised p-3 text-[13px] leading-relaxed">
              {result.proposal.notes}
            </p>
          )}
          {result.warnings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-muted">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">
            Review it like any first draft: the Checks tab lists anything worth a second look, and
            Ctrl+Z undoes the whole result.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              onClick={() => {
                setResult(null)
                setDescription('')
              }}
            >
              Describe another
            </Button>
            <Button variant="primary" autoFocus onClick={() => close(false)}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault()
            void generate()
          }}
        >
          <h2 className="text-base font-semibold">Describe a system</h2>
          <p className="mt-1 text-[13px] text-muted">
            Say what the system does and Claude proposes the tables, keys and relations.
          </p>

          <textarea
            aria-label="Description of the system"
            autoFocus
            value={description}
            disabled={busy}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl+Enter submits, the usual shortcut for multi-line inputs.
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && description.trim()) void generate()
            }}
            placeholder="A library lending system where members borrow books..."
            className="mt-3 h-28 w-full resize-y rounded-md border border-line bg-raised p-3 text-[13px] leading-relaxed text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={busy}
                onClick={() => setDescription(example)}
                className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-muted/60 hover:text-ink"
                title={example}
              >
                {example.split(':')[0]}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Segmented label="Model" value={model} options={MODEL_OPTIONS} onChange={setModel} />
            {hasTables && (
              <fieldset className="flex gap-4 text-[13px]">
                <legend className="sr-only">New schema or extend the current one</legend>
                {(
                  [
                    ['new', 'New schema'],
                    ['extend', 'Add to current'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="generate-mode"
                      className="accent-(--accent)"
                      checked={mode === value}
                      disabled={busy}
                      onChange={() => setMode(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-3 text-[13px] text-danger">
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center gap-2">
            <span className="text-xs text-muted">
              Key {maskApiKey(apiKey)}{' '}
              <button
                type="button"
                className="font-medium text-accent hover:underline"
                onClick={() => {
                  removeApiKey()
                  setApiKey(null)
                  toast('API key removed from this browser.')
                }}
              >
                Remove
              </button>
            </span>
            <div className="ml-auto flex gap-2">
              {busy ? (
                <Button onClick={() => abortRef.current?.abort()}>Cancel</Button>
              ) : (
                <Button onClick={() => close(false)}>Close</Button>
              )}
              <Button type="submit" variant="primary" disabled={!description.trim() || busy}>
                {busy ? (
                  <>
                    <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" />
                    Designing tables…
                  </>
                ) : (
                  'Generate schema'
                )}
              </Button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  )
}
