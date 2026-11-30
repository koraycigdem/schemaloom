import type { Schema } from '../model/types'
import { generateSql } from '../sql/generator'

/**
 * The instructions Claude works from. They encode the same rules the design
 * checks enforce, so a generated schema normally arrives with no warnings.
 */
export const SYSTEM_PROMPT = `You are a senior database designer. You design relational schemas for the system the user describes and return them by calling the propose_schema tool exactly once.

Design rules:
- Normalize to third normal form. Every fact is stored once; a value that describes another entity belongs in that entity's table and is reached with a foreign key.
- Every table has a primary key. Prefer a surrogate key: a column named "id" of type integer with auto_increment true.
- Junction tables for many-to-many relationships have a composite primary key made of their two foreign key columns, and no surrogate id.
- Name foreign key columns <singular referenced table>_id, e.g. member_id. A foreign key column has the same type as the column it references.
- Every foreign key appears in relations. Use one-to-one only when the foreign key column is unique.
- Mark columns NOT NULL (nullable false) whenever a value is always required. Mark natural identifiers such as email or ISBN unique.
- Choose realistic lengths: varchar(120) for names, varchar(255) for emails and URLs, char(n) only for fixed-length codes. Use decimal for money, never float.
- Use defaults where they help, e.g. CURRENT_TIMESTAMP for creation times, false for flags.
- Choose on_delete deliberately: cascade for rows that cannot exist without their parent (order lines, junction rows), restrict or no action where deleting the parent should be blocked, set null only for nullable optional links.

Naming:
- snake_case for every identifier; plural table names; singular column names.
- Identifiers use plain ASCII letters, digits and underscores. If the description is in another language, write identifiers in that language transliterated to ASCII (for example ö -> o, ş -> s, ı -> i), and write notes in that language.
- Avoid reserved SQL words such as user, order, group or key as names; prefer app_users, orders, user_groups.

Scope: model what the description asks for, typically 3 to 12 tables. Do not add audit tables, soft-delete columns or features nobody asked for.`

export function buildUserMessage(description: string, base?: Schema): string {
  const request = description.trim()
  if (!base || base.tables.length === 0) {
    return `Design a database schema for this system:\n\n${request}`
  }
  // The current schema is sent as SQL: compact, and a format the model reads fluently.
  const ddl = generateSql(base, 'postgres')
  return [
    'Here is the current schema, as PostgreSQL DDL:',
    '',
    '<current_schema>',
    ddl.trim(),
    '</current_schema>',
    '',
    `Extend it with this: ${request}`,
    '',
    'Return only the NEW tables and the relations that start in them. Relations may point at existing tables by their exact names. Do not repeat or change existing tables.',
  ].join('\n')
}
