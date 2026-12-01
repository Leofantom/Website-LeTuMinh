import { Module } from '@nestjs/common'
import { CmsModule } from '@mini-cms/core'
import { MemoryCacheAdapter } from '@mini-cms/core/cache/memory'
import { SharpImageProcessor } from '@mini-cms/core/image/sharp'
import { MemoryStorageAdapter } from '@mini-cms/core/storage/memory'
import { ICON_KEYS, playgroundRegistry } from './cms.config'
import { HeaderAuthAdapter } from './header-auth.adapter'
import { PlaygroundMediaController } from './playground-media.controller'
import { PrismaModule } from './prisma.module'
import { PrismaService } from './prisma.service'

const mediaBase = () => process.env.PLAYGROUND_MEDIA_BASE ?? '/playground'

@Module({
  imports: [
    PrismaModule,
    CmsModule.forRootAsync({
      routePrefix: 'api/v1',
      imports: [PrismaModule],
      prisma: { useExisting: PrismaService },
      auth: { useValue: new HeaderAuthAdapter() },
      storage: {
        useFactory: () =>
          new MemoryStorageAdapter({ publicBaseUrl: `${mediaBase()}/media`, uploadBaseUrl: `${mediaBase()}/uploads` }),
      },
      cache: { useValue: new MemoryCacheAdapter() },
      imageProcessor: { useValue: new SharpImageProcessor() },
      useFactory: () => ({
        locales: ['vi', 'en'],
        defaultLocale: 'vi',
        pages: { mode: 'dynamic' as const },
        registry: playgroundRegistry,
        iconKeys: ICON_KEYS,
        scopeResolver: (page) => (page.slug.startsWith('chinh-sach') ? 'legal' : 'general'),
        preview: { secret: process.env.CMS_PREVIEW_SECRET ?? '' },
      }),
    }),
  ],
  controllers: [PlaygroundMediaController],
})
export class AppModule {}
