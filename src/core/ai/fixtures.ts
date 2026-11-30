import type { Proposal, ProposalColumn } from './proposal'

/** Builds a column the way Claude fills one in: every field present. */
export function pc(name: string, patch: Partial<ProposalColumn> = {}): ProposalColumn {
  return {
    name,
    type: 'integer',
    length: 0,
    precision: 0,
    scale: 0,
    primary_key: false,
    nullable: false,
    unique: false,
    auto_increment: false,
    default: '',
    ...patch,
  }
}

const id = () => pc('id', { primary_key: true, auto_increment: true })

/** A realistic answer to "library lending system". */
export const libraryProposal: Proposal = {
  name: 'Library',
  tables: [
    {
      name: 'members',
      columns: [
        id(),
        pc('full_name', { type: 'varchar', length: 120 }),
        pc('email', { type: 'varchar', length: 255, unique: true }),
        pc('joined_on', { type: 'date', default: 'CURRENT_DATE' }),
      ],
    },
    {
      name: 'books',
      columns: [
        id(),
        pc('title', { type: 'varchar', length: 200 }),
        pc('isbn', { type: 'char', length: 13, unique: true }),
      ],
    },
    {
      name: 'authors',
      columns: [id(), pc('full_name', { type: 'varchar', length: 120 })],
    },
    {
      name: 'book_authors',
      columns: [pc('book_id', { primary_key: true }), pc('author_id', { primary_key: true })],
    },
    {
      name: 'loans',
      columns: [
        id(),
        pc('member_id'),
        pc('book_id'),
        pc('loaned_at', { type: 'datetime', default: 'CURRENT_TIMESTAMP' }),
        pc('due_on', { type: 'date' }),
        pc('returned_at', { type: 'datetime', nullable: true }),
      ],
    },
  ],
  relations: [
    { kind: 'one-to-many', from_table: 'book_authors', from_column: 'book_id', to_table: 'books', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'book_authors', from_column: 'author_id', to_table: 'authors', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'loans', from_column: 'member_id', to_table: 'members', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'loans', from_column: 'book_id', to_table: 'books', to_column: 'id', on_delete: 'restrict' },
  ],
  notes: 'Loans link members and books; book_authors resolves the many-to-many between books and authors.',
}
