---
title: SRS — Mini Product CMS v1 (Block · Content · TinyMCE)
type: srs
status: Draft — chờ PO duyệt
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[ADR-0021-Mini-Product-CMS-Reusable-Packages](../04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md)"
---

# SRS — Mini Product CMS v1

## 1. Mục tiêu

Cung cấp bộ package CMS tái sử dụng được cho nhiều dự án Node.js/Vue: dự án host cài package, khai báo cấu hình (trang, ngôn ngữ, loại block, loại content, quyền, storage) là có ngay **API quản trị + API public + bộ editor admin + renderer phía client**, mà không phải sửa code lõi.

**Chỉ số thành công v1**
- Playground (`apps/playground-api` + `apps/playground-admin`) chạy được toàn bộ luồng: tạo trang → thêm block → thêm content (có rich text TinyMCE + ảnh) → preview → publish → đọc public.
- Một dự án host mới tích hợp chỉ bằng: cài package, viết 1 file config, nối schema Prisma, viết component cho block riêng. **Không sửa file nào trong `packages/*`.**
- Response public của một trang có dữ liệu giống Musica phải **trùng khớp cấu trúc** với `GET /cms/pages/:slug` của Musica (snapshot test).

## 2. Phạm vi

### 2.1 Trong phạm vi (v1)

| Mã | Yêu cầu |
|---|---|
| FR-01 | Quản lý **Page**: tạo / sửa / xoá / liệt kê (phân trang, lọc status, tìm kiếm), slug tự sinh hoặc nhập tay, SEO (title, meta description, OG image) |
| FR-02 | Chế độ trang **`fixed`** (danh sách slug cố định — không tạo/xoá qua API) hoặc **`dynamic`** (tạo/xoá tự do) — cấu hình theo dự án |
| FR-03 | Vòng đời trang **draft → published → archived**; publish/unpublish/archive; chỉ xoá được trang không ở trạng thái `published` |
| FR-04 | Quản lý **Block** trong trang: thêm / sửa / xoá / sắp xếp lại; thuộc tính `blockKey`, `blockType`, `label` (đa ngôn ngữ), `icon`, `groupKeys`, `isVisible`, `isFeatured` |
| FR-05 | Quản lý **Content** trong block: thêm / sửa / xoá / sắp xếp lại; payload được validate theo schema của `contentType` |
| FR-06 | **Registry mở rộng**: dự án đăng ký thêm block type (kèm danh sách content type được phép) và content type (kèm Zod schema, danh sách field HTML, field media) |
| FR-07 | **Bộ preset lõi** dùng ngay: block `hero_banner`, `rich_text_section`, `card_list`, `faq_list`, `cta_banner`, `article`; content `heading`, `rich_text`, `image`, `cta_button`, `faq_item`, `step_card`, `stat`, `tag_list`, `hero_title`, `section_intro` |
| FR-08 | **Đa ngôn ngữ cấu hình được** (`locales`, `defaultLocale`; mặc định `['vi','en']`, `'vi'`). Field text dạng `{ [locale]: string }` |
| FR-09 | **Media**: presign upload → confirm (resize theo preset) → preview URL; preset cấu hình được (mặc định giống Musica) |
| FR-10 | **Sanitize HTML** phía server cho mọi field khai báo là HTML; chặn `javascript:`/`data:` trong mọi field href |
| FR-11 | **Preview token** (JWT, TTL 1 giờ) xem trang chưa publish qua API public |
| FR-12 | **Audit log** cho mọi thao tác create/update/delete/publish/unpublish/archive/reorder trên page/block/content, kèm diff |
| FR-13 | **Cache** trang public (TTL mặc định 300s), tự invalidate khi page/block/content thay đổi |
| FR-14 | **Phân quyền qua adapter**: host quyết định actor là ai và có quyền `read`/`manage`/`publish` theo `scope` của trang |
| FR-15 | **API registry** cho admin UI: trả danh sách locale, block type, content type và JSON Schema → admin UI tự dựng form generic cho content type không có editor riêng |
| FR-16 | **Admin UI (Vue 3)**: màn danh sách trang, màn biên tập block/content (kéo thả sắp xếp, ẩn/hiện), dialog sửa content theo editor đăng ký, audit log panel, preview |
| FR-17 | **Rich text editor qua adapter**; mặc định TinyMCE self-host; tab ngôn ngữ cho mỗi field đa ngôn ngữ |
| FR-18 | **SDK client**: hàm gọi API public, kiểu dữ liệu, `CmsBlockRenderer` nhận map `blockType → component`, helper chọn text theo locale có fallback |

### 2.2 Ngoài phạm vi (v1) → [Backlog-Mini-Product-CMS](../13-Backlogs/Backlog-Mini-Product-CMS.md)

Blog; danh mục Privacy/Guide (taxonomy); ticket/copyright/inquiry; multi-tenant `siteId`; website builder Nuxt; chuyển Musica sang dùng package; publish lên npm registry; lịch đăng (scheduled publish); versioning/rollback nội dung.

## 3. Actor & quyền

| Actor | Mô tả | Quyền mặc định gợi ý (host quyết định qua adapter) |
|---|---|---|
| Content Editor | Người biên tập nội dung | `read`, `manage` |
| Publisher / Admin | Người duyệt xuất bản | `read`, `manage`, `publish` |
| Public visitor | Người xem website | Chỉ API public (không cần actor) |

Hành động → quyền yêu cầu:

| Hành động | Quyền |
|---|---|
| Xem danh sách/chi tiết trang, audit log, registry, preview media | `read` |
| Tạo/sửa/xoá page, block, content; reorder; upload media; tạo preview token | `manage` |
| Publish / unpublish / archive | `publish` |

## 4. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-01 | `slug` trang: chữ thường không dấu, số, gạch ngang (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), tối đa 200 ký tự, duy nhất. Nếu bỏ trống → sinh từ `title` của `defaultLocale` (bỏ dấu tiếng Việt), trùng thì thêm hậu tố `-2`, `-3`… |
| BR-02 | Chế độ `fixed`: `POST /pages` và `DELETE /pages/:id` trả `403 CMS_PAGE_FIXED`; đổi `slug` của trang cố định trả `403 CMS_PAGE_FIXED`. Lần boot đầu, core **seed** các trang cố định còn thiếu ở trạng thái `draft` |
| BR-03 | Xoá trang đang `published` → `409 CMS_PAGE_MUST_UNPUBLISH_FIRST` |
| BR-04 | `blockKey` cùng regex BR-01 cho **cả create và update**, duy nhất trong một trang (`409 CMS_BLOCK_KEY_TAKEN`) |
| BR-05 | `blockType` phải có trong registry (`400 CMS_INVALID_BLOCK_TYPE`); `contentType` phải nằm trong `allowedContentTypes` của block (`400 CMS_CONTENT_TYPE_NOT_ALLOWED`) |
| BR-06 | Payload content phải pass Zod schema (`400 CMS_CONTENT_SCHEMA_INVALID`, `details` = danh sách lỗi `path: message`) |
| BR-07 | Text đa ngôn ngữ bắt buộc: mọi locale phải có giá trị. Loại "flexible": thiếu locale nào thì lấy từ `defaultLocale` (hoặc locale đầu tiên có giá trị); toàn bộ rỗng → lỗi |
| BR-08 | `icon` (block) và field icon trong content phải thuộc `iconKeys` cấu hình; nếu dự án không cấu hình `iconKeys` → chấp nhận chuỗi bất kỳ tối đa 64 ký tự khớp `^[a-z0-9-]+$` |
| BR-09 | Reorder: mảng `order` phải chứa **đúng và đủ** id của block (hoặc content) thuộc cha, không trùng (`400 CMS_REORDER_MISMATCH`). `display_order` ghi lại 0..n-1 trong một transaction |
| BR-10 | Mọi thay đổi block/content/page → invalidate cache public của trang đó; đổi slug → invalidate cả slug cũ |
| BR-11 | Mọi thay đổi ghi audit log **trong cùng transaction** với thay đổi dữ liệu |
| BR-12 | Media: chỉ chấp nhận `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/svg+xml` (cấu hình được); tối đa 10 MB/ảnh (cấu hình được); SVG không resize, được sanitize |
| BR-13 | Public API chỉ trả trang `published`, chỉ block `isVisible = true`, block/content sắp theo `display_order`; ảnh trả URL đầy đủ, rich text đã thay `src` bằng URL hợp lệ |
| BR-14 | Preview token gắn với `pageId`, audience cấu hình được; token sai/hết hạn/không khớp trang → `401 CMS_PREVIEW_TOKEN_EXPIRED` |
| BR-15 | Tương thích Musica: `title`, `label`, `meta_description` lưu JSON-string `{"vi":"…","en":"…"}` trong cột TEXT; khi đọc giá trị không phải JSON → coi là cùng một chuỗi cho mọi locale |

## 5. Yêu cầu phi chức năng

| Mã | Yêu cầu |
|---|---|
| NFR-01 | TypeScript strict, không lỗi `tsc --noEmit` ở mọi package |
| NFR-02 | Coverage ≥ 80% statements cho `cms-core`, `cms-contracts`, `cms-sdk`; ≥ 70% cho `cms-admin` |
| NFR-03 | Public `GET /cms/pages/:slug` p95 < 50 ms khi cache hit; < 300 ms khi miss với trang 30 block × 10 content |
| NFR-04 | Không phụ thuộc runtime vào Musica; peer dependency: `@nestjs/common` `@nestjs/core` ^11, `@prisma/client` ≥ 5.22, `vue` ^3.5, `zod` ^4 |
| NFR-05 | Không gọi CDN ngoài lúc runtime (TinyMCE self-host) |
| NFR-06 | Không log nội dung HTML/secret; log có mã lỗi `CMS_*` |
| NFR-07 | Mọi package có `README.md` hướng dẫn tích hợp, kèm ví dụ config tối thiểu |
| NFR-08 | Node ≥ 20, pnpm ≥ 9 |
