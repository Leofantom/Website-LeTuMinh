import { defineBlockType, defineCmsRegistry, defineContentType, optionalSafeHref, safeHref, type LocaleHelpers } from '@mini-cms/contracts'
import { z } from 'zod'

const media = () => z.string().trim().min(1).max(512)
const optMedia = () => media().optional()
const focus = () => z.string().trim().regex(/^(\d{1,3}% \d{1,3}%)?$/, 'Nhập dạng "50% 40%" (ngang, dọc)').optional()
/** No max length on purpose: the admin shows a textarea, so editors control line breaks with Enter. */
const lines = (t: LocaleHelpers) => t.flexible()
const links = (t: LocaleHelpers) => z.array(z.object({ label: t.flexible(120), href: safeHref() })).max(12)

const LABELS: Record<string, string> = {
  title: 'Tiêu đề (Enter để xuống dòng)', description: 'Mô tả', imageKey: 'Ảnh', imageAlt: 'Mô tả ảnh (SEO)',
  imageFocus: 'Tâm ảnh: ngang % dọc %, ví dụ 50% 40%', label: 'Nhãn nhỏ phía trên', text: 'Nội dung', year: 'Năm',
  note: 'Ghi chú bên cạnh (khi không có ảnh)', linkLabel: 'Chữ trên liên kết', href: 'Đường dẫn (URL hoặc #mục)',
  links: 'Liên kết', 'links.*.label': 'Chữ hiển thị', 'links.*.href': 'Đường dẫn', name: 'Tên',
  role: 'Chức danh (dòng nhỏ phía trên tên)', quote: 'Câu trích (phần đầu)', highlight: 'Phần chữ vàng nhấn mạnh', caption: 'Chú thích dưới câu trích',
  buttonLabel: 'Chữ trên nút', buttonHref: 'Đường dẫn của nút', eyebrow: 'Tên mục', aside: 'Chữ nhỏ bên phải',
  kind: 'Thể loại', collectionLabel: 'Tên tuyển tập', countUnit: 'Đơn vị đếm', body: 'Nội dung', date: 'Thời gian',
  images: 'Ảnh', 'images.*.imageKey': 'Ảnh', 'images.*.imageAlt': 'Mô tả ảnh', footerText: 'Chữ ở chân thẻ', copyright: 'Bản quyền',
  backToTop: 'Chữ "về đầu trang"', items: 'Các mục', 'items.*': 'Mục',
}

const content = (
  type: string,
  label: string,
  schema: (t: LocaleHelpers) => z.ZodType,
  extra: { htmlFields?: string[]; mediaFields?: string[]; fieldLabels?: Record<string, string> } = {},
) =>
  defineContentType({
    type,
    label: { vi: label },
    schema,
    htmlFields: extra.htmlFields ?? [],
    mediaFields: extra.mediaFields ?? [],
    fieldLabels: Object.fromEntries(Object.entries({ ...LABELS, ...extra.fieldLabels }).map(([k, vi]) => [k, { vi }])),
  })

const IMAGE = { mediaFields: ['imageKey'] }

export const registry = defineCmsRegistry({
  contentTypes: [
    content('section_head', 'Tiêu đề mục', (t) =>
      z.object({ eyebrow: t.flexible(80), title: lines(t), description: t.optional(), linkLabel: t.optional(80), href: optionalSafeHref() })),
    content('button', 'Nút bấm', (t) => z.object({ buttonLabel: t.flexible(80), buttonHref: safeHref() })),
    content('nav_link', 'Mục menu', (t) => z.object({ label: t.flexible(60), href: safeHref() }), { fieldLabels: { label: 'Chữ hiển thị' } }),
    content('hero', 'Nội dung đầu trang', (t) =>
      z.object({
        role: t.optional(80), name: t.flexible(60), quote: t.flexible(120), highlight: t.optional(60), caption: t.optional(80), description: t.flexible(),
        buttonLabel: t.flexible(80), buttonHref: safeHref(), imageKey: media(), imageAlt: t.optional(160),
      }), IMAGE),
    content('portrait', 'Ảnh chân dung', (t) => z.object({ imageKey: media(), imageAlt: t.optional(160) }), IMAGE),
    content('paragraph', 'Đoạn văn', (t) => z.object({ body: t.html() }), { htmlFields: ['body'] }),
    content('tags', 'Dãy nhãn', (t) => z.object({ items: z.array(t.flexible(40)).min(1).max(8) })),
    content('milestone', 'Cột mốc', (t) =>
      z.object({ year: z.string().trim().min(1).max(12), title: lines(t), text: t.flexible(), imageKey: optMedia(), imageAlt: t.optional(160), note: t.optional() }), IMAGE),
    content('music_settings', 'Cài đặt mục âm nhạc', (t) =>
      z.object({ buttonLabel: t.flexible(80), buttonHref: safeHref(), collectionLabel: t.flexible(60), countUnit: t.flexible(40) })),
    content('track', 'Tác phẩm âm nhạc', (t) =>
      z.object({ title: t.flexible(120), kind: t.flexible(60), description: t.flexible(), imageKey: media(), imageFocus: focus() }),
      { ...IMAGE, fieldLabels: { title: 'Tên tác phẩm' } }),
    content('poem_settings', 'Cài đặt danh sách thơ', (t) => z.object({ label: t.flexible(60) }), { fieldLabels: { label: 'Tên danh sách' } }),
    content('poem', 'Bài thơ', (t) => z.object({ title: t.flexible(120), kind: t.optional(80), href: optionalSafeHref() }), { fieldLabels: { title: 'Tên bài thơ' } }),
    content('featured_poem', 'Bài thơ nổi bật', (t) =>
      z.object({ label: t.flexible(80), title: lines(t), text: t.flexible(), footerText: t.optional(80), buttonLabel: t.flexible(80), buttonHref: safeHref(), imageKey: media(), imageAlt: t.optional(160) }), IMAGE),
    content('highlight_card', 'Thẻ nổi bật', (t) => z.object({ label: t.flexible(80), title: lines(t), text: t.flexible() })),
    content('event_card', 'Sự kiện nổi bật', (t) => z.object({ label: t.flexible(120), title: lines(t), body: t.html(), links: links(t) }), { htmlFields: ['body'] }),
    content('activity_card', 'Thẻ hoạt động', (t) =>
      z.object({
        label: t.flexible(80), title: lines(t), text: t.flexible(), linkLabel: t.optional(80), href: optionalSafeHref(),
        images: z.array(z.object({ imageKey: media(), imageAlt: t.optional(160) })).max(6).optional(),
      }), { mediaFields: ['images.*.imageKey'] }),
    content('news_item', 'Bài tin', (t) =>
      z.object({ label: t.flexible(80), title: t.flexible(160), imageKey: media(), imageAlt: t.optional(160), text: t.flexible(), linkLabel: t.optional(80), href: optionalSafeHref() }), IMAGE),
    content('photo', 'Ảnh tư liệu', (t) => z.object({ title: lines(t), date: z.string().trim().max(40).optional(), imageKey: media(), imageAlt: t.optional(160) }), IMAGE),
    content('gallery_quote', 'Câu dẫn thư viện', (t) => z.object({ text: t.flexible() })),
    content('footer_about', 'Giới thiệu chân trang', (t) => z.object({ name: t.flexible(80), text: t.flexible() })),
    content('footer_column', 'Cột liên kết', (t) => z.object({ label: t.flexible(60), links: links(t) }), { fieldLabels: { label: 'Tên cột' } }),
    content('footer_bottom', 'Dòng cuối trang', (t) => z.object({ copyright: t.flexible(), backToTop: t.flexible(60) })),
  ],
  blockTypes: (
    [
      ['site_nav', 'Menu', ['nav_link']],
      ['home_hero', 'Đầu trang', ['hero']],
      ['about', 'Chân dung', ['section_head', 'portrait', 'paragraph', 'tags', 'button']],
      ['timeline', 'Cuộc đời & nghệ thuật', ['section_head', 'milestone']],
      ['music', 'Âm nhạc', ['section_head', 'music_settings', 'track', 'button']],
      ['poetry', 'Thơ ca & văn học', ['section_head', 'poem_settings', 'poem', 'featured_poem']],
      ['community', 'Trách nhiệm cộng đồng', ['section_head', 'highlight_card', 'event_card', 'activity_card']],
      ['news', 'Tin tức', ['section_head', 'news_item']],
      ['gallery', 'Thư viện khoảnh khắc', ['section_head', 'photo', 'gallery_quote']],
      ['site_footer', 'Chân trang', ['footer_about', 'footer_column', 'footer_bottom']],
    ] as const
  ).map(([type, vi, allowed]) => defineBlockType({ type, label: { vi }, allowedContentTypes: [...allowed] })),
})
