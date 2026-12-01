import { z } from 'zod'

const UNSAFE_SCHEME = /^(javascript|data|vbscript):/i
// Browsers ignore control/whitespace characters inside schemes ("java\tscript:"), so strip them before checking.
// eslint-disable-next-line no-control-regex
const IGNORED_CHARS = /[\u0000- \u007f-\u009f]/g

export const isSafeHref = (value: string): boolean => !UNSAFE_SCHEME.test(value.replace(IGNORED_CHARS, ''))

const MAX_HREF_LENGTH = 2048
const UNSAFE_MESSAGE = 'href không được dùng scheme javascript:, data: hoặc vbscript:'

export const safeHref = () =>
  z.string().trim().min(1).max(MAX_HREF_LENGTH).refine(isSafeHref, { message: UNSAFE_MESSAGE })

export const optionalSafeHref = () =>
  z
    .string()
    .nullish()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .refine((v) => v === undefined || (v.length <= MAX_HREF_LENGTH && isSafeHref(v)), {
      message: UNSAFE_MESSAGE,
    })
