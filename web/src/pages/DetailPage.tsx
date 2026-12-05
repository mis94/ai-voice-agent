import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, getConversation } from '../api'
import { ConversationDetailView } from '../components/ConversationDetailView'
import { useI18n } from '../i18n'
import type { ConversationDetail } from '../types'

export function DetailPage() {
  const { t } = useI18n()
  const { id = '' } = useParams()
  const [conv, setConv] = useState<ConversationDetail | null>(null)
  const [error, setError] = useState<'not_found' | 'failed' | null>(null)
  useEffect(() => {
    getConversation(id)
      .then(setConv)
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? 'not_found' : 'failed'))
  }, [id])
  return (
    <div>
      <Link to="/history">{t('history.back')}</Link>
      {error ? (
        <p className="error">{t(error === 'not_found' ? 'history.notFound' : 'history.loadOneError')}</p>
      ) : conv ? (
        <ConversationDetailView conversation={conv} />
      ) : (
        <p>{t('history.loading')}</p>
      )}
    </div>
  )
}
