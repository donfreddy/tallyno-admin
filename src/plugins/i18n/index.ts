import { useStorage } from '@vueuse/core'

export type Language = 'en' | 'fr'

export const SUPPORTED_LOCALES = new Set<Language>([
  'en',
  'fr',
])

export const DEFAULT_LOCALE: Language = 'en'

export const appLocale = useStorage<Language>('app-locale', DEFAULT_LOCALE)

watch(appLocale, (newLocale) => {
  if (!SUPPORTED_LOCALES.has(newLocale)) {
    appLocale.value = DEFAULT_LOCALE
  }
}, { immediate: true })
