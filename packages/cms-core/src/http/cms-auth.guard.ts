import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { CmsAuthAdapter } from '../adapters/auth'
import { cmsError } from '../errors/cms-http.exception'
import { PageScopeService } from '../scope/page-scope.service'
import { CMS_AUTH } from '../tokens'
import { CMS_REQUIREMENT, type CmsRequirement } from './metadata'
import { CMS_ACTOR_KEY, type CmsRequestLike } from './request-context'

@Injectable()
export class CmsAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(CMS_AUTH) private readonly auth: CmsAuthAdapter,
    @Inject(PageScopeService) private readonly scopes: PageScopeService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.get<CmsRequirement | undefined>(CMS_REQUIREMENT, context.getHandler())
    if (!requirement) return true

    const req = context.switchToHttp().getRequest<CmsRequestLike>()
    const actor = await this.auth.resolveActor(req)
    if (!actor) throw cmsError('CMS_UNAUTHENTICATED')

    const ctx = await this.scopes.resolve(requirement.resource, req.params ?? {})
    if (!(await this.auth.can(actor, requirement.permission, ctx))) throw cmsError('CMS_FORBIDDEN')

    req[CMS_ACTOR_KEY] = actor
    return true
  }
}
