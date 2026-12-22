import { LuCalendarDays, LuMapPin, LuUserRound } from 'react-icons/lu'

/*
 * Booking events are made by the Bookings module (docs/booking-plan.md §9) and
 * are read-only here: no form, only what the schedule card shows. Clicking one
 * opens the shared booking drawer instead of the calendar's event drawer.
 *
 * The event title is "EW-2026-00007 · Client · Trip"; the card splits it back
 * into its parts. Bookings cover whole days, so the card shows dates, not times.
 */

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric' })
const dayYearFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const yearOf = (value) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(value)

function parts(event) {
  const [number = '', client = '', ...trip] = String(event.title ?? '').split(' · ')
  return {
    number,
    client: client || event.title,
    // Package trips end in "N days"; the card leaves the length out.
    trip: trip.filter((piece) => !/^\d+\s+days?$/i.test(piece)).join(' · '),
  }
}

function dateRange(startsAt, endsAt) {
  if (!startsAt) return ''
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : start
  const sameYear = yearOf(start) === yearOf(end)
  const left = (sameYear ? dayFormat : dayYearFormat).format(start)
  const right = dayYearFormat.format(end)
  return left === right ? right : `${left} – ${right}`
}

export const bookingCardTitle = (event) => parts(event).client
export const bookingCardSubtitle = (event) => parts(event).number

export function bookingCardRows(event) {
  const { trip } = parts(event)
  return [
    ...(trip ? [{ icon: LuMapPin, text: trip }] : []),
    { icon: LuCalendarDays, text: dateRange(event.startsAt, event.endsAt) },
    ...(event.assignee ? [{ icon: LuUserRound, text: event.assignee.username }] : []),
  ]
}

export function bookingSummary(event) {
  return dateRange(event.startsAt, event.endsAt)
}
