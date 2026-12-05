import { Module, type DynamicModule, type InjectionToken, type ModuleMetadata, type Provider, type Type } from '@nestjs/common'
import { PATH_METADATA } from '@nestjs/common/constants'
import type { CmsAuthAdapter } from './adapters/auth'
import type { CmsCacheAdapter } from './adapters/cache'
import type { CmsImageProcessor } from './adapters/image'
import type { CmsStorageAdapter } from './adapters/storage'
import { AuditLogService } from './audit/audit-log.service'
import { BlocksService } from './blocks/blocks.service'
import { CmsCacheService } from './cache/cms-cache.service'
import { MemoryCacheAdapter } from './cache/memory-cache.adapter'
import { resolveCmsOptions, type CmsCoreOptions } from './config/options'
import { ContentsService } from './contents/contents.service'
import { AdminBlocksController } from './controllers/admin-blocks.controller'
import { AdminMediaController } from './controllers/admin-media.controller'
import { AdminPagesController } from './controllers/admin-pages.controller'
import { PublicPagesController } from './controllers/public-pages.controller'
import { CmsAuthGuard } from './http/cms-auth.guard'
import { CmsExceptionFilter } from './http/cms-exception.filter'
import { CmsResponseInterceptor } from './http/cms-response.interceptor'
import { CMS_BASE_PATH } from './http/metadata'
import { MediaService } from './media/media.service'
import { FixedPagesSeeder } from './pages/fixed-pages.seeder'
import { PagesService } from './pages/pages.service'
import { PreviewTokenService } from './preview/preview-token.service'
import type { CmsPrismaClient } from './prisma/types'
import { PageTreeBuilder } from './public/page-tree.builder'
import { PublicPagesService } from './public/public-pages.service'
import { CmsRegistryService } from './registry/registry.service'
import { HtmlSanitizer } from './sanitize/html-sanitizer'
import { PageScopeService } from './scope/page-scope.service'
import { CMS_AUTH, CMS_CACHE, CMS_IMAGE_PROCESSOR, CMS_OPTIONS, CMS_PRISMA, CMS_STORAGE } from './tokens'

/** How an adapter is provided — same syntax as NestJS providers. */
export type CmsProviderSpec<T> =
  | { useValue: T }
  | { useClass: Type<T> }
  | { useExisting: InjectionToken }
  | { useFactory: (...args: never[]) => T | Promise<T>; inject?: InjectionToken[] }

export interface CmsAdapterProviders {
  /** Host PrismaClient/PrismaService exposing cmsPage/cmsBlock/cmsContent/cmsAuditLog delegates. */
  prisma: CmsProviderSpec<CmsPrismaClient | object>
  auth: CmsProviderSpec<CmsAuthAdapter>
  storage: CmsProviderSpec<CmsStorageAdapter>
  /** Defaults to MemoryCacheAdapter. */
  cache?: CmsProviderSpec<CmsCacheAdapter>
  /** Defaults to no image resizing. */
  imageProcessor?: CmsProviderSpec<CmsImageProcessor | null>
  /** Host modules to import so `useExisting` / `inject` resolve (e.g. PrismaModule, ConfigModule). */
  imports?: ModuleMetadata['imports']
}

export type CmsModuleOptions = CmsCoreOptions & CmsAdapterProviders

export interface CmsModuleAsyncOptions extends CmsAdapterProviders {
  /** routePrefix must be known at declaration time (routes are registered before the factory runs). */
  routePrefix?: string
  inject?: InjectionToken[]
  useFactory: (...args: never[]) => CmsCoreOptions | Promise<CmsCoreOptions>
}

const CONTROLLERS = [AdminPagesController, AdminBlocksController, AdminMediaController, PublicPagesController]

const SERVICES = [
  CmsRegistryService,
  HtmlSanitizer,
  CmsCacheService,
  AuditLogService,
  PagesService,
  BlocksService,
  ContentsService,
  MediaService,
  PreviewTokenService,
  PageTreeBuilder,
  PublicPagesService,
  PageScopeService,
  FixedPagesSeeder,
  CmsAuthGuard,
  CmsResponseInterceptor,
  CmsExceptionFilter,
]

const EXPORTED = [
  CmsRegistryService,
  HtmlSanitizer,
  PagesService,
  BlocksService,
  ContentsService,
  MediaService,
  PublicPagesService,
  PreviewTokenService,
  AuditLogService,
  CmsCacheService,
  CMS_OPTIONS,
  CMS_PRISMA,
  CMS_STORAGE,
]

const toProvider = <T>(provide: InjectionToken, spec: CmsProviderSpec<T>): Provider => {
  if ('useValue' in spec) return { provide, useValue: spec.useValue }
  if ('useClass' in spec) return { provide, useClass: spec.useClass }
  if ('useExisting' in spec) return { provide, useExisting: spec.useExisting }
  return { provide, useFactory: spec.useFactory as (...args: unknown[]) => T, inject: spec.inject ?? [] }
}

const joinPath = (...parts: string[]) => parts.map((p) => p.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')

/** Route decorators are static, so the prefix is applied by rewriting each controller PATH_METADATA. */
const applyRoutePrefix = (prefix: string | undefined) => {
  const clean = (prefix ?? '').replace(/^\/+|\/+$/g, '')
  for (const controller of CONTROLLERS) {
    const base = Reflect.getMetadata(CMS_BASE_PATH, controller) as string
    Reflect.defineMetadata(PATH_METADATA, joinPath(clean, base), controller)
  }
}

const adapterProviders = (o: CmsAdapterProviders): Provider[] => [
  toProvider(CMS_PRISMA, o.prisma),
  toProvider(CMS_AUTH, o.auth),
  toProvider(CMS_STORAGE, o.storage),
  toProvider(CMS_CACHE, o.cache ?? { useValue: new MemoryCacheAdapter() }),
  toProvider(CMS_IMAGE_PROCESSOR, o.imageProcessor ?? { useValue: null }),
]

@Module({})
export class CmsModule {
  static forRoot(options: CmsModuleOptions): DynamicModule {
    const { prisma, auth, storage, cache, imageProcessor, imports, ...core } = options
    const resolved = resolveCmsOptions(core)
    applyRoutePrefix(resolved.routePrefix)
    return {
      module: CmsModule,
      imports: imports ?? [],
      controllers: CONTROLLERS,
      providers: [
        { provide: CMS_OPTIONS, useValue: resolved },
        ...adapterProviders({ prisma, auth, storage, ...(cache ? { cache } : {}), ...(imageProcessor ? { imageProcessor } : {}) }),
        ...SERVICES,
      ],
      exports: EXPORTED,
    }
  }

  static forRootAsync(options: CmsModuleAsyncOptions): DynamicModule {
    applyRoutePrefix(options.routePrefix)
    const factory = options.useFactory as (...args: unknown[]) => CmsCoreOptions | Promise<CmsCoreOptions>
    return {
      module: CmsModule,
      imports: options.imports ?? [],
      controllers: CONTROLLERS,
      providers: [
        {
          provide: CMS_OPTIONS,
          useFactory: async (...args: unknown[]) =>
            resolveCmsOptions({ ...(await factory(...args)), routePrefix: options.routePrefix ?? '' }),
          inject: options.inject ?? [],
        },
        ...adapterProviders(options),
        ...SERVICES,
      ],
      exports: EXPORTED,
    }
  }
}
