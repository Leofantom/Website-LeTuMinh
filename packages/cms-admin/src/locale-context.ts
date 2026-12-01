import type { InjectionKey, Ref } from 'vue'

/** Shared active locale ref provided by dialog headers so nested localized fields stay in sync. */
export const CMS_ACTIVE_LOCALE_KEY: InjectionKey<Ref<string>> = Symbol('mini-cms-active-locale')
