import type { DialectId } from '../generator/types'

/**
 * Guesses which database a script was written for, from features that only
 * one dialect has. The import dialog shows the guess and lets the user change it.
 */
export function detectDialect(sql: string): DialectId {
  const score = { postgres: 0, mysql: 0, mssql: 0 }
  const count = (pattern: RegExp) => sql.match(pattern)?.length ?? 0

  score.mssql += count(/\[[^\]\n]+\]/g) * 2
  score.mssql += count(/\b(?:IDENTITY\s*\(|NVARCHAR|NCHAR|DATETIME2|UNIQUEIDENTIFIER|GETDATE\s*\(|^\s*GO\s*$)/gim) * 3

  score.mysql += count(/`[^`\n]+`/g) * 2
  score.mysql += count(/\b(?:AUTO_INCREMENT|ENGINE\s*=|UNSIGNED|TINYINT\s*\(\s*1\s*\)|CHARSET)\b/gi) * 3

  score.postgres += count(/\b(?:SERIAL|BIGSERIAL|JSONB|BYTEA|TIMESTAMPTZ|GENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY|::)/gi) * 3

  const best = (Object.keys(score) as DialectId[]).sort((a, b) => score[b] - score[a])[0]
  // With no evidence at all, PostgreSQL's grammar is the closest to standard SQL.
  return score[best] > 0 ? best : 'postgres'
}
