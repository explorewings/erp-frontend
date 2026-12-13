/*
 * Labels and tones for booking status and payment status
 * (docs/booking-plan.md §13.2). Tones use design tokens only: muted for
 * pending, accent for confirmed / partially paid, success green for paid,
 * danger for cancelled.
 */

export const STATUS = {
  pending: { label: 'Pending', tone: 'neutral' },
  confirmed: { label: 'Confirmed', tone: 'accent' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
}

export const PAYMENT_STATUS = {
  unpaid: { label: 'Unpaid', tone: 'neutral' },
  partially_paid: { label: 'Partially paid', tone: 'accentOutline' },
  paid: { label: 'Paid', tone: 'success' },
}

export const TONE_CLASSES = {
  neutral: 'border-line bg-ground text-muted',
  accent: 'border-accent/40 bg-accent-soft text-accent-strong',
  accentOutline: 'border-accent bg-surface text-accent-strong',
  success: 'border-success-line bg-success-soft text-success',
  danger: 'border-danger-soft bg-danger-soft text-danger-strong',
}

export const TRIP_TYPES = {
  resort: { label: 'Resort' },
  package: { label: 'Package' },
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/** A plain `YYYY-MM-DD` date, shown without any timezone shift. */
function plain(value) {
  const [year, month, day] = String(value).split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatDate(value) {
  return value ? dateFormat.format(plain(value)) : '—'
}

export function formatDateTime(value) {
  return value ? dateTimeFormat.format(new Date(value)) : '—'
}

export function formatTravel(start, end) {
  if (!start) return '—'
  if (!end || end === start) return formatDate(start)
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  return `${sameYear ? shortDate.format(plain(start)) : formatDate(start)} – ${formatDate(end)}`
}

/** Nights between two plain dates, at least 1 — the server's rule. */
export function nightsBetween(start, end) {
  if (!start || !end) return null
  const days = Math.round((plain(end) - plain(start)) / 86_400_000)
  return Number.isFinite(days) ? Math.max(1, days) : null
}

/** Today as `YYYY-MM-DD` in India time, matching the server's payment-date check. */
export function todayIst() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  return parts
}

export const isSuperRole = (role) => role === 'superadmin' || role === 'superuser'
