import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import type { ControlState, LiveItemKind } from '../liveItem'
import type { TranscriptEntry } from '../types'
import { useStickToBottom } from '../useStickToBottom'
import { SpeakingWave, Transcript, TypingDots } from './Transcript'

export interface SessionViewProps {
  entries: TranscriptEntry[]
  live: LiveItemKind
  controls: ControlState
  conversationId: string
  error: string | null
  onSubmit: () => void
  onStop: () => void
  onEnd: () => void
}

function LiveItemView({
  live,
  conversationId,
  onClose,
  lastIsAgent,
}: {
  live: LiveItemKind
  conversationId: string
  onClose: () => void
  lastIsAgent: boolean
}) {
  const { t } = useI18n()
  switch (live) {
    case 'waiting':
      return <p className="bubble-status" role="status">{t('session.waiting')}</p>
    case 'wrapping':
      return <p className="bubble-status" role="status">{t('session.wrappingUp')}</p>
    case 'prompt':
      return <p className="bubble-prompt" role="status">{t('session.prompt')}</p>
    case 'thinking':
      return (
        <p className="bubble-status" role="status">
          <TypingDots />
          {t('session.thinking')}
        </p>
      )
    case 'speaking':
      // With agent text on screen the indicator sits on that bubble instead.
      return lastIsAgent ? null : (
        <p className="bubble-status" role="status">
          <SpeakingWave />
          {t('session.speaking')}
        </p>
      )
    case 'completed':
    case 'left': {
      const left = live === 'left'
      return (
        <div className={`completion-card${left ? ' is-left' : ''}`} role="status">
          <h3>{t(left ? 'session.left.title' : 'session.completed.title')}</h3>
          <p>{t(left ? 'session.left.body' : 'session.completed.body')}</p>
          <div className="completion-actions">
            <Link to={`/history/${conversationId}`} className="btn btn-primary">
              {t('session.viewAssessment')}
            </Link>
            <button type="button" className="btn" onClick={onClose}>
              {t('session.close')}
            </button>
          </div>
        </div>
      )
    }
    default:
      return null
  }
}

export function SessionView({
  entries,
  live,
  controls,
  conversationId,
  error,
  onSubmit,
  onStop,
  onEnd,
}: SessionViewProps) {
  const { t } = useI18n()
  const last = entries[entries.length - 1]
  const contentKey = `${entries.length}:${last?.text.length ?? 0}:${live}`
  const { ref, onScroll, showJump, jumpToLatest } = useStickToBottom(contentKey)
  const stop = controls.primary === 'stop'

  return (
    <div className="session">
      <div className="session-scroll" ref={ref} onScroll={onScroll}>
        <Transcript entries={entries} speaking={live === 'speaking'}>
          <LiveItemView
            live={live}
            conversationId={conversationId}
            onClose={onEnd}
            lastIsAgent={last?.role === 'agent'}
          />
        </Transcript>
      </div>
      {showJump && (
        <button type="button" className="btn jump-latest" onClick={jumpToLatest}>
          {t('session.jumpLatest')}
        </button>
      )}
      <div className="control-bar" role="group" aria-label={t('session.controls')}>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={stop ? onStop : onSubmit}
          disabled={!controls.primaryEnabled}
        >
          {t(stop ? 'session.stop' : 'session.submit')}
        </button>
        <button type="button" className="btn btn-danger control-end" onClick={onEnd}>
          {t(controls.end === 'close' ? 'session.close' : 'session.end')}
        </button>
        {error && <p className="error control-error">{error}</p>}
      </div>
    </div>
  )
}
