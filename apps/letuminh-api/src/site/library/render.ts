import { esc } from '../html'
import { plainText, poemStanzas } from '../../library/text'
import type { Article, Category, Music, Poem, Section, Song } from './content'

export const PAGE_SIZE = 12

type Crumb = [label: string, href?: string]

const NAV: [string, string][] = [
  ['/', 'Trang chủ'],
  ['/tho', 'Thơ ca'],
  ['/bai-viet', 'Bài viết'],
  ['/nhac', 'Nhạc phẩm'],
]

const pad = (n: number) => String(n).padStart(2, '0')
const date = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
const year = (iso: string | null) => (iso ? iso.slice(0, 4) : '')

export interface Layout {
  title: string
  description?: string
  path: string
  siteUrl: string
  active: string
  body: string
  scripts?: string[]
}

/** Shared shell of the library pages: top bar, content, footer. */
export const layout = (p: Layout) => {
  const url = p.siteUrl.replace(/\/+$/, '') + p.path
  const nav = NAV.map(([href, label]) => `<a href="${href}"${href === p.active ? ' aria-current="page"' : ''}>${label}</a>`).join('')
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} — Lê Tự Minh</title>
${p.description ? `<meta name="description" content="${esc(p.description)}">\n<meta property="og:description" content="${esc(p.description)}">` : ''}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:url" content="${esc(url)}">
<link rel="canonical" href="${esc(url)}">
<script>document.documentElement.classList.add("js");setTimeout(function(){if(!window.__ok)document.documentElement.classList.remove("js")},2500)</script>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/library.css">
</head>
<body class="lib">
<header class="top"><div class="wrap">
  <a class="brand" href="/">Lê Tự Minh</a>
  <input type="checkbox" id="menu" hidden><label for="menu" class="burger" aria-label="Mở menu"><i></i><i></i></label>
  <nav class="links">${nav}</nav>
</div></header>
<main>
${p.body}
</main>
<footer><div class="wrap"><div class="fg">
  <div><b>Lê Tự Minh</b><p>Doanh nhân, nhạc sĩ, người viết. Thơ, bài viết và âm nhạc được lưu giữ tại đây.</p></div>
  <div><small>KHÁM PHÁ</small>${NAV.slice(1).map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}</div>
  <div><small>TRANG CHỦ</small><a href="/#chandung">Chân dung</a><a href="/#cuocdoi">Cuộc đời</a><a href="/#amnhac">Âm nhạc</a></div>
</div><div class="cp"><span>© ${new Date().getFullYear()} Lê Tự Minh</span><span class="end"><a class="login" href="/admin">Đăng nhập</a><a href="#top">Lên đầu trang ↑</a></span></div></div></footer>
<script src="/assets/site.js"></script>
${(p.scripts ?? []).map((s) => `<script src="${s}"></script>`).join('\n')}
</body>
</html>`
}

const crumbs = (items: Crumb[]) =>
  `<nav class="crumbs" aria-label="Đường dẫn">${items
    .map(([label, href]) => (href ? `<a href="${href}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`))
    .join('<i>/</i>')}</nav>`

const hero = (o: { crumbs: Crumb[]; eyebrow: string; title: string; intro?: string; dark?: boolean; extra?: string; aside?: string }) =>
  `<section class="lhero${o.dark ? ' dark' : ''}${o.aside ? ' split' : ''}"><div class="wrap">
  <div class="htxt">
  ${crumbs(o.crumbs)}
  <div class="kicker">${esc(o.eyebrow)}</div>
  <h1>${esc(o.title)}</h1>
  ${o.intro ? `<p class="lead">${esc(o.intro)}</p>` : ''}
  ${o.extra ?? ''}
  </div>${o.aside ?? ''}
</div></section>`

const chips = (base: string, cats: { slug: string; title: string; count: number }[], active?: string, total?: number) =>
  `<div class="chips"><a href="${base}"${active ? '' : ' aria-current="page"'}>Tất cả${total === undefined ? '' : ` <em>${total}</em>`}</a>${cats
    .map((c) => `<a href="${base}/${c.slug}"${c.slug === active ? ' aria-current="page"' : ''}>${esc(c.title)} <em>${c.count}</em></a>`)
    .join('')}</div>`

const count = <T>(s: Section<T>) => s.categories.reduce((n, c) => n + c.items.length, 0)
const catChips = <T>(base: string, s: Section<T>, active?: string) =>
  chips(base, s.categories.map((c) => ({ slug: c.slug, title: c.title, count: c.items.length })), active, count(s))

const pager = (base: string, page: number, pages: number) =>
  pages < 2
    ? ''
    : `<nav class="pager" aria-label="Phân trang">${Array.from({ length: pages }, (_, i) => i + 1)
        .map((n) => (n === page ? `<span aria-current="page">${n}</span>` : `<a href="${base}${n > 1 ? `?trang=${n}` : ''}">${n}</a>`))
        .join('')}</nav>`

const empty = (text: string) => `<section class="lsec"><div class="wrap"><p class="empty">${esc(text)}</p></div></section>`

// ---------------------------------------------------------------- poems

const poemCard = (p: Poem, cat: Category<Poem>) =>
  `<a class="pcard2" href="/tho/${cat.slug}#${p.slug}">
  <small>${esc(cat.title)}${p.date ? ` · ${year(p.date)}` : ''}</small>
  <h3>${esc(p.title)}</h3>
  <p>${(poemStanzas(p.html)[0] ?? []).slice(0, 3).map((l) => esc(plainText(l))).join('<br>')}</p>
</a>`

export const poetryIndex = (s: Section<Poem>) => {
  const body = s.categories
    .map(
      (c, k) => `<section class="lsec${k % 2 ? ' alt' : ''}"><div class="wrap">
  <div class="shead"><div><h2>${esc(c.title)} <em>${c.items.length}</em></h2><p>${esc(c.description)}</p></div>
  <a class="lnk2" href="/tho/${c.slug}">Mở tập thơ →</a></div>
  <div class="pgrid">${c.items.slice(0, 6).map((p) => poemCard(p, c)).join('')}</div>
</div></section>`,
    )
    .join('')
  return `${hero({ crumbs: [['Trang chủ', '/'], ['Thơ']], eyebrow: `${count(s)} bài thơ`, title: s.title, intro: s.intro, extra: catChips('/tho', s) })}
${body || empty('Chưa có bài thơ nào.')}`
}

const leaf = (c: Category<Poem>, p: Poem, i: number) =>
  `<article class="leaf" id="${esc(p.slug)}" data-i="${i}">
    <small>${esc(c.title)} · ${i + 1}/${c.items.length}</small>
    <h2>${esc(p.title)}</h2>
    <div class="by">Lê Tự Minh${p.date ? ` · ${date(p.date)}` : ''}</div>
    <div class="verse">${p.html}</div>
  </article>`

/** One category = one book: the table of contents on the left, the poems as pages that flip. The poem is chosen by #slug. */
export const poetryCategory = (s: Section<Poem>, c: Category<Poem>) =>
  `${hero({ crumbs: [['Trang chủ', '/'], ['Thơ', '/tho'], [c.title]], eyebrow: `${c.items.length} bài thơ`, title: c.title, intro: c.description, extra: catChips('/tho', s, c.slug) })}
<section class="lsec book-sec"><div class="wrap book" id="book">
  <aside class="toc">
    <details open><summary>Mục lục <em>${c.items.length} bài</em></summary>
    <ol>${c.items.map((p, i) => `<li><a href="#${esc(p.slug)}" data-i="${i}"><i>${pad(i + 1)}</i>${esc(p.title)}</a></li>`).join('')}</ol></details>
  </aside>
  <div class="reader">
    <div class="stage" id="stage">${c.items.map((p, i) => leaf(c, p, i)).join('')}</div>
    <nav class="turn" aria-label="Lật trang">
      <button type="button" id="prev" aria-label="Bài trước">←<span id="prevT"></span></button>
      <span id="pageNo"></span>
      <button type="button" id="next" aria-label="Bài tiếp"><span id="nextT"></span>→</button>
    </nav>
  </div>
</div></section>`

const siblings = <T extends { slug: string; title: string }>(items: T[], slug: string) => {
  const i = items.findIndex((x) => x.slug === slug)
  return { prev: items[i - 1], next: items[i + 1] }
}

const prevNext = <T extends { slug: string; title: string }>(base: string, items: T[], slug: string, noun: string) => {
  const { prev, next } = siblings(items, slug)
  return `<nav class="pn">${prev ? `<a href="${base}/${prev.slug}"><small>← ${noun} trước</small><b>${esc(prev.title)}</b></a>` : '<span></span>'}${
    next ? `<a class="nx" href="${base}/${next.slug}"><small>${noun} tiếp →</small><b>${esc(next.title)}</b></a>` : '<span></span>'
  }</nav>`
}

// ---------------------------------------------------------------- articles

const cover = (a: Article, cls = '') =>
  a.cover ? `<div class="ph${cls}"><img src="${esc(a.cover)}" alt="" loading="lazy"></div>` : `<div class="ph none${cls}"><span>${esc(a.title.slice(0, 1))}</span></div>`

const meta = (a: Article, c: Category<Article>) =>
  `<small>${esc(c.title)}${a.date ? ` · ${date(a.date)}` : ''}${a.excerptOnly && a.source?.name ? ` · ${esc(a.source.name)}` : ''}</small>`

const articleCard = (a: Article, c: Category<Article>) =>
  `<a class="acard" href="/bai-viet/${c.slug}/${a.slug}">
  ${cover(a)}
  ${meta(a, c)}
  <h3>${esc(a.title)}</h3>
  <p>${esc(a.excerpt)}</p>
</a>`

const featured = (a: Article, c: Category<Article>) =>
  `<a class="afeat" href="/bai-viet/${c.slug}/${a.slug}">
  ${cover(a)}
  <div>${meta(a, c)}<h2>${esc(a.title)}</h2><p>${esc(a.excerpt)}</p><span class="btn">Đọc bài viết <span>→</span></span></div>
</a>`

export const writingIndex = (s: Section<Article>) => {
  const latest = s.categories
    .filter((c) => c.slug !== 'bao-chi')
    .flatMap((c) => c.items.map((a) => ({ a, c })))
    .filter((x) => x.a.cover)
    .sort((x, y) => (y.a.date ?? '').localeCompare(x.a.date ?? ''))[0]
  const body = s.categories
    .map((c, k) => {
      const items = c.items.filter((a) => a !== latest?.a).slice(0, 3)
      return `<section class="lsec${k % 2 ? '' : ' alt'}"><div class="wrap">
  <div class="shead"><div><h2>${esc(c.title)} <em>${c.items.length}</em></h2><p>${esc(c.description)}</p></div>
  <a class="lnk2" href="/bai-viet/${c.slug}">Xem tất cả →</a></div>
  <div class="agrid">${items.map((a) => articleCard(a, c)).join('')}</div>
</div></section>`
    })
    .join('')
  return `${hero({ crumbs: [['Trang chủ', '/'], ['Bài viết']], eyebrow: `${count(s)} bài viết`, title: s.title, intro: s.intro, extra: catChips('/bai-viet', s) })}
${latest ? `<section class="lsec tight"><div class="wrap">${featured(latest.a, latest.c)}</div></section>` : ''}
${body || empty('Chưa có bài viết nào.')}`
}

export const writingCategory = (s: Section<Article>, c: Category<Article>, page: number) => {
  const pages = Math.ceil(c.items.length / PAGE_SIZE)
  const items = c.items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const [first, ...rest] = items
  return `${hero({ crumbs: [['Trang chủ', '/'], ['Bài viết', '/bai-viet'], [c.title]], eyebrow: `${c.items.length} bài viết`, title: c.title, intro: c.description, extra: catChips('/bai-viet', s, c.slug) })}
<section class="lsec"><div class="wrap">
  ${first && page === 1 ? featured(first, c) : ''}
  <div class="agrid">${(page === 1 ? rest : items).map((a) => articleCard(a, c)).join('')}</div>
  ${pager(`/bai-viet/${c.slug}`, page, pages)}
</div></section>`
}

export const articlePage = (c: Category<Article>, a: Article) => {
  const related = c.items.filter((x) => x.slug !== a.slug).slice(0, 3)
  const src = a.source
  return `<article class="aview"><div class="wrap">
  ${crumbs([['Trang chủ', '/'], ['Bài viết', '/bai-viet'], [c.title, `/bai-viet/${c.slug}`], [a.title]])}
  <header class="ahead">
    <small>${esc(c.title)}</small>
    <h1>${esc(a.title)}</h1>
    <div class="by">${[a.author ?? (a.excerptOnly ? '' : 'Lê Tự Minh'), date(a.date), src?.name, `${a.minutes} phút đọc`].filter(Boolean).map((x) => esc(x!)).join(' · ')}</div>
  </header>
  ${a.cover ? `<figure class="acover mask"><img src="${esc(a.cover)}" alt=""></figure>` : ''}
  <div class="prose">
    ${a.html.replace(/<img(?![^>]*\sloading=)/g, '<img loading="lazy"')}
    ${
      a.excerptOnly
        ? `<aside class="srcbox"><p>Đây là phần trích. Bài viết thuộc bản quyền của ${esc(src?.name ?? 'cơ quan báo chí')}.</p>${
            src?.url ? `<a class="btn" href="${esc(src.url)}" target="_blank" rel="noopener">Đọc toàn văn tại ${esc(src.name ?? 'nguồn')} <span>↗</span></a>` : ''
          }</aside>`
        : ''
    }
  </div>
  ${prevNext(`/bai-viet/${c.slug}`, c.items, a.slug, 'Bài')}
</div></article>
${
  related.length
    ? `<section class="lsec alt"><div class="wrap"><div class="shead"><div><h2>Cùng danh mục</h2></div><a class="lnk2" href="/bai-viet/${c.slug}">${esc(c.title)} →</a></div>
  <div class="agrid">${related.map((x) => articleCard(x, c)).join('')}</div></div></section>`
    : ''
}`
}

// ---------------------------------------------------------------- music

const songRow = (s: Song, i: number, groups: Music['groups']) =>
  `<a class="song" href="/nhac/${s.slug}">
  <i>${pad(i + 1)}</i>
  <div><b>${esc(s.title)}</b>${s.original ? `<em>${esc(s.original)}</em>` : ''}</div>
  <span class="cr">${esc(s.credit)}</span>
  <span class="gp">${esc(groups.find((g) => g.slug === s.group)?.title ?? '')}</span>
  <span class="go">→</span>
</a>`

export const musicIndex = (m: Music, group?: string) => {
  const songs = group ? m.songs.filter((s) => s.group === group) : m.songs
  const groupChips = chips(
    '/nhac',
    m.groups.map((g) => ({ slug: `?nhom=${g.slug}`, title: g.title, count: m.songs.filter((s) => s.group === g.slug).length })),
    group ? `?nhom=${group}` : undefined,
    m.songs.length,
  ).replace(/href="\/nhac\/\?/g, 'href="/nhac?')
  return `${hero({ crumbs: [['Trang chủ', '/'], ['Nhạc']], eyebrow: `${m.songs.length} ca khúc`, title: m.title, intro: m.intro, dark: true, extra: groupChips })}
<section class="lsec"><div class="wrap">
  <div class="songs">${songs.map((s, i) => songRow(s, i, m.groups)).join('') || '<p class="empty">Chưa có ca khúc.</p>'}</div>
</div></section>`
}

/** Accepts youtube.com/watch?v=, youtu.be/, /shorts/, /embed/ and /live/ links. */
export const youtubeId = (url: string | null | undefined) => {
  const m = String(url ?? '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/)
  return m ? m[1] : null
}

const video = (s: Song) => {
  const id = youtubeId(s.video)
  return id
    ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0" title="${esc(s.title)} — video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
    : ''
}

export const songPage = (m: Music, s: Song) => {
  const group = m.groups.find((g) => g.slug === s.group)
  // In a preview the MusicXML is embedded in the page instead of being linked.
  const inline = s.score?.trimStart().startsWith('<') ?? false
  const source = inline ? `<script type="text/plain" id="score-src">${s.score!.replace(/<\/script/gi, '<\\/script')}</script>` : ''
  const book = s.page
    ? `<p class="omr-note">Bản nhạc và lời được nhận dạng từ sách “Trở về” (trang ${s.page}), đã soát lại lời; nốt nhạc có thể còn sai sót nhỏ.</p>`
    : ''
  const player = s.score
    ? `${source}<div class="player" id="player" data-score="${inline ? '#score-src' : esc(s.score)}">
    <button type="button" class="play" id="play" aria-label="Phát" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
    <button type="button" class="stop" id="stop" aria-label="Về đầu bài" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg></button>
    <div class="track"><div class="bar"><i id="prog"></i></div><div class="tm"><span id="status">Đang tải bản nhạc…</span><span id="time"></span></div></div>
    <label class="tempo">Tốc độ <input type="range" id="tempo" min="40" max="160" step="2"><output id="bpm"></output></label>
  </div>
  <div class="score" id="score" aria-label="Bản nhạc ${esc(s.title)}"></div>
  ${book}`
    : `<div class="noscore"><b>Bản nhạc đang được số hoá</b>${s.page ? `<p>Ca khúc in tại trang ${s.page} sách “Trở về”.</p>` : ''}</div>`
  return `${hero({
    crumbs: [['Trang chủ', '/'], ['Nhạc', '/nhac'], [s.title]],
    eyebrow: group?.title ?? 'Ca khúc',
    title: s.title,
    intro: [s.original, s.credit].filter(Boolean).join(' — '),
    dark: true,
    extra: s.note ? `<p class="award">${esc(s.note)}</p>` : '',
    aside: video(s),
  })}
<section class="lsec songview"><div class="wrap">
  ${player}
  ${prevNext('/nhac', m.songs, s.slug, 'Bài')}
</div></section>`
}
