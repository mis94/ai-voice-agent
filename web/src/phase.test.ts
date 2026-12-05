import { conversationPhase } from './phase'

test('before the agent joins it is waiting', () => {
  expect(conversationPhase(false, false, null)).toBe('waiting')
})

test('with the agent present it is active', () => {
  expect(conversationPhase(true, true, null)).toBe('active')
})

test('agent gone: checking until the stored status is known', () => {
  expect(conversationPhase(false, true, null)).toBe('checking')
})

test('agent gone after a normal finish is completed, not waiting', () => {
  expect(conversationPhase(false, true, 'complete')).toBe('completed')
})

test('agent gone without finishing is reported as left', () => {
  expect(conversationPhase(false, true, 'partial')).toBe('left')
  expect(conversationPhase(false, true, 'unknown')).toBe('left')
})
