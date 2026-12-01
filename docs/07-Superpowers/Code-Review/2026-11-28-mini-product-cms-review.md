---
title: Code Review — Mini Product CMS v1
date: 2026-11-28
module: mini-product-cms
reviewer: AI agent (self-review theo .agent/rules/review-checklist.md) — chờ PO review
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[2026-11-28-mini-product-cms-tdd](../TDD/2026-11-28-mini-product-cms-tdd.md)"
---

# Code Review — Mini Product CMS v1

## Iron Laws

| Mục | Kết quả |
|---|---|
| Spec duyệt | ✅ [2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md) (PO duyệt 2026-11-28) |
| Plan duyệt + tick | ✅ [2026-11-28-mini-product-cms-plan](../Plans/2026-11-28-mini-product-cms-plan.md) — 0 việc chưa làm, 1 việc một phần (14.4 bấm UI) |
| Môi trường cô lập | ⚠️ Repo **mới** `mini-product-CMS/` (git init, nhánh `master`); **không tạo nhánh** theo chỉ thị thường trực của PO |
| Test viết trước | ✅ Mỗi task có log RED (thiếu module / assertion fail) trước GREEN — xem báo cáo TDD |
| Evidence | ✅ 327/327 PASS, lint 0, typecheck 7/7, build 5/5 |

## Code Quality

| Mục | Kết quả |
|---|---|
| Không `any` | ✅ grep 0 kết quả trong production code |
| Không `console.log` sót | ✅ Chỉ có trong CLI/script/seed/`main.ts` playground (output có chủ đích). `console.warn` ở SDK là cảnh báo dev có chủ đích |
| Không TODO/FIXME/HACK | ✅ 0 |
| Không code comment cũ | ✅ |
| Không comment tiếng Việt | ✅ **Đã sửa trong self-review**: 183 dòng / 79 file dịch sang tiếng Anh (script kiểm tra khớp đúng 1 lần mỗi cặp). Chuỗi hiển thị cho người dùng (thông báo lỗi, nhãn UI) vẫn tiếng Việt — là nội dung, không phải comment |
| Error handling | ✅ `CmsHttpException` có mã chuẩn; filter chuyển lỗi lạ → `CMS_INTERNAL_ERROR`, không lộ stack (có test) |
| Lint | ✅ `eslint .` exit 0 |
| TypeScript strict | ✅ `noUncheckedIndexedAccess`, 0 lỗi tsc/vue-tsc |

## Testing

| Mục | Kết quả |
|---|---|
| Unit test service public | ✅ Pages, Blocks, Contents, Media, Preview, Public, Registry, Cache, Audit |
| Integration API | ✅ 10 test HTTP (fake Prisma) + 16 test Postgres thật |
| 0 failures | ✅ 327/327 |
| Coverage ≥ 85% | ⚠️ Tổng **87% statements / 89.5% lines**; branches 76.9%. `cms-admin` 81.8%, `cms-schema` 78.4% (do `cli.ts` 0%) dưới 85% của checklist (Spec NFR-02 đặt 80%/70% → đạt) |
| Edge case | ✅ rỗng/null locale, slug trùng, UUID sai, traversal key, magic bytes giả, token hết hạn/sai trang, rollback transaction |
| Mock external | ✅ S3 (mock SDK), Redis (client giả), TinyMCE (window giả) |

## Security

| Mục | Kết quả |
|---|---|
| Auth guard | ✅ Mọi route admin qua `CmsAuthGuard` + `@CmsRequire`; public không cần |
| Ownership / scope | ✅ `PageScopeService` suy ra trang cha từ page/block/content → `can(actor, perm, { scope })` (AU-04) |
| Validate input | ✅ Zod cho mọi body/query + schema content theo registry |
| Không secret trong code | ✅ Preview secret bắt buộc từ cấu hình (≥32), không fallback. `.env` bị `.gitignore` |
| XSS | ✅ Sanitize server (allowlist tag/attr, iframe host allowlist, `rel=noopener`), client fail-closed |
| Upload | ✅ MIME allowlist + magic bytes + key server sinh + regex + SVG sanitize + giới hạn dung lượng |
| Rate limiting | ❌ **Không có trong core** — để host áp (VD `@nestjs/throttler`). Ghi vào hướng dẫn mục 7? → cần bổ sung khuyến nghị (xem Phát hiện #3) |

## Database

| Mục | Kết quả |
|---|---|
| Migration | ✅ `sql/0001_cms_init.sql` sinh từ `cms.prisma`; playground dùng chính file này |
| Index | ✅ Giữ nguyên index Musica; FK `page_id`, `block_id` có index ghép |
| Transaction | ✅ Mọi ghi + audit trong `$transaction` (test rollback thật trên Postgres) |
| Money | N/A |

## API Contract

| Mục | Kết quả |
|---|---|
| Response format | ✅ Envelope giống `@musica/contracts`; tắt được |
| Status code | ✅ 200/201/400/401/403/404/409/413/500/502 có test |
| Pagination | ✅ list pages + audit logs |
| Swagger tiếng Anh | N/A — v1 không dùng `@nestjs/swagger` (backlog: OpenAPI từ Zod) |

## Git

⚠️ **Chưa commit** — chỉ thị PO: không commit/push khi chưa được phép. Repo `mini-product-CMS` đang ở trạng thái untracked toàn bộ.

## Phát hiện & đề xuất (không chặn nghiệm thu)

| # | Mức | Phát hiện | Đề xuất |
|---|---|---|---|
| 1 | Trung bình | Coverage `cms-admin` branches 52% (thư mục gốc), kéo-thả HTML5 chưa test | Thêm test component cho `useReorder` drag events; e2e Playwright ở v2 |
| 2 | Thấp | `applyRoutePrefix` ghi metadata lên class controller toàn cục → 2 `CmsModule.forRoot` khác prefix trong cùng process sẽ đè nhau | Ghi rõ giới hạn (1 instance CMS / app); v2 có thể sinh controller động |
| 3 | Thấp | Không rate limit sẵn | Bổ sung khuyến nghị `@nestjs/throttler` vào hướng dẫn |
| 4 | Thấp | `HeaderAuthAdapter` playground tin header | Đã ghi cảnh báo rõ trong code + hướng dẫn; không export từ package |
| 5 | Pháp lý | TinyMCE GPLv2+ | PO/Legal xác nhận (Backlog #12) |

## Kết luận

Code đạt chuẩn Clean Code theo checklist sau khi đã tự refactor (dịch comment, sửa 6 lỗi lint, thu hẹp kiểu trong template). Sẵn sàng cho PO review. **Không commit/push cho tới khi PO "Duyệt".**

## Bổ sung 2026-11-30 — sửa lỗi sau khi PO bấm thử UI

- BUG-01 `CmsContentDialog.vue`: `structuredClone(toRaw(...))` — sửa 1 dòng, có comment giải thích, test hồi quy dùng `reactive()`. Đã rà mọi `structuredClone` khác: chỉ ở `cms-core` (server, không có Proxy Vue) → an toàn.
- BUG-02 playground: tách `routes.ts` (thuần dữ liệu, test được), thêm redirect `/admin` + catch-all. Thêm project vitest `playground-admin` (môi trường `node`, không cần thêm dependency).
- Không đụng package khác, không đụng Musica. 331/331 PASS, lint 0, typecheck 7/7. Đạt checklist.

## Bổ sung 2026-12-01 — BUG-03 cài sang dự án khác

- Thêm `scripts/pack-all.mjs`, `scripts/verify-consumer-install.mjs`, script `pack:all` / `verify:install`, `release/` vào `.gitignore`. Không sửa code package.
- Hướng dẫn mục 3.0 mới (tgz + overrides), sửa các lệnh `pnpm add @mini-cms/*` và prompt mục 11.
- Phát hiện quy trình: 331 test đều chạy trong workspace nên không thể bắt lỗi phân phối — từ nay chạy `pnpm verify:install` trước khi gửi bản mới.
