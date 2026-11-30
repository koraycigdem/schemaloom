import type { Schema } from '../model/types'
import { validateSchema } from '../model/validation'

/**
 * The .schemaloom.json file format. The wrapper carries a format name and a
 * version so that a future version of the app can recognise and migrate
 * older files instead of guessing.
 */
export const FILE_FORMAT = 'schemaloom'
export const FILE_VERSION = 1

export function serializeProject(schema: Schema): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, schema }, null, 2) + '\n'
}

export class ProjectFileError extends Error {}

/** Parses and validates a project file. Throws ProjectFileError with a message fit for the user. */
export function parseProject(text: string): { schema: Schema; repaired: number } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ProjectFileError('This file is not valid JSON.')
  }

  const wrapper = data as { format?: unknown; version?: unknown; schema?: unknown } | null
  // Also accept a bare schema object, for files written by hand or by scripts.
  const payload = wrapper && wrapper.format === FILE_FORMAT ? wrapper.schema : data

  if (wrapper?.format === FILE_FORMAT && typeof wrapper.version === 'number' && wrapper.version > FILE_VERSION) {
    throw new ProjectFileError('This file was saved by a newer version of SchemaLoom.')
  }

  try {
    return validateSchema(payload)
  } catch {
    throw new ProjectFileError('This file is not a SchemaLoom project.')
  }
}
