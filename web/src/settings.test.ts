import { initialSettings, validateName } from './settings'
import type { Defaults } from './types'

const defaults: Defaults = {
  defaults: { agent_name: 'Mia', language: 'en' },
  languages: { en: 'English', de: 'German' },
  max_agent_name_length: 40,
}

describe('initialSettings', () => {
  test('previous settings win over the UI language', () => {
    const last = { agent_name: 'Tom', language: 'en' }
    expect(initialSettings(defaults, last, 'de')).toEqual(last)
  })
  test('without previous settings the UI language is used when offered', () => {
    expect(initialSettings(defaults, null, 'de')).toEqual({ agent_name: 'Mia', language: 'de' })
  })
  test('an unoffered UI language falls back to the API default', () => {
    expect(initialSettings({ ...defaults, languages: { en: 'English' } }, null, 'de')).toEqual(defaults.defaults)
  })
  test('previous settings in a language no longer offered are ignored', () => {
    const last = { agent_name: 'Tom', language: 'fr' }
    expect(initialSettings(defaults, last, 'de')).toEqual({ agent_name: 'Mia', language: 'de' })
  })
})

describe('validateName', () => {
  test('returns structured problems', () => {
    expect(validateName('  ', 40)).toEqual({ error: 'required' })
    expect(validateName('x'.repeat(41), 40)).toEqual({ error: 'too_long', max: 40 })
    expect(validateName(' Mia ', 40)).toBeNull()
  })
})
