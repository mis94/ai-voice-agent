import { createContext, useContext } from 'react'
import type { MessageKey } from './en'
import type { Lang, Params } from './lang'

export interface I18n {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: MessageKey, params?: Params) => string
  /** Name of a language offered by the API: our translation if we have one, else the API's name. */
  languageName: (code: string, fallback?: string) => string
  formatDateTime: (iso: string, style?: 'date-time' | 'time') => string
}

export const I18nContext = createContext<I18n | null>(null)

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>')
  return value
}
