import { useCallback, useLayoutEffect, useRef, useState } from 'react'

/** How close to the bottom (px) still counts as "following" the conversation. */
export const NEAR_BOTTOM_PX = 48

export function isNearBottom(
  m: { scrollHeight: number; scrollTop: number; clientHeight: number },
  threshold = NEAR_BOTTOM_PX,
): boolean {
  return m.scrollHeight - m.scrollTop - m.clientHeight <= threshold
}

/**
 * Keeps a scroll container pinned to its bottom as `contentKey` changes, unless the user has
 * scrolled up. `showJump` tells the caller to offer a way back to the latest content.
 */
export function useStickToBottom(contentKey: string) {
  const ref = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const scrollToBottom = useCallback(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  const onScroll = useCallback(() => {
    const el = ref.current
    if (!el) return
    const near = isNearBottom(el)
    following.current = near
    setShowJump(!near)
  }, [])

  useLayoutEffect(() => {
    if (following.current) scrollToBottom()
  }, [contentKey, scrollToBottom])

  const jumpToLatest = useCallback(() => {
    following.current = true
    setShowJump(false)
    scrollToBottom()
  }, [scrollToBottom])

  return { ref, onScroll, showJump, jumpToLatest }
}
