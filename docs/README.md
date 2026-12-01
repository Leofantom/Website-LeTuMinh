# Tài liệu thiết kế Mini Product CMS

Tài liệu thiết kế, kế hoạch và báo cáo của Mini Product CMS v1. Bản gốc được viết trong vault Obsidian của dự án Musica (nơi CMS được tách ra), rồi sao chép vào đây để ai clone repo cũng đọc được.

> Muốn **dùng** CMS: đọc [HUONG-DAN-SU-DUNG.md](../HUONG-DAN-SU-DUNG.md). Thư mục này giải thích **vì sao** CMS được thiết kế như vậy, phục vụ khi cần sửa hoặc mở rộng chính CMS.

## Nên đọc theo thứ tự

| # | Tài liệu | Nội dung |
|---|---|---|
| 1 | [Master Spec](07-Superpowers/Specs/2026-11-28-mini-product-cms-master-spec.md) | Mục lục tổng, phạm vi v1, những điểm thực tế khác với spec |
| 2 | [ADR-0021](04-ADR/ADR-0021-Mini-Product-CMS-Reusable-Packages.md) | Quyết định kiến trúc: vì sao tách thành package + adapter, các phương án đã loại |
| 3 | [SRS](02-SRS/SRS-Mini-Product-CMS.md) | Yêu cầu chức năng và phi chức năng |
| 4 | [Kiến trúc](03-Architecture/Architecture-Mini-Product-CMS.md) | Cấu trúc package, luồng dữ liệu, cách cấu hình |
| 5 | [API](05-API/API-Mini-Product-CMS.md) | Chi tiết từng endpoint, request/response, mã lỗi |
| 6 | [Database](06-Database/DB-Mini-Product-CMS.md) | 4 bảng, index, tương thích với schema Musica |
| 7 | [Testing Spec](08-Testing/Testing-Spec-Mini-Product-CMS.md) | Chiến lược và danh sách ca kiểm thử |
| 8 | [Backlog](13-Backlogs/Backlog-Mini-Product-CMS.md) | Việc còn tồn đọng, kế hoạch v2 |
| 9 | [Spec CheckSeo & UI Musica](07-Superpowers/Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md) | Đặc tả tích hợp CheckSeo 13 tiêu chí & đồng bộ giao diện CMS chuẩn Musica |

## Quá trình làm

| Tài liệu | Nội dung |
|---|---|
| [Brainstorming](07-Superpowers/Brainstorming/2026-11-28-mini-product-cms.md) | Khảo sát CMS Musica, các phương án tách |
| [Plan](07-Superpowers/Plans/2026-11-28-mini-product-cms-plan.md) | Kế hoạch triển khai theo task |
| [Báo cáo TDD](07-Superpowers/TDD/2026-11-28-mini-product-cms-tdd.md) | Nhật ký RED → GREEN, kết quả test, các lỗi phát hiện sau khi bấm thử |
| [Code Review](07-Superpowers/Code-Review/2026-11-28-mini-product-cms-review.md) | Tự đánh giá theo checklist, các phát hiện còn mở |
| [Retrospective](07-Superpowers/Retrospective/2026-11-28-mini-product-cms-retro.md) | Tổng kết, bài học |

## Lưu ý

- Tài liệu nhắc tới đường dẫn trong các repo Musica (`musica-api/...`, `musica-admin/...`). Đó là nơi CMS gốc được khảo sát; các repo đó **không** nằm trong repo này.
- Tên thư mục cũ `mini-product-CMS` trong tài liệu chính là repo `CMS_mini` hiện tại.
- Đây là bản sao tại thời điểm 2026-12-01. Khi thiết kế thay đổi, cập nhật trực tiếp các file ở đây.
