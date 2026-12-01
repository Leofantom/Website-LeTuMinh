import { pickText } from '../localized-text'
import type { CmsContentDto, CmsPageDto } from '../types'
import type { SeoInput } from './seo-scoring'

export interface ExtractPageSeoOptions {
  locale: string
  fallbackLocale?: string
  mainKeyword: string
  secondaryKeyword?: string
  baseUrl?: string
}

const escapeAttr = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const isLocalizedRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((v) => typeof v === 'string')

const textFrom = (value: unknown, locale: string, fallbackLocale?: string): string => {
  if (typeof value === 'string') return value
  if (isLocalizedRecord(value)) return pickText(value, locale, fallbackLocale)
  return ''
}

const collectGenericHtml = (value: unknown, locale: string, fallbackLocale?: string): string[] => {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return []
    return /<[a-z][\s\S]*>/i.test(trimmed) ? [trimmed] : [`<p>${escapeHtml(trimmed)}</p>`]
  }
  if (Array.isArray(value)) return value.flatMap((item) => collectGenericHtml(item, locale, fallbackLocale))
  if (isLocalizedRecord(value)) {
    const picked = pickText(value, locale, fallbackLocale).trim()
    if (!picked) return []
    return /<[a-z][\s\S]*>/i.test(picked) ? [picked] : [`<p>${escapeHtml(picked)}</p>`]
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !/(Key|Url)$/i.test(key))
      .flatMap(([, child]) => collectGenericHtml(child, locale, fallbackLocale))
  }
  return []
}

const contentToHtml = (item: CmsContentDto, locale: string, fallbackLocale?: string): string => {
  const c = item.content
  switch (item.contentType) {
    case 'hero_title': {
      const line1 = textFrom(c.line1, locale, fallbackLocale)
      const highlight = textFrom(c.highlight, locale, fallbackLocale)
      const line2 = textFrom(c.line2, locale, fallbackLocale)
      const joined = [line1, highlight, line2].filter(Boolean).join(' ').trim()
      return joined ? `<h1>${escapeHtml(joined)}</h1>` : ''
    }
    case 'heading': {
      const text = textFrom(c.text, locale, fallbackLocale).trim()
      return text ? `<h2>${escapeHtml(text)}</h2>` : ''
    }
    case 'section_intro': {
      const title = [textFrom(c.title, locale, fallbackLocale), textFrom(c.titleEmphasis, locale, fallbackLocale)]
        .filter(Boolean)
        .join(' ')
        .trim()
      const desc = textFrom(c.description, locale, fallbackLocale).trim()
      return [title ? `<h2>${escapeHtml(title)}</h2>` : '', desc ? `<p>${escapeHtml(desc)}</p>` : ''].filter(Boolean).join('')
    }
    case 'rich_text':
      return textFrom(c.html, locale, fallbackLocale)
    case 'faq_item': {
      const question = textFrom(c.question, locale, fallbackLocale).trim()
      const answer = textFrom(c.answer, locale, fallbackLocale)
      return [question ? `<h3>${escapeHtml(question)}</h3>` : '', answer].filter(Boolean).join('')
    }
    case 'image': {
      const src = typeof c.key === 'string' ? c.key : ''
      const alt = textFrom(c.alt, locale, fallbackLocale)
      return src ? `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" />` : ''
    }
    case 'cta_button': {
      const label = textFrom(c.label, locale, fallbackLocale)
      const href = typeof c.href === 'string' ? c.href : '#'
      return label ? `<a href="${escapeAttr(href)}">${escapeHtml(label)}</a>` : ''
    }
    case 'step_card': {
      const title = textFrom(c.title, locale, fallbackLocale).trim()
      const description = textFrom(c.description, locale, fallbackLocale).trim()
      return [title ? `<h3>${escapeHtml(title)}</h3>` : '', description ? `<p>${escapeHtml(description)}</p>` : '']
        .filter(Boolean)
        .join('')
    }
    case 'stat': {
      const value = typeof c.value === 'string' ? c.value : ''
      const label = textFrom(c.label, locale, fallbackLocale)
      const joined = [value, label].filter(Boolean).join(' ').trim()
      return joined ? `<p>${escapeHtml(joined)}</p>` : ''
    }
    case 'tag_list': {
      const items = Array.isArray(c.items) ? c.items.map((x) => textFrom(x, locale, fallbackLocale)).filter(Boolean) : []
      return items.length ? `<p>${escapeHtml(items.join(', '))}</p>` : ''
    }
    default:
      return collectGenericHtml(c, locale, fallbackLocale).join('\n')
  }
}

/** Converts a CMS Page (visible blocks & ordered contents) into a `SeoInput` payload for `scoreSeo`. */
export const extractPageSeoInput = (page: CmsPageDto, options: ExtractPageSeoOptions): SeoInput => {
  const { locale, fallbackLocale, mainKeyword, secondaryKeyword, baseUrl } = options
  const title = pickText(page.title, locale, fallbackLocale)
  const meta = page.metaDescription ? pickText(page.metaDescription, locale, fallbackLocale) : ''
  const cleanBase = baseUrl ? baseUrl.replace(/\/+$/, '') : ''
  const url = cleanBase ? `${cleanBase}/${page.slug}` : page.slug

  const contentHtml = [...page.blocks]
    .filter((b) => b.isVisible)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .flatMap((b) =>
      [...b.contents]
        .sort((a, c) => a.displayOrder - c.displayOrder)
        .map((c) => contentToHtml(c, locale, fallbackLocale)),
    )
    .filter(Boolean)
    .join('\n')

  return {
    mainKeyword,
    ...(secondaryKeyword ? { secondaryKeyword } : {}),
    title,
    meta,
    url,
    contentHtml,
    pageH1: title,
  }
}
