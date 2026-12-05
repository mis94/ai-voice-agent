import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SessionView, type SessionViewProps } from './components/SessionView'
import { controlState, type LiveItemKind } from './liveItem'
import { renderApp } from './test-utils'

const entries = [
  { id: 'a', role: 'agent' as const, text: 'Tell me about your team' },
  { id: 'b', role: 'user' as const, text: 'We are three people' },
]

function view(over: Partial<SessionViewProps> = {}, lang: 'en' | 'de' = 'en') {
  const props: SessionViewProps = {
    entries: [],
    live: 'none',
    controls: controlState('active', 'listening'),
    conversationId: 'abc',
    error: null,
    onSubmit: vi.fn(),
    onStop: vi.fn(),
    onEnd: vi.fn(),
    ...over,
  }
  return { props, ...renderApp(<SessionView {...props} />, { lang }) }
}

describe('live items', () => {
  test.each<[LiveItemKind, RegExp]>([
    ['waiting', /Waiting for the agent/],
    ['prompt', /Your turn/],
    ['thinking', /agent is thinking/],
    ['speaking', /agent is speaking/],
    ['wrapping', /Wrapping up/],
  ])('%s', (live, text) => {
    view({ live })
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  test('user text replaces the prompt', () => {
    view({ live: 'user-text', entries })
    expect(screen.queryByText(/Your turn/)).toBeNull()
    expect(screen.getByText('We are three people')).toBeInTheDocument()
  })

  test('when agent text is on screen the speaking indicator is not duplicated', () => {
    view({ live: 'speaking', entries: [entries[0]] })
    expect(screen.queryByText(/agent is speaking/)).toBeNull()
    expect(screen.getByText('Tell me about your team')).toBeInTheDocument()
  })

  test('the prompt follows the last turn in the flow', () => {
    view({ live: 'prompt', entries: [entries[0]] })
    const prompt = screen.getByText(/Your turn/)
    const bubble = screen.getByText('Tell me about your team')
    expect(bubble.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('control bar', () => {
  test('submit enabled while the turn is open, stop slot not shown', async () => {
    const { props } = view({ live: 'prompt' })
    const submit = screen.getByRole('button', { name: 'Submit turn' })
    expect(submit).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Stop agent' })).toBeNull()
    await userEvent.click(submit)
    expect(props.onSubmit).toHaveBeenCalled()
  })

  test('stop enabled while the agent speaks, submit not available', async () => {
    const { props } = view({ live: 'speaking', controls: controlState('active', 'speaking') })
    expect(screen.queryByRole('button', { name: 'Submit turn' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Stop agent' }))
    expect(props.onStop).toHaveBeenCalled()
  })

  test('thinking: the primary control is shown disabled', () => {
    view({ live: 'thinking', controls: controlState('active', 'thinking') })
    expect(screen.getByRole('button', { name: 'Submit turn' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'End conversation' })).toBeEnabled()
  })

  test('error line is shown', () => {
    view({ error: 'boom' })
    expect(screen.getByText('boom')).toBeInTheDocument()
  })

  test('controls are translated', () => {
    view({ live: 'prompt' }, 'de')
    expect(screen.getByRole('button', { name: 'Beitrag abschicken' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gespräch beenden' })).toBeInTheDocument()
    expect(screen.getByText(/Du bist dran/)).toBeInTheDocument()
  })
})

describe('completion card', () => {
  test('links to the conversation and closes the session', async () => {
    const { props } = view({ live: 'completed', controls: controlState('completed', undefined) })
    expect(screen.getByText('The conversation is complete')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View assessment' })).toHaveAttribute('href', '/history/abc')
    const closers = screen.getAllByRole('button', { name: 'Close conversation' })
    await userEvent.click(closers[0])
    expect(props.onEnd).toHaveBeenCalled()
  })

  test('unexpected leave says so and still links', () => {
    view({ live: 'left', controls: controlState('left', undefined) })
    expect(screen.getByText(/left the conversation unexpectedly/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View assessment' })).toHaveAttribute('href', '/history/abc')
  })
})

test('jump to latest appears after scrolling up and returns to the bottom', async () => {
  view({ entries, live: 'prompt' })
  const scroller = document.querySelector('.session-scroll') as HTMLElement
  Object.defineProperty(scroller, 'scrollHeight', { value: 1000, configurable: true })
  Object.defineProperty(scroller, 'clientHeight', { value: 400, configurable: true })
  scroller.scrollTop = 100
  scroller.dispatchEvent(new Event('scroll'))
  const jump = await screen.findByRole('button', { name: 'Jump to latest' })
  await userEvent.click(jump)
  expect(scroller.scrollTop).toBe(1000)
  expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull()
})
