import { CmsModule, type CmsStorageAdapter } from '@mini-cms/core'
import { MemoryCacheAdapter } from '@mini-cms/core/cache/memory'
import { SharpImageProcessor } from '@mini-cms/core/image/sharp'
import { S3StorageAdapter } from '@mini-cms/core/storage/s3'
import { Module } from '@nestjs/common'
import { AuthController } from './auth/auth.controller'
import { SessionAuthAdapter } from './auth/session'
import { MEDIA_DIR, requireEnv } from './env'
import { PrismaModule, PrismaService } from './prisma'
import { registry } from './registry'
import { SiteController } from './site/site.controller'
import { DiskStorageAdapter } from './storage/disk-storage.adapter'
import { MediaController } from './storage/media.controller'

const createStorage = (): CmsStorageAdapter => {
  if (process.env.STORAGE !== 's3') return new DiskStorageAdapter(MEDIA_DIR(), requireEnv('SESSION_SECRET', 32))
  return new S3StorageAdapter({
    endpoint: requireEnv('S3_ENDPOINT'),
    region: requireEnv('S3_REGION'),
    bucket: requireEnv('S3_BUCKET'),
    forcePathStyle: true,
    credentials: { accessKeyId: requireEnv('S3_ACCESS_KEY_ID'), secretAccessKey: requireEnv('S3_SECRET_ACCESS_KEY') },
    publicBaseUrl: requireEnv('S3_PUBLIC_URL'),
  })
}

@Module({
  imports: [
    PrismaModule,
    CmsModule.forRootAsync({
      routePrefix: 'api/v1',
      imports: [PrismaModule],
      prisma: { useExisting: PrismaService },
      auth: { useValue: new SessionAuthAdapter() },
      storage: { useFactory: createStorage },
      cache: { useValue: new MemoryCacheAdapter() },
      imageProcessor: { useValue: new SharpImageProcessor() },
      useFactory: () => ({
        locales: ['vi'],
        defaultLocale: 'vi',
        pages: { mode: 'dynamic' as const },
        registry,
        preview: { secret: requireEnv('CMS_PREVIEW_SECRET', 32) },
      }),
    }),
  ],
  controllers: [AuthController, MediaController, SiteController],
})
export class AppModule {}
