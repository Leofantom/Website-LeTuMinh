import type { z } from 'zod'
import type { LocaleHelpers, LocalizedText } from './locale'

export interface ContentTypeDefinition<TType extends string = string> {
  type: TType
  label: LocalizedText
  /** Zod schema of the payload, built from the project locale helpers. */
  schema: (t: LocaleHelpers) => z.ZodType
  /** Paths of HTML fields sanitized on the server. Supports `*` for array items: `items.*.html`. */
  htmlFields?: string[]
  /** Paths of fields holding media object keys → the server adds URLs in public responses. */
  mediaFields?: string[]
  /** Admin display labels per field (path → label). */
  fieldLabels?: Record<string, LocalizedText>
}

export interface BlockTypeDefinition<TType extends string = string> {
  type: TType
  label: LocalizedText
  allowedContentTypes: string[]
  maxContents?: number
}

export interface CmsRegistryDefinition {
  contentTypes: ContentTypeDefinition[]
  blockTypes: BlockTypeDefinition[]
}

export class CmsRegistryDefinitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CmsRegistryDefinitionError'
  }
}

const TYPE_PATTERN = /^[a-z][a-z0-9_]*$/

export const defineContentType = <T extends string>(def: ContentTypeDefinition<T>): ContentTypeDefinition<T> => def

export const defineBlockType = <T extends string>(def: BlockTypeDefinition<T>): BlockTypeDefinition<T> => def

const assertUniqueTypes = (kind: string, types: string[]) => {
  const seen = new Set<string>()
  for (const type of types) {
    if (!TYPE_PATTERN.test(type)) {
      throw new CmsRegistryDefinitionError(`${kind} "${type}" sai định dạng (chỉ a-z, 0-9, _ và bắt đầu bằng chữ)`)
    }
    if (seen.has(type)) throw new CmsRegistryDefinitionError(`${kind} "${type}" bị khai báo trùng`)
    seen.add(type)
  }
}

/** Validates the registry at definition time (fail-fast). */
export const defineCmsRegistry = (def: CmsRegistryDefinition): CmsRegistryDefinition => {
  assertUniqueTypes('Content type', def.contentTypes.map((c) => c.type))
  assertUniqueTypes('Block type', def.blockTypes.map((b) => b.type))

  const contentTypes = new Set(def.contentTypes.map((c) => c.type))
  for (const block of def.blockTypes) {
    if (block.allowedContentTypes.length === 0) {
      throw new CmsRegistryDefinitionError(`Block type "${block.type}" phải có ít nhất 1 allowedContentTypes`)
    }
    const missing = block.allowedContentTypes.filter((t) => !contentTypes.has(t))
    if (missing.length > 0) {
      throw new CmsRegistryDefinitionError(
        `Block type "${block.type}" tham chiếu content type không tồn tại: ${missing.join(', ')}`,
      )
    }
    if (block.maxContents !== undefined && (!Number.isInteger(block.maxContents) || block.maxContents < 1)) {
      throw new CmsRegistryDefinitionError(`Block type "${block.type}": maxContents phải là số nguyên dương`)
    }
  }
  return def
}
