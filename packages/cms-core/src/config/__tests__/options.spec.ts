import { describe, expect, it } from 'vitest'
import { defineBlockType, defineContentType } from '@mini-cms/contracts'
import { z } from 'zod'
import { CmsConfigError } from '../../errors/cms-config.error'
import { DEFAULT_MEDIA_PRESETS, resolveCmsOptions } from '../options'

const secret = 'x'.repeat(32)

describe('resolveCmsOptions', () => {
  it('áp giá trị mặc định', () => {
    const o = resolveCmsOptions({ preview: { secret } })
    expect(o.locales).toEqual(['vi', 'en'])
    expect(o.defaultLocale).toBe('vi')
    expect(o.pageMode).toBe('dynamic')
    expect(o.fixedSlugs).toEqual([])
    expect(o.media.presets).toEqual(DEFAULT_MEDIA_PRESETS)
    expect(o.media.keyPrefix).toBe('cms')
    expect(o.media.maxBytes).toBe(10 * 1024 * 1024)
    expect(o.preview.ttlSeconds).toBe(3600)
    expect(o.preview.audience).toBe('cms-preview')
    expect(o.cache).toEqual({ ttlSeconds: 300, keyPrefix: 'cms:' })
    expect(o.envelope).toBe(true)
    expect(o.routePrefix).toBe('')
    expect(o.scopeResolver({ slug: 'any' })).toBe('general')
    expect(o.registry.blockTypes.length).toBe(6)
  })

  it('CF-01: preview secret < 32 ký tự → CmsConfigError', () => {
    expect(() => resolveCmsOptions({ preview: { secret: 'short' } })).toThrow(CmsConfigError)
  })

  it('CF-02: defaultLocale không thuộc locales → CmsConfigError', () => {
    expect(() => resolveCmsOptions({ preview: { secret }, locales: ['vi', 'en'], defaultLocale: 'fr' })).toThrow(
      /defaultLocale/,
    )
  })

  it('fixedSlugs sai regex → CmsConfigError', () => {
    expect(() =>
      resolveCmsOptions({ preview: { secret }, pages: { mode: 'fixed', fixedSlugs: ['Trang Chu'] } }),
    ).toThrow(CmsConfigError)
  })

  it('mode fixed giữ danh sách slug', () => {
    const o = resolveCmsOptions({ preview: { secret }, pages: { mode: 'fixed', fixedSlugs: ['trang-chu', 'footer'] } })
    expect(o.pageMode).toBe('fixed')
    expect(o.fixedSlugs).toEqual(['trang-chu', 'footer'])
  })

  it('routePrefix được chuẩn hoá bỏ dấu "/" đầu/cuối', () => {
    expect(resolveCmsOptions({ preview: { secret }, routePrefix: '/api/v1/' }).routePrefix).toBe('api/v1')
  })

  it('registry tuỳ biến được kiểm tra fail-fast', () => {
    const bad = defineBlockType({ type: 'x', label: { vi: 'x' }, allowedContentTypes: ['missing'] })
    expect(() =>
      resolveCmsOptions({ preview: { secret }, registry: { contentTypes: [], blockTypes: [bad] } }),
    ).toThrow(CmsConfigError)
  })

  it('registry hợp lệ của dự án được dùng nguyên vẹn', () => {
    const quote = defineContentType({ type: 'quote', label: { vi: 'Trích dẫn' }, schema: (t) => z.object({ text: t.text() }) })
    const block = defineBlockType({ type: 'quotes', label: { vi: 'Trích dẫn' }, allowedContentTypes: ['quote'] })
    const o = resolveCmsOptions({ preview: { secret }, registry: { contentTypes: [quote], blockTypes: [block] } })
    expect(o.registry.contentTypes.map((c) => c.type)).toEqual(['quote'])
  })

  it('maxBytes và preset media cấu hình được', () => {
    const o = resolveCmsOptions({
      preview: { secret },
      media: { maxBytes: 1024, presets: { avatar: { width: 200, height: 200, fit: 'cover' } } },
    })
    expect(o.media.maxBytes).toBe(1024)
    expect(Object.keys(o.media.presets)).toEqual(['avatar'])
  })
})
