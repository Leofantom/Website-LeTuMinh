import { scoreSeo } from '@mini-cms/contracts'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import CmsSeoChecker from '../CmsSeoChecker.vue'
import CmsSeoScorePanel from '../CmsSeoScorePanel.vue'
import { fakeApi, pluginWith } from '../../__tests__/helpers'

describe('CmsSeoScorePanel', () => {
  it('UI-01: hiển thị điểm, màu, icon cảm xúc và toggle mở/đóng đánh giá chi tiết', async () => {
    const emptyResult = scoreSeo({ mainKeyword: '', title: '', meta: '', url: '', contentHtml: '' })
    const wEmpty = mount(CmsSeoScorePanel, {
      props: { result: emptyResult },
      global: { plugins: [pluginWith(fakeApi())] },
      attachTo: document.body,
    })
    expect(wEmpty.find('.cms-seo-box--bad').exists()).toBe(true)
    expect(wEmpty.find('[data-test="seo-details-section"]').isVisible()).toBe(false)
    await wEmpty.find('[data-test="seo-details-toggle"]').trigger('click')
    expect(wEmpty.find('[data-test="seo-details-section"]').isVisible()).toBe(true)
    expect(wEmpty.text()).toContain('Chưa có dữ liệu đánh giá')
    wEmpty.unmount()

    const goodResult = scoreSeo({
      mainKeyword: 'hợp đồng điện tử',
      secondaryKeyword: 'chữ ký số',
      title: 'Hợp đồng điện tử là gì? Hướng dẫn ký kết an toàn',
      meta: 'Tìm hiểu hợp đồng điện tử là gì và cách sử dụng chữ ký số để ký kết văn bản trực tuyến an toàn bảo mật đúng quy định pháp luật hiện hành hiện nay cho doanh nghiệp lớn nhỏ trên toàn quốc nhanh chóng tiện lợi.',
      url: 'https://example.com/hop-dong-dien-tu',
      contentHtml: `
        <h1>Tìm hiểu về hợp đồng điện tử hiện nay</h1>
        <p>Hợp đồng điện tử là giải pháp tối ưu cho doanh nghiệp chuyển đổi số. Trong thời đại 4.0, hợp đồng điện tử ngày càng phổ biến.</p>
        <h2>Hợp đồng điện tử có giá trị pháp lý không?</h2>
        <p>Việc ký hợp đồng điện tử được pháp luật công nhận đầy đủ giá trị pháp lý. Doanh nghiệp an tâm áp dụng hợp đồng điện tử.</p>
        <img src="https://example.com/img1.png" alt="Quy trình ký hợp đồng điện tử" />
        <p><a href="https://chinhphu.vn">Ngoài</a> <a href="/chu-ky-so">Nội bộ</a></p>
        <p>${'Nội dung bổ sung hợp lệ cho bài viết để đạt độ dài chuẩn từ 300 đến 1800 từ cho hệ thống kiểm tra chuẩn xác nhất. '.repeat(18)}</p>
        <p>Hãy dùng hợp đồng điện tử ngay hôm nay.</p>
      `,
    })
    const wGood = mount(CmsSeoScorePanel, {
      props: { result: goodResult, defaultExpanded: true },
      global: { plugins: [pluginWith(fakeApi())] },
      attachTo: document.body,
    })
    expect(wGood.find('.cms-seo-box--good').exists()).toBe(true)
    expect(wGood.find('[data-test="seo-details-section"]').isVisible()).toBe(true)
    expect(wGood.text()).toContain('Rất tốt')
    expect(wGood.find('.cms-seo-stats').text()).toContain(String(goodResult.stats.wordCount))
    wGood.unmount()
  })
})

describe('CmsSeoChecker', () => {
  it('UI-02: chấm điểm realtime sau debounce và reset sạch form khi bấm Làm mới', async () => {
    vi.useFakeTimers()
    const w = mount(CmsSeoChecker, {
      props: { previewBaseUrl: 'https://example.com/blog/' },
      global: { plugins: [pluginWith(fakeApi())] },
    })

    await w.find('[data-test="seo-main-keyword"]').setValue('hợp đồng điện tử')
    await w.find('[data-test="seo-title"]').setValue('Hợp đồng điện tử cho doanh nghiệp mới nhất')
    await w.find('[data-test="seo-url"]').setValue('hop-dong-dien-tu')
    expect(w.text()).toContain('https://example.com/blog/hop-dong-dien-tu')

    await w.find('.cms-richtext-textarea').setValue('<p>Hợp đồng điện tử rất hữu ích cho doanh nghiệp.</p>')
    vi.advanceTimersByTime(350)
    await w.vm.$nextTick()
    expect(Number(w.find('.cms-seo-score-value').text())).toBeGreaterThan(0)

    await w.find('[data-test="seo-reset"]').trigger('click')
    expect((w.find('[data-test="seo-main-keyword"]').element as HTMLInputElement).value).toBe('')
    expect(Number(w.find('.cms-seo-score-value').text())).toBe(0)
    vi.useRealTimers()
  })
})
