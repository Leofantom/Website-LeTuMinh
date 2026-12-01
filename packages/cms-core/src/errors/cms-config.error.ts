export class CmsConfigError extends Error {
  constructor(message: string) {
    super(`[mini-cms] Cấu hình không hợp lệ: ${message}`)
    this.name = 'CmsConfigError'
  }
}
