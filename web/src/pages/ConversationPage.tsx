import { useEffect, useState } from 'react'
import { ApiError, createSession, getDefaults } from '../api'
import { Session } from '../components/Session'
import { useI18n } from '../i18n'
import { initialSettings, loadLastSettings, saveLastSettings, validateName, type NameProblem } from '../settings'
import type { Defaults, SessionInfo, Settings } from '../types'

export function ConversationPage() {
  const { t, lang, languageName } = useI18n()
  const [defaults, setDefaults] = useState<Defaults | null>(null)
  const [last] = useState(loadLastSettings)
  const [edited, setEdited] = useState<Settings | null>(null)
  const [session, setSession] = useState<SessionInfo | null>(null)
  // Errors are kept as keys/results so they re-translate when the UI language changes.
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState<{ kind: 'mic' | 'start' | 'connection' | 'api'; text?: string } | null>(null)
  const [nameProblem, setNameProblem] = useState<NameProblem | null>(null)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    getDefaults().then(setDefaults).catch(() => setLoadFailed(true))
  }, [])

  if (!defaults) return <p>{loadFailed ? t('start.loadError') : t('start.loading')}</p>

  // Until the user edits the form, the language follows the UI language (when the API offers it).
  const settings = edited ?? initialSettings(defaults, last, lang)

  const errorText = error
    ? error.kind === 'mic'
      ? t('start.micError')
      : error.kind === 'start'
        ? t('start.startError')
        : error.kind === 'connection'
          ? t('start.connectionError', { message: error.text ?? '' })
          : (error.text ?? '')
    : null
  const nameText = nameProblem
    ? nameProblem.error === 'required'
      ? t('name.required')
      : t('name.tooLong', { max: nameProblem.max })
    : null

  const start = async () => {
    setError(null)
    const problem = validateName(settings.agent_name, defaults.max_agent_name_length)
    setNameProblem(problem)
    if (problem) return
    setStarting(true)
    try {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
      } catch {
        setError({ kind: 'mic' })
        return
      }
      const trimmed = { ...settings, agent_name: settings.agent_name.trim() }
      saveLastSettings(trimmed)
      setSession(await createSession(trimmed))
    } catch (e) {
      setError(e instanceof ApiError ? { kind: 'api', text: e.message } : { kind: 'start' })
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
          if (err) setError({ kind: 'connection', text: err })
        }}
      />
    )
  }

  return (
    <form
      className="card card-narrow"
      onSubmit={(e) => {
        e.preventDefault()
        void start()
      }}
    >
      <h2>{t('start.title')}</h2>
      <p className="muted">{t('start.intro')}</p>
      <label className="field">
        {t('start.agentName')}
        <input
          value={settings.agent_name}
          onChange={(e) => setEdited({ ...settings, agent_name: e.target.value })}
          aria-invalid={!!nameProblem}
        />
      </label>
      {nameText && <p className="error">{nameText}</p>}
      <label className="field">
        {t('start.language')}
        <select
          value={settings.language}
          onChange={(e) => setEdited({ ...settings, language: e.target.value })}
        >
          {Object.entries(defaults.languages).map(([code, name]) => (
            <option key={code} value={code}>
              {languageName(code, name)}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn btn-primary" disabled={starting}>
        {starting ? t('start.starting') : t('start.submit')}
      </button>
      {errorText && <p className="error">{errorText}</p>}
    </form>
  )
}
