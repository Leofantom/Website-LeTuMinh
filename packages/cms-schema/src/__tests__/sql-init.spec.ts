import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const sql = readFileSync(fileURLToPath(new URL('../../sql/0001_cms_init.sql', import.meta.url)), 'utf8')

describe('sql/0001_cms_init.sql', () => {
  it.each(['cms_pages', 'cms_blocks', 'cms_contents', 'cms_audit_logs'])('tạo bảng %s', (table) => {
    expect(sql).toContain(`CREATE TABLE "${table}"`)
  })

  it('có 2 khoá ngoại ON DELETE CASCADE và không có FK tới users', () => {
    expect(sql.match(/ON DELETE CASCADE/g)).toHaveLength(2)
    expect(sql).not.toMatch(/REFERENCES "users"/)
  })

  it.each([
    'cms_pages_slug_key',
    'cms_pages_status_idx',
    'cms_pages_owner_type_owner_id_idx',
    'cms_blocks_page_id_block_key_key',
    'cms_blocks_page_id_display_order_idx',
    'cms_blocks_page_id_is_visible_idx',
    'cms_contents_block_id_display_order_idx',
    'cms_contents_content_type_idx',
    'cms_audit_logs_entity_type_entity_id_created_at_idx',
    'cms_audit_logs_actor_id_created_at_idx',
  ])('có index %s', (name) => {
    expect(sql).toContain(`"${name}"`)
  })
})
