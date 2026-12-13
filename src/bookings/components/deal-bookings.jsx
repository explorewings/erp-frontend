import { useCallback, useEffect, useState } from 'react'
import { LuPlus } from 'react-icons/lu'
import { fetchBookings } from '../api.js'
import { formatMoney } from '../lib/money.js'
import { formatTravel } from '../lib/booking-rules.js'
import BookingBadges from './booking-status-badge.jsx'
import BookingDrawer from './booking-drawer.jsx'
import BookingFormDrawer from './booking-form-drawer.jsx'

/**
 * "Bookings" section of a CRM deal: the bookings made from this deal and a
 * Create booking button that opens the booking popup with the deal's client
 * filled in and locked. Rendered only for users with Bookings access.
 */
export default function DealBookings({ token, user, deal, pipeline, notify }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetchBookings(token, { crmDealId: deal.id, limit: 50 })
      .then((result) => alive && setItems(result.items ?? []))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [token, deal.id, reloadKey])

  const client = deal.client || {}

  return (
    <section className="px-5 py-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ew-muted)]">Bookings</h3>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-xs bg-[#cc785c] px-3 text-xs font-medium text-white transition-colors hover:bg-[#b36a4e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ew-accent)]"
        >
          <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Create booking
        </button>
      </div>

      <div className="mt-3" aria-busy={loading}>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : loading ? (
          <p className="text-sm text-[var(--ew-muted)]">Loading bookings...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-[var(--ew-muted)]">No bookings from this deal yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--ew-line)] rounded-[6px] border border-[var(--ew-line)]">
            {items.map((booking) => (
              <li key={booking.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(booking.id)}
                  className="flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-ground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ew-accent)]"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-[var(--ew-ink)]">{booking.bookingNumber}</span>
                    <span className="shrink-0 text-sm tabular-nums text-[var(--ew-ink)]">{formatMoney(booking.totalAmount)}</span>
                  </span>
                  <span className="truncate text-xs text-[var(--ew-muted)]">
                    {booking.tripTitle} · {formatTravel(booking.travelStart, booking.travelEnd)}
                  </span>
                  <BookingBadges status={booking.status} paymentStatus={booking.paymentStatus} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating ? (
        <BookingFormDrawer
          token={token}
          user={user}
          crmDeal={{
            id: deal.id,
            pipelineName: pipeline?.name ?? null,
            client: { id: client.id, name: client.name, email: client.email, phone: client.phoneNumber },
          }}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false)
            reload()
            setOpenId(saved.id)
            notify?.(`${saved.bookingNumber} created.`)
          }}
        />
      ) : null}

      {openId ? (
        <BookingDrawer
          key={openId}
          token={token}
          user={user}
          bookingId={openId}
          currentDealId={deal.id}
          notify={notify}
          onClose={() => setOpenId(null)}
          onChanged={reload}
        />
      ) : null}
    </section>
  )
}
