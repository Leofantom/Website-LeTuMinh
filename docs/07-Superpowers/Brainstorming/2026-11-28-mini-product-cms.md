---
title: Brainstorming — Mini Product CMS (tái sử dụng CMS cho nhiều dự án)
date: 2026-11-28
status: Đã chốt (PO đồng ý theo khuyến nghị 2026-11-28)
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md)"
---

# Brainstorming — Mini Product CMS

## 1. Bối cảnh

CMS của Musica (`musica-api/src/modules/cms`, `musica-admin/src/views/admin/cms`, `musica_client/src/components/cms`) đã có lõi tốt: mô hình `Page → Block → Content`, registry + Zod, draft/publish, preview token, audit log, media presign + resize, sanitize HTML, cache Redis. PO muốn tách thành **dự án riêng `mini-product-CMS/`** (ngang hàng `musica-api`, `musica-admin`, `musica_client`, `musica-obsidion`, `musica-website`) để tái sử dụng tối đa cho các dự án khác, phạm vi trọng tâm: **Block, Content, TinyMCE**.

## 2. Khảo sát hiện trạng (điểm hard-code Musica)

| # | Điểm hard-code | Vị trí trong Musica |
|---|---|---|
| 1 | Danh sách 6 trang cố định | `registry/fixed-pages.registry.ts` |
| 2 | Scope quyền theo slug cứng | `cms-permission-scope.ts` |
| 3 | Enum block/content trong `config/cms-enums.ts`, lẫn loại riêng Musica (`ticket_box`, `payment_badge`, `audience_card`, `footer_*`) | `config/cms-enums.ts` |
| 4 | Song ngữ cứng `{vi, en}` | `content-type.schema.ts`, `bilingual-text.util.ts` |
| 5 | Phụ thuộc guard/permission/`PrismaService`/`User` FK của Musica | 16 file service/controller |
| 6 | Icon whitelist cứng | `registry/icon-preset.registry.ts` |
| 7 | Preview secret có fallback `'dev-cms-preview-secret'` | `cms-preview-token.service.ts` |
| 8 | `CTA_BUTTON.href` không chặn `javascript:` (chỉ footer link chặn) | `content-type.schema.ts` |
| 9 | `CreateBlockDto.blockKey` không validate regex (Update thì có) | `dto/create-block.dto.ts` |
| 10 | TinyMCE tải từ CDN jsdelivr, `license_key: 'gpl'` | `editors/tinymce-loader.ts`, `RichTextEditor.vue` |
| 11 | `packages/contracts` copy tay ở 3 repo và đã lệch nhau | `*/packages/contracts` |

Điểm thuận lợi: `block_type`, `content_type`, `status` là cột `TEXT` (không phải Prisma enum) → thêm/bớt loại block **không cần migrate**.

## 3. Các phương án

| Tiêu chí | A. Fork repo mẫu | **B. Bộ package dùng chung (monorepo riêng)** | C. Headless CMS SaaS multi-tenant |
|---|---|---|---|
| Thời gian v1 | Nhanh nhất | Trung bình | Lâu nhất |
| Bảo trì | Sửa N lần, drift | Sửa 1 lần, nâng version | Sửa 1 lần, deploy 1 lần |
| Thay đổi cấu trúc Musica | Không | **Không (v1)**; v2 thay import | Lớn (migrate dữ liệu sang service mới) |
| Cô lập dữ liệu | Tự nhiên | Tự nhiên (DB-per-project) | Cần tenant filter chặt |
| Rủi ro | Trùng code | Quản lý breaking change | SPOF, chi phí vận hành |

Mốc so sánh ngoài: headless CMS open-source TS (Payload, Directus). Lợi thế của bản tự làm: song ngữ, phân quyền Content Editor, audit log, bộ editor đã quen tay đội vận hành, schema tương thích Musica.

## 4. Quyết định đã chốt (PO 2026-11-28 — "Đồng ý theo khuyến nghị")

1. **Phương án B**, mô hình **mỗi dự án một DB** (chưa có `siteId`).
2. **Tương thích 100% schema & JSON với Musica** (tên bảng, cột, dạng JSON song ngữ) để Musica chuyển sang sau mà không migrate.
3. **Blog ngoài phạm vi v1** → backlog v2.
4. **Rich text editor qua adapter**: TinyMCE là mặc định (self-host, không CDN), có thể thay Tiptap. Ghi rõ rủi ro GPL.
5. **`cms-admin` không phụ thuộc UI kit** — style bằng CSS variables, host override.
6. **Storage/Cache bằng interface** + adapter có sẵn: S3-compatible, InMemory (storage); Redis, InMemory, Noop (cache).
7. **Phân phối v1 nội bộ trong pnpm workspace**, chưa publish registry.
8. **`git init` repo mới** trong `mini-product-CMS/`; không commit/push khi chưa được PO duyệt.
9. Theo chỉ thị thường trực của PO: **không tạo/chuyển nhánh** (kể cả vault).

Chi tiết: [ADR-0021-Mini-Product-CMS-Reusable-Packages](../../04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md).
