import { Body, Controller, Get, Inject, Param, Post, Query, Req, Res, UnauthorizedException } from '@nestjs/common'
import type { Request, Response } from 'express'
import { hasSession } from '../../auth/session'
import { isKind } from '../../library/library.types'
import { LibraryService } from '../../library/library.service'
import { esc } from '../html'
import type { Category, Library } from './content'
import {
  articlePage,
  layout,
  musicIndex,
  PAGE_SIZE,
  poetryCategory,
  poetryIndex,
  songPage,
  writingCategory,
  writingIndex,
} from './render'

const siteUrl = () => process.env.SITE_URL ?? 'http://localhost:3100'

const pageNo = (v: unknown, total: number) => {
  const n = Number(v)
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  return Number.isInteger(n) && n >= 1 && n <= pages ? n : 1
}

type Page = { title: string; description?: string; path: string; active: string; body: string; scripts?: string[] }
type Rendered = { status: number; page: Page }

const SCORE_SCRIPTS = ['/assets/vendor/osmd/opensheetmusicdisplay.min.js', '/assets/vendor/webaudiofont/WebAudioFontPlayer.js', '/assets/score.js']

const notFound = (active: string): Rendered => ({
  status: 404,
  page: {
    title: 'Không tìm thấy trang',
    path: active,
    active,
    body: `<section class="lhero"><div class="wrap"><div class="eyebrow"><i></i><span>404</span></div><h1>Không tìm thấy trang</h1><p class="lead">Trang bạn tìm có thể đã được đổi tên hoặc chưa được đăng.</p><a class="btn" href="${active}">Quay lại <span>→</span></a></div></section>`,
  },
})

const category = <T>(cats: Category<T>[], slug: string) => cats.find((c) => c.slug === slug)

/** The pages, as functions of the library content (shared by the site and the editor preview). */
const pages = {
  poetry: (lib: Library): Rendered => {
    const s = lib.poetry
    return { status: 200, page: { title: s.title, description: s.intro, path: '/tho', active: '/tho', body: poetryIndex(s) } }
  },
  poetryCat: (lib: Library, cat: string): Rendered => {
    const s = lib.poetry
    const c = category(s.categories, cat)
    if (!c) return notFound('/tho')
    return {
      status: 200,
      page: { title: `${c.title} — Thơ`, description: c.description, path: `/tho/${c.slug}`, active: '/tho', body: poetryCategory(s, c), scripts: ['/assets/poems.js'] },
    }
  },
  writing: (lib: Library): Rendered => {
    const s = lib.writing
    return { status: 200, page: { title: s.title, description: s.intro, path: '/bai-viet', active: '/bai-viet', body: writingIndex(s) } }
  },
  writingCat: (lib: Library, cat: string, trang: unknown): Rendered => {
    const s = lib.writing
    const c = category(s.categories, cat)
    if (!c) return notFound('/bai-viet')
    return {
      status: 200,
      page: { title: `${c.title} — Bài viết`, description: c.description, path: `/bai-viet/${c.slug}`, active: '/bai-viet', body: writingCategory(s, c, pageNo(trang, c.items.length)) },
    }
  },
  article: (lib: Library, cat: string, slug: string): Rendered => {
    const c = category(lib.writing.categories, cat)
    const a = c?.items.find((x) => x.slug === slug)
    if (!c || !a) return notFound('/bai-viet')
    return { status: 200, page: { title: a.title, description: a.excerpt, path: `/bai-viet/${c.slug}/${a.slug}`, active: '/bai-viet', body: articlePage(c, a) } }
  },
  music: (lib: Library, nhom: unknown): Rendered => {
    const m = lib.music
    const group = typeof nhom === 'string' && m.groups.some((g) => g.slug === nhom) ? nhom : undefined
    return { status: 200, page: { title: m.title, description: m.intro, path: '/nhac', active: '/nhac', body: musicIndex(m, group) } }
  },
  song: (lib: Library, slug: string): Rendered => {
    const m = lib.music
    const s = m.songs.find((x) => x.slug === slug)
    if (!s) return notFound('/nhac')
    return {
      status: 200,
      page: { title: s.title, description: `${s.title} — ${s.credit}`, path: `/nhac/${s.slug}`, active: '/nhac', body: songPage(m, s), scripts: s.score ? SCORE_SCRIPTS : [] },
    }
  },
}

const PREVIEW_BAR = `<div style="position:fixed;z-index:50;left:50%;bottom:18px;transform:translateX(-50%);background:#0a2f55;color:#f4efe4;padding:9px 18px;font:500 14px/1.4 'Be Vietnam Pro',system-ui,sans-serif;box-shadow:0 6px 24px #0004">Bản xem trước — chưa lưu, người xem website chưa thấy</div>`

/** Thơ, Bài viết and Nhạc: listing, category and detail pages. */
@Controller()
export class LibraryController {
  constructor(@Inject(LibraryService) private readonly library: LibraryService) {}

  private send(res: Response, r: Rendered, preview = false) {
    res.setHeader('Cache-Control', preview ? 'no-store' : 'no-cache')
    const html = layout({ ...r.page, siteUrl: siteUrl() })
    res
      .status(r.status)
      .type('html')
      .send(preview ? html.replace('</body>', `${PREVIEW_BAR}</body>`).replace('<head>', '<head>\n<meta name="robots" content="noindex">') : html)
  }

  @Get('tho')
  async poetry(@Res() res: Response) {
    this.send(res, pages.poetry(await this.library.publicLibrary()))
  }

  @Get('tho/:cat')
  async poetryCat(@Param('cat') cat: string, @Res() res: Response) {
    this.send(res, pages.poetryCat(await this.library.publicLibrary(), cat))
  }

  @Get('tho/:cat/:slug')
  async poem(@Param('cat') cat: string, @Param('slug') slug: string, @Res() res: Response) {
    const c = category((await this.library.publicLibrary()).poetry.categories, cat)
    const p = c?.items.find((x) => x.slug === slug)
    if (!c || !p) return this.send(res, notFound('/tho'))
    // Poems live inside their category's book; per-poem links open that page.
    res.redirect(301, `/tho/${c.slug}#${p.slug}`)
  }

  @Get('bai-viet')
  async writing(@Res() res: Response) {
    this.send(res, pages.writing(await this.library.publicLibrary()))
  }

  @Get('bai-viet/:cat')
  async writingCat(@Param('cat') cat: string, @Query('trang') trang: unknown, @Res() res: Response) {
    this.send(res, pages.writingCat(await this.library.publicLibrary(), cat, trang))
  }

  @Get('bai-viet/:cat/:slug')
  async article(@Param('cat') cat: string, @Param('slug') slug: string, @Res() res: Response) {
    this.send(res, pages.article(await this.library.publicLibrary(), cat, slug))
  }

  @Get('nhac')
  async music(@Query('nhom') nhom: unknown, @Res() res: Response) {
    this.send(res, pages.music(await this.library.publicLibrary(), nhom))
  }

  @Get('nhac/:slug')
  async song(@Param('slug') slug: string, @Res() res: Response) {
    this.send(res, pages.song(await this.library.publicLibrary(), slug))
  }

  @Get('nhac/:slug/ban-nhac.musicxml')
  async score(@Param('slug') slug: string, @Res() res: Response) {
    const xml = await this.library.publicScore(slug)
    if (!xml) return res.status(404).type('text').send('Không có bản nhạc')
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.type('application/vnd.recordare.musicxml+xml').send(xml)
  }

  @Get('xem-truoc')
  previewInfo(@Res() res: Response) {
    res
      .status(200)
      .type('html')
      .send(
        '<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Xem trước</title><body style="font:16px/1.6 system-ui;padding:40px"><h1 style="font-size:20px">Trang xem trước đã hết hạn</h1><p>Bản xem trước chỉ mở được từ nút “Xem trước” trong trang quản trị. Hãy quay lại trang biên tập và bấm “Xem trước” lần nữa.</p></body>',
      )
  }

  /**
   * Editor preview: the admin posts its current, unsaved form here (a normal form submit into a new tab)
   * and gets the page exactly as the site would render it.
   */
  @Post('xem-truoc')
  async preview(@Body() body: { payload?: string }, @Req() req: Request, @Res() res: Response) {
    if (!hasSession(req)) throw new UnauthorizedException({ message: 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại.' })
    let input: { kind?: unknown; id?: string; entry?: unknown }
    try {
      input = JSON.parse(String(body?.payload ?? '')) as typeof input
    } catch {
      return res.status(400).type('text').send('Dữ liệu xem trước không hợp lệ')
    }
    if (!isKind(input.kind)) return res.status(400).type('text').send('Dữ liệu xem trước không hợp lệ')
    let built
    try {
      built = await this.library.draftEntry(input.kind, input.entry, input.id)
    } catch (e) {
      const message = (e as { response?: { message?: string } }).response?.message ?? (e as Error).message
      return res
        .status(400)
        .type('html')
        .send(`<!DOCTYPE html><meta charset="utf-8"><title>Chưa xem trước được</title><body style="font:16px/1.6 system-ui;padding:40px"><h1 style="font-size:20px">Chưa xem trước được</h1><p>${esc(message)}</p><p>Hãy sửa lỗi trong trang biên tập rồi bấm Xem trước lần nữa.</p></body>`)
    }
    const { entry, score } = built
    const lib = await this.library.publicLibrary({ kind: input.kind, entry, scoreUrl: score })
    const cat = await this.library.categories(input.kind)
    const catSlug = cat.find((c) => c.id === entry.categoryId)?.slug ?? ''
    let r =
      input.kind === 'poem'
        ? pages.poetryCat(lib, catSlug)
        : input.kind === 'article'
          ? pages.article(lib, catSlug, entry.slug)
          : pages.song(lib, entry.slug)
    if (r.status === 404) {
      r = {
        status: 200,
        page: {
          title: 'Xem trước',
          path: '/',
          active: '/',
          body: '<section class="lhero"><div class="wrap"><h1>Chuyên mục đang ẩn</h1><p class="lead">Chuyên mục của bài này đang ẩn trên website nên chưa xem trước được. Bật hiển thị chuyên mục trong mục Chuyên mục rồi thử lại.</p></div></section>',
        },
      }
    } else if (input.kind === 'poem') r.page.body += `<script>location.hash=${JSON.stringify(entry.slug).replace(/</g, '\\u003c')}</script>`
    this.send(res, r, true)
  }
}
