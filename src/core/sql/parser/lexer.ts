/**
 * A tiny SQL lexer. It does not understand SQL grammar; it only knows where
 * strings, quoted identifiers and comments start and end. That is enough to
 * split a script into statements and to rewrite keywords safely, without ever
 * touching text inside a string literal like 'ON DELETE; DROP TABLE'.
 */

export type SegmentKind = 'code' | 'string' | 'ident' | 'comment'

export interface Segment {
  kind: SegmentKind
  text: string
}

/** Finds the end of a quoted run that escapes its quote by doubling it ('it''s'). */
function endOfQuoted(sql: string, start: number, close: string): number {
  let i = start + 1
  while (i < sql.length) {
    if (sql[i] === close) {
      if (sql[i + 1] === close) {
        i += 2
        continue
      }
      return i + 1
    }
    i++
  }
  return sql.length // unterminated: take the rest
}

export function lex(sql: string): Segment[] {
  const out: Segment[] = []
  let code = ''
  const flush = () => {
    if (code) out.push({ kind: 'code', text: code })
    code = ''
  }

  let i = 0
  while (i < sql.length) {
    const c = sql[i]
    const next = sql[i + 1]

    if (c === '-' && next === '-') {
      const end = sql.indexOf('\n', i)
      flush()
      out.push({ kind: 'comment', text: sql.slice(i, end === -1 ? sql.length : end) })
      i = end === -1 ? sql.length : end
    } else if (c === '/' && next === '*') {
      const end = sql.indexOf('*/', i + 2)
      const stop = end === -1 ? sql.length : end + 2
      flush()
      out.push({ kind: 'comment', text: sql.slice(i, stop) })
      i = stop
    } else if (c === "'") {
      const stop = endOfQuoted(sql, i, "'")
      flush()
      out.push({ kind: 'string', text: sql.slice(i, stop) })
      i = stop
    } else if (c === '"' || c === '`' || c === '[') {
      // "postgres", `mysql` and [sql server] quoted identifiers.
      const stop = endOfQuoted(sql, i, c === '[' ? ']' : c)
      flush()
      out.push({ kind: 'ident', text: sql.slice(i, stop) })
      i = stop
    } else {
      code += c
      i++
    }
  }
  flush()
  return out
}

/**
 * Splits a script into statements on `;` and on SQL Server's `GO` lines,
 * dropping comments. Empty statements are removed.
 */
export function splitStatements(sql: string): string[] {
  const statements: string[] = []
  let current = ''
  const push = () => {
    const trimmed = current.trim()
    if (trimmed) statements.push(trimmed)
    current = ''
  }

  for (const segment of lex(sql)) {
    if (segment.kind === 'comment') {
      current += ' '
      continue
    }
    if (segment.kind !== 'code') {
      current += segment.text
      continue
    }
    // GO is a batch separator in SQL Server tools: a line that says only "GO".
    const parts = segment.text.split(/;|^[ \t]*GO[ \t]*$/im)
    parts.forEach((part, index) => {
      if (index > 0) push()
      current += part
    })
  }
  push()
  return statements
}

/** Applies `fn` to code segments only; strings, identifiers and comments pass through. */
export function mapCode(sql: string, fn: (code: string) => string): string {
  return lex(sql)
    .map((s) => (s.kind === 'code' ? fn(s.text) : s.text))
    .join('')
}
