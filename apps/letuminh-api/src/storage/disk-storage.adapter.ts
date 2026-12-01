import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import type { CmsStorageAdapter } from '@mini-cms/core'

/** Same shape the CMS generates: prefix/preset/uuid.ext — rules out path traversal. */
export const MEDIA_KEY = /^[a-z0-9-]+\/[a-z0-9-]+\/[A-Za-z0-9-]+\.[A-Za-z0-9]+$/
const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
}

/** Stores images on local disk; upload URLs are HMAC-signed like S3 presigned URLs. */
export class DiskStorageAdapter implements CmsStorageAdapter {
  constructor(
    private readonly dir: string,
    private readonly secret: string,
  ) {}

  private path(key: string) {
    if (!MEDIA_KEY.test(key)) throw new Error('Invalid media key')
    return join(this.dir, key)
  }

  private sign(key: string, expires: number) {
    return createHmac('sha256', this.secret).update(`upload:${key}:${expires}`).digest('hex')
  }

  verifyUpload(key: string, expires: number, signature: string): boolean {
    if (!(expires > Date.now() / 1000)) return false
    const expected = Buffer.from(this.sign(key, expires))
    const actual = Buffer.from(signature)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }

  async createUploadUrl({ key, expiresIn }: { key: string; contentType: string; expiresIn: number }) {
    const expires = Math.floor(Date.now() / 1000) + expiresIn
    return { url: `/uploads/${key}?expires=${expires}&signature=${this.sign(key, expires)}` }
  }

  async getObject(key: string) {
    try {
      const body = await readFile(this.path(key))
      return { body, contentType: MIME[extname(key).toLowerCase()] ?? 'application/octet-stream', size: body.length }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async putObject({ key, body }: { key: string; body: Buffer; contentType: string }) {
    const path = this.path(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, body)
  }

  async deleteObject(key: string) {
    await rm(this.path(key), { force: true })
  }

  getPublicUrl(key: string) {
    return `/media/${key}`
  }

  async createReadUrl(key: string) {
    return this.getPublicUrl(key)
  }
}
