import { pickText, type PublicCmsBlock } from '@mini-cms/sdk'

/** Helpers for demo block components: select contents by type, read localized text. */
export const useBlock = (props: { block: PublicCmsBlock; locale: string; fallbackLocale?: string }) => {
  const all = (type: string) => props.block.contents.filter((c) => c.contentType === type).map((c) => c.content)
  const first = (type: string) => all(type)[0]
  const text = (value: unknown) => pickText(value as Record<string, string> | undefined, props.locale, props.fallbackLocale)
  return { all, first, text }
}

export const blockProps = {
  block: { type: Object as () => PublicCmsBlock, required: true as const },
  locale: { type: String, required: true as const },
  fallbackLocale: { type: String, default: undefined },
}
