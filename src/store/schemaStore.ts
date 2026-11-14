import { temporal } from 'zundo'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Schema } from '../core/model/types'
import { librarySchema } from '../examples/library'

interface SchemaState {
  schema: Schema
  /**
   * The only way to change the schema: pass a pure function from
   * `core/model/operations`. The store itself contains no editing rules.
   */
  apply: (operation: (schema: Schema) => Schema) => void
}

/** Typing a name fires a change per keystroke; this folds a burst into one undo step. */
const UNDO_GROUP_MS = 500

export const useSchemaStore = create<SchemaState>()(
  // persist: saves the schema to localStorage after every change (autosave).
  persist(
    // temporal: keeps previous schemas so undo/redo is a pointer move.
    temporal(
      (set) => ({
        schema: librarySchema,
        apply: (operation) => set((state) => ({ schema: operation(state.schema) })),
      }),
      {
        limit: 100,
        partialize: (state) => ({ schema: state.schema }),
        handleSet: (handleSet) => {
          let last = 0
          return (...args: Parameters<typeof handleSet>) => {
            const now = Date.now()
            // Only the first change of a burst records a history entry.
            if (now - last > UNDO_GROUP_MS) handleSet(...args)
            last = now
          }
        },
      },
    ),
    {
      name: 'schemaloom:project',
      version: 1,
      partialize: (state) => ({ schema: state.schema }),
    },
  ),
)

export const undo = () => useSchemaStore.temporal.getState().undo()
export const redo = () => useSchemaStore.temporal.getState().redo()
