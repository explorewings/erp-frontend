import { createPortal } from 'react-dom'
import { LuCalendarCheck } from 'react-icons/lu'
import { MdKeyboardDoubleArrowRight } from 'react-icons/md'
import PackageFooter from '../../packages/components/footer.jsx'
import { formatMoney } from '../lib/money.js'
import { formatTravel, TRIP_TYPES } from '../lib/booking-rules.js'
import BookingBadges from './booking-status-badge.jsx'

/** Mobile (below md) rendering. Receives exactly the same props as BookingsTable. */
export default function BookingCards({
  items = [],
  loading = false,
  error = null,
  page = 1,
  totalPages = 1,
  total = 0,
  onPrevious,
  onNext,
  onView,
}) {
  return (
    <>
      <div className="space-y-3 pb-28 md:hidden">
        {items.length > 0 ? (
          items.map((booking) => (
            <article
              key={booking.id}
              className="rounded-lg border p-5"
              style={{ borderColor: 'var(--ew-line)', background: 'var(--ew-surface)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-meta text-[var(--ew-muted)]">{booking.bookingNumber}</p>
                  <h3 className="truncate text-body font-semibold text-[var(--ew-ink)]">{booking.client.name}</h3>
                </div>
                <BookingBadges status={booking.status} paymentStatus={booking.paymentStatus} className="justify-end" />
              </div>
              <div className="mt-2 space-y-1 text-body-sm">
                <p className="truncate text-[var(--ew-ink)]">
                  {booking.tripTitle}
                  <span className="text-[var(--ew-muted)]"> · {TRIP_TYPES[booking.tripType]?.label}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[var(--ew-muted)]">
                  {formatTravel(booking.travelStart, booking.travelEnd)} · {booking.members} member
                  {booking.members === 1 ? '' : 's'}
                  {booking.hasCalendarEvent ? (
                    <LuCalendarCheck className="h-3.5 w-3.5 text-accent-strong" aria-label="On calendar" />
                  ) : null}
                </p>
                {booking.assignedUser ? (
                  <p className="text-[var(--ew-muted)]">Staff: {booking.assignedUser.username}</p>
                ) : null}
              </div>
              <div
                className="mt-4 flex items-center justify-between gap-3 border-t pt-3"
                style={{ borderColor: 'var(--ew-line)' }}
              >
                <div className="text-body-sm">
                  <p className="font-medium text-[var(--ew-ink)]">{formatMoney(booking.totalAmount)}</p>
                  <p className="text-xs text-[var(--ew-muted)]">
                    Paid {formatMoney(booking.paid)} · Balance {formatMoney(booking.balance)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onView?.(booking)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xs bg-[#cc785c] px-4 text-sm font-medium text-white transition-colors hover:bg-[#b36a4e]"
                >
                  View
                  <MdKeyboardDoubleArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))
        ) : (
          <p
            className={`py-8 text-center text-sm ${error ? 'text-danger-strong' : 'text-[var(--ew-muted)]'}`}
            role={error ? 'alert' : undefined}
          >
            {loading ? 'Loading bookings...' : error || 'No bookings match these filters.'}
          </p>
        )}
      </div>
      {createPortal(
        <PackageFooter
          page={page}
          totalPages={totalPages}
          total={total}
          onPrevious={onPrevious}
          onNext={onNext}
          canPrevious={page > 1 && !loading}
          canNext={page < totalPages && !loading}
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:hidden"
        />,
        document.body,
      )}
    </>
  )
}
