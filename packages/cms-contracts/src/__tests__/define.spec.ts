import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CmsRegistryDefinitionError, defineBlockType, defineCmsRegistry, defineContentType } from '../define'

const heading = defineContentType({
  type: 'heading',
  label: { vi: 'Tiêu đề', en: 'Heading' },
  schema: (t) => z.object({ text: t.text(200) }),
})

const section = defineBlockType({
  type: 'section',
  label: { vi: 'Khối', en: 'Section' },
  allowedContentTypes: ['heading'],
})

describe('defineCmsRegistry', () => {
  it('trả về registry hợp lệ', () => {
    const r = defineCmsRegistry({ contentTypes: [heading], blockTypes: [section] })
    expect(r.contentTypes.map((c) => c.type)).toEqual(['heading'])
    expect(r.blockTypes.map((b) => b.type)).toEqual(['section'])
  })

  it('CT-07: trùng content type → throw', () => {
    expect(() => defineCmsRegistry({ contentTypes: [heading, heading], blockTypes: [] })).toThrow(
      CmsRegistryDefinitionError,
    )
  })

  it('trùng block type → throw', () => {
    expect(() => defineCmsRegistry({ contentTypes: [heading], blockTypes: [section, section] })).toThrow(
      /section/,
    )
  })

  it('CT-08: block tham chiếu content type không tồn tại → throw', () => {
    const bad = defineBlockType({ ...section, type: 'bad', allowedContentTypes: ['missing'] })
    expect(() => defineCmsRegistry({ contentTypes: [heading], blockTypes: [bad] })).toThrow(/missing/)
  })

  it('type sai định dạng → throw', () => {
    expect(() =>
      defineCmsRegistry({ contentTypes: [{ ...heading, type: 'Bad-Type' }], blockTypes: [] }),
    ).toThrow(/Bad-Type/)
  })

  it('maxContents phải là số nguyên dương', () => {
    expect(() =>
      defineCmsRegistry({ contentTypes: [heading], blockTypes: [{ ...section, maxContents: 0 }] }),
    ).toThrow(/maxContents/)
  })

  it('block không có content type nào → throw', () => {
    expect(() =>
      defineCmsRegistry({ contentTypes: [heading], blockTypes: [{ ...section, allowedContentTypes: [] }] }),
    ).toThrow(/allowedContentTypes/)
  })
})
