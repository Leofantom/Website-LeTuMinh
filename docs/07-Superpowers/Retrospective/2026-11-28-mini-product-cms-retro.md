---
title: Retrospective — Mini Product CMS v1
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[2026-11-28-mini-product-cms-tdd](../TDD/2026-11-28-mini-product-cms-tdd.md)"
  - "[2026-11-28-mini-product-cms-review](../Code-Review/2026-11-28-mini-product-cms-review.md)"
---

# Retrospective — Mini Product CMS v1

## 1. Làm gì?

Tạo repo mới `mini-product-CMS/` (ngang hàng `musica-api`, `musica-admin`, `musica_client`, `musica-obsidion`, `musica-website`): pnpm monorepo gồm 5 package (`contracts`, `core`, `schema`, `admin`, `sdk`) + 2 app playground, kèm file hướng dẫn `HUONG-DAN-SU-DUNG.md`. CMS gồm Trang → Khối → Nội dung, TinyMCE self-host qua adapter, đa ngôn ngữ cấu hình được, publish/preview/archive, audit log, media resize, cache, phân quyền qua adapter.

## 2. Tại sao?

PO muốn tái sử dụng CMS của Musica cho nhiều dự án mà hạn chế thay đổi cấu trúc. Toàn bộ điểm hard-code Musica (trang cố định, slug phân quyền, enum block/content, `{vi,en}`, guard/Prisma/User FK, icon, CDN TinyMCE) được chuyển thành cấu hình/adapter; schema giữ nguyên để Musica chuyển sang sau mà không migrate dữ liệu.

## 3. Kết quả

- 327/327 test PASS (gồm 16 test trên Postgres thật), lint 0, typecheck 7/7, build 5/5, coverage 87% statements.
- Schema `cms.prisma` trùng 4 model CMS của Musica (kiểm bằng test so fixture).
- Musica **không bị sửa** (chỉ chạy baseline 212 test CMS — PASS).
- Sửa 4 lỗ hổng/nhược điểm so với Musica: `cta_button.href` chặn `javascript:`; `blockKey` validate khi tạo; preview secret bắt buộc; iframe giới hạn host.
- Chưa: bấm thử UI trên trình duyệt (PO kiểm tra); chưa commit (chờ PO).

## 4. Tại sao có kết quả đó?

- **Tốt:** Spec tách rõ adapter/registry từ đầu nên core không phụ thuộc Musica; fake Prisma trong bộ nhớ cho phép test service nhanh, cộng thêm e2e Postgres thật bắt các vấn đề kiểu dữ liệu (`@db.Uuid`, `TEXT[]`, rollback). `@Inject` tường minh giúp chạy được với Vitest/tsx mà không cần `emitDecoratorMetadata`.
- **Phát hiện giá trị nhờ TDD:** DOMPurify dưới happy-dom trả HTML chưa lọc → chuyển jsdom và thêm cơ chế fail-closed cho client.
- **Trục trặc:** Docker Desktop tự dừng 1 lần; heredoc dài trong shell lỗi parse → chuyển sang ghi file trực tiếp; schema Musica thay đổi giữa chừng (lệch 49 dòng) → trích fixture theo tên model; test timeout dưới coverage → tăng `testTimeout`.
- **Bài học:** quy tắc "không comment tiếng Việt" trong `review-checklist.md` nên được đọc **trước** khi code thay vì ở bước self-review (phải dịch lại 183 dòng).

## Việc tiếp theo

1. PO chạy playground và bấm thử UI (HUONG-DAN-SU-DUNG.md mục 2).
2. PO "Duyệt" → commit theo Conventional Commits (repo mới, nhánh `master`).
3. Pháp lý TinyMCE GPL (Backlog #12).
4. v2: Musica chuyển sang dùng package, Blog, publish registry — [Backlog-Mini-Product-CMS](../../13-Backlogs/Backlog-Mini-Product-CMS.md).

## Cập nhật 2026-11-30 — PO bấm thử UI

PO bấm thử phát hiện 2 lỗi mà 327 test không bắt được: `DataCloneError` khi mở sửa nội dung (lỗi trong package dùng lại) và màn hình trắng ở `/admin` (playground). Đã sửa theo TDD, 331/331 PASS. Bài học: test UI phải dựng dữ liệu giống lúc chạy thật (reactive Proxy); bấm thử trên trình duyệt thật vẫn là bước không thể bỏ.
