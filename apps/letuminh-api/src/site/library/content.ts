/** What the Thơ / Bài viết / Nhạc pages render (built from the CMS by LibraryService.publicLibrary). */

export interface Poem {
  slug: string
  title: string
  date: string | null
  /** One <p> per stanza, <br> between lines (sanitized). */
  html: string
}

export interface Article {
  slug: string
  title: string
  date: string | null
  author: string | null
  source: { name?: string; url?: string } | null
  cover: string | null
  excerpt: string
  minutes: number
  /** Sanitized HTML from the editor. */
  html: string
  /** Press pieces: only an excerpt is shown, with a link to the original. */
  excerptOnly?: boolean
}

export interface Category<T> {
  slug: string
  title: string
  description: string
  items: T[]
}

export interface Section<T> {
  title: string
  intro: string
  categories: Category<T>[]
}

export interface Song {
  slug: string
  group: string
  title: string
  original: string | null
  composer: string | null
  credit: string
  /** Page in the book "Trở về" the score was recognized from. */
  page: number | null
  /** URL of the MusicXML score, or the MusicXML itself in a preview. */
  score: string | null
  note: string | null
  /** YouTube link pasted by an editor; the video card is hidden when empty. */
  video?: string | null
}

export interface Music {
  title: string
  intro: string
  groups: { slug: string; title: string }[]
  songs: Song[]
}

export interface Library {
  poetry: Section<Poem>
  writing: Section<Article>
  music: Music
}
