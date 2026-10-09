// Reject stale/malformed results rather than displaying a permanent green badge.
export function validateStatus(value, now = Date.now()) {
  const age = now - Date.parse(value?.checkedAt)
  if (!['online', 'offline', 'unknown'].includes(value?.status) || !Number.isFinite(age) || age < -5_000 || age > 90_000) return { status: 'unknown', checkedAt: null }
  return { status: value.status, checkedAt: value.checkedAt }
}
