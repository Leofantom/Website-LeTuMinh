---
title: Master Spec — Mini Product CMS v1 (Block · Content · TinyMCE)
date: 2026-11-28
status: Đã triển khai — chờ PO nghiệm thu (2026-11-28)
repo: mini-product-CMS (repo mới, ngang hàng musica-api/admin/client/obsidion/website — git init, chưa commit; PO yêu cầu không tạo nhánh)
---

# Master Spec — Mini Product CMS v1

| Thành phần | Tài liệu |
|---|---|
| Brainstorming & quyết định | [2026-11-28-mini-product-cms](../Brainstorming/2026-11-28-mini-product-cms.md) |
| ADR | [ADR-0021-Mini-Product-CMS-Reusable-Packages](../../04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md) |
| Yêu cầu (SRS) | [SRS-Mini-Product-CMS](../../02-SRS/SRS-Mini-Product-CMS.md) |
| Kiến trúc | [Architecture-Mini-Product-CMS](../../03-Architecture/Architecture-Mini-Product-CMS.md) |
| Database | [DB-Mini-Product-CMS](../../06-Database/DB-Mini-Product-CMS.md) |
| API | [API-Mini-Product-CMS](../../05-API/API-Mini-Product-CMS.md) |
| Testing | [Testing-Spec-Mini-Product-CMS](../../08-Testing/Testing-Spec-Mini-Product-CMS.md) |
| Backlog (ngoài phạm vi) | [Backlog-Mini-Product-CMS](../../13-Backlogs/Backlog-Mini-Product-CMS.md) |
| Plan | [2026-11-28-mini-product-cms-plan](../Plans/2026-11-28-mini-product-cms-plan.md) |

## Tóm tắt phạm vi

- Repo mới `mini-product-CMS/` — pnpm monorepo: `@mini-cms/contracts`, `@mini-cms/core` (NestJS), `@mini-cms/schema` (Prisma + SQL), `@mini-cms/admin` (Vue 3 + TinyMCE adapter), `@mini-cms/sdk` (client + renderer) + `playground-api`, `playground-admin`.
- Schema **tương thích 100%** 4 bảng CMS của Musica (không FK `users`). Musica **không bị thay đổi** ở v1.
- Mọi điểm hard-code Musica thành cấu hình/adapter.

## Spec → Plan checklist

```
[ ] Scaffold repo: workspace, tsconfig, vitest, eslint, docker-compose, git init (không commit)
[ ] contracts: locale helpers, safeHref, define registry, presets lõi, types, error codes (TDD)
[ ] schema: cms.prisma, SQL init, check-compat + fixture Musica (TDD)
[ ] core: config + fail-fast validation (TDD)
[ ] core: http layer — guard, interceptor envelope, exception filter, Zod pipe (TDD)
[ ] core: registry service + JSON Schema (TDD)
[ ] core: pages (CRUD, slug, fixed mode + seeder, state machine) (TDD)
[ ] core: blocks + contents + reorder + sanitize + audit trong transaction (TDD)
[ ] core: cache service + adapters memory/redis (TDD)
[ ] core: media service + adapters s3/memory + sharp processor (TDD)
[ ] core: preview token + public pages + page tree builder (TDD)
[ ] playground-api + integration test với Postgres docker
[ ] sdk: client, pickText, CmsBlockRenderer, useCmsPage (TDD)
[ ] admin: api client, LocalizedInput, RichText + tinymce adapter, ImageField, IconPicker (TDD)
[ ] admin: coreEditors, SchemaForm, ContentDialog, BlockDialog, PageList, PageEditor, AuditLogPanel (TDD)
[ ] playground-admin + script copy-tinymce + e2e thủ công
[ ] README từng package + README gốc
[ ] Chạy typecheck / lint / test --coverage / build toàn repo, lưu log
[ ] Báo cáo TDD → 07-Superpowers/TDD/
[ ] Thực hiện Code Review BẢN CODE VÀ TEST VỪA HOÀN THÀNH và lưu báo cáo đánh giá vào thư mục musica-obsidian/docs/obsidian-vault/07-Superpowers/Code-Review/
[ ] Retrospective → 07-Superpowers/Retrospective/
```

> **BẮT BUỘC:** Thực hiện Code Review bản code và test vừa viết sau khi implement và test xong, lưu đánh giá vào thư mục `musica-obsidian/docs/obsidian-vault/07-Superpowers/Code-Review/`.

## Đồng bộ sau triển khai (2026-11-28) — điểm khác Spec ban đầu

| # | Spec ban đầu | Thực tế triển khai | Lý do |
|---|---|---|---|
| 1 | Zod validation pipe ở controller | `parseInput()` gọi **trong service** | Schema phụ thuộc cấu hình runtime (locales); gọi service trực tiếp (seed, job) cũng được validate |
| 2 | 10 editor SFC riêng (`coreEditors`) chuyển từ Musica | **`CmsSchemaForm` tự sinh** từ JSON Schema + `fieldLabels` khai báo trong preset; editor riêng vẫn đăng ký được qua `editors` | Tránh trùng lặp 10 component; mọi content type (kể cả của dự án) có form ngay |
| 3 | Test component với happy-dom | **jsdom**; `sanitizeForRender` thêm cơ chế **fail-closed** | Phát hiện DOMPurify dưới happy-dom trả nguyên HTML chưa lọc → nguy cơ XSS nếu môi trường DOM giả lập |
| 4 | — | Thêm mã lỗi `CMS_BLOCK_CONTENT_LIMIT` (409) | Cần cho `maxContents` của block type |
| 5 | Admin detail trả `previewUrl` từng ảnh | Chỉ `ogImagePreviewUrl`; ảnh content lấy URL khi hiển thị | Giảm số lần ký URL |
| 6 | Sanitize HTML giống Musica | Thêm **allowlist host iframe** (YouTube, Vimeo) + `rel="noopener noreferrer"` cho `target=_blank` | Musica cho iframe bất kỳ host |
| 7 | `maxBodyBytes` trong core | Host tự cấu hình body parser | Core không nên can thiệp body parser của app |
| 8 | Fixture Musica theo dòng 1928–2005 | Trích **theo tên model** | Schema Musica đã đổi (lệch 49 dòng) trong lúc triển khai |
| 9 | Migration playground bằng `migrate dev` | Dùng chính `sql/0001_cms_init.sql` làm migration `0001_init` | Một nguồn SQL duy nhất |

Kết quả: [2026-11-28-mini-product-cms-tdd](../TDD/2026-11-28-mini-product-cms-tdd.md) · [2026-11-28-mini-product-cms-review](../Code-Review/2026-11-28-mini-product-cms-review.md) · [2026-11-28-mini-product-cms-retro](../Retrospective/2026-11-28-mini-product-cms-retro.md)

## Điểm cần PO lưu ý khi duyệt

1. **Rủi ro pháp lý TinyMCE (GPLv2+)** — v1 vẫn dùng TinyMCE theo yêu cầu, có adapter để thay Tiptap. Cần xác nhận trước khi giao cho khách hàng ngoài (Backlog #12).
2. **Thay đổi hành vi so với Musica** (đều theo hướng chặt hơn/sửa lỗi): `cta_button.href` chặn `javascript:`; `blockKey` validate regex cả khi tạo; preview secret bắt buộc; mã lỗi `*_CREATE/UPDATE_FAILED` gộp thành `CMS_INTERNAL_ERROR`; thêm endpoint `archive` và `registry`.
3. DTO chuyển từ class-validator sang Zod (một nguồn validation cho server + admin).
