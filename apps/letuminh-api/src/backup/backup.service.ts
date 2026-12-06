import { readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { CMS_STORAGE, type CmsStorageAdapter } from '@mini-cms/core'
import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { siteCache } from '../cache'
import { MEDIA_DIR } from '../env'
import { LibraryService } from '../library/library.service'
import { PrismaService } from '../prisma'
import { DiskStorageAdapter, MEDIA_KEY } from '../storage/disk-storage.adapter'

/**
 * Whole-site backup: every table as JSON plus the images the content uses, one gzip file of JSON lines.
 * Restoring replaces all content; it moves a site between databases (local → Vibe Host) without database tools.
 */
const FORMAT = 'letuminh-backup'
const VERSION = 1

interface Header { format: string; version: number; createdAt: string }
type Line = Header | { table: string; rows: unknown[] } | { media: string; data: string }

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`

const listFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => [])
  return entries.filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
}

@Injectable()
export class BackupService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter,
    @Inject(LibraryService) private readonly library: LibraryService,
  ) {}

  /** Tables of the app in an order where every table comes after the tables it references. */
  private async tables(): Promise<string[]> {
    const names = (
      await this.db.$queryRawUnsafe<{ name: string }[]>(
        `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = current_schema() AND c.relkind = 'r' AND c.relname <> '_prisma_migrations' ORDER BY c.relname`,
      )
    ).map((r) => r.name)
    const refs = await this.db.$queryRawUnsafe<{ child: string; parent: string }[]>(
      `SELECT ch.relname AS child, pa.relname AS parent FROM pg_constraint co
       JOIN pg_class ch ON ch.oid = co.conrelid JOIN pg_class pa ON pa.oid = co.confrelid
       JOIN pg_namespace n ON n.oid = ch.relnamespace
       WHERE co.contype = 'f' AND n.nspname = current_schema()`,
    )
    const ordered: string[] = []
    const visit = (name: string, path: Set<string>) => {
      if (ordered.includes(name) || path.has(name)) return
      path.add(name)
      for (const r of refs) if (r.child === name && r.parent !== name) visit(r.parent, path)
      ordered.push(name)
    }
    for (const name of names) visit(name, new Set())
    return ordered
  }

  async create(): Promise<Buffer> {
    const lines: string[] = [JSON.stringify({ format: FORMAT, version: VERSION, createdAt: new Date().toISOString() } satisfies Header)]
    let text = ''
    for (const table of await this.tables()) {
      const [row] = await this.db.$queryRawUnsafe<{ rows: string }[]>(
        `SELECT coalesce(json_agg(t), '[]'::json)::text AS rows FROM ${quote(table)} t`,
      )
      // json_agg puts line breaks between rows; one table must stay on one line.
      const rows = JSON.stringify(JSON.parse(row?.rows ?? '[]'))
      text += rows
      lines.push(`{"table":${JSON.stringify(table)},"rows":${rows}}`)
    }
    if (this.storage instanceof DiskStorageAdapter) {
      // Only images the content still uses; replaced uploads stay behind on disk.
      for (const key of await listFiles(MEDIA_DIR())) {
        if (!MEDIA_KEY.test(key) || !text.includes(key)) continue
        const object = await this.storage.getObject(key)
        if (object) lines.push(JSON.stringify({ media: key, data: object.body.toString('base64') }))
      }
    }
    return gzipSync(lines.join('\n') + '\n')
  }

  async restore(file: Buffer): Promise<{ tables: number; rows: number; media: number }> {
    let lines: Line[]
    try {
      lines = gunzipSync(file)
        .toString('utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Line)
    } catch {
      throw new BadRequestException({ message: 'File không phải bản sao lưu của website.' })
    }
    const header = lines[0] as Header | undefined
    if (header?.format !== FORMAT) throw new BadRequestException({ message: 'File không phải bản sao lưu của website.' })
    if (header.version !== VERSION) throw new BadRequestException({ message: 'Bản sao lưu thuộc phiên bản website khác.' })

    const data = new Map<string, unknown[]>()
    const media: { key: string; body: Buffer }[] = []
    for (const line of lines.slice(1)) {
      if ('table' in line) data.set(line.table, line.rows)
      else if ('media' in line && MEDIA_KEY.test(line.media)) media.push({ key: line.media, body: Buffer.from(line.data, 'base64') })
    }
    const tables = await this.tables()
    const unknown = [...data.keys()].filter((t) => !tables.includes(t))
    if (unknown.length) throw new BadRequestException({ message: `Bản sao lưu có bảng lạ: ${unknown.join(', ')}.` })
    if (!data.size) throw new BadRequestException({ message: 'Bản sao lưu không có dữ liệu.' })

    for (const { key, body } of media) await this.storage.putObject({ key, body, contentType: '' })

    let rows = 0
    await this.db.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(`TRUNCATE ${tables.map(quote).join(', ')} CASCADE`)
        for (const table of tables) {
          const list = data.get(table)
          if (!list?.length) continue
          rows += await tx.$executeRawUnsafe(
            `INSERT INTO ${quote(table)} SELECT * FROM json_populate_recordset(NULL::${quote(table)}, $1::json)`,
            JSON.stringify(list),
          )
        }
      },
      { timeout: 120_000, maxWait: 10_000 },
    )

    this.library.clearCache()
    siteCache.clear()
    return { tables: data.size, rows, media: media.length }
  }
}
