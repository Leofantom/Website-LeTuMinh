import { Inject, Injectable } from '@nestjs/common'
import type { CmsPreviewTokenDto } from '@mini-cms/contracts'
import jwt from 'jsonwebtoken'
import type { ResolvedCmsOptions } from '../config/options'
import { cmsError } from '../errors/cms-http.exception'
import { CMS_OPTIONS } from '../tokens'

interface PreviewPayload {
  pageId: string
}

@Injectable()
export class PreviewTokenService {
  constructor(@Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions) {}

  issue(page: { id: string; slug: string }): CmsPreviewTokenDto {
    const { secret, audience, ttlSeconds } = this.options.preview
    const token = jwt.sign({ pageId: page.id } satisfies PreviewPayload, secret, {
      algorithm: 'HS256',
      audience,
      expiresIn: ttlSeconds,
    })
    const base = ['', this.options.routePrefix, 'cms/pages', encodeURIComponent(page.slug), 'preview']
      .filter((part, i) => i === 0 || part)
      .join('/')
    return { token, expiresIn: ttlSeconds, previewPath: `${base}?token=${encodeURIComponent(token)}` }
  }

  /** Bad signature / expired / wrong audience → 401 CMS_PREVIEW_TOKEN_EXPIRED (Musica error code kept). */
  verify(token: string): PreviewPayload {
    try {
      const payload = jwt.verify(token, this.options.preview.secret, {
        algorithms: ['HS256'],
        audience: this.options.preview.audience,
      })
      if (typeof payload === 'object' && typeof (payload as PreviewPayload).pageId === 'string') {
        return { pageId: (payload as PreviewPayload).pageId }
      }
    } catch {
      // fall through to the throw below
    }
    throw cmsError('CMS_PREVIEW_TOKEN_EXPIRED')
  }
}
