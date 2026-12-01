import type { CmsMediaFit } from '@mini-cms/contracts'

export interface CmsImageResizeResult {
  body: Buffer
  contentType: 'image/webp'
  width: number
  height: number
}

export interface CmsImageProcessor {
  resize(input: { body: Buffer; width: number; height: number; fit: CmsMediaFit }): Promise<CmsImageResizeResult>
}
