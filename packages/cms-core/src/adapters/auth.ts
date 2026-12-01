export interface CmsActor {
  id: string
  roles?: string[]
}

export type CmsPermission = 'read' | 'manage' | 'publish'

/** Scope for operations not tied to a specific page (page list, media, registry). */
export const CMS_COLLECTION_SCOPE = '*'

export interface CmsPermissionContext {
  /** Page scope (from `scopeResolver`) or `CMS_COLLECTION_SCOPE`. */
  scope: string
  pageId?: string
}

/** The host project decides who the actor is and what they may do. */
export interface CmsAuthAdapter {
  /** Reads the actor from the request (JWT, session…). Returning `null` → 401. */
  resolveActor(req: unknown): Promise<CmsActor | null>
  can(actor: CmsActor, permission: CmsPermission, ctx: CmsPermissionContext): Promise<boolean> | boolean
  /** Optional: maps actorIds to display names for the audit log. */
  resolveActorNames?(ids: string[]): Promise<Record<string, string>>
}
