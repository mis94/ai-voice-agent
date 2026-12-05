import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { I18nContext, type I18n } from './context'
import {
  hasKey,
  loadSavedLang,
  resolveInitialLang,
  saveLang,
  translate,
  type Lang,
} from './lang'

export function I18nProvider({
  children,
  initialLang,
}: {
  children: ReactNode
  /** Overrides detection (used by tests). */
  initialLang?: Lang
}) {
  const [lang, setLangState] = useState<Lang>(
    () => initialLang ?? resolveInitialLang(loadSavedLang(), navigator.language),
  )

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    saveLang(next)
  }, [])

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key, params) => translate(lang, key, params),
      languageName: (code, fallback) => {
        const key = `language.${code}`
        return hasKey(key) ? translate(lang, key) : (fallback ?? code)
      },
      formatDateTime: (iso, style = 'date-time') => {
        const date = new Date(iso)
        return style === 'time' ? date.toLocaleTimeString(lang) : date.toLocaleString(lang)
      },
    }),
    [lang, setLang],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
