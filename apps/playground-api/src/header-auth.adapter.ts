import type { CmsActor, CmsAuthAdapter, CmsPermission } from '@mini-cms/core'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ALL_PERMISSIONS: CmsPermission[] = ['read', 'manage', 'publish']

type RequestLike = { headers: Record<string, string | string[] | undefined> }

const headerOf = (req: unknown, name: string) => {
  const value = (req as RequestLike).headers[name]
  return Array.isArray(value) ? value[0] : value
}

/**
 * ⚠️ PLAYGROUND / DEMO ONLY: trusts client-sent headers and is NOT safe for production.
 * Real projects implement an adapter that reads JWT/session — see HUONG-DAN-SU-DUNG.md, section 5.1.
 *   x-demo-actor: UUID of the acting user
 *   x-demo-perms: permissions, e.g. "read,manage" (default: read,manage,publish)
 */
export class HeaderAuthAdapter implements CmsAuthAdapter {
  async resolveActor(req: unknown): Promise<CmsActor | null> {
    const id = headerOf(req, 'x-demo-actor')
    if (!id || !UUID.test(id)) return null
    const raw = headerOf(req, 'x-demo-perms')
    const roles = raw ? raw.split(',').map((p) => p.trim()).filter((p) => ALL_PERMISSIONS.includes(p as CmsPermission)) : ALL_PERMISSIONS
    return { id, roles }
  }

  can(actor: CmsActor, permission: CmsPermission): boolean {
    return (actor.roles ?? []).includes(permission)
  }

  async resolveActorNames(ids: string[]): Promise<Record<string, string>> {
    return Object.fromEntries(ids.map((id) => [id, 'Demo user']))
  }
}
