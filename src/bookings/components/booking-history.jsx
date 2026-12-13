import { useCallback, useEffect, useState } from 'react'
import { fetchBookingHistory } from '../api.js'
import { formatMoney } from '../lib/money.js'
import { formatDate, formatDateTime, PAYMENT_STATUS, STATUS } from '../lib/booking-rules.js'

const FIELD_LABELS = {
  travelStart: 'Travel start',
  travelEnd: 'Travel end',
  nights: 'Nights',
  members: 'Members',
  totalAmount: 'Total',
  unitPrice: 'Price per night',
  notes: 'Notes',
  totalMode: 'Total mode',
}

function showValue(field, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (field === 'totalAmount' || field === 'unitPrice') return formatMoney(value)
  if (field === 'travelStart' || field === 'travelEnd') return formatDate(value)
  return String(value)
}

const statusLabel = (value) => STATUS[value]?.label ?? value
const paymentLabel = (value) => PAYMENT_STATUS[value]?.label ?? value

/** One History row → title + optional detail lines (docs/booking-plan.md §10). */
function describe(entry) {
  const meta = entry.meta ?? {}
  const actor = entry.actor?.username ?? 'Someone'
  switch (entry.action) {
    case 'created':
      return {
        title: `Booking created by ${actor}`,
        lines: [
          meta.client?.name ? `Client: ${meta.client.name}${meta.client.newClient ? ' (new client)' : ''}` : null,
          meta.trip?.title ? `Trip: ${meta.trip.title}` : null,
          meta.travelStart ? `Travel: ${formatDate(meta.travelStart)} – ${formatDate(meta.travelEnd)}` : null,
          meta.totalAmount ? `Total: ${formatMoney(meta.totalAmount)}` : null,
          meta.status ? `Status: ${statusLabel(meta.status)}` : null,
          meta.crmDeal ? `From CRM deal${meta.crmDeal.pipelineName ? ` in ${meta.crmDeal.pipelineName}` : ''}` : null,
        ].filter(Boolean),
      }
    case 'updated':
      return {
        title: `Edited by ${actor}`,
        lines: Object.entries(meta.changes ?? {}).map(
          ([field, [from, to]]) => `${FIELD_LABELS[field] ?? field}: ${showValue(field, from)} → ${showValue(field, to)}`,
        ),
      }
    case 'client_changed':
      return { title: `Client changed by ${actor}`, lines: [`${meta.from?.name ?? '—'} → ${meta.to?.name ?? '—'}`] }
    case 'trip_changed':
      return { title: `Trip changed by ${actor}`, lines: [`${meta.from?.title ?? '—'} → ${meta.to?.title ?? '—'}`] }
    case 'status_changed':
      return {
        title: `Status: ${statusLabel(meta.from)} → ${statusLabel(meta.to)}`,
        lines: [meta.reason ? `Reason: ${meta.reason}` : null, `By ${actor}`].filter(Boolean),
      }
    case 'payment_status_changed':
      return { title: `Payment status: ${paymentLabel(meta.from)} → ${paymentLabel(meta.to)}`, lines: [] }
    case 'assigned':
      return {
        title: meta.toUsername ? `Assigned to ${meta.toUsername}` : 'Unassigned',
        lines: [meta.fromUsername ? `Previously ${meta.fromUsername}` : null, `By ${actor}`].filter(Boolean),
      }
    case 'payment_added':
      return {
        title: `Payment ${formatMoney(meta.amount)} recorded`,
        lines: [
          [meta.invoiceId, meta.receiptName].filter(Boolean).join(' / ') || null,
          meta.paidAt ? `Paid on ${formatDate(meta.paidAt)}` : null,
          meta.note ? `Note: ${meta.note}` : null,
          `By ${actor}`,
        ].filter(Boolean),
      }
    case 'payment_removed':
      return {
        title: `Payment ${formatMoney(meta.amount)} removed by ${actor}`,
        lines: [[meta.invoiceId, meta.receiptName].filter(Boolean).join(' / ') || null].filter(Boolean),
      }
    case 'calendar_added':
      return { title: meta.restored ? 'Shown on calendar again (payment recorded)' : 'Shown on calendar (payment recorded)', lines: [] }
    case 'calendar_removed':
      return { title: 'Removed from calendar (no payments)', lines: [] }
    case 'calendar_updated':
      return {
        title: meta.change === 'cancelled' ? 'Calendar event cancelled' : 'Calendar event updated',
        lines: meta.fields?.length ? [`Changed: ${meta.fields.join(', ')}`] : [],
      }
    default:
      return { title: entry.action, lines: [] }
  }
}

/** Every change to the booking, newest first, 20 at a time. */
export default function BookingHistory({ token, bookingId, version }) {
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const load = useCallback(
    (nextPage) => {
      setStatus('loading')
      fetchBookingHistory(token, bookingId, nextPage)
        .then((result) => {
          setItems((current) => (nextPage === 1 ? result.items : [...current, ...result.items]))
          setHasMore(result.hasMore)
          setPage(result.page)
          setStatus('ready')
        })
        .catch((err) => {
          setError(err.message)
          setStatus('error')
        })
    },
    [token, bookingId],
  )

  // Reload from the top whenever the booking changes (its version moves).
  useEffect(() => {
    load(1)
  }, [load, version])

  if (status === 'error') {
    return (
      <p role="alert" className="text-body-sm text-danger-strong">
        {error}
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {items.length === 0 && status === 'loading' ? <p className="text-body-sm text-muted">Loading history...</p> : null}
      <ol className="space-y-2">
        {items.map((entry) => {
          const { title, lines } = describe(entry)
          return (
            <li key={entry.id} className="rounded-xs border border-line bg-surface px-3.5 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-body-sm font-medium text-ink">{title}</p>
                {entry.meta?.system ? (
                  <span className="shrink-0 rounded-pill border border-line bg-ground px-2 py-0.5 text-micro text-muted">Automatic</span>
                ) : null}
              </div>
              {lines.map((line) => (
                <p key={line} className="mt-0.5 whitespace-pre-line break-words text-meta text-muted">
                  {line}
                </p>
              ))}
              <p className="mt-1 text-micro text-muted">{formatDateTime(entry.createdAt)}</p>
            </li>
          )
        })}
      </ol>
      {hasMore ? (
        <button
          type="button"
          onClick={() => load(page + 1)}
          disabled={status === 'loading'}
          className="w-full rounded-xs border border-line bg-surface px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-ground disabled:opacity-60"
        >
          {status === 'loading' ? 'Loading...' : 'Show older entries'}
        </button>
      ) : null}
    </div>
  )
}
