# Hướng dẫn sử dụng Mini Product CMS

Mini Product CMS là bộ package CMS dùng lại cho nhiều dự án. Nội dung được tổ chức theo **Trang → Khối (Block) → Nội dung (Content)**, soạn thảo bằng **TinyMCE**, đa ngôn ngữ, có xuất bản, xem trước, lịch sử chỉnh sửa và upload ảnh tự resize.

Mỗi dự án chỉ cần **cài package + viết một file cấu hình + nối 4 bảng vào database**. Không phải sửa code lõi.

> Tài liệu thiết kế chi tiết (spec, kiến trúc, API, DB, test, quyết định kiến trúc, backlog) nằm trong thư mục [docs/](docs/README.md).

---

## Mục lục

1. [Bộ package gồm những gì](#1-bộ-package-gồm-những-gì)
2. [Chạy thử playground trong 5 phút](#2-chạy-thử-playground-trong-5-phút)
3. [Tích hợp vào dự án mới](#3-tích-hợp-vào-dự-án-mới)
   - [3.1 Database](#31-database)
   - [3.2 Backend NestJS](#32-backend-nestjs)
   - [3.3 Trang quản trị (Vue 3)](#33-trang-quản-trị-vue-3)
   - [3.4 Website hiển thị nội dung](#34-website-hiển-thị-nội-dung)
4. [Tuỳ biến cho từng dự án](#4-tuỳ-biến-cho-từng-dự-án)
5. [Adapter: phân quyền, lưu file, cache, xử lý ảnh](#5-adapter-phân-quyền-lưu-file-cache-xử-lý-ảnh)
6. [Danh sách API](#6-danh-sách-api)
7. [Bảo mật và vận hành](#7-bảo-mật-và-vận-hành)
8. [Tương thích với Musica](#8-tương-thích-với-musica)
9. [Phát triển chính bộ package này](#9-phát-triển-chính-bộ-package-này)
10. [Mã lỗi và cách xử lý](#10-mã-lỗi-và-cách-xử-lý)
11. [Prompt mẫu khi tích hợp vào dự án khác bằng AI agent](#11-prompt-mẫu-khi-tích-hợp-vào-dự-án-khác-bằng-ai-agent)
12. [Dự án khác công nghệ: chạy CMS thành dịch vụ riêng](#12-dự-án-khác-công-nghệ-chạy-cms-thành-dịch-vụ-riêng)

---

## 1. Bộ package gồm những gì

```
CMS_mini/
├── packages/
│   ├── cms-contracts/   @mini-cms/contracts  Kiểu dữ liệu, Zod schema, preset block/content, helper đa ngôn ngữ
│   ├── cms-core/        @mini-cms/core       Module NestJS: API admin + API public
│   ├── cms-schema/      @mini-cms/schema     4 model Prisma + file SQL + công cụ kiểm tra tương thích
│   ├── cms-admin/       @mini-cms/admin      Component Vue 3 cho trang quản trị (TinyMCE qua adapter)
│   └── cms-sdk/         @mini-cms/sdk        Client đọc nội dung + component render block cho website
└── apps/
    ├── playground-api/    NestJS mẫu (chỉ để chạy thử và test)
    └── playground-admin/  Vue mẫu: trang quản trị + trang public (chỉ để chạy thử)
```

| Bạn đang làm phần nào | Dùng package nào |
|---|---|
| Backend (NestJS + Prisma + Postgres) | `@mini-cms/core`, `@mini-cms/schema` |
| Trang quản trị (Vue 3) | `@mini-cms/admin` |
| Website hiển thị (Vue/Nuxt, hoặc framework bất kỳ chỉ cần client) | `@mini-cms/sdk` |
| Cả ba (dùng chung kiểu dữ liệu) | `@mini-cms/contracts` |

**Yêu cầu:** Node ≥ 20, pnpm ≥ 9, PostgreSQL ≥ 13, NestJS 11, Prisma ≥ 5.22, Vue 3.5, Zod ≥ 4.1.

**Mô hình dữ liệu:**

```
Trang (cms_pages)            slug, tiêu đề, SEO, trạng thái nháp / đã xuất bản / lưu trữ
 └── Khối (cms_blocks)       block_key (frontend nhận diện), loại khối, thứ tự, ẩn/hiện, nổi bật
      └── Nội dung (cms_contents)   loại nội dung + dữ liệu JSON, ví dụ { "text": { "vi": "…", "en": "…" } }
Lịch sử (cms_audit_logs)     ai sửa gì, khi nào, thay đổi những gì
```

---

## 2. Chạy thử playground trong 5 phút

Cần có **Docker Desktop** đang chạy (Postgres của playground chạy trong Docker, cổng `54329`, **không** đụng tới DB của dự án khác).

```bash
git clone https://github.com/theminhdayma/CMS_mini.git
cd CMS_mini
pnpm install
pnpm db:up                                    # Postgres (DB cms_playground + cms_test)

cd apps/playground-api
cp ../../.env.example .env                    # chỉnh CMS_PREVIEW_SECRET nếu muốn
pnpm prisma:generate                          # sinh Prisma client từ @mini-cms/schema
pnpm db:migrate                               # tạo 4 bảng CMS
pnpm db:seed                                  # tạo trang demo "trang-chu" (đã xuất bản)
pnpm dev                                      # API: http://localhost:3100

# Mở terminal THỨ 2, đứng ở thư mục chứa CMS_mini
cd CMS_mini/apps/playground-admin
pnpm dev                                      # Giao diện: http://localhost:5176
```

Giữ **cả 2 terminal** mở trong lúc dùng (terminal 1 chạy API, terminal 2 chạy giao diện).

Sau đó mở trình duyệt:

- `http://localhost:5176/admin/pages`: danh sách trang. Bấm **Mở** để biên tập: thêm khối, thêm nội dung, kéo thả sắp xếp, ẩn/hiện, soạn rich text bằng TinyMCE, upload ảnh, **Xem trước**, **Xuất bản**.
- `http://localhost:5176/admin/seo-checker`: trang **Kiểm tra SEO**, chấm điểm SEO cho trang.
- `http://localhost:5176/p/trang-chu`: trang public render bằng `@mini-cms/sdk`, có chuyển ngôn ngữ VI/EN.

**Lần sau chạy lại** (không cần clone, cài, migrate hay seed nữa):

```bash
# Terminal 1 (bật Docker Desktop trước)
cd CMS_mini
pnpm db:up
cd apps/playground-api && pnpm dev

# Terminal 2
cd CMS_mini/apps/playground-admin && pnpm dev
```

**Lỗi thường gặp:**

| Lỗi | Nguyên nhân | Cách xử lý |
|---|---|---|
| `EADDRINUSE ... 3100` hoặc `Port 5176 is in use` | Cổng đang bị chương trình khác (hoặc lần chạy trước) chiếm | Tắt chương trình đó, hoặc đóng terminal cũ đang chạy `pnpm dev` |
| `pnpm db:up` báo không kết nối được Docker | Docker Desktop chưa bật hoặc đang khởi động | Bật Docker Desktop, đợi biểu tượng báo "running" rồi chạy lại |
| Giao diện mở ra nhưng không có dữ liệu | Terminal 1 (API) chưa chạy hoặc đã tắt | Chạy lại `pnpm dev` trong `apps/playground-api` |

> Playground dùng **phân quyền giả lập qua header** `x-demo-actor` và lưu ảnh **trong bộ nhớ** (mất khi tắt server). Hai thứ này **chỉ để demo**. Dự án thật phải thay bằng adapter thật ở [mục 5](#5-adapter-phân-quyền-lưu-file-cache-xử-lý-ảnh).

---

## 3. Tích hợp vào dự án mới

> Mục này dành cho dự án dùng **NestJS + Prisma + PostgreSQL** (backend) và **Vue 3** (trang quản trị). Dự án dùng công nghệ khác (Laravel, Django, Express, Spring, React, MySQL…): xem [mục 12](#12-dự-án-khác-công-nghệ-chạy-cms-thành-dịch-vụ-riêng).

Ở giai đoạn v1, package được dùng **nội bộ** (chưa publish lên npm registry). Dự án mới cài package từ file `.tgz` do repo này đóng gói.

### 3.0 Cài package vào dự án

**Bước 1: Đóng gói** (trong `CMS_mini`, chạy lại mỗi khi CMS có cập nhật):

```bash
pnpm install
pnpm pack:all      # build + đóng gói 5 package vào CMS_mini/release/*.tgz, in sẵn đoạn cấu hình cần dán
```

**Bước 2: Khai báo trong dự án mới** (giả sử `CMS_mini/` nằm cạnh thư mục dự án). Chỉ cần khai báo package dự án dùng, nhưng phần `overrides` phải có **đủ cả 5 dòng**:

```jsonc
// package.json
"dependencies": {
  "@mini-cms/contracts": "file:../CMS_mini/release/mini-cms-contracts-0.1.0.tgz",
  "@mini-cms/core": "file:../CMS_mini/release/mini-cms-core-0.1.0.tgz",       // backend
  "@mini-cms/schema": "file:../CMS_mini/release/mini-cms-schema-0.1.0.tgz",   // backend
  "@mini-cms/admin": "file:../CMS_mini/release/mini-cms-admin-0.1.0.tgz",     // trang quản trị
  "@mini-cms/sdk": "file:../CMS_mini/release/mini-cms-sdk-0.1.0.tgz"          // website
}
```

```yaml
# pnpm-workspace.yaml (tạo mới nếu chưa có) — giúp các package tìm thấy nhau
overrides:
  '@mini-cms/contracts': file:../CMS_mini/release/mini-cms-contracts-0.1.0.tgz
  '@mini-cms/core': file:../CMS_mini/release/mini-cms-core-0.1.0.tgz
  '@mini-cms/schema': file:../CMS_mini/release/mini-cms-schema-0.1.0.tgz
  '@mini-cms/admin': file:../CMS_mini/release/mini-cms-admin-0.1.0.tgz
  '@mini-cms/sdk': file:../CMS_mini/release/mini-cms-sdk-0.1.0.tgz
```

Dự án dùng **npm** thay vì pnpm: đặt các dòng trên vào trường `"overrides"` trong `package.json` (cách này chưa được kiểm tra tự động).

Sau đó chạy `pnpm install`. Đường dẫn `file:` tính từ thư mục chứa `package.json` của dự án; nếu backend nằm sâu hơn (VD `du-an-moi/api/`) thì thêm `../` cho đúng.

> ⚠️ **Không** trỏ `file:` thẳng vào `CMS_mini/packages/...`: các package phụ thuộc nhau bằng `workspace:*`, ra ngoài repo sẽ lỗi `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`. Luôn dùng file `.tgz` từ `pnpm pack:all`.
>
> Kiểm tra việc cài sang dự án khác vẫn chạy: `pnpm verify:install` (đóng gói, cài vào một thư mục trống, import thử cả 5 package).

Ở các mục dưới, package `@mini-cms/*` đã khai báo ở Bước 2; các thư viện khác (`zod`, `sharp`, `tinymce`…) cài bình thường bằng `pnpm add`.

### 3.1 Database

Có 2 cách tạo 4 bảng.

**Cách A: dự án dùng Prisma (khuyến nghị).** Copy nội dung `packages/cms-schema/prisma/cms.prisma` vào cuối `schema.prisma` của dự án, sau đó:

```bash
npx prisma migrate dev --name add_mini_cms
```

**Cách B: SQL thuần.** Chạy file `packages/cms-schema/sql/0001_cms_init.sql` trên Postgres.

Kiểm tra schema của dự án có khớp chuẩn không (nên chạy trong CI):

```bash
npx mini-cms-check-compat prisma/schema.prisma
# ✔ Schema CMS tương thích với @mini-cms/schema
```

Lưu ý:

- **Không có khoá ngoại tới bảng `users`.** Các cột `created_by`, `updated_by`, `actor_id` chỉ là UUID, nên dự án dùng bảng user nào cũng được.
- Cột `id` sinh UUID **phía Prisma** (`@default(uuid())`), giống Musica. Nếu tự `INSERT` bằng SQL thì phải tự truyền `id`.

### 3.2 Backend NestJS

**Bước 1: Cài package**

```bash
# @mini-cms/core, contracts, schema: đã khai báo ở mục 3.0
pnpm add zod
pnpm add sharp                                              # tuỳ chọn: tự resize ảnh
pnpm add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner   # nếu lưu file trên S3/MinIO/Supabase/R2
```

**Bước 2: PrismaService** (nếu dự án chưa có)

```ts
// prisma.service.ts
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() { await this.$connect() }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
```

**Bước 3: Khai báo module CMS**

```ts
// app.module.ts
import { CmsModule } from '@mini-cms/core'
import { RedisCacheAdapter } from '@mini-cms/core/cache/redis'
import { SharpImageProcessor } from '@mini-cms/core/image/sharp'
import { S3StorageAdapter } from '@mini-cms/core/storage/s3'

@Module({
  imports: [
    PrismaModule,
    CmsModule.forRootAsync({
      routePrefix: 'api/v1',                       // → /api/v1/admin/cms/..., /api/v1/cms/pages/:slug
      imports: [PrismaModule, ConfigModule],
      prisma: { useExisting: PrismaService },
      auth: { useClass: MyCmsAuthAdapter },        // xem mục 5.1
      storage: {
        useFactory: (config: ConfigService) =>
          new S3StorageAdapter({
            bucket: config.getOrThrow('CMS_BUCKET'),
            region: config.get('S3_REGION', 'auto'),
            endpoint: config.get('S3_ENDPOINT'),   // bỏ trống nếu dùng AWS S3
            forcePathStyle: true,                  // MinIO / Supabase
            credentials: {
              accessKeyId: config.getOrThrow('S3_ACCESS_KEY'),
              secretAccessKey: config.getOrThrow('S3_SECRET_KEY'),
            },
            publicBaseUrl: config.getOrThrow('CMS_PUBLIC_MEDIA_URL'), // VD https://cdn.example.com/cms-media
          }),
        inject: [ConfigService],
      },
      cache: { useFactory: (redis: Redis) => new RedisCacheAdapter(redis), inject: [REDIS] }, // tuỳ chọn
      imageProcessor: { useValue: new SharpImageProcessor() },                              // tuỳ chọn
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        locales: ['vi', 'en'],
        defaultLocale: 'vi',
        pages: { mode: 'dynamic' },                // hoặc { mode: 'fixed', fixedSlugs: ['trang-chu', 'footer'] }
        preview: { secret: config.getOrThrow('CMS_PREVIEW_SECRET') }, // bắt buộc ≥ 32 ký tự
      }),
    }),
  ],
})
export class AppModule {}
```

Nếu toàn bộ cấu hình là giá trị tĩnh, dùng `CmsModule.forRoot({ ...cấu hình, prisma, auth, storage })` cho gọn.

**Bước 4: Nâng giới hạn body JSON** (rich text có thể lớn hơn mặc định 100 KB của Express)

```ts
// main.ts
const app = await NestFactory.create<NestExpressApplication>(AppModule)
app.useBodyParser('json', { limit: '2mb' })
```

**Toàn bộ tuỳ chọn cấu hình:**

| Tuỳ chọn | Mặc định | Ý nghĩa |
|---|---|---|
| `locales` / `defaultLocale` | `['vi','en']` / `'vi'` | Các ngôn ngữ của nội dung |
| `pages` | `{ mode: 'dynamic' }` | `fixed`: chỉ có các trang khai báo trong `fixedSlugs` (tự tạo khi khởi động), không tạo/xoá được qua API |
| `registry` | 6 block + 10 content lõi | Loại khối và loại nội dung ([mục 4.1](#41-thêm-loại-nội-dung--loại-khối-riêng)) |
| `iconKeys` | không giới hạn | Danh sách icon hợp lệ |
| `scopeResolver` | luôn `'general'` | Gán "vùng quyền" cho từng trang ([mục 4.4](#44-phân-quyền-theo-vùng-scope)) |
| `media.presets` | banner, og, thumbnail, icon, content, cover | Kích thước resize theo vị trí |
| `media.allowedMimeTypes` | jpeg, png, webp, gif, svg | Loại ảnh được phép |
| `media.maxBytes` | 10 MB | Dung lượng tối đa mỗi ảnh |
| `media.keyPrefix` | `cms` | Tiền tố object key trong bucket |
| `preview.secret` | **bắt buộc** | Khoá ký link xem trước (≥ 32 ký tự) |
| `preview.ttlSeconds` | 3600 | Thời hạn link xem trước |
| `cache.ttlSeconds` / `cache.keyPrefix` | 300 / `cms:` | Cache trang public |
| `sanitize.allowedTags` / `allowedAttributes` / `allowedIframeHosts` | giống Musica + YouTube/Vimeo | Danh sách cho phép khi lọc HTML |
| `envelope` | `true` | Bọc response `{ success, statusCode, data, meta, requestId, timestamp }` |
| `routePrefix` | `''` | Tiền tố đường dẫn cho mọi route CMS |

Cấu hình sai sẽ **báo lỗi ngay khi khởi động** (`CmsConfigError`), không để lỗi xuất hiện lúc đang chạy.

### 3.3 Trang quản trị (Vue 3)

```bash
# @mini-cms/admin, contracts: đã khai báo ở mục 3.0
pnpm add tinymce
```

**Self-host TinyMCE** (không dùng CDN): app phải phục vụ thư mục `node_modules/tinymce` tại đường dẫn `/tinymce`. Cách khuyến nghị cho app dùng Vite: copy file `apps/playground-admin/vite-plugins/tinymce-self-host.ts` vào dự án rồi khai báo:

```ts
// vite.config.ts
import { tinymceSelfHost } from './vite-plugins/tinymce-self-host'
export default defineConfig({ plugins: [vue(), tinymceSelfHost()] })
```

Plugin phục vụ TinyMCE thẳng từ `node_modules` khi chạy dev và tự copy vào `dist/tinymce` khi build. Không cần copy vào `public/`, không cần script `predev`, nên ai clone về chỉ cần `pnpm install` là có TinyMCE.

> Không dùng Vite: tự copy `node_modules/tinymce` vào thư mục file tĩnh của app (bỏ các file `.d.ts`) trong bước build. Kiểm tra bằng cách mở `/tinymce/tinymce.min.js`: phải thấy mã JavaScript, không phải trang HTML.

```ts
// main.ts
import { createCmsAdmin, tinymceAdapter } from '@mini-cms/admin'
import '@mini-cms/admin/style.css'

app.use(
  createCmsAdmin({
    apiBaseUrl: '/api/v1',
    // Gắn cơ chế đăng nhập của hệ thống host tại đây (cookie hoặc Bearer token)
    fetcher: (url, init) =>
      fetch(url, { ...init, credentials: 'include', headers: { ...init?.headers, Authorization: `Bearer ${getToken()}` } }),
    richText: tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl' }), // xem lưu ý giấy phép ở mục 7
    uiLocale: 'vi',
  }),
)
```

Đưa component vào router của trang quản trị:

```vue
<!-- PagesView.vue -->
<CmsPageList @open="(id) => router.push(`/admin/cms/${id}`)" />

<!-- PageEditorView.vue -->
<CmsPageEditor
  :page-id="id"
  @back="router.push('/admin/cms')"
  @preview="({ slug, token }) => window.open(`https://website.example.com/${slug}?preview=${token}`)"
/>
```

| Component | Chức năng |
|---|---|
| `CmsPageList` | Danh sách trang (card chuẩn Musica): tìm kiếm, lọc trạng thái, phân trang, tạo/xoá (tự ẩn khi mode `fixed`) |
| `CmsPageEditor` | Cấu trúc trang chuẩn Musica: thông tin trang và SEO, bảng khối có dòng mở rộng nội dung (kéo thả, lên/xuống, ẩn/hiện, nổi bật), tab **Kiểm tra SEO** realtime 13 tiêu chí, xuất bản / huỷ xuất bản / lưu trữ, xem trước, lịch sử |
| `CmsSeoChecker` | Công cụ **Kiểm tra SEO (Sandbox)** 13 tiêu chí CheckSeoVn độc lập (nhập từ khoá, tiêu đề, meta, URL, rich text TinyMCE) |
| `CmsSeoScorePanel` | Panel hiển thị điểm SEO 0–10, nhận xét cảm xúc, danh sách đánh giá chi tiết 3 nhóm và thống kê |
| `CmsBlockDialog`, `CmsContentDialog`, `CmsContentList` | Dùng riêng lẻ nếu muốn tự dựng màn hình (dialog có bộ chuyển `[VI] [EN]` ở header đồng bộ toàn bộ field bên trong) |
| `CmsSchemaForm` | Form tự sinh từ schema của loại nội dung |
| `CmsLocalizedInput`, `CmsLocalizedRichText`, `CmsRichTextEditor`, `CmsImageField`, `CmsIconPicker`, `CmsAuditLogPanel` | Field và panel dùng lại (`CmsLocalizedRichText` có nút phóng to toàn màn hình / `Esc`) |

**Kiểm tra SEO thuần (dùng được ở cả JS/Node qua `@mini-cms/contracts` hoặc `@mini-cms/admin`):**

```ts
import { extractPageSeoInput, scoreSeo } from '@mini-cms/contracts'

const result = scoreSeo({
  mainKeyword: 'hợp đồng điện tử',
  secondaryKeyword: 'chữ ký số',
  title: 'Hợp đồng điện tử là gì? Hướng dẫn ký kết an toàn',
  meta: 'Mô tả SEO chuẩn 30 đến 50 từ...',
  url: 'https://example.com/hop-dong-dien-tu',
  contentHtml: '<h1>...</h1><p>...</p>',
})
// Hoặc trích trực tiếp từ CmsPageDto:
const pageResult = scoreSeo(extractPageSeoInput(page, { locale: 'vi', mainKeyword: 'hợp đồng điện tử', baseUrl: 'https://example.com' }))
```

**Đổi giao diện:** package không phụ thuộc UI kit, mặc định dùng bảng màu và style chuẩn hệ thống CMS Musica (Murisa Design System). Có thể ghi đè biến CSS `--cms-*` cho khớp design system của dự án:

```css
:root {
  --cms-color-primary: #7c3aed;
  --cms-gradient-primary: linear-gradient(135deg, #7c3aed 0%, #6366f1 100%);
  --cms-radius: 10px;
  --cms-font-family: 'Inter', sans-serif;
}
```

### 3.4 Website hiển thị nội dung

```bash
# @mini-cms/sdk, contracts: đã khai báo ở mục 3.0 (không cần lệnh pnpm add)
```

```ts
import { createCmsClient, pickText } from '@mini-cms/sdk'

const cms = createCmsClient({ baseUrl: 'https://api.example.com/api/v1' })
const page = await cms.getPage('trang-chu')          // null nếu không có hoặc chưa xuất bản
const preview = await cms.getPreview('trang-chu', token)
pickText(page.title, 'en', 'vi')                      // lấy tiếng Anh, thiếu thì lấy tiếng Việt
```

Với Vue/Nuxt, mỗi loại khối do dự án tự viết component:

```vue
<script setup lang="ts">
import { CmsBlockRenderer, useCmsPage } from '@mini-cms/sdk/vue'
const { data, loading, error } = useCmsPage(cms, () => route.params.slug as string, {
  previewToken: () => route.query.preview as string | undefined,
})
</script>

<template>
  <CmsBlockRenderer
    v-if="data"
    :blocks="data.blocks"
    :components="{ hero_banner: HeroBlock, faq_list: FaqBlock }"
    :fallback="GenericBlock"
    locale="vi"
    fallback-locale="vi"
  />
</template>
```

Mỗi component khối nhận các props `block`, `locale`, `fallbackLocale`. Xem ví dụ tại `apps/playground-admin/src/blocks/`.

- **HTML rich text:** luôn hiển thị qua `<CmsRichText :html="…" />` (hoặc `sanitizeForRender()`). Server đã lọc khi lưu, client lọc thêm lần nữa để phòng thủ hai lớp.
- **Ảnh:** trong dữ liệu public, cạnh mỗi field ảnh có thêm URL đầy đủ: `key` → `url`, `avatarKey` → `avatarUrl`.

---

## 4. Tuỳ biến cho từng dự án

### 4.1 Thêm loại nội dung / loại khối riêng

Không cần sửa code lõi và không cần migrate DB, vì loại khối/nội dung lưu dạng chuỗi.

```ts
// cms.config.ts (dùng chung cho backend, có thể import cả ở admin)
import { coreBlockTypes, coreContentTypes, defineBlockType, defineCmsRegistry, defineContentType } from '@mini-cms/contracts'
import { z } from 'zod'

const testimonial = defineContentType({
  type: 'testimonial',
  label: { vi: 'Cảm nhận khách hàng', en: 'Testimonial' },
  schema: (t) =>
    z.object({
      quote: t.text(500),                          // bắt buộc đủ mọi ngôn ngữ
      author: z.string().min(1).max(100),
      rating: z.number().int().min(1).max(5),
      avatarKey: z.string().optional(),
    }),
  htmlFields: [],                                  // field HTML cần lọc ở server
  mediaFields: ['avatarKey'],                      // field chứa ảnh → API public trả thêm avatarUrl
  fieldLabels: { quote: { vi: 'Nội dung', en: 'Quote' }, rating: { vi: 'Số sao', en: 'Rating' } },
})

const testimonials = defineBlockType({
  type: 'testimonials',
  label: { vi: 'Cảm nhận', en: 'Testimonials' },
  allowedContentTypes: ['section_intro', 'testimonial'],
  maxContents: 12,
})

export const registry = defineCmsRegistry({
  contentTypes: [...coreContentTypes, testimonial],
  blockTypes: [...coreBlockTypes, testimonials],
})
// rồi truyền vào CmsModule: { registry }
```

Các helper `t` dùng trong `schema` (tự áp theo `locales` của dự án):

| Helper | Ý nghĩa |
|---|---|
| `t.text(max?)` | Văn bản bắt buộc ở mọi ngôn ngữ |
| `t.flexible(max?)` | Thiếu ngôn ngữ nào thì lấy theo ngôn ngữ mặc định |
| `t.optional(max?)` | Có thể bỏ trống |
| `t.html()` | HTML đa ngôn ngữ; nhớ khai báo tên field vào `htmlFields` |
| `t.icon()` | Icon theo cấu hình `iconKeys` |
| `safeHref()` / `optionalSafeHref()` (import từ contracts) | Link, chặn `javascript:`, `data:`, `vbscript:` |

**Có sẵn trong lõi & cấu trúc JSON từng loại:**

- Khối: `hero_banner`, `rich_text_section`, `card_list`, `faq_list`, `cta_banner`, `article`.
- Nội dung (mỗi field text là `{ vi, en, ... }` theo `locales`):
  - `heading`: `{ text }`
  - `rich_text`: `{ html }`
  - `image`: `{ key, alt? }` (API public thêm `url`)
  - `cta_button`: `{ label, href }`
  - `faq_item`: `{ question, answer }` (`answer` là HTML)
  - `step_card`: `{ title, description, icon? }`
  - `stat`: `{ value: string, label }`
  - `tag_list`: `{ items: LocalizedText[] }`
  - `hero_title`: `{ line1, highlight, line2 }`
  - `section_intro`: `{ eyebrow?, title, titleEmphasis?, description }`

### 4.2 Editor riêng trong trang quản trị

Mặc định trang quản trị **tự sinh form** từ schema: chuỗi → ô nhập, số → ô số, mảng → danh sách thêm/xoá, đa ngôn ngữ → tab VI/EN, field ảnh → nút upload. Nếu muốn giao diện riêng cho một loại nội dung:

```ts
createCmsAdmin({ ..., editors: { testimonial: TestimonialEditor } })
```

Component editor nhận các props `modelValue`, `contentType`, `locales` và emit `update:modelValue`. Ví dụ tại `apps/playground-admin/src/TestimonialEditor.vue`.

### 4.3 Đa ngôn ngữ

```ts
useFactory: () => ({ locales: ['vi', 'en', 'ja'], defaultLocale: 'vi', ... })
```

Dữ liệu cũ thiếu `ja` vẫn đọc được: các field `flexible`/`optional` lấy theo ngôn ngữ mặc định, còn website dùng `pickText(value, 'ja', 'vi')`.

### 4.4 Phân quyền theo vùng (scope)

```ts
scopeResolver: (page) => (page.slug.startsWith('chinh-sach') ? 'legal' : 'general')
```

Adapter auth nhận `ctx.scope`. Ví dụ: chỉ nhóm pháp chế được sửa trang `legal`. Các thao tác không gắn với một trang cụ thể (danh sách trang, tạo trang, media, registry) có scope `'*'`.

### 4.5 Trang cố định (giống Musica)

```ts
pages: { mode: 'fixed', fixedSlugs: ['trang-chu', 'san-giao-dich', 'footer'] }
```

Khi khởi động, các trang còn thiếu sẽ được tạo ở trạng thái nháp. API không cho tạo/xoá trang hay đổi slug (trả `403 CMS_PAGE_FIXED`). Trang quản trị tự ẩn nút tạo/xoá.

---

## 5. Adapter: phân quyền, lưu file, cache, xử lý ảnh

### 5.1 Phân quyền (`CmsAuthAdapter`), bắt buộc

```ts
import type { CmsActor, CmsAuthAdapter, CmsPermission, CmsPermissionContext } from '@mini-cms/core'

@Injectable()
export class MyCmsAuthAdapter implements CmsAuthAdapter {
  constructor(@Inject(JwtService) private readonly jwt: JwtService) {}

  /** Đọc người dùng từ request. Trả null → 401. */
  async resolveActor(req: unknown): Promise<CmsActor | null> {
    const header = (req as Request).headers.authorization
    if (!header?.startsWith('Bearer ')) return null
    try {
      const payload = await this.jwt.verifyAsync(header.slice(7))
      return { id: payload.sub, roles: payload.roles }
    } catch {
      return null
    }
  }

  /** read: xem; manage: sửa nội dung, upload; publish: xuất bản, huỷ xuất bản, lưu trữ. */
  can(actor: CmsActor, permission: CmsPermission, ctx: CmsPermissionContext): boolean {
    if (actor.roles?.includes('ADMIN')) return true
    if (actor.roles?.includes('CONTENT_EDITOR')) return permission !== 'publish' && ctx.scope !== 'legal'
    return false
  }

  /** Tuỳ chọn: tên hiển thị trong lịch sử chỉnh sửa. */
  async resolveActorNames(ids: string[]) {
    const users = await this.users.findByIds(ids)
    return Object.fromEntries(users.map((u) => [u.id, u.fullName]))
  }
}
```

> Adapter phải được NestJS khởi tạo bên trong `CmsModule`. Truyền `imports` chứa module cung cấp `JwtService`, và luôn dùng `@Inject(Token)` tường minh.

### 5.2 Lưu file (`CmsStorageAdapter`), bắt buộc

| Adapter | Dùng khi |
|---|---|
| `S3StorageAdapter` (`@mini-cms/core/storage/s3`) | AWS S3, MinIO, Supabase Storage (S3 API), Cloudflare R2 |
| `MemoryStorageAdapter` (`@mini-cms/core/storage/memory`) | Chỉ test/demo |
| Tự viết | Lưu file theo cách khác: implement 6 hàm `createUploadUrl`, `getObject`, `putObject`, `deleteObject`, `getPublicUrl`, `createReadUrl` |

Luồng upload: trình duyệt gọi `presign` → **PUT thẳng file lên bucket** → gọi `confirm`. Server kiểm tra loại ảnh theo nội dung thật (magic bytes), kiểm tra dung lượng, resize thành `.webp` theo preset, và lọc file SVG.

> Bucket cần cấu hình **CORS cho phép `PUT`** từ domain trang quản trị.

### 5.3 Cache (`CmsCacheAdapter`), tuỳ chọn

- Mặc định `MemoryCacheAdapter` (`@mini-cms/core/cache/memory`), phù hợp chạy **một** instance.
- Chạy **nhiều** instance thì dùng `RedisCacheAdapter(redisClient)` (`@mini-cms/core/cache/redis`, tương thích `ioredis`) để khi sửa nội dung, cache ở mọi instance cùng bị xoá.
- `NoopCacheAdapter` (`@mini-cms/core/cache/memory`) để tắt cache.
- Lỗi cache không bao giờ làm hỏng request: hệ thống ghi cảnh báo và đọc thẳng từ DB.

### 5.4 Xử lý ảnh (`CmsImageProcessor`), tuỳ chọn

`SharpImageProcessor` (`@mini-cms/core/image/sharp`, cần cài `sharp`). Không cấu hình thì ảnh được giữ nguyên, không resize.

---

## 6. Danh sách API

Tất cả đường dẫn bên dưới đều có thêm `routePrefix` ở đầu nếu đã cấu hình.

| Method | Đường dẫn | Quyền |
|---|---|---|
| GET | `/admin/cms/registry` | read |
| GET | `/admin/cms/pages?page&limit&status&search` | read |
| GET | `/admin/cms/pages/:id` · `/:id/audit-logs` | read |
| POST | `/admin/cms/pages` | manage |
| PATCH / DELETE | `/admin/cms/pages/:id` | manage |
| POST | `/admin/cms/pages/:id/publish` · `/unpublish` · `/archive` | publish |
| POST | `/admin/cms/pages/:id/preview-token` | manage |
| POST | `/admin/cms/pages/:pageId/blocks` | manage |
| PATCH / DELETE | `/admin/cms/blocks/:id` | manage |
| PUT | `/admin/cms/pages/:pageId/blocks/reorder` | manage |
| POST | `/admin/cms/blocks/:blockId/contents` | manage |
| PATCH / DELETE | `/admin/cms/contents/:id` | manage |
| PUT | `/admin/cms/blocks/:blockId/contents/reorder` | manage |
| POST | `/admin/cms/media/presign` · `/admin/cms/media/confirm` | manage |
| GET | `/admin/cms/media/preview-url?objectKey=` | read |
| GET | `/cms/pages/:slug` | công khai (cache) |
| GET | `/cms/pages/:slug/preview?token=` | công khai (cần token) |

Request/response mẫu chi tiết: [docs/05-API/API-Mini-Product-CMS.md](docs/05-API/API-Mini-Product-CMS.md).

Ngoài API HTTP, có thể gọi service trực tiếp từ code backend: `PagesService`, `BlocksService`, `ContentsService`, `PublicPagesService`, `MediaService`. Xem ví dụ seed tại `apps/playground-api/prisma/seed.ts`. Các service này validate dữ liệu giống hệt API.

---

## 7. Bảo mật và vận hành

| Hạng mục | Việc cần làm |
|---|---|
| **Giấy phép TinyMCE** | TinyMCE ≥ 7 dùng **GPLv2+** (`licenseKey: 'gpl'`). Sản phẩm mã nguồn đóng hoặc giao cho khách hàng cần **license thương mại** của Tiny, hoặc viết adapter khác (VD Tiptap) theo interface `RichTextEditorAdapter`. **Cần bộ phận pháp lý xác nhận trước khi dùng cho khách hàng.** |
| Preview secret | Sinh ngẫu nhiên ≥ 32 ký tự, lưu trong `.env`, không commit lên Git |
| Phân quyền | Không dùng `HeaderAuthAdapter` của playground ở production |
| Lọc HTML | Server lọc mọi `htmlFields`, chỉ cho iframe từ host trong allowlist, chặn link `javascript:`. Client lọc thêm lần nữa |
| Upload | MIME và đuôi file do server quyết định; object key do server sinh (chống path traversal); SVG được lọc |
| Body JSON | Đặt giới hạn (VD 2 MB) ở `main.ts` |
| Lỗi nội bộ | API chỉ trả `CMS_INTERNAL_ERROR`, chi tiết chỉ nằm trong log server |
| Nhiều instance | Dùng `RedisCacheAdapter` |
| Rate limit | Core không tự giới hạn tần suất. Host nên áp dụng, VD `@nestjs/throttler`, nhất là cho `/admin/cms/media/*` và `/cms/pages/:slug/preview` |
| Một CMS mỗi app | `routePrefix` được ghi lên class controller dùng chung, nên mỗi ứng dụng NestJS chỉ khai báo **một** `CmsModule` |
| Lịch sử chỉnh sửa | Khoảng 110 MB/năm cho một dự án cỡ vừa; nên có job dọn log cũ (đang ở backlog) |

---

## 8. Tương thích với Musica

- 4 bảng `cms_pages`, `cms_blocks`, `cms_contents`, `cms_audit_logs` **trùng 100%** với Musica về tên bảng, cột, kiểu dữ liệu và index. Riêng các khoá ngoại tới bảng `User` được bỏ qua khi so sánh. Cách kiểm tra: `pnpm --filter @mini-cms/schema test`.
- Dữ liệu JSON giữ nguyên dạng của Musica: `title`/`label` là chuỗi JSON `{"vi":"…","en":"…"}`, `content` là JSONB.
- Response `GET /cms/pages/:slug` giữ nguyên cấu trúc `PublicCmsPage` của Musica, chỉ thêm field `url` cạnh field ảnh.
- **Ở v1, Musica chưa đổi gì.** Lộ trình chuyển Musica sang dùng package nằm trong backlog: viết adapter auth/storage cho Musica và đăng ký các loại riêng (`ticket_box`, `payment_badge`, `footer_*`…) vào registry.
- Một số điểm **chặt hơn** Musica (sửa lỗi):
  - `cta_button.href` chặn `javascript:`.
  - `blockKey` được kiểm tra định dạng cả khi tạo mới.
  - Preview secret là bắt buộc.
  - Các mã lỗi `*_CREATE_FAILED` gộp thành `CMS_INTERNAL_ERROR`.

---

## 9. Phát triển chính bộ package này

```bash
pnpm install
pnpm db:up              # cần cho test tích hợp (apps/playground-api)
pnpm test               # toàn bộ test: unit + component + tích hợp với Postgres thật
pnpm test:coverage
pnpm typecheck
pnpm lint
pnpm build              # build 5 package ra dist/
```

- Test dùng Vitest. Có thể dùng **fake Prisma trong bộ nhớ** để test service mà không cần DB: `import { createFakeCmsPrisma } from '@mini-cms/core/testing'`. Dự án host cũng dùng được fake này.
- Trên Windows, nên chạy lệnh từ đường dẫn `C:/...` (chữ ổ đĩa viết hoa).
- Quy trình phát triển: Spec → Plan → TDD → Review. Tài liệu thiết kế và báo cáo nằm trong [docs/](docs/README.md); khi thay đổi thiết kế, cập nhật luôn ở đó.

---

## 10. Mã lỗi và cách xử lý

| Mã | HTTP | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|---|
| `CMS_VALIDATION_FAILED` | 400 | Dữ liệu gửi lên sai kiểu hoặc độ dài | Xem `error.details` (dạng `field: lỗi`) |
| `CMS_CONTENT_SCHEMA_INVALID` | 400 | Nội dung không đúng schema của loại nội dung | Xem `details`; kiểm tra đủ mọi ngôn ngữ |
| `CMS_CONTENT_TYPE_NOT_ALLOWED` | 400 | Loại nội dung không thuộc `allowedContentTypes` của khối | Sửa registry hoặc chọn đúng khối |
| `CMS_INVALID_BLOCK_TYPE` | 400 | Loại khối chưa khai báo trong registry | Thêm vào `registry.blockTypes` |
| `CMS_ICON_INVALID` | 400 | Icon ngoài `iconKeys` | Thêm icon vào cấu hình |
| `CMS_REORDER_MISMATCH` | 400 | Danh sách sắp xếp thiếu, thừa hoặc trùng id | Gửi đủ id hiện có |
| `CMS_MEDIA_TYPE_NOT_ALLOWED` / `CMS_MEDIA_TOO_LARGE` | 400 / 413 | Sai loại ảnh hoặc ảnh quá lớn | Đổi file hoặc chỉnh `media.allowedMimeTypes` / `maxBytes` |
| `CMS_UNAUTHENTICATED` | 401 | `resolveActor` trả `null` | Kiểm tra token/cookie ở `fetcher` của trang quản trị |
| `CMS_PREVIEW_TOKEN_EXPIRED` | 401 | Link xem trước sai hoặc hết hạn | Bấm **Xem trước** lại |
| `CMS_FORBIDDEN` | 403 | `can()` trả `false` | Kiểm tra quyền và scope của người dùng |
| `CMS_PAGE_FIXED` | 403 | Tạo/xoá trang hoặc đổi slug khi đang ở mode `fixed` | Thêm slug vào `fixedSlugs` |
| `CMS_*_NOT_FOUND` | 404 | Không tìm thấy, hoặc trang chưa xuất bản (API public) | Kiểm tra id/slug và trạng thái trang |
| `CMS_SLUG_TAKEN` / `CMS_BLOCK_KEY_TAKEN` | 409 | Trùng slug hoặc block key | Đổi giá trị khác |
| `CMS_PAGE_MUST_UNPUBLISH_FIRST` | 409 | Xoá trang đang xuất bản | Huỷ xuất bản hoặc lưu trữ trước |
| `CMS_PAGE_INVALID_TRANSITION` | 409 | Chuyển trạng thái không hợp lệ (VD xuất bản trang đã xuất bản) | Xem trạng thái hiện tại |
| `CMS_BLOCK_CONTENT_LIMIT` | 409 | Khối đã đủ `maxContents` | Xoá bớt nội dung hoặc tăng giới hạn |
| `CMS_MEDIA_PRESIGN_FAILED` / `CMS_MEDIA_RESIZE_UPLOAD_FAILED` | 502 | Lỗi kết nối storage | Kiểm tra credential, bucket, CORS |
| `CMS_INTERNAL_ERROR` | 500 | Lỗi không lường trước | Tra log server theo `requestId` |
| `CmsConfigError` (lúc khởi động) | — | Cấu hình sai (VD secret ngắn) | Đọc thông báo lỗi, sửa cấu hình |

---

## 11. Prompt mẫu khi tích hợp vào dự án khác bằng AI agent

Khi nhờ AI agent (Claude Code, Cursor, Gemini…) tích hợp CMS vào một dự án mới, copy prompt bên dưới vào agent đang mở dự án đó, rồi điền phần trong `[...]`.

**Bộ package tái sử dụng được:**

| Phần | Package | Dự án mới phải tự làm |
|---|---|---|
| 4 bảng DB (Trang → Khối → Nội dung + lịch sử) | `@mini-cms/schema` | Chạy migration |
| API quản trị + API public, xuất bản / xem trước / lưu trữ, cache, lọc HTML, upload và resize ảnh | `@mini-cms/core` | Viết 1 file cấu hình |
| 6 loại khối + 10 loại nội dung lõi | `@mini-cms/contracts` | Thêm loại riêng nếu cần ([mục 4.1](#41-thêm-loại-nội-dung--loại-khối-riêng)) |
| Màn hình quản trị, TinyMCE, form đa ngôn ngữ, upload ảnh, kéo thả | `@mini-cms/admin` | Gắn vào router, chỉnh biến CSS `--cms-*` |
| Đọc nội dung và render khối ra website | `@mini-cms/sdk` | Viết component hiển thị cho từng loại khối |
| Đăng nhập và phân quyền | `CmsAuthAdapter` | **Bắt buộc tự viết** ([mục 5.1](#51-phân-quyền-cmsauthadapter-bắt-buộc)) |
| Nơi lưu file | `S3StorageAdapter` (S3, MinIO, Supabase, R2) | Cấu hình bucket và CORS |

**Bước chuẩn bị:** clone repo về **cạnh** dự án mới rồi build một lần:

```bash
git clone https://github.com/theminhdayma/CMS_mini.git
cd CMS_mini && pnpm install && pnpm pack:all
```

```
projects/
├── CMS_mini/        ← repo CMS
└── du-an-moi/       ← dự án cần gắn CMS (mở AI agent ở đây)
```

**Prompt:**

```text
Tôi muốn tích hợp Mini Product CMS vào dự án này.

Nguồn: https://github.com/theminhdayma/CMS_mini — đã clone ở [../CMS_mini].
(Nếu chưa có thì clone về cạnh dự án này, chạy `pnpm install && pnpm pack:all` trong đó.)
Hãy ĐỌC KỸ file CMS_mini/HUONG-DAN-SU-DUNG.md trước khi làm bất cứ việc gì,
và tham khảo bản đã nối sẵn ở CMS_mini/apps/playground-api và apps/playground-admin.

Thông tin dự án:
- Backend: [NestJS + Prisma + Postgres — thư mục ./backend]
- Trang quản trị: [Vue 3 — thư mục ./admin] / [chưa có]
- Website: [Vue/Nuxt — thư mục ./web]
- Cài package bằng: file .tgz từ `pnpm pack:all` + overrides (mục 3.0 của hướng dẫn)

Cấu hình CMS:
- Ngôn ngữ: [vi, en] — mặc định [vi]
- Kiểu trang: [dynamic: tạo/xoá tự do] / [fixed: chỉ các trang trang-chu, gioi-thieu, footer]
- Loại khối riêng cần thêm: [VD: "Bảng giá" gồm các gói (tên, giá, danh sách tính năng)] / [không]
- Đăng nhập: dự án dùng [JWT Bearer / session cookie], guard ở [đường dẫn file];
  vai trò được sửa nội dung: [EDITOR]; được xuất bản: [ADMIN]
- Lưu ảnh: [S3 / MinIO / Supabase / R2], biến env: [S3_BUCKET, S3_ACCESS_KEY, ...]
- Cache: [memory] / [Redis có sẵn ở ...]
- Route prefix API: [api/v1]

Yêu cầu:
1. Đọc hướng dẫn và code hiện tại, báo cáo kế hoạch tích hợp rồi DỪNG chờ tôi duyệt.
2. Không sửa code trong CMS_mini/packages. Mọi tuỳ biến nằm phía dự án
   (cấu hình, adapter, component hiển thị khối).
3. Viết CmsAuthAdapter dùng đăng nhập thật của dự án, không dùng HeaderAuthAdapter của playground.
4. Thêm 4 bảng CMS vào schema.prisma, migrate, rồi chạy `mini-cms-check-compat` để kiểm tra.
5. Viết component hiển thị cho từng loại khối theo giao diện của dự án.
6. Có test cho adapter và loại khối riêng (dùng createFakeCmsPrisma từ @mini-cms/core/testing).
7. Không commit/push khi tôi chưa duyệt.
```

**Ví dụ đã điền (dự án bán khoá học):**

```text
- Backend: NestJS + Prisma + Postgres — ./api
- Trang quản trị: Vue 3 — ./admin
- Website: Nuxt 3 — ./web
- Ngôn ngữ: vi — mặc định vi
- Kiểu trang: fixed: trang-chu, gioi-thieu, lien-he, footer
- Loại khối riêng: "Danh sách khoá học nổi bật" (tiêu đề, mô tả, ảnh, giá, link)
- Đăng nhập: JWT Bearer, guard ở api/src/auth/jwt.guard.ts; EDITOR sửa, ADMIN xuất bản
- Lưu ảnh: Cloudflare R2, biến env R2_BUCKET, R2_ACCESS_KEY, R2_SECRET_KEY, R2_ENDPOINT
- Cache: memory
```

**Mẹo khi điền prompt:**

- Không có trang quản trị Vue: ghi "chưa có". Agent chỉ tích hợp backend + website, còn nội dung vẫn quản lý được qua API hoặc qua service trong code.
- Website không dùng Vue: `@mini-cms/sdk` (phần `createCmsClient`, `pickText`, `sanitizeForRender`) vẫn dùng được với mọi framework. Chỉ `@mini-cms/sdk/vue` là riêng cho Vue.
- Dự án có quy trình riêng (CLAUDE.md, workflow Spec → Plan → TDD): agent sẽ làm theo quy trình đó. Prompt này chỉ cung cấp thông tin đầu vào.
- Điền càng cụ thể (đường dẫn file guard, tên biến env) thì agent càng ít đoán sai.
- Yêu cầu số 1 (báo kế hoạch rồi dừng) giúp bạn kiểm tra trước khi agent sửa code.
- Dự án dùng mã nguồn đóng hoặc giao cho khách hàng: thêm vào prompt "kiểm tra giấy phép TinyMCE theo mục 7 trước khi dùng".

---

## 12. Dự án khác công nghệ: chạy CMS thành dịch vụ riêng

Mục 3 chỉ dùng được khi dự án là **NestJS + Prisma + PostgreSQL** và **Vue 3**. Dự án dùng công nghệ khác (Laravel, Django, Express, Spring, Next.js/React, MySQL…) vẫn dùng được CMS bằng cách **không nhúng vào code dự án** mà chạy CMS như **một dịch vụ độc lập** bên cạnh.

```
 Dự án (công nghệ bất kỳ)                       Dịch vụ CMS (repo CMS_mini)
 ┌──────────────────────────────┐               ┌──────────────────────────────────────┐
 │ Website ─── GET /cms/pages ──────────────────►│ API CMS    (từ apps/playground-api)   │──► Postgres riêng
 │ Trang admin ── link "Nội dung" ─────────────►│ Admin CMS  (từ apps/playground-admin) │──► S3 / R2 (ảnh)
 │ Hệ thống đăng nhập ── JWT dùng chung ───────►│ (CMS kiểm tra JWT của dự án)          │
 └──────────────────────────────┘               └──────────────────────────────────────┘
```

| | Nhúng vào dự án (mục 3) | Dịch vụ riêng (mục này) |
|---|---|---|
| Công nghệ dự án | NestJS + Prisma + Postgres + Vue 3 | **Bất kỳ** |
| Server | Dùng chung server dự án | Thêm 1 server API + 1 trang admin tĩnh |
| Database | 4 bảng nằm trong DB dự án | 1 database Postgres riêng (nhỏ) |
| Đăng nhập | Adapter đọc thẳng auth của dự án | CMS kiểm tra JWT do dự án cấp |
| Người biên tập | Màn hình CMS nằm trong admin dự án | Màn hình CMS ở địa chỉ riêng (VD `cms.example.com`), admin dự án đặt link sang |

> Trạng thái: hướng dẫn này dựa trên 2 app playground đã chạy thật, nhưng **chưa có dự án nào triển khai theo kiểu dịch vụ riêng**. Gặp chỗ không khớp, hãy ghi lại để cập nhật mục này.

### 12.1 Chuẩn bị dịch vụ CMS

Dùng chính repo `CMS_mini` (hoặc fork) làm dịch vụ. Hai app playground là nền, cần thay các phần **chỉ để demo**:

| File | Đang là (demo) | Thay bằng |
|---|---|---|
| `apps/playground-api/src/app.module.ts` → `auth` | `HeaderAuthAdapter` (tin header `x-demo-actor`, **không an toàn**) | Adapter kiểm tra JWT của dự án (12.2) |
| `app.module.ts` → `storage` | `MemoryStorageAdapter` (mất ảnh khi tắt server) | `S3StorageAdapter` (mục 3.2, 5.2) |
| `app.module.ts` → `registry`, `iconKeys`, `scopeResolver` | Loại khối mẫu trong `cms.config.ts` | Loại khối của dự án (mục 4.1) |
| `apps/playground-api/src/configure-app.ts` → `enableCors({ origin: true })` | Cho mọi domain gọi API | Chỉ domain website + admin: `enableCors({ origin: ['https://example.com', 'https://cms.example.com'], credentials: true })` |
| `apps/playground-api/src/playground-media.controller.ts` | Giả lập upload cho storage bộ nhớ | Bỏ khỏi `controllers` khi đã dùng S3 |
| `apps/playground-admin/src/main.ts` → `fetcher` | Gửi header `x-demo-actor` | Gửi token thật (12.2) |
| `apps/playground-admin/src/pages/PublicPageView.vue`, `src/blocks/*` | Trang public mẫu | Có thể bỏ: website thật nằm ở dự án |

**Biến môi trường** của API (file `apps/playground-api/.env`):

```bash
DATABASE_URL=postgresql://user:pass@db-host:5432/cms      # Postgres riêng cho CMS
CMS_PREVIEW_SECRET=<chuỗi ngẫu nhiên ≥ 32 ký tự>
PORT=3100
# + biến S3/R2 và khoá kiểm tra JWT (12.2)
```

**Tạo bảng** (không chạy `db:seed` trên môi trường thật, đó là dữ liệu demo):

```bash
cd apps/playground-api
pnpm prisma:generate
pnpm db:migrate
```

### 12.2 Nối đăng nhập: CMS kiểm tra JWT của dự án

Người biên tập đăng nhập ở **hệ thống của dự án**. Dự án cấp JWT, CMS chỉ **kiểm tra** JWT đó, không có bảng user riêng.

**Phía dự án** (Laravel, Django… đều làm được): khi đăng nhập, cấp JWT có `sub` (ID người dùng) và `roles` (VD `["CONTENT_EDITOR"]`), ký bằng khoá dùng chung với CMS (HS256) hoặc khoá riêng có public key/JWKS (RS256).

**Phía CMS:** viết adapter theo mẫu [mục 5.1](#51-phân-quyền-cmsauthadapter-bắt-buộc), kiểm tra chữ ký bằng khoá đó (VD dùng thư viện `jose`). `can()` quyết định vai trò nào được sửa, được xuất bản.

**Trang admin CMS lấy token bằng cách nào** (chọn 1):

| Cách | Làm thế nào | Hợp khi |
|---|---|---|
| A. Cookie chung domain | Dự án đặt cookie JWT cho `.example.com` (HttpOnly, Secure). Admin CMS ở `cms.example.com` gọi API với `credentials: 'include'`, adapter đọc token từ cookie | Dự án và CMS cùng domain gốc (khuyến nghị) |
| B. Trang đăng nhập riêng trong admin CMS | Admin CMS có form gọi API đăng nhập của dự án, giữ token trong bộ nhớ, gắn `Authorization: Bearer` trong `fetcher` | Khác domain, hoặc dự án đã có API đăng nhập trả JWT |

```ts
// apps/playground-admin/src/main.ts — cách A
fetcher: (url, init) => fetch(url, { ...init, credentials: 'include' }),
// cách B
fetcher: (url, init) =>
  fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${getToken()}` } }),
```

### 12.3 Website của dự án lấy nội dung

Website gọi **API public** (không cần đăng nhập, có cache):

```
GET https://cms-api.example.com/api/v1/cms/pages/trang-chu
```

```jsonc
{
  "success": true,
  "data": {
    "slug": "trang-chu",
    "title": { "vi": "Trang chủ", "en": "Home" },
    "metaDescription": { "vi": "…", "en": "…" },
    "blocks": [
      {
        "blockKey": "hero",
        "blockType": "hero_banner",
        "contents": [
          { "contentType": "hero_title", "content": { "line1": { "vi": "Xây website", "en": "Build websites" } } },
          { "contentType": "rich_text", "content": { "html": { "vi": "<p>…</p>", "en": "<p>…</p>" } } }
        ]
      }
    ]
  }
}
```

- Trang chưa xuất bản hoặc không tồn tại → `404`.
- Chỉ trả khối **đang hiện**, theo đúng thứ tự đã sắp xếp.
- Text đa ngôn ngữ là object `{ vi, en }`; website tự chọn ngôn ngữ.
- HTML (`rich_text`, câu trả lời FAQ) **đã được lọc** khi lưu; website nên lọc thêm một lần (VD DOMPurify) trước khi chèn vào trang.
- Ảnh: cạnh mỗi field `…Key` có thêm `…Url` đầy đủ.

**Theo công nghệ website:**

| Website | Cách lấy |
|---|---|
| JavaScript/TypeScript (React, Next, Angular, Svelte…) | Dùng `createCmsClient` của `@mini-cms/sdk` (cài theo mục 3.0, không cần Vue), rồi tự viết component cho từng `blockType` |
| PHP, Python, Java… | Gọi HTTP `GET` ở trên, đọc `data.blocks`, render từng `blockType` bằng template của dự án |

Chi tiết từng API: [mục 6](#6-danh-sách-api). Xem trước bản nháp: `GET /api/v1/cms/pages/:slug/preview?token=…` (token lấy từ nút **Xem trước** trong admin).

### 12.4 Chạy trên server

```bash
# API
cd apps/playground-api
pnpm start                       # chạy bằng tsx; nên đặt sau PM2/systemd hoặc đóng gói Docker

# Trang admin: build ra file tĩnh (tự copy TinyMCE vào bản build)
cd apps/playground-admin
pnpm build                       # → apps/playground-admin/dist/
```

Admin gọi API theo đường dẫn tương đối `/api/v1`, nên đặt cả hai **sau cùng một domain** bằng reverse proxy:

```nginx
server {
  server_name cms.example.com;
  root /srv/CMS_mini/apps/playground-admin/dist;
  location /api/ { proxy_pass http://127.0.0.1:3100; }
  location /     { try_files $uri /index.html; }
}
```

Nếu API ở domain khác, sửa `apiBaseUrl` trong `apps/playground-admin/src/main.ts` thành URL đầy đủ và cho domain admin vào CORS.

**Trước khi mở cho người dùng thật**, kiểm tra lại [mục 7](#7-bảo-mật-và-vận-hành): rate limit, CORS bucket, giấy phép TinyMCE.

### 12.5 Prompt mẫu cho dự án khác công nghệ

Copy vào AI agent đang mở **repo CMS_mini** (đã clone), điền phần `[...]`:

```text
Tôi muốn dùng Mini Product CMS (repo này) cho một dự án KHÔNG dùng NestJS/Prisma/Vue,
theo kiểu "dịch vụ riêng". Hãy ĐỌC KỸ HUONG-DAN-SU-DUNG.md, đặc biệt mục 12, 4.1, 5.1, 5.2, 7.

Thông tin dự án:
- Backend dự án: [Laravel 11 / Django / Express / Spring…], đăng nhập bằng [JWT / session]
- Website: [Next.js / Nuxt / Blade / Django template…] — thư mục [./web] (nếu có quyền sửa)
- Domain: website [example.com], dịch vụ CMS dự kiến [cms.example.com]
- Cách admin CMS lấy token: [A. cookie chung domain .example.com / B. form đăng nhập gọi API ...]
- JWT của dự án: thuật toán [HS256 / RS256], khoá ở biến env [JWT_SECRET / JWKS_URL],
  claim ID người dùng [sub], claim vai trò [roles]; vai trò được sửa: [EDITOR], được xuất bản: [ADMIN]
- Ngôn ngữ nội dung: [vi, en]
- Loại khối riêng: [VD: "Bảng giá" gồm các gói (tên, giá, danh sách tính năng)] / [không]
- Lưu ảnh: [S3 / R2 / MinIO], biến env: [...]
- Postgres cho CMS: [đã có / cần dựng bằng Docker]

Yêu cầu:
1. Đọc hướng dẫn và code, báo cáo kế hoạch rồi DỪNG chờ tôi duyệt.
2. Chỉ sửa trong apps/playground-api và apps/playground-admin (theo bảng mục 12.1).
   Không sửa code trong packages/.
3. Viết CmsAuthAdapter kiểm tra JWT của dự án; bỏ HeaderAuthAdapter, MemoryStorageAdapter,
   PlaygroundMediaController; giới hạn CORS theo domain thật.
4. Có test cho adapter (token hợp lệ, hết hạn, sai chữ ký, thiếu vai trò).
5. Nếu tôi có quyền sửa website: viết phần gọi GET /api/v1/cms/pages/:slug và hiển thị từng
   loại khối bằng công nghệ của website.
6. Không commit/push khi tôi chưa duyệt.
```
