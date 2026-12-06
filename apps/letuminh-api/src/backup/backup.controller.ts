import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BadRequestException, Controller, Get, HttpCode, Inject, Post, Query, Req, Res, UseGuards } from '@nestjs/common'
import type { Request, Response } from 'express'
import { SessionGuard } from '../library/library-admin.controller'
import { BackupService } from './backup.service'

const UPLOAD_ID = /^[a-z0-9-]{8,64}$/
const MAX_PARTS = 400

/**
 * The backup goes up in small parts: the host's proxy may limit the size of one request.
 * The last part triggers the restore.
 */
@Controller('api/backup')
@UseGuards(SessionGuard)
export class BackupController {
  constructor(@Inject(BackupService) private readonly backup: BackupService) {}

  @Get()
  async download(@Res() res: Response): Promise<void> {
    const file = await this.backup.create()
    const day = new Date().toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'application/gzip')
    res.setHeader('Content-Disposition', `attachment; filename="letuminh-sao-luu-${day}.gz"`)
    res.setHeader('Cache-Control', 'no-store')
    res.send(file)
  }

  @Post('restore')
  @HttpCode(200)
  async restore(@Query('id') id: unknown, @Query('part') partParam: unknown, @Query('parts') partsParam: unknown, @Req() req: Request) {
    const part = Number(partParam)
    const parts = Number(partsParam)
    if (typeof id !== 'string' || !UPLOAD_ID.test(id) || !Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS || !Number.isInteger(part) || part < 0 || part >= parts) {
      throw new BadRequestException({ message: 'Yêu cầu tải lên không hợp lệ.' })
    }
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new BadRequestException({ message: 'Thiếu dữ liệu tải lên.' })

    const dir = join(tmpdir(), `letuminh-restore-${id}`)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, String(part)), req.body)
    const received = (await readdir(dir)).length
    if (received < parts) return { done: false, received }

    try {
      const chunks = await Promise.all(Array.from({ length: parts }, (_, i) => readFile(join(dir, String(i)))))
      return { done: true, ...(await this.backup.restore(Buffer.concat(chunks))) }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}
