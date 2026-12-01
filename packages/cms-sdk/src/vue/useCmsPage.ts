import type { PublicCmsPage } from '@mini-cms/contracts'
import { ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import type { CmsClient } from '../client'

export interface UseCmsPageResult {
  data: Ref<PublicCmsPage | null>
  error: Ref<Error | null>
  loading: Ref<boolean>
  refresh: () => Promise<void>
}

/** Loads the public page (or preview when a token is given); reloads when slug/token change and ignores stale responses. */
export const useCmsPage = (
  client: CmsClient,
  slug: MaybeRefOrGetter<string>,
  options: { previewToken?: MaybeRefOrGetter<string | null | undefined> } = {},
): UseCmsPageResult => {
  const data = ref<PublicCmsPage | null>(null)
  const error = ref<Error | null>(null)
  const loading = ref(false)
  let latest = 0

  const refresh = async () => {
    const current = ++latest
    loading.value = true
    error.value = null
    try {
      const token = toValue(options.previewToken)
      const result = token ? await client.getPreview(toValue(slug), token) : await client.getPage(toValue(slug))
      if (current === latest) data.value = result
    } catch (e) {
      if (current === latest) {
        data.value = null
        error.value = e instanceof Error ? e : new Error(String(e))
      }
    } finally {
      if (current === latest) loading.value = false
    }
  }

  watch(
    () => [toValue(slug), toValue(options.previewToken)],
    () => void refresh(),
    { immediate: true },
  )
  return { data, error, loading, refresh }
}
