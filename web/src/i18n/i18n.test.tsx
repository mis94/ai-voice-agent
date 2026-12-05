import { act, render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { de } from './de'
import { en } from './en'
import { I18nProvider } from './I18nProvider'
import { useI18n } from './context'
import { LANG_STORAGE_KEY, resolveInitialLang, translate } from './lang'

test('both catalogues define the same keys', () => {
  expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort())
})

test('no German value is empty', () => {
  for (const value of Object.values(de)) expect(value.trim()).not.toBe('')
})

test('translate interpolates {param} placeholders', () => {
  expect(translate('en', 'name.tooLong', { max: 40 })).toBe('Agent name must be at most 40 characters')
  expect(translate('de', 'name.tooLong', { max: 40 })).toContain('40')
})

test('translate keeps unknown placeholders visible', () => {
  expect(translate('en', 'name.tooLong', {})).toContain('{max}')
})

describe('initial language', () => {
  test('saved choice wins over the browser', () => {
    expect(resolveInitialLang('en', 'de-DE')).toBe('en')
    expect(resolveInitialLang('de', 'en-US')).toBe('de')
  })
  test('German browser gives German', () => {
    expect(resolveInitialLang(null, 'de-AT')).toBe('de')
  })
  test('unsupported browser language gives English', () => {
    expect(resolveInitialLang(null, 'fr-FR')).toBe('en')
    expect(resolveInitialLang(null, undefined)).toBe('en')
  })
  test('an invalid saved value is ignored', () => {
    expect(resolveInitialLang('xx', 'de')).toBe('de')
  })
})

describe('provider', () => {
  const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>

  test('setLang switches the language, persists it and sets <html lang>', () => {
    const { result } = renderHook(() => useI18n(), { wrapper })
    expect(result.current.lang).toBe('en')
    act(() => result.current.setLang('de'))
    expect(result.current.t('nav.history')).toBe('Verlauf')
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('de')
    expect(document.documentElement.lang).toBe('de')
  })

  test('a saved choice is used on the next load', () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'de')
    const { result } = renderHook(() => useI18n(), { wrapper })
    expect(result.current.lang).toBe('de')
  })

  test('languageName uses the catalogue and falls back to the API name', () => {
    const { result } = renderHook(() => useI18n(), { wrapper })
    expect(result.current.languageName('de', 'German')).toBe('German')
    act(() => result.current.setLang('de'))
    expect(result.current.languageName('en', 'English')).toBe('Englisch')
    expect(result.current.languageName('fr', 'French')).toBe('French')
  })

  test('useI18n outside the provider throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    function Probe() {
      useI18n()
      return null
    }
    expect(() => render(<Probe />)).toThrow()
    spy.mockRestore()
    expect(screen.queryByText('x')).toBeNull()
  })
})
