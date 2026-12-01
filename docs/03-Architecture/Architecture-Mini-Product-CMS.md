---
title: Architecture — Mini Product CMS v1
type: architecture
status: Draft — chờ PO duyệt
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[ADR-0021-Mini-Product-CMS-Reusable-Packages](../04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md)"
  - "[SRS-Mini-Product-CMS](../02-SRS/SRS-Mini-Product-CMS.md)"
  - "[API-Mini-Product-CMS](../05-API/API-Mini-Product-CMS.md)"
  - "[DB-Mini-Product-CMS](../06-Database/DB-Mini-Product-CMS.md)"
---

# Architecture — Mini Product CMS v1

## 1. Cấu trúc repo

```
musica/                                   (thư mục chứa, KHÔNG phải repo)
├── musica-api/ musica-admin/ musica_client/ musica-obsidion/ musica-website/
└── mini-product-CMS/                     ← repo git mới (git init, chưa commit)
    ├── package.json                      (private, scripts: build/test/lint/typecheck)
    ├── pnpm-workspace.yaml               (packages/*, apps/*)
    ├── tsconfig.base.json                (strict, ES2022, moduleResolution bundler/node16)
    ├── vitest.workspace.ts
    ├── eslint.config.mjs  .prettierrc  .editorconfig  .gitignore  .env.example
    ├── docker-compose.yml                (postgres:16 cho playground + test tích hợp)
    ├── README.md
    ├── packages/
    │   ├── cms-contracts/   @mini-cms/contracts
    │   ├── cms-core/        @mini-cms/core
    │   ├── cms-schema/      @mini-cms/schema
    │   ├── cms-admin/       @mini-cms/admin
    │   └── cms-sdk/         @mini-cms/sdk
    └── apps/
        ├── playground-api/    NestJS 11 host mẫu
        └── playground-admin/  Vite + Vue 3 host mẫu (admin + trang render public)
```

Tên scope `@mini-cms/*` dùng tạm trong workspace; đổi khi publish registry (v2).

## 2. Đồ thị phụ thuộc

```mermaid
graph LR
  contracts["@mini-cms/contracts<br/>types + Zod + locale helpers"]
  core["@mini-cms/core<br/>NestJS module"]
  schema["@mini-cms/schema<br/>Prisma + SQL"]
  admin["@mini-cms/admin<br/>Vue editors"]
  sdk["@mini-cms/sdk<br/>client + renderer"]
  papi["playground-api"]
  padmin["playground-admin"]
  core --> contracts
  admin --> contracts
  sdk --> contracts
  papi --> core
  papi --> schema
  padmin --> admin
  padmin --> sdk
```

Quy tắc: `contracts` **không** phụ thuộc NestJS/Vue/Prisma (chỉ `zod`). `admin` và `sdk` không phụ thuộc `core`.

## 3. `@mini-cms/contracts`

| Thành phần | Nội dung |
|---|---|
| `types/` | `LocalizedText<L>`, `CmsPageStatus`, `CmsPage`, `CmsBlock`, `CmsContent`, `PublicCmsPage`, `PublicCmsBlock`, `PublicCmsContent`, `CmsAuditLog`, `ApiSuccessResponse`, `ApiErrorResponse`, `PaginationMeta`, `ListData`, `CmsRegistryResponse` |
| `errors.ts` | `CMS_ERROR_CODES` (bảng §4 của [API-Mini-Product-CMS](../05-API/API-Mini-Product-CMS.md)) + map HTTP status |
| `locale.ts` | `createLocaleHelpers(locales, defaultLocale)` → `{ text(max?), flexible(max?), optional(max?), html() }` trả Zod schema; `pickText(value, locale, fallback)`; `parseLocalizedText(raw)` / `serializeLocalizedText(v)` (BR-15) |
| `safe-href.ts` | `safeHref()` / `optionalSafeHref()` — chặn `javascript:`, `data:`, `vbscript:` |
| `presets/` | `coreContentTypes`, `coreBlockTypes` (FR-07) — **định nghĩa thuần** (không phụ thuộc framework) |
| `define.ts` | `defineContentType()`, `defineBlockType()`, `defineCmsRegistry()` |

```ts
export interface ContentTypeDefinition<TType extends string = string> {
  type: TType
  label: LocalizedLabel
  schema: (t: LocaleHelpers) => z.ZodType
  htmlFields?: string[]     // path dạng 'answer' | 'items.*.html' → sanitize server
  mediaFields?: string[]    // path chứa object key → resolve URL public
}

export interface BlockTypeDefinition<TType extends string = string> {
  type: TType
  label: LocalizedLabel
  allowedContentTypes: string[]
  maxContents?: number
}
```

`defineCmsRegistry({ contentTypes, blockTypes })` kiểm tra lúc khởi tạo: trùng `type` → throw; block tham chiếu content type không tồn tại → throw (fail-fast, test được).

## 4. `@mini-cms/core` (NestJS)

### 4.1 Cấu hình

```ts
CmsModule.forRoot({
  routePrefix: 'api/v1',                       // tuỳ chọn
  locales: ['vi', 'en'], defaultLocale: 'vi',
  pages: { mode: 'fixed', fixedSlugs: ['trang-chu', 'footer'] },   // hoặc { mode: 'dynamic' }
  registry: defineCmsRegistry({
    contentTypes: [...coreContentTypes, ticketBox],
    blockTypes: [...coreBlockTypes, footerTrust],
  }),
  iconKeys: ['music', 'shield'],               // tuỳ chọn (BR-08)
  scopeResolver: (page) => page.slug === 'chinh-sach-bao-mat' ? 'privacy' : 'general',  // tuỳ chọn, mặc định 'general'
  prisma: { useExisting: PrismaService },      // client có delegate cmsPage/cmsBlock/cmsContent/cmsAuditLog
  auth: { useClass: MusicaCmsAuthAdapter },
  storage: { useFactory: (cfg) => new S3StorageAdapter({...}), inject: [ConfigService] },
  cache: { useValue: new InMemoryCacheAdapter() },            // tuỳ chọn, mặc định InMemory
  imageProcessor: { useValue: new SharpImageProcessor() },    // tuỳ chọn
  media: { presets: DEFAULT_MEDIA_PRESETS, allowedMimeTypes: [...], maxBytes: 10 * 1024 * 1024, keyPrefix: 'cms' },
  preview: { secret: process.env.CMS_PREVIEW_SECRET!, audience: 'cms-preview', ttlSeconds: 3600 },
  sanitize: { allowedTags?: string[], allowedAttributes?: Record<string, string[]> },
  envelope: true,
})
```

Có thêm `CmsModule.forRootAsync({ imports, inject, useFactory })`. Options được validate bằng Zod lúc boot → sai thì throw `CmsConfigError` (VD secret < 32 ký tự, `defaultLocale` không thuộc `locales`, `fixedSlugs` sai regex).

### 4.2 Adapter interface

```ts
export interface CmsActor { id: string; roles?: string[] }
export type CmsPermission = 'read' | 'manage' | 'publish'

export interface CmsAuthAdapter {
  resolveActor(req: unknown): Promise<CmsActor | null>
  can(actor: CmsActor, permission: CmsPermission, ctx: { scope: string; pageId?: string }): Promise<boolean> | boolean
  resolveActorNames?(ids: string[]): Promise<Record<string, string>>
}

export interface CmsStorageAdapter {
  createUploadUrl(i: { key: string; contentType: string; expiresIn: number }): Promise<{ url: string; headers?: Record<string, string> }>
  getObject(key: string): Promise<{ body: Buffer; contentType: string; size: number } | null>
  putObject(i: { key: string; body: Buffer; contentType: string }): Promise<void>
  deleteObject(key: string): Promise<void>
  getPublicUrl(key: string): string
  createReadUrl(key: string, expiresIn: number): Promise<string>
}

export interface CmsCacheAdapter {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>
  del(keys: string[]): Promise<void>
}

export interface CmsImageProcessor {
  resize(i: { body: Buffer; width: number; height: number; fit: 'cover' | 'contain' | 'inside' }): Promise<{ body: Buffer; contentType: 'image/webp'; width: number; height: number }>
}
```

Adapter có sẵn (sub-path export để không kéo dependency khi không dùng):

| Import | Adapter | Peer dependency |
|---|---|---|
| `@mini-cms/core/storage/s3` | `S3StorageAdapter` (AWS S3, MinIO, Supabase S3, R2) | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` |
| `@mini-cms/core/storage/memory` | `InMemoryStorageAdapter` (test/playground) | — |
| `@mini-cms/core/cache/redis` | `RedisCacheAdapter` | `ioredis` |
| `@mini-cms/core/cache/memory` | `InMemoryCacheAdapter` (LRU 500 key) | — |
| `@mini-cms/core/image/sharp` | `SharpImageProcessor` | `sharp` |

Lỗi cache **không bao giờ** làm hỏng request (log warn `CMS_CACHE_*_FAILED`, coi như miss) — giữ hành vi Musica.

### 4.3 Thành phần nội bộ

```
cms-core/src/
├── cms.module.ts                 forRoot / forRootAsync, RouterModule prefix
├── config/                       options schema (Zod), tokens (CMS_OPTIONS, CMS_PRISMA, CMS_AUTH, …)
├── http/                         CmsAuthGuard, @CmsRequire(permission), CmsResponseInterceptor, CmsExceptionFilter, CmsHttpException, Zod validation pipe
├── registry/                     CmsRegistryService (validate content, JSON Schema qua z.toJSONSchema, html/media field path)
├── pages/                        AdminPagesController, PagesService, slug.util, fixed-pages.seeder
├── blocks/                       AdminBlocksController, BlocksService
├── contents/                     AdminContentsController, ContentsService
├── media/                        AdminMediaController, MediaService, presets
├── public/                       PublicPagesController, PublicPagesService, page-tree.builder
├── preview/                      PreviewTokenService (jsonwebtoken HS256)
├── audit/                        AuditLogService (ghi trong tx), diff.util
├── cache/                        CmsCacheService (key `${prefix}page:${slug}`)
├── sanitize/                     HtmlSanitizer (dompurify + jsdom), strip presigned params
└── reorder/                      reorder.util (BR-09)
```

DTO dùng **Zod** (từ `contracts`) thay class-validator → một nguồn validation cho cả server và admin form. Không dùng `@nestjs/swagger` decorator ở v1; xuất OpenAPI bằng `buildCmsOpenApi()` từ Zod (backlog nếu cần).

### 4.4 Luồng ghi content

```mermaid
sequenceDiagram
    participant A as Admin UI
    participant C as AdminContentsController
    participant G as CmsAuthGuard
    participant S as ContentsService
    participant R as CmsRegistryService
    participant H as HtmlSanitizer
    participant DB as Prisma (tx)
    participant K as CmsCacheService
    A->>C: POST /admin/cms/blocks/:blockId/contents
    C->>G: resolveActor + can('manage', scope của trang)
    G-->>C: OK / 401 / 403
    C->>S: create(blockId, dto, actor)
    S->>DB: tìm block + page
    S->>R: assertAllowed(blockType, contentType)
    S->>R: parse(contentType, payload) (Zod + fallback locale)
    S->>H: sanitize htmlFields, strip presigned query
    S->>DB: $transaction [insert content, insert audit_log]
    S->>K: del(page:slug)
    S-->>A: 201 content
```

### 4.5 Luồng public + cache

```mermaid
sequenceDiagram
    participant V as Visitor / SSR
    participant P as PublicPagesController
    participant K as Cache
    participant B as PageTreeBuilder
    participant DB as Prisma
    V->>P: GET /cms/pages/:slug
    P->>K: get(page:slug)
    alt hit
      K-->>P: PublicCmsPage
    else miss
      P->>DB: page published + blocks visible + contents (1 query include, orderBy)
      P->>B: map localized text, resolve media url, refresh <img src> trong html
      P->>K: set(page:slug, ttl 300)
    end
    P-->>V: 200 + Cache-Control
```

### 4.6 Máy trạng thái trang

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> published: publish
    published --> draft: unpublish
    draft --> archived: archive
    published --> archived: archive
    archived --> published: publish
    draft --> [*]: delete
    archived --> [*]: delete
```

## 5. `@mini-cms/schema`

`prisma/cms.prisma` (4 model, không relation User), `sql/0001_cms_init.sql`, `scripts/check-compat.ts`, test so sánh với snapshot model CMS trích từ Musica (`fixtures/musica-cms-models.prisma`, copy tĩnh — không đọc repo Musica lúc test). Chi tiết: [DB-Mini-Product-CMS](../06-Database/DB-Mini-Product-CMS.md).

## 6. `@mini-cms/admin` (Vue 3)

### 6.1 Cách dùng

```ts
app.use(createCmsAdmin({
  apiBaseUrl: '/api/v1',
  fetcher: (input, init) => fetch(input, { ...init, credentials: 'include' }),   // host gắn auth header
  editors: { ...coreEditors, ticket_box: TicketBoxEditor },                        // contentType → component
  richText: tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl' }),            // hoặc tiptapAdapter()
  i18n: { locale: 'vi', messages: { … } },                                         // nhãn UI admin
}))
```

Component xuất ra (host tự gắn router/layout):

| Component | Chức năng |
|---|---|
| `CmsPageList` | Bảng trang: lọc status, tìm kiếm, phân trang, tạo/xoá (ẩn khi mode=fixed) |
| `CmsPageEditor` | Thông tin trang + SEO, danh sách block kéo-thả, bật/tắt hiển thị/nổi bật, publish/unpublish/archive, nút preview |
| `CmsBlockDialog` | Thêm/sửa block (chọn blockType từ registry) |
| `CmsContentList` / `CmsContentDialog` | Danh sách content kéo-thả; dialog dùng editor đăng ký, nếu không có → `CmsSchemaForm` |
| `CmsSchemaForm` | Form generic dựng từ JSON Schema (string, localized text, html, media, array, enum, boolean) |
| `CmsLocalizedInput` / `CmsLocalizedRichText` | Tab theo `locales` |
| `CmsRichTextEditor` | Bọc `RichTextEditorAdapter` |
| `CmsImageField` | Presign → PUT → confirm → preview |
| `CmsIconPicker` | Chọn từ `iconKeys` |
| `CmsAuditLogPanel` | Lịch sử chỉnh sửa có diff |

Editor có sẵn (`coreEditors`): heading, rich_text, image, cta_button, faq_item, step_card, stat, tag_list, hero_title, section_intro — chuyển từ `musica-admin/src/views/admin/cms/components/editors/` và bỏ phụ thuộc Musica.

### 6.2 Rich text adapter

```ts
export interface RichTextEditorAdapter {
  name: string
  component: Component      // props: modelValue: string, placeholder?, disabled?, onImageUpload?: (file: File) => Promise<string>
}
```

`tinymceAdapter({ baseUrl, licenseKey, plugins?, toolbar?, contentStyle? })`: tải script từ `baseUrl` (host copy `node_modules/tinymce` ra thư mục public — playground có script `copy-tinymce`), singleton loader (giữ logic `tinymce-loader.ts` Musica), paste giữ định dạng, upload ảnh qua `onImageUpload` → `CmsImageField` flow preset `content`. **Không** có URL CDN mặc định.

### 6.3 Style

Không UI kit. Class tiền tố `cms-`, biến CSS `--cms-color-primary`, `--cms-color-border`, `--cms-radius`, `--cms-font-size-base`, `--cms-space-*`… định nghĩa trong `@mini-cms/admin/style.css`. Kéo-thả dùng `vuedraggable` hoặc HTML5 native (chốt khi lập Plan — ưu tiên ít dependency). Data fetching bằng composable nội bộ (không bắt host dùng vue-query/pinia).

## 7. `@mini-cms/sdk`

```ts
const cms = createCmsClient({ baseUrl: 'https://api.example.com/api/v1', fetch })
const page = await cms.getPage('trang-chu')                 // PublicCmsPage | null (404 → null)
const preview = await cms.getPreview('trang-chu', token)
pickText(block.label, 'en', 'vi')
```

Sub-path `@mini-cms/sdk/vue`: `<CmsBlockRenderer :blocks :components="{ hero_banner: HeroBlock }" :locale fallback-component?>`; block không có component → render `fallback` hoặc bỏ qua (dev mode `console.warn`). Composable `useCmsPage(slug)`. Helper `sanitizeForRender(html)` (DOMPurify phía client, phòng thủ 2 lớp).

## 8. Bảo mật

| Rủi ro | Biện pháp |
|---|---|
| XSS qua rich text | Sanitize server (DOMPurify allowlist) + client renderer sanitize lại |
| Link `javascript:` | `safeHref` cho **mọi** field href (Musica mới áp cho footer/social) |
| Preview secret yếu | Bắt buộc ≥ 32 ký tự, không fallback |
| Path traversal object key | Key do server sinh (`${prefix}/${preset}/${uuid}.${ext}`), regex kiểm tra ở preview/confirm |
| Upload file độc | Allowlist MIME + kiểm tra magic bytes khi confirm; SVG sanitize |
| IDOR block/content | Mọi thao tác resolve page cha → kiểm tra `can()` với scope của trang |
| Lộ lỗi nội bộ | Exception filter trả `CMS_INTERNAL_ERROR`, log chi tiết server-side |
| DoS payload lớn | Giới hạn body JSON 1 MB cho route admin CMS (cấu hình `maxBodyBytes`) |

## 9. Đường nâng cấp (không làm ở v1)

- v2: Musica chuyển sang dùng package (adapter auth/storage Musica, registry Musica giữ các loại riêng), Blog, taxonomy chung, publish registry.
- v3: `siteId` multi-tenant / headless SaaS.

Xem [Backlog-Mini-Product-CMS](../13-Backlogs/Backlog-Mini-Product-CMS.md).
