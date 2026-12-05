import { useI18n, type MessageKey } from '../i18n'
import { statusKey } from '../status'
import type { ConversationDetail } from '../types'

const FIELD_KEYS: Record<string, MessageKey> = {
  team: 'field.team',
  product: 'field.product',
  stage_of_development: 'field.stage_of_development',
  traction: 'field.traction',
  market_and_competition: 'field.market_and_competition',
  funding_needs: 'field.funding_needs',
  funding_round: 'field.funding_round',
}

export function ConversationDetailView({ conversation: c }: { conversation: ConversationDetail }) {
  const { t, formatDateTime, languageName } = useI18n()
  return (
    <div>
      <h2>{t('history.conversation', { date: formatDateTime(c.started_at) })}</h2>
      <p>
        <span className={`badge badge-${c.status}`}>{t(statusKey(c))}</span>{' '}
        {t('history.agentLine', {
          name: c.settings.agent_name,
          language: languageName(c.settings.language),
        })}
      </p>

      <h3>{t('history.assessment')}</h3>
      {c.assessment ? (
        <div className="card">
          {c.assessment.is_partial && (
            <p>
              <span className="badge badge-partial">{t('history.partialAssessment')}</span>
            </p>
          )}
          <p>{c.assessment.summary}</p>
          <dl className="assessment-fields">
            {Object.entries(c.assessment.fields).map(([k, v]) => (
              <div key={k}>
                <dt>{FIELD_KEYS[k] ? t(FIELD_KEYS[k]) : k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="muted">
          {c.assessment_status === 'missing'
            ? t('history.assessmentMissing')
            : t('history.assessmentPending')}
        </p>
      )}

      <h3>{t('history.transcript')}</h3>
      {c.turns.length === 0 ? (
        <p className="muted">{t('history.noTurns')}</p>
      ) : (
        <div className="card detail-transcript">
          <ol className="transcript" aria-label={t('history.transcript')}>
            {c.turns.map((turn) => (
              <li key={turn.seq} className={`bubble-row bubble-row-${turn.role}`}>
                <div className="bubble-meta">
                  <strong className="speaker">
                    {turn.role === 'agent'
                      ? t('history.agentSpeaker', { name: c.settings.agent_name })
                      : t('session.you')}
                  </strong>
                  <time dateTime={turn.ts}>{formatDateTime(turn.ts, 'time')}</time>
                </div>
                <div className="bubble">
                  {turn.text}
                  {turn.interrupted && <em> {t('history.interrupted')}</em>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
