import { randomUUID } from 'node:crypto'
import type { CmsActor } from '../adapters/auth'

export const CMS_ACTOR_KEY = '__miniCmsActor'
const REQUEST_ID_KEY = '__miniCmsRequestId'

export interface CmsRequestLike {
  headers?: Record<string, string | string[] | undefined>
  params?: Record<string, string | undefined>
  [CMS_ACTOR_KEY]?: CmsActor
  [REQUEST_ID_KEY]?: string
}

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/

/** Uses a valid `x-request-id` or generates one; stable for the whole request lifecycle. */
export const requestIdOf = (req: CmsRequestLike): string => {
  if (req[REQUEST_ID_KEY]) return req[REQUEST_ID_KEY]
  const header = req.headers?.['x-request-id']
  const value = Array.isArray(header) ? header[0] : header
  const id = value && REQUEST_ID_PATTERN.test(value) ? value : `req_${randomUUID()}`
  req[REQUEST_ID_KEY] = id
  return id
}
