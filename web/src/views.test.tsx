import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ConversationDetailView } from './components/ConversationDetailView'
import { ConversationList } from './components/ConversationList'
import { Transcript } from './components/Transcript'
import type { ConversationDetail, ConversationSummary } from './types'

const detail: ConversationDetail = {
  id: '1',
  started_at: '2026-01-01T10:00:00Z',
  ended_at: '2026-01-01T10:05:00Z',
  status: 'partial',
  assessment_status: 'stored',
  settings: { agent_name: 'Mia', language: 'de' },
  turns: [
    { seq: 1, role: 'agent', text: 'Hello', ts: '2026-01-01T10:00:01Z', interrupted: true },
    { seq: 2, role: 'user', text: 'We build robots', ts: '2026-01-01T10:00:20Z', interrupted: false },
  ],
  assessment: {
    summary: 'A robotics startup.',
    fields: { team: 'unknown', product: 'Robots' },
    is_partial: true,
    created_at: '2026-01-01T10:05:00Z',
  },
}

test('transcript shows speaker labels', () => {
  render(<Transcript entries={[{ id: 'a', role: 'agent', text: 'Hi' }, { id: 'b', role: 'user', text: 'Hey' }]} />)
  expect(screen.getByText('Agent')).toBeInTheDocument()
  expect(screen.getByText('You')).toBeInTheDocument()
})

test('detail view shows assessment, partial label, settings and interrupted turn', () => {
  render(<ConversationDetailView conversation={detail} />)
  expect(screen.getByText('Agent Mia')).toBeInTheDocument()
  expect(screen.getAllByText('Partial').length).toBeGreaterThan(0)
  expect(screen.getByText('A robotics startup.')).toBeInTheDocument()
  expect(screen.getByText('Product')).toBeInTheDocument()
  expect(screen.getByText(/language de/)).toBeInTheDocument()
  expect(screen.getByText(/interrupted/)).toBeInTheDocument()
})

test('detail view shows missing-assessment state', () => {
  render(<ConversationDetailView conversation={{ ...detail, assessment: null, assessment_status: 'missing' }} />)
  expect(screen.getByText(/No assessment is available/)).toBeInTheDocument()
})

test('history list shows empty state and items', () => {
  const { rerender } = render(<MemoryRouter><ConversationList items={[]} /></MemoryRouter>)
  expect(screen.getByText('No conversations yet.')).toBeInTheDocument()
  const item: ConversationSummary = { id: '1', started_at: detail.started_at, ended_at: null, status: 'complete', assessment_status: 'stored', preview: 'We build robots' }
  rerender(<MemoryRouter><ConversationList items={[item]} /></MemoryRouter>)
  expect(screen.getByText('Complete')).toBeInTheDocument()
  expect(screen.getByText('We build robots')).toBeInTheDocument()
})
