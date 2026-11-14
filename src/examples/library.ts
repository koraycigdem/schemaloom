import type { Column, Schema } from '../core/model/types'

// Compact builders keep the example readable as data.
const col = (id: string, name: string, patch: Partial<Column> = {}): Column => ({
  id,
  name,
  type: { kind: 'varchar', length: 255 },
  primaryKey: false,
  nullable: false,
  unique: false,
  autoIncrement: false,
  ...patch,
})
const pk = (id: string): Column =>
  col(id, 'id', { type: { kind: 'integer' }, primaryKey: true, autoIncrement: true })
const fk = (id: string, name: string, primaryKey = false): Column =>
  col(id, name, { type: { kind: 'integer' }, primaryKey })

/** A library lending system: the schema a new visitor sees first. */
export const librarySchema: Schema = {
  name: 'Library',
  tables: [
    {
      id: 'lib-members',
      name: 'members',
      color: 0,
      position: { x: 40, y: 60 },
      indexes: [],
      columns: [
        pk('lib-members-id'),
        col('lib-members-name', 'full_name', { type: { kind: 'varchar', length: 120 } }),
        col('lib-members-email', 'email', { unique: true }),
        col('lib-members-joined', 'joined_on', {
          type: { kind: 'date' },
          defaultValue: 'CURRENT_DATE',
        }),
      ],
    },
    {
      id: 'lib-loans',
      name: 'loans',
      color: 1,
      position: { x: 400, y: 40 },
      indexes: [
        { id: 'lib-loans-ix-member', columnIds: ['lib-loans-member'], unique: false },
        { id: 'lib-loans-ix-book', columnIds: ['lib-loans-book'], unique: false },
      ],
      columns: [
        pk('lib-loans-id'),
        fk('lib-loans-member', 'member_id'),
        fk('lib-loans-book', 'book_id'),
        col('lib-loans-out', 'loaned_at', {
          type: { kind: 'datetime' },
          defaultValue: 'CURRENT_TIMESTAMP',
        }),
        col('lib-loans-due', 'due_on', { type: { kind: 'date' } }),
        col('lib-loans-back', 'returned_at', { type: { kind: 'datetime' }, nullable: true }),
      ],
    },
    {
      id: 'lib-books',
      name: 'books',
      color: 2,
      position: { x: 760, y: 60 },
      indexes: [],
      columns: [
        pk('lib-books-id'),
        col('lib-books-title', 'title', { type: { kind: 'varchar', length: 200 } }),
        col('lib-books-isbn', 'isbn', { type: { kind: 'char', length: 13 }, unique: true }),
        col('lib-books-year', 'published_year', { type: { kind: 'smallint' }, nullable: true }),
      ],
    },
    {
      id: 'lib-book-authors',
      name: 'book_authors',
      color: 3,
      position: { x: 760, y: 330 },
      indexes: [{ id: 'lib-ba-ix-author', columnIds: ['lib-ba-author'], unique: false }],
      columns: [fk('lib-ba-book', 'book_id', true), fk('lib-ba-author', 'author_id', true)],
    },
    {
      id: 'lib-authors',
      name: 'authors',
      color: 4,
      position: { x: 400, y: 360 },
      indexes: [],
      columns: [
        pk('lib-authors-id'),
        col('lib-authors-name', 'full_name', { type: { kind: 'varchar', length: 120 } }),
        col('lib-authors-country', 'country', {
          type: { kind: 'varchar', length: 60 },
          nullable: true,
        }),
      ],
    },
  ],
  relations: [
    {
      id: 'lib-r1',
      kind: 'one-to-many',
      from: { tableId: 'lib-loans', columnIds: ['lib-loans-member'] },
      to: { tableId: 'lib-members', columnIds: ['lib-members-id'] },
      onDelete: 'restrict',
    },
    {
      id: 'lib-r2',
      kind: 'one-to-many',
      from: { tableId: 'lib-loans', columnIds: ['lib-loans-book'] },
      to: { tableId: 'lib-books', columnIds: ['lib-books-id'] },
      onDelete: 'restrict',
    },
    {
      id: 'lib-r3',
      kind: 'one-to-many',
      from: { tableId: 'lib-book-authors', columnIds: ['lib-ba-book'] },
      to: { tableId: 'lib-books', columnIds: ['lib-books-id'] },
      onDelete: 'cascade',
    },
    {
      id: 'lib-r4',
      kind: 'one-to-many',
      from: { tableId: 'lib-book-authors', columnIds: ['lib-ba-author'] },
      to: { tableId: 'lib-authors', columnIds: ['lib-authors-id'] },
      onDelete: 'cascade',
    },
  ],
}
