import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import type { TranscriptEntry } from '../types'

export function SpeakingWave() {
  return (
    <span className="wave" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

export function TypingDots() {
  return (
    <span className="dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

/** Chat bubbles for the live session; `children` is the trailing live item. */
export function Transcript({
  entries,
  speaking = false,
  children,
}: {
  entries: TranscriptEntry[]
  /** Marks the last agent bubble as being spoken right now. */
  speaking?: boolean
  children?: ReactNode
}) {
  const { t } = useI18n()
  const last = entries.length - 1
  return (
    <div className="transcript" role="log" aria-label={t('session.transcript')}>
      {entries.map((e, i) => (
        <div key={e.id} className={`bubble-row bubble-row-${e.role}`}>
          <div className="bubble-meta">
            <strong className="speaker">{e.role === 'agent' ? t('session.agent') : t('session.you')}</strong>
            {speaking && i === last && e.role === 'agent' && <SpeakingWave />}
          </div>
          <div className="bubble">{e.text}</div>
        </div>
      ))}
      {children}
    </div>
  )
}
