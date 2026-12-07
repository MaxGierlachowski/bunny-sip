import { getLocales } from 'expo-localization'
import type { Lang } from '@shared/index.ts'

/** German when the phone is set to German, English otherwise. */
export const lang: Lang = getLocales()[0]?.languageCode === 'de' ? 'de' : 'en'

/** Picks the text for the current language: t('Hallo', 'Hello'). */
export const t = (de: string, en: string) => (lang === 'de' ? de : en)
