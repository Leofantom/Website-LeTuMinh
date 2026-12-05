# Website Lê Tự Minh

## Chạy

1. Lần đầu: chạy `setup.cmd` (không cần quyền admin, không cần Docker).
2. Mỗi lần dùng: chạy `start.cmd`, giữ cửa sổ mở.
   - Website: http://localhost:3100
   - Quản trị: http://localhost:5176 (email và mật khẩu trong `apps/letuminh-api/.env`)

Đổi mật khẩu: sửa `ADMIN_PASSWORD` trong `.env` (từ 8 ký tự; tên đăng nhập là `ADMIN_EMAIL`), đổi luôn `SESSION_SECRET` để đăng xuất mọi thiết bị, rồi chạy lại `start.cmd`.

## Cấu trúc

- `apps/letuminh-api`: API và trang public render phía máy chủ. `src/registry.ts` khai báo loại nội dung, `src/site/home.ts` dựng HTML, `public/site.css` là CSS gốc từ `le-tu-minh-fn.html`.
- `apps/letuminh-admin`: trang quản trị.
- `.data/`: database và ảnh. **Không nằm trong git, hãy sao lưu thư mục này** (tắt `start.cmd` trước khi chép).

## Chuyển sang Supabase

Database: đặt `DATABASE_URL` là connection string (direct hoặc session pooler) của Supabase, rồi chạy `db:migrate` và `db:seed`. Migration bật RLS để API công khai của Supabase không đọc/ghi được các bảng CMS.
Ảnh: tạo bucket public, đặt `STORAGE=s3` và các biến `S3_*`. Nội dung đã sửa ở máy và ảnh trong `.data/media` cần chép sang riêng.
Đăng nhập quản trị không phụ thuộc Supabase Auth.
