import type { PublicCmsBlock, PublicCmsPage } from '@mini-cms/contracts'
import { esc, jsonScript, lines, linkAttrs } from './html'

type Data = Record<string, unknown>

const LOCALE = 'vi'
const text = (v: unknown): string =>
  v && typeof v === 'object' ? String((v as Record<string, string>)[LOCALE] ?? '') : typeof v === 'string' ? v : ''
const list = (v: unknown): Data[] => (Array.isArray(v) ? (v as Data[]) : [])
const all = (b: PublicCmsBlock, type: string) => b.contents.filter((c) => c.contentType === type).map((c) => c.content)
const one = (b: PublicCmsBlock, type: string): Data | undefined => all(b, type)[0]
const img = (d: Data, attrs = '') => `<img${attrs} src="${esc(d.imageUrl)}" alt="${esc(text(d.imageAlt))}">`
const pad = (n: number) => String(n).padStart(2, '0')
const btn = (d: Data | undefined, cls = 'btn', style = '') =>
  d ? `<a class="${cls}"${style} ${linkAttrs(d.buttonHref)}>${esc(text(d.buttonLabel))} <span>→</span></a>` : ''
const lnk = (d: Data) => (text(d.linkLabel) && !dead(d.href) ? `<a class="lnk" ${linkAttrs(d.href)}>${esc(text(d.linkLabel))}</a>` : '')
type Links = (kind: 'poem' | 'article', title: string) => string | undefined
let findLink: Links = () => undefined
const dead = (href: unknown) => !href || href === '#'
/** The CMS link, or the library page with the same title, or the section's index page. */
const target = (href: unknown, kind: 'poem' | 'article', title: string) =>
  dead(href) ? (findLink(kind, title) ?? findLink(kind === 'poem' ? 'article' : 'poem', title) ?? (kind === 'poem' ? '/tho' : '/bai-viet')) : href
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

const eyebrow = (h: Data | undefined, no: number) => `<div class="eyebrow rv"><i></i>${pad(no)}<span>${esc(text(h?.eyebrow))}</span></div>`
const h2 = (h: Data | undefined) => `<h2 class="rv" style="--d:.1s">${lines(text(h?.title))}</h2>`

const hero = (b: PublicCmsBlock, nav?: PublicCmsBlock) => {
  const d = one(b, 'hero') ?? {}
  const highlight = text(d.highlight)
  const links = nav ? all(nav, 'nav_link').map((l) => `<a ${linkAttrs(l.href)}>${esc(text(l.label))}</a>`).join('') : ''
  return `${nav ? `<nav class="snav"><b>${esc(text(d.name))}</b><input type="checkbox" id="menu" hidden><label for="menu" class="burger" aria-label="Mở menu"><i></i><i></i></label><div>${links}</div></nav>` : ''}
<header class="hero" id="top">
  ${d.imageUrl ? img(d, ' class="bg" fetchpriority="high"') : ''}
  <div class="txt">
    ${text(d.role) ? `<p class="role">${esc(text(d.role))}</p>` : ''}<h1><span>${esc(text(d.name))}</span></h1>
    <div class="q"><em>“${esc(text(d.quote))}${highlight ? ` <u>${esc(highlight)}</u>` : ''}”</em>${text(d.caption) ? `<small>${esc(text(d.caption))}</small>` : ''}</div>
    <div class="cta"><p class="desc">${lines(text(d.description))}</p>
    ${btn(d)}
  </div></div>
  <div class="scroll"></div>
</header>`
}

const about = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const photo = one(b, 'portrait')
  const tags = one(b, 'tags')
  const paragraphs = all(b, 'paragraph').map((p, i) => `<div class="rv" style="--d:${(0.2 + i * 0.1).toFixed(1)}s">${text(p.body)}</div>`).join('')
  return `<section id="chandung"><div class="wrap about">
  <div class="ph mask">${photo ? img(photo) : ''}</div>
  <div>${eyebrow(h, no)}${h2(h)}${paragraphs}
    ${tags ? `<div class="tags rv" style="--d:.4s">${list(tags.items).map((t) => `<span>${esc(text(t))}</span>`).join('')}</div>` : ''}
    ${btn(one(b, 'button'), 'btn rv', ' style="--d:.5s"')}
  </div>
</div></section>`
}

const timeline = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const items = all(b, 'milestone')
  const rows = items.map((m, i) => {
    const textLeft = i % 2 === 0
    const body = `<div class="yr">${esc(m.year)}</div><h3>${lines(text(m.title))}</h3><p>${lines(text(m.text))}</p>`
    const side = (cls: string) =>
      m.imageUrl ? `<div class="${cls} pic mask">${img(m)}</div>` : `<div class="${cls} note rv">${lines(text(m.note))}</div>`
    return `<div class="it"${i === items.length - 1 ? ' style="margin-bottom:0"' : ''}>${
      textLeft ? `<div class="l">${body}</div><span class="dot"></span>${side('r')}` : `${side('l')}<span class="dot"></span><div class="r">${body}</div>`
    }</div>`
  })
  return `<section id="cuocdoi"><div class="wrap">
  <div class="head"><div>${eyebrow(h, no)}${h2(h)}</div>
  <div class="rv" style="--d:.3s"><p>${lines(text(h?.description))}</p>${h ? lnk(h) : ''}</div></div>
  <div class="tl" id="tl"><div class="line"><i></i></div>${rows.join('\n')}</div>
</div></section>`
}

const music = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const s = one(b, 'music_settings') ?? {}
  const tracks = all(b, 'track').map((t) => ({
    title: text(t.title), kind: text(t.kind), desc: text(t.description), image: String(t.imageUrl ?? ''), focus: String(t.imageFocus || '50% 50%'),
  }))
  const cover = (t: (typeof tracks)[number]) => `<img src="${esc(t.image)}" alt="${esc(t.title)}" style="object-position:${esc(t.focus)}">`
  const first = tracks[0]
  const featured = first
    ? `<div class="feat rv">
    <div class="cover" id="fcover">${cover(first)}</div>
    <div class="fi" id="finfo"><span class="no" id="fno">No. 01 / ${pad(tracks.length)}</span><small id="fkind">${esc(first.kind)}</small><h3 id="ftitle">${esc(first.title)}</h3><p id="fdesc">${esc(first.desc)}</p><div class="wave" id="wave"></div>${s.buttonHref ? btn(s) : ''}</div>
  </div>
  <div class="coll rv"><div class="ct">${esc(text(s.collectionLabel))}<span>${pad(tracks.length)} ${esc(text(s.countUnit))}</span></div><div class="trk" id="trk">${tracks
    .map((t, i) => `<button type="button"${i === 0 ? ' class="on"' : ''}><span class="rv" style="display:block;--d:${(i * 0.08).toFixed(2)}s"><div class="cover">${cover(t)}</div><b>${esc(t.title)}</b><em>${esc(t.kind)}</em></span></button>`)
    .join('')}</div></div>
  <script type="application/json" id="tracks">${jsonScript(tracks)}</script>`
    : ''
  const more = one(b, 'button')
  return `<section id="amnhac" class="dark"><div class="wrap">
  <div class="mhead"><div>${eyebrow(h, no)}${h2(h)}</div><p class="rv" style="--d:.3s">${lines(text(h?.description))}</p></div>
  ${featured}
  ${more ? `<div class="more">${btn(more)}</div>` : ''}
</div></section>`
}

const poetry = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const poems = all(b, 'poem')
  const f = one(b, 'featured_poem')
  const rows = poems
    .map((p, i) => `<a ${linkAttrs(target(p.href, 'poem', text(p.title)))}><i>${ROMAN[i] ?? i + 1}.</i><div><b>${esc(text(p.title))}</b><span>${esc(text(p.kind))}</span></div></a>`)
    .join('')
  return `<section id="thoca"><div class="wrap poem">
  <div>${eyebrow(h, no)}${h2(h)}
  <p class="intro rv" style="--d:.2s">${lines(text(h?.description))}</p>
  <div class="list rv" style="--d:.3s;display:flex;flex-direction:column"><div class="lh"><span>${esc(text(one(b, 'poem_settings')?.label))}</span><span>${pad(poems.length)}</span></div>${rows}</div></div>
  ${f ? `<div class="pcard mask">${img(f)}<div class="pc"><small>${esc(text(f.label))}</small><h3>${lines(text(f.title))}</h3><p>${lines(text(f.text))}</p><div class="ft"><span>${esc(text(f.footerText))}</span>${btn({ ...f, buttonHref: target(f.buttonHref, 'poem', text(f.title)) })}</div></div></div>` : ''}
</div></section>`
}

const community = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const big = one(b, 'highlight_card')
  const ev = one(b, 'event_card')
  const [main, ...rest] = all(b, 'activity_card')
  const card = (c: Data, delay: number) => {
    const images = list(c.images)
    return `<div class="card sm rv" style="--d:${delay}s">${images.length ? `<div class="imgs">${images.map((i) => `<div>${img(i)}</div>`).join('')}</div>` : ''}<small>${esc(text(c.label))}</small><h3>${lines(text(c.title))}</h3><p>${lines(text(c.text))}</p>${lnk(c)}</div>`
  }
  return `<section id="trachnhiem" class="share"><div class="wrap">
  ${eyebrow(h, no)}<div class="ttl">${h2(h)}<p class="sub rv" style="--d:.2s">${lines(text(h?.description))}</p></div>
  <div class="g">
    ${big ? `<div class="big rv"><small>${esc(text(big.label))}</small><h3>${lines(text(big.title))}</h3><p>${lines(text(big.text))}</p></div>` : ''}
    ${ev ? `<div class="ev rv" style="--d:.15s"><small>${esc(text(ev.label))}</small><h3>${lines(text(ev.title))}</h3>${text(ev.body)}${list(ev.links).filter((l) => !dead(l.href)).map((l) => `<a class="lnk" ${linkAttrs(l.href)}>${esc(text(l.label))}</a>`).join('')}</div>` : ''}
    ${main ? card(main, 0) : ''}
    ${rest.length ? `<div class="stack">${rest.map((c, i) => card(c, (i + 1) / 10)).join('')}</div>` : ''}
  </div>
</div></section>`
}

const news = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const items = all(b, 'news_item').map((n, i) => {
    const d = (i % 3) * 0.15
    return `<article class="rv" style="--d:${d}s"><small>${esc(text(n.label))}</small><h3>${esc(text(n.title))}</h3><div class="mask" style="--d:${d}s">${img(n)}</div><p>${lines(text(n.text))}</p>${lnk({ ...n, href: target(n.href, 'article', text(n.title)) })}</article>`
  })
  return `<section id="tintuc" class="stories"><div class="wrap">
  ${eyebrow(h, no)}${h2(h)}
  <div class="sg">${items.join('')}</div>
</div></section>`
}

const gallery = (b: PublicCmsBlock, no: number) => {
  const h = one(b, 'section_head')
  const q = one(b, 'gallery_quote')
  const photos = all(b, 'photo').map((p, i) => {
    const area = 'abcdef'[i]
    return `<div class="mask${area ? '' : ' extra'}" style="${area ? `grid-area:${area};` : ''}--d:${((i % 3) * 0.15).toFixed(2)}s">${img(p)}<div class="cap"><span class="mt"><i>NO. ${pad(i + 1)}</i><i>${esc(p.date)}</i></span><b>${lines(text(p.title))}</b></div></div>`
  })
  // The quote sits between photos 5 and 6, which sets its position on phones.
  if (q) photos.splice(5, 0, `<p class="quote rv" style="grid-area:g">${lines(text(q.text))}</p>`)
  return `<section id="luu"><div class="wrap">
  <div class="gh"><div>${eyebrow(h, no)}${h2(h)}</div><span class="rv">${esc(text(h?.description))}</span></div>
  <div class="gal">${photos.join('\n')}</div>
</div></section>`
}

const footer = (b: PublicCmsBlock) => {
  const a = one(b, 'footer_about')
  const end = one(b, 'footer_bottom')
  const cols = all(b, 'footer_column').map(
    (c) => `<div><small>${esc(text(c.label))}</small>${list(c.links).filter((l) => !dead(l.href)).map((l) => `<a ${linkAttrs(l.href)}>${esc(text(l.label))}</a>`).join('')}</div>`,
  )
  return `<footer><div class="wrap"><div class="fg">
  <div><b>${esc(text(a?.name))}</b><p>${lines(text(a?.text))}</p></div>${cols.join('')}
</div><div class="cp"><span>${esc(text(end?.copyright))}</span><span class="end"><a class="login" href="/admin">Đăng nhập</a>${end ? `<a href="#top">${esc(text(end.backToTop))}</a>` : ''}</span></div></div></footer>`
}

const SECTIONS: Record<string, (b: PublicCmsBlock, no: number) => string> = { about, timeline, music, poetry, community, news, gallery }

/** Renders the home page. Sections follow the block order in the CMS and are numbered automatically. */
export const renderHome = (page: PublicCmsPage, options: { siteUrl: string; preview?: boolean; links?: Links }): string => {
  findLink = options.links ?? (() => undefined)
  const nav = page.blocks.find((b) => b.blockType === 'site_nav')
  const seen = new Set<string>()
  let no = 0
  const body = page.blocks.map((b) => {
    // Section ids and scripts are unique per page, so only the first block of each type is shown.
    if (seen.has(b.blockType)) return ''
    seen.add(b.blockType)
    if (b.blockType === 'home_hero') return hero(b, nav)
    if (b.blockType === 'site_footer') return footer(b)
    const render = SECTIONS[b.blockType]
    return render ? render(b, ++no) : ''
  })
  const title = text(page.title)
  const description = text(page.metaDescription)
  const url = options.siteUrl.replace(/\/+$/, '')
  const heroBlock = page.blocks.find((b) => b.blockType === 'home_hero')
  const image = page.ogImageUrl ?? (heroBlock && one(heroBlock, 'hero')?.imageUrl)
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">\n<meta property="og:description" content="${esc(description)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:url" content="${esc(url)}/">
${image ? `<meta property="og:image" content="${esc(new URL(String(image), `${url}/`).href)}">` : ''}
${options.preview ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}/">`}
<script>document.documentElement.classList.add("js");setTimeout(function(){if(!window.__ok)document.documentElement.classList.remove("js")},2500)</script>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/cms.css">
</head>
<body>
${body.join('\n\n')}
${options.preview ? '<div class="cms-preview">Đang xem trước</div>' : ''}
<script src="/assets/site.js"></script>
</body>
</html>`
}
