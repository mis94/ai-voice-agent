export interface Settings {
  agent_name: string
  language: string
}

export interface Defaults {
  defaults: Settings
  languages: Record<string, string>
  max_agent_name_length: number
}

export interface SessionInfo {
  conversation_id: string
  room: string
  token: string
  livekit_url: string
}

export interface Turn {
  seq: number
  role: 'user' | 'agent'
  text: string
  ts: string
  interrupted: boolean
}

export interface Assessment {
  summary: string
  fields: Record<string, string>
  is_partial: boolean
  created_at: string
}

export interface ConversationSummary {
  id: string
  started_at: string
  ended_at: string | null
  status: 'in_progress' | 'complete' | 'partial'
  assessment_status: 'pending' | 'stored' | 'missing'
  preview: string
}

export interface ConversationDetail extends Omit<ConversationSummary, 'preview'> {
  settings: Settings
  turns: Turn[]
  assessment: Assessment | null
}

export interface TranscriptEntry {
  id: string
  role: 'user' | 'agent'
  text: string
}
