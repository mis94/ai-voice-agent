import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { I18nProvider } from './i18n'
import { LANG_STORAGE_KEY } from './i18n/lang'
import { renderApp } from './test-utils'

vi.mock('./api', async () => {
  const actual = await vi.importActual<typeof import('./api')>('./api')
  return {
    ...actual,
    getDefaults: vi.fn(async () => ({
      defaults: { agent_name: 'Mia', language: 'en' },
      languages: { en: 'English', de: 'German', fr: 'French' },
      max_agent_name_length: 40,
    })),
    listConversations: vi.fn(async () => []),
  }
})

const getUserMedia = vi.fn()
beforeEach(() => {
  getUserMedia.mockClear()
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
})

describe('shell', () => {
  test('header navigation is on every page', async () => {
    renderApp(<App />, { route: '/history' })
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(nav).toHaveTextContent('Start')
    expect(nav).toHaveTextContent('History')
    expect(await screen.findByText('No conversations yet.')).toBeInTheDocument()
  })

  test('language switch changes text immediately and persists', async () => {
    renderApp(<App />, { route: '/' })
    expect(screen.getByText('How it works')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Deutsch' }))
    expect(screen.getByText('So funktioniert es')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Verlauf' })).toBeInTheDocument()
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('de')
  })

  test('a saved German choice is used on load', () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'de')
    render(
      <I18nProvider>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </I18nProvider>,
    )
    expect(screen.getByText('So funktioniert es')).toBeInTheDocument()
  })
})

describe('landing page', () => {
  test('explains the product, the steps, the topics and links to /start', () => {
    renderApp(<App />, { route: '/' })
    expect(screen.getByRole('heading', { level: 1, name: 'A voice interview for your startup' })).toBeInTheDocument()
    expect(screen.getByText('Submit each turn')).toBeInTheDocument()
    expect(screen.getByText(/ends only when you click Submit/)).toBeInTheDocument()
    expect(screen.getByText(/microphone access/)).toBeInTheDocument()
    for (const topic of ['Team', 'Product', 'Stage of development', 'Traction', 'Market and competition', 'Funding needs', 'Funding round']) {
      expect(screen.getByText(topic)).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'Start a conversation' })).toHaveAttribute('href', '/start')
  })

  test('does not request the microphone; the CTA reaches the form', async () => {
    renderApp(<App />, { route: '/' })
    await userEvent.click(screen.getByRole('link', { name: 'Start a conversation' }))
    expect(await screen.findByLabelText('Agent name')).toHaveValue('Mia')
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  test('unknown routes redirect to the landing page', () => {
    renderApp(<App />, { route: '/nope' })
    expect(screen.getByText('How it works')).toBeInTheDocument()
  })
})

describe('start form', () => {
  test('language is prefilled from the German UI language', async () => {
    renderApp(<App />, { route: '/start', lang: 'de' })
    const select = await screen.findByLabelText('Sprache')
    expect(select).toHaveValue('de')
  })

  test('previous settings win over the UI language', async () => {
    localStorage.setItem('voice-agent.settings', JSON.stringify({ agent_name: 'Tom', language: 'en' }))
    renderApp(<App />, { route: '/start', lang: 'de' })
    expect(await screen.findByLabelText('Sprache')).toHaveValue('en')
    expect(screen.getByLabelText('Name des Agenten')).toHaveValue('Tom')
  })

  test('language options are translated by code and fall back to the API name', async () => {
    renderApp(<App />, { route: '/start', lang: 'de' })
    await screen.findByLabelText('Sprache')
    expect(screen.getByRole('option', { name: 'Englisch' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Deutsch' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'French' })).toBeInTheDocument()
  })

  test('empty-name validation message is German in a German UI and re-translates', async () => {
    renderApp(<App />, { route: '/start', lang: 'de' })
    const input = await screen.findByLabelText('Name des Agenten')
    await userEvent.clear(input)
    await userEvent.click(screen.getByRole('button', { name: 'Gespräch starten' }))
    expect(screen.getByText('Der Name des Agenten ist erforderlich')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByText('Agent name is required')).toBeInTheDocument()
    await waitFor(() => expect(getUserMedia).not.toHaveBeenCalled())
  })
})
