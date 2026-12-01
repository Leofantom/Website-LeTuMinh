import type { CmsAuthAdapter } from '../adapters/auth'
import { AuditLogService } from '../audit/audit-log.service'
import { BlocksService } from '../blocks/blocks.service'
import { CmsCacheService } from '../cache/cms-cache.service'
import { MemoryCacheAdapter } from '../cache/memory-cache.adapter'
import { resolveCmsOptions, type CmsCoreOptions } from '../config/options'
import { ContentsService } from '../contents/contents.service'
import { MediaService } from '../media/media.service'
import { PagesService } from '../pages/pages.service'
import { PreviewTokenService } from '../preview/preview-token.service'
import { PageTreeBuilder } from '../public/page-tree.builder'
import { PublicPagesService } from '../public/public-pages.service'
import { CmsRegistryService } from '../registry/registry.service'
import { HtmlSanitizer } from '../sanitize/html-sanitizer'
import { MemoryStorageAdapter } from '../storage/memory-storage.adapter'
import { createFakeCmsPrisma } from '../testing/fake-prisma'
import type { CmsImageProcessor } from '../adapters/image'

export const TEST_SECRET = 'test-preview-secret-0123456789-abcdef'
export const ACTOR = { id: '11111111-1111-4111-8111-111111111111' }

export const allowAllAuth: CmsAuthAdapter = {
  resolveActor: async () => ACTOR,
  can: () => true,
  resolveActorNames: async (ids) => Object.fromEntries(ids.map((id) => [id, `User ${id.slice(0, 4)}`])),
}

export interface ContextOverrides {
  options?: Partial<CmsCoreOptions>
  imageProcessor?: CmsImageProcessor | null
}

export const buildContext = ({ options: input = {}, imageProcessor = null }: ContextOverrides = {}) => {
  const options = resolveCmsOptions({ preview: { secret: TEST_SECRET }, ...input })
  const prisma = createFakeCmsPrisma()
  const storage = new MemoryStorageAdapter({ publicBaseUrl: 'https://cdn.test' })
  const cacheAdapter = new MemoryCacheAdapter()
  const registry = new CmsRegistryService(options)
  const sanitizer = new HtmlSanitizer(options)
  const cache = new CmsCacheService(cacheAdapter, options)
  const audit = new AuditLogService(prisma, allowAllAuth, options)
  const pages = new PagesService(prisma, options, registry, audit, cache, storage)
  const blocks = new BlocksService(prisma, registry, audit, cache)
  const contents = new ContentsService(prisma, registry, sanitizer, audit, cache)
  const media = new MediaService(storage, imageProcessor, sanitizer, options)
  const preview = new PreviewTokenService(options)
  const builder = new PageTreeBuilder(registry, storage, options)
  const publicPages = new PublicPagesService(prisma, cache, preview, builder)
  return {
    options,
    prisma,
    storage,
    cacheAdapter,
    registry,
    sanitizer,
    cache,
    audit,
    pages,
    blocks,
    contents,
    media,
    preview,
    builder,
    publicPages,
  }
}

export type TestContext = ReturnType<typeof buildContext>

/** Bắt lỗi CmsHttpException và trả code để assert gọn. */
export const errorCodeOf = async (promise: Promise<unknown>): Promise<string | undefined> => {
  try {
    await promise
    return undefined
  } catch (error) {
    const response = (error as { getResponse?: () => unknown }).getResponse?.()
    return (response as { code?: string } | undefined)?.code ?? (error as Error).message
  }
}
