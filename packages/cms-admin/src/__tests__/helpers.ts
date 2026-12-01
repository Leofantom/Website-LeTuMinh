import { coreBlockTypes, coreContentTypes, createLocaleHelpers, type CmsRegistryDto } from '@mini-cms/contracts'
import { vi } from 'vitest'
import { z } from 'zod'
import type { CmsAdminApi } from '../api/cms-admin-api'
import { createCmsAdmin, type CmsAdminOptions } from '../plugin'
import { plainTextareaAdapter } from '../rich-text/plain-textarea-adapter'

const helpers = createLocaleHelpers({ locales: ['vi', 'en'], defaultLocale: 'vi' })

/** Registry giống server trả về (dựng từ preset lõi). */
export const registryFixture = (overrides: Partial<CmsRegistryDto> = {}): CmsRegistryDto => ({
  locales: ['vi', 'en'],
  defaultLocale: 'vi',
  pageMode: 'dynamic',
  fixedSlugs: [],
  iconKeys: ['music', 'star'],
  mediaPresets: { banner: { width: 1920, height: 600, fit: 'cover' }, content: { width: 1920, height: 1920, fit: 'inside' } },
  blockTypes: coreBlockTypes.map((b) => ({ type: b.type, label: b.label, allowedContentTypes: b.allowedContentTypes })),
  contentTypes: coreContentTypes.map((c) => ({
    type: c.type,
    label: c.label,
    htmlFields: c.htmlFields ?? [],
    mediaFields: c.mediaFields ?? [],
    fieldLabels: c.fieldLabels ?? {},
    jsonSchema: z.toJSONSchema(c.schema(helpers), { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>,
  })),
  ...overrides,
})

export const fakeApi = (overrides: Partial<CmsAdminApi> = {}): CmsAdminApi => ({
  registry: vi.fn(async () => registryFixture()),
  listPages: vi.fn(async () => ({ items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false } })),
  getPage: vi.fn(),
  createPage: vi.fn(),
  updatePage: vi.fn(),
  deletePage: vi.fn(),
  transitionPage: vi.fn(),
  previewToken: vi.fn(),
  auditLogs: vi.fn(async () => ({ items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false } })),
  createBlock: vi.fn(),
  updateBlock: vi.fn(),
  deleteBlock: vi.fn(),
  reorderBlocks: vi.fn(),
  createContent: vi.fn(),
  updateContent: vi.fn(),
  deleteContent: vi.fn(),
  reorderContents: vi.fn(),
  presign: vi.fn(),
  confirm: vi.fn(),
  previewUrl: vi.fn(async (key: string) => ({ url: `https://cdn.test/${key}`, expiresIn: 600 })),
  uploadImage: vi.fn(async () => ({ objectKey: 'cms/content/new.webp' })),
  ...overrides,
})

/** Plugin dùng API giả + editor textarea (không cần TinyMCE trong test). */
export const pluginWith = (api: CmsAdminApi, extra: Partial<CmsAdminOptions> = {}) =>
  createCmsAdmin({ apiBaseUrl: '/api', api, richText: plainTextareaAdapter(), ...extra })
