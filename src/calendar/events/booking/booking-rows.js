import { LuCalendarDays, LuUserRound } from 'react-icons/lu'
import { formatSpan } from '../../lib/dates.js'

/*
 * Booking events are made by the Bookings module (docs/booking-plan.md §9) and
 * are read-only here: no form, only what the schedule card shows. Clicking one
 * opens the shared booking drawer instead of the calendar's event drawer.
 */

export function bookingCardRows(event) {
  return [
    { icon: LuCalendarDays, text: formatSpan(event.startsAt, event.endsAt) },
    ...(event.assignee ? [{ icon: LuUserRound, text: `Staff: ${event.assignee.username}` }] : []),
  ]
}

export function bookingSummary(event) {
  return formatSpan(event.startsAt, event.endsAt)
}
