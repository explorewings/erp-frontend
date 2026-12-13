import { useCallback, useEffect, useState } from 'react'
import {
  LuCalendarCheck,
  LuCalendarDays,
  LuCalendarX,
  LuFileText,
  LuIndianRupee,
  LuLayers,
  LuMapPin,
  LuPencil,
  LuTrash2,
  LuUserRound,
  LuUsers,
} from 'react-icons/lu'
import { Link } from 'react-router-dom'
import Alert from '../../appcomponents/alert.jsx'
import { useAuth } from '../../authetication/auth-context.js'
import SlidingTabs from '../../crm/components/sliding-tabs.jsx'
import DrawerShell, { BUTTON, ErrorLine, FieldTile, Panel } from '../../calendar/components/drawer-shell.jsx'
import { deleteBooking, fetchBooking, fetchReceiptUrl, removeBookingPayment, setBookingStatus } from '../api.js'
import { formatMoney } from '../lib/money.js'
import { formatDate, formatDateTime, formatTravel, TRIP_TYPES } from '../lib/booking-rules.js'
import BookingFormDrawer from './booking-form-drawer.jsx'
import BookingHistory from './booking-history.jsx'
import BookingBadges from './booking-status-badge.jsx'
import PaymentForm from './payment-form.jsx'
import Dropdown from '../../appcomponents/dropdown.jsx'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'payments', label: 'Payments' },
  { id: 'history', label: 'History' },
]

/** The one dropdown of docs/booking-plan.md B3: three actions, two derived payment states. */
function statusValue(booking) {
  if (booking.status === 'cancelled') return 'cancelled'
  if (booking.paymentStatus !== 'unpaid') return booking.paymentStatus
  return booking.status
}

const field =
  'h-10 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15 disabled:bg-ground disabled:text-muted'

/**
 * Booking details (docs/booking-plan.md §12 "Details drawer"). Shared by the
 * Bookings page and the Calendar. `onChanged(booking)` after any change,
 * `onChanged(null)` after a delete.
 */
/** `currentDealId`: set when opened from that CRM deal, so it doesn't link back to itself. */
export default function BookingDrawer({ token, user, bookingId, onClose, onChanged, notify, currentDealId = null }) {
  const { canAccess } = useAuth()
  const [booking, setBooking] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [tab, setTab] = useState('overview')
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [dialog, setDialog] = useState(null) // { kind: 'cancel' | 'delete' | 'removePayment', payment? }
  const [cancelReason, setCancelReason] = useState('')

  const load = useCallback(() => {
    fetchBooking(token, bookingId)
      .then((result) => {
        setBooking(result)
        setLoadError('')
      })
      .catch((err) => setLoadError(err.message))
  }, [token, bookingId])

  useEffect(() => {
    load()
  }, [load])

  const applied = (saved, message) => {
    setBooking(saved)
    onChanged?.(saved)
    if (message) notify?.(message)
    if (saved.cleanupWarning) notify?.(saved.cleanupWarning, 'error')
  }

  const run = async (action, message) => {
    setBusy(true)
    setActionError('')
    try {
      const saved = await action()
      applied(saved, message)
      setDialog(null)
    } catch (err) {
      setActionError(err.message)
      // A stale version means someone else changed it: show the latest.
      if (err.status === 409) load()
    } finally {
      setBusy(false)
    }
  }

  const onStatusPick = (value) => {
    setActionError('')
    if (value === 'confirmed') {
      void run(() => setBookingStatus(token, booking.id, { version: booking.version, action: 'confirm' }), 'Booking confirmed.')
    } else if (value === 'cancelled') {
      setCancelReason('')
      setDialog({ kind: 'cancel' })
    } else if (value === 'partially_paid' || value === 'paid') {
      setTab('payments')
      setPaying(true)
    }
  }

  const openReceipt = async (payment) => {
    try {
      const { url } = await fetchReceiptUrl(token, payment.id)
      window.open(url, '_blank', 'noopener')
    } catch (err) {
      setActionError(err.message)
    }
  }

  if (editing && booking) {
    return (
      <BookingFormDrawer
        token={token}
        user={user}
        booking={booking}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false)
          applied(saved, 'Booking saved.')
        }}
      />
    )
  }

  const p = booking?.permissions ?? {}
  const cancelled = booking?.status === 'cancelled'
  const current = booking ? statusValue(booking) : 'pending'
  const statusOptions = booking
    ? [
        { value: 'pending', label: 'Pending', disabled: true },
        { value: 'confirmed', label: 'Confirmed', disabled: !p.canConfirm },
        { value: 'partially_paid', label: 'Partially paid', disabled: !p.canRecordPayment },
        { value: 'paid', label: 'Paid', disabled: !p.canRecordPayment },
        { value: 'cancelled', label: 'Cancelled', disabled: !p.canCancel },
      ]
    : []

  return (
    <>
      <DrawerShell
        labelledBy="booking-drawer-title"
        busy={busy}
        closeOnBack
        onClose={onClose}
        header={
          <div className="min-w-0">
            <h2 id="booking-drawer-title" className="truncate text-title text-ink">
              {booking ? booking.bookingNumber : 'Booking'}
            </h2>
          </div>
        }
        actions={
          booking ? (
            <>
              {p.canEdit ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Edit booking"
                  title="Edit booking"
                  className="flex h-8 w-8 items-center justify-center rounded-xs border border-line text-muted transition-colors hover:bg-ground hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/20"
                >
                  <LuPencil className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              {p.canDelete ? (
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'delete' })}
                  aria-label="Delete booking"
                  title="Delete booking"
                  className="flex h-8 w-8 items-center justify-center rounded-xs border border-danger/40 text-danger-strong transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-danger/20"
                >
                  <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </>
          ) : null
        }
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-busy={!booking && !loadError}>
          {loadError ? <ErrorLine message={loadError} /> : null}
          {!booking && !loadError ? <p className="text-body-sm text-muted">Loading booking...</p> : null}

          {booking ? (
            <>
              <div className="space-y-3 rounded-xs border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <BookingBadges status={booking.status} paymentStatus={booking.paymentStatus} />
                  <span className="inline-flex items-center gap-1.5 text-meta text-muted">
                    {booking.calendarEvent ? (
                      <>
                        <LuCalendarCheck className="h-4 w-4 text-accent-strong" aria-hidden="true" />
                        {booking.calendarEvent.status === 'cancelled' ? 'Cancelled on calendar' : 'On calendar'}
                      </>
                    ) : (
                      <>
                        <LuCalendarX className="h-4 w-4" aria-hidden="true" />
                        Not on calendar — no payment yet
                      </>
                    )}
                  </span>
                </div>
                <div>
                  <label htmlFor="booking-status-action" className="mb-1.5 block text-label font-medium text-ink">
                    Status
                  </label>
                  <Dropdown
                    id="booking-status-action"
                    className={field}
                    value={current}
                    disabled={cancelled || busy}
                    onChange={onStatusPick}
                    options={statusOptions.map((option) => ({ ...option, disabled: option.disabled && option.value !== current }))}
                  />
                  <p className="mt-1.5 text-meta text-muted">
                    {cancelled
                      ? `Cancelled ${formatDateTime(booking.cancelledAt)}${booking.cancelReason ? ` — ${booking.cancelReason}` : ''}. Read-only.`
                      : 'Partially paid and Paid follow the recorded payments; choosing one opens the payment form.'}
                  </p>
                </div>
                <dl className="grid grid-cols-3 gap-2">
                  <FieldTile label="Total" icon={LuIndianRupee}>
                    {formatMoney(booking.totalAmount)}
                  </FieldTile>
                  <FieldTile label="Paid">{formatMoney(booking.paid)}</FieldTile>
                  <FieldTile label="Balance" tone={booking.balance !== '0.00' && !cancelled ? 'accent' : undefined}>
                    {formatMoney(booking.balance)}
                  </FieldTile>
                </dl>
              </div>

              {actionError ? <ErrorLine message={actionError} /> : null}

              <SlidingTabs tabs={TABS} activeTab={tab} onChange={setTab} ariaLabel="Booking sections" idPrefix="booking" />

              {tab === 'overview' ? (
                <section id="booking-panel-overview" role="tabpanel" aria-labelledby="booking-tab-overview">
                  <dl className="grid grid-cols-2 gap-2">
                    <FieldTile label="Client" icon={LuUserRound} wide>
                      {booking.client.name}
                      {booking.client.phone || booking.client.email ? (
                        <span className="block text-meta font-normal text-muted">
                          {[booking.client.phone, booking.client.email].filter(Boolean).join(' · ')}
                        </span>
                      ) : null}
                    </FieldTile>
                    <FieldTile label={TRIP_TYPES[booking.tripType]?.label ?? 'Trip'} icon={LuMapPin} wide>
                      {booking.tripTitle}
                      {booking.tripType === 'resort' && booking.unitPrice ? (
                        <span className="block text-meta font-normal text-muted">{formatMoney(booking.unitPrice)} / night</span>
                      ) : null}
                      {booking.inCatalogue ? null : (
                        <span className="block text-meta font-normal text-danger-strong">No longer in catalogue</span>
                      )}
                    </FieldTile>
                    <FieldTile label="Travel" icon={LuCalendarDays} wide>
                      {formatTravel(booking.travelStart, booking.travelEnd)} · {booking.nights} night{booking.nights === 1 ? '' : 's'}
                    </FieldTile>
                    <FieldTile label="Members" icon={LuUsers}>
                      {booking.members}
                    </FieldTile>
                    <FieldTile label="Assigned staff" icon={LuUserRound}>
                      {booking.assignedUser?.username ?? 'Not assigned'}
                    </FieldTile>
                    {booking.crmDeal ? (
                      <FieldTile label="From CRM deal" icon={LuLayers} wide>
                        {booking.crmDeal.pipelineName ?? 'Pipeline'}
                        {canAccess('menu:crm') && booking.crmDeal.id !== currentDealId ? (
                          <Link
                            to={`/erp/crm?pipeline=${booking.crmDeal.pipelineId}&deal=${booking.crmDeal.id}`}
                            className="ml-2 text-meta font-medium text-accent-strong underline-offset-2 hover:underline"
                          >
                            Open in CRM
                          </Link>
                        ) : null}
                      </FieldTile>
                    ) : null}
                    <FieldTile label="Created" wide>
                      {formatDateTime(booking.createdAt)}
                      {booking.createdBy ? ` by ${booking.createdBy.username}` : ''}
                    </FieldTile>
                    {booking.notes ? (
                      <FieldTile label="Notes" icon={LuFileText} wide>
                        {booking.notes}
                      </FieldTile>
                    ) : null}
                  </dl>
                </section>
              ) : null}

              {tab === 'payments' ? (
                <section id="booking-panel-payments" role="tabpanel" aria-labelledby="booking-tab-payments" className="space-y-3">
                  {paying ? (
                    <PaymentForm
                      token={token}
                      booking={booking}
                      onCancel={() => setPaying(false)}
                      onSaved={(saved) => {
                        setPaying(false)
                        applied(saved, 'Payment recorded.')
                      }}
                    />
                  ) : p.canRecordPayment ? (
                    <button type="button" className={BUTTON.primary} onClick={() => setPaying(true)}>
                      Record payment
                    </button>
                  ) : null}
                  <Panel title={`Payments (${booking.payments.length})`}>
                    {booking.payments.length === 0 ? (
                      <p className="text-body-sm text-muted">No payments yet. The booking shows on the calendar once one is recorded.</p>
                    ) : (
                      <ul className="divide-y divide-line">
                        {booking.payments.map((payment) => (
                          <li key={payment.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <p className="text-body-sm font-medium text-ink">
                                {formatMoney(payment.amount)} · {formatDate(payment.paidAt)}
                              </p>
                              <p className="truncate text-meta text-muted">
                                {payment.invoiceId ? `Invoice ${payment.invoiceId}` : null}
                                {payment.invoiceId && payment.hasReceipt ? ' · ' : null}
                                {payment.hasReceipt ? (
                                  <button
                                    type="button"
                                    onClick={() => openReceipt(payment)}
                                    className="font-medium text-accent-strong underline-offset-2 hover:underline"
                                  >
                                    {payment.receiptName ?? 'Receipt'}
                                  </button>
                                ) : null}
                              </p>
                              {payment.note ? <p className="text-meta text-muted">{payment.note}</p> : null}
                              <p className="text-micro text-muted">Recorded by {payment.recordedBy?.username ?? '—'}</p>
                            </div>
                            {p.canRemovePayment ? (
                              <button
                                type="button"
                                onClick={() => setDialog({ kind: 'removePayment', payment })}
                                aria-label={`Remove payment of ${formatMoney(payment.amount)}`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs border border-danger/40 text-danger-strong transition-colors hover:bg-danger-soft"
                              >
                                <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                </section>
              ) : null}

              {tab === 'history' ? (
                <section id="booking-panel-history" role="tabpanel" aria-labelledby="booking-tab-history">
                  <BookingHistory token={token} bookingId={booking.id} version={booking.version} />
                </section>
              ) : null}
            </>
          ) : null}
        </div>
      </DrawerShell>

      <Alert
        open={dialog?.kind === 'cancel'}
        title="Cancel this booking?"
        description="Recorded payments are kept. The booking and its calendar event become read-only. This cannot be undone."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        confirmingLabel="Cancelling..."
        isConfirming={busy}
        confirmDisabled={!cancelReason.trim()}
        feedback={actionError || undefined}
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          run(
            () => setBookingStatus(token, booking.id, { version: booking.version, action: 'cancel', reason: cancelReason.trim() }),
            'Booking cancelled.',
          )
        }
      >
        <label htmlFor="cancel-reason" className="mb-1.5 block text-label font-medium text-ink">
          Reason
        </label>
        <textarea
          id="cancel-reason"
          rows={3}
          maxLength={1000}
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
          className="w-full rounded-xs border border-field bg-surface px-3 py-2 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
      </Alert>

      <Alert
        open={dialog?.kind === 'delete'}
        title="Delete this booking?"
        description="Only pending bookings without payments can be deleted. Its history is deleted with it."
        confirmLabel="Delete booking"
        isConfirming={busy}
        feedback={actionError || undefined}
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          setBusy(true)
          setActionError('')
          try {
            await deleteBooking(token, booking.id, booking.version)
            notify?.('Booking deleted.')
            onChanged?.(null)
            onClose()
          } catch (err) {
            setActionError(err.message)
            setBusy(false)
          }
        }}
      />

      <Alert
        open={dialog?.kind === 'removePayment'}
        title="Remove this payment?"
        description={
          dialog?.payment
            ? `${formatMoney(dialog.payment.amount)} paid on ${formatDate(dialog.payment.paidAt)} will be removed${
                dialog.payment.hasReceipt ? ' and its receipt deleted' : ''
              }. The removal is kept in History.`
            : ''
        }
        confirmLabel="Remove payment"
        confirmingLabel="Removing..."
        isConfirming={busy}
        feedback={actionError || undefined}
        onCancel={() => setDialog(null)}
        onConfirm={() => run(() => removeBookingPayment(token, booking.id, dialog.payment.id), 'Payment removed.')}
      />
    </>
  )
}
