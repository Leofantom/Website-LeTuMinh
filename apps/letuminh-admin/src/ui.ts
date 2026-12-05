import { reactive } from 'vue'

export interface ConfirmRequest {
  title: string
  message: string
  confirmLabel: string
  danger: boolean
  /** Optional choice shown in the dialog (e.g. where to move entries). */
  select?: { label: string; options: { value: string; label: string }[]; value: string }
  resolve: (ok: boolean) => void
}

export const dialog = reactive<{ current: ConfirmRequest | null }>({ current: null })

/** Promise-based confirmation dialog (also used by the CMS page editor). */
export const confirmAction = (
  message: string,
  options: { title?: string; confirmLabel?: string; danger?: boolean; select?: ConfirmRequest['select'] } = {},
): Promise<boolean> =>
  new Promise((resolve) => {
    dialog.current?.resolve(false)
    dialog.current = {
      title: options.title ?? 'Xác nhận',
      message,
      confirmLabel: options.confirmLabel ?? 'Đồng ý',
      danger: options.danger ?? false,
      select: options.select,
      resolve: (ok) => {
        dialog.current = null
        resolve(ok)
      },
    }
  })

export const toasts = reactive<{ items: { id: number; text: string; kind: 'ok' | 'error' }[] }>({ items: [] })
let seq = 0
export const toast = (text: string, kind: 'ok' | 'error' = 'ok') => {
  const id = ++seq
  toasts.items.push({ id, text, kind })
  setTimeout(() => (toasts.items = toasts.items.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3000)
}
