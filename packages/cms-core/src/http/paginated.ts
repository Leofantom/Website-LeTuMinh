import type { PaginationMeta } from '@mini-cms/contracts'

/** Paginated result; the interceptor turns it into `{ data: { items }, meta: { pagination } }`. */
export class CmsPaginated<T> {
  constructor(
    readonly items: T[],
    readonly pagination: PaginationMeta['pagination'],
  ) {}
}

export const paginate = <T>(items: T[], totalItems: number, page: number, pageSize: number): CmsPaginated<T> => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  return new CmsPaginated(items, {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  })
}
