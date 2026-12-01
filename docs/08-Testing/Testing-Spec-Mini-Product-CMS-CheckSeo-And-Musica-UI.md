---
title: Testing Spec — CheckSeo & Giao Diện Chuẩn Musica Cho Mini Product CMS
type: testing
status: Approved — Đang triển khai
date: 2026-12-01
module: mini-product-cms
refs:
  - "[2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec](../07-Superpowers/Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md)"
  - "[Testing-Spec-Mini-Product-CMS](./Testing-Spec-Mini-Product-CMS.md)"
---

# Testing Spec — CheckSeo & Giao Diện Chuẩn Musica

## 1. Chiến lược kiểm thử (TDD nghiêm ngặt)
Mỗi phần logic và component mới đi theo chu trình **RED → GREEN → REFACTOR** bằng Vitest + `@vue/test-utils` (`jsdom` cho component Vue, `node` cho pure helpers & routes).

## 2. Danh sách ca kiểm thử bắt buộc
- **SEO-01..09 (`@mini-cms/contracts`):** 13 tiêu chí CheckSeoVn, `noData`, quy tắc 4 lỗi nghiêm trọng, `extractPageSeoInput`.
- **UI-01..06 (`@mini-cms/admin`):** `CmsSeoScorePanel`, `CmsSeoChecker`, `CmsPageEditor` (SEO panel + bảng collapsible block/content), `CMS_ACTIVE_LOCALE_KEY` trong dialog, chế độ Phóng to/Esc trong `CmsLocalizedRichText`.
- **PG-01 (`playground-admin`):** route `/admin/seo-checker`.
