import type { Schema } from '../core/model/types'
import { librarySchema } from './library'

export interface Example {
  id: string
  label: string
  description: string
  load: () => Promise<Schema>
}

/**
 * Ready-made schemas. The shop and school are written in the compact
 * proposal format (names, not ids) and built by the same converter that
 * handles Claude's proposals, so they get validated, indexed and laid out
 * the same way. They load on demand, with the layout engine.
 */
export const EXAMPLES: Example[] = [
  {
    id: 'library',
    label: 'Library',
    description: 'Members, books, authors and loans',
    load: async () => librarySchema,
  },
  {
    id: 'shop',
    label: 'Online shop',
    description: 'Customers, categories, orders and reviews',
    load: async () => {
      const [{ proposalToSchema }, { shopProposal }] = await Promise.all([
        import('../core/ai/proposal'),
        import('./shop'),
      ])
      return proposalToSchema(shopProposal).schema
    },
  },
  {
    id: 'school',
    label: 'School',
    description: 'Departments, courses, terms and grades',
    load: async () => {
      const [{ proposalToSchema }, { schoolProposal }] = await Promise.all([
        import('../core/ai/proposal'),
        import('./school'),
      ])
      return proposalToSchema(schoolProposal).schema
    },
  },
]
