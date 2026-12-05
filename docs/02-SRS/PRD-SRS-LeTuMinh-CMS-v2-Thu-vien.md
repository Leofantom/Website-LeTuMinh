---
title: PRD/SRS — CMS Lê Tự Minh v2 (Thư viện Thơ · Bài viết · Nhạc + sửa trải nghiệm biên tập)
type: prd-srs
status: Draft — chờ anh duyệt trước khi lập trình
date: 2026-12-04
module: letuminh-cms-v2
refs:
  - "[SRS-Mini-Product-CMS](SRS-Mini-Product-CMS.md)"
  - "Wireframe: docs/wireframes/cms-v2.html"
---

# PRD/SRS — CMS Lê Tự Minh v2

> Mục đích: chốt **cần xây gì và vì sao** trước khi nối front-end (Thơ / Bài viết / Nhạc) vào CMS.
> Tài liệu đi kèm bộ wireframe `docs/wireframes/cms-v2.html`. Mọi mã yêu cầu (FR-xx, UX-xx) đều dẫn chiếu sang wireframe tương ứng.

---

## 1. Bối cảnh & vấn đề

### 1.1 Hiện trạng front-end (đã duyệt giao diện)

| Khu vực | URL | Dữ liệu cần |
|---|---|---|
| Trang chủ | `/` | 10 section (menu, đầu trang, chân dung, cuộc đời, âm nhạc, thơ, cộng đồng, tin tức, thư viện ảnh, chân trang) |
| Thơ | `/tho`, `/tho/{chuyên-mục}#{bài}` | 4 chuyên mục, 38 bài; mỗi bài = khổ thơ, ngày |
| Bài viết | `/bai-viet`, `/bai-viet/{chuyên-mục}`, `/bai-viet/{chuyên-mục}/{bài}` | 5 chuyên mục, 53 bài; ảnh bìa, tác giả, nguồn báo, nội dung nhiều đoạn + ảnh, có loại "chỉ trích đoạn + link gốc" |
| Nhạc | `/nhac`, `/nhac/{bài}` | 3 nhóm, 43 bài; tên gốc, nhạc sĩ, lời Việt, **bản ký âm MusicXML có lời**, trình phát piano, video YouTube tuỳ chọn |

Hiện các trang này đọc từ `.data/library-mock/content.json` (dựng từ Google Drive + OCR/OMR). Chỉ duy nhất `src/site/library/content.ts` cần đổi nguồn khi nối CMS.

### 1.2 Hiện trạng CMS (đã đọc code `packages/cms-*`, `apps/letuminh-admin`)

Mô hình hiện tại là **Page → Block → Content** (JSON tự do theo schema Zod). Phù hợp cho *trang chủ dạng section*, **không phù hợp** cho thư viện hàng trăm bản ghi có URL riêng.

### 1.3 Lỗ hổng & điểm bất tiện đã phát hiện (audit)

| # | Vấn đề | Bằng chứng trong code | Hậu quả |
|---|---|---|---|
| G1 | **Sửa trực tiếp lên trang đang công khai.** Trạng thái chỉ ở cấp Page; mọi thay đổi block/content ghi thẳng DB và lên site ngay | `public-pages.service.ts` chỉ kiểm `page.status`; block/content không có bản nháp | Sửa dở là người xem thấy ngay; không có "lưu nháp → duyệt → xuất bản" |
| G2 | **Sắp xếp section/nội dung lưu ngay khi kéo thả hoặc bấm ↑↓**, không xác nhận, không hoàn tác | `useReorder` → `persistBlockOrder` gọi API tức thì | Kéo nhầm là trang chủ đổi thứ tự trên site thật |
| G3 | **Ẩn/hiện section, Xuất bản / Gỡ / Lưu trữ trang** chạy ngay một cú bấm | `toggle()`, `transition()` không gọi `confirm` | Một cú bấm nhầm có thể gỡ cả trang chủ |
| G4 | Xác nhận xoá dùng `window.confirm` gốc của trình duyệt, câu chung chung "Bạn chắc chắn muốn xoá?" | `plugin.ts`, `i18n.ts` | Không nói xoá *cái gì*, có mất dữ liệu con không, không đồng bộ giao diện |
| G5 | **Tab ngôn ngữ "VI" thừa.** Site chỉ có `locales: ['vi']` nhưng ô nhập vẫn hiện tab/nhãn `VI` | `CmsLocalizedInput.vue`, `CmsLocalizedRichText.vue`, bộ chọn locale ở SEO | Rối mắt, người biên tập không hiểu |
| G6 | Trạng thái hiển thị kiểu "Đã xuất bản · published" (lộ mã tiếng Anh) | `CmsPageEditor.vue` dòng status | Thiếu chuyên nghiệp |
| G7 | Trường ảnh hiện **object key thô** (`media/abc/…webp`), không có thư viện ảnh để chọn lại ảnh đã tải | `CmsImageField.vue` | Tải trùng ảnh, không quản lý được |
| G8 | Danh sách content chỉ hiện "chuỗi đầu tiên tìm thấy" làm tóm tắt | `CmsContentList.summary()` | Khó nhận ra mục nào là mục nào |
| G9 | Không có khái niệm **bộ sưu tập / bản ghi** (bài thơ, bài viết, bài hát), **chuyên mục**, URL riêng, phân trang, tìm kiếm, lọc | schema chỉ có 4 bảng cms_* | Không thể quản lý 134 tác phẩm hiện có một cách hợp lý |
| G10 | Không có chỗ quản lý **cấu trúc site** (menu, các trang con, chuyên mục) tập trung; menu là content trong block `site_nav`, link gõ tay | `registry.ts` `nav_link` | Đổi slug chuyên mục là gãy link menu |
| G11 | Không có cảnh báo **rời trang khi chưa lưu** | các dialog/editor | Mất nội dung đang gõ |
| G12 | Không có nhật ký có thể **khôi phục** (audit log chỉ để xem) | `CmsAuditLogPanel.vue` | Sửa sai không quay lại được |

> Ghi chú: "quản lý các size" trong góp ý được hiểu là **các trang/chuyên mục của site (site structure)**. Nếu anh muốn nói *kích cỡ ảnh* (preset ảnh: bìa, thumbnail, OG…), xem FR-M03.

---

## 2. Mục tiêu & chỉ số thành công

1. Biên tập viên **không biết kỹ thuật** tự thêm/sửa một bài thơ, bài viết, bài hát (kể cả bản nhạc có lời) mà không cần lập trình viên.
2. **Không thao tác nào ảnh hưởng site công khai mà không qua bước xác nhận** rõ ràng (nêu tên đối tượng + hậu quả).
3. Mọi thay đổi trên site công khai đều **có nháp, xem trước và hoàn tác được** (khôi phục phiên bản).
4. Nhập lại toàn bộ dữ liệu mock hiện có (38 thơ, 53 bài viết, 43 bài hát + ảnh + bản nhạc) bằng script, **không gõ tay**.

Chỉ số: thêm một bài hát mới có MusicXML sẵn ≤ 5 phút; ghép lời cho một bài 2 lời ≤ 15 phút; 0 thao tác "một cú bấm" thay đổi site công khai.

## 3. Người dùng

| Vai trò | Nhu cầu | Quyền |
|---|---|---|
| **Biên tập viên** (thư ký/người nhà) | Gõ thơ, dán bài báo, tải ảnh, tải bản nhạc | Tạo/sửa nháp, gửi duyệt |
| **Người duyệt** (anh / chủ site) | Xem trước, xuất bản, gỡ | Mọi quyền nội dung |
| **Quản trị kỹ thuật** | Cấu trúc site, menu, tài khoản, SEO kỹ thuật | Toàn quyền |

v2 có thể gộp Người duyệt + Quản trị thành 1 tài khoản; nhưng mô hình quyền phải sẵn 3 vai trò.

---

## 4. Kiến trúc thông tin (IA) của trang quản trị

```
Bảng điều khiển
├── Trang chủ            (các section — mô hình Page/Block/Content hiện có, sửa G1–G3)
├── Thư viện
│   ├── Thơ              (bộ sưu tập: Bài thơ)
│   ├── Bài viết         (bộ sưu tập: Bài viết)
│   └── Nhạc             (bộ sưu tập: Bài hát)
├── Chuyên mục           (CRUD chuyên mục của Thơ / Bài viết / nhóm Nhạc, kéo thả thứ tự)
├── Menu & cấu trúc site (menu chính, chân trang — chọn đích từ danh sách, không gõ URL)
├── Thư viện media       (ảnh, PDF, MusicXML, audio)
├── Chờ duyệt / Lịch sử  (danh sách nháp chờ xuất bản, khôi phục phiên bản)
└── Cài đặt              (SEO chung, preset ảnh, tài khoản)
```

Wireframe: **W1 — Khung quản trị & bảng điều khiển**.

---

## 5. Mô hình dữ liệu đề xuất

Giữ nguyên 4 bảng `cms_*` cho Trang chủ. Thêm **bộ sưu tập (collection)** dùng chung một khuôn:

```
cms_categories   id, collection ('poem'|'article'|'song'), slug, title, description,
                 display_order, is_visible, created_at, updated_at
cms_entries      id, collection, category_id, slug (unique trong collection),
                 status ('draft'|'review'|'published'|'archived'),
                 published_at, scheduled_at,
                 data (jsonb, theo schema của collection — bản ĐÃ XUẤT BẢN),
                 draft (jsonb | null — bản nháp đang sửa),
                 seo (jsonb: title, description, og_image_key),
                 display_order, created_by, updated_by, created_at, updated_at
cms_revisions    id, entity_type, entity_id, snapshot (jsonb), actor_id, note, created_at
cms_media        id, kind ('image'|'pdf'|'musicxml'|'audio'), object_key, file_name,
                 mime, size, width, height, alt, created_by, created_at
```

Nguyên tắc **nháp tách khỏi bản công khai** (giải G1): site chỉ đọc `data`; trình biên tập ghi vào `draft`; nút **Xuất bản** chép `draft → data` và tạo một `cms_revisions`. Áp dụng tương tự cho Block/Content của Trang chủ (thêm cột `draft` hoặc bảng `cms_page_drafts`).

### 5.1 Schema từng collection

**Bài thơ (`poem`)**
| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| title | text ≤120 | ✔ | |
| slug | text | ✔ | tự sinh từ tiêu đề, sửa được; dùng làm `#neo` |
| category | FK | ✔ | Thơ sáng tác / Dịch thơ Nga / … |
| date | date hoặc text tự do | | "25/10/2023" hoặc "1975" |
| body | **văn bản thuần**, mỗi dòng 1 câu, dòng trống = tách khổ | ✔ | Không dùng rich text — tránh định dạng rác khi dán |
| excerpt | text | | Tự lấy 3 câu đầu nếu bỏ trống |
| note | text | | Hoàn cảnh sáng tác, chú thích |
| original | text | | Với thơ dịch: tên & tác giả nguyên tác |

**Bài viết (`article`)**
| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| title, slug, category | | ✔ | |
| date, author | | | |
| source | {name, url} | | Tên báo + link gốc |
| excerptOnly | bool | | Bài báo của người khác: chỉ hiện trích đoạn + nút "Đọc bài gốc" (bản quyền) |
| cover | media (ảnh) + alt + tâm ảnh | | |
| excerpt | text ≤300 | | Tự sinh từ đoạn đầu nếu trống |
| body | rich text (TinyMCE) giới hạn: đoạn, tiêu đề phụ, đậm/nghiêng, trích dẫn, ảnh có chú thích, link | ✔ | Dán từ Word/web tự làm sạch |
| readingMinutes | số | | Tự tính |

**Bài hát (`song`)** — xem chi tiết §6
| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| title, slug, group | | ✔ | group = nhóm Nhạc (Dịch nhạc Nga / Phổ thơ / Sáng tác) |
| originalTitle | text | | Ví dụ "Журавли" |
| composer | text | | Nhạc sĩ |
| lyricist / translator | text | | Lời Việt / Thơ |
| creditLine | text | | Tự ghép từ 3 trường trên, sửa được |
| score | media MusicXML (chuẩn hoá) | | Nguồn chính để vẽ khuông + phát piano |
| scoreSource | 'musicxml' \| 'abc' \| 'omr' | | Bản nhạc được tạo bằng cách nào |
| abcText | text | | Nếu soạn bằng ABC |
| lyricsText | text thuần, `[1]`/`[2]` đánh dấu lời | | **Lời để đọc & SEO** — luôn hiện dưới bản nhạc, kể cả khi chưa có khuông |
| lyricsMap | text (cú pháp ghép lời) | | Dùng để gắn lời vào nốt (§6.3) |
| tempo | số | | Mặc định lấy trong MusicXML |
| pdf | media | | Bản PDF gốc để tải về (tuỳ chọn) |
| audio | media | | File ghi âm thật (tuỳ chọn, ưu tiên hơn piano) |
| video | URL YouTube | | Thẻ video ẩn khi trống (đã làm) |
| note | text | | Ghi chú biểu diễn |

---

## 6. Phần khó: Biên tập nhạc

### 6.1 So sánh các cách đưa bản nhạc vào

| Cách | Người dùng làm gì | Có lời? | Độ chính xác | Chi phí xây | Đánh giá |
|---|---|---|---|---|---|
| **A. Tải MusicXML / MXL** | Xuất từ MuseScore (miễn phí), Sibelius, Finale, Dorico rồi tải lên | ✔ có sẵn nếu đã gõ lời trong phần mềm | Cao nhất — đây là chuẩn trao đổi bản nhạc | Thấp (đã có trình vẽ OSMD + piano) | **Khuyến nghị làm đường chính** |
| **B. Soạn ký âm dạng chữ (ABC)** | Gõ nốt dạng chữ, ví dụ `D2 E F G \| A4`, xem khuông vẽ trực tiếp bên cạnh; lời gõ dòng `w:` | ✔ (dòng `w:` gắn lời theo nốt) | Cao, nếu người gõ biết ABC | Trung bình (editor + abcjs xem trực tiếp + chuyển ABC→MusicXML phía server) | **Giai đoạn 2** — để sửa nhanh vài nốt/bài ngắn ngay trong CMS |
| **C. Tải MIDI** | Tải file .mid | ✘ (MIDI thường không có lời; file karaoke .kar có nhưng hiếm) | Thấp: MIDI chỉ là "phím bấm lúc nào", mất phách, dấu nối, chia ô nhịp phải đoán | Trung bình | **Chỉ làm nguồn phụ**: chuyển sang MusicXML rồi bắt buộc ghép lời + soát lại |
| **D. Tải PDF / ảnh → nhận dạng (OMR)** | Tải PDF bản in | ✘ (OMR đọc lời rất kém với tiếng Việt) | Trung bình–thấp; cần soát từng ô nhịp (như 43 bài vừa làm) | Cao (Audiveris chạy server) | **Chỉ là công cụ nhập liệu hỗ trợ**, không phải nguồn tin cậy |
| **E. Trình soạn nhạc kéo-thả trong CMS** | Click đặt nốt lên khuông | ✔ | Cao | **Rất cao** (tự viết) hoặc phụ thuộc dịch vụ trả phí nhúng (Flat.io, Noteflight) | Không khuyến nghị ở v2 |

**Kết luận:** nguồn chuẩn lưu trong hệ thống luôn là **MusicXML** (site đang vẽ và phát từ MusicXML). Mọi cách nhập (A/B/C/D) đều quy về MusicXML. PDF gốc lưu kèm để tải về.

### 6.2 Luồng tạo một bài hát mới (wireframe W5)

1. **Thông tin** — tên, nhóm, tên gốc, nhạc sĩ, lời Việt, tempo, video YouTube.
2. **Bản nhạc** — chọn một trong:
   - Tải MusicXML/MXL (khuyến nghị) → hệ thống kiểm tra ngay: số ô nhịp, nhịp, giọng, **ô nhịp sai trường độ** (đếm phách), có lời hay chưa.
   - Soạn ABC (giai đoạn 2).
   - Tải MIDI → chuyển đổi → cảnh báo "cần soát và ghép lời".
   - Tải PDF → (tuỳ chọn) chạy nhận dạng → ra MusicXML nháp → cảnh báo "cần soát".
   - Không có bản nhạc: chỉ tải PDF/ảnh → trang hiện ảnh bản nhạc + lời dạng chữ (đã có kiểu hiển thị này).
3. **Lời** — dán lời thuần (để đọc/SEO). Nếu MusicXML **chưa có lời** hoặc lời sai → mở **Trình ghép lời** (§6.3).
4. **Xem trước** — đúng giao diện trang `/nhac/{slug}`: khuông + lời + nghe thử piano.
5. **Lưu nháp / Gửi duyệt / Xuất bản** (có xác nhận).

### 6.3 Trình ghép lời vào nốt (giải "ghép lời vào vẫn khó")

Đây là phần đã chứng minh được khi làm 43 bài: em đã viết công cụ ghép lời theo **cú pháp đơn giản**, chỉ cần đưa vào CMS dưới dạng giao diện trực quan:

- Hệ thống tự tách giai điệu thành **dãy nốt có thể hát** (bỏ qua nốt bị nối dây, nốt trong luyến).
- Người biên tập gõ lời bình thường, mỗi chữ (âm tiết tiếng Việt) tự rơi vào một nốt theo thứ tự.
- Ký hiệu khi cần chỉnh (hiện bảng gợi ý ngay cạnh ô gõ):

| Ký hiệu | Nghĩa | Ví dụ |
|---|---|---|
| `[1]`, `[2]` | Bắt đầu lời 1, lời 2 | `[2] Ngày mai…` |
| `chữ_` | Chữ ngân thêm 1 nốt (`__` = 2 nốt) | `đau_` |
| `+` | Bỏ qua 1 nốt (nốt nhạc dạo / không lời) | `+ + Đà` |
| `@17` | Nhảy tới ô nhịp 17 | `@17 Đà đá` |
| `^chữ` | Hát trên nốt đang trong luyến | `^của` |
| `chữ*` | Ngân (vocalise) tới mốc `@` kế tiếp | `A*` |

- **Xem trực tiếp**: khuông nhạc vẽ lại sau mỗi lần gõ, chữ hiện dưới nốt; ô nhịp nào **thừa/thiếu chữ** tô màu cảnh báo; bấm vào nốt → con trỏ nhảy tới chữ tương ứng.
- Đầu ra: MusicXML mới có lời; bản gốc không lời vẫn giữ để ghép lại khi cần.

### 6.4 Kiểm tra tự động khi lưu bản nhạc (FR-S05)

- Trường độ từng ô nhịp khớp số chỉ nhịp (phát hiện lỗi OMR/MIDI).
- Số chữ lời ↔ số nốt hát được ở mỗi lời.
- Tempo hợp lệ (20–240).
- Cảnh báo không chặn lưu nháp; **chặn xuất bản** nếu bản nhạc không vẽ được.

---

## 7. Yêu cầu chức năng

### 7.1 Bộ sưu tập (Thơ / Bài viết / Nhạc)

| Mã | Yêu cầu | Wireframe |
|---|---|---|
| FR-C01 | Danh sách: tìm theo tên, lọc chuyên mục + trạng thái, sắp xếp theo ngày/tên/thứ tự tay, phân trang 20/50 | W2 |
| FR-C02 | Mỗi dòng hiện: ảnh nhỏ/biểu tượng, tên, chuyên mục, trạng thái (nhãn tiếng Việt), ngày sửa, người sửa; với Nhạc thêm: có khuông? có lời? có video? | W2 |
| FR-C03 | Tạo mới mở trình biên tập đầy đủ (không phải popup nhỏ). Slug tự sinh tiếng Việt không dấu, kiểm tra trùng ngay khi gõ | W3–W5 |
| FR-C04 | Thao tác hàng loạt: chuyển chuyên mục, ẩn, lưu trữ — **có xác nhận liệt kê số lượng + tên** | W2, W8 |
| FR-C05 | Nhân bản bản ghi (tạo nháp mới từ bản cũ) | W2 |
| FR-C06 | Đổi slug của bài đã xuất bản → tự tạo chuyển hướng 301 từ URL cũ | W3 |

### 7.2 Trình biên tập bản ghi

| Mã | Yêu cầu |
|---|---|
| FR-E01 | Bố cục 2 cột: trái = nội dung; phải = **bảng Xuất bản** (trạng thái, lịch đăng, nút), Chuyên mục, Ảnh bìa, SEO |
| FR-E02 | **Tự lưu nháp** mỗi 10 giây khi có thay đổi + chỉ báo "Đã lưu nháp lúc 14:32" |
| FR-E03 | Cảnh báo khi rời trang có thay đổi chưa lưu |
| FR-E04 | Nút **Xem trước** mở đúng giao diện site với bản nháp (link có token, hết hạn 1 giờ) |
| FR-E05 | Thơ: ô văn bản thuần + xem trước khổ thơ bên cạnh; dán thơ tự bỏ khoảng trắng thừa |
| FR-E06 | Bài viết: TinyMCE giới hạn công cụ; dán từ Word/web tự làm sạch; chèn ảnh từ Thư viện media |
| FR-E07 | Lịch sử phiên bản: xem khác biệt, **khôi phục** một phiên bản cũ thành nháp |

### 7.3 Bài hát (bổ sung)

| Mã | Yêu cầu |
|---|---|
| FR-S01 | Tải MusicXML/MXL; kiểm tra & vẽ xem trước ngay |
| FR-S02 | Trình ghép lời (§6.3) |
| FR-S03 | Tải PDF gốc, audio thật (tuỳ chọn); trang site ưu tiên audio thật, không có thì dùng piano |
| FR-S04 | YouTube: dán link bất kỳ dạng (watch, youtu.be, shorts) → kiểm tra hợp lệ, hiện ảnh thu nhỏ |
| FR-S05 | Kiểm tra tự động (§6.4) |
| FR-S06 | (GĐ2) Soạn ABC; (GĐ2) nhập MIDI; (GĐ3) nhận dạng PDF |

### 7.4 Chuyên mục & cấu trúc site

| Mã | Yêu cầu | Wireframe |
|---|---|---|
| FR-T01 | CRUD chuyên mục cho từng thư viện: tên, slug, mô tả, ẩn/hiện | W7 |
| FR-T02 | Sắp xếp thứ tự bằng kéo thả **ở chế độ chỉnh sửa**: thay đổi chỉ áp dụng khi bấm "Lưu thứ tự" → hộp xác nhận | W7 |
| FR-T03 | Xoá chuyên mục còn bài: bắt buộc chọn chuyên mục chuyển bài sang; không cho xoá trống | W7, W8 |
| FR-T04 | Menu chính / chân trang: chọn đích từ danh sách (trang, chuyên mục, bài) thay vì gõ URL; URL tự cập nhật khi slug đổi | W7 |

### 7.5 Trang chủ (sửa trình biên tập section hiện có)

| Mã | Yêu cầu | Giải |
|---|---|---|
| FR-H01 | Trang chủ có **bản nháp**: mọi sửa section/nội dung ghi vào nháp, site không đổi cho tới khi Xuất bản | G1 |
| FR-H02 | Sắp xếp / ẩn-hiện section chỉ thay đổi nháp; thanh trên cùng hiện "Có 3 thay đổi chưa xuất bản · Xem trước · Huỷ · Xuất bản" | G2, G3 |
| FR-H03 | Mỗi section hiện tóm tắt có nghĩa (ví dụ "Âm nhạc · 6 tác phẩm · nút: Nghe toàn bộ") thay vì chuỗi đầu tiên | G8 |
| FR-H04 | Bỏ tab/nhãn ngôn ngữ khi site chỉ có 1 ngôn ngữ; ẩn bộ chọn locale ở SEO | G5 |
| FR-H05 | Nhãn trạng thái thuần tiếng Việt | G6 |

### 7.6 Thư viện media

| Mã | Yêu cầu |
|---|---|
| FR-M01 | Lưới ảnh/tệp: tìm, lọc theo loại, xem chỗ đang dùng ("dùng ở 3 nơi") |
| FR-M02 | Trường ảnh = ô xem trước ảnh + "Chọn từ thư viện / Tải lên"; **không hiện object key** | 
| FR-M03 | Preset kích cỡ ảnh (bìa bài viết 16:9, thumbnail, OG 1200×630, chân dung 4:5…) — tự cắt theo **tâm ảnh** người dùng chấm trên ảnh |
| FR-M04 | Không cho xoá tệp đang được dùng; xoá tệp không dùng → vào thùng rác 30 ngày |

---

## 8. Quy tắc trải nghiệm (bắt buộc cho mọi màn hình)

### 8.1 Ma trận xác nhận (UX-01)

| Thao tác | Ảnh hưởng site? | Cách xác nhận |
|---|---|---|
| Gõ/sửa nội dung, đổi thứ tự trong nháp | Không | Không cần — tự lưu nháp, có **Hoàn tác** (Ctrl+Z / nút) |
| **Xuất bản** (bản ghi, trang chủ) | Có | Hộp xác nhận liệt kê thay đổi: "Xuất bản 'Đàn sếu' — thay đổi: bản nhạc, lời 2" |
| **Gỡ xuống / Lưu trữ** | Có | Hộp xác nhận nêu hậu quả: "URL /nhac/dan-seu sẽ trả về 404; menu không còn trỏ tới" |
| **Lưu thứ tự** chuyên mục / section | Có (sau khi lưu) | Hộp xác nhận hiển thị thứ tự cũ → mới |
| **Xoá** | Có, khó hoàn tác | Hộp xác nhận tên đối tượng + số mục con bị ảnh hưởng; với chuyên mục/trang: **gõ lại tên để xác nhận** |
| Ẩn/hiện section trên trang chủ đang công khai | Có | Đi vào nháp (FR-H02); không đổi site ngay |

Hộp xác nhận dùng component của CMS (không dùng `window.confirm`), nút nguy hiểm màu đỏ, nút mặc định (Enter) là **Huỷ** với thao tác xoá.

### 8.2 Quy tắc khác

- UX-02 Mọi thao tác ghi có thông báo kết quả (toast) + nút **Hoàn tác** trong 8 giây nếu có thể.
- UX-03 Không bao giờ hiện mã kỹ thuật (status code, object key, slug locale) cho biên tập viên.
- UX-04 Trường bắt buộc đánh dấu `*`, lỗi hiện ngay dưới trường bằng tiếng Việt có hướng dẫn sửa.
- UX-05 Cỡ chữ giao diện quản trị ≥ 14px, vùng bấm ≥ 36px; dùng tốt trên iPad.
- UX-06 Mỗi màn hình có đường dẫn quay lại rõ ràng (breadcrumb) và tiêu đề trùng với tên mục trong menu.

---

## 9. Yêu cầu phi chức năng

| Mã | Yêu cầu |
|---|---|
| NFR-01 | Site công khai chỉ đọc bản đã xuất bản, cache; xuất bản xong cache được xoá trong ≤ 5 giây |
| NFR-02 | MusicXML ≤ 5 MB, PDF ≤ 20 MB, ảnh ≤ 15 MB (tự nén WebP) |
| NFR-03 | Mọi ghi dữ liệu có audit log + revision; giữ tối thiểu 50 phiên bản/bản ghi |
| NFR-04 | Quyền theo vai trò (§3); RLS Postgres giữ như hiện có |
| NFR-05 | API public và HTML trang thư viện giữ nguyên URL hiện tại (không gãy link đã chia sẻ) |
| NFR-06 | Script nhập dữ liệu mock → CMS chạy lại được nhiều lần (idempotent theo slug) |

---

## 10. Phạm vi theo giai đoạn

| GĐ | Nội dung | Ghi chú |
|---|---|---|
| **v2.0** | Collections (Thơ, Bài viết, Nhạc + tải MusicXML + ghép lời), Chuyên mục, nháp/xuất bản/khôi phục, ma trận xác nhận, bỏ "VI", Thư viện media cơ bản, script nhập dữ liệu mock, nối front-end | Đủ để vận hành |
| v2.1 | Nháp cho Trang chủ (FR-H01–H03), Menu chọn đích (FR-T04), chuyển hướng 301, lịch đăng | |
| v2.2 | Soạn ABC trong CMS, nhập MIDI | |
| v3 | Nhận dạng PDF (OMR) trong CMS, nhiều vai trò + luồng duyệt | Tuỳ nhu cầu |

---

## 11. Câu hỏi cần anh chốt

1. **Người biên tập có dùng MuseScore được không?** Nếu có → đường A (tải MusicXML) là đủ cho v2. Nếu không → cần ưu tiên trình ghép lời + ABC sớm hơn.
2. Có cần **luồng duyệt 2 người** (biên tập gửi → anh duyệt) ngay v2 không, hay 1 tài khoản tự xuất bản?
3. "Quản lý các size" — anh muốn nói **các trang/chuyên mục** (em đã đưa vào FR-T01–T04) hay **kích cỡ ảnh** (FR-M03)?
4. Bài báo của người khác (excerptOnly) — giữ cách chỉ hiện trích đoạn + link gốc như hiện tại?
5. Có cần đa ngôn ngữ (Anh/Nga) trong tương lai không? Nếu **không** → bỏ hẳn cơ chế locale ở giao diện; nếu **có** → giữ trong dữ liệu nhưng chỉ hiện khi bật ngôn ngữ thứ 2.
6. Trang chủ có lấy dữ liệu tự động từ thư viện không (ví dụ mục "Âm nhạc" trang chủ tự lấy 6 bài hát được đánh dấu nổi bật, mục "Thơ" lấy bài mới nhất) — em đề xuất **có**, để không phải nhập trùng.
