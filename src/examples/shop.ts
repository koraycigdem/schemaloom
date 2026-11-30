import { type Proposal, proposalColumn as pc } from '../core/ai/proposal'

const id = () => pc('id', { primary_key: true, auto_increment: true })

/** An online shop: customers, a category tree, orders with lines, and reviews. */
export const shopProposal: Proposal = {
  name: 'Online shop',
  notes: '',
  tables: [
    {
      name: 'customers',
      columns: [
        id(),
        pc('full_name', { type: 'varchar', length: 120 }),
        pc('email', { type: 'varchar', length: 255, unique: true }),
        pc('created_at', { type: 'datetime', default: 'CURRENT_TIMESTAMP' }),
      ],
    },
    {
      name: 'addresses',
      columns: [
        id(),
        pc('customer_id'),
        pc('street', { type: 'varchar', length: 200 }),
        pc('city', { type: 'varchar', length: 100 }),
        pc('postal_code', { type: 'varchar', length: 20 }),
        pc('country', { type: 'char', length: 2 }),
      ],
    },
    {
      name: 'categories',
      columns: [
        id(),
        pc('parent_id', { nullable: true }),
        pc('name', { type: 'varchar', length: 100 }),
        pc('slug', { type: 'varchar', length: 120, unique: true }),
      ],
    },
    {
      name: 'products',
      columns: [
        id(),
        pc('category_id'),
        pc('sku', { type: 'varchar', length: 40, unique: true }),
        pc('name', { type: 'varchar', length: 200 }),
        pc('price', { type: 'decimal', precision: 10, scale: 2 }),
        pc('stock', { default: '0' }),
      ],
    },
    {
      name: 'orders',
      columns: [
        id(),
        pc('customer_id'),
        pc('shipping_address_id'),
        pc('status', { type: 'varchar', length: 20, default: "'pending'" }),
        pc('placed_at', { type: 'datetime', default: 'CURRENT_TIMESTAMP' }),
      ],
    },
    {
      name: 'order_items',
      columns: [
        pc('order_id', { primary_key: true }),
        pc('product_id', { primary_key: true }),
        pc('quantity', { type: 'smallint', default: '1' }),
        // The price at the time of the order, so later price changes do not rewrite history.
        pc('unit_price', { type: 'decimal', precision: 10, scale: 2 }),
      ],
    },
    {
      name: 'reviews',
      columns: [
        id(),
        pc('product_id'),
        pc('customer_id'),
        pc('rating', { type: 'smallint' }),
        pc('body', { type: 'text', nullable: true }),
        pc('created_at', { type: 'datetime', default: 'CURRENT_TIMESTAMP' }),
      ],
    },
  ],
  relations: [
    { kind: 'one-to-many', from_table: 'addresses', from_column: 'customer_id', to_table: 'customers', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'categories', from_column: 'parent_id', to_table: 'categories', to_column: 'id', on_delete: 'set null' },
    { kind: 'one-to-many', from_table: 'products', from_column: 'category_id', to_table: 'categories', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'orders', from_column: 'customer_id', to_table: 'customers', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'orders', from_column: 'shipping_address_id', to_table: 'addresses', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'order_items', from_column: 'order_id', to_table: 'orders', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'order_items', from_column: 'product_id', to_table: 'products', to_column: 'id', on_delete: 'restrict' },
    { kind: 'one-to-many', from_table: 'reviews', from_column: 'product_id', to_table: 'products', to_column: 'id', on_delete: 'cascade' },
    { kind: 'one-to-many', from_table: 'reviews', from_column: 'customer_id', to_table: 'customers', to_column: 'id', on_delete: 'cascade' },
  ],
}
