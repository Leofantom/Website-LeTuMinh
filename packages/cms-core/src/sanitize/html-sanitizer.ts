import { Inject, Injectable } from '@nestjs/common'
import createDOMPurify, { type DOMPurify } from 'dompurify'
import { JSDOM } from 'jsdom'
import type { ResolvedCmsOptions } from '../config/options'
import { CMS_OPTIONS } from '../tokens'

const PRESIGNED_MARKERS = ['X-Amz-Algorithm', 'X-Amz-Expires', 'X-Amz-Signature', 'X-Amz-Credential']

/** Strips presigned query strings from `<img src>` so expiring URLs are never stored (same as Musica). */
export const stripPresignedQueryParams = (html: string): string =>
  html.replace(/(<img\b[^>]*?\bsrc\s*=\s*["'])([^"'>]+)(["'][^>]*?>)/gi, (match, prefix: string, src: string, suffix: string) =>
    PRESIGNED_MARKERS.some((m) => src.includes(m)) ? `${prefix}${src.split('?')[0] ?? src}${suffix}` : match,
  )

const hostOf = (src: string): string | null => {
  try {
    return new URL(src).hostname
  } catch {
    return null
  }
}

@Injectable()
export class HtmlSanitizer {
  private readonly purify: DOMPurify
  private readonly allowedTags: string[]
  private readonly allowedAttributes: string[]

  constructor(@Inject(CMS_OPTIONS) options: ResolvedCmsOptions) {
    const window = new JSDOM('').window
    this.purify = createDOMPurify(window as unknown as Parameters<typeof createDOMPurify>[0])
    this.allowedTags = options.sanitize.allowedTags
    this.allowedAttributes = options.sanitize.allowedAttributes
    const iframeHosts = new Set(options.sanitize.allowedIframeHosts)

    this.purify.addHook('uponSanitizeElement', (node, data) => {
      if (data.tagName !== 'iframe') return
      const el = node as unknown as Element
      const host = hostOf(el.getAttribute('src') ?? '')
      if (!host || !iframeHosts.has(host)) el.parentNode?.removeChild(el)
    })
    this.purify.addHook('afterSanitizeAttributes', (node) => {
      const el = node as unknown as Element
      if (el.tagName === 'A' && el.getAttribute('target') === '_blank') el.setAttribute('rel', 'noopener noreferrer')
    })
  }

  sanitize(html: string): string {
    if (!html) return ''
    const clean = this.purify.sanitize(html, {
      ALLOWED_TAGS: this.allowedTags,
      ALLOWED_ATTR: this.allowedAttributes,
      ADD_DATA_URI_TAGS: ['img'],
    })
    return stripPresignedQueryParams(clean)
  }

  sanitizeSvg(svg: string): string {
    return this.purify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } })
  }
}
