export {
  CmsAdminApiError,
  createCmsAdminApi,
  type BlockBody,
  type CmsAdminApi,
  type CmsAdminApiOptions,
  type FetchLike,
  type ListPagesQuery,
  type LocalizedInput,
  type PageBody,
  type PageTransition,
  type Paged,
} from './api/cms-admin-api'
export { moveItem, useReorder } from './composables/useReorder'
export { useSortable } from './composables/useSortable'
export { DEFAULT_MESSAGES, createTranslator, type CmsAdminMessageKey, type CmsAdminMessages } from './i18n'
export { CMS_ADMIN_KEY, createCmsAdmin, useCmsAdmin, type CmsAdminContext, type CmsAdminOptions, type CmsConfirmOptions } from './plugin'
export { plainTextareaAdapter } from './rich-text/plain-textarea-adapter'
export { loadTinymce } from './rich-text/tinymce-loader'
export { tinymceAdapter, type TinymceAdapterOptions } from './rich-text/tinymce-adapter'
export type { RichTextEditorAdapter } from './rich-text/types'
export { defaultFor, kindOf, unwrap, type FieldKind, type JsonSchema, type SchemaFieldContext } from './schema/json-schema'

export { CMS_ACTIVE_LOCALE_KEY } from './locale-context'
export {
  extractPageSeoInput,
  scoreSeo,
  type ExtractPageSeoOptions,
  type SeoCheckItem,
  type SeoGroup,
  type SeoInput,
  type SeoResult,
  type SeoStats,
  type SeoStatus,
} from '@mini-cms/contracts'

export { default as CmsAuditLogPanel } from './components/CmsAuditLogPanel.vue'
export { default as CmsBlockDialog } from './components/CmsBlockDialog.vue'
export { default as CmsContentDialog } from './components/CmsContentDialog.vue'
export { default as CmsContentList } from './components/CmsContentList.vue'
export { default as CmsDialog } from './components/CmsDialog.vue'
export { default as CmsErrorBox } from './components/CmsErrorBox.vue'
export { default as CmsIcon } from './components/CmsIcon.vue'
export { default as CmsIconPicker } from './components/CmsIconPicker.vue'
export { default as CmsImageField } from './components/CmsImageField.vue'
export { default as CmsLocalizedInput } from './components/CmsLocalizedInput.vue'
export { default as CmsOrderBar } from './components/CmsOrderBar.vue'
export { default as CmsLocalizedRichText } from './components/CmsLocalizedRichText.vue'
export { default as CmsPageEditor } from './components/CmsPageEditor.vue'
export { default as CmsPageList } from './components/CmsPageList.vue'
export { default as CmsRichTextEditor } from './components/CmsRichTextEditor.vue'
export { default as CmsSchemaField } from './components/CmsSchemaField.vue'
export { default as CmsSchemaForm } from './components/CmsSchemaForm.vue'
export { default as CmsSeoChecker } from './components/CmsSeoChecker.vue'
export { default as CmsSeoScorePanel } from './components/CmsSeoScorePanel.vue'

import './style.css'
