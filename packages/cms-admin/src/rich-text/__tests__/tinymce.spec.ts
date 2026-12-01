import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { loadTinymce, resetTinymceLoaderForTesting } from '../tinymce-loader'
import { tinymceAdapter } from '../tinymce-adapter'

type Win = Window & { tinymce?: unknown }

beforeEach(() => {
  resetTinymceLoaderForTesting()
  delete (window as Win).tinymce
  document.head.innerHTML = ''
})
afterEach(() => vi.restoreAllMocks())

describe('loadTinymce', () => {
  it('AD-06: gọi song song chỉ chèn 1 <script>, src từ baseUrl self-host', async () => {
    const p1 = loadTinymce('/tinymce')
    const p2 = loadTinymce('/tinymce/')
    const scripts = document.head.querySelectorAll('script')
    expect(scripts).toHaveLength(1)
    expect(scripts[0]!.getAttribute('src')).toBe('/tinymce/tinymce.min.js')
    ;(window as Win).tinymce = {}
    scripts[0]!.dispatchEvent(new Event('load'))
    await expect(Promise.all([p1, p2])).resolves.toBeDefined()
  })

  it('đã có window.tinymce → resolve ngay, không chèn script', async () => {
    ;(window as Win).tinymce = {}
    await loadTinymce('/tinymce')
    expect(document.head.querySelectorAll('script')).toHaveLength(0)
  })

  it('lỗi tải → reject và cho phép thử lại', async () => {
    const p = loadTinymce('/tinymce')
    document.head.querySelector('script')!.dispatchEvent(new Event('error'))
    await expect(p).rejects.toThrow(/TinyMCE/)
    document.head.innerHTML = ''
    void loadTinymce('/tinymce').catch(() => undefined)
    expect(document.head.querySelectorAll('script')).toHaveLength(1)
  })
})

describe('tinymceAdapter', () => {
  it('AD-05: thiếu baseUrl → throw (không lén dùng CDN)', () => {
    expect(() => tinymceAdapter({ baseUrl: '' })).toThrow(/baseUrl/)
  })

  it('khởi tạo editor với license_key, base_url; đồng bộ nội dung 2 chiều; upload ảnh qua callback', async () => {
    let config: Record<string, unknown> = {}
    const handlers: Record<string, () => void> = {}
    let content = ''
    const editor = {
      on: (events: string, fn: () => void) => events.split(' ').forEach((e) => (handlers[e] = fn)),
      getContent: () => content,
      setContent: vi.fn((html: string) => (content = html)),
      remove: vi.fn(),
      mode: { set: vi.fn() },
    }
    ;(window as Win).tinymce = {
      init: vi.fn(async (c: Record<string, unknown>) => {
        config = c
        ;(c.setup as (e: typeof editor) => void)(editor)
        ;(c.init_instance_callback as ((e: typeof editor) => void) | undefined)?.(editor)
        return [editor]
      }),
    }
    const uploadImage = vi.fn(async () => 'https://cdn.test/cms/content/x.webp')
    const adapter = tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl' })
    const w = mount(adapter.component, { props: { modelValue: '<p>A</p>', uploadImage } })
    await vi.waitFor(() => expect(editor.setContent).toHaveBeenCalledWith('<p>A</p>'))
    expect(config).toMatchObject({ license_key: 'gpl', base_url: '/tinymce', suffix: '.min', promotion: false })

    content = '<p>B</p>'
    handlers.input!()
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['<p>B</p>'])

    await w.setProps({ modelValue: '<p>C</p>' })
    await nextTick()
    expect(editor.setContent).toHaveBeenLastCalledWith('<p>C</p>')

    const blob = new Blob(['x'], { type: 'image/png' })
    const url = await (config.images_upload_handler as (b: { blob: () => Blob; filename: () => string }) => Promise<string>)({
      blob: () => blob,
      filename: () => 'a.png',
    })
    expect(url).toBe('https://cdn.test/cms/content/x.webp')

    w.unmount()
    expect(editor.remove).toHaveBeenCalled()
  })

  it('SetContent phát trong lúc khởi tạo không làm trống nội dung', async () => {
    const editor = {
      handler: () => {},
      on(_: string, fn: () => void) {
        this.handler = fn
      },
      getContent: () => '<p>A</p>',
      setContent: vi.fn(),
      remove: vi.fn(),
    }
    ;(window as Win).tinymce = {
      init: async (c: Record<string, unknown>) => {
        ;(c.setup as (e: typeof editor) => void)(editor)
        editor.handler()
        return [editor]
      },
    }
    const w = mount(tinymceAdapter({ baseUrl: '/tinymce' }).component, { props: { modelValue: '<p>A</p>' } })
    await vi.waitFor(() => expect(editor.setContent).toHaveBeenCalledWith('<p>A</p>'))
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })
})
