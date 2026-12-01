import { coreBlockTypes, coreContentTypes, defineBlockType, defineCmsRegistry, defineContentType } from '@mini-cms/contracts'
import { z } from 'zod'

/**
 * Registry extension example: a project adds its own content/block types WITHOUT touching core code.
 * Here: a "testimonials" block holding "testimonial" contents.
 */
export const testimonial = defineContentType({
  type: 'testimonial',
  label: { vi: 'Cảm nhận khách hàng', en: 'Testimonial' },
  schema: (t) =>
    z.object({
      quote: t.text(500),
      author: z.string().trim().min(1).max(100),
      rating: z.number().int().min(1).max(5),
      avatarKey: z.string().trim().min(1).max(512).optional(),
    }),
  mediaFields: ['avatarKey'],
  fieldLabels: {
    quote: { vi: 'Nội dung cảm nhận', en: 'Quote' },
    author: { vi: 'Tên khách hàng', en: 'Author' },
    rating: { vi: 'Số sao (1–5)', en: 'Rating (1–5)' },
    avatarKey: { vi: 'Ảnh đại diện', en: 'Avatar' },
  },
})

export const testimonials = defineBlockType({
  type: 'testimonials',
  label: { vi: 'Cảm nhận khách hàng', en: 'Testimonials' },
  allowedContentTypes: ['section_intro', 'testimonial'],
  maxContents: 12,
})

export const playgroundRegistry = defineCmsRegistry({
  contentTypes: [...coreContentTypes, testimonial],
  blockTypes: [...coreBlockTypes, testimonials],
})

export const ICON_KEYS = ['music', 'shield', 'star', 'heart', 'rocket', 'check', 'globe', 'mail']
