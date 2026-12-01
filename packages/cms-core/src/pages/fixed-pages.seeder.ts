import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common'
import { serializeLocalizedText } from '@mini-cms/contracts'
import type { ResolvedCmsOptions } from '../config/options'
import { isPrismaError, type CmsPrismaClient } from '../prisma/types'
import { CMS_OPTIONS, CMS_PRISMA } from '../tokens'

/** `fixed` mode: creates missing fixed pages as drafts on application bootstrap (idempotent). */
@Injectable()
export class FixedPagesSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger('MiniCmsFixedPages')

  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.options.pageMode !== 'fixed') return
    for (const slug of this.options.fixedSlugs) {
      if (await this.prisma.cmsPage.findUnique({ where: { slug } })) continue
      try {
        await this.prisma.cmsPage.create({
          data: {
            slug,
            title: serializeLocalizedText(
              Object.fromEntries(this.options.locales.map((l) => [l, slug])),
              this.options.locales,
            ),
            createdBy: this.options.systemActorId,
            updatedBy: this.options.systemActorId,
          },
        })
        this.logger.log(`Đã tạo trang cố định "${slug}"`)
      } catch (error) {
        if (!isPrismaError(error, 'P2002')) throw error
      }
    }
  }
}
