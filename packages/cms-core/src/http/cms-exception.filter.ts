import { Catch, HttpException, Inject, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common'
import type { CmsErrorCode } from '@mini-cms/contracts'
import type { ResolvedCmsOptions } from '../config/options'
import { CmsHttpException, defaultMessageOf, type CmsErrorBody } from '../errors/cms-http.exception'
import { CMS_OPTIONS } from '../tokens'
import { requestIdOf, type CmsRequestLike } from './request-context'

const codeForStatus = (status: number): CmsErrorCode => {
  if (status === 401) return 'CMS_UNAUTHENTICATED'
  if (status === 403) return 'CMS_FORBIDDEN'
  if (status === 413) return 'CMS_MEDIA_TOO_LARGE'
  if (status >= 400 && status < 500) return 'CMS_VALIDATION_FAILED'
  return 'CMS_INTERNAL_ERROR'
}

interface ResponseLike {
  status?: (code: number) => ResponseLike
  json?: (body: unknown) => void
  code?: (code: number) => ResponseLike
  send?: (body: unknown) => void
}

/** Normalizes every CMS controller error; unknown errors → 500 CMS_INTERNAL_ERROR with details only in logs. */
@Catch()
export class CmsExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('MiniCms')

  constructor(@Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    const req = http.getRequest<CmsRequestLike>()
    const res = http.getResponse<ResponseLike>()

    let status: number
    let body: CmsErrorBody
    if (exception instanceof CmsHttpException) {
      status = exception.getStatus()
      body = exception.getResponse()
    } else if (exception instanceof HttpException) {
      status = exception.getStatus()
      const code = codeForStatus(status)
      body = { code, message: defaultMessageOf(code) }
    } else {
      status = 500
      body = { code: 'CMS_INTERNAL_ERROR', message: defaultMessageOf('CMS_INTERNAL_ERROR') }
      this.logger.error(
        `CMS_INTERNAL_ERROR requestId=${requestIdOf(req)} ${exception instanceof Error ? (exception.stack ?? exception.message) : String(exception)}`,
      )
    }

    const payload = this.options.envelope
      ? { success: false, statusCode: status, error: body, requestId: requestIdOf(req), timestamp: new Date().toISOString() }
      : body

    if (typeof res.status === 'function' && typeof res.json === 'function') {
      res.status(status).json?.(payload)
    } else if (typeof res.code === 'function') {
      res.code(status).send?.(payload)
    }
  }
}
