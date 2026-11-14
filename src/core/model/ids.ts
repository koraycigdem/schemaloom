/** Short random id. Collisions are not a practical concern at diagram scale. */
export function newId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12)
}
