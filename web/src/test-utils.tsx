import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider, type Lang } from './i18n'

/** Renders inside the router and i18n provider; English unless told otherwise. */
export function renderApp(ui: ReactElement, { route = '/', lang = 'en' }: { route?: string; lang?: Lang } = {}) {
  return render(
    <I18nProvider initialLang={lang}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </I18nProvider>,
  )
}
