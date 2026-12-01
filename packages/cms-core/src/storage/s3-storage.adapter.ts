import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { CmsStorageAdapter, CmsStoredObject } from '../adapters/storage'

export interface S3StorageOptions {
  bucket: string
  region: string
  /** S3-compatible endpoint (MinIO, Supabase Storage S3, Cloudflare R2…). Omit for AWS S3. */
  endpoint?: string
  forcePathStyle?: boolean
  credentials?: { accessKeyId: string; secretAccessKey: string }
  /** Public bucket/CDN URL, e.g. `https://cdn.example.com/cms-media`. */
  publicBaseUrl: string
  /** Pass an existing S3Client instead of creating one. */
  client?: S3Client
}

const isNotFound = (error: unknown) => {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } }
  return e?.name === 'NoSuchKey' || e?.name === 'NotFound' || e?.$metadata?.httpStatusCode === 404
}

export class S3StorageAdapter implements CmsStorageAdapter {
  private readonly client: S3Client
  private readonly bucket: string
  private readonly publicBaseUrl: string

  constructor(options: S3StorageOptions) {
    this.bucket = options.bucket
    this.publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, '')
    this.client =
      options.client ??
      new S3Client({
        region: options.region,
        ...(options.endpoint ? { endpoint: options.endpoint } : {}),
        ...(options.forcePathStyle !== undefined ? { forcePathStyle: options.forcePathStyle } : {}),
        ...(options.credentials ? { credentials: options.credentials } : {}),
      })
  }

  async createUploadUrl(input: { key: string; contentType: string; expiresIn: number }) {
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: input.key, ContentType: input.contentType })
    const url = await getSignedUrl(this.client, command, { expiresIn: input.expiresIn })
    return { url, headers: { 'Content-Type': input.contentType } }
  }

  async getObject(key: string): Promise<CmsStoredObject | null> {
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
      const bytes = await (result.Body as { transformToByteArray(): Promise<Uint8Array> } | undefined)?.transformToByteArray()
      if (!bytes) return null
      const body = Buffer.from(bytes)
      return { body, contentType: result.ContentType ?? 'application/octet-stream', size: body.length }
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async putObject(input: { key: string; body: Buffer; contentType: string }): Promise<void> {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: input.key, Body: input.body, ContentType: input.contentType }),
    )
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }

  getPublicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key.split('/').map(encodeURIComponent).join('/')}`
  }

  async createReadUrl(key: string, expiresIn: number): Promise<string> {
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn })
  }
}
