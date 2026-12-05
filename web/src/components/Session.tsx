import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from '@livekit/components-react'
import { useEffect, useMemo, useState } from 'react'
import { getConversation } from '../api'
import { conversationPhase } from '../phase'
import type { SessionInfo, TranscriptEntry } from '../types'
import { Transcript } from './Transcript'

const RPC_SUBMIT = 'submit_turn'
const RPC_STOP = 'stop_speaking'

function Controls({ conversationId }: { conversationId: string }) {
  const room = useRoomContext()
  const { state, agent } = useVoiceAssistant()
  const { localParticipant } = useLocalParticipant()
  const streams = useTranscriptions()
  const [error, setError] = useState<string | null>(null)
  const [agentSeen, setAgentSeen] = useState(false)
  const [storedStatus, setStoredStatus] = useState<string | null>(null)

  if (agent && !agentSeen) setAgentSeen(true)

  // When the agent leaves, the stored status tells a normal finish from an unexpected exit.
  useEffect(() => {
    if (agent || !agentSeen) return
    let cancelled = false
    const check = async (attempt: number) => {
      try {
        const conv = await getConversation(conversationId)
        if (cancelled) return
        if (conv.status === 'in_progress' && attempt < 5) {
          setTimeout(() => void check(attempt + 1), 1000)
        } else {
          setStoredStatus(conv.status)
        }
      } catch {
        if (!cancelled) setStoredStatus('unknown')
      }
    }
    void check(0)
    return () => {
      cancelled = true
    }
  }, [agent, agentSeen, conversationId])

  const phase = conversationPhase(!!agent, agentSeen, storedStatus)
  const finished = phase === 'completed' || phase === 'left' || phase === 'checking'

  // One entry per transcription segment; later updates of a segment replace earlier text.
  const entries = useMemo<TranscriptEntry[]>(() => {
    const bySegment = new Map<string, TranscriptEntry>()
    for (const s of streams) {
      const segment = s.streamInfo.attributes?.['lk.segment_id'] ?? s.streamInfo.id
      bySegment.set(segment, {
        id: segment,
        role: s.participantInfo.identity === localParticipant.identity ? 'user' : 'agent',
        text: s.text,
      })
    }
    return [...bySegment.values()].filter((e) => e.text.trim())
  }, [streams, localParticipant.identity])

  const call = async (method: string) => {
    if (!agent) return
    setError(null)
    try {
      await localParticipant.performRpc({ destinationIdentity: agent.identity, method, payload: '' })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the agent')
    }
  }

  const speaking = !finished && state === 'speaking'
  const userTurnOpen = !finished && state === 'listening'
  const statusText: Record<string, string> = {
    waiting: 'Waiting for the agent to join…',
    checking: 'Wrapping up…',
    completed: 'Conversation is completed',
    left: 'The agent left the conversation unexpectedly',
  }
  const status = speaking ? 'Agent is speaking' : userTurnOpen ? 'Listening…' : state

  return (
    <div>
      <p role="status" className="agent-state">
        {phase === 'active' ? status : statusText[phase]}
      </p>
      {userTurnOpen && (
        <p className="hint">Your turn is open. Click “Submit” when you have finished speaking.</p>
      )}
      <div className="row">
        <button onClick={() => call(RPC_SUBMIT)} disabled={!userTurnOpen}>
          Submit turn
        </button>
        <button onClick={() => call(RPC_STOP)} disabled={!speaking}>
          Stop agent
        </button>
        <button className="danger" onClick={() => room.disconnect()}>
          {phase === 'completed' || phase === 'left' ? 'Close conversation' : 'End conversation'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <Transcript entries={entries} />
    </div>
  )
}

export function Session({
  info,
  onEnded,
}: {
  info: SessionInfo
  onEnded: (error?: string) => void
}) {
  return (
    <LiveKitRoom
      token={info.token}
      serverUrl={info.livekit_url}
      connect
      audio
      video={false}
      onDisconnected={() => onEnded()}
      onError={(e) => onEnded(`Connection error: ${e.message}`)}
    >
      <RoomAudioRenderer />
      <Controls conversationId={info.conversation_id} />
    </LiveKitRoom>
  )
}
