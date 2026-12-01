import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const APP_DIR = fileURLToPath(new URL('..', import.meta.url))
export const MEDIA_DIR = () => process.env.MEDIA_DIR ?? resolve(APP_DIR, '../../.data/media')

export const loadEnv = () => {
  const file = resolve(APP_DIR, '.env')
  if (existsSync(file)) process.loadEnvFile(file)
}

export const requireEnv = (name: string, minLength = 1): string => {
  const value = process.env[name] ?? ''
  if (value.length < minLength) throw new Error(`Thiếu hoặc quá ngắn biến môi trường ${name} (tối thiểu ${minLength} ký tự)`)
  return value
}
