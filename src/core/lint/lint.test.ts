import { describe, expect, it } from 'vitest'
import { librarySchema } from '../../examples/library'
import type { Column, Relation, Schema, Table } from '../model/types'
import { checkSchema, checkSchemaCached } from './index'
import { entityOfKey, isPlural, nameStyle } from './names'

// ── Builders ────────────────────────────────────────────────────────────

let seq = 0
function col(name: string, patch: Partial<Column> = {}): Column {
  return {
    id: `c${++seq}`,
    name,
    type: { kind: 'integer' },
    primaryKey: false,
    nullable: true,
    unique: false,
    autoIncrement: false,
    ...patch,
  }
}
const pk = (name = 'id') => col(name, { primaryKey: true, nullable: false })
const text = (name: string) => col(name, { type: { kind: 'varchar', length: 100 } })

function table(name: string, columns: Column[], patch: Partial<Table> = {}): Table {
  return { id: `t-${name}`, name, columns, indexes: [], position: { x: 0, y: 0 }, color: 0, ...patch }
}

function fk(from: Table, fromCol: Column, to: Table, toCol: Column, kind: Relation['kind'] = 'one-to-many'): Relation {
  return {
    id: `r-${from.name}-${fromCol.name}`,
    kind,
    from: { tableId: from.id, columnIds: [fromCol.id] },
    to: { tableId: to.id, columnIds: [toCol.id] },
    onDelete: 'no action',
  }
}

const schema = (tables: Table[], relations: Relation[] = []): Schema => ({ name: 's', tables, relations })
const rules = (s: Schema) => checkSchema(s).map((i) => i.rule)
const find = (s: Schema, rule: string) => checkSchema(s).filter((i) => i.rule === rule)

// ── Name helpers ────────────────────────────────────────────────────────

describe('name helpers', () => {
  it('classifies casing styles, leaving single lowercase words undecided', () => {
    expect(nameStyle('order_date')).toBe('snake_case')
    expect(nameStyle('orderDate')).toBe('camelCase')
    expect(nameStyle('OrderDate')).toBe('PascalCase')
    expect(nameStyle('ORDER_DATE')).toBe('UPPER_CASE')
    expect(nameStyle('email')).toBeNull()
  })

  it('reads plurals and key entities from names', () => {
    expect(isPlural('order_items')).toBe(true)
    expect(isPlural('address')).toBe(false)
    expect(isPlural('status')).toBe(false)
    expect(entityOfKey('customer_id')).toBe('customer')
    expect(entityOfKey('CustomerID')).toBe('customer')
    expect(entityOfKey('id')).toBeNull()
  })
})

// ── The example has to be a good example ────────────────────────────────

describe('the library example', () => {
  it('passes every check', () => {
    expect(checkSchema(librarySchema)).toEqual([])
  })
})

// ── Integrity ───────────────────────────────────────────────────────────

describe('integrity rules', () => {
  it('reports a table without a primary key, and the fix adds one', () => {
    const s = schema([table('notes', [text('body')])])
    const [problem] = find(s, 'missing-primary-key')
    expect(problem.severity).toBe('warning')
    const fixed = problem.fix!.apply(s)
    expect(fixed.tables[0].columns[0]).toMatchObject({ name: 'id', primaryKey: true })
    expect(find(fixed, 'missing-primary-key')).toEqual([])
  })

  it('offers to promote an existing id column instead of adding a second one', () => {
    const s = schema([table('notes', [col('id'), text('body')])])
    const [problem] = find(s, 'missing-primary-key')
    expect(problem.fix!.label).toContain('"id"')
    expect(problem.fix!.apply(s).tables[0].columns).toHaveLength(2)
  })

  it('reports empty tables and duplicate or missing names as errors', () => {
    const s = schema([
      table('a', []),
      table('b', [pk(), col('x'), col('X')]),
      table('B', [pk()], { id: 't-B2' }),
    ])
    const found = checkSchema(s)
    expect(found.filter((i) => i.severity === 'error').map((i) => i.rule).sort()).toEqual([
      'duplicate-column',
      'duplicate-table',
      'empty-table',
    ])
  })

  it('reports a foreign key that references a non-unique column', () => {
    const users = table('users', [pk(), text('email')])
    const posts = table('posts', [pk(), text('author_email')], { indexes: [] })
    posts.indexes.push({ id: 'i', columnIds: [posts.columns[1].id], unique: false })
    const s = schema([users, posts], [fk(posts, posts.columns[1], users, users.columns[1])])
    expect(rules(s)).toContain('fk-target-not-unique')
  })

  it('treats a type mismatch across families as an error and within a family as a warning', () => {
    const users = table('users', [pk()])
    const posts = table('posts', [pk(), text('user_id')])
    posts.indexes.push({ id: 'i', columnIds: [posts.columns[1].id], unique: false })
    const s = schema([users, posts], [fk(posts, posts.columns[1], users, users.columns[0])])
    expect(find(s, 'fk-type-mismatch')[0].severity).toBe('error')

    posts.columns[1] = { ...posts.columns[1], type: { kind: 'bigint' } }
    expect(find(s, 'fk-type-mismatch')[0].severity).toBe('warning')
  })

  it('offers to build the junction table for a conceptual many-to-many', () => {
    const a = table('students', [pk()])
    const b = table('courses', [pk()])
    const s = schema([a, b], [fk(a, a.columns[0], b, b.columns[0], 'many-to-many')])
    const [problem] = find(s, 'many-to-many-without-junction')
    const fixed = problem.fix!.apply(s)
    expect(fixed.tables.map((t) => t.name)).toContain('student_courses')
    expect(find(fixed, 'many-to-many-without-junction')).toEqual([])
  })
})

// ── Performance ─────────────────────────────────────────────────────────

describe('unindexed foreign keys', () => {
  const customers = () => table('customers', [pk()])

  it('reports a foreign key without an index, and the fix adds one', () => {
    const c = customers()
    const orders = table('orders', [pk(), col('customer_id')])
    const s = schema([c, orders], [fk(orders, orders.columns[1], c, c.columns[0])])
    const [problem] = find(s, 'unindexed-foreign-key')
    expect(problem.columnIds).toEqual([orders.columns[1].id])
    expect(find(problem.fix!.apply(s), 'unindexed-foreign-key')).toEqual([])
  })

  it('accepts the leading column of the primary key or of an index', () => {
    const c = customers()
    // (customer_id, line) primary key: customer_id leads, so it is indexed.
    const lines = table('lines', [pk('customer_id'), pk('line')])
    const s = schema([c, lines], [fk(lines, lines.columns[0], c, c.columns[0])])
    expect(find(s, 'unindexed-foreign-key')).toEqual([])
  })

  it('does not accept a column that is second in an index', () => {
    const c = customers()
    const orders = table('orders', [pk(), col('placed_on'), col('customer_id')])
    orders.indexes.push({ id: 'i', columnIds: [orders.columns[1].id, orders.columns[2].id], unique: false })
    const s = schema([c, orders], [fk(orders, orders.columns[2], c, c.columns[0])])
    expect(find(s, 'unindexed-foreign-key')).toHaveLength(1)
  })

  it('accepts a one-to-one foreign key, which gets a UNIQUE constraint', () => {
    const c = customers()
    const profiles = table('profiles', [pk(), col('customer_id')])
    const s = schema([c, profiles], [fk(profiles, profiles.columns[1], c, c.columns[0], 'one-to-one')])
    expect(find(s, 'unindexed-foreign-key')).toEqual([])
  })
})

// ── Naming ──────────────────────────────────────────────────────────────

describe('naming rules', () => {
  it('reports names that need quoting', () => {
    const s = schema([table('order items', [pk(), text('first name')])])
    expect(find(s, 'unsafe-name')).toHaveLength(2)
  })

  it('reports reserved words as hints', () => {
    const s = schema([table('user', [pk(), col('order')])])
    const [problem] = find(s, 'reserved-word')
    expect(problem.severity).toBe('hint')
    expect(problem.message).toContain('"user", "order"')
  })

  it('reports names that break the majority casing style', () => {
    const s = schema([
      table('order_items', [pk(), col('order_id'), col('unit_price'), col('createdAt')]),
    ])
    const [problem] = find(s, 'naming-style')
    expect(problem.message).toContain('"createdAt"')
    expect(problem.message).toContain('snake_case')
  })

  it('is quiet when every multi-word name uses one style', () => {
    const s = schema([table('OrderItems', [pk('Id'), col('OrderId'), col('UnitPrice')])])
    expect(find(s, 'naming-style')).toEqual([])
  })

  it('reports the minority of singular or plural table names', () => {
    const s = schema([table('orders', [pk()]), table('products', [pk()]), table('customer', [pk()])])
    const found = find(s, 'table-plurality')
    expect(found).toHaveLength(1)
    expect(found[0].tableId).toBe('t-customer')
  })
})

// ── Normalization ───────────────────────────────────────────────────────

describe('normalization hints', () => {
  it('1NF: spots repeating groups like phone1, phone2', () => {
    const s = schema([table('customers', [pk(), text('phone1'), text('phone2'), text('phone_3')])])
    const [problem] = find(s, 'repeating-group')
    expect(problem.columnIds).toHaveLength(3)
    expect(problem.severity).toBe('hint')
  })

  it('1NF: does not flag a single numbered column', () => {
    const s = schema([table('addresses', [pk(), text('line1'), text('city')])])
    expect(find(s, 'repeating-group')).toEqual([])
  })

  it('1NF: spots columns that store lists', () => {
    const s = schema([table('posts', [pk(), text('tags'), text('author_ids'), col('view_count')])])
    expect(find(s, 'multi-valued-column')[0].columnIds).toHaveLength(2)
  })

  it('2NF: spots a column that depends on one part of a composite key', () => {
    const s = schema([
      table('enrollments', [pk('student_id'), pk('course_id'), text('course_title'), col('grade')]),
    ])
    const [problem] = find(s, 'partial-dependency')
    expect(problem.message).toContain('"course_title"')
    expect(problem.message).toContain('"course_id"')
  })

  it('3NF: spots a column that describes the entity a foreign key points at', () => {
    const s = schema([
      table('orders', [pk(), col('customer_id'), text('customer_name'), text('customer_email'), col('total')]),
    ])
    const [problem] = find(s, 'transitive-dependency')
    expect(problem.columnIds).toHaveLength(2)
    expect(problem.message).toContain('describe the customer, not the order')
  })

  it('3NF: does not flag a second foreign key with the same prefix', () => {
    const s = schema([table('orders', [pk(), col('customer_id'), col('customer_address_id')])])
    expect(find(s, 'transitive-dependency')).toEqual([])
  })
})

// ── Runner ──────────────────────────────────────────────────────────────

describe('checkSchema', () => {
  it('lists errors before warnings before hints', () => {
    const s = schema([table('a', []), table('user', [col('x')])])
    const order = checkSchema(s).map((i) => i.severity)
    expect(order).toEqual([...order].sort((x, y) => ['error', 'warning', 'hint'].indexOf(x) - ['error', 'warning', 'hint'].indexOf(y)))
  })

  it('gives each issue a stable id', () => {
    const s = schema([table('notes', [text('body')])])
    expect(checkSchema(s)[0].id).toBe(checkSchema(s)[0].id)
  })

  it('caches by schema object', () => {
    const s = schema([table('notes', [text('body')])])
    expect(checkSchemaCached(s)).toBe(checkSchemaCached(s))
  })
})
