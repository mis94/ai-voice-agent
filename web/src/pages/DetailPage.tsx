import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, getConversation } from '../api'
import { ConversationDetailView } from '../components/ConversationDetailView'
import type { ConversationDetail } from '../types'

export function DetailPage() {
  const { id = '' } = useParams()
  const [conv, setConv] = useState<ConversationDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getConversation(id)
      .then(setConv)
      .catch((e) =>
        setError(e instanceof ApiError && e.status === 404 ? 'Conversation not found.' : 'Could not load conversation'),
      )
  }, [id])
  return (
    <div>
      <Link to="/history">← Back to history</Link>
      {error ? <p className="error">{error}</p> : conv ? <ConversationDetailView conversation={conv} /> : <p>Loading…</p>}
    </div>
  )
}
