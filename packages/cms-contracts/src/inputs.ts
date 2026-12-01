import { z } from 'zod'
import type { LocaleHelpers } from './locale'
import { CMS_PAGE_STATUSES } from './types'

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const SLUG_MAX_LENGTH = 200

const slug = () =>
  z
    .string()
    .trim()
    .max(SLUG_MAX_LENGTH)
    .regex(SLUG_PATTERN, 'Chỉ gồm chữ thường không dấu, số và dấu gạch ngang')

const intFromQuery = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).default(fallback)

export interface CmsInputSchemaOptions {
  mediaPresets: readonly string[]
}

/** Input schemas shared by the server (request validation) and the admin (form validation). */
export const createCmsInputSchemas = (t: LocaleHelpers, options: CmsInputSchemaOptions) => {
  const presets = z.enum(options.mediaPresets as [string, ...string[]])
  const pagination = { page: intFromQuery(1, 100_000, 1), limit: intFromQuery(1, 100, 20) }

  return {
    createPage: z.object({
      title: t.localizedInput({ max: 450 }),
      slug: slug().optional(),
      metaDescription: t.localizedInput({ max: 650, required: false }).optional(),
      ogImageKey: z.string().trim().min(1).max(512).nullish(),
    }),
    updatePage: z.object({
      title: t.localizedInput({ max: 450 }).optional(),
      slug: slug().optional(),
      metaDescription: t.localizedInput({ max: 650, required: false }).optional(),
      ogImageKey: z.string().trim().min(1).max(512).nullish(),
    }),
    listPagesQuery: z.object({
      ...pagination,
      status: z.enum(CMS_PAGE_STATUSES).optional(),
      search: z.string().trim().max(200).optional(),
    }),
    auditLogQuery: z.object({
      ...pagination,
      entityType: z.enum(['page', 'block', 'content']).optional(),
    }),
    createBlock: z.object({
      blockKey: slug().min(1),
      blockType: z.string().trim().min(1).max(64),
      label: t.localizedInput({ max: 200 }),
      icon: z.string().trim().min(1).max(64).nullish(),
      groupKeys: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
      displayOrder: z.number().int().min(0).optional(),
      isVisible: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    }),
    updateBlock: z.object({
      blockKey: slug().min(1).optional(),
      label: t.localizedInput({ max: 200 }).optional(),
      icon: z.string().trim().min(1).max(64).nullish(),
      groupKeys: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
      isVisible: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    }),
    createContent: z.object({
      contentType: z.string().trim().min(1).max(64),
      content: z.record(z.string(), z.unknown()),
      displayOrder: z.number().int().min(0).optional(),
    }),
    updateContent: z.object({
      content: z.record(z.string(), z.unknown()),
    }),
    reorder: z.object({
      order: z.array(z.uuid()).min(1).max(1000),
    }),
    presignMedia: z.object({
      fileName: z.string().trim().min(1).max(255),
      contentType: z.string().trim().min(1).max(100),
      preset: presets,
    }),
    confirmMedia: z.object({
      objectKey: z.string().trim().min(1).max(512),
      preset: presets,
    }),
    mediaKeyQuery: z.object({
      objectKey: z.string().trim().min(1).max(512),
    }),
    previewQuery: z.object({
      token: z.string().trim().min(1).max(4096),
    }),
  }
}

export type CmsInputSchemas = ReturnType<typeof createCmsInputSchemas>
export type CreatePageInput = z.infer<CmsInputSchemas['createPage']>
export type UpdatePageInput = z.infer<CmsInputSchemas['updatePage']>
export type ListPagesQuery = z.infer<CmsInputSchemas['listPagesQuery']>
export type AuditLogQuery = z.infer<CmsInputSchemas['auditLogQuery']>
export type CreateBlockInput = z.infer<CmsInputSchemas['createBlock']>
export type UpdateBlockInput = z.infer<CmsInputSchemas['updateBlock']>
export type CreateContentInput = z.infer<CmsInputSchemas['createContent']>
export type UpdateContentInput = z.infer<CmsInputSchemas['updateContent']>
export type ReorderInput = z.infer<CmsInputSchemas['reorder']>
export type PresignMediaInput = z.infer<CmsInputSchemas['presignMedia']>
export type ConfirmMediaInput = z.infer<CmsInputSchemas['confirmMedia']>
