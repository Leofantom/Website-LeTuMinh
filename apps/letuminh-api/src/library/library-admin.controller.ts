import {
  BadRequestException,
  Body,
  type CanActivate,
  Controller,
  Delete,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import type { Response } from 'express'
import { ADMIN_ACTOR, hasSession } from '../auth/session'
import { isKind, type Kind } from './library.types'
import { LibraryService } from './library.service'

@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!hasSession(context.switchToHttp().getRequest())) throw new UnauthorizedException({ message: 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại.' })
    return true
  }
}

const kindOf = (v: string): Kind => {
  if (!isKind(v)) throw new BadRequestException({ message: 'Loại nội dung không hợp lệ.' })
  return v
}
const uuid = new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException({ message: 'Mã không hợp lệ.' }) })

/** Admin API of the Thơ / Bài viết / Nhạc library. */
@Controller('api/library')
@UseGuards(SessionGuard)
export class LibraryAdminController {
  constructor(@Inject(LibraryService) private readonly library: LibraryService) {}

  @Get('overview')
  overview() {
    return this.library.overview()
  }

  @Get(':kind/section')
  section(@Param('kind') kind: string) {
    return this.library.section(kindOf(kind))
  }

  @Put(':kind/section')
  saveSection(@Param('kind') kind: string, @Body() body: unknown) {
    return this.library.saveSection(kindOf(kind), body)
  }

  @Get(':kind/categories')
  categories(@Param('kind') kind: string) {
    return this.library.categories(kindOf(kind))
  }

  @Post(':kind/categories')
  createCategory(@Param('kind') kind: string, @Body() body: unknown) {
    return this.library.createCategory(kindOf(kind), body)
  }

  @Put(':kind/categories/order')
  reorderCategories(@Param('kind') kind: string, @Body() body: unknown) {
    return this.library.reorderCategories(kindOf(kind), body)
  }

  @Patch('categories/:id')
  updateCategory(@Param('id', uuid) id: string, @Body() body: unknown) {
    return this.library.updateCategory(id, body)
  }

  @Delete('categories/:id')
  deleteCategory(@Param('id', uuid) id: string, @Query('moveTo') moveTo?: string) {
    return this.library.deleteCategory(id, moveTo || undefined)
  }

  @Get(':kind/entries')
  list(@Param('kind') kind: string, @Query() query: unknown) {
    return this.library.list(kindOf(kind), query)
  }

  @Post(':kind/entries')
  create(@Param('kind') kind: string, @Body() body: unknown, @Query('publish') publish?: string) {
    return this.library.create(kindOf(kind), body, ADMIN_ACTOR.id, publish === '1')
  }

  @Put(':kind/entries/order')
  reorder(@Param('kind') kind: string, @Body() body: unknown) {
    return this.library.reorder(kindOf(kind), body)
  }

  @Get('entries/:id')
  get(@Param('id', uuid) id: string) {
    return this.library.get(id)
  }

  @Get('entries/:id/score-base')
  async scoreBase(@Param('id', uuid) id: string, @Res() res: Response) {
    const xml = await this.library.scoreBase(id)
    res.setHeader('Cache-Control', 'no-store')
    if (xml === null) return res.status(204).end()
    res.type('application/xml').send(xml)
  }

  @Put('entries/:id')
  update(@Param('id', uuid) id: string, @Body() body: unknown) {
    return this.library.update(id, body, ADMIN_ACTOR.id)
  }

  @Post('entries/:id/publish')
  @HttpCode(200)
  publish(@Param('id', uuid) id: string) {
    return this.library.setStatus(id, 'published', ADMIN_ACTOR.id)
  }

  @Post('entries/:id/unpublish')
  @HttpCode(200)
  unpublish(@Param('id', uuid) id: string) {
    return this.library.setStatus(id, 'draft', ADMIN_ACTOR.id)
  }

  @Delete('entries/:id')
  remove(@Param('id', uuid) id: string) {
    return this.library.remove(id)
  }

  @Get('entries/:id/revisions')
  revisions(@Param('id', uuid) id: string) {
    return this.library.revisions(id)
  }

  @Post('entries/:id/revisions/:rev/restore')
  @HttpCode(200)
  restore(@Param('id', uuid) id: string, @Param('rev', uuid) rev: string) {
    return this.library.restore(id, rev, ADMIN_ACTOR.id)
  }
}
