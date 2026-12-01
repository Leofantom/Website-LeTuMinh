import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { compareCmsSchemas, parsePrismaModels } from '../check-compat'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const cms = read('../../prisma/cms.prisma')
const musica = read('../../fixtures/musica-cms-models.prisma')

describe('parsePrismaModels', () => {
  it('đọc đủ 4 model, field và block attribute', () => {
    const models = parsePrismaModels(cms)
    expect(Object.keys(models).sort()).toEqual(['CmsAuditLog', 'CmsBlock', 'CmsContent', 'CmsPage'])
    expect(models.CmsPage?.fields.slug).toBe('String @unique @db.Text')
    expect(models.CmsBlock?.blockAttributes).toContain('@@unique([pageId, blockKey])')
  })

  it('bỏ comment và khoảng trắng căn lề', () => {
    const models = parsePrismaModels('model A {\n  id    String   @id // ghi chú\n  @@map("a")\n}')
    expect(models.A?.fields.id).toBe('String @id')
  })
})

describe('compareCmsSchemas', () => {
  it('cms.prisma tương thích 100% với fixture Musica (bỏ qua relation User)', () => {
    expect(compareCmsSchemas(cms, musica)).toEqual([])
  })

  it('phát hiện cột đổi kiểu', () => {
    const changed = musica.replace(
      'blockKey     String   @map("block_key") @db.Text',
      'blockKey     String   @map("block_key") @db.VarChar(64)',
    )
    const diffs = compareCmsSchemas(cms, changed)
    expect(diffs).toHaveLength(1)
    expect(diffs[0]).toMatch(/CmsBlock\.blockKey/)
  })

  it('phát hiện thiếu model', () => {
    const withoutAudit = musica.replace(/model CmsAuditLog \{[\s\S]*?\n\}/, '')
    expect(compareCmsSchemas(cms, withoutAudit)).toContainEqual(expect.stringMatching(/CmsAuditLog/))
  })

  it('phát hiện khác biệt index', () => {
    const extra = musica.replace('@@index([contentType])', '@@index([contentType])\n  @@index([createdAt])')
    expect(compareCmsSchemas(cms, extra)).toContainEqual(
      expect.stringMatching(/CmsContent.*@@index\(\[createdAt\]\)/),
    )
  })

  it('phát hiện cột thừa ở schema đích', () => {
    const extraCol = musica.replace('  diff       Json?', '  diff       Json?\n  ip         String?  @db.Text')
    expect(compareCmsSchemas(cms, extraCol)).toContainEqual(expect.stringMatching(/CmsAuditLog\.ip/))
  })
})
