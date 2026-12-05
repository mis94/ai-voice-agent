import { useEffect, useState } from 'react'
import { listConversations } from '../api'
import { ConversationList } from '../components/ConversationList'
import { useI18n } from '../i18n'
import type { ConversationSummary } from '../types'

export function HistoryPage() {
  const { t } = useI18n()
  const [items, setItems] = useState<ConversationSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    listConversations().then(setItems).catch(() => setFailed(true))
  }, [])
  if (failed) return <p className="error">{t('history.loadError')}</p>
  if (!items) return <p>{t('history.loading')}</p>
  return (
    <div>
      <h2>{t('history.title')}</h2>
      <ConversationList items={items} />
    </div>
  )
}
