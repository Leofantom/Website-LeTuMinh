import { describe, expect, it } from 'vitest'
import type { CmsPageDto } from '../../types'
import { extractPageSeoInput, scoreSeo, type SeoInput, type SeoResult } from '../../index'

describe('SEO Scoring Engine (CheckSeoVn 13 tiêu chí)', () => {
  const perfectInput: SeoInput = {
    mainKeyword: 'hợp đồng điện tử',
    secondaryKeyword: 'chữ ký số',
    title: 'Hợp đồng điện tử là gì? Hướng dẫn ký kết an toàn',
    meta: 'Tìm hiểu hợp đồng điện tử là gì và cách sử dụng chữ ký số để ký kết văn bản trực tuyến an toàn bảo mật đúng quy định pháp luật hiện hành hiện nay cho doanh nghiệp lớn nhỏ trên toàn quốc nhanh chóng tiện lợi.',
    url: 'https://example.com/hop-dong-dien-tu',
    contentHtml: `
      <h1>Tìm hiểu về hợp đồng điện tử hiện nay</h1>
      <p>Hợp đồng điện tử là giải pháp tối ưu cho doanh nghiệp chuyển đổi số. Trong thời đại 4.0, hợp đồng điện tử ngày càng phổ biến.</p>
      <h2>Hợp đồng điện tử có giá trị pháp lý không?</h2>
      <p>Việc ký hợp đồng điện tử được pháp luật công nhận đầy đủ giá trị pháp lý. Doanh nghiệp an tâm áp dụng hợp đồng điện tử trong mọi giao dịch thương mại.</p>
      <img src="https://example.com/img1.png" alt="Quy trình ký hợp đồng điện tử" />
      <p>Xem thêm tại <a href="https://chinhphu.vn/phap-ly" target="_blank">Cổng thông tin chính phủ</a> về luật giao dịch điện tử.</p>
      <p>Bạn cũng có thể xem hướng dẫn tại <a href="https://example.com/chu-ky-so">Bài viết về chữ ký số</a>.</p>
      <p>Để hoàn tất giao dịch, các bên sử dụng chữ ký số và lưu trữ hợp đồng điện tử an toàn trên hệ thống đám mây.</p>
      <p>${'Nội dung bổ sung hợp lệ cho bài viết để đạt độ dài chuẩn từ 300 đến 1800 từ cho hệ thống kiểm tra chuẩn xác nhất. '.repeat(18)}</p>
      <p>Tóm lại, hãy bắt đầu sử dụng hợp đồng điện tử ngay hôm nay để tối ưu chi phí và nâng cao hiệu quả vận hành.</p>
    `,
  }

  it('SEO-01: tính điểm và trả về đủ 13 tiêu chí cho bài tối ưu tốt', () => {
    const result: SeoResult = scoreSeo(perfectInput)
    expect(result.score).toBeGreaterThanOrEqual(8.5)
    expect(result.noData).toBe(false)
    expect(result.checks).toHaveLength(13)
    expect(result.stats.wordCount).toBeGreaterThanOrEqual(300)
    expect(result.remark.level).toBe('good')
  })

  it('SEO-02: trả noData=true và score=0 khi thiếu từ khoá chính hoặc nội dung rỗng', () => {
    const noKw = scoreSeo({ ...perfectInput, mainKeyword: '   ' })
    expect(noKw.noData).toBe(true)
    expect(noKw.score).toBe(0)
    expect(noKw.checks).toHaveLength(13)

    const noContent = scoreSeo({ ...perfectInput, contentHtml: '<p>   </p>' })
    expect(noContent.noData).toBe(true)
    expect(noContent.score).toBe(0)
    expect(noContent.checks).toHaveLength(13)
  })

  it('SEO-03: tiêu chí 1 chuẩn từ khoá chính/phụ (3–5 từ, < 20 ký tự)', () => {
    const both = scoreSeo({ ...perfectInput, mainKeyword: 'hợp đồng điện tử', secondaryKeyword: 'chữ ký số' })
    expect(both.checks.find((c) => c.id === 1)).toMatchObject({ status: 'green', points: 0.5 })

    const noSub = scoreSeo({ ...perfectInput, mainKeyword: 'hợp đồng điện tử', secondaryKeyword: '' })
    expect(noSub.checks.find((c) => c.id === 1)).toMatchObject({ status: 'orange', points: 0.25, message: 'Nên có từ khoá phụ' })

    const invalidSub = scoreSeo({
      ...perfectInput,
      mainKeyword: 'hợp đồng điện tử',
      secondaryKeyword: 'chữ ký số chuyên dụng cho doanh nghiệp lớn',
    })
    expect(invalidSub.checks.find((c) => c.id === 1)).toMatchObject({ status: 'orange', points: 0.25 })

    const invalidBoth = scoreSeo({
      ...perfectInput,
      mainKeyword: 'hợp đồng điện tử chuyên dụng cho doanh nghiệp lớn',
      secondaryKeyword: 'chữ ký số chuyên dụng cho doanh nghiệp lớn',
    })
    expect(invalidBoth.checks.find((c) => c.id === 1)).toMatchObject({ status: 'red', points: 0 })
  })

  it('SEO-04: tiêu chí 2, 3, 4 ngưỡng độ dài title, meta và content', () => {
    const shortTitle = scoreSeo({ ...perfectInput, title: 'Hợp đồng điện tử ngắn' })
    expect(shortTitle.checks.find((c) => c.id === 2)).toMatchObject({ status: 'orange', points: 0.25 })

    const shortMeta = scoreSeo({ ...perfectInput, meta: 'Mô tả quá ngắn' })
    expect(shortMeta.checks.find((c) => c.id === 3)).toMatchObject({ status: 'red', points: 0 })

    const mediumContent = scoreSeo({
      ...perfectInput,
      contentHtml: `<p>${'hợp đồng điện tử '.repeat(50)}</p>`,
    })
    expect(mediumContent.checks.find((c) => c.id === 4)).toMatchObject({ status: 'orange', points: 0.25 })
  })

  it('SEO-05: tiêu chí 5, 6, 7, 8, 9 (vị trí từ khoá trong title, meta, H1/pageH1, H2, đầu/cuối)', () => {
    const withFallbackH1 = scoreSeo({
      ...perfectInput,
      contentHtml: perfectInput.contentHtml.replace(/<h1>[\s\S]*?<\/h1>/, ''),
      pageH1: 'Giới thiệu hợp đồng điện tử',
    })
    expect(withFallbackH1.checks.find((c) => c.id === 7)).toMatchObject({ status: 'green', points: 1.0 })

    const noH2 = scoreSeo({
      ...perfectInput,
      contentHtml: perfectInput.contentHtml.replace(/<h2>[\s\S]*?<\/h2>/, ''),
    })
    expect(noH2.checks.find((c) => c.id === 8)).toMatchObject({ status: 'orange', points: 0.25 })
  })

  it('SEO-06: tiêu chí 10, 11, 12 (ảnh ALT, liên kết ngoài, liên kết nội bộ)', () => {
    const relLink = scoreSeo({
      ...perfectInput,
      url: 'https://example.com/bai-viet',
      contentHtml: '<h1>hợp đồng điện tử</h1><p>hợp đồng điện tử <a href="/lien-he">Liên hệ</a> <a href="https://other.com">Ngoài</a></p><img src="a.jpg" alt="hợp đồng điện tử" />',
    })
    expect(relLink.checks.find((c) => c.id === 10)).toMatchObject({ status: 'green', points: 0.5 })
    expect(relLink.checks.find((c) => c.id === 11)).toMatchObject({ status: 'green', points: 0.5 })
    expect(relLink.checks.find((c) => c.id === 12)).toMatchObject({ status: 'green', points: 0.5 })
  })

  it('SEO-07: tiêu chí 13 mật độ từ khoá theo công thức (occ * kwWords / totalWords) * 100', () => {
    const low = scoreSeo({
      ...perfectInput,
      contentHtml: `<p>hợp đồng điện tử ${'văn bản dài '.repeat(250)}</p>`,
    })
    expect(low.checks.find((c) => c.id === 13)).toMatchObject({ status: 'red', points: 0 })

    const stuffed = scoreSeo({
      ...perfectInput,
      contentHtml: `<p>${'hợp đồng điện tử '.repeat(50)}</p>`,
    })
    expect(stuffed.checks.find((c) => c.id === 13)).toMatchObject({ status: 'orange', points: 1.5 })
  })

  it('SEO-08: quy tắc 4 lỗi nghiêm trọng ghim điểm cứng 1.0', () => {
    const bad = scoreSeo({
      mainKeyword: 'hợp đồng điện tử',
      secondaryKeyword: 'chữ ký số',
      title: '',
      meta: 'Mô tả hợp lệ nhưng ngắn',
      url: 'https://example.com/x',
      contentHtml: '<p>Nội dung ngắn không có từ khóa chính</p><img src="a.png" alt="hợp đồng điện tử" /><a href="https://other.com">Out</a><a href="/in">In</a>',
    })
    expect(bad.score).toBe(1.0)
  })
})

describe('extractPageSeoInput', () => {
  const now = '2026-12-01T00:00:00.000Z'
  const samplePage: CmsPageDto = {
    id: 'p1',
    slug: 'trang-chu',
    title: { vi: 'Hợp đồng điện tử cho doanh nghiệp', en: 'E-contract for business' },
    metaDescription: { vi: 'Mô tả trang chủ về hợp đồng điện tử', en: 'Home meta description' },
    ogImageKey: null,
    ogImagePreviewUrl: null,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    createdBy: 'u1',
    updatedBy: 'u1',
    blocks: [
      {
        id: 'b2',
        pageId: 'p1',
        blockKey: 'hidden-block',
        blockType: 'rich_text_section',
        label: { vi: 'Ẩn', en: 'Hidden' },
        icon: null,
        groupKeys: [],
        displayOrder: 1,
        isVisible: false,
        isFeatured: false,
        createdAt: now,
        updatedAt: now,
        contents: [{ id: 'c-hidden', blockId: 'b2', contentType: 'rich_text', content: { html: { vi: '<p>Bị ẩn</p>', en: '<p>Hidden</p>' } }, displayOrder: 0, createdAt: now, updatedAt: now }],
      },
      {
        id: 'b1',
        pageId: 'p1',
        blockKey: 'hero',
        blockType: 'hero_banner',
        label: { vi: 'Hero', en: 'Hero' },
        icon: null,
        groupKeys: [],
        displayOrder: 0,
        isVisible: true,
        isFeatured: false,
        createdAt: now,
        updatedAt: now,
        contents: [
          { id: 'c1', blockId: 'b1', contentType: 'hero_title', content: { line1: { vi: 'Ký', en: 'Sign' }, highlight: { vi: 'hợp đồng điện tử', en: 'e-contract' }, line2: { vi: 'nhanh', en: 'fast' } }, displayOrder: 0, createdAt: now, updatedAt: now },
          { id: 'c2', blockId: 'b1', contentType: 'image', content: { key: 'cms/banner/1.webp', alt: { vi: 'Ảnh hợp đồng điện tử', en: 'Image alt' } }, displayOrder: 1, createdAt: now, updatedAt: now },
          { id: 'c3', blockId: 'b1', contentType: 'cta_button', content: { label: { vi: 'Bắt đầu', en: 'Start' }, href: '/dang-ky' }, displayOrder: 2, createdAt: now, updatedAt: now },
        ],
      },
    ],
  }

  it('SEO-09: chỉ gom block isVisible, sắp theo displayOrder, map đúng các contentType', () => {
    const input = extractPageSeoInput(samplePage, {
      locale: 'vi',
      fallbackLocale: 'vi',
      mainKeyword: 'hợp đồng điện tử',
      secondaryKeyword: 'chữ ký số',
      baseUrl: 'https://example.com',
    })
    expect(input.title).toBe('Hợp đồng điện tử cho doanh nghiệp')
    expect(input.meta).toBe('Mô tả trang chủ về hợp đồng điện tử')
    expect(input.url).toBe('https://example.com/trang-chu')
    expect(input.contentHtml).toContain('<h1>Ký hợp đồng điện tử nhanh</h1>')
    expect(input.contentHtml).toContain('alt="Ảnh hợp đồng điện tử"')
    expect(input.contentHtml).toContain('<a href="/dang-ky">Bắt đầu</a>')
    expect(input.contentHtml).not.toContain('Bị ẩn')
  })
})
