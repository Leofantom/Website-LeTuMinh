# Mini Product CMS

Bộ package CMS dùng lại cho nhiều dự án: **Trang → Khối → Nội dung**, soạn thảo bằng TinyMCE, đa ngôn ngữ, xuất bản và xem trước, lịch sử chỉnh sửa, upload ảnh tự resize. Tách từ CMS của Musica và giữ tương thích 100% với schema của Musica.

👉 **Hướng dẫn đầy đủ: [HUONG-DAN-SU-DUNG.md](./HUONG-DAN-SU-DUNG.md)**

| Package | Vai trò |
|---|---|
| [`@mini-cms/contracts`](./packages/cms-contracts) | Kiểu dữ liệu, Zod schema, preset block/content |
| [`@mini-cms/core`](./packages/cms-core) | Module NestJS: API admin và API public |
| [`@mini-cms/schema`](./packages/cms-schema) | Prisma schema, SQL migration, kiểm tra tương thích |
| [`@mini-cms/admin`](./packages/cms-admin) | Component Vue 3 cho trang quản trị (TinyMCE adapter) |
| [`@mini-cms/sdk`](./packages/cms-sdk) | Client và renderer cho website |

```bash
pnpm install && pnpm db:up
pnpm test && pnpm typecheck && pnpm lint && pnpm build
```

Chạy thử: xem [mục 2 của hướng dẫn](./HUONG-DAN-SU-DUNG.md#2-chạy-thử-playground-trong-5-phút).
