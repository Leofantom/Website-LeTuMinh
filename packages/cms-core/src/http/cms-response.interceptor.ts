import { Inject, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common'
import { map, type Observable } from 'rxjs'
import type { ResolvedCmsOptions } from '../config/options'
import { CMS_OPTIONS } from '../tokens'
import { CmsPaginated } from './paginated'
import { requestIdOf, type CmsRequestLike } from './request-context'

@Injectable()
export class CmsResponseInterceptor implements NestInterceptor {
  constructor(@Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp()
    const req = http.getRequest<CmsRequestLike>()
    const res = http.getResponse<{ statusCode: number }>()
    return next.handle().pipe(
      map((data: unknown) => {
        if (!this.options.envelope) {
          return data instanceof CmsPaginated ? { items: data.items, pagination: data.pagination } : data
        }
        const base = {
          success: true as const,
          statusCode: res.statusCode,
          requestId: requestIdOf(req),
          timestamp: new Date().toISOString(),
        }
        return data instanceof CmsPaginated
          ? { ...base, data: { items: data.items }, meta: { pagination: data.pagination } }
          : { ...base, data }
      }),
    )
  }
}
