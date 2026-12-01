import { describe, expect, it } from 'vitest'
import { defineCmsRegistry } from '../../define'
import { createLocaleHelpers } from '../../locale'
import { coreBlockTypes } from '../block-types'
import { coreContentTypes } from '../content-types'

const t = createLocaleHelpers({ locales: ['vi', 'en'], defaultLocale: 'vi' })
const schemaOf = (type: string) => {
  const def = coreContentTypes.find((c) => c.type === type)
  if (!def) throw new Error(`missing ${type}`)
  return def.schema(t)
}
const vi = (s: string) => ({ vi: s, en: s })

describe('coreContentTypes', () => {
  it('có đủ 10 content type lõi', () => {
    expect(coreContentTypes.map((c) => c.type).sort()).toEqual(
      [
        'cta_button',
        'faq_item',
        'heading',
        'hero_title',
        'image',
        'rich_text',
        'section_intro',
        'stat',
        'step_card',
        'tag_list',
      ].sort(),
    )
  })

  it.each([
    ['heading', { text: vi('Tiêu đề') }],
    ['rich_text', { html: vi('<p>a</p>') }],
    ['image', { key: 'cms/banner/abc.webp', alt: vi('ảnh') }],
    ['image', { key: 'cms/banner/abc.webp' }],
    ['cta_button', { label: vi('Bắt đầu'), href: '/register' }],
    ['faq_item', { question: vi('Hỏi?'), answer: vi('<p>Đáp</p>') }],
    ['step_card', { title: vi('Bước 1'), description: vi('Mô tả'), icon: 'music' }],
    ['stat', { value: '10K+', label: vi('Bài hát') }],
    ['tag_list', { items: [vi('Pop'), vi('Rock')] }],
    ['hero_title', { line1: vi('Âm nhạc'), highlight: vi('bản quyền'), line2: vi('cho bạn') }],
    ['section_intro', { title: vi('Giới thiệu'), description: vi('Mô tả') }],
  ])('payload mẫu (dạng dữ liệu Musica) %s hợp lệ', (type, payload) => {
    expect(schemaOf(type).safeParse(payload).success).toBe(true)
  })

  it('CT-09: cta_button.href javascript: bị chặn (sửa lỗ hổng Musica)', () => {
    expect(schemaOf('cta_button').safeParse({ label: vi('x'), href: 'javascript:alert(1)' }).success).toBe(false)
  })

  it('tag_list tối đa 8 phần tử, tối thiểu 1', () => {
    expect(schemaOf('tag_list').safeParse({ items: [] }).success).toBe(false)
    expect(schemaOf('tag_list').safeParse({ items: Array.from({ length: 9 }, () => vi('a')) }).success).toBe(false)
  })

  it('section_intro điền fallback locale cho title', () => {
    expect(schemaOf('section_intro').parse({ title: { vi: 'A' }, description: { en: 'B' } })).toEqual({
      title: { vi: 'A', en: 'A' },
      description: { vi: 'B', en: 'B' },
    })
  })

  it('khai báo htmlFields / mediaFields đúng', () => {
    const byType = Object.fromEntries(coreContentTypes.map((c) => [c.type, c]))
    expect(byType.rich_text?.htmlFields).toEqual(['html'])
    expect(byType.faq_item?.htmlFields).toEqual(['answer'])
    expect(byType.image?.mediaFields).toEqual(['key'])
  })
})

describe('coreBlockTypes', () => {
  it('có đủ 6 block lõi và tạo registry hợp lệ cùng coreContentTypes', () => {
    expect(coreBlockTypes.map((b) => b.type).sort()).toEqual(
      ['article', 'card_list', 'cta_banner', 'faq_list', 'hero_banner', 'rich_text_section'].sort(),
    )
    expect(() => defineCmsRegistry({ contentTypes: coreContentTypes, blockTypes: coreBlockTypes })).not.toThrow()
  })
})
