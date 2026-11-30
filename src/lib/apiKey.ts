/**
 * The user's Claude API key, kept in this browser only.
 *
 * It lives under its own localStorage entry, apart from the project, so it
 * can never end up in a saved .schemaloom.json file or in undo history.
 * Every access is wrapped: localStorage throws in some privacy modes.
 */
const STORAGE_KEY = 'schemaloom:anthropic-api-key'

export function loadApiKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveApiKey(key: string): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, key.trim())
    return true
  } catch {
    return false
  }
}

export function removeApiKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to remove if storage is unavailable.
  }
}

/** `sk-ant-api03-…abcd`: enough to recognise the key without showing it. */
export function maskApiKey(key: string): string {
  return key.length <= 12 ? '••••' : `${key.slice(0, 7)}…${key.slice(-4)}`
}

/** Anthropic keys start with sk-ant-. Anything else is almost certainly a paste mistake. */
export const looksLikeApiKey = (key: string) => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key.trim())
