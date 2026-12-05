import { useEffect, useState } from 'react'
import { listConversations } from '../api'
import { ConversationList } from '../components/ConversationList'
import type { ConversationSummary } from '../types'

export function HistoryPage() {
  const [items, setItems] = useState<ConversationSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    listConversations().then(setItems).catch(() => setError('Could not load history'))
  }, [])
  if (error) return <p className="error">{error}</p>
  if (!items) return <p>Loading…</p>
  return (
    <div>
      <h2>History</h2>
      <ConversationList items={items} />
    </div>
  )
}
