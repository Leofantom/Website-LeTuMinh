import { describe, expect, it } from 'vitest'
import { createFakeCmsPrisma } from '../fake-prisma'

const pageData = (slug: string) => ({ slug, title: slug, createdBy: 'u', updatedBy: 'u' })

describe('createFakeCmsPrisma', () => {
  it('create sinh id/timestamp và default; unique slug → P2002', async () => {
    const db = createFakeCmsPrisma()
    const p = await db.cmsPage.create({ data: pageData('a') })
    expect(p).toMatchObject({ slug: 'a', status: 'draft', metaDescription: null })
    expect(p.id).toMatch(/^[0-9a-f-]{36}$/)
    await expect(db.cmsPage.create({ data: pageData('a') })).rejects.toMatchObject({ code: 'P2002' })
  })

  it('FK cha không tồn tại → P2003; update/delete không thấy → P2025', async () => {
    const db = createFakeCmsPrisma()
    await expect(
      db.cmsBlock.create({ data: { pageId: 'x', blockKey: 'k', blockType: 't', label: 'l' } }),
    ).rejects.toMatchObject({ code: 'P2003' })
    await expect(db.cmsPage.update({ where: { id: 'x' }, data: {} })).rejects.toMatchObject({ code: 'P2025' })
    await expect(db.cmsPage.delete({ where: { id: 'x' } })).rejects.toMatchObject({ code: 'P2025' })
  })

  it('where: OR + contains insensitive + in; orderBy; skip/take; count', async () => {
    const db = createFakeCmsPrisma()
    for (const s of ['alpha', 'beta', 'gamma']) await db.cmsPage.create({ data: pageData(s) })
    const found = await db.cmsPage.findMany({
      where: { OR: [{ slug: { contains: 'AL', mode: 'insensitive' } }, { slug: { in: ['gamma'] } }] },
      orderBy: { slug: 'desc' },
    })
    expect(found.map((p) => p.slug)).toEqual(['gamma', 'alpha'])
    expect((await db.cmsPage.findMany({ orderBy: { slug: 'asc' }, skip: 1, take: 1 })).map((p) => p.slug)).toEqual(['beta'])
    expect(await db.cmsPage.count({ where: { slug: { not: 'beta' } } })).toBe(2)
  })

  it('include lồng nhau có where/orderBy và _count', async () => {
    const db = createFakeCmsPrisma()
    const p = await db.cmsPage.create({ data: pageData('a') })
    const b1 = await db.cmsBlock.create({ data: { pageId: p.id, blockKey: 'b1', blockType: 't', label: 'l', displayOrder: 2 } })
    await db.cmsBlock.create({ data: { pageId: p.id, blockKey: 'b2', blockType: 't', label: 'l', displayOrder: 1, isVisible: false } })
    await db.cmsContent.create({ data: { blockId: b1.id, contentType: 'heading', content: { a: 1 } } })
    const tree = await db.cmsPage.findUnique<{ blocks: { blockKey: string; contents: unknown[] }[]; _count: { blocks: number } }>({
      where: { slug: 'a' },
      include: {
        blocks: { where: { isVisible: true }, orderBy: { displayOrder: 'asc' }, include: { contents: { orderBy: { displayOrder: 'asc' } } } },
        _count: { select: { blocks: true } },
      },
    })
    expect(tree?.blocks.map((b) => b.blockKey)).toEqual(['b1'])
    expect(tree?.blocks[0]?.contents).toHaveLength(1)
    expect(tree?._count.blocks).toBe(2)
  })

  it('$transaction rollback khi lỗi; delete cascade', async () => {
    const db = createFakeCmsPrisma()
    const p = await db.cmsPage.create({ data: pageData('a') })
    await expect(
      db.$transaction(async (tx) => {
        await tx.cmsPage.create({ data: pageData('b') })
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect(db.__tables.cmsPage).toHaveLength(1)
    const b = await db.cmsBlock.create({ data: { pageId: p.id, blockKey: 'k', blockType: 't', label: 'l' } })
    await db.cmsContent.create({ data: { blockId: b.id, contentType: 'x' } })
    await db.cmsPage.delete({ where: { id: p.id } })
    expect(db.__tables.cmsBlock).toHaveLength(0)
    expect(db.__tables.cmsContent).toHaveLength(0)
  })
})
