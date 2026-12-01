---
title: Master Spec — CheckSeo & Đồng Bộ Giao Diện Chuẩn Musica Cho Mini Product CMS
date: 2026-12-01
status: Approved — Đang triển khai
module: mini-product-cms
repo: mini-product-CMS (không tạo nhánh, không sửa musica-*)
---

# Master Spec — CheckSeo & Giao Diện Chuẩn Musica

## 1. Tài liệu chi tiết (đã tách theo thư mục chuẩn)

| Thành phần | Tài liệu |
|---|---|
| Yêu cầu chức năng & phi chức năng (SRS) | [SRS-Mini-Product-CMS-CheckSeo-And-Musica-UI](../../02-SRS/SRS-Mini-Product-CMS-CheckSeo-And-Musica-UI.md) |
| Kiến trúc & Lựa chọn kỹ thuật | [Architecture-Mini-Product-CMS-CheckSeo-And-Musica-UI](../../03-Architecture/Architecture-Mini-Product-CMS-CheckSeo-And-Musica-UI.md) |
| Kế hoạch triển khai (Plan) | [2026-12-01-mini-product-cms-checkseo-musica-ui-plan](../Plans/2026-12-01-mini-product-cms-checkseo-musica-ui-plan.md) |

## 2. Tóm tắt phạm vi

- **Bổ sung CheckSeo chuẩn 13 tiêu chí CheckSeoVn** vào `@mini-cms/contracts` (`scoreSeo`, `extractPageSeoInput`) và `@mini-cms/admin` (`CmsSeoScorePanel`, `CmsSeoChecker`, tích hợp realtime vào `CmsPageEditor`).
- **Đồng bộ giao diện toàn dự án `mini-product-CMS` giống hệt hệ thống CMS trong `musica-admin`**: Murisa design tokens (`--cms-*`), unified white cards, bảng khối bố cục có dòng mở rộng nội dung, header dialog chuyển ngôn ngữ `[VI] [EN]`, nút phóng to RichTextEditor, sidebar shell chuẩn `AdminAppSidebar` cho `apps/playground-admin`.
- **Không đụng DB schema** (giữ 100% tương thích 4 bảng Musica), **không thêm UI-kit dependency** vào `@mini-cms/admin`, **không sửa code trong `musica-*`**.

> **BẮT BUỘC (Execute Phase):** Thực hiện Code Review BẢN CODE VÀ TEST VỪA HOÀN THÀNH và lưu báo cáo đánh giá vào thư mục `musica-obsidion/docs/obsidian-vault/07-Superpowers/Code-Review/` (và mirror sang `mini-product-CMS/docs/07-Superpowers/Code-Review/`).
