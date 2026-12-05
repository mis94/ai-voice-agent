import { useEffect, useState } from 'react'
import { ApiError, createSession, getDefaults } from '../api'
import { Session } from '../components/Session'
import { loadLastSettings, saveLastSettings, validateName } from '../settings'
import type { Defaults, SessionInfo, Settings } from '../types'

export function ConversationPage() {
  const [defaults, setDefaults] = useState<Defaults | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    getDefaults()
      .then((d) => {
        setDefaults(d)
        const last = loadLastSettings()
        const lastValid = last && last.language in d.languages ? last : null
        setSettings(lastValid ?? d.defaults)
      })
      .catch(() => setError('Could not load settings. Is the API running?'))
  }, [])

  if (!defaults || !settings) return <p>{error ?? 'Loading…'}</p>

  const start = async () => {
    setError(null)
    const problem = validateName(settings.agent_name, defaults.max_agent_name_length)
    setNameError(problem)
    if (problem) return
    setStarting(true)
    try {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((t) => t.stop())
      } catch {
        setError('Microphone access is required to talk to the agent. Allow it and try again.')
        return
      }
      const trimmed = { ...settings, agent_name: settings.agent_name.trim() }
      saveLastSettings(trimmed)
      setSession(await createSession(trimmed))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not start the conversation')
    } finally {
      setStarting(false)
    }
  }

  if (session) {
    return (
      <Session
        info={session}
        onEnded={(err) => {
          setSession(null)
          if (err) setError(err)
        }}
      />
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void start()
      }}
    >
      <h2>New conversation</h2>
      <label>
        Agent name
        <input
          value={settings.agent_name}
          onChange={(e) => setSettings({ ...settings, agent_name: e.target.value })}
          aria-invalid={!!nameError}
        />
      </label>
      {nameError && <p className="error">{nameError}</p>}
      <label>
        Language
        <select
          value={settings.language}
          onChange={(e) => setSettings({ ...settings, language: e.target.value })}
        >
          {Object.entries(defaults.languages).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={starting}>
        {starting ? 'Starting…' : 'Start conversation'}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  )
}
