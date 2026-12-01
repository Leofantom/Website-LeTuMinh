---
title: Architecture — CheckSeo & Giao Diện Chuẩn Musica Cho Mini Product CMS
type: architecture
status: Approved — Đang triển khai
date: 2026-12-01
module: mini-product-cms
refs:
  - "[2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec](../07-Superpowers/Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md)"
  - "[SRS-Mini-Product-CMS-CheckSeo-And-Musica-UI](../02-SRS/SRS-Mini-Product-CMS-CheckSeo-And-Musica-UI.md)"
  - "[Architecture-Mini-Product-CMS](./Architecture-Mini-Product-CMS.md)"
---

# Architecture — CheckSeo & Giao Diện Chuẩn Musica

## 1. Lựa chọn kiến trúc & Trade-offs

| Quyết định | Phương án chọn | Phương án loại | Lý do |
|---|---|---|---|
| Vị trí đặt `scoreSeo` & `extractPageSeoInput` | **`@mini-cms/contracts`** (xuất ra tại `@mini-cms/contracts` và re-export ở `@mini-cms/admin`) | Chỉ đặt trong `@mini-cms/admin` | Thuần TypeScript không phụ thuộc Vue/DOM bắt buộc (có fallback `stripTags` khi chạy ở Node), nhờ đó cả backend, CLI, website SDK hoặc custom admin đều tái sử dụng được `scoreSeo` từ một nguồn duy nhất. |
| Cách tái hiện giao diện Musica trong `@mini-cms/admin` | **CSS thuần + Murisa CSS variables (`--cms-*`) + inline SVG icons** | Cài Tailwind CSS + PrimeVue + Ant Design Icons vào `@mini-cms/admin` | Giữ cam kết cốt lõi của `ADR-0021` (D8: không khoá dự án host vào bất kỳ UI kit nào, bundle nhỏ, không xung đột CSS với app dùng Bootstrap/AntD/Tailwind v3 hoặc v4). |
| Lưu trữ dữ liệu SEO (keyword / score) | **Client-side realtime (không sửa DB)**; không thêm cột vào `cms_pages` | Thêm cột `seo_score`, `seo_main_keyword` vào `cms_pages` | Giữ tương thích 100% 4 bảng DB với Musica ở v1 (`@mini-cms/schema` không đổi). |
| Đồng bộ ngôn ngữ trong Dialog | **`provide/inject` optional key (`CMS_ACTIVE_LOCALE_KEY`)** | Bắt buộc truyền prop mới vào mọi input | Khi nằm trong `CmsBlockDialog` / `CmsContentDialog`, `CmsLocalizedInput` và `CmsLocalizedRichText` tự đồng bộ theo bộ chuyển `[VI] [EN]` ở header dialog giống `musica-admin`; khi dùng lẻ ngoài dialog vẫn giữ tab riêng bình thường → 100% tương thích ngược. |

---

## 2. Kiến trúc module CheckSeo

```
@mini-cms/contracts
├── src/seo/seo-scoring.ts
│   ├── Types: SeoInput, SeoStatus, SeoCheckItem, SeoStats, SeoResult, SeoRemarkLevel
│   └── Function: scoreSeo(input: SeoInput): SeoResult   (13 tiêu chí CheckSeoVn)
└── src/seo/page-seo-extractor.ts
    └── Function: extractPageSeoInput(page, options): SeoInput

@mini-cms/admin
├── src/components/CmsSeoScorePanel.vue   (Panel 13 tiêu chí + cảm xúc + thống kê, collapse được)
├── src/components/CmsSeoChecker.vue      (Sandbox độc lập giống BlogSeoCheckerTab)
└── src/components/CmsPageEditor.vue      (Tích hợp tab/khối Kiểm tra SEO trang realtime)
```

### 2.1 Quy tắc trích xuất HTML từ Page (`extractPageSeoInput`)

`CmsPageDto` tổ chức dữ liệu dạng `blocks[] -> contents[]`. Để `scoreSeo` đánh giá chính xác một trang CMS:
1. Lọc các block có `isVisible === true` (giữ nguyên thứ tự `displayOrder`).
2. Với từng `content` theo thứ tự trong block, đọc text/html theo `locale` (fallback `defaultLocale` nếu trống):
   - `hero_title`: `<h1>${line1} ${highlight} ${line2}</h1>`
   - `heading`: `<h2>${text}</h2>`
   - `section_intro`: `<h2>${title} ${titleEmphasis}</h2><p>${description}</p>`
   - `rich_text`: `${html}` (giữ nguyên HTML gốc để đếm H1/H2/img/a/mật độ từ khoá)
   - `faq_item`: `<h3>${question}</h3>${answer}`
   - `image`: `<img src="${key}" alt="${alt}" />`
   - `cta_button`: `<a href="${href}">${label}</a>`
   - `step_card`: `<h3>${title}</h3><p>${description}</p>`
   - `stat`: `<p>${value} ${label}</p>`
   - `tag_list`: `<p>${items.join(', ')}</p>`
   - Custom content types (dự án mở rộng): duyệt đệ quy các field string / localized object (trừ các field kết thúc bằng `Key` / `Url`), giữ nguyên chuỗi có thẻ HTML hoặc bọc `<p>`.
3. Ghép `url`: nếu người dùng truyền `siteBaseUrl` (VD `https://example.com`), tạo `${siteBaseUrl}/${page.slug}`; nếu không, dùng `page.slug` (và chuẩn hoá để internal link tương đối `/...` vẫn được nhận diện).
4. Truyền `pageH1: pickText(page.title, locale)` vào `SeoInput.pageH1` đúng theo hành vi `BlogSeoCheckerTab.vue` của Musica.

---

## 3. Kiến trúc đồng bộ giao diện Musica (`@mini-cms/admin` + `playground-admin`)

### 3.1 Hệ thống CSS Tokens (`packages/cms-admin/src/style.css`)
Ánh xạ trực tiếp bộ màu & effect từ `musica-admin/src/design-system/tokens/` và `styles/main.css`:
- Font: `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` (`14px`).
- Nền trang (`--cms-color-shell-bg`): `#f9fafb`; Nền card (`--cms-color-bg`): `#ffffff`; Nền header bảng/nhóm (`--cms-color-surface`): `#f9fafb`.
- Viền (`--cms-color-border`): `#e5edf5` (hoặc `rgba(0, 0, 0, 0.08)`); Chữ chính: `#1f2a37`; Chữ phụ: `#5b6b80`.
- Nút Primary (`--cms-gradient-primary`): `linear-gradient(135deg, #1f6df0 0%, #2aa7d8 55%, #14b8a6 100%)` với shadow teal `--cms-shadow-primary`.
- Active Sidebar item: `#2aa7d8` (`--ds-teal-6`), chữ trắng.
- Card chính: `border-radius: 16px`, `box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04)`.

### 3.2 Shell `apps/playground-admin`
- Tái cấu trúc `App.vue` thành Shell 2 vùng giống `MainLayout.vue` + `AdminAppSidebar.vue` của Musica:
  - **Sidebar trái (`260px`, thu gọn `64px`)**: Logo Mini CMS gradient, nút thu gọn, nhóm **Quản lý trang** (nạp danh sách trang từ `api.listPages()` + link *Tất cả trang* `/admin/pages`), nhóm **Công cụ CMS** (*Kiểm tra SEO* `/admin/seo-checker`, *Xem trang công khai* `/p/trang-chu`).
  - **Top header (`56px`)**: Nút toggle sidebar trên mobile/desktop, breadcrumb tiêu đề route hiện tại, badge `Demo Mode`.
  - **Main content**: Nền `#f9fafb`, padding `20px 24px`, max-width `1600px`.

### 3.3 Bố cục `CmsPageEditor` & `CmsBlockDialog` / `CmsContentDialog`
- **`CmsPageEditor`:** Toolbar (`← Quay lại`, `Cấu trúc trang: {title}`, badge trạng thái, các nút `Xem trang`, `Lịch sử`, `Kiểm tra SEO`, `Xuất bản` / `Huỷ xuất bản`, `Lưu trữ`); bảng khối bố cục có cột `Mở rộng` (`>` / `v`), kéo thả, STT, Phần mục, Trạng thái, Biên tập. Mở rộng block xổ ra bảng con `CmsContentList` dạng bảng + nút `+ Thêm nội dung`.
- **Dialogs (`CmsBlockDialog`, `CmsContentDialog`):** Header dialog có tiêu đề + cụm `[VI] [EN]` ở góc phải (`provide(CMS_ACTIVE_LOCALE_KEY)`). `CmsLocalizedRichText` bổ sung nút **Phóng to / Thu nhỏ (Esc)** toàn màn hình.
