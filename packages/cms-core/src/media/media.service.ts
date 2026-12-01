import { Inject, Injectable, Logger, Optional } from '@nestjs/common'
import type { CmsConfirmMediaDto, CmsMediaPreviewUrlDto, CmsPresignMediaDto } from '@mini-cms/contracts'
import { z } from 'zod'
import type { CmsImageProcessor } from '../adapters/image'
import type { CmsStorageAdapter } from '../adapters/storage'
import type { ResolvedCmsOptions } from '../config/options'
import { cmsError } from '../errors/cms-http.exception'
import { parseInput } from '../http/parse-input'
import { HtmlSanitizer } from '../sanitize/html-sanitizer'
import { CMS_IMAGE_PROCESSOR, CMS_OPTIONS, CMS_STORAGE } from '../tokens'
import { detectImageMime } from './magic-bytes'
import { buildObjectKey, extensionFor, isValidObjectKey, replaceExtension } from './media-key'

// preset is a plain string so an unknown preset yields CMS_MEDIA_PRESET_INVALID rather than CMS_VALIDATION_FAILED.
const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(100),
  preset: z.string().trim().min(1).max(64),
})
const confirmSchema = z.object({
  objectKey: z.string().trim().min(1).max(512),
  preset: z.string().trim().min(1).max(64),
})

/** Never resized: vector or animated images. */
const PASSTHROUGH_MIME = new Set(['image/svg+xml', 'image/gif'])

@Injectable()
export class MediaService {
  private readonly logger = new Logger('MiniCmsMedia')

  constructor(
    @Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter,
    @Optional() @Inject(CMS_IMAGE_PROCESSOR) private readonly imageProcessor: CmsImageProcessor | null,
    @Inject(HtmlSanitizer) private readonly sanitizer: HtmlSanitizer,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
  ) {}

  private get media() {
    return this.options.media
  }

  private presetOrThrow(preset: string) {
    const config = this.media.presets[preset]
    if (!config) throw cmsError('CMS_MEDIA_PRESET_INVALID', { preset, allowed: Object.keys(this.media.presets) })
    return config
  }

  private assertKey(key: string) {
    if (!isValidObjectKey(key, this.media.keyPrefix)) throw cmsError('CMS_MEDIA_KEY_INVALID')
  }

  async presign(raw: unknown): Promise<CmsPresignMediaDto> {
    const input = parseInput(presignSchema, raw)
    const mime = input.contentType.toLowerCase()
    if (!this.media.allowedMimeTypes.includes(mime)) {
      throw cmsError('CMS_MEDIA_TYPE_NOT_ALLOWED', { contentType: mime, allowed: this.media.allowedMimeTypes })
    }
    this.presetOrThrow(input.preset)
    const objectKey = buildObjectKey(this.media.keyPrefix, input.preset, extensionFor(input.fileName, mime))
    try {
      const upload = await this.storage.createUploadUrl({
        key: objectKey,
        contentType: mime,
        expiresIn: this.media.uploadUrlTtlSeconds,
      })
      return {
        objectKey,
        uploadUrl: upload.url,
        expiresIn: this.media.uploadUrlTtlSeconds,
        headers: { 'Content-Type': mime, ...upload.headers },
      }
    } catch (error) {
      this.logger.error(`CMS_MEDIA_PRESIGN_FAILED key=${objectKey} error=${(error as Error).message}`)
      throw cmsError('CMS_MEDIA_PRESIGN_FAILED')
    }
  }

  async confirm(raw: unknown): Promise<CmsConfirmMediaDto> {
    const input = parseInput(confirmSchema, raw)
    this.assertKey(input.objectKey)
    const preset = this.presetOrThrow(input.preset)
    const object = await this.storage.getObject(input.objectKey)
    if (!object) throw cmsError('CMS_MEDIA_NOT_FOUND')

    if (object.size > this.media.maxBytes) {
      await this.storage.deleteObject(input.objectKey)
      throw cmsError('CMS_MEDIA_TOO_LARGE', { maxBytes: this.media.maxBytes })
    }
    const mime = detectImageMime(object.body)
    if (!mime || !this.media.allowedMimeTypes.includes(mime)) {
      await this.storage.deleteObject(input.objectKey)
      throw cmsError('CMS_MEDIA_TYPE_NOT_ALLOWED', { detected: mime })
    }

    try {
      if (mime === 'image/svg+xml') {
        const clean = this.sanitizer.sanitizeSvg(object.body.toString('utf8'))
        await this.storage.putObject({ key: input.objectKey, body: Buffer.from(clean, 'utf8'), contentType: mime })
        return { objectKey: input.objectKey }
      }
      if (!this.imageProcessor || PASSTHROUGH_MIME.has(mime)) return { objectKey: input.objectKey }

      const resized = await this.imageProcessor.resize({ body: object.body, ...preset })
      const objectKey = replaceExtension(input.objectKey, 'webp')
      await this.storage.putObject({ key: objectKey, body: resized.body, contentType: resized.contentType })
      if (objectKey !== input.objectKey) await this.storage.deleteObject(input.objectKey)
      return { objectKey, width: resized.width, height: resized.height }
    } catch (error) {
      this.logger.error(`CMS_MEDIA_RESIZE_UPLOAD_FAILED key=${input.objectKey} error=${(error as Error).message}`)
      throw cmsError('CMS_MEDIA_RESIZE_UPLOAD_FAILED')
    }
  }

  async previewUrl(objectKey: string): Promise<CmsMediaPreviewUrlDto> {
    this.assertKey(objectKey)
    const expiresIn = this.media.readUrlTtlSeconds
    return { url: await this.storage.createReadUrl(objectKey, expiresIn), expiresIn }
  }
}
