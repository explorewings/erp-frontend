import { LuCalendarCheck } from 'react-icons/lu'
import { MdKeyboardDoubleArrowRight } from 'react-icons/md'
import { formatMoney } from '../lib/money.js'
import { formatTravel, TRIP_TYPES } from '../lib/booking-rules.js'
import BookingBadges from './booking-status-badge.jsx'

const COLUMNS = ['Booking', 'Trip', 'Travel', 'Members', 'Status', 'Total / paid', 'Staff', '']

/** Desktop (md+) rendering. Receives exactly the same props as BookingCards. */
export default function BookingsTable({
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
    <div
      className="hidden h-[70vh] max-h-[70vh] flex-col overflow-hidden rounded-2xl border-2 md:flex"
      style={{ borderColor: 'var(--ew-line)', background: 'var(--ew-surface)' }}
    >
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10">
            <tr style={{ background: 'var(--ew-ground)' }}>
              {COLUMNS.map((label, index) => (
                <th
                  key={label || index}
                  className="whitespace-nowrap px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ew-muted)]"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length > 0 ? (
              items.map((booking) => (
                <tr key={booking.id} className="border-b align-top" style={{ borderColor: 'var(--ew-line)' }}>
                  <td className="px-4 py-3.5">
                    <p className="whitespace-nowrap font-medium text-[var(--ew-ink)]">{booking.bookingNumber}</p>
                    <p className="mt-0.5 max-w-[12rem] truncate text-[var(--ew-ink)]" title={booking.client.name}>
                      {booking.client.name}
                    </p>
                    {booking.client.phone ? (
                      <p className="text-xs text-[var(--ew-muted)]">{booking.client.phone}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="max-w-[14rem] truncate text-[var(--ew-ink)]" title={booking.tripTitle}>
                      {booking.tripTitle}
                    </p>
                    <p className="text-xs text-[var(--ew-muted)]">
                      {TRIP_TYPES[booking.tripType]?.label}
                      {booking.inCatalogue ? '' : ' · No longer in catalogue'}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ew-ink)]">
                    {formatTravel(booking.travelStart, booking.travelEnd)}
                    <p className="flex items-center gap-1 text-xs text-[var(--ew-muted)]">
                      {booking.nights} night{booking.nights === 1 ? '' : 's'}
                      {booking.hasCalendarEvent ? (
                        <LuCalendarCheck className="h-3.5 w-3.5 text-accent-strong" aria-label="On calendar" />
                      ) : null}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-[var(--ew-ink)]">{booking.members}</td>
                  <td className="px-4 py-3.5">
                    <BookingBadges status={booking.status} paymentStatus={booking.paymentStatus} className="max-w-[11rem]" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <p className="font-medium text-[var(--ew-ink)]">{formatMoney(booking.totalAmount)}</p>
                    <p className="text-xs text-[var(--ew-muted)]">Paid {formatMoney(booking.paid)}</p>
                  </td>
                  <td className="max-w-[9rem] truncate px-4 py-3.5 text-[var(--ew-ink)]">
                    {booking.assignedUser?.username ?? <span className="text-[var(--ew-muted)]">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onView?.(booking)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xs bg-[#cc785c] px-3 text-xs font-medium text-white transition-colors hover:bg-[#b36a4e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
                    >
                      View
                      <MdKeyboardDoubleArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={COLUMNS.length}
                  className={`px-5 py-12 text-center text-sm ${error ? 'text-danger-strong' : 'text-[var(--ew-muted)]'}`}
                  role={error ? 'alert' : undefined}
                >
                  {loading ? 'Loading bookings...' : error || 'No bookings match these filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer
        className="mt-auto flex items-center justify-between gap-3 border-t px-4 py-3 sm:px-6"
        style={{ borderColor: 'var(--ew-line)' }}
      >
        <p className="text-sm text-[var(--ew-muted)]">
          Page {page} of {totalPages} · {total} results
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={onPrevious}
            disabled={page <= 1 || loading}
            className="rounded-xs border px-3 py-2 text-body-sm font-medium text-[var(--ew-ink)] transition-colors hover:bg-ground/70 disabled:cursor-not-allowed disabled:opacity-60"
            style={{ borderColor: 'var(--ew-line)' }}
          >
            Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={page >= totalPages || loading}
            className="rounded-xs bg-[#cc785c] px-3 py-2 text-body-sm font-medium text-white transition-colors hover:bg-[#b36a4e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Next
          </button>
        </div>
      </footer>
    </div>
  )
}
