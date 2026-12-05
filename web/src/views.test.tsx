import { screen } from '@testing-library/react'
import { ConversationDetailView } from './components/ConversationDetailView'
import { ConversationList } from './components/ConversationList'
import { Transcript } from './components/Transcript'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider } from './i18n'
import { renderApp } from './test-utils'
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
  renderApp(<Transcript entries={[{ id: 'a', role: 'agent', text: 'Hi' }, { id: 'b', role: 'user', text: 'Hey' }]} />)
  expect(screen.getByText('Agent')).toBeInTheDocument()
  expect(screen.getByText('You')).toBeInTheDocument()
})

test('detail view shows assessment, partial label, settings and interrupted turn', () => {
  renderApp(<ConversationDetailView conversation={detail} />)
  expect(screen.getByText('Agent Mia')).toBeInTheDocument()
  expect(screen.getAllByText('Partial').length).toBeGreaterThan(0)
  expect(screen.getByText('A robotics startup.')).toBeInTheDocument()
  expect(screen.getByText('Product')).toBeInTheDocument()
  expect(screen.getByText(/language German/)).toBeInTheDocument()
  expect(screen.getByText(/interrupted/)).toBeInTheDocument()
})

test('detail view shows missing-assessment state', () => {
  renderApp(<ConversationDetailView conversation={{ ...detail, assessment: null, assessment_status: 'missing' }} />)
  expect(screen.getByText(/No assessment is available/)).toBeInTheDocument()
})

test('history list shows empty state and items', () => {
  const { rerender } = renderApp(<ConversationList items={[]} />)
  expect(screen.getByText('No conversations yet.')).toBeInTheDocument()
  const item: ConversationSummary = { id: '1', started_at: detail.started_at, ended_at: null, status: 'complete', assessment_status: 'stored', preview: 'We build robots' }
  rerender(<I18nProvider initialLang="en"><MemoryRouter><ConversationList items={[item]} /></MemoryRouter></I18nProvider>)
  expect(screen.getByText('Complete')).toBeInTheDocument()
  expect(screen.getByText('We build robots')).toBeInTheDocument()
})

test('German UI translates labels but not recorded content', () => {
  renderApp(<ConversationDetailView conversation={detail} />, { lang: 'de' })
  expect(screen.getByText('Produkt')).toBeInTheDocument()
  expect(screen.getByText('Einschätzung')).toBeInTheDocument()
  expect(screen.getAllByText('Teilweise').length).toBeGreaterThan(0)
  expect(screen.getByText(/unterbrochen/)).toBeInTheDocument()
  expect(screen.getByText('A robotics startup.')).toBeInTheDocument()
  expect(screen.getByText(/We build robots/)).toBeInTheDocument()
  expect(screen.getByText('Robots')).toBeInTheDocument()
})

test('history states are translated', () => {
  renderApp(<ConversationList items={[]} />, { lang: 'de' })
  expect(screen.getByText('Noch keine Gespräche.')).toBeInTheDocument()
})

test('detail view pending-assessment state in both languages', () => {
  const pending = { ...detail, assessment: null, assessment_status: 'pending' as const }
  const { unmount } = renderApp(<ConversationDetailView conversation={pending} />)
  expect(screen.getByText('Assessment not available yet.')).toBeInTheDocument()
  unmount()
  renderApp(<ConversationDetailView conversation={pending} />, { lang: 'de' })
  expect(screen.getByText('Einschätzung noch nicht verfügbar.')).toBeInTheDocument()
})
