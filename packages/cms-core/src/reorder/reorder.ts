import { cmsError } from '../errors/cms-http.exception'

/** `order` must contain exactly the existing ids, without duplicates. */
export const assertSameIds = (existingIds: readonly string[], order: readonly string[]): void => {
  const existing = new Set(existingIds)
  const unique = new Set(order)
  const valid =
    unique.size === order.length && order.length === existing.size && order.every((id) => existing.has(id))
  if (!valid) throw cmsError('CMS_REORDER_MISMATCH', { expected: existingIds.length, received: order.length })
}
