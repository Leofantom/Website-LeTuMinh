import type { z } from 'zod'
import { cmsError } from '../errors/cms-http.exception'

/** Validates input with Zod; failures → 400 CMS_VALIDATION_FAILED with `path: message` details. */
export const parseInput = <S extends z.ZodType>(schema: S, value: unknown): z.output<S> => {
  const result = schema.safeParse(value ?? {})
  if (!result.success) {
    throw cmsError(
      'CMS_VALIDATION_FAILED',
      result.error.issues.map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`),
    )
  }
  return result.data
}
