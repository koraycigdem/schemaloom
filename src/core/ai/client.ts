import type { Schema } from '../model/types'
import { buildUserMessage, SYSTEM_PROMPT } from './prompt'
import { type Proposal, parseProposal, PROPOSAL_INPUT_SCHEMA } from './proposal'

/**
 * A minimal Claude API client: one request to the Messages API with plain
 * fetch. The official SDK would work too, but for a single call it adds
 * weight to the bundle and little else.
 *
 * The request goes straight from the browser to api.anthropic.com with the
 * user's own key. The API refuses browser (CORS) requests unless they carry
 * the anthropic-dangerous-direct-browser-access header: "dangerous" because
 * a key in a web page can be read by any script on that page. That is an
 * acceptable trade for bring-your-own-key: the key is the user's, stays in
 * their browser, and goes nowhere else.
 */

export const API_URL = 'https://api.anthropic.com/v1/messages'
export const API_VERSION = '2023-06-01'
export const TOOL_NAME = 'propose_schema'

export const MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', hint: 'Balanced' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', hint: 'Fastest' },
  { id: 'claude-opus-5-5', label: 'Opus 5.5', hint: 'Most careful' },
] as const
export type ModelId = (typeof MODELS)[number]['id']
export const DEFAULT_MODEL: ModelId = 'claude-sonnet-5-5'

export type AiErrorKind =
  | 'auth'
  | 'permission'
  | 'rate-limit'
  | 'overloaded'
  | 'bad-request'
  | 'server'
  | 'network'
  | 'cancelled'
  | 'refusal'
  | 'truncated'
  | 'no-proposal'
  | 'invalid-proposal'

/** Every failure, with a message written for the user rather than the developer. */
export class AiError extends Error {
  readonly kind: AiErrorKind
  constructor(kind: AiErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

export interface GenerateOptions {
  apiKey: string
  model: ModelId
  description: string
  /** When given, Claude extends this schema instead of starting from scratch. */
  base?: Schema
  signal?: AbortSignal
  /** Injected in tests; the browser's fetch otherwise. */
  fetchFn?: typeof fetch
}

export function buildRequest({ apiKey, model, description, base }: GenerateOptions): RequestInit {
  return {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': API_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      // Room for a large schema plus any thinking the model does first.
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildUserMessage(description, base) }],
      tools: [
        {
          name: TOOL_NAME,
          description:
            'Propose the database schema: tables with their columns, and the foreign key relations between them.',
          // Strict mode guarantees the tool input matches the schema exactly.
          strict: true,
          input_schema: PROPOSAL_INPUT_SCHEMA,
        },
      ],
      // Sonnet 5.5 and Opus 5.5 reject a forced tool_choice, so the prompt asks
      // for the call and "auto" lets every model make it.
      tool_choice: { type: 'auto' },
    }),
  }
}

/** Turns an HTTP error response into an AiError with a useful message. */
async function errorFromResponse(response: Response): Promise<AiError> {
  let apiMessage = ''
  try {
    const body = (await response.json()) as { error?: { message?: string } }
    apiMessage = body.error?.message ?? ''
  } catch {
    // Not JSON; the status code alone has to do.
  }
  switch (response.status) {
    case 401:
      return new AiError('auth', 'The saved API key was rejected, so it was removed. Check that it is complete and still active, then add it again.')
    case 403:
      return new AiError('permission', 'This API key is not allowed to use the selected model.')
    case 429:
      return new AiError('rate-limit', 'The rate limit for this key was reached. Wait a minute and try again.')
    case 529:
    case 503:
      return new AiError('overloaded', 'Claude is overloaded right now. Try again in a moment.')
    case 400:
    case 404:
    case 413:
      // Covers a low credit balance or a spend limit; the API's own words explain it best.
      return new AiError('bad-request', apiMessage || 'The request was rejected by the Claude API.')
    default:
      return new AiError('server', `The Claude API returned an error (${response.status}). Try again.`)
  }
}

interface ContentBlock {
  type: string
  name?: string
  input?: unknown
  text?: string
}

export async function generateProposal(options: GenerateOptions): Promise<Proposal> {
  const fetchFn = options.fetchFn ?? globalThis.fetch.bind(globalThis)
  let response: Response
  try {
    response = await fetchFn(API_URL, { ...buildRequest(options), signal: options.signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new AiError('cancelled', 'Cancelled.')
    }
    throw new AiError('network', 'Could not reach the Claude API. Check your internet connection.')
  }
  if (!response.ok) throw await errorFromResponse(response)

  const body = (await response.json()) as { content?: ContentBlock[]; stop_reason?: string }
  const content = body.content ?? []

  if (body.stop_reason === 'refusal') {
    throw new AiError('refusal', 'Claude declined this request. Try describing the system differently.')
  }
  if (body.stop_reason === 'max_tokens' || body.stop_reason === 'model_context_window_exceeded') {
    throw new AiError('truncated', 'The schema was too large to finish. Describe a smaller part of the system.')
  }

  const call = content.find((b) => b.type === 'tool_use' && b.name === TOOL_NAME)
  if (!call) {
    // Usually Claude asking a clarifying question instead of guessing.
    const text = content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join(' ')
      .trim()
    throw new AiError(
      'no-proposal',
      text
        ? `Claude replied without a schema: "${text.length > 300 ? `${text.slice(0, 297)}...` : text}"`
        : 'Claude did not return a schema. Try again.',
    )
  }

  try {
    return parseProposal(call.input)
  } catch {
    throw new AiError('invalid-proposal', 'Claude returned a schema in an unexpected format. Try again.')
  }
}
