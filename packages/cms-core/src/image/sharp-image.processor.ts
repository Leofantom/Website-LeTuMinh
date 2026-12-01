import sharp from 'sharp'
import type { CmsImageProcessor, CmsImageResizeResult } from '../adapters/image'
import type { CmsMediaFit } from '@mini-cms/contracts'

export class SharpImageProcessor implements CmsImageProcessor {
  constructor(private readonly quality = 85) {}

  async resize(input: { body: Buffer; width: number; height: number; fit: CmsMediaFit }): Promise<CmsImageResizeResult> {
    const { data, info } = await sharp(input.body)
      .rotate()
      .resize({
        width: input.width,
        height: input.height,
        fit: input.fit,
        withoutEnlargement: input.fit === 'inside',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: this.quality })
      .toBuffer({ resolveWithObject: true })
    return { body: data, contentType: 'image/webp', width: info.width, height: info.height }
  }
}
