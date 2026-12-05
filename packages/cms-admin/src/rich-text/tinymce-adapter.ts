import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from 'vue'
import { loadTinymce } from './tinymce-loader'
import type { RichTextEditorAdapter } from './types'

export interface TinymceAdapterOptions {
  /** URL of the self-hosted TinyMCE folder, e.g. `/tinymce` (copied from node_modules/tinymce). Required. */
  baseUrl: string
  /**
   * TinyMCE ≥ 7 is licensed GPLv2+. `'gpl'` is only appropriate for GPL-compliant projects;
   * closed-source products need a commercial Tiny license. Default: 'gpl'.
   */
  licenseKey?: string
  plugins?: string
  toolbar?: string
  height?: number
  contentStyle?: string
  /** Extra TinyMCE config (overrides defaults). */
  extraConfig?: Record<string, unknown>
}

interface TinyEditor {
  on(events: string, handler: () => void): void
  getContent(): string
  setContent(html: string): void
  remove(): void
  mode?: { set(mode: 'design' | 'readonly'): void }
}

interface BlobInfo {
  blob(): Blob
  filename(): string
}

// Toolbar kept as in Musica (RichTextEditor.vue), minus plugins that require cloud services.
const DEFAULT_PLUGINS = 'lists link image table code autoresize media'
const DEFAULT_TOOLBAR =
  'undo redo | blocks | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image media table | code | removeformat'

export const tinymceAdapter = (options: TinymceAdapterOptions): RichTextEditorAdapter => {
  if (!options.baseUrl) {
    throw new Error('tinymceAdapter: baseUrl là bắt buộc (TinyMCE phải self-host, không dùng CDN)')
  }
  const baseUrl = options.baseUrl.replace(/\/+$/, '')

  const component = defineComponent({
    name: 'CmsTinymceEditor',
    props: {
      modelValue: { type: String, default: '' },
      disabled: { type: Boolean, default: false },
      placeholder: { type: String, default: '' },
      uploadImage: { type: Function as PropType<(file: File) => Promise<string>>, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      const target = ref<HTMLTextAreaElement | null>(null)
      const editor = shallowRef<TinyEditor | null>(null)
      const failed = ref<string | null>(null)
      let lastEmitted = props.modelValue
      let destroyed = false
      let loading = false

      const emitContent = () => {
        // TinyMCE fires SetContent while initializing; emitting then would wipe the stored content.
        if (!editor.value || loading) return
        const html = editor.value.getContent()
        if (html === lastEmitted) return
        lastEmitted = html
        emit('update:modelValue', html)
      }

      onMounted(async () => {
        try {
          await loadTinymce(baseUrl)
        } catch (error) {
          failed.value = (error as Error).message
          return
        }
        if (destroyed || !target.value) return
        const tinymce = (window as unknown as { tinymce: { init(c: Record<string, unknown>): Promise<TinyEditor[]> } }).tinymce
        const [instance] = await tinymce.init({
          target: target.value,
          base_url: baseUrl,
          suffix: '.min',
          license_key: options.licenseKey ?? 'gpl',
          promotion: false,
          branding: false,
          menubar: false,
          height: options.height ?? 360,
          plugins: options.plugins ?? DEFAULT_PLUGINS,
          toolbar: options.toolbar ?? DEFAULT_TOOLBAR,
          placeholder: props.placeholder,
          relative_urls: false,
          remove_script_host: false,
          convert_urls: false,
          entity_encoding: 'raw',
          paste_data_images: false,
          automatic_uploads: true,
          ...(options.contentStyle ? { content_style: options.contentStyle } : {}),
          images_upload_handler: async (blobInfo: BlobInfo) => {
            if (!props.uploadImage) throw new Error('Chưa cấu hình upload ảnh')
            const blob = blobInfo.blob()
            return props.uploadImage(new File([blob], blobInfo.filename(), { type: blob.type }))
          },
          setup: (ed: TinyEditor) => {
            ed.on('change input undo redo keyup SetContent', emitContent)
          },
          ...options.extraConfig,
        })
        if (destroyed) {
          instance?.remove()
          return
        }
        editor.value = instance ?? null
        if (editor.value) {
          // Loading the stored HTML is not an edit: TinyMCE's normalized copy must not mark the form as changed.
          loading = true
          editor.value.setContent(props.modelValue)
          loading = false
          lastEmitted = editor.value.getContent()
        }
        if (props.disabled) editor.value?.mode?.set('readonly')
      })

      watch(
        () => props.modelValue,
        (value) => {
          // Our own emits come back here a tick later, after more typing: re-setting them would
          // overwrite the newest keystrokes and move the caret to the start. Only external changes are applied.
          if (!editor.value || value === lastEmitted || value === editor.value.getContent()) return
          loading = true
          editor.value.setContent(value)
          loading = false
          lastEmitted = editor.value.getContent()
        },
      )
      watch(
        () => props.disabled,
        (disabled) => editor.value?.mode?.set(disabled ? 'readonly' : 'design'),
      )

      onBeforeUnmount(() => {
        destroyed = true
        editor.value?.remove()
        editor.value = null
      })

      return () =>
        h('div', { class: 'cms-tinymce' }, [
          failed.value ? h('p', { class: 'cms-error' }, failed.value) : null,
          h('textarea', { ref: target, value: props.modelValue, class: 'cms-input', rows: 8 }),
        ])
    },
  })

  return { name: 'tinymce', component }
}
