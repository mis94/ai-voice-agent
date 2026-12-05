import { NEAR_BOTTOM_PX, isNearBottom } from './useStickToBottom'

test('at the bottom counts as near', () => {
  expect(isNearBottom({ scrollHeight: 1000, scrollTop: 600, clientHeight: 400 })).toBe(true)
})

test('within the threshold counts as near', () => {
  expect(isNearBottom({ scrollHeight: 1000, scrollTop: 600 - NEAR_BOTTOM_PX, clientHeight: 400 })).toBe(true)
})

test('scrolled up is not near', () => {
  expect(isNearBottom({ scrollHeight: 1000, scrollTop: 200, clientHeight: 400 })).toBe(false)
})

test('content that fits without scrolling is near', () => {
  expect(isNearBottom({ scrollHeight: 300, scrollTop: 0, clientHeight: 400 })).toBe(true)
})
