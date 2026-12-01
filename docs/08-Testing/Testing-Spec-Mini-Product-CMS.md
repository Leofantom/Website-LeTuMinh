---
title: Testing Spec — Mini Product CMS v1
type: testing
status: Draft — chờ PO duyệt
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[SRS-Mini-Product-CMS](../02-SRS/SRS-Mini-Product-CMS.md)"
---

# Testing Spec — Mini Product CMS v1

## 1. Chiến lược

| Tầng | Công cụ | Phạm vi | Mục tiêu coverage |
|---|---|---|---|
| Unit | Vitest | contracts (locale helpers, safeHref, define registry), core services với Prisma mock có kiểu, sanitize, reorder, diff, slug | ≥ 80% statements |
| Integration (API) | Vitest + `@nestjs/testing` + supertest + Postgres docker (`cms_test`) | playground-api: toàn bộ endpoint, transaction, cascade, unique | Mọi endpoint ≥ 1 case thành công + mọi mã lỗi ≥ 1 case |
| Component | Vitest + `@vue/test-utils` + jsdom (happy-dom bị loại: DOMPurify chạy sai) | cms-admin editors, SchemaForm, LocalizedInput, ImageField (mock fetch), RichText adapter (mock tinymce global) | ≥ 70% |
| SDK | Vitest | client (mock fetch), renderer, pickText | ≥ 80% |
| Compat | Vitest | `check-compat` với fixture model Musica; snapshot response public so với fixture Musica | Trùng cấu trúc 100% |
| Typecheck | `tsc --noEmit` mọi package | — | 0 lỗi |

Integration test cần Postgres: `docker compose up -d postgres` — nếu không có Docker thì suite integration **skip có thông báo rõ**, không báo PASS giả. Không bao giờ chạy vào DB Musica.

## 2. Test case chính

### 2.1 Contracts

| ID | Case | Kỳ vọng |
|---|---|---|
| CT-01 | `text(10)` với `{vi:'a', en:''}` | Lỗi ở `en` |
| CT-02 | `flexible()` với `{vi:'', en:'B'}` | `{vi:'B', en:'B'}` |
| CT-03 | `flexible()` locales `['vi','en','ja']`, thiếu `ja` | `ja` = giá trị `vi` |
| CT-04 | `parseLocalizedText('Xin chào')` | mọi locale = 'Xin chào' (BR-15) |
| CT-05 | `parseLocalizedText('{"vi":"A","en":"B"}')` | `{vi:'A', en:'B'}` |
| CT-06 | `safeHref` với `javascript:alert(1)`, ` JaVaScRiPt:`, `data:text/html`, `vbscript:` | Lỗi |
| CT-07 | `defineCmsRegistry` trùng content type | throw |
| CT-08 | Block tham chiếu content type không tồn tại | throw |
| CT-09 | Preset `cta_button.href = 'javascript:x'` | Lỗi (sửa lỗ hổng Musica) |

### 2.2 Core — cấu hình

| ID | Case | Kỳ vọng |
|---|---|---|
| CF-01 | `preview.secret` 10 ký tự | `CmsConfigError` lúc boot |
| CF-02 | `defaultLocale: 'fr'`, `locales: ['vi','en']` | `CmsConfigError` |
| CF-03 | mode=fixed, DB trống | Boot xong có đủ trang fixed ở `draft` |
| CF-04 | `routePrefix: 'api/v1'` | Route `/api/v1/cms/pages/:slug` hoạt động |

### 2.3 Core — Pages

| ID | Case | Kỳ vọng |
|---|---|---|
| PG-01 | Tạo trang không slug, title vi "Giới thiệu Công ty" | slug `gioi-thieu-cong-ty` |
| PG-02 | Tạo trùng slug sinh tự động | `gioi-thieu-cong-ty-2` |
| PG-03 | Tạo slug nhập tay trùng | 409 `CMS_SLUG_TAKEN` |
| PG-04 | mode=fixed, POST /pages | 403 `CMS_PAGE_FIXED` |
| PG-05 | mode=fixed, đổi slug trang cố định | 403 `CMS_PAGE_FIXED` |
| PG-06 | Xoá trang published | 409 `CMS_PAGE_MUST_UNPUBLISH_FIRST` |
| PG-07 | publish → publish | 409 `CMS_PAGE_INVALID_TRANSITION` |
| PG-08 | archive → publish | 200, status published |
| PG-09 | Title lưu DB dạng JSON-string | Cột `title` = `'{"vi":"…","en":"…"}'` |
| PG-10 | List `limit=101` | 400 `CMS_VALIDATION_FAILED` |
| PG-11 | Mọi thao tác ghi → có audit log tương ứng với diff | Đúng action/entity |

### 2.4 Core — Blocks & Contents

| ID | Case | Kỳ vọng |
|---|---|---|
| BL-01 | Create block `blockKey = 'Hero Banner'` | 400 (regex áp cho create) |
| BL-02 | Trùng blockKey trong trang | 409 `CMS_BLOCK_KEY_TAKEN` |
| BL-03 | Cùng blockKey ở 2 trang khác nhau | Cho phép |
| BL-04 | blockType không có trong registry | 400 `CMS_INVALID_BLOCK_TYPE` |
| BL-05 | icon ngoài iconKeys | 400 `CMS_ICON_INVALID` |
| BL-06 | Reorder thiếu 1 id / thừa id lạ / trùng id | 400 `CMS_REORDER_MISMATCH` |
| BL-07 | Reorder hợp lệ | display_order 0..n-1, 1 audit `reorder` |
| BL-08 | Xoá block → contents bị cascade | Đếm contents = 0 |
| CO-01 | contentType không được phép trong block | 400 `CMS_CONTENT_TYPE_NOT_ALLOWED` |
| CO-02 | Payload thiếu field | 400 `CMS_CONTENT_SCHEMA_INVALID`, `details` có path |
| CO-03 | rich_text chứa `<script>`, `onerror=`, `<iframe src=javascript:>` | Bị loại bỏ khi lưu |
| CO-04 | rich_text chứa `<img src="…?X-Amz-Signature=…">` | Lưu không còn query presigned |
| CO-05 | Content type custom do host đăng ký | Validate theo schema của host |
| CO-06 | Ghi content → cache trang bị xoá | `cache.del` được gọi với key đúng |
| CO-07 | Lỗi DB giữa transaction | Không có content và không có audit log (rollback) |

### 2.5 Core — Media, Preview, Public, Auth

| ID | Case | Kỳ vọng |
|---|---|---|
| MD-01 | Presign `application/pdf` | 400 `CMS_MEDIA_TYPE_NOT_ALLOWED` |
| MD-02 | Confirm key `../../etc/passwd` | 400 `CMS_MEDIA_KEY_INVALID` |
| MD-03 | Confirm file > maxBytes | 413 `CMS_MEDIA_TOO_LARGE` |
| MD-04 | Confirm PNG có imageProcessor | Key mới `.webp`, đúng width/height preset |
| MD-05 | Confirm file đuôi `.png` nhưng magic bytes không phải ảnh | 400 `CMS_MEDIA_TYPE_NOT_ALLOWED` |
| PV-01 | Token đúng | Trả trang kể cả block ẩn, `Cache-Control: no-store` |
| PV-02 | Token của trang A dùng cho trang B | 401 `CMS_PREVIEW_TOKEN_EXPIRED` |
| PV-03 | Token hết hạn (fake timers) | 401 |
| PB-01 | Trang draft | 404 |
| PB-02 | Trang published | Chỉ block visible, đúng thứ tự, ảnh có `url` |
| PB-03 | Gọi 2 lần | Lần 2 không query DB (cache hit) |
| PB-04 | Cache adapter throw | Vẫn 200 (fallback DB) |
| PB-05 | Snapshot so với fixture response Musica | Trùng cấu trúc (bỏ qua field 🆕 `url`) |
| AU-01 | Không actor | 401 `CMS_UNAUTHENTICATED` |
| AU-02 | Actor chỉ `read` gọi POST | 403 `CMS_FORBIDDEN` |
| AU-03 | Actor `manage` gọi publish | 403 |
| AU-04 | `scopeResolver` trả `privacy`, adapter từ chối scope này | 403 khi sửa block của trang privacy |

### 2.6 Admin & SDK

| ID | Case | Kỳ vọng |
|---|---|---|
| AD-01 | `CmsLocalizedInput` locales 3 ngôn ngữ | Hiện 3 tab, emit đúng object |
| AD-02 | `CmsSchemaForm` từ JSON Schema `faq_item` | Có input question (localized) + rich text answer |
| AD-03 | `CmsContentDialog` dùng editor đăng ký nếu có, fallback SchemaForm nếu không | Đúng component |
| AD-04 | `CmsImageField` flow presign → PUT → confirm | Gọi đúng thứ tự, emit key cuối |
| AD-05 | `tinymceAdapter` không có `baseUrl` | throw khi khởi tạo (không lén dùng CDN) |
| AD-06 | Tinymce loader gọi 2 lần song song | Chỉ chèn 1 `<script>` |
| AD-07 | `CmsPageList` mode fixed | Không hiện nút Tạo/Xoá |
| AD-08 | Lỗi API `CMS_CONTENT_SCHEMA_INVALID` | Hiển thị details theo field |
| SD-01 | `getPage` 404 | `null` |
| SD-02 | `getPage` 500 | throw `CmsApiError` có `code` |
| SD-03 | Renderer block không có component | Bỏ qua + warn (dev) |
| SD-04 | `pickText({vi:'A',en:''}, 'en', 'vi')` | 'A' |

### 2.7 End-to-end thủ công (playground)

1. `docker compose up -d` → `pnpm --filter playground-api dev` → `pnpm --filter playground-admin dev`.
2. Tạo trang → thêm block `hero_banner` → thêm heading, rich text (TinyMCE, dán ảnh), image → kéo-thả đổi thứ tự → preview → publish → mở trang public render bằng `CmsBlockRenderer`.
3. Ghi lại screenshot vào báo cáo TDD.

## 3. Lệnh xác nhận (bằng chứng trước khi báo cáo)

```bash
pnpm -r typecheck
pnpm -r lint
pnpm -r test -- --coverage
pnpm -r build
```
