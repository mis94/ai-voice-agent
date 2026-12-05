export function statusLabel(c: { status: string }) {
  if (c.status === 'partial') return 'Partial'
  if (c.status === 'complete') return 'Complete'
  return 'In progress'
}
