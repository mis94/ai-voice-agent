import { de } from './de'
import { en, type MessageKey } from './en'

export type Lang = 'en' | 'de'
export const LANGS: readonly Lang[] = ['en', 'de']
export const LANG_STORAGE_KEY = 'voice-agent.ui-language'

const catalogues: Record<Lang, Record<MessageKey, string>> = { en, de }

export type Params = Record<string, string | number>

export function isLang(value: unknown): value is Lang {
  return value === 'en' || value === 'de'
}

/** Saved choice wins; otherwise a German browser gets German; everything else English. */
export function resolveInitialLang(saved: string | null, browserLanguage: string | undefined): Lang {
  if (isLang(saved)) return saved
  return browserLanguage?.toLowerCase().startsWith('de') ? 'de' : 'en'
}

export function loadSavedLang(): string | null {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    /* choice just won't be remembered */
  }
}

export function hasKey(key: string): key is MessageKey {
  return key in en
}

/** Looks up `key` and replaces `{name}` placeholders from `params`. */
export function translate(lang: Lang, key: MessageKey, params?: Params): string {
  const template = catalogues[lang][key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
