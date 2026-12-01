import {
  applyDecorators,
  Controller,
  createParamDecorator,
  SetMetadata,
  UseFilters,
  UseGuards,
  UseInterceptors,
  type ExecutionContext,
} from '@nestjs/common'
import type { CmsActor, CmsPermission } from '../adapters/auth'
import { CmsAuthGuard } from './cms-auth.guard'
import { CmsExceptionFilter } from './cms-exception.filter'
import { CmsResponseInterceptor } from './cms-response.interceptor'
import { CMS_BASE_PATH, CMS_REQUIREMENT, type CmsRequirement } from './metadata'
import { CMS_ACTOR_KEY, type CmsRequestLike } from './request-context'


/** Requires the actor to hold `permission` on the page resolved from a route param. */
export const CmsRequire = (permission: CmsPermission, resource?: CmsRequirement['resource']) =>
  SetMetadata(CMS_REQUIREMENT, { permission, ...(resource ? { resource } : {}) } satisfies CmsRequirement)

/** CMS controller: attaches guard, envelope and filter; stores the base path for routePrefix in forRoot. */
export const CmsController = (basePath: string) =>
  applyDecorators(
    Controller(basePath),
    SetMetadata(CMS_BASE_PATH, basePath),
    UseGuards(CmsAuthGuard),
    UseInterceptors(CmsResponseInterceptor),
    UseFilters(CmsExceptionFilter),
  )

/** The authenticated actor (attached to the request by CmsAuthGuard). */
export const CurrentCmsActor = createParamDecorator((_: unknown, ctx: ExecutionContext): CmsActor => {
  const actor = ctx.switchToHttp().getRequest<CmsRequestLike>()[CMS_ACTOR_KEY]
  if (!actor) throw new Error('CurrentCmsActor dùng trên route không có @CmsRequire')
  return actor
})
