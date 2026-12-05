import type { CmsBlockDto, CmsPageDto } from '@mini-cms/contracts'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { CmsAdminApiError } from '../../api/cms-admin-api'
import { moveItem } from '../../composables/useReorder'
import CmsAuditLogPanel from '../CmsAuditLogPanel.vue'
import CmsBlockDialog from '../CmsBlockDialog.vue'
import CmsContentDialog from '../CmsContentDialog.vue'
import CmsPageEditor from '../CmsPageEditor.vue'
import CmsPageList from '../CmsPageList.vue'
import { fakeApi, pluginWith, registryFixture } from '../../__tests__/helpers'

const now = '2026-11-28T00:00:00.000Z'
const block = (id: string, extra: Partial<CmsBlockDto> = {}): CmsBlockDto => ({
  id,
  pageId: 'p1',
  blockKey: id,
  blockType: 'faq_list',
  label: { vi: `Khối ${id}`, en: `Block ${id}` },
  icon: null,
  groupKeys: [],
  displayOrder: 0,
  isVisible: true,
  isFeatured: false,
  createdAt: now,
  updatedAt: now,
  contents: [],
  ...extra,
})
const page = (extra: Partial<CmsPageDto> = {}): CmsPageDto => ({
  id: 'p1',
  slug: 'trang-chu',
  title: { vi: 'Trang chủ', en: 'Home' },
  metaDescription: null,
  ogImageKey: null,
  ogImagePreviewUrl: null,
  status: 'draft',
  createdAt: now,
  updatedAt: now,
  createdBy: 'u',
  updatedBy: 'u',
  blocks: [block('a'), block('b'), block('c')],
  ...extra,
})

describe('moveItem', () => {
  it('di chuyển phần tử, không đổi mảng gốc', () => {
    const src = ['a', 'b', 'c']
    expect(moveItem(src, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(src, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(src, 1, 1)).toEqual(src)
    expect(moveItem(src, 0, 9)).toEqual(src)
    expect(src).toEqual(['a', 'b', 'c'])
  })
})

describe('CmsPageList', () => {
  const summary = (slug: string) => ({ id: slug, slug, title: { vi: slug, en: slug }, status: 'draft' as const, updatedAt: now, updatedBy: 'u', blockCount: 2 })

  it('hiển thị danh sách, tìm kiếm & lọc gọi lại API, bấm mở trang emit open', async () => {
    const api = fakeApi({
      listPages: vi.fn(async () => ({ items: [summary('a'), summary('b')], pagination: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false } })),
    })
    const w = mount(CmsPageList, { global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(2)
    await w.find('input[type="search"]').setValue('abc')
    await w.find('form.cms-page-list__filters').trigger('submit')
    await w.find('select[name="status"]').setValue('published')
    await flushPromises()
    expect(api.listPages).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'abc', status: 'published', page: 1 }))
    await w.find('tbody tr [data-action="open"]').trigger('click')
    expect(w.emitted('open')?.[0]).toEqual(['a'])
  })

  it('AD-07: mode fixed → ẩn nút tạo và xoá', async () => {
    const api = fakeApi({
      registry: vi.fn(async () => registryFixture({ pageMode: 'fixed', fixedSlugs: ['a'] })),
      listPages: vi.fn(async () => ({ items: [summary('a')], pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false } })),
    })
    const w = mount(CmsPageList, { global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    expect(w.find('[data-action="create"]').exists()).toBe(false)
    expect(w.find('[data-action="delete"]').exists()).toBe(false)
  })

  it('mode dynamic → tạo trang gọi createPage rồi emit open', async () => {
    const api = fakeApi({ createPage: vi.fn(async () => page({ id: 'new' })) })
    const w = mount(CmsPageList, { global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    await w.find('[data-action="create"]').trigger('click')
    await w.find('form.cms-page-create input[name="title"]').setValue('Giới thiệu')
    await w.find('form.cms-page-create').trigger('submit')
    await flushPromises()
    expect(api.createPage).toHaveBeenCalledWith({ title: 'Giới thiệu' })
    expect(w.emitted('open')?.[0]).toEqual(['new'])
  })
})

describe('CmsPageEditor', () => {
  const mountEditor = (api = fakeApi({ getPage: vi.fn(async () => page()) }), confirm = vi.fn(() => true)) =>
    ({ api, confirm, w: mount(CmsPageEditor, { props: { pageId: 'p1' }, global: { plugins: [pluginWith(api, { confirm })], stubs: { teleport: true } } }) })
  const titles = (w: ReturnType<typeof mountEditor>['w']) => w.findAll('.cms-block-card__title').map((n) => n.text())

  it('đổi thứ tự bằng tay nắm: chỉ lưu khi bấm Lưu thứ tự, Huỷ thì trả lại', async () => {
    const { api, w } = mountEditor(fakeApi({ getPage: vi.fn(async () => page()), reorderBlocks: vi.fn(async () => ({ items: [] })) }))
    await flushPromises()
    expect(titles(w)).toEqual(['Khối a', 'Khối b', 'Khối c'])
    expect(w.find('[data-action="move-down"]').exists()).toBe(false)
    await w.findAll('[data-action="drag-block"]')[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(titles(w)).toEqual(['Khối b', 'Khối a', 'Khối c'])
    expect(api.reorderBlocks).not.toHaveBeenCalled()
    await w.find('[data-action="order-cancel"]').trigger('click')
    expect(titles(w)).toEqual(['Khối a', 'Khối b', 'Khối c'])
    expect(w.find('.cms-order-bar').exists()).toBe(false)

    await w.findAll('[data-action="drag-block"]')[2]!.trigger('keydown', { key: 'ArrowUp' })
    await w.find('[data-action="order-save"]').trigger('click')
    await flushPromises()
    expect(api.reorderBlocks).toHaveBeenCalledWith('p1', ['a', 'c', 'b'])
    expect(titles(w)).toEqual(['Khối a', 'Khối c', 'Khối b'])
    expect(w.find('.cms-order-bar').exists()).toBe(false)
  })

  it('kéo thả bằng tay nắm sắp xếp lại các dòng', async () => {
    const { w } = mountEditor()
    await flushPromises()
    const rows = () => w.findAll('tr.cms-block-card')
    await w.findAll('[data-action="drag-block"]')[0]!.trigger('mousedown')
    await rows()[0]!.trigger('dragstart', { dataTransfer: { setData: () => undefined } })
    await rows()[2]!.trigger('dragover')
    await rows()[2]!.trigger('dragend')
    expect(titles(w)).toEqual(['Khối b', 'Khối c', 'Khối a'])
    expect(w.find('.cms-order-bar').exists()).toBe(true)
  })

  it('không xuất bản khi người dùng huỷ hộp xác nhận', async () => {
    const api = fakeApi({ getPage: vi.fn(async () => page()), transitionPage: vi.fn(async () => page({ status: 'published' })) })
    const { w, confirm } = mountEditor(api, vi.fn(() => false))
    await flushPromises()
    await w.find('[data-action="publish"]').trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalled()
    expect(api.transitionPage).not.toHaveBeenCalled()
  })

  it('ẩn tab SEO khi tắt tính năng', async () => {
    const api = fakeApi({ getPage: vi.fn(async () => page()) })
    const w = mount(CmsPageEditor, { props: { pageId: 'p1' }, global: { plugins: [pluginWith(api, { seo: false })] } })
    await flushPromises()
    expect(w.find('[data-action="tab-seo"]').exists()).toBe(false)
  })

  it('publish gọi transitionPage và cập nhật trạng thái', async () => {
    const api = fakeApi({ getPage: vi.fn(async () => page()), transitionPage: vi.fn(async () => page({ status: 'published' })) })
    const { w } = mountEditor(api)
    await flushPromises()
    await w.find('[data-action="publish"]').trigger('click')
    await flushPromises()
    expect(api.transitionPage).toHaveBeenCalledWith('p1', 'publish')
    expect(w.find('.cms-status').text()).toBe('Đã xuất bản')
    expect(w.find('[data-action="unpublish"]').exists()).toBe(true)
  })

  it('bật/tắt hiển thị block gọi updateBlock', async () => {
    const api = fakeApi({ getPage: vi.fn(async () => page()), updateBlock: vi.fn(async () => block('a', { isVisible: false })) })
    const { w } = mountEditor(api)
    await flushPromises()
    await w.findAll('[data-action="toggle-visible"]')[0]!.trigger('click')
    await flushPromises()
    expect(api.updateBlock).toHaveBeenCalledWith('a', { isVisible: false })
  })

  it('preview: lấy token rồi emit preview kèm previewPath', async () => {
    const api = fakeApi({ getPage: vi.fn(async () => page()), previewToken: vi.fn(async () => ({ token: 't', expiresIn: 3600, previewPath: '/cms/pages/trang-chu/preview?token=t' })) })
    const { w } = mountEditor(api)
    await flushPromises()
    await w.find('[data-action="preview"]').trigger('click')
    await flushPromises()
    expect(w.emitted('preview')?.[0]).toEqual([{ slug: 'trang-chu', token: 't', previewPath: '/cms/pages/trang-chu/preview?token=t' }])
  })

  it('UI-04: bảng khối có thể mở rộng/thu gọn dòng để xem danh sách content bên trong', async () => {
    const p = page({
      blocks: [
        block('a', {
          contents: [{ id: 'c1', blockId: 'a', contentType: 'heading', content: { text: { vi: 'Tiêu đề khối A', en: 'Title A' } }, displayOrder: 0, createdAt: now, updatedAt: now }],
        }),
      ],
    })
    const { w } = mountEditor(fakeApi({ getPage: vi.fn(async () => p) }))
    await flushPromises()
    expect(w.find('table.cms-table').exists()).toBe(true)
    expect(w.find('.cms-subtable').exists()).toBe(false)
    await w.find('[data-action="toggle-expand"]').trigger('click')
    expect(w.find('.cms-subtable').exists()).toBe(true)
    expect(w.find('.cms-subtable').text()).toContain('Tiêu đề khối A')
    await w.find('[data-action="toggle-expand"]').trigger('click')
    expect(w.find('.cms-subtable').exists()).toBe(false)
  })

  it('UI-03: tab Kiểm tra SEO tự gom nội dung các khối đang hiện của trang để chấm điểm', async () => {
    const p = page({
      title: { vi: 'Hợp đồng điện tử cho doanh nghiệp mới nhất', en: 'E-contract' },
      blocks: [
        block('a', {
          isVisible: true,
          contents: [
            { id: 'c1', blockId: 'a', contentType: 'rich_text', content: { html: { vi: '<p>Hợp đồng điện tử giúp ký kết nhanh.</p>', en: '<p>E-contract.</p>' } }, displayOrder: 0, createdAt: now, updatedAt: now },
          ],
        }),
      ],
    })
    const { w } = mountEditor(fakeApi({ getPage: vi.fn(async () => p) }))
    await flushPromises()
    await w.find('[data-action="tab-seo"]').trigger('click')
    await w.find('[data-test="page-seo-main-keyword"]').setValue('hợp đồng điện tử')
    expect(Number(w.find('.cms-seo-score-value').text())).toBeGreaterThan(0)
  })
})

describe('CmsBlockDialog', () => {
  it('tạo block: chọn loại từ registry, gửi createBlock', async () => {
    const api = fakeApi({ createBlock: vi.fn(async () => block('new')) })
    const w = mount(CmsBlockDialog, { props: { pageId: 'p1' }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    expect(w.findAll('select[name="blockType"] option').length).toBe(6)
    await w.find('select[name="blockType"]').setValue('cta_banner')
    await w.find('input[name="blockKey"]').setValue('cta')
    await w.findAll('.cms-localized-input input')[0]!.setValue('Kêu gọi')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(api.createBlock).toHaveBeenCalledWith('p1', expect.objectContaining({ blockKey: 'cta', blockType: 'cta_banner', label: { vi: 'Kêu gọi', en: '' } }))
    expect(w.emitted('saved')).toBeTruthy()
  })
})

describe('CmsContentDialog', () => {
  it('AD-03: dùng editor tuỳ biến nếu đã đăng ký, không thì CmsSchemaForm', async () => {
    const Custom = defineComponent({ props: { modelValue: Object }, setup: () => () => h('div', { class: 'custom-editor' }) })
    const api = fakeApi()
    const w = mount(CmsContentDialog, {
      props: { block: block('a'), contentType: 'faq_item' },
      global: { plugins: [pluginWith(api, { editors: { faq_item: Custom } })] },
    })
    await flushPromises()
    expect(w.find('.custom-editor').exists()).toBe(true)
    const w2 = mount(CmsContentDialog, { props: { block: block('a'), contentType: 'heading' }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    expect(w2.find('.cms-schema-form').exists()).toBe(true)
  })

  it('AD-08: lỗi CMS_CONTENT_SCHEMA_INVALID → hiển thị details', async () => {
    const api = fakeApi({
      createContent: vi.fn(async () => Promise.reject(new CmsAdminApiError(400, 'CMS_CONTENT_SCHEMA_INVALID', 'Nội dung không đúng định dạng', ['text.en: Too small']))),
    })
    const w = mount(CmsContentDialog, { props: { block: block('a'), contentType: 'heading' }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.cms-error').text()).toContain('text.en: Too small')
    expect(w.emitted('saved')).toBeUndefined()
  })

  it('sửa content có sẵn gọi updateContent với payload mới', async () => {
    const existing = { id: 'c1', blockId: 'a', contentType: 'heading', content: { text: { vi: 'A', en: 'A' } }, displayOrder: 0, createdAt: now, updatedAt: now }
    const api = fakeApi({ updateContent: vi.fn(async () => existing) })
    const w = mount(CmsContentDialog, { props: { block: block('a'), content: existing }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    await w.find('[data-field="text"] input').setValue('Mới')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(api.updateContent).toHaveBeenCalledWith('c1', { text: { vi: 'Mới', en: 'A' } })
  })

  it('BUG-01: mở sửa content đang là reactive proxy (như từ danh sách) không lỗi DataCloneError, không sửa vào bản gốc', async () => {
    const existing = reactive({ id: 'c1', blockId: 'a', contentType: 'heading', content: { text: { vi: 'A', en: 'A' } }, displayOrder: 0, createdAt: now, updatedAt: now })
    const api = fakeApi({ updateContent: vi.fn(async () => existing) })
    const w = mount(CmsContentDialog, { props: { block: block('a'), content: existing }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    await w.find('[data-field="text"] input').setValue('Mới')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(api.updateContent).toHaveBeenCalledWith('c1', { text: { vi: 'Mới', en: 'A' } })
    expect(existing.content.text.vi).toBe('A')
  })
})

describe('CmsAuditLogPanel', () => {
  it('hiển thị log có tên người sửa và action', async () => {
    const api = fakeApi({
      auditLogs: vi.fn(async () => ({
        items: [{ id: 'l1', actorId: 'u', actorName: 'Lan', entityType: 'page' as const, entityId: 'p1', action: 'publish' as const, diff: null, createdAt: now }],
        pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      })),
    })
    const w = mount(CmsAuditLogPanel, { props: { pageId: 'p1' }, global: { plugins: [pluginWith(api)] } })
    await flushPromises()
    expect(w.text()).toContain('Lan')
    expect(w.text()).toContain('publish')
  })
})

describe('CmsPageEditor: xoá nội dung cuối cùng của khối', () => {
  it('danh sách trống ngay sau khi xoá', async () => {
    const content = { id: 'c1', blockId: 'a', contentType: 'heading', content: { text: { vi: 'X', en: 'X' } }, displayOrder: 0, createdAt: now, updatedAt: now }
    const api = fakeApi({ getPage: vi.fn(async () => page({ blocks: [block('a', { contents: [content] })] })), deleteContent: vi.fn(async () => ({ id: 'c1' })) })
    const wrapper = mount(CmsPageEditor, { props: { pageId: 'p1' }, global: { plugins: [pluginWith(api, { confirm: () => true })] } })
    await flushPromises()
    await wrapper.find('[data-action="toggle-expand"]').trigger('click')
    await wrapper.find('[data-action="delete-content"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.cms-content-item-row')).toHaveLength(0)
  })
})
