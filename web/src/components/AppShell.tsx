import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { LANGS, useI18n, type Lang } from '../i18n'

const LANG_NAMES: Record<Lang, string> = { en: 'English', de: 'Deutsch' }

export function LanguageSwitch() {
  const { t, lang, setLang } = useI18n()
  return (
    <div className="lang-switch" role="group" aria-label={t('nav.language')}>
      {LANGS.map((code) => (
        <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
          {LANG_NAMES[code]}
        </button>
      ))}
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <Link to="/" className="brand">
            {t('app.brand')}
          </Link>
          <nav className="nav" aria-label={t('nav.main')}>
            <NavLink to="/start">{t('nav.start')}</NavLink>
            <NavLink to="/history">{t('nav.history')}</NavLink>
          </nav>
          <LanguageSwitch />
        </div>
      </header>
      <main className="app-main">
        <div className="container">{children}</div>
      </main>
    </div>
  )
}
