import { PAYMENT_STATUS, STATUS, TONE_CLASSES } from '../lib/booking-rules.js'

function Pill({ meta }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-label font-medium ${TONE_CLASSES[meta.tone]}`}
    >
      {meta.label}
    </span>
  )
}

export function StatusBadge({ status }) {
  return <Pill meta={STATUS[status] ?? { label: status, tone: 'neutral' }} />
}

export function PaymentBadge({ status }) {
  return <Pill meta={PAYMENT_STATUS[status] ?? { label: status, tone: 'neutral' }} />
}

/** Lifecycle status and payment status side by side. */
export default function BookingBadges({ status, paymentStatus, className = '' }) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <StatusBadge status={status} />
      <PaymentBadge status={paymentStatus} />
    </span>
  )
}
