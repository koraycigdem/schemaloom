import { describe, expect, it, vi } from 'vitest'
import { librarySchema } from '../../examples/library'
import { AiError, API_URL, buildRequest, generateProposal, TOOL_NAME } from './client'
import { libraryProposal } from './fixtures'

const KEY = 'sk-ant-api03-test-key-0000000000000000'

/** A fetch stand-in that answers with the given status and body. */
function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
}

const success = (content: unknown[], stop_reason = 'tool_use') => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  content,
  stop_reason,
})

const run = (fetchFn: typeof fetch, extra = {}) =>
  generateProposal({ apiKey: KEY, model: 'claude-sonnet-5-5', description: 'A library', fetchFn, ...extra })

async function failure(promise: Promise<unknown>): Promise<AiError> {
  try {
    await promise
  } catch (e) {
    expect(e).toBeInstanceOf(AiError)
    return e as AiError
  }
  throw new Error('expected a failure')
}

describe('buildRequest', () => {
  const request = buildRequest({ apiKey: KEY, model: 'claude-haiku-5-5', description: 'A library' })
  const headers = request.headers as Record<string, string>
  const body = JSON.parse(request.body as string)

  it('sends the headers the Messages API requires from a browser', () => {
    expect(request.method).toBe('POST')
    expect(headers['x-api-key']).toBe(KEY)
    expect(headers['anthropic-version']).toBe('2023-06-01')
    expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true')
  })

  it('offers one strict tool and lets the model call it (no forced tool_choice)', () => {
    expect(body.model).toBe('claude-haiku-5-5')
    expect(body.tools).toHaveLength(1)
    expect(body.tools[0]).toMatchObject({ name: TOOL_NAME, strict: true })
    expect(body.tool_choice).toEqual({ type: 'auto' })
    expect(body.system).toContain('propose_schema')
  })

  it('includes the current schema as SQL when extending', () => {
    const extend = JSON.parse(
      buildRequest({ apiKey: KEY, model: 'claude-sonnet-5-5', description: 'Add reviews', base: librarySchema }).body as string,
    )
    const message = extend.messages[0].content as string
    expect(message).toContain('CREATE TABLE loans')
    expect(message).toContain('Add reviews')
    expect(message).toContain('only the NEW tables')
  })
})

describe('generateProposal', () => {
  it('returns the proposal from the tool call, skipping any text or thinking before it', async () => {
    const fetchFn = fakeFetch(
      200,
      success([
        { type: 'thinking', thinking: '...' },
        { type: 'text', text: 'Here is the schema.' },
        { type: 'tool_use', id: 'toolu_1', name: TOOL_NAME, input: libraryProposal },
      ]),
    )
    const proposal = await run(fetchFn)
    expect(proposal.tables).toHaveLength(5)
    expect(fetchFn).toHaveBeenCalledWith(API_URL, expect.objectContaining({ method: 'POST' }))
  })

  it.each([
    [401, 'auth'],
    [403, 'permission'],
    [429, 'rate-limit'],
    [529, 'overloaded'],
    [500, 'server'],
  ])('maps HTTP %i to a "%s" error', async (status, kind) => {
    const error = await failure(run(fakeFetch(status, { type: 'error', error: { type: 'x', message: 'm' } })))
    expect(error.kind).toBe(kind)
  })

  it("passes the API's own message through for a 400, e.g. a low credit balance", async () => {
    const message = 'Your credit balance is too low to access the Anthropic API.'
    const error = await failure(run(fakeFetch(400, { type: 'error', error: { type: 'invalid_request_error', message } })))
    expect(error.message).toBe(message)
  })

  it('reports a network failure', async () => {
    const error = await failure(run(vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')))))
    expect(error.kind).toBe('network')
  })

  it('reports cancellation separately, so the UI can stay quiet about it', async () => {
    const controller = new AbortController()
    const fetchFn = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    const pending = run(fetchFn as unknown as typeof fetch, { signal: controller.signal })
    controller.abort()
    expect((await failure(pending)).kind).toBe('cancelled')
  })

  it('reports a truncated answer', async () => {
    const error = await failure(run(fakeFetch(200, success([{ type: 'text', text: '...' }], 'max_tokens'))))
    expect(error.kind).toBe('truncated')
  })

  it('reports a refusal', async () => {
    const error = await failure(run(fakeFetch(200, success([], 'refusal'))))
    expect(error.kind).toBe('refusal')
  })

  it("shows Claude's text when it answers without calling the tool", async () => {
    const error = await failure(
      run(fakeFetch(200, success([{ type: 'text', text: 'Should loans have fines?' }], 'end_turn'))),
    )
    expect(error.kind).toBe('no-proposal')
    expect(error.message).toContain('Should loans have fines?')
  })

  it('rejects a tool input that does not match the schema', async () => {
    const error = await failure(
      run(fakeFetch(200, success([{ type: 'tool_use', id: 't', name: TOOL_NAME, input: { tables: 1 } }]))),
    )
    expect(error.kind).toBe('invalid-proposal')
  })
})
