import type { CmsStorageAdapter, CmsStoredObject } from '../adapters/storage'

export interface MemoryStorageOptions {
  /** Base URL returned by the public API. Default `memory://cms`. */
  publicBaseUrl?: string
  /** Base URL for presigned uploads (e.g. the playground PUT endpoint). Defaults to publicBaseUrl. */
  uploadBaseUrl?: string
}

const trimSlash = (s: string) => s.replace(/\/+$/, '')

/** In-memory file storage — for tests, demos and the playground only. */
export class MemoryStorageAdapter implements CmsStorageAdapter {
  private readonly objects = new Map<string, CmsStoredObject>()
  private readonly publicBaseUrl: string
  private readonly uploadBaseUrl: string

  constructor(options: MemoryStorageOptions = {}) {
    this.publicBaseUrl = trimSlash(options.publicBaseUrl ?? 'memory://cms')
    this.uploadBaseUrl = trimSlash(options.uploadBaseUrl ?? this.publicBaseUrl)
  }

  async createUploadUrl(input: { key: string; contentType: string; expiresIn: number }): Promise<{ url: string }> {
    return { url: `${this.uploadBaseUrl}/${input.key}` }
  }

  async getObject(key: string): Promise<CmsStoredObject | null> {
    const object = this.objects.get(key)
    return object ? { ...object, body: Buffer.from(object.body) } : null
  }

  async putObject(input: { key: string; body: Buffer; contentType: string }): Promise<void> {
    this.objects.set(input.key, { body: Buffer.from(input.body), contentType: input.contentType, size: input.body.length })
  }

  async deleteObject(key: string): Promise<void> {
    this.objects.delete(key)
  }

  getPublicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key}`
  }

  async createReadUrl(key: string, expiresIn: number): Promise<string> {
    return `${this.getPublicUrl(key)}?expires=${Math.floor(Date.now() / 1000) + expiresIn}`
  }
}
