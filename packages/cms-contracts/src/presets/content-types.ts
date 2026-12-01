import { z } from 'zod'
import { defineContentType, type ContentTypeDefinition } from '../define'
import { safeHref } from '../safe-href'

const MEDIA_KEY_MAX = 512
const mediaKey = () => z.string().trim().min(1).max(MEDIA_KEY_MAX)

/** 10 core content types — ported from Musica (`content-type.schema.ts`) with the same JSON shape. */
export const coreContentTypes: ContentTypeDefinition[] = [
  defineContentType({
    type: 'heading',
    label: { vi: 'Tiêu đề', en: 'Heading' },
    schema: (t) => z.object({ text: t.text(200) }),
    fieldLabels: { text: { vi: 'Nội dung tiêu đề', en: 'Heading text' } },
  }),
  defineContentType({
    type: 'rich_text',
    label: { vi: 'Văn bản định dạng', en: 'Rich text' },
    schema: (t) => z.object({ html: t.html() }),
    htmlFields: ['html'],
    fieldLabels: { html: { vi: 'Nội dung', en: 'Content' } },
  }),
  defineContentType({
    type: 'image',
    label: { vi: 'Hình ảnh', en: 'Image' },
    schema: (t) => z.object({ key: mediaKey(), alt: t.optional(200) }),
    mediaFields: ['key'],
    fieldLabels: { key: { vi: 'Ảnh', en: 'Image' }, alt: { vi: 'Mô tả ảnh (alt)', en: 'Alt text' } },
  }),
  defineContentType({
    type: 'cta_button',
    label: { vi: 'Nút kêu gọi hành động', en: 'CTA button' },
    schema: (t) => z.object({ label: t.text(60), href: safeHref() }),
    fieldLabels: { label: { vi: 'Nhãn nút', en: 'Label' }, href: { vi: 'Đường dẫn', en: 'Link' } },
  }),
  defineContentType({
    type: 'faq_item',
    label: { vi: 'Câu hỏi thường gặp', en: 'FAQ item' },
    schema: (t) => z.object({ question: t.text(300), answer: t.html() }),
    htmlFields: ['answer'],
    fieldLabels: { question: { vi: 'Câu hỏi', en: 'Question' }, answer: { vi: 'Câu trả lời', en: 'Answer' } },
  }),
  defineContentType({
    type: 'step_card',
    label: { vi: 'Thẻ bước', en: 'Step card' },
    schema: (t) => z.object({ title: t.text(120), description: t.text(), icon: t.icon().optional() }),
    fieldLabels: {
      title: { vi: 'Tiêu đề bước', en: 'Title' },
      description: { vi: 'Mô tả', en: 'Description' },
      icon: { vi: 'Biểu tượng', en: 'Icon' },
    },
  }),
  defineContentType({
    type: 'stat',
    label: { vi: 'Chỉ số', en: 'Stat' },
    schema: (t) => z.object({ value: z.string().trim().min(1).max(20), label: t.text(60) }),
    fieldLabels: { value: { vi: 'Giá trị', en: 'Value' }, label: { vi: 'Nhãn', en: 'Label' } },
  }),
  defineContentType({
    type: 'tag_list',
    label: { vi: 'Danh sách thẻ', en: 'Tag list' },
    schema: (t) => z.object({ items: z.array(t.text(30)).min(1).max(8) }),
    fieldLabels: { items: { vi: 'Các thẻ', en: 'Tags' } },
  }),
  defineContentType({
    type: 'hero_title',
    label: { vi: 'Tiêu đề hero', en: 'Hero title' },
    schema: (t) => z.object({ line1: t.text(60), highlight: t.text(80), line2: t.text(60) }),
    fieldLabels: {
      line1: { vi: 'Dòng 1', en: 'Line 1' },
      highlight: { vi: 'Phần nhấn mạnh', en: 'Highlight' },
      line2: { vi: 'Dòng 2', en: 'Line 2' },
    },
  }),
  defineContentType({
    type: 'section_intro',
    label: { vi: 'Giới thiệu khu vực', en: 'Section intro' },
    schema: (t) =>
      z.object({
        eyebrow: t.optional(60),
        title: t.flexible(160),
        titleEmphasis: t.optional(80),
        description: t.flexible(),
      }),
    fieldLabels: {
      eyebrow: { vi: 'Dòng nhỏ phía trên', en: 'Eyebrow' },
      title: { vi: 'Tiêu đề', en: 'Title' },
      titleEmphasis: { vi: 'Phần nhấn mạnh', en: 'Emphasis' },
      description: { vi: 'Mô tả', en: 'Description' },
    },
  }),
]
