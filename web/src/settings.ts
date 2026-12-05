import type { Defaults, Settings } from './types'

const KEY = 'voice-agent.settings'

export function loadLastSettings(): Settings | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Settings) : null
  } catch {
    return null
  }
}

export function saveLastSettings(settings: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(settings))
}

/**
 * Settings the start form begins with: the previous conversation's settings if still valid,
 * else the API defaults with the language taken from the UI language when the API offers it.
 */
export function initialSettings(defaults: Defaults, last: Settings | null, uiLang: string): Settings {
  if (last && last.language in defaults.languages) return last
  if (uiLang in defaults.languages) return { ...defaults.defaults, language: uiLang }
  return defaults.defaults
}

export type NameProblem = { error: 'required' } | { error: 'too_long'; max: number }

export function validateName(name: string, max: number): NameProblem | null {
  const trimmed = name.trim()
  if (!trimmed) return { error: 'required' }
  if (trimmed.length > max) return { error: 'too_long', max }
  return null
}
