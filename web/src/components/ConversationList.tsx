import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { statusKey } from '../status'
import type { ConversationSummary } from '../types'

export function ConversationList({ items }: { items: ConversationSummary[] }) {
  const { t, formatDateTime } = useI18n()
  if (items.length === 0) return <p className="muted">{t('history.empty')}</p>
  return (
    <ul className="history">
      {items.map((c) => (
        <li key={c.id} className="card">
          <div className="history-head">
            <Link to={`/history/${c.id}`}>{formatDateTime(c.started_at)}</Link>
            <span className={`badge badge-${c.status}`}>{t(statusKey(c))}</span>
            {c.assessment_status === 'missing' && (
              <span className="badge">{t('history.noAssessmentBadge')}</span>
            )}
          </div>
          <div className="muted">{c.preview || t('history.noSpeech')}</div>
        </li>
      ))}
    </ul>
  )
}
