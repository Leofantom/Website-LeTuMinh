import { Inject, Injectable } from '@nestjs/common'
import { parseLocalizedText, type PublicCmsBlock, type PublicCmsPage } from '@mini-cms/contracts'
import type { CmsStorageAdapter } from '../adapters/storage'
import type { ResolvedCmsOptions } from '../config/options'
import type { CmsPageWithTree } from '../prisma/types'
import { addSiblingsAtPaths, mapAtPaths, mapStringOrLocalized } from '../registry/field-path'
import { CmsRegistryService } from '../registry/registry.service'
import { CMS_OPTIONS, CMS_STORAGE } from '../tokens'

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Builds the public page tree — same shape as Musica `buildPublicPageTree`. */
@Injectable()
export class PageTreeBuilder {
  private readonly keyInSrc: RegExp

  constructor(
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
    @Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
  ) {
    this.keyInSrc = new RegExp(`(?:^|/)(${escapeRegex(options.media.keyPrefix)}/[a-z0-9-]+/[A-Za-z0-9-]+\\.[A-Za-z0-9]+)(?:[?#]|$)`)
  }

  /** Rich text images: rewrites src values containing an object key to the current public URL (old/expired URLs keep working). */
  refreshHtmlImages(html: string): string {
    return html.replace(/(<img\b[^>]*?\bsrc\s*=\s*["'])([^"'>]+)(["'])/gi, (match, prefix: string, src: string, suffix: string) => {
      const key = this.keyInSrc.exec(src)?.[1]
      return key ? `${prefix}${this.storage.getPublicUrl(key)}${suffix}` : match
    })
  }

  build(page: CmsPageWithTree, options: { includeHidden?: boolean } = {}): PublicCmsPage {
    const locales = this.options.locales
    const blocks: PublicCmsBlock[] = page.blocks
      .filter((b) => options.includeHidden || b.isVisible)
      .map((block) => ({
        blockKey: block.blockKey,
        blockType: block.blockType,
        label: parseLocalizedText(block.label, locales),
        icon: block.icon,
        groupKeys: block.groupKeys,
        isFeatured: block.isFeatured,
        contents: block.contents.map((c) => {
          const raw = (c.content ?? {}) as Record<string, unknown>
          const withMedia = addSiblingsAtPaths(raw, this.registry.mediaFieldsOf(c.contentType), (key) =>
            this.storage.getPublicUrl(key),
          )
          const content = mapAtPaths(withMedia, this.registry.htmlFieldsOf(c.contentType), (value) =>
            mapStringOrLocalized(value, (html) => this.refreshHtmlImages(html)),
          )
          return { contentType: c.contentType, content }
        }),
      }))
    return {
      slug: page.slug,
      title: parseLocalizedText(page.title, locales),
      metaDescription: page.metaDescription ? parseLocalizedText(page.metaDescription, locales) : null,
      ogImageUrl: page.ogImageKey ? this.storage.getPublicUrl(page.ogImageKey) : null,
      blocks,
    }
  }
}
