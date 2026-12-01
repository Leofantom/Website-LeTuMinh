import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { buildContext, errorCodeOf } from '../../__tests__/helpers'
import { SharpImageProcessor } from '../../image/sharp-image.processor'
import { detectImageMime } from '../magic-bytes'
import { buildObjectKey, extensionFor, isValidObjectKey } from '../media-key'

const png = (w = 10, h = 10) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#ff0000' } }).png().toBuffer()

describe('media-key', () => {
  it('sinh key dạng prefix/preset/uuid.ext', () => {
    expect(buildObjectKey('cms', 'banner', 'png')).toMatch(/^cms\/banner\/[0-9a-f-]{36}\.png$/)
  })

  it('MD-02: chặn traversal và key sai định dạng', () => {
    expect(isValidObjectKey('cms/banner/abc-1.png', 'cms')).toBe(true)
    expect(isValidObjectKey('../../etc/passwd', 'cms')).toBe(false)
    expect(isValidObjectKey('cms/../x.png', 'cms')).toBe(false)
    expect(isValidObjectKey('other/banner/a.png', 'cms')).toBe(false)
    expect(isValidObjectKey('cms/banner/a', 'cms')).toBe(false)
  })

  it('extensionFor: ưu tiên đuôi file, fallback theo MIME', () => {
    expect(extensionFor('A.JPG', 'image/jpeg')).toBe('jpg')
    expect(extensionFor('noext', 'image/webp')).toBe('webp')
    expect(extensionFor('x.exe', 'image/png')).toBe('png')
  })
})

describe('detectImageMime', () => {
  it('nhận diện jpeg/png/webp/gif/svg', async () => {
    expect(detectImageMime(await png())).toBe('image/png')
    expect(detectImageMime(await sharp(await png()).jpeg().toBuffer())).toBe('image/jpeg')
    expect(detectImageMime(await sharp(await png()).webp().toBuffer())).toBe('image/webp')
    expect(detectImageMime(Buffer.from('GIF89a......'))).toBe('image/gif')
    expect(detectImageMime(Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('image/svg+xml')
  })

  it('MD-05: file giả mạo → null', () => {
    expect(detectImageMime(Buffer.from('MZ\x90\x00 executable'))).toBeNull()
    expect(detectImageMime(Buffer.alloc(0))).toBeNull()
  })
})

describe('MediaService', () => {
  it('presign: trả key + uploadUrl + header Content-Type', async () => {
    const ctx = buildContext()
    const r = await ctx.media.presign({ fileName: 'banner.png', contentType: 'image/png', preset: 'banner' })
    expect(r.objectKey).toMatch(/^cms\/banner\/.+\.png$/)
    expect(r.uploadUrl).toContain(r.objectKey)
    expect(r.headers).toEqual({ 'Content-Type': 'image/png' })
    expect(r.expiresIn).toBe(600)
  })

  it('MD-01: MIME không cho phép', async () => {
    const ctx = buildContext()
    expect(await errorCodeOf(ctx.media.presign({ fileName: 'a.pdf', contentType: 'application/pdf', preset: 'banner' }))).toBe(
      'CMS_MEDIA_TYPE_NOT_ALLOWED',
    )
  })

  it('preset không tồn tại', async () => {
    const ctx = buildContext()
    expect(await errorCodeOf(ctx.media.presign({ fileName: 'a.png', contentType: 'image/png', preset: 'nope' }))).toBe(
      'CMS_MEDIA_PRESET_INVALID',
    )
  })

  it('confirm: không có file → 404; key sai → 400', async () => {
    const ctx = buildContext()
    expect(await errorCodeOf(ctx.media.confirm({ objectKey: 'cms/banner/none.png', preset: 'banner' }))).toBe('CMS_MEDIA_NOT_FOUND')
    expect(await errorCodeOf(ctx.media.confirm({ objectKey: '../x.png', preset: 'banner' }))).toBe('CMS_MEDIA_KEY_INVALID')
  })

  it('MD-03: file > maxBytes → 413 và xoá file', async () => {
    const ctx = buildContext({ options: { media: { maxBytes: 10 } } })
    await ctx.storage.putObject({ key: 'cms/banner/big.png', body: await png(), contentType: 'image/png' })
    expect(await errorCodeOf(ctx.media.confirm({ objectKey: 'cms/banner/big.png', preset: 'banner' }))).toBe('CMS_MEDIA_TOO_LARGE')
    expect(await ctx.storage.getObject('cms/banner/big.png')).toBeNull()
  })

  it('MD-05: đuôi .png nhưng nội dung không phải ảnh → 400', async () => {
    const ctx = buildContext()
    await ctx.storage.putObject({ key: 'cms/banner/fake.png', body: Buffer.from('not an image'), contentType: 'image/png' })
    expect(await errorCodeOf(ctx.media.confirm({ objectKey: 'cms/banner/fake.png', preset: 'banner' }))).toBe(
      'CMS_MEDIA_TYPE_NOT_ALLOWED',
    )
  })

  it('MD-04: có imageProcessor → resize theo preset, đổi sang .webp, xoá file gốc', async () => {
    const ctx = buildContext({ imageProcessor: new SharpImageProcessor() })
    await ctx.storage.putObject({ key: 'cms/thumbnail/a.png', body: await png(1600, 900), contentType: 'image/png' })
    const r = await ctx.media.confirm({ objectKey: 'cms/thumbnail/a.png', preset: 'thumbnail' })
    expect(r).toEqual({ objectKey: 'cms/thumbnail/a.webp', width: 800, height: 450 })
    const stored = await ctx.storage.getObject('cms/thumbnail/a.webp')
    expect(stored?.contentType).toBe('image/webp')
    expect(await ctx.storage.getObject('cms/thumbnail/a.png')).toBeNull()
  })

  it('không có imageProcessor → giữ nguyên file', async () => {
    const ctx = buildContext()
    await ctx.storage.putObject({ key: 'cms/banner/a.png', body: await png(), contentType: 'image/png' })
    expect(await ctx.media.confirm({ objectKey: 'cms/banner/a.png', preset: 'banner' })).toEqual({ objectKey: 'cms/banner/a.png' })
  })

  it('SVG được sanitize và không resize', async () => {
    const ctx = buildContext({ imageProcessor: new SharpImageProcessor() })
    await ctx.storage.putObject({
      key: 'cms/icon/a.svg',
      body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="1" height="1"/></svg>'),
      contentType: 'image/svg+xml',
    })
    expect(await ctx.media.confirm({ objectKey: 'cms/icon/a.svg', preset: 'icon' })).toEqual({ objectKey: 'cms/icon/a.svg' })
    const stored = (await ctx.storage.getObject('cms/icon/a.svg'))!.body.toString('utf8')
    expect(stored).not.toMatch(/script/)
  })

  it('previewUrl: key hợp lệ → URL đọc có hạn; key sai → 400', async () => {
    const ctx = buildContext()
    const r = await ctx.media.previewUrl('cms/banner/a.png')
    expect(r.url).toContain('cms/banner/a.png')
    expect(r.expiresIn).toBe(600)
    expect(await errorCodeOf(ctx.media.previewUrl('../a.png'))).toBe('CMS_MEDIA_KEY_INVALID')
  })
})
