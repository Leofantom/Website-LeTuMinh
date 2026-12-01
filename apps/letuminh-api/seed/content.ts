type Data = Record<string, unknown>
export type SeedContent = [type: string, data: Data]
export interface SeedBlock { key: string; type: string; label: string; contents: SeedContent[] }

const v = (vi: string) => ({ vi })
const image = (name: string, alt: string) => ({ imageKey: `cms/content/seed-${name}.jpg`, ...(alt ? { imageAlt: v(alt) } : {}) })
const head = (eyebrow: string, title: string, description?: string, extra: Data = {}): SeedContent => [
  'section_head',
  { eyebrow: v(eyebrow), title: v(title), ...(description ? { description: v(description) } : {}), ...extra },
]
const nav = (label: string, href: string): SeedContent => ['nav_link', { label: v(label), href }]
const button = (label: string, href: string) => ({ buttonLabel: v(label), buttonHref: href })
const link = (label: string, href = '#') => ({ label: v(label), href })
const milestone = (year: string, title: string, text: string, side: Data): SeedContent => ['milestone', { year, title: v(title), text: v(text), ...side }]
const track = (n: number, title: string, kind: string, description: string, imageFocus: string): SeedContent => [
  'track', { title: v(title), kind: v(kind), description: v(description), imageKey: `cms/content/seed-track-${n}.jpg`, imageFocus },
]
const poem = (title: string, kind: string): SeedContent => ['poem', { title: v(title), kind: v(kind), href: '#' }]
const news = (label: string, title: string, text: string, img: Data): SeedContent => [
  'news_item', { label: v(label), title: v(title), ...img, text: v(text), linkLabel: v('Đọc bài viết ↗'), href: '#' },
]
const photo = (n: number, title: string, date: string, alt: string): SeedContent => ['photo', { title: v(title), date, ...image(`gallery-${n}`, alt) }]
const card = (label: string, title: string, text: string, linkLabel: string, images: Data[] = []): SeedContent => [
  'activity_card', { label: v(label), title: v(title), text: v(text), linkLabel: v(linkLabel), href: '#', images },
]

/** Texts copied verbatim from le-tu-minh-fn.html. */
export const PAGE = {
  slug: 'trang-chu',
  title: v('Lê Tự Minh — Nghệ thuật là chỗ dựa cho tâm hồn'),
  metaDescription: v('Một hành trình được nuôi dưỡng bởi những trải nghiệm cuộc đời, tình yêu với thi ca, âm nhạc và khát vọng sẻ chia những giá trị nhân văn.'),
}

export const BLOCKS: SeedBlock[] = [
  { key: 'menu', type: 'site_nav', label: 'Menu', contents: [
    nav('Chân dung', '#chandung'), nav('Cuộc đời & Nghệ thuật', '#cuocdoi'), nav('Âm nhạc', '#amnhac'), nav('Thơ ca & văn học', '#thoca'),
    nav('Trách nhiệm cộng đồng', '#trachnhiem'), nav('Tin tức', '#tintuc'), nav('Thư viện khoảnh khắc', '#luu'),
  ] },
  { key: 'dau-trang', type: 'home_hero', label: 'Đầu trang', contents: [
    ['hero', { name: v('Lê Tự Minh'), quote: v('Nghệ thuật là chỗ dựa cho'), highlight: v('tâm hồn'), caption: v('Quan niệm nghệ thuật'), description: PAGE.metaDescription, ...button('Khám phá hành trình', '#cuocdoi'), ...image('hero', 'Lê Tự Minh') }],
  ] },
  { key: 'chan-dung', type: 'about', label: 'Chân dung', contents: [
    head('Chân dung', 'Một cuộc đời,\nnhiều đam mê'),
    ['portrait', image('portrait', 'Chân dung Lê Tự Minh')],
    ['paragraph', { body: v('<p>Lê Tự Minh sinh năm 1959, quê quán Thừa Thiên Huế, sinh tại Nghệ An. Ông từng là giảng viên, học tập và nghiên cứu tại Liên Xô – Nga, trước khi trở thành doanh nhân và gắn bó lâu dài với hoạt động văn hoá, nghệ thuật.</p>') }],
    ['paragraph', { body: v('<p>Bên cạnh công việc, ông dành tình yêu lớn cho thơ ca, dịch lời các ca khúc Nga ra tiếng Việt và sáng tác âm nhạc. Những ký ức về nước Nga, tình cảm với quê hương, gia đình và những cuộc gặp gỡ trong đời sống trở thành nguồn cảm hứng xuyên suốt.</p>') }],
    ['tags', { items: ['Thơ ca', 'Âm nhạc', 'Kinh doanh', 'Hoạt động xã hội'].map(v) }],
    ['button', button('Đọc tiểu sử đầy đủ', '#cuocdoi')],
  ] },
  { key: 'cuoc-doi', type: 'timeline', label: 'Cuộc đời & nghệ thuật', contents: [
    head('Cuộc đời & nghệ thuật', 'Những chặng\nđường làm nên một\ntâm hồn nghệ sĩ', 'Từ quê hương, giảng đường và nước Nga đến hành trình trở về, sáng tác và đưa âm nhạc Việt Nam tới khán giả quốc tế.', { linkLabel: v('Câu chuyện nước Nga →'), href: '#tintuc' }),
    milestone('1959', 'Khởi nguồn từ hai miền quê', 'Sinh ngày 15/12/1959 tại Nghệ An, quê quán Thừa Thiên Huế. Câu chuyện về cội nguồn mở đầu cho hành trình gắn bó với văn hoá và tình cảm với quê hương.', image('life-1959', 'Tập thơ Trở về – Lê Tự Minh')),
    milestone('1983', 'Những năm tháng giảng dạy\ntrong quân đội', 'Sau khi tốt nghiệp Khoa Kinh tế chính trị, Đại học Tổng hợp Hà Nội năm 1983, ông công tác giảng dạy tại Trường Sĩ quan Pháo phòng không đến năm 1987.', { note: v('Giảng đường\nChặng đầu của một đời gắn\nvới tri thức.') }),
    milestone('1987', 'Nước Nga — Một phần ký ức,\nmột phần tâm hồn', 'Ông học tại Học viện Quân chính Lênin từ năm 1987, tiếp tục nghiên cứu sinh từ năm 1992 và bảo vệ luận án tiến sĩ năm 1995. Những năm tháng tại Nga gắn với tình yêu văn học, âm nhạc và quá trình chuyển ngữ nhiều ca khúc Nga sang tiếng Việt sau này.', image('life-1987', 'Lê Tự Minh trong tuyết')),
    milestone('1996', 'Trở về — Thơ ca song hành\ncùng cuộc sống', 'Ông trở về Việt Nam năm 1996, phát triển công việc kinh doanh nhưng vẫn gắn bó với thơ ca. Nhiều bài thơ được nhạc sĩ Việt Nam phổ nhạc, từ mong muốn lưu giữ ký ức và truyền tải tâm tư qua những giai điệu chân thành.', { note: v('Trở về\nNơi thơ ca và đời sống song hành.') }),
    milestone('2019', 'Từ đam mê đến những\nghi nhận nghệ thuật', 'Năm 2019, ông gia nhập Hội Nhạc sĩ Việt Nam. Năm 2020, các khúc mẹ được bảo tàng Âm nhạc ghi nhận đặc biệt. Năm 2021, Tổ quốc tôi được trình diễn trên nền tảng nghệ thuật trẻ… đánh dấu những ghi nhận từ sáng tạo âm nhạc.', image('life-2019', 'Lê Tự Minh nghiêng mặt')),
    milestone('2026', 'Từ tình yêu nghệ thuật đến\ntrách nhiệm gìn giữ di sản', 'Trong vai trò Chủ tịch HĐQT IMG, Lê Tự Minh tham gia ký kết tài trợ Dự án Bảo tàng Âm nhạc số Việt Nam với Hội Nhạc sĩ Việt Nam và Trung tâm Âm nhạc số Việt Nam, hỗ trợ bước khởi đầu xây dựng trung tâm và nền tảng bảo tồn di sản âm nhạc trên môi trường số.', { note: v('Đóng góp xã hội\nGìn giữ di sản trong nghệ thuật') }),
  ] },
  { key: 'am-nhac', type: 'music', label: 'Âm nhạc', contents: [
    head('Âm nhạc', 'Những giai\nđiệu từ trái tim', 'Sáng tác, dịch lời và những bản trình biểu diễn mang theo ký ức, niềm tin và tình yêu con người.'),
    ['music_settings', { ...button('Khám phá tác phẩm', '#thoca'), collectionLabel: v('Tuyển tập'), countUnit: v('TÁC PHẨM') }],
    track(1, 'Hồi sinh', 'Ca khúc sáng tác', 'Bài hát mang thông điệp về niềm tin và sức sống', '50% 45%'),
    track(2, 'Về bên mẹ', 'Ca khúc sáng tác', 'Giai điệu của nỗi nhớ và lòng biết ơn dành cho mẹ', '45% 50%'),
    track(3, 'Cùng bước tới vinh quang', 'Ca khúc sáng tác', 'Khúc ca của niềm tin và khát vọng cùng nhau tiến bước', '50% 60%'),
    track(4, 'Đàn sếu', 'Dịch lời Việt', 'Ca khúc Nga được chuyển ngữ sang tiếng Việt', '50% 30%'),
    track(5, 'Ôi con sông Vàm Cỏ', 'Ca khúc sáng tác', 'Hình ảnh dòng sông quê hương trong ký ức', '50% 70%'),
    track(6, 'Tổ quốc ơi, ta mãi yêu người', 'Ca khúc sáng tác', 'Lời tri ân dành cho đất nước và những người giữ biển đảo', '20% 40%'),
    ['button', button('Kho âm nhạc nguồn', '#luu')],
  ] },
  { key: 'tho-ca', type: 'poetry', label: 'Thơ ca & văn học', contents: [
    head('Thơ ca & văn học', 'Nơi cảm xúc\nthành thi ca', 'Từ những vần thơ về gia đình, cội nguồn, tình bạn đến nỗi nhớ nước Nga và những suy ngẫm về cuộc đời, thơ ca Lê Tự Minh luôn giữ cho mạch cảm xúc riêng trong hành trình sáng tạo của ông.'),
    ['poem_settings', { label: v('BÀI THƠ') }],
    poem('Nhà em ở lưng đồi', 'Thơ sáng tác'), poem('Nước Nga – Tổ quốc tôi', 'Thơ'), poem('Về con', 'Thơ sáng tác'), poem('Trở về', 'Thơ có tuyển tập'),
    ['featured_poem', { label: v('TÁC PHẨM NỔI BẬT'), title: v('Nhà em ở\nlưng đồi'), text: v('Những hình ảnh thân thuộc gợi nhớ tuổi thơ và tình cảm với miền núi được ghi lại trong một bài thơ của Lê Tự Minh.'), footerText: v('Link bài thơ'), ...button('Đọc toàn bài', '#'), ...image('poem', 'Nhà em ở lưng đồi') }],
  ] },
  { key: 'trach-nhiem', type: 'community', label: 'Trách nhiệm cộng đồng', contents: [
    head('Trách nhiệm cộng đồng', 'Những giá trị được sẻ chia', 'Trách nhiệm cộng đồng là sự tiếp nối của tình yêu con người và nghệ thuật. Từ văn hoá, giáo dục đến đồng hành cùng nỗ lực bảo tồn di sản âm nhạc Việt Nam trong kỷ nguyên số.'),
    ['highlight_card', { label: v('DI SẢN ÂM NHẠC'), title: v('Bảo tàng\nÂm nhạc số\nViệt Nam'), text: v('Ký kết tài trợ 10/11/2026 — nhà tài gắn số định danh, lưu trữ và số hoá di sản âm nhạc Việt Nam.') }],
    ['event_card', { label: v('SỰ KIỆN NỔI BẬT · 10/11/2026 · HÀ NỘI'), title: v('Đồng hành gìn giữ di sản âm nhạc Việt Nam trong kỷ nguyên số'), body: v('<p>TS Lê Tự Minh, Chủ tịch HĐQT công ty Cổ phần Đầu tư IMG, đại diện cho các đơn vị tài trợ, đã ký kết hợp tác cùng Hội Nhạc sĩ Việt Nam và Trung tâm Âm nhạc số Việt Nam để triển khai Bảo tàng Âm nhạc số Việt Nam.</p><p>IMG cam kết tài trợ <b>10 tỷ đồng trong 3 năm</b>. Đây nguồn lực bảo tồn, số hoá và lan toả các phẩm âm nhạc Việt Nam một cách bền vững.</p>'), links: [link('Hội Nhạc sĩ Việt Nam ↗'), link('Báo Nhân Dân ↗'), link('Báo Thanh Niên ↗')] }],
    card('GIÁO DỤC · BẢO TRỢ TRẺ EM', 'Đồng hành cùng trẻ em có hoàn cảnh khó khăn', 'Sáng ngày 24/4/2021, Ông Lê Tự Minh trao tặng Quỹ hữu trí cá nhân cho các em tại Trung tâm HT và PTTN trẻ mồ côi IMG Huế.', 'IMG — Xem chi tiết ↗', [image('edu-1', ''), image('edu-2', ''), image('edu-3', '')]),
    card('GIÁO DỤC', 'Đồng hành cùng tri thức', 'Tham gia trao những phần thưởng, hỗ trợ học bổng cho sinh viên và học sinh nghèo vượt khó.', 'Tiểu sử chính thức ↗'),
    card('VĂN HOÁ · HỮU NGHỊ', 'Lan toả các giá trị nghệ thuật', 'Đưa giai điệu Việt đến khán giả quốc tế, kết nối văn hoá Việt – Nga và những hoạt động hữu nghị.', 'Người Đô Thị ↗'),
  ] },
  { key: 'tin-tuc', type: 'news', label: 'Tin tức', contents: [
    head('Tin tức', 'Những câu chuyện từ cuộc sống'),
    news('KÝ ỨC NƯỚC NGA', 'Duyên tình với nước Nga', 'Những năm tháng học tập, nghiên cứu và công tác tại Nga.', image('news-russia', 'Nước Nga trong trái tim tôi')),
    news('TRẢI NGHIỆM HẢI ĐẢO', 'Về lại Trường Sa', 'Bài viết về chuyến thăm Trường Sa và cảm hứng sáng tác ca khúc về Tổ quốc.', image('news-truongsa', 'Đảo Len Đao')),
    news('QUAN NIỆM NGHỆ THUẬT', 'Nghệ thuật là chỗ dựa cho tâm hồn', 'Những chia sẻ về nghệ thuật, đời sống và cách giữ cân bằng giữa kinh doanh và sáng tác.', image('news-art', 'Lễ trao giải')),
  ] },
  { key: 'thu-vien', type: 'gallery', label: 'Thư viện khoảnh khắc', contents: [
    head('Thư viện khoảnh khắc', 'Dấu ấn qua\nnhững năm tháng', 'TƯ LIỆU HÌNH ẢNH'),
    photo(1, 'Gìn giữ di sản âm nhạc số', '2026', 'Giai điệu kết nối'), photo(2, 'Nhạc viện Tchaikovsky', '06/05/2024', 'Nhạc viện Tchaikovsky'),
    photo(3, 'Dấu ấn giải thưởng', '06/05/2024', 'Giải nhất'), photo(4, 'Hành trình biển đảo', '06/05/2024', 'Đảo Sinh Tồn Đông'),
    photo(5, 'Trách nhiệm cộng đồng', '06/05/2024', 'Lễ trao học bổng'), photo(6, 'Chân dung\nLê Tự Minh', '06/05/2024', 'Chân dung Lê Tự Minh'),
    ['gallery_quote', { text: v('Những khoảnh khắc được ghi chép và lưu giữ qua nhiều nguồn hình ảnh và tư liệu công khai.') }],
  ] },
  { key: 'chan-trang', type: 'site_footer', label: 'Chân trang', contents: [
    ['footer_about', { name: v('Lê Tự Minh'), text: v('Cuộc đời nghệ thuật, những trải nghiệm, tác phẩm thơ, âm nhạc và hành trình sẻ chia nhân văn.') }],
    ['footer_column', { label: v('KHÁM PHÁ'), links: [link('Cuộc đời & Nghệ thuật', '#cuocdoi'), link('Âm nhạc', '#amnhac'), link('Thơ ca & Văn học', '#thoca'), link('Trách nhiệm cộng đồng', '#trachnhiem')] }],
    ['footer_column', { label: v('TƯ LIỆU'), links: [link('Góc nhìn & Trải nghiệm', '#luu'), link('Thư viện & Báo chí', '#tintuc'), link('Website cá nhân ↗'), link('Văn hoá Nghệ thuật — IMG ↗')] }],
    ['footer_bottom', { copyright: v('© 2026 Lê Tự Minh. Nội dung tổng hợp từ các nguồn công khai.'), backToTop: v('Về đầu trang ↑') }],
  ] },
]
