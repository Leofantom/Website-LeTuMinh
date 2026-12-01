---
title: Plan — CheckSeo & Giao Diện Chuẩn Musica Cho Mini Product CMS
date: 2026-12-01
status: Approved — Đang triển khai
spec: "[2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec](../Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md)"
---

# Plan — CheckSeo & Giao Diện Chuẩn Musica Cho Mini Product CMS

> **Môi trường:** Repo `mini-product-CMS` (không tạo nhánh theo chỉ thị thường trực của PO, không sửa `musica-*`).
> **Quy trình mỗi task:** 🔴 RED (viết test fail) → 🟢 GREEN (code tối thiểu pass) → 🔵 REFACTOR + strict typecheck (`pnpm typecheck`).

## Task 1: Baseline & Đồng bộ tài liệu vào `mini-product-CMS/docs/` (Sync Brain)
- [ ] 1.1 Chạy baseline `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` trong `mini-product-CMS` và xác nhận toàn bộ PASS.
- [x] 1.2 Đồng bộ bộ Spec & Plan mới từ `musica-obsidion/docs/obsidian-vault/` sang `mini-product-CMS/docs/` và cập nhật `mini-product-CMS/docs/README.md` + `Backlog-Mini-Product-CMS.md`.

## Task 2: Engine `scoreSeo` & `extractPageSeoInput` trong `@mini-cms/contracts` (TDD)
- [ ] 2.1 🔴 Viết test unit cho 13 tiêu chí CheckSeoVn, `noData`, quy tắc 4 lỗi nghiêm trọng, và `extractPageSeoInput` → `packages/cms-contracts/src/seo/__tests__/seo-scoring.spec.ts` (xác nhận FAIL).
- [ ] 2.2 🟢 Implement `scoreSeo` + types (`SeoInput`, `SeoResult`, `SeoCheckItem`, `SeoStats`, `SeoStatus`) → `packages/cms-contracts/src/seo/seo-scoring.ts`.
- [ ] 2.3 🟢 Implement `extractPageSeoInput` → `packages/cms-contracts/src/seo/page-seo-extractor.ts` và export qua `packages/cms-contracts/src/index.ts`.
- [ ] 2.4 🔵 Refactor, rà edge cases, xác nhận `pnpm --filter @mini-cms/contracts typecheck` & test PASS.

## Task 3: Hệ thống Murisa Design Tokens & Icon Helpers trong `@mini-cms/admin`
- [ ] 3.1 Cập nhật `packages/cms-admin/src/style.css` với bảng tokens `--cms-*` chuẩn Murisa.
- [ ] 3.2 Thêm bộ inline SVG icons chuẩn → `packages/cms-admin/src/components/CmsIcon.vue`.
- [ ] 3.3 Cập nhật `packages/cms-admin/src/i18n.ts` bổ sung nhãn tiếng Việt & tiếng Anh cho CheckSeo và UI mới.

## Task 4: Component `CmsSeoScorePanel` & `CmsSeoChecker` trong `@mini-cms/admin` (TDD)
- [ ] 4.1 🔴 Viết component test cho `CmsSeoScorePanel` và `CmsSeoChecker` → `packages/cms-admin/src/components/__tests__/seo.spec.ts` (xác nhận FAIL).
- [ ] 4.2 🟢 Implement `packages/cms-admin/src/components/CmsSeoScorePanel.vue`.
- [ ] 4.3 🟢 Implement `packages/cms-admin/src/components/CmsSeoChecker.vue`.
- [ ] 4.4 Export `CmsSeoScorePanel`, `CmsSeoChecker`, `scoreSeo`, `extractPageSeoInput` từ `packages/cms-admin/src/index.ts`.

## Task 5: Đồng bộ giao diện `CmsLocalized*`, `CmsDialog`, `CmsBlockDialog`, `CmsContentDialog` chuẩn Musica (TDD)
- [ ] 5.1 🔴 Viết test cho `CMS_ACTIVE_LOCALE_KEY` và nút Phóng to / Thu nhỏ + `Esc` của `CmsLocalizedRichText` → `packages/cms-admin/src/components/__tests__/fields.spec.ts` (xác nhận FAIL).
- [ ] 5.2 🟢 Implement `CMS_ACTIVE_LOCALE_KEY` trong `CmsDialog.vue` / `CmsBlockDialog.vue` / `CmsContentDialog.vue`, đồng bộ `CmsLocalizedInput.vue` và `CmsLocalizedRichText.vue`.
- [ ] 5.3 🟢 Thêm chế độ Phóng to toàn màn hình (`Esc` để đóng) vào `CmsLocalizedRichText.vue`.
- [ ] 5.4 Cập nhật style/markup của `CmsImageField.vue`, `CmsIconPicker.vue`, `CmsSchemaForm.vue`, `CmsAuditLogPanel.vue`.

## Task 6: Đồng bộ giao diện `CmsPageList`, `CmsPageEditor` & `CmsContentList` chuẩn Musica (TDD)
- [ ] 6.1 🔴 Viết test bổ sung cho `CmsPageEditor` (mở rộng/thu gọn dòng block, bảng CheckSeo trang) → `packages/cms-admin/src/components/__tests__/screens.spec.ts` (xác nhận FAIL).
- [ ] 6.2 🟢 Nâng cấp `CmsPageList.vue` theo unified white card + bảng bo tròn + pill badge + icon actions chuẩn Musica.
- [ ] 6.3 🟢 Nâng cấp `CmsPageEditor.vue` & `CmsContentList.vue` theo layout bảng `CmsPageBlocksView.vue` + sub-table mở rộng `CmsFooterBlockRow.vue` + panel `Kiểm tra SEO trang`.
- [ ] 6.4 🔵 Chạy toàn bộ test `@mini-cms/admin` và `vue-tsc` strict check.

## Task 7: Đồng bộ Shell & Views của `apps/playground-admin` + Cập nhật `HUONG-DAN-SU-DUNG.md`
- [ ] 7.1 🔴 Cập nhật `apps/playground-admin/src/__tests__/routes.spec.ts` bổ sung test route `/admin/seo-checker` (xác nhận FAIL).
- [ ] 7.2 🟢 Tạo `apps/playground-admin/src/pages/SeoCheckerView.vue`, cập nhật `routes.ts`, `App.vue` (Sidebar trắng + Top header chuẩn Musica), và `playground.css`.
- [ ] 7.3 Cập nhật `mini-product-CMS/HUONG-DAN-SU-DUNG.md`.

## Task 8: Xác thực toàn repo, Build, Verify Consumer Install & Báo cáo (bắt buộc)
- [ ] 8.1 Chạy `pnpm test`, `pnpm test:coverage`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm verify:install`.
- [ ] 8.2 Lưu báo cáo TDD vào `07-Superpowers/TDD/`.
- [ ] 8.3 Thực hiện Code Review BẢN CODE VÀ TEST VỪA HOÀN THÀNH và lưu báo cáo đánh giá vào `07-Superpowers/Code-Review/`.
- [ ] 8.4 Lưu báo cáo Retrospective vào `07-Superpowers/Retrospective/`.
- [ ] 8.5 DỪNG LẠI báo cáo kết quả và danh sách file đã sửa chờ PO kiểm tra trước khi commit/push.
