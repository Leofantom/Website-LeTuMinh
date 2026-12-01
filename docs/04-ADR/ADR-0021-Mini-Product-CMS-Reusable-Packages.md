---
title: ADR-0021 — Mini Product CMS dạng bộ package tái sử dụng, tương thích schema Musica
type: adr
status: Accepted
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms](../07-Superpowers/Brainstorming/2026-11-28-mini-product-cms.md)"
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
---

# ADR-0021 — Mini Product CMS dạng bộ package tái sử dụng

## Context

CMS Musica có lõi tái sử dụng được nhưng bị hard-code theo Musica (xem [2026-11-28-mini-product-cms](../07-Superpowers/Brainstorming/2026-11-28-mini-product-cms.md) mục 2). PO muốn dùng lại cho nhiều dự án, hạn chế thay đổi cấu trúc nhất có thể.

## Decision

| # | Quyết định | Lý do |
|---|---|---|
| D1 | Tạo repo độc lập `mini-product-CMS/` là **pnpm monorepo** gồm 5 package (`cms-contracts`, `cms-core`, `cms-schema`, `cms-admin`, `cms-sdk`) + 2 app playground | Sửa 1 nơi, nhiều dự án dùng; playground giúp test e2e độc lập Musica |
| D2 | **DB-per-project**, không có `siteId` ở v1 | Tránh thay đổi cấu trúc lớn nhất; cô lập dữ liệu tự nhiên |
| D3 | **Giữ nguyên** tên bảng `cms_pages`, `cms_blocks`, `cms_contents`, `cms_audit_logs`, tên cột, kiểu cột và dạng JSON song ngữ (`title`/`label`/`meta_description` là JSON-string trong cột TEXT; `content` là JSONB `{ field: { vi, en } }`) | Musica chuyển sang ở v2 mà **không migrate dữ liệu** |
| D4 | Schema fragment của package **không khai báo relation tới `User`** (`created_by`, `updated_by`, `actor_id` là UUID trơn). Code core **không bao giờ** `include` relation user | Dự án host dùng bảng user nào cũng được; Musica giữ FK hiện có vẫn chạy |
| D5 | Mọi điểm hard-code chuyển thành **cấu hình** truyền qua `CmsModule.forRoot(options)`: pages, locales, block/content registry, icon keys, permission scope, media presets, route prefix | Tái sử dụng không cần sửa code core |
| D6 | **Adapter interface** cho Auth, Storage, Cache, Image processing, Rich text editor | Không khoá vào JWT/Supabase/Redis/TinyMCE của Musica |
| D7 | Rich text editor mặc định **TinyMCE self-host** (`tinymce` npm, không CDN) qua `RichTextEditorAdapter`; có thể thay Tiptap | PO yêu cầu TinyMCE; adapter giảm rủi ro license |
| D8 | `cms-admin` **không phụ thuộc UI kit**, style bằng CSS variables tiền tố `--cms-*` | Gắn được vào admin dùng shadcn/reka-ui, Ant Design, Element… |
| D9 | `cms-contracts` là **nguồn kiểu duy nhất** (type + Zod) dùng chung core/admin/sdk | Chặn drift như `packages/contracts` hiện nay |
| D10 | v1 chỉ phân phối nội bộ qua `workspace:*`; publish registry để v2 | Giảm công vận hành ban đầu |
| D11 | Preview token **bắt buộc** cấu hình secret ≥ 32 ký tự, fail-fast khi boot | Sửa lỗ hổng fallback secret của Musica |

## Consequences

**Tích cực:** dự án mới chỉ cần cài package + viết config + component block; Musica không bị đụng ở v1; sửa lỗi bảo mật một lần dùng mọi nơi.

**Tiêu cực / rủi ro:**
- **TinyMCE ≥ 7 dùng giấy phép GPLv2+** (Musica đang `license_key: 'gpl'`). Nếu dự án host là mã nguồn đóng/giao khách hàng → cần license thương mại hoặc dùng adapter Tiptap (MIT). **PO cần xác nhận pháp lý trước khi dùng cho khách hàng ngoài.**
- Prisma của Musica là 5.22 → multi-file schema còn preview (`prismaSchemaFolder`). `cms-schema` cung cấp cả file `.prisma` để copy/nối và file SQL migration thuần.
- NestJS decorator route là tĩnh → route prefix cấu hình được thực hiện qua `RouterModule`, không qua decorator.
- Breaking change của package phải tuân thủ semver ngay từ v1 (`0.x` cho tới khi Musica dùng thật).

## Alternatives rejected

- **Fork repo mẫu:** drift, sửa bug N lần.
- **Headless SaaS multi-tenant:** quá sớm, chi phí vận hành, phải thêm `siteId` vào mọi bảng → để backlog v3 ([Backlog-Mini-Product-CMS](../13-Backlogs/Backlog-Mini-Product-CMS.md)).
- **Dùng Payload/Directus:** mất tương thích dữ liệu Musica và bộ editor đã có.
