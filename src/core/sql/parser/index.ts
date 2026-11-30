export { detectDialect } from './detect'
// `importSql` is imported directly from './parse' with a dynamic import, so
// the parser and the layout engine load only when someone imports SQL.
export type { ImportResult } from './parse'
