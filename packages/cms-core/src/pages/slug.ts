import { SLUG_MAX_LENGTH } from '@mini-cms/contracts'

/** "Giới thiệu Công ty" → "gioi-thieu-cong-ty". Strings without valid characters → "page". */
export const slugify = (text: string): string => {
  const slug = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '')
  return slug || 'page'
}

const MAX_ATTEMPTS = 1000

/** Appends -2, -3… until the slug is free. */
export const uniqueSlug = async (base: string, isTaken: (slug: string) => Promise<boolean>): Promise<string> => {
  if (!(await isTaken(base))) return base
  for (let n = 2; n <= MAX_ATTEMPTS; n += 1) {
    const suffix = `-${n}`
    const candidate = `${base.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/g, '')}${suffix}`
    if (!(await isTaken(candidate))) return candidate
  }
  throw new Error(`Không tìm được slug trống cho "${base}"`)
}
