import { CmsModule, type CmsStorageAdapter } from '@mini-cms/core'
import { SharpImageProcessor } from '@mini-cms/core/image/sharp'
import { S3StorageAdapter } from '@mini-cms/core/storage/s3'
import { Module } from '@nestjs/common'
import { AuthController } from './auth/auth.controller'
import { SessionAuthAdapter } from './auth/session'
import { siteCache } from './cache'
import { BackupController } from './backup/backup.controller'
import { BackupService } from './backup/backup.service'
import { MEDIA_DIR, requireEnv } from './env'
import { HealthController } from './health.controller'
import { PrismaModule, PrismaService } from './prisma'
import { registry } from './registry'
import { LibraryAdminController } from './library/library-admin.controller'
import { LibraryService } from './library/library.service'
import { LibraryController } from './site/library/library.controller'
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
      cache: { useValue: siteCache },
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
  controllers: [AuthController, MediaController, SiteController, LibraryController, LibraryAdminController, BackupController, HealthController],
  providers: [LibraryService, BackupService],
})
export class AppModule {}
