---
title: UI/UX Style Guideline — Mini Product CMS Chuẩn Giao Diện Musica
type: ui-ux
status: Approved — Đang triển khai
date: 2026-12-01
module: mini-product-cms
refs:
  - "[2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec](../07-Superpowers/Specs/2026-12-01-mini-product-cms-checkseo-musica-ui-master-spec.md)"
  - "[Architecture-Mini-Product-CMS-CheckSeo-And-Musica-UI](../03-Architecture/Architecture-Mini-Product-CMS-CheckSeo-And-Musica-UI.md)"
---

# UI/UX Style Guideline — Mini Product CMS (Musica Parity)

## 1. Bảng màu & Tokens (`--cms-*`)

Kế thừa chính xác hệ màu từ `musica-admin/src/design-system/tokens/colors.css` và `styles/main.css`:

| Token `--cms-*` | Giá trị chuẩn Musica | Vai trò |
|---|---|---|
| `--cms-font-family` | `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` | Font chính |
| `--cms-font-size-base` | `14px` | Cỡ chữ mặc định |
| `--cms-color-shell-bg` | `#f9fafb` | Nền vùng làm việc tổng |
| `--cms-color-bg` | `#ffffff` | Nền card / dialog / bảng |
| `--cms-color-surface` | `#f9fafb` | Nền header bảng / vùng phụ |
| `--cms-color-surface-hover` | `#f3f4f6` | Hover row / sidebar item |
| `--cms-color-border` | `#e5edf5` | Viền card, input, table |
| `--cms-color-text` | `#1f2a37` | Chữ chính |
| `--cms-color-muted` | `#5b6b80` | Chữ mô tả, nhãn phụ |
| `--cms-color-primary` | `#2aa7d8` | Màu nhấn chính (teal/6) |
| `--cms-color-primary-strong` | `#0055c8` | Primary đậm (link / active tab) |
| `--cms-gradient-primary` | `linear-gradient(135deg, #1f6df0 0%, #2aa7d8 55%, #14b8a6 100%)` | Nút bấm Primary (`AdminButton` / `AdminCreateButton`) |
| `--cms-shadow-card` | `0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04)` | Shadow card chính (`elev-1`) |
| `--cms-shadow-primary` | `0 6px 18px 0 rgba(42, 167, 216, 0.14), 0 3px 6px -4px rgba(42, 167, 216, 0.18)` | Shadow nút gradient |
| `--cms-radius` | `8px` | Input / nút phụ |
| `--cms-radius-sm` | `6px` | Nút bấm chuẩn (`--ds-border-radius-sm`) |
| `--cms-radius-lg` | `12px` | Khung bảng nội bộ (`rounded-xl`) |
| `--cms-radius-xl` | `16px` | Unified white card (`rounded-2xl`) |
