import type { TranscriptEntry } from '../types'

export function Transcript({ entries }: { entries: TranscriptEntry[] }) {
  if (entries.length === 0) return <p className="muted">The transcript will appear here.</p>
  return (
    <ol className="transcript" aria-label="Transcript">
      {entries.map((e) => (
        <li key={e.id} className={`turn turn-${e.role}`}>
          <strong>{e.role === 'agent' ? 'Agent' : 'You'}</strong>
          <span>{e.text}</span>
        </li>
      ))}
    </ol>
  )
}
