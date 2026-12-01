/**
 * Loads TinyMCE exactly once from the self-hosted folder (NO CDN).
 * Ported from `musica-admin/.../editors/tinymce-loader.ts` without the hard-coded CDN URL.
 */
let loading: Promise<void> | null = null

export const resetTinymceLoaderForTesting = () => {
  loading = null
}

const hasTinymce = () => Boolean((window as unknown as { tinymce?: unknown }).tinymce)

export const loadTinymce = (baseUrl: string): Promise<void> => {
  if (hasTinymce()) return Promise.resolve()
  if (loading) return loading
  const src = `${baseUrl.replace(/\/+$/, '')}/tinymce.min.js`

  loading = new Promise<void>((resolve, reject) => {
    const fail = () => {
      loading = null
      reject(new Error(`Không tải được TinyMCE từ ${src}. Kiểm tra đã copy thư mục tinymce vào public chưa.`))
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
    const script = existing ?? document.createElement('script')
    script.addEventListener('load', () => resolve(), { once: true })
    script.addEventListener('error', fail, { once: true })
    if (!existing) {
      script.src = src
      script.referrerPolicy = 'origin'
      document.head.appendChild(script)
    }
  })
  return loading
}
