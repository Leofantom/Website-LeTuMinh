import {
  coreBlockTypes,
  coreContentTypes,
  createLocaleHelpers,
  defineCmsRegistry,
  SLUG_PATTERN,
  type CmsMediaPresetConfig,
  type CmsPageMode,
  type CmsRegistryDefinition,
} from '@mini-cms/contracts'
import { z } from 'zod'
import { CmsConfigError } from '../errors/cms-config.error'

/** Same presets as Musica (`media-presets.ts`). */
export const DEFAULT_MEDIA_PRESETS: Record<string, CmsMediaPresetConfig> = {
  banner: { width: 1920, height: 600, fit: 'cover' },
  og: { width: 1200, height: 630, fit: 'cover' },
  thumbnail: { width: 800, height: 450, fit: 'cover' },
  icon: { width: 480, height: 240, fit: 'inside' },
  content: { width: 1920, height: 1920, fit: 'inside' },
  cover: { width: 1920, height: 1080, fit: 'cover' },
}

export const DEFAULT_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']

/** Same HTML tags/attributes as Musica (`sanitize-html.util.ts`). */
export const DEFAULT_ALLOWED_TAGS = [
  'p', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div', 'img', 'iframe',
  'table', 'thead', 'tbody', 'tr', 'td', 'th', 'blockquote', 'hr', 'sub', 'sup', 'code', 'pre', 'figure', 'figcaption',
]
export const DEFAULT_ALLOWED_ATTRIBUTES = [
  'href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'style', 'class',
  'frameborder', 'allow', 'allowfullscreen', 'data-object-key', 'colspan', 'rowspan',
]
export const DEFAULT_IFRAME_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com']

export interface CmsPageScopeInput {
  id?: string
  slug: string
}

export type CmsPagesOption = { mode: 'fixed'; fixedSlugs: string[] } | { mode: 'dynamic' }

/** Plain Mini Product CMS options (adapters excluded). */
export interface CmsCoreOptions {
  locales?: string[]
  defaultLocale?: string
  pages?: CmsPagesOption
  registry?: CmsRegistryDefinition
  iconKeys?: string[]
  scopeResolver?: (page: CmsPageScopeInput) => string
  media?: {
    presets?: Record<string, CmsMediaPresetConfig>
    allowedMimeTypes?: string[]
    maxBytes?: number
    keyPrefix?: string
    uploadUrlTtlSeconds?: number
    readUrlTtlSeconds?: number
  }
  preview: { secret: string; audience?: string; ttlSeconds?: number }
  cache?: { ttlSeconds?: number; keyPrefix?: string }
  sanitize?: { allowedTags?: string[]; allowedAttributes?: string[]; allowedIframeHosts?: string[] }
  /** `true` (default): wrap responses in the `{ success, statusCode, data, … }` envelope. */
  envelope?: boolean
  routePrefix?: string
  /** actorId written to created_by when seeding fixed pages. */
  systemActorId?: string
}

export interface ResolvedCmsOptions {
  locales: string[]
  defaultLocale: string
  pageMode: CmsPageMode
  fixedSlugs: string[]
  registry: CmsRegistryDefinition
  iconKeys: string[] | null
  scopeResolver: (page: CmsPageScopeInput) => string
  media: {
    presets: Record<string, CmsMediaPresetConfig>
    allowedMimeTypes: string[]
    maxBytes: number
    keyPrefix: string
    uploadUrlTtlSeconds: number
    readUrlTtlSeconds: number
  }
  preview: { secret: string; audience: string; ttlSeconds: number }
  cache: { ttlSeconds: number; keyPrefix: string }
  sanitize: { allowedTags: string[]; allowedAttributes: string[]; allowedIframeHosts: string[] }
  envelope: boolean
  routePrefix: string
  systemActorId: string
}

const localeCode = z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/, 'mã locale không hợp lệ')
const presetSchema = z.object({
  width: z.number().int().positive().max(10_000),
  height: z.number().int().positive().max(10_000),
  fit: z.enum(['cover', 'contain', 'inside']),
})

const optionsSchema = z.object({
  locales: z.array(localeCode).min(1).default(['vi', 'en']),
  defaultLocale: localeCode.default('vi'),
  pages: z
    .discriminatedUnion('mode', [
      z.object({ mode: z.literal('fixed'), fixedSlugs: z.array(z.string().regex(SLUG_PATTERN, 'slug sai định dạng')).min(1) }),
      z.object({ mode: z.literal('dynamic') }),
    ])
    .default({ mode: 'dynamic' }),
  iconKeys: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).optional(),
  media: z
    .object({
      presets: z.record(z.string().regex(/^[a-z0-9-]+$/), presetSchema).optional(),
      allowedMimeTypes: z.array(z.string().regex(/^image\/[a-z0-9.+-]+$/)).min(1).optional(),
      maxBytes: z.number().int().positive().optional(),
      keyPrefix: z.string().regex(/^[a-z0-9-]+$/).optional(),
      uploadUrlTtlSeconds: z.number().int().positive().max(86_400).optional(),
      readUrlTtlSeconds: z.number().int().positive().max(86_400).optional(),
    })
    .default({}),
  preview: z.object({
    secret: z.string().min(32, 'preview.secret phải có ít nhất 32 ký tự'),
    audience: z.string().min(1).default('cms-preview'),
    ttlSeconds: z.number().int().positive().max(7 * 86_400).default(3600),
  }),
  cache: z
    .object({
      ttlSeconds: z.number().int().positive().default(300),
      keyPrefix: z.string().default('cms:'),
    })
    .default({ ttlSeconds: 300, keyPrefix: 'cms:' }),
  sanitize: z
    .object({
      allowedTags: z.array(z.string()).optional(),
      allowedAttributes: z.array(z.string()).optional(),
      allowedIframeHosts: z.array(z.string()).optional(),
    })
    .default({}),
  envelope: z.boolean().default(true),
  routePrefix: z.string().default(''),
  systemActorId: z.uuid().default('00000000-0000-0000-0000-000000000000'),
})

const formatIssues = (error: z.ZodError) =>
  error.issues.map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`).join('; ')

export const resolveCmsOptions = (input: CmsCoreOptions): ResolvedCmsOptions => {
  const parsed = optionsSchema.safeParse(input)
  if (!parsed.success) throw new CmsConfigError(formatIssues(parsed.error))
  const o = parsed.data

  try {
    createLocaleHelpers({ locales: o.locales, defaultLocale: o.defaultLocale })
  } catch (error) {
    throw new CmsConfigError((error as Error).message)
  }

  let registry: CmsRegistryDefinition
  try {
    registry = defineCmsRegistry(input.registry ?? { contentTypes: coreContentTypes, blockTypes: coreBlockTypes })
  } catch (error) {
    throw new CmsConfigError((error as Error).message)
  }

  if (input.scopeResolver !== undefined && typeof input.scopeResolver !== 'function') {
    throw new CmsConfigError('scopeResolver phải là function')
  }

  return {
    locales: o.locales,
    defaultLocale: o.defaultLocale,
    pageMode: o.pages.mode,
    fixedSlugs: o.pages.mode === 'fixed' ? o.pages.fixedSlugs : [],
    registry,
    iconKeys: o.iconKeys ?? null,
    scopeResolver: input.scopeResolver ?? (() => 'general'),
    media: {
      presets: o.media.presets ?? DEFAULT_MEDIA_PRESETS,
      allowedMimeTypes: o.media.allowedMimeTypes ?? DEFAULT_ALLOWED_MIME_TYPES,
      maxBytes: o.media.maxBytes ?? 10 * 1024 * 1024,
      keyPrefix: o.media.keyPrefix ?? 'cms',
      uploadUrlTtlSeconds: o.media.uploadUrlTtlSeconds ?? 600,
      readUrlTtlSeconds: o.media.readUrlTtlSeconds ?? 600,
    },
    preview: o.preview,
    cache: o.cache,
    sanitize: {
      allowedTags: o.sanitize.allowedTags ?? DEFAULT_ALLOWED_TAGS,
      allowedAttributes: o.sanitize.allowedAttributes ?? DEFAULT_ALLOWED_ATTRIBUTES,
      allowedIframeHosts: o.sanitize.allowedIframeHosts ?? DEFAULT_IFRAME_HOSTS,
    },
    envelope: o.envelope,
    routePrefix: o.routePrefix.replace(/^\/+|\/+$/g, ''),
    systemActorId: o.systemActorId,
  }
}
