---
title: Database — Mini Product CMS v1
type: database
status: Draft — chờ PO duyệt
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[SRS-Mini-Product-CMS](../02-SRS/SRS-Mini-Product-CMS.md)"
---

# Database — Mini Product CMS v1

> **Nguyên tắc:** 4 bảng **giống hệt** Musica (`musica-api/prisma/schema.prisma` dòng 1928–2005) về tên bảng, tên cột, kiểu cột, default, index, unique. Khác biệt duy nhất: **không có relation/FK tới `users`** (D4 trong [ADR-0021-Mini-Product-CMS-Reusable-Packages](../04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md)). Musica giữ FK hiện có → không ảnh hưởng.
>
> Không đổi gì trong DB của Musica ở v1.

## 1. ERD

```mermaid
erDiagram
    cms_pages ||--o{ cms_blocks : "page_id (CASCADE)"
    cms_blocks ||--o{ cms_contents : "block_id (CASCADE)"
    cms_audit_logs }o..|| cms_pages : "entity_id (logic, không FK)"
    cms_audit_logs }o..|| cms_blocks : "entity_id (logic, không FK)"
    cms_audit_logs }o..|| cms_contents : "entity_id (logic, không FK)"
```

## 2. Bảng

```
📦 cms_pages
├── Mục đích: Trang nội dung (cố định hoặc động)
├── Cột:
│   ├── id               — UUID, PK, DEFAULT gen_random_uuid() (Prisma @default(uuid()))
│   ├── slug             — TEXT, NOT NULL, UNIQUE
│   ├── title            — TEXT, NOT NULL  (JSON-string đa ngôn ngữ, BR-15)
│   ├── meta_description — TEXT, NULL      (JSON-string đa ngôn ngữ)
│   ├── og_image_key     — TEXT, NULL      (object key trong storage)
│   ├── status           — TEXT, NOT NULL, DEFAULT 'draft'  ('draft'|'published'|'archived', validate ở app)
│   ├── owner_type       — TEXT, NULL      (dự phòng; v1 không dùng)
│   ├── owner_id         — UUID, NULL
│   ├── created_by       — UUID, NOT NULL  (không FK)
│   ├── updated_by       — UUID, NOT NULL  (không FK)
│   ├── created_at       — TIMESTAMPTZ(3), DEFAULT now()
│   └── updated_at       — TIMESTAMPTZ(3), NOT NULL (@updatedAt)
├── Index:
│   ├── cms_pages_slug_key                 — UNIQUE(slug)
│   ├── cms_pages_status_idx               — INDEX(status)
│   └── cms_pages_owner_type_owner_id_idx  — INDEX(owner_type, owner_id)

📦 cms_blocks
├── Mục đích: Khối bố cục trong trang
├── Cột:
│   ├── id            — UUID, PK
│   ├── page_id       — UUID, NOT NULL, FK → cms_pages(id) ON DELETE CASCADE
│   ├── block_key     — TEXT, NOT NULL
│   ├── block_type    — TEXT, NOT NULL   (validate bằng registry)
│   ├── label         — TEXT, NOT NULL   (JSON-string đa ngôn ngữ)
│   ├── icon          — TEXT, NULL
│   ├── group_keys    — TEXT[], NOT NULL, DEFAULT '{}'
│   ├── display_order — INT, NOT NULL, DEFAULT 0
│   ├── is_visible    — BOOLEAN, NOT NULL, DEFAULT true
│   ├── is_featured   — BOOLEAN, NOT NULL, DEFAULT false
│   ├── created_at    — TIMESTAMPTZ(3), DEFAULT now()
│   └── updated_at    — TIMESTAMPTZ(3), NOT NULL
├── Index:
│   ├── cms_blocks_page_id_block_key_key       — UNIQUE(page_id, block_key)
│   ├── cms_blocks_page_id_display_order_idx   — INDEX(page_id, display_order)
│   └── cms_blocks_page_id_is_visible_idx      — INDEX(page_id, is_visible)

📦 cms_contents
├── Mục đích: Phần tử nội dung trong block
├── Cột:
│   ├── id            — UUID, PK
│   ├── block_id      — UUID, NOT NULL, FK → cms_blocks(id) ON DELETE CASCADE
│   ├── content_type  — TEXT, NOT NULL   (validate bằng registry)
│   ├── content       — JSONB, NOT NULL, DEFAULT '{}'
│   ├── display_order — INT, NOT NULL, DEFAULT 0
│   ├── created_at    — TIMESTAMPTZ(3), DEFAULT now()
│   └── updated_at    — TIMESTAMPTZ(3), NOT NULL
├── Index:
│   ├── cms_contents_block_id_display_order_idx — INDEX(block_id, display_order)
│   └── cms_contents_content_type_idx           — INDEX(content_type)

📦 cms_audit_logs
├── Mục đích: Nhật ký chỉnh sửa
├── Cột:
│   ├── id          — UUID, PK
│   ├── actor_id    — UUID, NOT NULL  (không FK)
│   ├── entity_type — TEXT, NOT NULL  ('page'|'block'|'content')
│   ├── entity_id   — UUID, NOT NULL
│   ├── action      — TEXT, NOT NULL  ('create'|'update'|'delete'|'publish'|'unpublish'|'archive'|'reorder')
│   ├── diff        — JSONB, NULL     ({ before?: {...}, after?: {...} } — chỉ các field thay đổi)
│   └── created_at  — TIMESTAMPTZ(3), DEFAULT now()
├── Index:
│   ├── cms_audit_logs_entity_type_entity_id_created_at_idx — INDEX(entity_type, entity_id, created_at DESC)
│   └── cms_audit_logs_actor_id_created_at_idx              — INDEX(actor_id, created_at DESC)
```

> Action `archive` là **giá trị mới** (Musica chưa có endpoint archive). Cột là TEXT nên không cần migrate.

## 3. Dạng JSON `cms_contents.content` (giữ nguyên Musica)

```json
// content_type = "heading"
{ "text": { "vi": "Tiêu đề", "en": "Title" } }

// content_type = "rich_text"
{ "html": { "vi": "<p>…</p>", "en": "<p>…</p>" } }

// content_type = "image"
{ "key": "cms/content/3f2a….webp", "alt": { "vi": "…", "en": "…" } }

// content_type = "cta_button"
{ "label": { "vi": "Bắt đầu", "en": "Start" }, "href": "/register" }
```

Với dự án cấu hình `locales: ['vi','en','ja']` thì mỗi field text có thêm key `ja`. Dữ liệu cũ thiếu key `ja` được đọc qua quy tắc fallback BR-07.

## 4. Phân phối schema (`packages/cms-schema`)

| File | Dùng khi |
|---|---|
| `prisma/cms.prisma` | Host dùng Prisma: copy/nối vào schema của host (hoặc bật `prismaSchemaFolder` nếu Prisma ≥ 6.7 / preview ở 5.x) |
| `sql/0001_cms_init.sql` | Host không dùng Prisma migrate hoặc muốn tạo bảng bằng SQL thuần (Postgres ≥ 13) |
| `scripts/check-compat.ts` | So sánh `cms.prisma` với một schema khác (VD Musica) — báo khác biệt cột/kiểu/index (bỏ qua relation `User`) |

Playground dùng Postgres cục bộ qua `docker-compose.yml` của repo (`postgres:16`, DB `cms_playground`) — **không** kết nối DB Musica (`musica_dev`).

## 5. Ước lượng dung lượng

Giả định một dự án: 50 trang × 20 block × 8 content, content trung bình 2 KB (rich text song ngữ).
- `cms_contents`: 8.000 dòng × ~2,2 KB ≈ **18 MB**.
- `cms_audit_logs`: 200 thay đổi/ngày × ~1,5 KB × 365 ngày ≈ **110 MB/năm** → backlog: job dọn log > 365 ngày.
- Payload public 1 trang: 20 × 8 × 2 KB ≈ 320 KB (chưa gzip) → nằm trong giới hạn cache Redis/in-memory.
