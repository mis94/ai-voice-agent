import type {
  ConversationDetail,
  ConversationSummary,
  Defaults,
  SessionInfo,
  Settings,
} from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    let message = res.statusText
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') message = body.detail
      else if (Array.isArray(body.detail))
        message = body.detail.map((d: { msg: string }) => d.msg.replace(/^Value error, /, '')).join('; ')
    } catch {
      /* keep status text */
    }
    throw new ApiError(res.status, message)
  }
  return res.json() as Promise<T>
}

export const getDefaults = () => request<Defaults>('/api/settings/defaults')

export const createSession = (settings: Settings) =>
  request<SessionInfo>('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })

export const listConversations = () => request<ConversationSummary[]>('/api/conversations')

export const getConversation = (id: string) =>
  request<ConversationDetail>(`/api/conversations/${encodeURIComponent(id)}`)
