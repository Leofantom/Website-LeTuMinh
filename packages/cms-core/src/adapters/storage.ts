export interface CmsStoredObject {
  body: Buffer
  contentType: string
  size: number
}

export interface CmsStorageAdapter {
  createUploadUrl(input: { key: string; contentType: string; expiresIn: number }): Promise<{ url: string; headers?: Record<string, string> }>
  /** Returns `null` when the object does not exist. */
  getObject(key: string): Promise<CmsStoredObject | null>
  putObject(input: { key: string; body: Buffer; contentType: string }): Promise<void>
  deleteObject(key: string): Promise<void>
  /** Public URL (CDN/public bucket) used by the public API. */
  getPublicUrl(key: string): string
  /** Time-limited read URL used for admin previews. */
  createReadUrl(key: string, expiresIn: number): Promise<string>
}
