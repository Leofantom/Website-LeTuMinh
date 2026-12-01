---
title: Backlog — Mini Product CMS (ngoài phạm vi v1)
type: backlog
status: Open
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md)"
---

# Backlog — Mini Product CMS

| # | Hạng mục | Pha | Ghi chú |
|---|---|---|---|
| 1 | Musica chuyển sang dùng `@mini-cms/*` (adapter auth/storage Musica, registry chứa loại riêng `ticket_box`, `payment_badge`, `audience_card`, `footer_*`, `partner_logo`, `social_link`) | v2 | Đối chiếu FE Musica với các mã lỗi gộp vào `CMS_INTERNAL_ERROR`; chạy `check-compat` với schema Musica thật |
| 2 | Blog engine (category phân cấp, tag, scheduled publish, view count, sitemap) — phần SEO checker 13 tiêu chí đã tích hợp ở v1.1 | v2 | Nguồn: `musica-api/src/modules/cms/services/blog-*` |
| 3 | Taxonomy chung thay `CmsPrivacyCategory` + `CmsGuideCategory` (1 bảng có `scope`) | v2 | Cần migrate dữ liệu Musica |
| 4 | Publish package lên registry riêng (GitHub Packages / Verdaccio), semver, changelog | v2 | |
| 5 | Lịch đăng trang (scheduled publish) | v2 | |
| 6 | Version/rollback nội dung (snapshot khi publish) | v2 | |
| 7 | Job dọn `cms_audit_logs` > 365 ngày | v2 | Ước lượng ~110 MB/năm/dự án |
| 8 | OpenAPI tự sinh từ Zod | v2 | |
| 9 | Multi-tenant `siteId` / headless SaaS | v3 | Đổi unique thành `(site_id, slug)` |
| 10 | Gộp engine section của `musica-website` (Nuxt) vào core | v3 | |
| 11 | Adapter Tiptap chính thức + thống nhất 1 editor cho Musica | v2 | Phụ thuộc kết luận pháp lý GPL TinyMCE |
| 12 | Pháp lý: xác nhận dùng TinyMCE GPL cho dự án mã nguồn đóng / khách hàng | Trước khi giao khách hàng | **PO/Legal** |
