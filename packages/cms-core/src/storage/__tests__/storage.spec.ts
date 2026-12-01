import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorageAdapter } from '../memory-storage.adapter'

const send = vi.fn()
const getSignedUrl = vi.fn()

vi.mock('@aws-sdk/client-s3', () => {
  class Cmd {
    constructor(public readonly input: unknown) {}
  }
  return {
    S3Client: class {
      constructor(public readonly config: unknown) {}
      send = send
    },
    PutObjectCommand: class extends Cmd {},
    GetObjectCommand: class extends Cmd {},
    DeleteObjectCommand: class extends Cmd {},
  }
})
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl }))

describe('MemoryStorageAdapter', () => {
  it('put/get/delete, URL public và upload', async () => {
    const s = new MemoryStorageAdapter({ publicBaseUrl: 'https://cdn.test/', uploadBaseUrl: 'http://localhost/upload' })
    await s.putObject({ key: 'cms/a/b.png', body: Buffer.from('x'), contentType: 'image/png' })
    expect(await s.getObject('cms/a/b.png')).toEqual({ body: Buffer.from('x'), contentType: 'image/png', size: 1 })
    expect(s.getPublicUrl('cms/a/b.png')).toBe('https://cdn.test/cms/a/b.png')
    expect((await s.createUploadUrl({ key: 'cms/a/c.png', contentType: 'image/png', expiresIn: 60 })).url).toBe(
      'http://localhost/upload/cms/a/c.png',
    )
    expect(await s.createReadUrl('cms/a/b.png', 60)).toMatch(/^https:\/\/cdn\.test\/cms\/a\/b\.png\?expires=\d+$/)
    await s.deleteObject('cms/a/b.png')
    expect(await s.getObject('cms/a/b.png')).toBeNull()
  })
})

describe('S3StorageAdapter', () => {
  beforeEach(() => {
    send.mockReset()
    getSignedUrl.mockReset()
  })

  const make = async () => {
    const { S3StorageAdapter } = await import('../s3-storage.adapter')
    return new S3StorageAdapter({
      bucket: 'cms-media',
      region: 'auto',
      endpoint: 'https://s3.test',
      forcePathStyle: true,
      credentials: { accessKeyId: 'a', secretAccessKey: 'b' },
      publicBaseUrl: 'https://cdn.test/cms-media',
    })
  }

  it('createUploadUrl dùng presigner với PutObject + ContentType', async () => {
    getSignedUrl.mockResolvedValue('https://signed-put')
    const s = await make()
    const r = await s.createUploadUrl({ key: 'cms/a/b.png', contentType: 'image/png', expiresIn: 600 })
    expect(r).toEqual({ url: 'https://signed-put', headers: { 'Content-Type': 'image/png' } })
    const [, cmd, opts] = getSignedUrl.mock.calls[0]!
    expect((cmd as { input: unknown }).input).toEqual({ Bucket: 'cms-media', Key: 'cms/a/b.png', ContentType: 'image/png' })
    expect(opts).toEqual({ expiresIn: 600 })
  })

  it('getObject: NoSuchKey → null; có file → Buffer', async () => {
    const s = await make()
    send.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NoSuchKey' }))
    expect(await s.getObject('cms/a/none.png')).toBeNull()
    send.mockResolvedValueOnce({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2]) },
      ContentType: 'image/png',
    })
    expect(await s.getObject('cms/a/b.png')).toEqual({ body: Buffer.from([1, 2]), contentType: 'image/png', size: 2 })
  })

  it('getObject: lỗi khác → throw', async () => {
    const s = await make()
    send.mockRejectedValueOnce(new Error('network'))
    await expect(s.getObject('cms/a/b.png')).rejects.toThrow('network')
  })

  it('putObject / deleteObject / getPublicUrl', async () => {
    const s = await make()
    send.mockResolvedValue({})
    await s.putObject({ key: 'k', body: Buffer.from('x'), contentType: 'image/webp' })
    await s.deleteObject('k')
    expect(send.mock.calls.map(([c]) => (c as { input: unknown }).input)).toEqual([
      { Bucket: 'cms-media', Key: 'k', Body: Buffer.from('x'), ContentType: 'image/webp' },
      { Bucket: 'cms-media', Key: 'k' },
    ])
    expect(s.getPublicUrl('cms/a b.png')).toBe('https://cdn.test/cms-media/cms/a%20b.png')
  })
})
