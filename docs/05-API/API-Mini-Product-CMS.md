---
title: API — Mini Product CMS v1
type: api
status: Draft — chờ PO duyệt
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[SRS-Mini-Product-CMS](../02-SRS/SRS-Mini-Product-CMS.md)"
  - "[DB-Mini-Product-CMS](../06-Database/DB-Mini-Product-CMS.md)"
---

# API — Mini Product CMS v1

> Đường dẫn **giống Musica** (`/admin/cms/...`, `/cms/pages/...`). Host có thể đặt thêm prefix (VD `/api/v1`) qua `routePrefix` → core đăng ký bằng `RouterModule`.
> Endpoint đánh dấu 🆕 là **bổ sung** so với Musica (không phá tương thích).

## 1. Envelope (giống `@musica/contracts`)

Core bật sẵn `CmsResponseInterceptor` + `CmsExceptionFilter` cho các controller của CMS (host có thể tắt bằng `envelope: false` để dùng envelope của mình).

```json
// Thành công
{ "success": true, "statusCode": 200, "data": { }, "meta": { }, "requestId": "req_…", "timestamp": "2026-11-28T03:00:00.000Z" }

// Lỗi
{ "success": false, "statusCode": 400, "error": { "code": "CMS_CONTENT_SCHEMA_INVALID", "message": "…", "details": ["html.en: Required"] }, "requestId": "req_…", "timestamp": "…" }
```

Danh sách có `meta.pagination = { page, pageSize, totalItems, totalPages, hasNextPage, hasPrevPage }`, `data = { items: [...] }`.

`requestId`: lấy từ header `x-request-id` nếu có, không thì sinh mới.

## 2. API map

```
🌐 ADMIN (cần actor — CmsAuthAdapter)
├── GET    /admin/cms/registry                          read     🆕
├── GET    /admin/cms/pages                             read
├── GET    /admin/cms/pages/:id                         read
├── GET    /admin/cms/pages/:id/audit-logs              read
├── POST   /admin/cms/pages                             manage   (403 nếu mode=fixed)
├── PATCH  /admin/cms/pages/:id                         manage
├── DELETE /admin/cms/pages/:id                         manage   (403 nếu mode=fixed)
├── POST   /admin/cms/pages/:id/publish                 publish
├── POST   /admin/cms/pages/:id/unpublish               publish
├── POST   /admin/cms/pages/:id/archive                 publish  🆕
├── POST   /admin/cms/pages/:id/preview-token           manage
├── POST   /admin/cms/pages/:pageId/blocks              manage
├── PATCH  /admin/cms/blocks/:id                        manage
├── DELETE /admin/cms/blocks/:id                        manage
├── PUT    /admin/cms/pages/:pageId/blocks/reorder      manage
├── POST   /admin/cms/blocks/:blockId/contents          manage
├── PATCH  /admin/cms/contents/:id                      manage
├── DELETE /admin/cms/contents/:id                      manage
├── PUT    /admin/cms/blocks/:blockId/contents/reorder  manage
├── POST   /admin/cms/media/presign                     manage
├── POST   /admin/cms/media/confirm                     manage
└── GET    /admin/cms/media/preview-url                 read

🌐 PUBLIC (không cần actor)
├── GET    /cms/pages/:slug
└── GET    /cms/pages/:slug/preview?token=…
```

Không có actor → `401 CMS_UNAUTHENTICATED`. Có actor nhưng `can()` trả false → `403 CMS_FORBIDDEN`.

## 3. Chi tiết

### 3.1 `GET /admin/cms/registry` 🆕

```json
// 200
{
  "success": true, "statusCode": 200,
  "data": {
    "locales": ["vi", "en"], "defaultLocale": "vi",
    "pageMode": "fixed", "fixedSlugs": ["trang-chu", "footer"],
    "iconKeys": ["music", "shield"],
    "mediaPresets": { "banner": { "width": 1920, "height": 600, "fit": "cover" } },
    "blockTypes": [ { "type": "faq_list", "label": { "vi": "Danh sách FAQ", "en": "FAQ list" }, "allowedContentTypes": ["section_intro", "faq_item"] } ],
    "contentTypes": [ { "type": "faq_item", "label": { "vi": "Câu hỏi", "en": "FAQ item" }, "htmlFields": ["answer"], "mediaFields": [], "jsonSchema": { "type": "object", "properties": { } } } ]
  }
}
```

### 3.2 `GET /admin/cms/pages?page=1&limit=20&status=draft&search=trang`

`limit` 1–100 (mặc định 20); `status` ∈ draft|published|archived; `search` khớp `slug` hoặc `title` (ILIKE).

```json
// 200
{ "success": true, "statusCode": 200,
  "data": { "items": [ { "id": "6b1e…", "slug": "trang-chu", "title": { "vi": "Trang chủ", "en": "Home" }, "status": "draft", "updatedAt": "2026-11-28T03:00:00.000Z", "updatedBy": "a1b2…", "blockCount": 7 } ] },
  "meta": { "pagination": { "page": 1, "pageSize": 20, "totalItems": 1, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false } } }
// 400 CMS_VALIDATION_FAILED (limit=0)
```

### 3.3 `GET /admin/cms/pages/:id`

Trả trang + toàn bộ block (kể cả ẩn) + content, sắp theo `displayOrder`; ảnh kèm `previewUrl` (signed, TTL 10 phút).

```json
// 200
{ "success": true, "statusCode": 200, "data": {
  "id": "6b1e…", "slug": "trang-chu", "title": { "vi": "Trang chủ", "en": "Home" },
  "metaDescription": { "vi": "…", "en": "…" }, "ogImageKey": null, "ogImagePreviewUrl": null,
  "status": "draft", "createdAt": "…", "updatedAt": "…", "createdBy": "…", "updatedBy": "…",
  "blocks": [ { "id": "b1…", "blockKey": "hero", "blockType": "hero_banner", "label": { "vi": "Banner", "en": "Banner" },
    "icon": null, "groupKeys": [], "displayOrder": 0, "isVisible": true, "isFeatured": false,
    "contents": [ { "id": "c1…", "contentType": "heading", "content": { "text": { "vi": "Xin chào", "en": "Hello" } }, "displayOrder": 0 } ] } ] } }
// 404 CMS_PAGE_NOT_FOUND
```

### 3.4 `POST /admin/cms/pages`

```json
// Request
{ "title": { "vi": "Giới thiệu", "en": "About" }, "slug": "gioi-thieu", "metaDescription": { "vi": "…", "en": "…" }, "ogImageKey": null }
```

Để tương thích Musica, `title`/`metaDescription` chấp nhận **cả chuỗi** (áp cho mọi locale) **hoặc** object đa ngôn ngữ. `title` mỗi locale 1–450 ký tự; `metaDescription` ≤ 650; `slug` ≤ 200 (BR-01).

```json
// 201 → data = page như 3.3 (blocks: [])
// 400 CMS_VALIDATION_FAILED | 403 CMS_PAGE_FIXED | 409 CMS_SLUG_TAKEN
```

### 3.5 `PATCH /admin/cms/pages/:id`

Body: tập con của 3.4. `200` → page. Lỗi: `404 CMS_PAGE_NOT_FOUND`, `403 CMS_PAGE_FIXED` (đổi slug trang cố định), `409 CMS_SLUG_TAKEN`.

### 3.6 `DELETE /admin/cms/pages/:id`

`200 { data: { id } }`. Lỗi: `404`, `403 CMS_PAGE_FIXED`, `409 CMS_PAGE_MUST_UNPUBLISH_FIRST`.

### 3.7 `POST /admin/cms/pages/:id/publish | unpublish | archive`

| Action | Từ trạng thái | Sang | Lỗi khi sai trạng thái |
|---|---|---|---|
| publish | draft, archived | published | `409 CMS_PAGE_INVALID_TRANSITION` nếu đã published |
| unpublish | published | draft | `409 CMS_PAGE_INVALID_TRANSITION` |
| archive | draft, published | archived | `409 CMS_PAGE_INVALID_TRANSITION` nếu đã archived |

`200` → page. Invalidate cache slug.

### 3.8 `POST /admin/cms/pages/:id/preview-token`

```json
// 200
{ "success": true, "statusCode": 200, "data": { "token": "eyJ…", "expiresIn": 3600, "previewPath": "/cms/pages/trang-chu/preview?token=eyJ…" } }
```

### 3.9 `GET /admin/cms/pages/:id/audit-logs?page=1&limit=20&entityType=block`

Trả log của trang **và** block/content thuộc trang, mới nhất trước. Nếu host cấu hình `auth.resolveActorNames` thì mỗi item có `actorName`.

```json
{ "data": { "items": [ { "id": "…", "actorId": "…", "actorName": "Nguyễn A", "entityType": "content", "entityId": "…", "action": "update",
  "diff": { "before": { "text": { "vi": "A", "en": "A" } }, "after": { "text": { "vi": "B", "en": "B" } } }, "createdAt": "…" } ] },
  "meta": { "pagination": { } } }
```

### 3.10 `POST /admin/cms/pages/:pageId/blocks`

```json
// Request
{ "blockKey": "faq", "blockType": "faq_list", "label": { "vi": "Câu hỏi thường gặp", "en": "FAQ" }, "icon": null, "groupKeys": [], "displayOrder": 3, "isVisible": true, "isFeatured": false }
```

`displayOrder` bỏ trống → cuối danh sách. `label` chấp nhận chuỗi hoặc object.

```json
// 201 → block (contents: [])
// 400 CMS_VALIDATION_FAILED | 400 CMS_INVALID_BLOCK_TYPE | 400 CMS_ICON_INVALID | 404 CMS_PAGE_NOT_FOUND | 409 CMS_BLOCK_KEY_TAKEN
```

### 3.11 `PATCH /admin/cms/blocks/:id`

Body: `blockKey?`, `label?`, `icon?`, `groupKeys?`, `isVisible?`, `isFeatured?` (không đổi `blockType`). Lỗi: `404 CMS_BLOCK_NOT_FOUND`, `409 CMS_BLOCK_KEY_TAKEN`, `400 CMS_ICON_INVALID`.

### 3.12 `DELETE /admin/cms/blocks/:id`

`200 { data: { id } }` (cascade content). `404 CMS_BLOCK_NOT_FOUND`.

### 3.13 `PUT /admin/cms/pages/:pageId/blocks/reorder` và `PUT /admin/cms/blocks/:blockId/contents/reorder`

```json
// Request
{ "order": ["b3…", "b1…", "b2…"] }
// 200 → { data: { items: [ { "id": "b3…", "displayOrder": 0 }, … ] } }
// 400 CMS_REORDER_MISMATCH (thiếu/thừa/trùng id) | 404 CMS_PAGE_NOT_FOUND / CMS_BLOCK_NOT_FOUND
```

### 3.14 `POST /admin/cms/blocks/:blockId/contents`

```json
// Request
{ "contentType": "faq_item", "content": { "question": { "vi": "Hỏi?", "en": "Q?" }, "answer": { "vi": "<p>Đáp</p>", "en": "<p>A</p>" } }, "displayOrder": 0 }
```

Xử lý: kiểm tra content type được phép → Zod parse (áp transform fallback) → sanitize các `htmlFields` → bỏ query string presigned khỏi `src` ảnh → lưu.

```json
// 201 → content
// 400 CMS_CONTENT_TYPE_NOT_ALLOWED | 400 CMS_CONTENT_SCHEMA_INVALID (details) | 404 CMS_BLOCK_NOT_FOUND
```

### 3.15 `PATCH /admin/cms/contents/:id`

Body: `{ "content": { … } }` — **thay toàn bộ** payload, validate lại như 3.14. Lỗi: `404 CMS_CONTENT_NOT_FOUND`, `400 CMS_CONTENT_SCHEMA_INVALID`.

### 3.16 `DELETE /admin/cms/contents/:id` → `200 { data: { id } }` | `404 CMS_CONTENT_NOT_FOUND`

### 3.17 Media

```json
// POST /admin/cms/media/presign
{ "fileName": "banner.png", "contentType": "image/png", "preset": "banner" }
// 200
{ "data": { "objectKey": "cms/banner/2f9c….png", "uploadUrl": "https://…", "expiresIn": 600, "headers": { "Content-Type": "image/png" } } }
// 400 CMS_MEDIA_TYPE_NOT_ALLOWED | 400 CMS_MEDIA_PRESET_INVALID | 502 CMS_MEDIA_PRESIGN_FAILED

// POST /admin/cms/media/confirm
{ "objectKey": "cms/banner/2f9c….png", "preset": "banner" }
// 200 → { "data": { "objectKey": "cms/banner/2f9c….webp", "width": 1920, "height": 600 } }
// 404 CMS_MEDIA_NOT_FOUND | 413 CMS_MEDIA_TOO_LARGE | 502 CMS_MEDIA_RESIZE_UPLOAD_FAILED

// GET /admin/cms/media/preview-url?objectKey=cms/banner/2f9c….webp
// 200 → { "data": { "url": "https://…", "expiresIn": 600 } }
// 400 CMS_MEDIA_KEY_INVALID (không khớp ^cms\/[a-z0-9-]+\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$)
```

Resize: có `imageProcessor` → resize theo preset rồi ghi đè thành `.webp` (trừ SVG/GIF giữ nguyên); không có `imageProcessor` → giữ nguyên file.

### 3.18 `GET /cms/pages/:slug` (public)

Header: `Cache-Control: public, max-age=60, stale-while-revalidate=300`.

```json
// 200
{ "success": true, "statusCode": 200, "data": {
  "slug": "trang-chu", "title": { "vi": "Trang chủ", "en": "Home" }, "metaDescription": null, "ogImageUrl": null,
  "blocks": [ { "blockKey": "hero", "blockType": "hero_banner", "label": { "vi": "Banner", "en": "Banner" }, "icon": null, "groupKeys": [], "isFeatured": false,
    "contents": [ { "contentType": "image", "content": { "key": "cms/banner/….webp", "url": "https://cdn…/cms/banner/….webp", "alt": { "vi": "…", "en": "…" } } } ] } ] } }
// 404 CMS_PAGE_NOT_FOUND (không tồn tại hoặc chưa published)
```

Cấu trúc trùng `PublicCmsPage` của Musica (`build-public-page-tree.ts`), bổ sung field `url` cạnh mọi `mediaFields` 🆕.

### 3.19 `GET /cms/pages/:slug/preview?token=…`

Như 3.18 nhưng bỏ qua `status` và bao gồm block ẩn; không cache; header `Cache-Control: no-store`. `401 CMS_PREVIEW_TOKEN_EXPIRED`.

## 4. Bảng mã lỗi

| Code | HTTP | Khi nào |
|---|---|---|
| CMS_VALIDATION_FAILED | 400 | DTO sai kiểu/độ dài |
| CMS_INVALID_BLOCK_TYPE | 400 | blockType không có trong registry |
| CMS_CONTENT_TYPE_NOT_ALLOWED | 400 | contentType không thuộc allowedContentTypes |
| CMS_CONTENT_SCHEMA_INVALID | 400 | payload không pass Zod |
| CMS_ICON_INVALID | 400 | icon ngoài iconKeys |
| CMS_REORDER_MISMATCH | 400 | mảng order không khớp |
| CMS_MEDIA_TYPE_NOT_ALLOWED | 400 | MIME không cho phép |
| CMS_MEDIA_PRESET_INVALID | 400 | preset không tồn tại |
| CMS_MEDIA_KEY_INVALID | 400 | objectKey sai định dạng |
| CMS_UNAUTHENTICATED | 401 | adapter không trả actor |
| CMS_PREVIEW_TOKEN_EXPIRED | 401 | token sai/hết hạn/không khớp trang |
| CMS_FORBIDDEN | 403 | actor không đủ quyền |
| CMS_PAGE_FIXED | 403 | tạo/xoá/đổi slug khi mode=fixed |
| CMS_PAGE_NOT_FOUND / CMS_BLOCK_NOT_FOUND / CMS_CONTENT_NOT_FOUND / CMS_MEDIA_NOT_FOUND | 404 | không tìm thấy |
| CMS_SLUG_TAKEN / CMS_BLOCK_KEY_TAKEN | 409 | trùng unique |
| CMS_PAGE_MUST_UNPUBLISH_FIRST | 409 | xoá trang đang published |
| CMS_PAGE_INVALID_TRANSITION | 409 | chuyển trạng thái không hợp lệ |
| CMS_BLOCK_CONTENT_LIMIT | 409 | block đã đủ `maxContents` (🆕 bổ sung khi triển khai) |
| CMS_MEDIA_TOO_LARGE | 413 | vượt maxBytes |
| CMS_MEDIA_PRESIGN_FAILED / CMS_MEDIA_RESIZE_UPLOAD_FAILED | 502 | lỗi storage |
| CMS_INTERNAL_ERROR | 500 | lỗi không lường trước (không lộ stack) |

> Mã lỗi phía client (không do server trả): `CMS_NETWORK_ERROR` (body không phải JSON), `CMS_MEDIA_UPLOAD_FAILED` (PUT lên presigned URL thất bại) — do `@mini-cms/admin`/`@mini-cms/sdk` sinh.

## 5. Ghi chú đồng bộ sau triển khai (2026-11-28)

- `GET /admin/cms/pages/:id`: **không** trả `previewUrl` cho từng ảnh trong content (chỉ `ogImagePreviewUrl`). Admin gọi `GET /admin/cms/media/preview-url` khi hiển thị ảnh → tránh N lệnh ký URL mỗi lần mở trang.
- `POST /admin/cms/pages` và các route media/registry/list dùng scope collection `'*'` khi gọi `CmsAuthAdapter.can()`.
- Route id không phải UUID → `404 CMS_*_NOT_FOUND` (kiểm tra trước khi truy vấn Postgres `@db.Uuid`).
- Giới hạn body JSON (2 MB khuyến nghị) do **app host** cấu hình (`app.useBodyParser`), core không can thiệp body parser.

> So với Musica: giữ nguyên `CMS_PREVIEW_TOKEN_EXPIRED` (dùng cho cả token sai/hết hạn/không khớp trang); các mã `*_CREATE_FAILED`/`*_UPDATE_FAILED` gộp vào `CMS_INTERNAL_ERROR`. Khi Musica chuyển sang (v2) cần đối chiếu FE Musica — ghi vào [Backlog-Mini-Product-CMS](../13-Backlogs/Backlog-Mini-Product-CMS.md).
