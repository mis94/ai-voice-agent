import { controlState, liveItem } from './liveItem'

describe('liveItem (design table)', () => {
  test('waiting for the agent', () => {
    expect(liveItem('waiting', undefined, null)).toBe('waiting')
    expect(liveItem('active', 'connecting', null)).toBe('waiting')
    expect(liveItem('active', 'initializing', null)).toBe('waiting')
  })
  test('listening without user text shows the prompt', () => {
    expect(liveItem('active', 'listening', null)).toBe('prompt')
    expect(liveItem('active', 'listening', 'agent')).toBe('prompt')
  })
  test('listening with user text shows the user bubble instead of the prompt', () => {
    expect(liveItem('active', 'listening', 'user')).toBe('user-text')
  })
  test('thinking and speaking', () => {
    expect(liveItem('active', 'thinking', 'user')).toBe('thinking')
    expect(liveItem('active', 'speaking', 'agent')).toBe('speaking')
  })
  test('agent left: wrapping up, completed, left', () => {
    expect(liveItem('checking', undefined, 'agent')).toBe('wrapping')
    expect(liveItem('completed', undefined, 'agent')).toBe('completed')
    expect(liveItem('left', undefined, 'agent')).toBe('left')
  })
  test('unknown agent states render nothing', () => {
    expect(liveItem('active', 'idle', null)).toBe('none')
  })
})

describe('controlState', () => {
  test('submit is enabled only while the turn is open', () => {
    expect(controlState('active', 'listening')).toEqual({ primary: 'submit', primaryEnabled: true, end: 'end' })
    expect(controlState('active', 'thinking')).toMatchObject({ primary: 'submit', primaryEnabled: false })
    expect(controlState('waiting', undefined)).toMatchObject({ primary: 'submit', primaryEnabled: false })
  })
  test('stop is enabled only while the agent speaks', () => {
    expect(controlState('active', 'speaking')).toEqual({ primary: 'stop', primaryEnabled: true, end: 'end' })
  })
  test('once finished nothing is actionable except closing', () => {
    expect(controlState('completed', 'listening')).toEqual({ primary: 'submit', primaryEnabled: false, end: 'close' })
    expect(controlState('left', 'speaking')).toMatchObject({ primaryEnabled: false, end: 'close' })
    expect(controlState('checking', 'listening')).toMatchObject({ primaryEnabled: false, end: 'end' })
  })
})
