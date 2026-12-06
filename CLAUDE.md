# Website Lê Tự Minh

Trả lời người dùng bằng tiếng Việt, ngắn gọn.

## Chạy dự án

- macOS: `./setup.sh` (lần đầu), `./start.sh` (mỗi lần). Windows: `setup.cmd`, `start.cmd`.
- Admin http://localhost:5176/admin, website + API http://localhost:3100.
- `.claude/launch.json` chỉ chạy API và admin, không bật CSDL: chạy trước `LC_ALL=en_US.UTF-8 node scripts/local-db.mjs start` (thiếu `LC_ALL` thì PostgreSQL Homebrew không khởi động).
- Cần Node ≥ 22.13. PostgreSQL 17 chạy riêng cho dự án ở 127.0.0.1:54329, dữ liệu ở `.data/postgres` (`scripts/local-db.mjs`; trên Mac dùng `initdb`/`pg_ctl` của Homebrew `postgresql@17`).
- Dữ liệu thư viện gốc (Thơ, Bài viết, Nhạc) không nằm trong git: `.data/library-mock`, `.data/drive-src/omr2`, `.data/drive-src/omr3`. Nạp vào CSDL: `pnpm run db:import-library` trong `apps/letuminh-api` (`--force` xoá thư viện rồi nạp lại). Cache trang công khai nằm trong tiến trình API: nạp xong phải khởi động lại API.
- Tài khoản admin lấy từ `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong `apps/letuminh-api/.env` (người dùng tự đặt). Không đọc, không in, không commit `.env`.

## Cấu trúc

- `apps/letuminh-api`: NestJS + Prisma. Thư viện ở bảng `lib_*` (`prisma/library.prisma`, migration `0003_library`), API admin `src/library`, trang công khai `src/site/library` (render HTML phía máy chủ, CSS `public/library.css`, nội dung soạn thảo dùng `public/editor.css`). Mã bản nhạc dùng chung với admin ở `src/shared/score`.
- `apps/letuminh-admin`: Vue 3 + Vite. Trang: Tổng quan, Trang chủ (CmsPageEditor), Thơ/Bài viết/Nhạc (`LibraryListView`, `EntryEditorView`, `SongFields`), Chuyên mục.
- `packages/cms-admin`: thư viện admin dùng chung (TinyMCE adapter, `useSortable`, `CmsOrderBar`, CmsPageEditor).
- TinyMCE 8 tự host ở `/tinymce`, nhãn tiếng Việt trong `apps/letuminh-admin/src/library/tinymce-vi.ts`.

## Kiểm tra trước khi giao

- `apps/letuminh-api`: `tsc --noEmit -p tsconfig.json`, `vitest run` (CSDL test riêng, cấu hình trong `vitest.config.ts`).
- `packages/cms-admin`: `vitest run`. Admin và cms-admin: `vue-tsc --noEmit -p tsconfig.json`.
- Gốc: `eslint apps/letuminh-admin/src packages/cms-admin/src apps/letuminh-api/src apps/letuminh-api/seed`.
- Thay đổi giao diện: tự chạy và kiểm tra trong trình duyệt, gồm cả trang công khai.

## Yêu cầu của người dùng

- Làm chuẩn, tự test, thao tác dễ dùng và logic.
- Không viết ghi chú, comment, câu chữ kiểu "văn AI" thừa thãi. Chỉ thêm dòng hướng dẫn cụ thể cho tính năng ẩn hoặc khó dùng.
- Giao diện trang công khai phải giữ nguyên như bản cũ: không lệch dòng, không méo.
- Đổi thứ tự bằng kéo tay nắm rồi "Lưu thứ tự"; không dùng nút lên/xuống. Không có SEO checker, không có thẻ ngôn ngữ.
- Chỉ commit/push khi người dùng bảo. Nhánh chính là `master`.

## Việc đang dở

- Triển khai lên Vibe Host (Mắt Bão): `Dockerfile` + `docker-entrypoint.sh` ở gốc (migrate rồi chạy API; API phục vụ admin đã build ở `/admin`, TinyMCE ở `/tinymce`), hướng dẫn trong `HUONG-DAN-LE-TU-MINH.md`. Dữ liệu chuyển bằng Sao lưu/Khôi phục trong admin (`src/backup`), không đưa dữ liệu vào repo (repo công khai). Chưa triển khai thật: nhắc người dùng đổi mật khẩu CSDL đã lộ trong ảnh chụp và dùng mật khẩu admin mới.
- Mỗi lần nạp thư viện với `--force` để lại ảnh `lib-*.webp` cũ trong thư mục media; có thể dọn.
- `supabase/` ở gốc là mã nguồn Supabase tải về, không thuộc dự án, không commit.
