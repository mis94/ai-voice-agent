export type Phase = 'waiting' | 'active' | 'checking' | 'completed' | 'left'

/**
 * Where the conversation stands, from the browser's point of view.
 * - waiting: the agent has not joined yet
 * - active: the agent is in the room
 * - checking: the agent left; the stored status is being fetched
 * - completed: the agent left after a normal finish (stored status `complete`)
 * - left: the agent left without finishing (crash, worker stopped)
 */
export function conversationPhase(
  agentPresent: boolean,
  agentSeen: boolean,
  storedStatus: string | null,
): Phase {
  if (agentPresent) return 'active'
  if (!agentSeen) return 'waiting'
  if (storedStatus === null) return 'checking'
  return storedStatus === 'complete' ? 'completed' : 'left'
}
