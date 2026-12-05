import type { Settings } from './types'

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

export function validateName(name: string, max: number): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Agent name is required'
  if (trimmed.length > max) return `Agent name must be at most ${max} characters`
  return null
}
