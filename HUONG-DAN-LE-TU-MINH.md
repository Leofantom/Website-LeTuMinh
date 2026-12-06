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

## Đưa lên Vibe Host (Mắt Bão)

Repo có sẵn `Dockerfile`: một container chạy cả website, API và trang quản trị (`/admin`) ở cổng 3000.

1. **Cơ sở dữ liệu**: tạo PostgreSQL trên Vibe Host, lấy chuỗi kết nối nội bộ dạng `postgresql://user:matkhau@host:5432/tencsdl`.
2. **Triển khai website** → nguồn **Git URL**:
   - Địa chỉ kho mã: `https://github.com/Leofantom/Website-LeTuMinh`, nhánh `master`.
   - Kiểu build: Dockerfile. Cổng: `3000`. Kiểm tra sức khoẻ (nếu có ô này): `/api/health`.
3. **Biến môi trường**:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | chuỗi kết nối ở bước 1 |
   | `ADMIN_EMAIL` | tên đăng nhập quản trị |
   | `ADMIN_PASSWORD` | mật khẩu quản trị, từ 12 ký tự |
   | `SESSION_SECRET` | chuỗi ngẫu nhiên từ 32 ký tự |
   | `CMS_PREVIEW_SECRET` | chuỗi ngẫu nhiên khác, từ 32 ký tự |
   | `SITE_URL` | địa chỉ website, ví dụ `https://letuminh.vn` |

   Tạo chuỗi ngẫu nhiên trên Mac: `openssl rand -hex 24`.
4. Sau lần triển khai đầu: **Cài đặt → Thư mục lưu trữ riêng** → thêm `/app/data` (nơi lưu ảnh tải lên), rồi triển khai lại. Thiếu bước này thì mỗi lần triển khai lại sẽ mất ảnh.
5. Bấm triển khai. Lần chạy đầu tự tạo bảng trong CSDL; trang chủ báo "Trang đang được cập nhật" cho tới khi nạp dữ liệu.
6. **Chuyển dữ liệu từ máy sang**: ở máy, chạy `start.sh`, vào http://localhost:5176/admin → Tổng quan → **Tải bản sao lưu**. Trên Vibe Host, vào `https://<địa chỉ website>/admin` → Tổng quan → **Khôi phục từ file…**, chọn file vừa tải. Việc này thay toàn bộ nội dung trên website bằng nội dung trong file.

Sau này chỉ cần push lên `master` rồi triển khai lại; dữ liệu nằm trong CSDL và volume nên không mất.
