import type { MessageKey } from './i18n'

export function statusKey(c: { status: string }): MessageKey {
  if (c.status === 'partial') return 'history.status.partial'
  if (c.status === 'complete') return 'history.status.complete'
  return 'history.status.in_progress'
}
