import { createHash, timingSafeEqual } from 'node:crypto'
import type { CmsActor, CmsAuthAdapter } from '@mini-cms/core'
import jwt from 'jsonwebtoken'
import { requireEnv } from '../env'

export const COOKIE_NAME = 'ltm_session'
export const SESSION_HOURS = 12
/** Written to created_by/updated_by; there is a single admin account for now. */
export const ADMIN_ACTOR: CmsActor = { id: '00000000-0000-4000-8000-000000000001' }
const JWT_OPTIONS = { algorithm: 'HS256', audience: 'ltm-admin' } as const

const sha = (s: string) => createHash('sha256').update(s).digest()
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b))

export const checkCredentials = (email: string, password: string): boolean => {
  const emailOk = same(email.trim().toLowerCase(), requireEnv('ADMIN_EMAIL').toLowerCase())
  const passwordOk = same(password, requireEnv('ADMIN_PASSWORD', 12))
  return emailOk && passwordOk
}

export const issueSession = () =>
  jwt.sign({}, requireEnv('SESSION_SECRET', 32), { ...JWT_OPTIONS, expiresIn: SESSION_HOURS * 3600 })

export const hasSession = (req: unknown): boolean => {
  const cookie = (req as { headers: { cookie?: string } }).headers.cookie ?? ''
  const token = cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1)
  if (!token) return false
  try {
    jwt.verify(token, requireEnv('SESSION_SECRET', 32), { algorithms: ['HS256'], audience: JWT_OPTIONS.audience })
    return true
  } catch {
    return false
  }
}

export class SessionAuthAdapter implements CmsAuthAdapter {
  async resolveActor(req: unknown): Promise<CmsActor | null> {
    return hasSession(req) ? ADMIN_ACTOR : null
  }
  can(): boolean {
    return true
  }
  async resolveActorNames(ids: string[]): Promise<Record<string, string>> {
    return Object.fromEntries(ids.filter((id) => id === ADMIN_ACTOR.id).map((id) => [id, 'Quản trị viên']))
  }
}
