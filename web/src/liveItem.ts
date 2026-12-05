import type { Phase } from './phase'

/** The trailing item of the conversation flow, derived from existing session state. */
export type LiveItemKind =
  | 'waiting' // agent not joined yet, or still connecting
  | 'prompt' // user's turn is open and nothing has been recognized yet
  | 'user-text' // user's speech is shown as their bubble; nothing extra to render
  | 'thinking'
  | 'speaking'
  | 'wrapping' // agent left; the stored status is being fetched
  | 'completed'
  | 'left'
  | 'none'

export type AgentState = string | undefined

export function liveItem(phase: Phase, state: AgentState, lastRole: 'user' | 'agent' | null): LiveItemKind {
  switch (phase) {
    case 'waiting':
      return 'waiting'
    case 'checking':
      return 'wrapping'
    case 'completed':
      return 'completed'
    case 'left':
      return 'left'
    case 'active':
      switch (state) {
        case 'connecting':
        case 'initializing':
          return 'waiting'
        case 'listening':
          return lastRole === 'user' ? 'user-text' : 'prompt'
        case 'thinking':
          return 'thinking'
        case 'speaking':
          return 'speaking'
        default:
          return 'none'
      }
  }
}

export interface ControlState {
  /** The single large slot: Submit while the user's turn is open, Stop while the agent speaks. */
  primary: 'submit' | 'stop'
  primaryEnabled: boolean
  /** End while the conversation runs, Close once it is over. */
  end: 'end' | 'close'
}

export function controlState(phase: Phase, state: AgentState): ControlState {
  const speaking = phase === 'active' && state === 'speaking'
  const listening = phase === 'active' && state === 'listening'
  return {
    primary: speaking ? 'stop' : 'submit',
    primaryEnabled: speaking || listening,
    end: phase === 'completed' || phase === 'left' ? 'close' : 'end',
  }
}
