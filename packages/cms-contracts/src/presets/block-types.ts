import { defineBlockType, type BlockTypeDefinition } from '../define'

/** 6 core block types — ported from Musica (`block-type.registry.ts`) without Musica-specific types. */
export const coreBlockTypes: BlockTypeDefinition[] = [
  defineBlockType({
    type: 'hero_banner',
    label: { vi: 'Banner đầu trang', en: 'Hero banner' },
    allowedContentTypes: ['heading', 'rich_text', 'image', 'cta_button', 'stat', 'tag_list', 'hero_title'],
  }),
  defineBlockType({
    type: 'rich_text_section',
    label: { vi: 'Khối văn bản', en: 'Rich text section' },
    allowedContentTypes: ['heading', 'rich_text'],
  }),
  defineBlockType({
    type: 'card_list',
    label: { vi: 'Danh sách thẻ', en: 'Card list' },
    allowedContentTypes: ['heading', 'rich_text', 'step_card'],
  }),
  defineBlockType({
    type: 'faq_list',
    label: { vi: 'Câu hỏi thường gặp', en: 'FAQ list' },
    allowedContentTypes: ['section_intro', 'heading', 'rich_text', 'faq_item'],
  }),
  defineBlockType({
    type: 'cta_banner',
    label: { vi: 'Banner kêu gọi hành động', en: 'CTA banner' },
    allowedContentTypes: ['heading', 'rich_text', 'cta_button'],
  }),
  defineBlockType({
    type: 'article',
    label: { vi: 'Bài viết', en: 'Article' },
    allowedContentTypes: ['rich_text', 'heading', 'image'],
  }),
]
