import { loadTinymce, tinymceAdapter } from '@mini-cms/admin'
import { TINYMCE_VI } from './tinymce-vi'

export const TINYMCE_BASE = '/tinymce'

let ready: Promise<void> | null = null
/** Loads TinyMCE once and registers the Vietnamese labels before any editor starts. */
export const prepareTinymce = () =>
  (ready ??= loadTinymce(TINYMCE_BASE).then(() => {
    ;(window as unknown as { tinymce: { addI18n(code: string, items: Record<string, string>): void } }).tinymce.addI18n('vi', TINYMCE_VI)
  }))

const common = {
  language: 'vi',
  content_css: '/assets/editor.css',
  paste_data_images: true,
  image_caption: true,
  image_title: false,
  image_advtab: false,
  image_dimensions: false,
  file_picker_types: 'image',
  link_default_target: '_blank',
  link_assume_external_targets: 'https',
  link_title: false,
  link_target_list: [
    { title: 'Tab mới', value: '_blank' },
    { title: 'Cùng tab', value: '' },
  ],
  media_alt_source: false,
  media_poster: false,
  media_dimensions: false,
  table_default_attributes: {},
  table_default_styles: {},
  table_sizing_mode: 'responsive',
  table_appearance_options: false,
  table_advtab: false,
  table_cell_advtab: false,
  table_row_advtab: false,
  invalid_styles: { table: 'width height', td: 'width height', th: 'width height' },
  autoresize_bottom_margin: 40,
  min_height: 420,
  browser_spellcheck: true,
  contextmenu: 'link image table',
  statusbar: true,
  elementpath: false,
  resize: false,
}

/** Articles: the same blocks the site styles (.prose). */
export const articleEditor = tinymceAdapter({
  baseUrl: TINYMCE_BASE,
  licenseKey: 'gpl',
  plugins: 'lists link image table code autoresize media autolink fullscreen searchreplace wordcount',
  toolbar:
    'undo redo | blocks | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | blockquote hr | link image media table | searchreplace removeformat | code fullscreen',
  extraConfig: {
    ...common,
    block_formats: 'Đoạn văn=p; Tiêu đề mục=h2; Tiêu đề nhỏ=h3; Tiêu đề phụ=h4',
    body_class: 'prose',
    toolbar_mode: 'wrap',
  },
})

/** Poems: Enter starts a new line, an empty line starts a new stanza (see normalizePoemHtml on the server). */
export const poemEditor = tinymceAdapter({
  baseUrl: TINYMCE_BASE,
  licenseKey: 'gpl',
  plugins: 'autoresize code fullscreen searchreplace wordcount',
  toolbar: 'undo redo | bold italic underline | alignleft aligncenter alignright | searchreplace removeformat | code fullscreen',
  extraConfig: {
    ...common,
    newline_behavior: 'linebreak',
    body_class: 'verse',
    min_height: 360,
    toolbar_mode: 'wrap',
  },
})
