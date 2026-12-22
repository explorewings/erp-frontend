import { LuHotel, LuMap } from 'react-icons/lu'
import { MdKeyboardDoubleArrowRight } from 'react-icons/md'
import { formatMoney } from '../lib/money.js'
import { formatTravel } from '../lib/booking-rules.js'
import { PaymentBadge } from './booking-status-badge.jsx'

const TRIP_ICONS = { resort: LuHotel, package: LuMap }

/** Package titles end in "· N days"; the card leaves the length out. */
const cardTitle = (booking) =>
  booking.tripType === 'package' ? booking.tripTitle.replace(/\s*·\s*\d+\s+days?$/i, '') : booking.tripTitle

/**
 * Booking list as a card grid (DESIGN.md, Cards / Containers): flat white
 * tiles with a hairline border, one per booking, 1 / 2 / 3 per row.
 */
export default function BookingCards({ items = [], loading = false, error = null, onView }) {
  if (items.length === 0) {
    return (
      <p
        className={`py-12 text-center text-body-sm ${error ? 'text-danger-strong' : 'text-muted'}`}
        role={error ? 'alert' : undefined}
      >
        {loading ? 'Loading bookings...' : error || 'No bookings match these filters.'}
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((booking) => {
        const TripIcon = TRIP_ICONS[booking.tripType] ?? LuMap
        const title = cardTitle(booking)
        return (
          <li key={booking.id} className="flex flex-col rounded-tile border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs bg-accent-soft text-accent-strong">
                  <TripIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-body font-semibold leading-snug text-ink" title={booking.client.name}>
                    {booking.client.name}
                  </h3>
                  <p className="mt-0.5 text-meta tabular-nums text-muted">{booking.bookingNumber}</p>
                </div>
              </div>
              <PaymentBadge status={booking.paymentStatus} shape="rounded-xs" />
            </div>

            <div className="mt-4 flex-1">
              <p className="truncate text-body-sm font-medium text-ink" title={title}>
                {title}
              </p>
              <p className="mt-1 text-body-sm tabular-nums text-muted">{formatTravel(booking.travelStart, booking.travelEnd)}</p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
              <div>
                <p className="text-meta text-muted">Total</p>
                <p className="text-body font-semibold tabular-nums text-ink">{formatMoney(booking.totalAmount)}</p>
              </div>
              <button
                type="button"
                onClick={() => onView?.(booking)}
                aria-label={`View ${booking.bookingNumber}`}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-xs bg-[#cc785c] pl-3.5 pr-2.5 text-body-sm font-medium text-white transition-colors hover:bg-[#b36a4e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
              >
                View
                <MdKeyboardDoubleArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
