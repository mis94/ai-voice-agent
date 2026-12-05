import { Link } from 'react-router-dom'
import { statusLabel } from '../status'
import type { ConversationSummary } from '../types'

export function ConversationList({ items }: { items: ConversationSummary[] }) {
  if (items.length === 0) return <p>No conversations yet.</p>
  return (
    <ul className="history">
      {items.map((c) => (
        <li key={c.id}>
          <Link to={`/history/${c.id}`}>{new Date(c.started_at).toLocaleString()}</Link>{' '}
          <span className={`badge badge-${c.status}`}>{statusLabel(c)}</span>
          {c.assessment_status === 'missing' && <span className="badge">No assessment</span>}
          <div className="muted">{c.preview || '(no speech recorded)'}</div>
        </li>
      ))}
    </ul>
  )
}
