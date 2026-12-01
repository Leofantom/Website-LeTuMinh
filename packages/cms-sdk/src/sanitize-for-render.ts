import DOMPurify from 'dompurify'

const PROBE = '<img src=x onerror="alert(1)">'

let purifierWorks: boolean | undefined

/** One-time DOMPurify self-check: some simulated DOMs (e.g. happy-dom) make it return the input unchanged. */
const isPurifierWorking = (): boolean => {
  if (purifierWorks === undefined) {
    purifierWorks = !/onerror/i.test(DOMPurify.sanitize(PROBE))
    if (!purifierWorks) {
      console.warn('[mini-cms] DOMPurify không hoạt động trong môi trường này — HTML sẽ được escape thay vì render.')
    }
  }
  return purifierWorks
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/**
 * Second, client-side HTML sanitization before `v-html`/`innerHTML` (the server already sanitized on save).
 * - No DOM (SSR on Node): returns the string as is — the data was sanitized by the server.
 * - DOMPurify misbehaving: fail closed and escape everything.
 */
export const sanitizeForRender = (html: string): string => {
  if (!html) return ''
  if (typeof window === 'undefined' || !DOMPurify.isSupported) return html
  if (!isPurifierWorking()) return escapeHtml(html)
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}
