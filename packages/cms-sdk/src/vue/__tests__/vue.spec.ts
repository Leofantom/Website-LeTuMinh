import type { PublicCmsBlock, PublicCmsPage } from '@mini-cms/contracts'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { CmsBlockRenderer, CmsRichText, useCmsPage } from '../index'
import type { CmsClient } from '../../client'

const block = (blockKey: string, blockType: string): PublicCmsBlock => ({
  blockKey,
  blockType,
  label: { vi: blockKey, en: blockKey },
  icon: null,
  groupKeys: [],
  isFeatured: false,
  contents: [{ contentType: 'heading', content: { text: { vi: 'Xin chào', en: 'Hello' } } }],
})

const Hero = defineComponent({
  props: { block: { type: Object, required: true }, locale: { type: String, required: true } },
  setup: (props) => () => h('section', { class: 'hero' }, `${(props.block as PublicCmsBlock).blockKey}:${props.locale}`),
})

afterEach(() => vi.restoreAllMocks())

describe('CmsBlockRenderer', () => {
  it('render theo map blockType → component, truyền block/locale/fallbackLocale', () => {
    const w = mount(CmsBlockRenderer, {
      props: { blocks: [block('a', 'hero_banner'), block('b', 'hero_banner')], components: { hero_banner: Hero }, locale: 'en' },
    })
    expect(w.findAll('section.hero').map((s) => s.text())).toEqual(['a:en', 'b:en'])
  })

  it('SD-03: block thiếu component → bỏ qua và warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const w = mount(CmsBlockRenderer, { props: { blocks: [block('x', 'unknown')], components: {}, locale: 'vi' } })
    expect(w.html()).not.toContain('section')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknown'))
  })

  it('block thiếu component → dùng fallback nếu có', () => {
    const Fallback = defineComponent({ props: { block: Object }, setup: (p) => () => h('div', { class: 'fb' }, (p.block as PublicCmsBlock).blockType) })
    const w = mount(CmsBlockRenderer, { props: { blocks: [block('x', 'unknown')], components: {}, locale: 'vi', fallback: Fallback } })
    expect(w.find('.fb').text()).toBe('unknown')
  })
})

describe('CmsRichText', () => {
  it('render HTML đã sanitize', () => {
    const w = mount(CmsRichText, { props: { html: '<p>A</p><script>x()</script>', tag: 'article' } })
    expect(w.element.outerHTML).toBe('<article><p>A</p></article>')
  })
})

describe('useCmsPage', () => {
  const page: PublicCmsPage = { slug: 'a', title: { vi: 'A' }, metaDescription: null, ogImageUrl: null, blocks: [] }

  it('loading → data; đổi slug thì tải lại; 404 → data null', async () => {
    const getPage = vi.fn(async (slug: string) => (slug === 'a' ? page : null))
    const client = { getPage, getPreview: vi.fn() } as unknown as CmsClient
    const slug = ref('a')
    let state!: ReturnType<typeof useCmsPage>
    mount(defineComponent({ setup: () => ((state = useCmsPage(client, slug)), () => h('div')) }))
    expect(state.loading.value).toBe(true)
    await flushPromises()
    expect(state.data.value).toEqual(page)
    expect(state.loading.value).toBe(false)
    slug.value = 'none'
    await nextTick()
    await flushPromises()
    expect(getPage).toHaveBeenLastCalledWith('none')
    expect(state.data.value).toBeNull()
  })

  it('lỗi → error được set, data null', async () => {
    const client = { getPage: vi.fn(async () => Promise.reject(new Error('down'))), getPreview: vi.fn() } as unknown as CmsClient
    let state!: ReturnType<typeof useCmsPage>
    mount(defineComponent({ setup: () => ((state = useCmsPage(client, 'a')), () => h('div')) }))
    await flushPromises()
    expect(state.error.value?.message).toBe('down')
    expect(state.data.value).toBeNull()
  })

  it('có previewToken → gọi getPreview', async () => {
    const getPreview = vi.fn(async () => page)
    const client = { getPage: vi.fn(), getPreview } as unknown as CmsClient
    mount(defineComponent({ setup: () => (useCmsPage(client, 'a', { previewToken: 'tok' }), () => h('div')) }))
    await flushPromises()
    expect(getPreview).toHaveBeenCalledWith('a', 'tok')
  })
})
