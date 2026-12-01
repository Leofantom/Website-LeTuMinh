import type { CmsPageStatus } from '@mini-cms/contracts'
import { cmsError } from '../errors/cms-http.exception'

export type CmsPageTransition = 'publish' | 'unpublish' | 'archive'

const TRANSITIONS: Record<CmsPageTransition, { from: CmsPageStatus[]; to: CmsPageStatus }> = {
  publish: { from: ['draft', 'archived'], to: 'published' },
  unpublish: { from: ['published'], to: 'draft' },
  archive: { from: ['draft', 'published'], to: 'archived' },
}

export const nextPageStatus = (current: string, action: CmsPageTransition): CmsPageStatus => {
  const rule = TRANSITIONS[action]
  if (!rule.from.includes(current as CmsPageStatus)) {
    throw cmsError('CMS_PAGE_INVALID_TRANSITION', { from: current, action })
  }
  return rule.to
}
