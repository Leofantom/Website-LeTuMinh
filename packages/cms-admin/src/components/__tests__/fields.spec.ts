import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { CMS_ACTIVE_LOCALE_KEY } from '../../locale-context'
import CmsIconPicker from '../CmsIconPicker.vue'
import CmsImageField from '../CmsImageField.vue'
import CmsLocalizedInput from '../CmsLocalizedInput.vue'
import CmsLocalizedRichText from '../CmsLocalizedRichText.vue'
import CmsSchemaForm from '../CmsSchemaForm.vue'
import { fakeApi, pluginWith, registryFixture } from '../../__tests__/helpers'

describe('CmsLocalizedInput', () => {
  it('AD-01: 3 locale → 3 tab; nhập ở tab đang chọn emit đúng object', async () => {
    const w = mount(CmsLocalizedInput, { props: { modelValue: { vi: 'A', en: 'B', ja: '' }, locales: ['vi', 'en', 'ja'] } })
    const tabs = w.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['VI', 'EN', 'JA'])
    await tabs[2]!.trigger('click')
    await w.find('input').setValue('C')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([{ vi: 'A', en: 'B', ja: 'C' }])
  })

  it('đánh dấu tab còn trống khi required, hiển thị bộ đếm ký tự khi có maxLength', () => {
    const w = mount(CmsLocalizedInput, { props: { modelValue: { vi: 'A', en: '' }, locales: ['vi', 'en'], required: true, maxLength: 10 } })
    expect(w.findAll('[role="tab"]')[1]!.classes()).toContain('cms-tab--missing')
    expect(w.text()).toContain('1/10')
  })
})

describe('CmsIconPicker', () => {
  it('có iconKeys → select; chọn emit key', async () => {
    const w = mount(CmsIconPicker, { props: { modelValue: undefined, iconKeys: ['music', 'star'] } })
    await w.find('select').setValue('star')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['star'])
  })

  it('không có iconKeys → input text', () => {
    expect(mount(CmsIconPicker, { props: { modelValue: 'x', iconKeys: null } }).find('input').exists()).toBe(true)
  })
})

describe('CmsImageField', () => {
  it('AD-04: chọn file → uploadImage(preset) → emit key, hiển thị preview', async () => {
    const api = fakeApi()
    const w = mount(CmsImageField, { props: { modelValue: undefined, preset: 'banner' }, global: { plugins: [pluginWith(api)] } })
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const input = w.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')
    await flushPromises()
    expect(api.uploadImage).toHaveBeenCalledWith(file, 'banner')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['cms/content/new.webp'])
    await w.setProps({ modelValue: 'cms/content/new.webp' })
    await flushPromises()
    expect(w.find('img').attributes('src')).toBe('https://cdn.test/cms/content/new.webp')
  })

  it('upload lỗi → hiển thị thông báo, không emit', async () => {
    const api = fakeApi({ uploadImage: vi.fn(async () => Promise.reject(Object.assign(new Error('Quá lớn'), { code: 'CMS_MEDIA_TOO_LARGE' }))) })
    const w = mount(CmsImageField, { props: { modelValue: undefined, preset: 'banner' }, global: { plugins: [pluginWith(api)] } })
    const input = w.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'a.png', { type: 'image/png' })] })
    await input.trigger('change')
    await flushPromises()
    expect(w.text()).toContain('Quá lớn')
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })
})

describe('CmsSchemaForm', () => {
  const registry = registryFixture()
  const ct = (type: string) => registry.contentTypes.find((c) => c.type === type)!

  const mountForm = (type: string, modelValue: Record<string, unknown>) =>
    mount(CmsSchemaForm, {
      props: { contentType: ct(type), modelValue, locales: ['vi', 'en'], iconKeys: ['music'], uiLocale: 'vi' },
      global: { plugins: [pluginWith(fakeApi())] },
    })

  it('AD-02: faq_item → input đa ngôn ngữ cho question + rich text cho answer, nhãn từ fieldLabels', () => {
    const w = mountForm('faq_item', {})
    expect(w.find('[data-field="question"] .cms-localized-input').exists()).toBe(true)
    expect(w.find('[data-field="answer"] .cms-localized-richtext').exists()).toBe(true)
    expect(w.find('[data-field="question"] label').text()).toContain('Câu hỏi')
  })

  it('image → field ảnh cho key (mediaFields), alt đa ngôn ngữ không bắt buộc', () => {
    const w = mountForm('image', {})
    expect(w.find('[data-field="key"] .cms-image-field').exists()).toBe(true)
    expect(w.find('[data-field="alt"] .cms-localized-input').exists()).toBe(true)
  })

  it('step_card → icon picker; stat → input chuỗi; nhập dữ liệu emit object đầy đủ', async () => {
    const w = mountForm('stat', { value: '', label: { vi: '', en: '' } })
    await w.find('[data-field="value"] input').setValue('10K+')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ value: '10K+' })
    expect(mountForm('step_card', {}).find('[data-field="icon"] select').exists()).toBe(true)
  })

  it('tag_list → mảng: thêm/xoá phần tử, tôn trọng maxItems', async () => {
    const w = mountForm('tag_list', { items: [] })
    await w.find('[data-field="items"] [data-action="add"]').trigger('click')
    const value = w.emitted('update:modelValue')?.at(-1)?.[0] as { items: unknown[] }
    expect(value.items).toEqual([{ vi: '', en: '' }])
    await w.setProps({ modelValue: { items: Array.from({ length: 8 }, () => ({ vi: 'a', en: 'a' })) } })
    expect(w.find('[data-field="items"] [data-action="add"]').attributes('disabled')).toBeDefined()
    await w.findAll('[data-field="items"] [data-action="remove"]')[0]!.trigger('click')
    expect((w.emitted('update:modelValue')?.at(-1)?.[0] as { items: unknown[] }).items).toHaveLength(7)
  })

  it('number/integer có min/max (content type tuỳ biến của dự án)', async () => {
    const custom = {
      type: 'testimonial',
      label: { vi: 'x' },
      htmlFields: [],
      mediaFields: [],
      fieldLabels: {},
      jsonSchema: { type: 'object', properties: { rating: { type: 'integer', minimum: 1, maximum: 5 }, featured: { type: 'boolean' } }, required: ['rating'] },
    }
    const w = mount(CmsSchemaForm, {
      props: { contentType: custom, modelValue: {}, locales: ['vi', 'en'], iconKeys: null, uiLocale: 'vi' },
      global: { plugins: [pluginWith(fakeApi())] },
    })
    const input = w.find('[data-field="rating"] input')
    expect(input.attributes()).toMatchObject({ type: 'number', min: '1', max: '5' })
    await input.setValue('4')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ rating: 4 })
    await w.find('[data-field="featured"] input[type="checkbox"]').setValue(true)
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ featured: true })
  })
})

describe('Musica UI Parity (Locale sync & Fullscreen RichText)', () => {
  it('UI-05: CmsLocalizedInput đồng bộ theo CMS_ACTIVE_LOCALE_KEY khi nằm trong dialog', async () => {
    const sharedLocale = ref('vi')
    const w = mount(CmsLocalizedInput, {
      props: { modelValue: { vi: 'Xin chào', en: 'Hello' }, locales: ['vi', 'en'] },
      global: { provide: { [CMS_ACTIVE_LOCALE_KEY as symbol]: sharedLocale } },
    })
    expect(w.findAll('[role="tab"]')).toHaveLength(0)
    expect((w.find('input').element as HTMLInputElement).value).toBe('Xin chào')
    sharedLocale.value = 'en'
    await w.vm.$nextTick()
    expect((w.find('input').element as HTMLInputElement).value).toBe('Hello')
  })

  it('UI-06: CmsLocalizedRichText hỗ trợ phóng to toàn màn hình và nhấn Escape để thu nhỏ', async () => {
    const w = mount(CmsLocalizedRichText, {
      props: { modelValue: { vi: '<p>A</p>', en: '<p>B</p>' }, locales: ['vi', 'en'] },
      global: { plugins: [pluginWith(fakeApi())] },
    })
    expect(w.find('.cms-richtext-box--expanded').exists()).toBe(false)
    await w.find('[data-action="expand-richtext"]').trigger('click')
    expect(w.find('.cms-richtext-box--expanded').exists()).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(w.find('.cms-richtext-box--expanded').exists()).toBe(false)
    w.unmount()
  })
})
