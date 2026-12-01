import type { CmsPermission } from '../adapters/auth'

export const CMS_REQUIREMENT = 'mini-cms:requirement'
export const CMS_BASE_PATH = 'mini-cms:base-path'

export type CmsResourceType = 'page' | 'block' | 'content'

export interface CmsRequirement {
  permission: CmsPermission
  /** Resource that determines the page scope; omitted → collection scope (`*`). */
  resource?: { type: CmsResourceType; param: string }
}
