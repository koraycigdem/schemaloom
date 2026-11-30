import { type Proposal, proposalColumn as pc } from '../core/ai/proposal'

const id = () => pc('id', { primary_key: true, auto_increment: true })

/** A school: departments, teachers, courses, terms, and a grade per enrolment. */
export const schoolProposal: Proposal = {
  name: 'School',
  notes: '',
  tables: [
    {
      name: 'departments',
      columns: [id(), pc('name', { type: 'varchar', length: 100, unique: true })],
    },
    {
      name: 'teachers',
      columns: [
        id(),
        pc('department_id'),
        pc('full_name', { type: 'varchar', length: 120 }),
        pc('email', { type: 'varchar', length: 255, unique: true }),
      ],
    },
    {
      name: 'courses',
      columns: [
        id(),
        pc('department_id'),
        pc('teacher_id'),
        pc('code', { type: 'char', length: 8, unique: true }),
        pc('title', { type: 'varchar', length: 150 }),
        pc('credits', { type: 'smallint', default: '3' }),
      ],
    },
    {
      name: 'students',
      columns: [
        id(),
        pc('student_number', { type: 'char', length: 10, unique: true }),
        pc('full_name', { type: 'varchar', length: 120 }),
        pc('enrolled_on', { type: 'date', default: 'CURRENT_DATE' }),
      ],
    },
    {
      name: 'terms',
      columns: [
        id(),
        pc('name', { type: 'varchar', length: 40, unique: true }),
        pc('starts_on', { type: 'date' }),
        pc('ends_on', { type: 'date' }),
      ],
    },
    {
      // One row per student, course and term: the same course can be retaken in a later term.
      name: 'enrollments',
      columns: [
        pc('student_id', { primary_key: true }),
        pc('course_id', { primary_key: true }),
        pc('term_id', { primary_key: true }),
        pc('grade', { type: 'decimal', precision: 4, scale: 2, nullable: true }),
      ],
    },
  ],
  relations: [
    { kind: 'one-to-many', from_table: 'teachers', from_column: 'department_id', to_table: 'departments', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'courses', from_column: 'department_id', to_table: 'departments', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'courses', from_column: 'teacher_id', to_table: 'teachers', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'enrollments', from_column: 'student_id', to_table: 'students', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'enrollments', from_column: 'course_id', to_table: 'courses', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'enrollments', from_column: 'term_id', to_table: 'terms', to_column: 'id', on_delete: 'restrict' },
  ],
}
