import type { CmsRegistryDto } from '@mini-cms/contracts'
import { inject, type App, type Component, type InjectionKey } from 'vue'
import { createCmsAdminApi, type CmsAdminApi, type FetchLike } from './api/cms-admin-api'
import { createTranslator, type CmsAdminMessages } from './i18n'
import { plainTextareaAdapter } from './rich-text/plain-textarea-adapter'
import type { RichTextEditorAdapter } from './rich-text/types'

export interface CmsAdminOptions {
  /** Base URL API backend, VD `/api/v1`. */
  apiBaseUrl: string
  /** Fetch used for CMS API calls — attach the host cookie/Bearer here. */
  fetcher?: FetchLike
  /** Fetch used to PUT files to presigned URLs (no auth). */
  uploadFetcher?: FetchLike
  /** Provide a ready-made API client (tests or a custom transport). */
  api?: CmsAdminApi
  /** Rich text editor. Default: HTML textarea. Use `tinymceAdapter()` for TinyMCE. */
  richText?: RichTextEditorAdapter
  /** Custom editors per contentType: `{ testimonial: TestimonialEditor }`. Otherwise a form is generated from the JSON Schema. */
  editors?: Record<string, Component>
  /** Admin UI language (button labels, messages). Default 'vi'. */
  uiLocale?: string
  messages?: CmsAdminMessages
  /** Confirmation for deletes and other actions that change the live site. Default window.confirm. */
  confirm?: (message: string, options?: CmsConfirmOptions) => boolean | Promise<boolean>
  /** Show the SEO check tab in the page editor. Default true. */
  seo?: boolean
}

export interface CmsConfirmOptions {
  title?: string
  /** Label of the confirming button. */
  confirmLabel?: string
  /** Style the confirming button as destructive. */
  danger?: boolean
}

export interface CmsAdminContext {
  api: CmsAdminApi
  richText: RichTextEditorAdapter
  editors: Record<string, Component>
  uiLocale: string
  t: (key: string) => string
  confirm: (message: string, options?: CmsConfirmOptions) => Promise<boolean>
  seo: boolean
  /** Registry loaded once and shared. */
  loadRegistry: () => Promise<CmsRegistryDto>
}

export const CMS_ADMIN_KEY: InjectionKey<CmsAdminContext> = Symbol('mini-cms-admin')

export const createCmsAdmin = (options: CmsAdminOptions) => {
  const api =
    options.api ??
    createCmsAdminApi({
      apiBaseUrl: options.apiBaseUrl,
      ...(options.fetcher ? { fetcher: options.fetcher } : {}),
      ...(options.uploadFetcher ? { uploadFetcher: options.uploadFetcher } : {}),
    })
  let registry: Promise<CmsRegistryDto> | null = null
  const context: CmsAdminContext = {
    api,
    richText: options.richText ?? plainTextareaAdapter(),
    editors: options.editors ?? {},
    uiLocale: options.uiLocale ?? 'vi',
    t: createTranslator(options.uiLocale ?? 'vi', options.messages),
    confirm: async (message, confirmOptions) => (options.confirm ? options.confirm(message, confirmOptions) : window.confirm(message)),
    seo: options.seo ?? true,
    loadRegistry: () => {
      registry ??= api.registry().catch((error: unknown) => {
        registry = null
        throw error
      })
      return registry
    },
  }
  return {
    context,
    install(app: App) {
      app.provide(CMS_ADMIN_KEY, context)
    },
  }
}

export const useCmsAdmin = (): CmsAdminContext => {
  const context = inject(CMS_ADMIN_KEY, null)
  if (!context) throw new Error('[mini-cms] Chưa cài plugin: app.use(createCmsAdmin({ apiBaseUrl }))')
  return context
}
