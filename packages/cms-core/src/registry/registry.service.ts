import { Inject, Injectable } from '@nestjs/common'
import {
  createCmsInputSchemas,
  createLocaleHelpers,
  type BlockTypeDefinition,
  type CmsInputSchemas,
  type CmsRegistryDto,
  type ContentTypeDefinition,
  type LocaleHelpers,
} from '@mini-cms/contracts'
import { z } from 'zod'
import type { ResolvedCmsOptions } from '../config/options'
import { cmsError } from '../errors/cms-http.exception'
import { CMS_OPTIONS } from '../tokens'

const formatIssues = (error: z.ZodError) => error.issues.map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`)

@Injectable()
export class CmsRegistryService {
  readonly helpers: LocaleHelpers
  readonly inputs: CmsInputSchemas
  private readonly blockTypes = new Map<string, BlockTypeDefinition>()
  private readonly contentTypes = new Map<string, ContentTypeDefinition>()
  private readonly schemas = new Map<string, z.ZodType>()
  private readonly iconSchema: z.ZodType<string>

  constructor(@Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions) {
    this.helpers = createLocaleHelpers({
      locales: options.locales,
      defaultLocale: options.defaultLocale,
      ...(options.iconKeys ? { iconKeys: options.iconKeys } : {}),
    })
    this.inputs = createCmsInputSchemas(this.helpers, { mediaPresets: Object.keys(options.media.presets) })
    this.iconSchema = this.helpers.icon()
    for (const block of options.registry.blockTypes) this.blockTypes.set(block.type, block)
    for (const content of options.registry.contentTypes) {
      this.contentTypes.set(content.type, content)
      this.schemas.set(content.type, content.schema(this.helpers))
    }
  }

  assertBlockType(type: string): BlockTypeDefinition {
    const block = this.blockTypes.get(type)
    if (!block) throw cmsError('CMS_INVALID_BLOCK_TYPE', { blockType: type })
    return block
  }

  assertContentAllowed(blockType: string, contentType: string): void {
    const block = this.assertBlockType(blockType)
    if (!this.contentTypes.has(contentType) || !block.allowedContentTypes.includes(contentType)) {
      throw cmsError('CMS_CONTENT_TYPE_NOT_ALLOWED', { blockType, contentType, allowed: block.allowedContentTypes })
    }
  }

  /** Validates and normalizes a payload (applies locale fallback transforms). */
  parseContent(contentType: string, payload: unknown): Record<string, unknown> {
    const schema = this.schemas.get(contentType)
    if (!schema) throw cmsError('CMS_CONTENT_TYPE_NOT_ALLOWED', { contentType })
    const result = schema.safeParse(payload)
    if (!result.success) throw cmsError('CMS_CONTENT_SCHEMA_INVALID', formatIssues(result.error))
    return result.data as Record<string, unknown>
  }

  assertIcon(icon: string | null | undefined): void {
    if (icon === null || icon === undefined) return
    if (!this.iconSchema.safeParse(icon).success) throw cmsError('CMS_ICON_INVALID', { icon })
  }

  htmlFieldsOf(contentType: string): string[] {
    return this.contentTypes.get(contentType)?.htmlFields ?? []
  }

  mediaFieldsOf(contentType: string): string[] {
    return this.contentTypes.get(contentType)?.mediaFields ?? []
  }

  maxContentsOf(blockType: string): number | undefined {
    return this.blockTypes.get(blockType)?.maxContents
  }

  toDto(): CmsRegistryDto {
    return {
      locales: [...this.options.locales],
      defaultLocale: this.options.defaultLocale,
      pageMode: this.options.pageMode,
      fixedSlugs: [...this.options.fixedSlugs],
      iconKeys: this.options.iconKeys ? [...this.options.iconKeys] : null,
      mediaPresets: this.options.media.presets,
      blockTypes: [...this.blockTypes.values()].map((b) => ({
        type: b.type,
        label: b.label,
        allowedContentTypes: b.allowedContentTypes,
        ...(b.maxContents !== undefined ? { maxContents: b.maxContents } : {}),
      })),
      contentTypes: [...this.contentTypes.values()].map((c) => ({
        type: c.type,
        label: c.label,
        htmlFields: c.htmlFields ?? [],
        mediaFields: c.mediaFields ?? [],
        fieldLabels: c.fieldLabels ?? {},
        jsonSchema: z.toJSONSchema(this.schemas.get(c.type) as z.ZodType, {
          io: 'input',
          unrepresentable: 'any',
        }) as Record<string, unknown>,
      })),
    }
  }
}
