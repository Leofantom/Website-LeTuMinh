import { coreBlockTypes, coreContentTypes, defineBlockType, defineContentType } from '@mini-cms/contracts'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { resolveCmsOptions } from '../../config/options'
import { errorCodeOf, TEST_SECRET } from '../../__tests__/helpers'
import { CmsRegistryService } from '../registry.service'

const make = (extra: Parameters<typeof resolveCmsOptions>[0] = { preview: { secret: TEST_SECRET } }) =>
  new CmsRegistryService(resolveCmsOptions({ ...extra, preview: { secret: TEST_SECRET } }))

const run = async (fn: () => unknown) => errorCodeOf(Promise.resolve().then(fn))

describe('CmsRegistryService', () => {
  const registry = make()

  it('BL-04: blockType không có trong registry', async () => {
    expect(await run(() => registry.assertBlockType('unknown'))).toBe('CMS_INVALID_BLOCK_TYPE')
    expect(registry.assertBlockType('faq_list').type).toBe('faq_list')
  })

  it('CO-01: contentType không thuộc allowedContentTypes', async () => {
    expect(await run(() => registry.assertContentAllowed('faq_list', 'image'))).toBe('CMS_CONTENT_TYPE_NOT_ALLOWED')
    expect(await run(() => registry.assertContentAllowed('faq_list', 'nope'))).toBe('CMS_CONTENT_TYPE_NOT_ALLOWED')
    expect(() => registry.assertContentAllowed('faq_list', 'faq_item')).not.toThrow()
  })

  it('CO-02: payload sai schema → CMS_CONTENT_SCHEMA_INVALID có details path', async () => {
    try {
      registry.parseContent('faq_item', { question: { vi: 'Hỏi', en: 'Q' } })
      expect.unreachable()
    } catch (error) {
      const res = (error as { getResponse: () => { code: string; details: string[] } }).getResponse()
      expect(res.code).toBe('CMS_CONTENT_SCHEMA_INVALID')
      expect(res.details.some((d) => d.startsWith('answer'))).toBe(true)
    }
  })

  it('parseContent trả payload đã chuẩn hoá (fallback locale)', () => {
    expect(registry.parseContent('section_intro', { title: { vi: 'A' }, description: { vi: 'B' } })).toEqual({
      title: { vi: 'A', en: 'A' },
      description: { vi: 'B', en: 'B' },
    })
  })

  it('CO-05: content type do dự án đăng ký được validate theo schema của dự án', async () => {
    const quote = defineContentType({
      type: 'quote',
      label: { vi: 'Trích dẫn' },
      schema: (t) => z.object({ text: t.text(10), author: z.string().min(1) }),
    })
    const quotes = defineBlockType({ type: 'quotes', label: { vi: 'Trích dẫn' }, allowedContentTypes: ['quote'] })
    const custom = make({
      preview: { secret: TEST_SECRET },
      registry: { contentTypes: [...coreContentTypes, quote], blockTypes: [...coreBlockTypes, quotes] },
    })
    expect(custom.parseContent('quote', { text: { vi: 'ok', en: 'ok' }, author: 'A' })).toBeTruthy()
    expect(await run(() => custom.parseContent('quote', { text: { vi: 'ok', en: 'ok' } }))).toBe(
      'CMS_CONTENT_SCHEMA_INVALID',
    )
  })

  it('BL-05: icon ngoài iconKeys → CMS_ICON_INVALID; không cấu hình → chấp nhận kebab-case', async () => {
    const withIcons = make({ preview: { secret: TEST_SECRET }, iconKeys: ['music'] })
    expect(await run(() => withIcons.assertIcon('shield'))).toBe('CMS_ICON_INVALID')
    expect(() => withIcons.assertIcon('music')).not.toThrow()
    expect(() => withIcons.assertIcon(null)).not.toThrow()
    expect(await run(() => registry.assertIcon('Bad Icon'))).toBe('CMS_ICON_INVALID')
    expect(() => registry.assertIcon('any-icon')).not.toThrow()
  })

  it('htmlFields/mediaFields/maxContents', () => {
    expect(registry.htmlFieldsOf('rich_text')).toEqual(['html'])
    expect(registry.mediaFieldsOf('image')).toEqual(['key'])
    expect(registry.mediaFieldsOf('unknown')).toEqual([])
    expect(registry.maxContentsOf('faq_list')).toBeUndefined()
  })

  it('toDto: locales, block/content types kèm JSON Schema có metadata x-cms-kind', () => {
    const dto = registry.toDto()
    expect(dto.locales).toEqual(['vi', 'en'])
    expect(dto.blockTypes).toHaveLength(6)
    const faq = dto.contentTypes.find((c) => c.type === 'faq_item')
    expect(faq?.htmlFields).toEqual(['answer'])
    expect(faq?.fieldLabels.question).toEqual({ vi: 'Câu hỏi', en: 'Question' })
    const props = (faq?.jsonSchema as { properties: Record<string, Record<string, unknown>> }).properties
    expect(props.question?.['x-cms-kind']).toBe('localized')
    expect(props.answer?.['x-cms-kind']).toBe('localized-html')
    const intro = dto.contentTypes.find((c) => c.type === 'section_intro')
    const introProps = (intro?.jsonSchema as { properties: Record<string, Record<string, unknown>> }).properties
    expect(introProps.title?.['x-cms-kind']).toBe('localized')
  })
})
