import type { ConversationDetail } from '../types'
import { statusLabel } from '../status'

const FIELD_LABELS: Record<string, string> = {
  team: 'Team',
  product: 'Product',
  stage_of_development: 'Stage of development',
  traction: 'Traction',
  market_and_competition: 'Market and competition',
  funding_needs: 'Funding needs',
  funding_round: 'Funding round',
}

export function ConversationDetailView({ conversation: c }: { conversation: ConversationDetail }) {
  return (
    <div>
      <h2>Conversation {new Date(c.started_at).toLocaleString()}</h2>
      <p>
        <span className={`badge badge-${c.status}`}>{statusLabel(c)}</span> Agent “
        {c.settings.agent_name}”, language {c.settings.language}
      </p>

      <h3>Assessment</h3>
      {c.assessment ? (
        <div>
          {c.assessment.is_partial && <p className="badge badge-partial">Partial assessment</p>}
          <p>{c.assessment.summary}</p>
          <dl>
            {Object.entries(c.assessment.fields).map(([k, v]) => (
              <div key={k}>
                <dt>{FIELD_LABELS[k] ?? k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="muted">
          {c.assessment_status === 'missing'
            ? 'No assessment is available for this conversation.'
            : 'Assessment not available yet.'}
        </p>
      )}

      <h3>Transcript</h3>
      {c.turns.length === 0 ? (
        <p className="muted">No turns were recorded.</p>
      ) : (
        <ol className="transcript" aria-label="Transcript">
          {c.turns.map((t) => (
            <li key={t.seq} className={`turn turn-detail turn-${t.role}`}>
              <strong className="speaker">{t.role === 'agent' ? `Agent ${c.settings.agent_name}` : 'You'}</strong>
              <time dateTime={t.ts}>{new Date(t.ts).toLocaleTimeString()}</time>
              <span>
                {t.text}
                {t.interrupted && <em> (interrupted)</em>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
