import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common'
import { PrismaService } from './prisma'

/** For the host's health check. */
@Controller('api/health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.db.$queryRawUnsafe('SELECT 1')
    } catch {
      throw new ServiceUnavailableException({ status: 'error', database: 'disconnected' })
    }
    return { status: 'ok', database: 'connected' }
  }
}
