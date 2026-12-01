---
title: Plan — Mini Product CMS v1
date: 2026-11-28
status: Đã thực thi 2026-11-28 — chờ PO nghiệm thu
spec: "[2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md)"
repo: mini-product-CMS (mới) — không tạo nhánh, không commit/push khi chưa có lệnh PO
---

# Plan: Mini Product CMS v1

> Spec: [2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md) · [SRS-Mini-Product-CMS](../../02-SRS/SRS-Mini-Product-CMS.md) · [Architecture-Mini-Product-CMS](../../03-Architecture/Architecture-Mini-Product-CMS.md) · [API-Mini-Product-CMS](../../05-API/API-Mini-Product-CMS.md) · [DB-Mini-Product-CMS](../../06-Database/DB-Mini-Product-CMS.md) · [Testing-Spec-Mini-Product-CMS](../../08-Testing/Testing-Spec-Mini-Product-CMS.md)
> Ngày tạo: 2026-11-28
> Tổng ước tính: **~660 phút (~11 giờ)**, 17 task (0–16), 160 subtask

## Quy ước thực thi

- Mỗi subtask = 1 vòng 🔴 RED (viết test, chạy, xác nhận FAIL) → 🟢 GREEN (code tối thiểu, PASS) → 🔵 REFACTOR + `tsc --noEmit`. Ký hiệu trong bảng: **R** = subtask viết test RED, **G** = subtask code GREEN, **S** = setup/không có logic (config, file tĩnh).
- **Không commit** sau mỗi subtask (chỉ thị thường trực của PO: không commit/push khi chưa được phép; không tạo nhánh). Thay vào đó: tick `[x]` + ghi thời gian thực tế trong file này.
- Mã test (VD `CT-01`) tham chiếu [Testing-Spec-Mini-Product-CMS](../../08-Testing/Testing-Spec-Mini-Product-CMS.md).
- Đường dẫn file tính từ `mini-product-CMS/`.
- Phiên bản chốt: Node ≥ 20 (máy: 22.21.1), pnpm 11.1.1, TypeScript ~5.8, Vitest ^4.1, Vite ^6, Vue ^3.5, NestJS ^11, Prisma ^5.22 (khớp Musica), Zod ^4, jsonwebtoken ^9, dompurify ^3 + jsdom, sharp ^0.35 (peer, tuỳ chọn), tinymce ^8.
- Kéo-thả trong admin: **HTML5 native + nút lên/xuống** (không thêm dependency, hỗ trợ bàn phím).
- **Điều kiện tiên quyết:** Docker daemon phải chạy cho test integration (Task 10). Kiểm tra 2026-11-28: CLI Docker 29.1.2 có, nhưng `docker info` không trả về server → PO cần bật Docker Desktop trước Task 10. Nếu không có Docker, suite integration sẽ **skip có thông báo**, và báo cáo sẽ ghi rõ chưa chạy.

## Bảng tổng hợp

| # | Task | Subtask | Ước tính | Ưu tiên | Phụ thuộc |
|---|---|---|---|---|---|
| 0 | Baseline & scaffold repo | 10 | 30p | 🔴 | — |
| 1 | `@mini-cms/contracts` | 16 | 60p | 🔴 | 0 |
| 2 | `@mini-cms/schema` | 6 | 25p | 🔴 | 0 |
| 3 | core: config + HTTP layer | 12 | 45p | 🔴 | 1 |
| 4 | core: registry service | 5 | 20p | 🔴 | 3 |
| 5 | core: pages | 14 | 60p | 🔴 | 2, 4 |
| 6 | core: blocks + contents + audit + sanitize | 16 | 65p | 🔴 | 5 |
| 7 | core: cache | 6 | 20p | 🟡 | 3 |
| 8 | core: media + adapters | 11 | 45p | 🟡 | 3 |
| 9 | core: preview + public | 8 | 35p | 🔴 | 6, 7, 8 |
| 10 | playground-api + integration | 8 | 45p | 🔴 | 9 |
| 11 | `@mini-cms/sdk` | 8 | 30p | 🟡 | 1 |
| 12 | admin: nền tảng (client, input, TinyMCE, ảnh, icon) | 12 | 50p | 🔴 | 1 |
| 13 | admin: editors + màn hình | 14 | 65p | 🔴 | 12 |
| 14 | playground-admin + e2e thủ công | 5 | 25p | 🟡 | 10, 11, 13 |
| 15 | README & sync brain | 3 | 15p | 🟡 | 14 |
| 16 | Xác nhận toàn repo + báo cáo | 6 | 25p | 🔴 | 15 |
| | **Tổng** | **160** | **~660p** | | |

```
[0] ─┬─> [1] ─┬─> [3] ─┬─> [4] ─> [5] ─> [6] ─┐
     │        │        ├─> [7] ───────────────┼─> [9] ─> [10] ─┐
     │        │        └─> [8] ───────────────┘                ├─> [14] ─> [15] ─> [16]
     │        ├─> [11] ────────────────────────────────────────┤
     │        └─> [12] ─> [13] ────────────────────────────────┘
     └─> [2] ─> [5]
```

---

## Task 0: Baseline & scaffold repo (30p)

- [x] 0.1 S Baseline Musica: chạy `musica-api` test module cms (`pnpm vitest run src/modules/cms` hoặc lệnh test hiện có) để ghi nhận hiện trạng — chỉ đọc, không sửa (3p) → log vào báo cáo TDD
- [x] 0.2 S Tạo `mini-product-CMS/`, `git init`, `.gitignore` (node_modules, dist, coverage, .env*), `.editorconfig` (2p)
- [x] 0.3 S `package.json` gốc (private, `packageManager: pnpm@11.1.1`, scripts `build/test/lint/typecheck` chạy `pnpm -r`) + `pnpm-workspace.yaml` (`packages/*`, `apps/*`) (3p)
- [x] 0.4 S `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes: false`, ES2022) (2p)
- [x] 0.5 S `vitest.workspace.ts` + `eslint.config.mjs` (typescript-eslint, vue) + `.prettierrc` (4p)
- [x] 0.6 S `docker-compose.yml` (postgres:16, DB `cms_playground` + `cms_test`, port 54329 để tránh đụng Postgres khác) + `.env.example` (3p)
- [x] 0.7 S Khung 5 package + 2 app: `package.json`, `tsconfig.json`, `src/index.ts` rỗng, `vitest.config.ts` (5p)
- [x] 0.8 R Smoke test `packages/cms-contracts/src/__tests__/smoke.spec.ts` (`expect(1).toBe(1)`) để xác nhận runner (2p)
- [x] 0.9 S `pnpm install` lần đầu (3p)
- [x] 0.10 S Baseline: `pnpm -r typecheck && pnpm -r test` PASS → ghi BASELINE CHECK vào báo cáo TDD (3p)

**Done:** cài đặt thành công, smoke test PASS, typecheck 0 lỗi.

## Task 1: `@mini-cms/contracts` (60p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 1.1 | R | `src/__tests__/locale.spec.ts` — `text()` bắt buộc đủ locale | CT-01 | 3 |
| - [x] 1.2 | G | `src/locale.ts` — `createLocaleHelpers().text()` | CT-01 | 4 |
| - [x] 1.3 | R | thêm test `flexible()` 2 & 3 locale, rỗng hết → lỗi | CT-02, CT-03 | 3 |
| - [x] 1.4 | G | `flexible()`, `optional()`, `html()` | CT-02, CT-03 | 5 |
| - [x] 1.5 | R | `src/__tests__/localized-text.spec.ts` — parse/serialize JSON-string, chuỗi thường, null | CT-04, CT-05 | 3 |
| - [x] 1.6 | G | `src/localized-text.ts` — `parseLocalizedText`, `serializeLocalizedText`, `pickText` | CT-04, CT-05, SD-04 | 4 |
| - [x] 1.7 | R | `src/__tests__/safe-href.spec.ts` — javascript:/data:/vbscript:, hoa thường, khoảng trắng, URL hợp lệ | CT-06 | 3 |
| - [x] 1.8 | G | `src/safe-href.ts` | CT-06 | 3 |
| - [x] 1.9 | R | `src/__tests__/define.spec.ts` — trùng type, block tham chiếu content không tồn tại | CT-07, CT-08 | 3 |
| - [x] 1.10 | G | `src/define.ts` — `defineContentType`, `defineBlockType`, `defineCmsRegistry` | CT-07, CT-08 | 5 |
| - [x] 1.11 | R | `src/presets/__tests__/content-types.spec.ts` — 10 content type lõi: payload hợp lệ pass, `cta_button` javascript: fail, payload mẫu Musica pass | CT-09 | 5 |
| - [x] 1.12 | G | `src/presets/content-types.ts` — chuyển từ `content-type.schema.ts` Musica, dùng locale helpers + safeHref | CT-09 | 5 |
| - [x] 1.13 | R | `src/presets/__tests__/block-types.spec.ts` — 6 block lõi, allowedContentTypes đều tồn tại | — | 2 |
| - [x] 1.14 | G | `src/presets/block-types.ts` | — | 3 |
| - [x] 1.15 | S | `src/types/*.ts` (page, block, content, public, audit, api-response, pagination, registry) + `src/errors.ts` (`CMS_ERROR_CODES` → HTTP) | typecheck | 5 |
| - [x] 1.16 | R+G | `src/__tests__/errors.spec.ts` — mọi mã trong bảng §4 API có HTTP status đúng | — | 4 |

**Done:** test contracts PASS, coverage ≥ 80%, `contracts` chỉ phụ thuộc `zod`.

## Task 2: `@mini-cms/schema` (25p)

- [x] 2.1 S `prisma/cms.prisma` — 4 model đúng [DB-Mini-Product-CMS](../../06-Database/DB-Mini-Product-CMS.md), không relation User (4p)
- [x] 2.2 S `fixtures/musica-cms-models.prisma` — copy tĩnh 4 model từ `musica-api/prisma/schema.prisma` dòng 1928–2005 (2p)
- [x] 2.3 R `src/__tests__/check-compat.spec.ts` — so `cms.prisma` với fixture → 0 khác biệt (bỏ qua relation User); fixture bị sửa 1 cột → báo khác biệt (4p)
- [x] 2.4 G `src/check-compat.ts` + `scripts/check-compat.ts` (parse model/field/attribute bằng regex đơn giản hoặc `@prisma/internals` getDMMF) (7p)
- [x] 2.5 S `sql/0001_cms_init.sql` sinh bằng `prisma migrate diff --from-empty --to-schema-datamodel prisma/cms.prisma --script` (3p)
- [x] 2.6 R+G `src/__tests__/sql-init.spec.ts` — SQL chứa đủ 4 `CREATE TABLE`, 2 FK CASCADE, đủ index tên chuẩn (5p)

**Done:** check-compat PASS với fixture Musica.

## Task 3: core — config + HTTP layer (45p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 3.1 | R | `src/config/__tests__/options.schema.spec.ts` — secret ngắn, defaultLocale sai, fixedSlugs sai regex | CF-01, CF-02 | 4 |
| - [x] 3.2 | G | `src/config/options.schema.ts`, `cms-config.error.ts`, `tokens.ts` | CF-01, CF-02 | 4 |
| - [x] 3.3 | S | `src/adapters/*.interface.ts` — Auth, Storage, Cache, ImageProcessor | typecheck | 3 |
| - [x] 3.4 | R | `src/http/__tests__/cms-http.exception.spec.ts` + `cms-exception.filter.spec.ts` — envelope lỗi, lỗi lạ → `CMS_INTERNAL_ERROR` không lộ stack | — | 4 |
| - [x] 3.5 | G | `src/http/cms-http.exception.ts`, `cms-exception.filter.ts` | — | 4 |
| - [x] 3.6 | R | `src/http/__tests__/cms-response.interceptor.spec.ts` — envelope thành công, requestId từ header/sinh mới, meta pagination | — | 3 |
| - [x] 3.7 | G | `src/http/cms-response.interceptor.ts` | — | 3 |
| - [x] 3.8 | R | ~~Zod pipe~~ → `parseInput()` trong service; kiểm chứng qua e2e `validation lỗi → 400 CMS_VALIDATION_FAILED kèm details` | — | 3 |
| - [x] 3.9 | G | `src/http/zod-validation.pipe.ts` | — | 3 |
| - [x] 3.10 | R | `src/http/__tests__/cms-auth.guard.spec.ts` — không actor 401, thiếu quyền 403, scope từ `scopeResolver` | AU-01..AU-04 | 5 |
| - [x] 3.11 | G | `src/http/cms-auth.guard.ts` + decorator `@CmsRequire()` + `PageScopeResolverService` (resolve page từ pageId/blockId/contentId) | AU-01..AU-04 | 5 |
| - [x] 3.12 | R+G | `src/__tests__/cms.module.spec.ts` — `forRoot`/`forRootAsync` cung cấp token, `routePrefix` qua RouterModule | CF-04 | 4 |

## Task 4: core — registry service (20p)

- [x] 4.1 R `src/registry/__tests__/registry.service.spec.ts` — `assertBlockType`, `assertContentAllowed` (BL-04, CO-01) (4p)
- [x] 4.2 G `src/registry/registry.service.ts` (4p)
- [x] 4.3 R test `parseContent` (Zod + fallback) + lấy `htmlFields`/`mediaFields` theo path có `*` (CO-02, CO-05) (4p)
- [x] 4.4 G `parseContent`, `src/registry/field-path.util.ts` (4p)
- [x] 4.5 R+G `toRegistryResponse()` có JSON Schema (`z.toJSONSchema`) + controller `GET /admin/cms/registry` (`src/registry/admin-registry.controller.ts`) (4p)

## Task 5: core — pages (60p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 5.1 | S | `src/prisma/cms-prisma.types.ts` — kiểu `CmsPrismaClient` (Pick delegate + `$transaction`) + `src/__tests__/helpers/prisma-mock.ts` có kiểu | typecheck | 4 |
| - [x] 5.2 | R | `src/pages/__tests__/slug.util.spec.ts` — bỏ dấu tiếng Việt, hậu tố -2/-3, regex | PG-01, PG-02 | 3 |
| - [x] 5.3 | G | `src/pages/slug.util.ts` | PG-01, PG-02 | 3 |
| - [x] 5.4 | R | `src/pages/__tests__/page-state.spec.ts` — bảng chuyển trạng thái | PG-07, PG-08 | 3 |
| - [x] 5.5 | G | `src/pages/page-state.ts` | PG-07, PG-08 | 3 |
| - [x] 5.6 | R | `src/pages/__tests__/pages.service.create.spec.ts` — title chuỗi/object, lưu JSON-string, slug trùng 409, mode fixed 403 | PG-01..04, PG-09 | 5 |
| - [x] 5.7 | G | `src/pages/pages.service.ts#create` + `src/pages/dto.ts` (Zod) | | 5 |
| - [x] 5.8 | R | test `update` (đổi slug fixed 403, invalidate slug cũ+mới) + `remove` (published 409, fixed 403) | PG-05, PG-06 | 4 |
| - [x] 5.9 | G | `update`, `remove` | | 4 |
| - [x] 5.10 | R | test `list` (phân trang, status, search, blockCount) + `getDetail` (404, sắp thứ tự, previewUrl) | PG-10 | 4 |
| - [x] 5.11 | G | `list`, `getDetail` | | 5 |
| - [x] 5.12 | R+G | `publish`/`unpublish`/`archive` + audit action | PG-07, PG-08, PG-11 | 5 |
| - [x] 5.13 | R+G | `src/pages/fixed-pages.seeder.ts` (`OnApplicationBootstrap`, idempotent) | CF-03 | 4 |
| - [x] 5.14 | G | `src/pages/admin-pages.controller.ts` (8 route + `@CmsRequire`) + test controller wiring | | 4 |

## Task 6: core — blocks + contents + audit + sanitize (65p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 6.1 | R | `src/audit/__tests__/diff.util.spec.ts` — chỉ field thay đổi, deep JSON | PG-11 | 3 |
| - [x] 6.2 | G | `src/audit/diff.util.ts`, `audit-log.service.ts` (nhận `tx`), `list` có `resolveActorNames` | | 5 |
| - [x] 6.3 | R | `src/sanitize/__tests__/html-sanitizer.spec.ts` — script, onerror, iframe javascript:, giữ định dạng paste (span style, table, list), strip presigned query | CO-03, CO-04 | 4 |
| - [x] 6.4 | G | `src/sanitize/html-sanitizer.ts` (port `sanitize-html.util.ts` Musica, allowlist cấu hình) | | 5 |
| - [x] 6.5 | R | `src/reorder/__tests__/reorder.util.spec.ts` — thiếu/thừa/trùng | BL-06 | 3 |
| - [x] 6.6 | G | `src/reorder/reorder.util.ts` | BL-06 | 2 |
| - [x] 6.7 | R | `src/blocks/__tests__/blocks.service.spec.ts` — create (regex blockKey, trùng 409, type sai, icon sai, displayOrder cuối) | BL-01..05 | 5 |
| - [x] 6.8 | G | `src/blocks/blocks.service.ts#create` + `dto.ts` | | 5 |
| - [x] 6.9 | R+G | `update`, `remove` (cascade), `reorder` (tx + 1 audit) | BL-07, BL-08 | 5 |
| - [x] 6.10 | G | `src/blocks/admin-blocks.controller.ts` | | 3 |
| - [x] 6.11 | R | `src/contents/__tests__/contents.service.spec.ts` — create: not allowed, schema invalid details, sanitize, custom type | CO-01..05 | 5 |
| - [x] 6.12 | G | `src/contents/contents.service.ts#create` + `dto.ts` | | 5 |
| - [x] 6.13 | R+G | `update` (thay toàn bộ, validate lại), `remove`, `reorder` | | 5 |
| - [x] 6.14 | R | test rollback: lỗi giữa tx → không content, không audit | CO-07 | 3 |
| - [x] 6.15 | G | đảm bảo mọi ghi dùng `$transaction` (sửa nếu test fail) | CO-07 | 2 |
| - [x] 6.16 | G | `src/contents/admin-contents.controller.ts` + audit-logs route trên pages controller | | 5 |

## Task 7: core — cache (20p)

- [x] 7.1 R `src/cache/__tests__/memory-cache.adapter.spec.ts` — get/set/ttl (fake timers)/del/LRU 500 (3p)
- [x] 7.2 G `src/cache/memory-cache.adapter.ts` (export `@mini-cms/core/cache/memory`) (3p)
- [x] 7.3 R `src/cache/__tests__/cms-cache.service.spec.ts` — key prefix, adapter throw → null + warn (PB-04, CO-06) (3p)
- [x] 7.4 G `src/cache/cms-cache.service.ts`; nối invalidate vào pages/blocks/contents service (4p)
- [x] 7.5 R `src/cache/__tests__/redis-cache.adapter.spec.ts` — mock ioredis có kiểu (3p)
- [x] 7.6 G `src/cache/redis-cache.adapter.ts` (export `@mini-cms/core/cache/redis`, `ioredis` peer optional) (4p)

## Task 8: core — media + adapters (45p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 8.1 | R | `src/storage/__tests__/memory-storage.adapter.spec.ts` | — | 3 |
| - [x] 8.2 | G | `src/storage/memory-storage.adapter.ts` | — | 3 |
| - [x] 8.3 | R | `src/media/__tests__/media-key.util.spec.ts` — sinh key, regex, traversal | MD-02 | 3 |
| - [x] 8.4 | G | `src/media/media-key.util.ts`, `presets.ts` (default = Musica) | MD-02 | 3 |
| - [x] 8.5 | R | `src/media/__tests__/magic-bytes.spec.ts` — jpeg/png/webp/gif/svg, giả mạo | MD-05 | 3 |
| - [x] 8.6 | G | `src/media/magic-bytes.ts` | MD-05 | 3 |
| - [x] 8.7 | R | `src/media/__tests__/media.service.spec.ts` — presign MIME sai, preset sai, confirm quá cỡ, resize → webp, không processor giữ nguyên, SVG sanitize | MD-01, 03, 04 | 5 |
| - [x] 8.8 | G | `src/media/media.service.ts` + `admin-media.controller.ts` | | 6 |
| - [x] 8.9 | R+G | `src/image/sharp-image.processor.ts` + test với ảnh PNG 10×10 tạo bằng sharp (skip nếu sharp không cài) | MD-04 | 5 |
| - [x] 8.10 | R | `src/storage/__tests__/s3-storage.adapter.spec.ts` — mock `S3Client.send` + presigner có kiểu | — | 4 |
| - [x] 8.11 | G | `src/storage/s3-storage.adapter.ts` (export `@mini-cms/core/storage/s3`) | — | 5 |

## Task 9: core — preview + public (35p)

- [x] 9.1 R `src/preview/__tests__/preview-token.service.spec.ts` — issue/verify, sai audience, hết hạn (fake timers), sai trang (PV-02, PV-03) (4p)
- [x] 9.2 G `src/preview/preview-token.service.ts` + route `POST /admin/cms/pages/:id/preview-token` (4p)
- [x] 9.3 R `src/public/__tests__/page-tree.builder.spec.ts` — localized parse, chỉ visible, thứ tự, `url` cạnh mediaFields, refresh `<img src>` (PB-02) (5p)
- [x] 9.4 G `src/public/page-tree.builder.ts` (port `build-public-page-tree.ts`) (5p)
- [x] 9.5 R `src/public/__tests__/public-pages.service.spec.ts` — draft 404, cache hit không query DB, cache lỗi vẫn trả (PB-01, PB-03, PB-04) (4p)
- [x] 9.6 G `src/public/public-pages.service.ts` (1 query include + orderBy) (4p)
- [x] 9.7 R+G `src/public/public-pages.controller.ts` — header `Cache-Control` public / `no-store` preview (PV-01) (4p)
- [x] 9.8 R+G `src/public/__tests__/musica-compat.snapshot.spec.ts` — fixture DB rows kiểu Musica → output trùng `fixtures/musica-public-page.json` (bỏ field `url`) (PB-05) (5p)

## Task 10: playground-api + integration (45p)

- [x] 10.1 S Kiểm tra Docker daemon; `docker compose up -d postgres` (nếu không chạy được → dừng, báo PO) (3p)
- [x] 10.2 S `apps/playground-api/prisma/schema.prisma` = datasource + generator + nội dung `cms.prisma`; script `prisma:sync` nối file; `prisma migrate dev --name init` trên `cms_playground` (5p)
- [x] 10.3 S `src/main.ts`, `app.module.ts` — `CmsModule.forRoot` với `HeaderAuthAdapter` (header `x-demo-actor` + `x-demo-perms`, **chỉ cho playground**), InMemoryStorage hoặc MinIO, InMemoryCache, Sharp (5p)
- [x] 10.4 R `test/helpers/app.ts` + `test/pages.e2e.spec.ts` — CRUD + fixed mode + transition + mã lỗi (6p)
- [x] 10.5 R `test/blocks-contents.e2e.spec.ts` — unique, cascade, reorder, sanitize lưu thật, rollback (6p)
- [x] 10.6 R `test/media-preview-public.e2e.spec.ts` — presign/confirm in-memory, preview token, public cache, `routePrefix` (6p)
- [x] 10.7 G Sửa lỗi phát sinh khi chạy thật với Postgres tới khi toàn bộ e2e PASS (8p)
- [x] 10.8 S Seed demo `prisma/seed.ts` (1 trang, 3 block, đủ loại content) (6p)

## Task 11: `@mini-cms/sdk` (30p)

- [x] 11.1 R `src/__tests__/client.spec.ts` — getPage 200/404 → null/500 → `CmsApiError` (SD-01, SD-02) (4p)
- [x] 11.2 G `src/client.ts`, `src/errors.ts` (4p)
- [x] 11.3 R+G `getPreview`, re-export `pickText` (SD-04) (3p)
- [x] 11.4 R `src/vue/__tests__/CmsBlockRenderer.spec.ts` — map component, block thiếu component → fallback/bỏ qua + warn (SD-03) (4p)
- [x] 11.5 G `src/vue/CmsBlockRenderer.ts` (4p)
- [x] 11.6 R+G `src/vue/useCmsPage.ts` (loading/error/data) (5p)
- [x] 11.7 R+G `src/sanitize-for-render.ts` (DOMPurify client) (3p)
- [x] 11.8 S build (vite library mode, sub-path `./vue`), `exports` map (3p)

## Task 12: admin — nền tảng (50p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 12.1 | R | `src/api/__tests__/cms-admin-api.spec.ts` — gọi đúng URL/method, parse envelope, lỗi → `CmsAdminApiError` có details | AD-08 | 4 |
| - [x] 12.2 | G | `src/api/cms-admin-api.ts` (fetcher do host truyền) | | 5 |
| - [x] 12.3 | G | `src/plugin.ts` — `createCmsAdmin()`, provide/inject options, `useCmsRegistry()` | | 4 |
| - [x] 12.4 | R | `src/components/__tests__/CmsLocalizedInput.spec.ts` — 3 locale → 3 tab | AD-01 | 3 |
| - [x] 12.5 | G | `CmsLocalizedInput.vue` | AD-01 | 4 |
| - [x] 12.6 | R | `src/rich-text/__tests__/tinymce-loader.spec.ts` — singleton, không baseUrl → throw | AD-05, AD-06 | 4 |
| - [x] 12.7 | G | `src/rich-text/tinymce-loader.ts`, `tinymce-adapter.ts` (port Musica, bỏ CDN) | AD-05, AD-06 | 5 |
| - [x] 12.8 | R+G | `CmsRichTextEditor.vue` + `CmsLocalizedRichText.vue` (mock adapter) | | 5 |
| - [x] 12.9 | R | `CmsImageField.spec.ts` — presign → PUT → confirm, lỗi | AD-04 | 4 |
| - [x] 12.10 | G | `CmsImageField.vue` | AD-04 | 5 |
| - [x] 12.11 | R+G | `CmsIconPicker.vue` | | 4 |
| - [x] 12.12 | S | `src/style.css` biến `--cms-*` | | 3 |

## Task 13: admin — editors + màn hình (65p)

| # | Loại | File | Test | Phút |
|---|---|---|---|---|
| - [x] 13.1 | R | `CmsSchemaForm.spec.ts` — dựng form từ JSON Schema `faq_item` | AD-02 | 4 |
| - [x] 13.2 | G | `CmsSchemaForm.vue` (string, localized, html, media, array, enum, boolean) | AD-02 | 6 |
| - [x] 13.3 | R+G | ~~editor SFC riêng~~ → thay bằng `CmsSchemaForm` + `fieldLabels` trong preset (xem Master Spec mục đồng bộ #2) | AD-02 | 5 |
| - [x] 13.4 | R+G | ~~như trên~~ → test form tự sinh cho faq_item/image/step_card/stat/tag_list/number/boolean | AD-02 | 5 |
| - [x] 13.5 | R+G | ~~như trên~~ → ví dụ editor riêng `TestimonialEditor.vue` trong playground-admin | AD-03 | 5 |
| - [x] 13.6 | R | `CmsContentDialog.spec.ts` — editor đăng ký vs fallback SchemaForm, hiển thị lỗi details | AD-03, AD-08 | 4 |
| - [x] 13.7 | G | `CmsContentDialog.vue`, `CmsContentList.vue` (kéo-thả + nút lên/xuống) | | 6 |
| - [x] 13.8 | R+G | `CmsBlockDialog.vue` (chọn blockType từ registry) | | 4 |
| - [x] 13.9 | R | `CmsPageList.spec.ts` — fixed mode ẩn Tạo/Xoá, phân trang, lọc | AD-07 | 4 |
| - [x] 13.10 | G | `CmsPageList.vue` | AD-07 | 5 |
| - [x] 13.11 | R | `CmsPageEditor.spec.ts` — reorder block gọi API, publish/unpublish/archive, nút preview | | 4 |
| - [x] 13.12 | G | `CmsPageEditor.vue` | | 6 |
| - [x] 13.13 | R+G | `CmsAuditLogPanel.vue` | | 4 |
| - [x] 13.14 | S | build library mode + `exports` (`.`, `./style.css`, `./tinymce`) | | 3 |

## Task 14: playground-admin + e2e thủ công (25p)

- [x] 14.1 S Vite + Vue app, router (`/pages`, `/pages/:id`, `/preview/:slug`, `/p/:slug`), proxy `/api` → playground-api (5p)
- [x] 14.2 S Script `copy-tinymce` (copy `node_modules/tinymce` → `public/tinymce`), gắn `predev`/`prebuild` (3p)
- [x] 14.3 S Trang public `/p/:slug` dùng `@mini-cms/sdk/vue` + 6 component block demo (6p)
- [/] 14.4 S Chạy e2e thủ công theo §2.7 Testing Spec, chụp screenshot (8p) — ĐÃ xác nhận qua HTTP: Vite biên dịch mọi SFC (200), TinyMCE self-host phục vụ được, proxy API OK, seed + trang public 4 block. CHƯA bấm UI trên trình duyệt (phiên AI không có công cụ trình duyệt) → **PO kiểm tra**
- [x] 14.5 S Ghi kết quả e2e vào báo cáo TDD (không có screenshot — xem 14.4) (3p)

## Task 15: README & sync brain (15p)

- [x] 15.1 S README gốc + README 5 package (cài đặt, config tối thiểu, adapter, cách đăng ký block/content riêng, lưu ý GPL TinyMCE) (8p)
- [x] 15.2 S Đối chiếu code ↔ Spec; cập nhật tài liệu vault nếu có lệch (ghi rõ thay đổi) (5p)
- [x] 15.3 S Tick toàn bộ Plan, ghi thời gian thực tế (2p)

## Task 16: Xác nhận toàn repo + báo cáo (25p)

- [x] 16.1 S `pnpm -r typecheck` → 0 lỗi (lưu log) (3p)
- [x] 16.2 S `pnpm -r lint` → 0 lỗi (3p)
- [x] 16.3 S `pnpm -r test -- --coverage` → 100% PASS, coverage đạt NFR-02 (lưu log) (5p)
- [x] 16.4 S `pnpm -r build` PASS; báo cáo TDD → `07-Superpowers/TDD/2026-11-28-mini-product-cms-tdd.md` (5p)
- [x] 16.5 S **Thực hiện Code Review BẢN CODE VÀ TEST VỪA HOÀN THÀNH và lưu báo cáo đánh giá vào thư mục `musica-obsidian/docs/obsidian-vault/07-Superpowers/Code-Review/`** (`2026-11-28-mini-product-cms-review.md`, theo [review-checklist.md](../../../../../.agent/rules/review-checklist.md)) — chỉ làm sau khi 16.1–16.4 xanh 100% (6p)
- [x] 16.6 S Retrospective → `07-Superpowers/Retrospective/2026-11-28-mini-product-cms-retro.md`; in `git status` của `mini-product-CMS/` và **DỪNG chờ PO** (không commit/push) (3p)

> Thời gian thực tế: toàn bộ 17 task thực hiện trong 1 phiên 2026-11-28 (chưa đo theo từng subtask). Phát sinh: Docker Desktop tự dừng 1 lần (khởi động lại); heredoc dài trong Bash bị lỗi parse → chuyển sang ghi file bằng công cụ.

---

## Rủi ro thực thi

| Rủi ro | Xử lý |
|---|---|
| Docker daemon không chạy | Dừng trước Task 10, báo PO; không báo PASS giả |
| `sharp` không cài được trên Windows | Test sharp skip có ghi chú; core không phụ thuộc cứng |
| Khác biệt Vitest khi cwd là `c:\` thường (đã gặp ở musica-admin) | Chạy lệnh từ `C:/Users/...` |
| Ước tính 5p/subtask có thể vượt ở Task 10, 13 | Ghi thời gian thực tế, báo PO nếu tổng vượt 30% |
| Tổng khối lượng lớn cho 1 phiên | Có thể chia 3 đợt: (A) Task 0–10 backend, (B) Task 11–14 frontend, (C) Task 15–16 — dừng báo cáo sau mỗi đợt |
