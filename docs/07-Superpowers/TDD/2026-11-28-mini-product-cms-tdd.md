---
title: TDD Report — Mini Product CMS v1
date: 2026-11-28
module: mini-product-cms
refs:
  - "[2026-11-28-mini-product-cms-master-spec](../Specs/2026-11-28-mini-product-cms-master-spec.md)"
  - "[2026-11-28-mini-product-cms-plan](../Plans/2026-11-28-mini-product-cms-plan.md)"
---

# TDD Report — Mini Product CMS v1

## Baseline

```
🛡️ BASELINE CHECK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📂 Repo mới: mini-product-CMS (git init, nhánh master, CHƯA commit — theo chỉ thị PO)
📂 Musica (chỉ chạy, không sửa): musica-api `npx jest src/modules/cms`
🧪 Musica CMS baseline: 26 suites / 212 tests PASS
🏗️ Repo mới: smoke test 1/1 PASS sau pnpm install
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## Chu trình RED → GREEN theo task

| Task | RED (log) | GREEN | Ghi chú |
|---|---|---|---|
| 1 contracts | 6 suite FAIL `Cannot find module '../define'…` | 7 file / 103 test PASS → bỏ smoke: 102 | tsc 0 lỗi |
| 2 schema | 2 suite FAIL (thiếu `check-compat`, thiếu SQL) | 22 test PASS | cms.prisma trùng fixture Musica (bỏ qua relation User) |
| 3–9 core | 12 suite FAIL (thiếu module) | 12 file / 130 test PASS lần chạy đầu | tsc phát hiện 3 lỗi chữ ký adapter (Noop cache, Memory storage) → sửa → 0 lỗi |
| 10 playground-api | 3 suite FAIL `Cannot find module '../../src/app.module'` (globalSetup migrate DB test đã chạy được) | 16 test PASS trên **Postgres 16 thật** (Docker) | Test rollback viết lần đầu bị đệ quy vô hạn → viết lại bằng Proxy bọc `tx` |
| 11 sdk | 2 suite FAIL | 2 test FAIL thật: **DOMPurify dưới happy-dom trả nguyên HTML chưa lọc** | Đổi env → jsdom; thêm test RED fail-closed → code tự kiểm DOMPurify, escape nếu lỗi → 17 PASS |
| 12–13 admin | 4 suite FAIL (thiếu module) | 40 test PASS lần đầu | vue-tsc báo 3 lỗi kiểu mock `vi.fn()` trong test → khai báo tham số → 0 lỗi |
| 16 toàn repo (lần 1) | — | 326/327; **1 FAIL: AU-01 timeout 5842ms** | Không phải lỗi logic (chạy riêng 337ms) — boot Nest dưới coverage + 6 project song song → `testTimeout: 20000` cho core |

## Kết quả cuối (sau self-review: dịch comment sang tiếng Anh, sửa lint)

```
$ npx eslint .                → exit 0 (0 error, 0 warning)
$ npx vitest run --coverage   → Test Files 30 passed (30) · Tests 327 passed (327)
Statements 87% (2016/2317) · Branches 76.91% · Functions 83.33% · Lines 89.51%
  cms-contracts/src 99.32% · cms-core/src 97.36% · cms-sdk/src 93.18% · cms-admin/src 81.81% · cms-schema/src 78.37% (statements, thư mục gốc src)
$ pnpm -r run typecheck       → 7/7 project Done (tsc + vue-tsc)
$ pnpm -r --filter ./packages/** run build → 5/5 package build thành công
```

| Project | Test |
|---|---|
| contracts | 102 |
| schema | 22 |
| core (unit + HTTP e2e với fake Prisma) | 130 |
| playground-api (e2e Postgres thật) | 16 |
| sdk | 17 |
| admin | 40 |
| **Tổng** | **327** |

## Kiểm tra chạy thật (ngoài test)

- `playground-api` chạy `tsx src/main.ts`: `GET /api/v1/cms/pages/trang-chu` → `success: true`, 4 block (sau `db:seed`); admin không actor → 401.
- `playground-admin` (Vite): `/`, `main.ts`, 8 SFC của `@mini-cms/admin`, `/tinymce/tinymce.min.js` đều HTTP 200 (biên dịch thành công); proxy `/api` tới API OK.
- **Chưa** bấm thử UI trên trình duyệt (phiên AI không có công cụ điều khiển trình duyệt) → PO kiểm tra theo §2.7 [Testing-Spec-Mini-Product-CMS](../../08-Testing/Testing-Spec-Mini-Product-CMS.md).

## Điểm chưa phủ test (thừa nhận)

- `useReorder` phần xử lý sự kiện kéo-thả HTML5 (43% statements) — nút lên/xuống đã test; kéo-thả cần trình duyệt thật.
- `cms-schema/src/cli.ts` (0%) — wrapper CLI; logic `compareCmsSchemas` đã phủ đầy đủ.
- `CmsDialog` đóng bằng phím Esc/click nền chưa có test.

## Sửa lỗi sau khi PO bấm thử UI (2026-11-30)

| Bug | Hiện tượng | Nguyên nhân | RED | GREEN |
|---|---|---|---|---|
| BUG-01 (`@mini-cms/admin`) | Bấm **Sửa** nội dung có sẵn → hộp thoại không mở, Console `DataCloneError` | `CmsContentDialog` gọi `structuredClone` lên prop là reactive Proxy của Vue | Test mới truyền `reactive(content)` → `DataCloneError: #<Object> could not be cloned` | `structuredClone(toRaw(props.content).content)`; test kiểm thêm bản gốc không bị sửa |
| BUG-02 (playground) | Nút "Bắt đầu" (seed, `href: /admin`) → màn hình trắng | Router không có `/admin` và không có route bắt đường dẫn lạ | Tách `routes.ts` + project vitest `playground-admin`; 2 test FAIL (`expected '/admin' to be '/admin/pages'`) | Thêm redirect `/admin` và catch-all `/:pathMatch(.*)*` → `/admin/pages` |

```
$ npx vitest run      → Test Files 31 passed (31) · Tests 331 passed (331)   (+4 test)
$ npx eslint .        → exit 0
$ pnpm -r run typecheck → 7/7 Done
```

**Bài học:** test component truyền object thường nên không bắt được lỗi Proxy. Test cho dialog/form nhận dữ liệu từ danh sách phải truyền `reactive(...)` giống lúc chạy thật.

## BUG-03 — Không cài được package sang dự án khác (2026-12-01)

| | |
|---|---|
| Hiện tượng | Làm đúng mục 3 hướng dẫn: `file:../CMS_mini/packages/cms-core` → `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`; `pnpm pack` riêng lẻ → `@mini-cms/contracts is not in the npm registry` |
| Nguyên nhân | `core`/`admin`/`sdk` phụ thuộc `@mini-cms/contracts` bằng `workspace:*`; ngoài workspace không phân giải được, còn bản `.tgz` thì đi tìm `contracts` trên npm |
| RED | `scripts/verify-consumer-install.mjs` (đóng gói → cài vào thư mục tạm ngoài workspace → import) chạy thất bại |
| GREEN | `scripts/pack-all.mjs` (`pnpm pack:all`: build + pack 5 package vào `release/` + in cấu hình) và hướng dẫn khai báo `overrides` trong `pnpm-workspace.yaml` của dự án nhận → `CONSUMER INSTALL OK: contracts, core, schema, sdk, admin` |

```
$ pnpm verify:install   → CONSUMER INSTALL OK (5 package cài + import được)
$ npx vitest run        → 31 files · 331 passed
$ npx eslint .          → exit 0
$ pnpm -r run typecheck → 7/7 Done
```

Ghi chú: `verify:install` không nằm trong `pnpm test` (mất ~1,5 phút, cần mạng/store pnpm), chạy trước mỗi lần phát hành. Đường npm (`"overrides"` trong package.json) mới chỉ ghi hướng dẫn, chưa kiểm tra tự động.

## BUG-04 — TinyMCE 404 sau khi clone / chạy Vite trực tiếp (2026-12-01)

| | |
|---|---|
| Hiện tượng | Ô soạn thảo báo "Không tải được TinyMCE từ /tinymce/tinymce.min.js", Console `404` |
| Nguyên nhân | TinyMCE chỉ có khi script `predev` copy `node_modules/tinymce` vào `public/tinymce` (bị `.gitignore`). Chạy `vite` trực tiếp, hoặc thư mục bị xoá → mất TinyMCE. Kiểm tra cũ chỉ xem mã HTTP 200 nên bị trang HTML dự phòng của Vite đánh lừa |
| RED | `vite-plugins/__tests__/tinymce-self-host.spec.ts` — `Cannot find module '../tinymce-self-host'` |
| GREEN | Plugin Vite `tinymceSelfHost()`: dev phục vụ thẳng từ `node_modules/tinymce` (đúng Content-Type, file lạ/traversal → 404 thay vì HTML), build copy vào `dist/tinymce` (bỏ `.d.ts`). Bỏ `predev`/`prebuild`/`copy-tinymce.mjs` và dòng `.gitignore` |

```
$ npx vitest run        → 34 files · 350 passed (gồm 4 test plugin + test CheckSeo)
$ npx eslint .          → exit 0
$ pnpm -r run typecheck → 7/7 Done
$ pnpm build (playground-admin) → dist/tinymce có đủ, 0 file .d.ts
$ curl /tinymce/tinymce.min.js → 200 text/javascript (nội dung "TinyMCE version 8.11.0")
```

**Bài học:** kiểm tra file tĩnh phải xem Content-Type/nội dung, không chỉ mã 200 (SPA fallback trả 200 cho mọi đường dẫn).
