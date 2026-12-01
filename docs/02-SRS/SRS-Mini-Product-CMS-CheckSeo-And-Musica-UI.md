---
title: SRS — Tích Hợp CheckSeo (13 Tiêu Chí CheckSeoVn) & Đồng Bộ Giao Diện CMS Musica Cho Mini Product CMS
type: srs
status: Approved — Đang triển khai
date: 2026-12-01
module: mini-product-cms
refs:
  - "[2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec](../07-Superpowers/Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md)"
  - "[SRS-Mini-Product-CMS](./SRS-Mini-Product-CMS.md)"
---

# SRS — CheckSeo & Giao Diện Chuẩn Musica Cho Mini Product CMS

## 1. Mục tiêu

Nâng cấp `@mini-cms/contracts`, `@mini-cms/admin` và `apps/playground-admin` thuộc `mini-product-CMS` theo 2 trục:
1. **Bổ sung trình kiểm tra SEO (`checkSeo`) chuẩn 13 tiêu chí CheckSeoVn** (giống hệt engine đang chạy trong `musica-admin`), dùng được ở cả 2 chế độ:
   - **Kiểm tra SEO cho Trang đang biên tập** ngay trong `CmsPageEditor` (gom dữ liệu trang + các khối đang hiển thị theo ngôn ngữ đang chọn).
   - **Công cụ SEO Sandbox độc lập (`CmsSeoChecker`)** giống `BlogSeoCheckerTab.vue` của Musica.
2. **Đồng bộ toàn bộ giao diện (UI/UX) của `mini-product-CMS` giống hệt hệ thống CMS trong `musica-admin`**, trong khi vẫn **giữ nguyên nguyên tắc kiến trúc không phụ thuộc UI kit** (không bắt buộc cài Tailwind/PrimeVue/AntD Icons ở dự án host — toàn bộ style định nghĩa qua CSS tokens `--cms-*` ánh xạ từ Murisa Design System).

**Ràng buộc bất biến:**
- **Không sửa 4 bảng Database (`cms_pages`, `cms_blocks`, `cms_contents`, `cms_audit_logs`)** → giữ nguyên 100% tương thích schema Musica (`@mini-cms/schema` và `mini-cms-check-compat` không bị ảnh hưởng).
- **Không làm gãy API / props / events hiện có** của `@mini-cms/admin` và `@mini-cms/contracts` (tương thích ngược với các test và dự án đang dùng).
- **Không sửa code trong `musica-*`.**

---

## 2. Yêu cầu chức năng (Functional Requirements)

| Mã | Yêu cầu | Chi tiết |
|---|---|---|
| FR-SEO-01 | Engine `scoreSeo(input)` 13 tiêu chí | Port chuẩn 100% logic CheckSeoVn từ `musica-admin/src/utils/seo-scoring.ts` vào `@mini-cms/contracts`: 13 tiêu chí (tổng 10.0 điểm), trạng thái `noData`, quy tắc 4 lỗi nghiêm trọng ghim 1.0 điểm, 5 cấp nhận xét + icon cảm xúc, thống kê (`wordCount`, `keywordCount`, `keywordDensity`, `headingCount`, `imageCount`, `linkCount`). |
| FR-SEO-02 | Trình trích xuất dữ liệu SEO từ Trang (`extractPageSeoInput`) | Helper thuần chuyển `CmsPageDto` (lọc các block `isVisible === true`, sắp theo `displayOrder`) + `locale` + `baseUrl` + `mainKeyword` + `secondaryKeyword` thành `SeoInput`. Chuyển đổi các content lõi (`hero_title` → `<h1>`, `heading` / `section_intro` → `<h2>`, `rich_text` → HTML nguyên bản, `faq_item` → `<h3>` + answer HTML, `image` → `<img alt>`, `cta_button` → `<a href>`, `step_card` → `<h3>` + `<p>`) để chấm điểm chính xác như bài viết HTML. |
| FR-SEO-03 | Panel điểm SEO (`CmsSeoScorePanel`) | Giao diện giống hệt `SeoScorePanel.vue` của Musica: hộp điểm lớn X/10 đổi màu Xanh (`>= 8.5`) / Cam (`5.0–8.4`) / Đỏ (`< 5.0`), icon cảm xúc (`👑` / `🚀` / `🤔` / `🤦‍♂️`), nhận xét, nút **Đánh giá chi tiết** đóng/mở được (mặc định thu gọn, hiện tóm tắt `● good ● warning ● bad`), 3 nhóm **Rất tốt / Cần cải thiện / Không đạt**, và lưới **Thống kê nhanh**. |
| FR-SEO-04 | Tích hợp CheckSeo vào `CmsPageEditor` | Ngay trong `CmsPageEditor`, có tab/khối **Kiểm tra SEO** cho phép chọn ngôn ngữ kiểm tra (`locales`), nhập Từ khóa chính / Từ khóa phụ / URL gốc (tùy chọn), tự động chấm realtime (debounce 300ms) và hiển thị `CmsSeoScorePanel` ở cột phải sticky (bố cục 8/4 giống `BlogPostEditorView.vue`). |
| FR-SEO-05 | Trang/Component `CmsSeoChecker` (SEO Sandbox) | Component độc lập xuất ra từ `@mini-cms/admin` (giống `BlogSeoCheckerTab.vue`): header giới thiệu + nút *Làm mới form*; cột trái gồm card *THUỘC TÍNH SEO* (Từ khóa chính, Từ khóa phụ, Tiêu đề + đếm ký tự, Mô tả Meta + đếm ký tự & số từ, URL/Slug + preview URL) + card *NỘI DUNG BÀI VIẾT* (badge `Số từ: X` + `CmsRichTextEditor` TinyMCE); cột phải sticky `CmsSeoScorePanel`. |
| FR-UI-01 | Murisa Design Tokens trong `@mini-cms/admin/style.css` | Thay bộ biến `--cms-*` mặc định bằng bảng màu, typography, border radius, shadow của Murisa Design System (`--ds-teal-6: #2aa7d8`, `--admin-primary-600: #0055c8`, `--ds-color-primary-gradient`, `--admin-surface-*`, `--admin-border`, `--admin-elev-1`, font `Plus Jakarta Sans` / `Inter`). |
| FR-UI-02 | `CmsPageList` chuẩn Musica | Bọc trong unified white card (`rounded-2xl`, shadow `elev-1`), toolbar tiêu đề + nút gradient `+ Tạo trang`, filter bar bo tròn, bảng `rounded-xl` header uppercase nền `--cms-color-surface`, status pill (`emerald` / `amber` / `gray`), nút thao tác dạng icon gọn. |
| FR-UI-03 | `CmsPageEditor` chuẩn Musica (`CmsPageBlocksView` + `CmsFooterBlocksView`) | Toolbar trên cùng với nút quay lại, tiêu đề `Cấu trúc trang: ...`, status pill, nút *Xem trang*, nút gradient *Xuất bản* / *Huỷ xuất bản*, *Lưu trữ*, *Lịch sử*. Bảng khối bố cục `rounded-xl` có cột `Mở rộng (> / v) + Kéo thả + STT`, `Phần mục` (tên + loại khối + `blockKey` + số mục), `Trạng thái` (pill *Hiển thị* / *Đã ẩn* + pill *Nổi bật*), `Biên tập` (icon buttons). Mở rộng dòng khối xổ ra sub-table danh sách content bên trong giống `CmsFooterBlockRow.vue`, kèm dòng `+ Thêm nội dung` ở cuối. |
| FR-UI-04 | `CmsBlockDialog` & `CmsContentDialog` chuẩn Musica | Header dialog hiển thị tiêu đề bên trái + bộ chuyển ngôn ngữ `[VI] [EN]` ở góc phải (`provide('activeCmsLocale', ...)` giống `CmsBlockEditDialog.vue` / `CmsContentEditDialog.vue`). `CmsLocalizedInput` và `CmsLocalizedRichText` tự đồng bộ theo `activeCmsLocale` khi nằm trong dialog, vẫn giữ tab riêng khi dùng độc lập. `CmsLocalizedRichText` có nút **Phóng to / Thu nhỏ (Esc)** toàn màn hình giống `BilingualRichTextEditor.vue`. Footer có thông báo `Có thay đổi chưa lưu`, nút `Đóng` + nút gradient `Lưu`. |
| FR-UI-05 | `CmsAuditLogPanel` & `CmsImageField` & `CmsIconPicker` chuẩn Musica | Đồng bộ card, danh sách log, badge action/entity, preview ảnh và nút icon đồng nhất với `musica-admin`. |
| FR-UI-06 | Shell `apps/playground-admin` chuẩn Musica (`MainLayout` + `AdminAppSidebar`) | Sidebar bên trái trắng cố định (thu gọn được) với logo brand gradient, menu nhóm **Quản lý trang** (liệt kê các trang từ API giống `AdminAppSidebar.vue` + trang *Tất cả trang*) và nhóm **Công cụ CMS** (*Kiểm tra SEO (Sandbox)*, *Xem trang công khai*); top header có nút toggle sidebar + tiêu đề trang + badge demo; nền vùng nội dung `#f9fafb`. |
| FR-UI-07 | Tài liệu `HUONG-DAN-SU-DUNG.md` | Cập nhật hướng dẫn sử dụng cho `CmsSeoChecker`, `CmsSeoScorePanel`, `scoreSeo`, `extractPageSeoInput` và giao diện chuẩn Musica (cùng các mục đính chính về Zod v4, `uploadImage` adapter, core schema presets). |

---

## 3. Yêu cầu phi chức năng (NFR)

- **Zero UI-kit lock-in:** `@mini-cms/admin` tiếp tục **không** thêm dependency `tailwindcss`, `primevue`, `@ant-design/icons-vue`, hay `pinia`. Toàn bộ icon dùng SVG nội tuyến gọn nhẹ, layout/styles dùng CSS thuần với CSS variables `--cms-*`.
- **TypeScript strict:** `pnpm typecheck` pass 100% toàn monorepo (7/7 projects).
- **Testing:** Toàn bộ unit & component test hiện có phải tiếp tục pass + bổ sung test mới cho `scoreSeo` (đầy đủ 13 tiêu chí + edge cases), `extractPageSeoInput`, `CmsSeoScorePanel`, `CmsSeoChecker`, tính năng mở rộng dòng block / chuyển locale header dialog / phóng to rich text, và route mới của `playground-admin`.
- **Lint & Build:** `pnpm lint`, `pnpm build`, `pnpm verify:install` pass 100%.
