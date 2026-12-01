import { Body, Delete, Inject, Param, Patch, Post, Put } from '@nestjs/common'
import type { CmsActor } from '../adapters/auth'
import { BlocksService, type CreateBlockBody, type UpdateBlockBody } from '../blocks/blocks.service'
import { ContentsService, type CreateContentBody, type UpdateContentBody } from '../contents/contents.service'
import { CmsController, CmsRequire, CurrentCmsActor } from '../http/cms-require.decorator'
import { parseInput } from '../http/parse-input'
import { CmsRegistryService } from '../registry/registry.service'

@CmsController('admin/cms')
export class AdminBlocksController {
  constructor(
    @Inject(BlocksService) private readonly blocks: BlocksService,
    @Inject(ContentsService) private readonly contents: ContentsService,
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
  ) {}

  // ───── Blocks ─────

  @Post('pages/:pageId/blocks')
  @CmsRequire('manage', { type: 'page', param: 'pageId' })
  createBlock(@Param('pageId') pageId: string, @Body() body: CreateBlockBody, @CurrentCmsActor() actor: CmsActor) {
    return this.blocks.create(pageId, body, actor)
  }

  @Patch('blocks/:id')
  @CmsRequire('manage', { type: 'block', param: 'id' })
  updateBlock(@Param('id') id: string, @Body() body: UpdateBlockBody, @CurrentCmsActor() actor: CmsActor) {
    return this.blocks.update(id, body, actor)
  }

  @Delete('blocks/:id')
  @CmsRequire('manage', { type: 'block', param: 'id' })
  removeBlock(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.blocks.remove(id, actor)
  }

  @Put('pages/:pageId/blocks/reorder')
  @CmsRequire('manage', { type: 'page', param: 'pageId' })
  reorderBlocks(@Param('pageId') pageId: string, @Body() body: unknown, @CurrentCmsActor() actor: CmsActor) {
    return this.blocks.reorder(pageId, parseInput(this.registry.inputs.reorder, body).order, actor)
  }

  // ───── Contents ─────

  @Post('blocks/:blockId/contents')
  @CmsRequire('manage', { type: 'block', param: 'blockId' })
  createContent(@Param('blockId') blockId: string, @Body() body: CreateContentBody, @CurrentCmsActor() actor: CmsActor) {
    return this.contents.create(blockId, body, actor)
  }

  @Patch('contents/:id')
  @CmsRequire('manage', { type: 'content', param: 'id' })
  updateContent(@Param('id') id: string, @Body() body: UpdateContentBody, @CurrentCmsActor() actor: CmsActor) {
    return this.contents.update(id, body, actor)
  }

  @Delete('contents/:id')
  @CmsRequire('manage', { type: 'content', param: 'id' })
  removeContent(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.contents.remove(id, actor)
  }

  @Put('blocks/:blockId/contents/reorder')
  @CmsRequire('manage', { type: 'block', param: 'blockId' })
  reorderContents(@Param('blockId') blockId: string, @Body() body: unknown, @CurrentCmsActor() actor: CmsActor) {
    return this.contents.reorder(blockId, parseInput(this.registry.inputs.reorder, body).order, actor)
  }
}
