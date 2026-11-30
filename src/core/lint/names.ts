/** Naming helpers shared by the naming and normalization rules. */

export type NameStyle = 'snake_case' | 'camelCase' | 'PascalCase' | 'UPPER_CASE' | 'other'

/**
 * Classifies an identifier's casing. A single lowercase word (`email`) fits
 * both snake_case and camelCase, so it returns null: it says nothing about
 * which convention the schema follows.
 */
export function nameStyle(name: string): NameStyle | null {
  if (/^[a-z][a-z0-9]*$/.test(name)) return null
  if (/^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/.test(name)) return 'snake_case'
  if (/^[a-z][a-z0-9]*(?:[A-Z][a-z0-9]*)+$/.test(name)) return 'camelCase'
  if (/^[A-Z][a-z0-9]*(?:[A-Z][a-z0-9]*)*$/.test(name)) return 'PascalCase'
  if (/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/.test(name)) return 'UPPER_CASE'
  return 'other'
}

/** Names that need quoting in every dialect: spaces, dashes, leading digits... */
export const isUnsafeName = (name: string) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)

/** Splits `orderItems`, `order_items` and `OrderItems` into lowercase words. */
export function words(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/** Judged on the last word: `order_items` is plural, `user_profile` is not. */
export function isPlural(name: string): boolean {
  const last = words(name).at(-1) ?? ''
  return /s$/.test(last) && !/(?:ss|us|is)$/.test(last)
}

/**
 * The entity a foreign key column points at: `customer_id` -> `customer`,
 * `CustomerID` -> `customer`. Null when the name does not follow that pattern.
 */
export function entityOfKey(name: string): string | null {
  const w = words(name)
  if (w.length < 2 || w.at(-1) !== 'id') return null
  return w.slice(0, -1).join('_')
}
