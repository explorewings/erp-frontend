import { useEffect, useMemo, useState } from 'react'
import SlidingTabs from '../../crm/components/sliding-tabs.jsx'
import DrawerShell, { BUTTON, ErrorLine } from '../../calendar/components/drawer-shell.jsx'
import { assignBooking, createBooking, fetchLookup, updateBooking } from '../api.js'
import { formatMoney, fromPaise, isValidMoney, toPaise } from '../lib/money.js'
import { isSuperRole, nightsBetween } from '../lib/booking-rules.js'
import LookupPicker from './lookup-picker.jsx'
import Dropdown from '../../appcomponents/dropdown.jsx'

const CLIENT_TABS = [
  { id: 'existing', label: 'Existing' },
  { id: 'new', label: 'New' },
]
const TRIP_TABS = [
  { id: 'resort', label: 'Resort' },
  { id: 'package', label: 'Package' },
]
const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'partially_paid', label: 'Partially paid', disabled: true },
  { value: 'paid', label: 'Paid', disabled: true },
  { value: 'cancelled', label: 'Cancelled', disabled: true },
]

const field =
  'h-10 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15 disabled:bg-ground'
const labelClass = 'mb-1.5 block text-label font-medium text-ink'

const describeClient = (row) => ({ title: row.name, meta: [row.phone, row.email].filter(Boolean).join(' · ') })
const describeResort = (row) => ({ title: row.location, meta: `${formatMoney(row.price)} / night` })
const packageTitle = (row) => [row.location, row.category].filter(Boolean).join(' · ') || `Package #${row.id}`
const describePackage = (row) => ({
  title: packageTitle(row),
  meta: [formatMoney(row.price ?? 0), row.totalDays ? `${row.totalDays} days` : null].filter(Boolean).join(' · '),
})

function Section({ title, children }) {
  return (
    <section className="space-y-3 rounded-xs border border-line bg-surface p-4">
      <h3 className="text-label font-medium text-ink">{title}</h3>
      {children}
    </section>
  )
}

function Chip({ title, meta, note, hint, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xs border border-accent/40 bg-accent-soft px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-body-sm font-medium text-accent-strong">{title}</p>
        {meta ? <p className="truncate text-meta text-muted">{meta}</p> : null}
        {note ? <p className="text-meta text-danger-strong">{note}</p> : null}
        {hint ? <p className="text-meta text-muted">{hint}</p> : null}
      </div>
      {onChange ? (
        <button type="button" onClick={onChange} className="shrink-0 text-label font-medium text-accent-strong underline-offset-2 hover:underline">
          Change
        </button>
      ) : null}
    </div>
  )
}

/**
 * Create / edit a booking (docs/booking-plan.md §12 "Booking form drawer").
 * `booking` is the details object when editing, null when creating.
 * `crmDeal` ({ id, pipelineName, client }) creates the booking from a CRM deal:
 * the client is the deal's client and cannot be changed.
 */
export default function BookingFormDrawer({ token, user, booking = null, crmDeal = null, onClose, onSaved }) {
  const editing = Boolean(booking)
  const canAssign = isSuperRole(user?.role)
  // A booking tied to a CRM deal keeps the deal's client.
  const clientLocked = Boolean(crmDeal) || Boolean(booking?.crmDeal)

  const [clientMode, setClientMode] = useState('existing')
  const [client, setClient] = useState(editing ? booking.client : crmDeal?.client ?? null)
  const [changingClient, setChangingClient] = useState(!editing && !crmDeal)
  const [newClient, setNewClient] = useState({ name: '', email: '', phoneNumber: '' })
  const [existingClientConflict, setExistingClientConflict] = useState(null)

  const [tripType, setTripType] = useState(editing ? booking.tripType : 'resort')
  const [resort, setResort] = useState(null)
  const [pkg, setPkg] = useState(null)
  const [changingTrip, setChangingTrip] = useState(!editing)

  const [travelStart, setTravelStart] = useState(editing ? booking.travelStart : '')
  const [travelEnd, setTravelEnd] = useState(editing ? booking.travelEnd : '')
  const [members, setMembers] = useState(editing ? String(booking.members) : '1')
  const [notes, setNotes] = useState(editing ? booking.notes ?? '' : '')
  const [status, setStatus] = useState('pending')
  const [assignedUserId, setAssignedUserId] = useState(editing ? booking.assignedUser?.id ?? '' : '')
  const [staff, setStaff] = useState([])

  // Total: a typed value wins until it is reset (§5 rule 2).
  const [manualTotal, setManualTotal] = useState(editing && booking.totalOverridden ? booking.totalAmount : '')
  const [totalTouched, setTotalTouched] = useState(editing && booking.totalOverridden)
  const [resetTotal, setResetTotal] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!canAssign) return undefined
    let alive = true
    fetchLookup(token, 'staff')
      .then((rows) => alive && setStaff(Array.isArray(rows) ? rows : []))
      .catch(() => alive && setStaff([]))
    return () => {
      alive = false
    }
  }, [token, canAssign])

  const nights = nightsBetween(travelStart, travelEnd)
  const tripChanged = editing && changingTrip && (tripType === 'resort' ? Boolean(resort) : Boolean(pkg))
  // Per-night price: the picked resort, else the booking's snapshot when it stays a resort booking.
  const unitPrice =
    tripType === 'resort' ? (resort ? resort.price : editing && booking.tripType === 'resort' && !tripChanged ? booking.unitPrice : null) : null
  const calculatedTotal = useMemo(() => {
    if (tripType === 'resort') {
      if (unitPrice === null || unitPrice === undefined || !nights) return null
      return fromPaise(toPaise(Number(unitPrice).toFixed(2)) * nights)
    }
    if (pkg) return Number(pkg.price ?? 0).toFixed(2)
    if (editing && booking.tripType === 'package') return booking.totalAmount
    return null
  }, [tripType, unitPrice, nights, pkg, editing, booking])
  const shownTotal = totalTouched ? manualTotal : calculatedTotal ?? ''

  const pickPackage = (row) => {
    setPkg(row)
    if (!totalTouched) setManualTotal('')
  }

  const validate = () => {
    if (!editing || changingClient) {
      if (clientMode === 'existing' && !client) return 'Choose a client.'
      if (clientMode === 'new') {
        if (!newClient.name.trim()) return 'Enter the new client’s name.'
        if (!newClient.email.trim() && !newClient.phoneNumber.trim()) return 'Give the new client an email or phone number.'
      }
    }
    if ((!editing || changingTrip) && !(tripType === 'resort' ? resort : pkg)) {
      return tripType === 'resort' ? 'Choose a resort.' : 'Choose a package.'
    }
    if (!travelStart || !travelEnd) return 'Enter the travel start and end dates.'
    if (travelEnd < travelStart) return 'Travel end must be on or after travel start.'
    const count = Number(members)
    if (!Number.isInteger(count) || count < 1 || count > 500) return 'Members must be between 1 and 500.'
    if (totalTouched && !isValidMoney(manualTotal)) return 'Enter the total as a number with at most 2 decimals.'
    if (notes.length > 4000) return 'Notes can be at most 4000 characters.'
    return ''
  }

  const clientPayload = () =>
    clientMode === 'existing'
      ? { mode: 'existing', clientId: client.id }
      : {
          mode: 'new',
          name: newClient.name.trim(),
          email: newClient.email.trim() || undefined,
          phoneNumber: newClient.phoneNumber.trim() || undefined,
        }

  const submit = async (event) => {
    event.preventDefault()
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError('')
    setExistingClientConflict(null)
    try {
      let saved
      if (!editing) {
        saved = await createBooking(token, {
          client: clientPayload(),
          crmDealId: crmDeal?.id,
          tripType,
          resortId: tripType === 'resort' ? resort.id : undefined,
          packageId: tripType === 'package' ? pkg.id : undefined,
          travelStart,
          travelEnd,
          members: Number(members),
          notes: notes.trim() || undefined,
          totalAmount: totalTouched ? manualTotal.trim() : undefined,
          assignedUserId: canAssign && assignedUserId ? assignedUserId : undefined,
          confirm: status === 'confirmed',
        })
      } else {
        const payload = { version: booking.version }
        if (changingClient) payload.client = clientPayload()
        if (tripChanged) {
          payload.tripType = tripType
          if (tripType === 'resort') payload.resortId = resort.id
          else payload.packageId = pkg.id
        }
        if (travelStart !== booking.travelStart) payload.travelStart = travelStart
        if (travelEnd !== booking.travelEnd) payload.travelEnd = travelEnd
        if (Number(members) !== booking.members) payload.members = Number(members)
        if ((notes.trim() || null) !== (booking.notes ?? null)) payload.notes = notes.trim() || null
        if (totalTouched && manualTotal.trim() !== booking.totalAmount) payload.totalAmount = manualTotal.trim()
        if (resetTotal && !totalTouched) payload.totalAmount = null
        saved = await updateBooking(token, booking.id, payload)
        if (canAssign && (assignedUserId || null) !== (booking.assignedUser?.id ?? null)) {
          saved = await assignBooking(token, booking.id, { version: saved.version, assignedUserId: assignedUserId || null })
        }
      }
      onSaved(saved)
    } catch (err) {
      if (err.code === 'CLIENT_EXISTS' && err.data?.client) setExistingClientConflict(err.data.client)
      setError(err.message)
      setBusy(false)
    }
  }

  const tripChip = () => {
    if (!editing || changingTrip) return null
    return (
      <Chip
        title={booking.tripTitle}
        meta={booking.tripType === 'resort' ? `Resort · ${formatMoney(booking.unitPrice ?? 0)} / night` : 'Package'}
        note={booking.inCatalogue ? null : 'No longer in catalogue'}
        onChange={() => setChangingTrip(true)}
      />
    )
  }

  return (
    <DrawerShell
      labelledBy="booking-form-title"
      busy={busy}
      closeOnBack
      onClose={onClose}
      header={
        <h2 id="booking-form-title" className="truncate text-title text-ink">
          {editing ? `Edit ${booking.bookingNumber}` : 'New booking'}
        </h2>
      }
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" aria-busy={busy} noValidate>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="space-y-4">
          <div className="space-y-4">
          <Section title="Client">
            {clientLocked ? (
              <Chip
                title={client?.name}
                meta={[client?.phone ?? client?.phoneNumber, client?.email].filter(Boolean).join(' · ')}
                hint={`From CRM deal${(crmDeal ?? booking?.crmDeal)?.pipelineName ? ` · ${(crmDeal ?? booking.crmDeal).pipelineName}` : ''} — the client can’t be changed.`}
              />
            ) : editing && !changingClient ? (
              <Chip
                title={booking.client.name}
                meta={[booking.client.phone, booking.client.email].filter(Boolean).join(' · ')}
                onChange={() => {
                  setChangingClient(true)
                  setClient(null)
                }}
              />
            ) : (
              <>
                <SlidingTabs tabs={CLIENT_TABS} activeTab={clientMode} onChange={setClientMode} ariaLabel="Client" />
                {clientMode === 'existing' ? (
                  client ? (
                    <Chip title={client.name} meta={[client.phone, client.email].filter(Boolean).join(' · ')} onChange={() => setClient(null)} />
                  ) : (
                    <LookupPicker
                      token={token}
                      kind="clients"
                      label="Clients"
                      placeholder="Search by name, phone or email"
                      selectedId={client?.id}
                      onSelect={setClient}
                      describe={describeClient}
                    />
                  )
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="new-client-name" className={labelClass}>
                        Name
                      </label>
                      <input
                        id="new-client-name"
                        className={field}
                        maxLength={200}
                        value={newClient.name}
                        onChange={(e) => setNewClient((c) => ({ ...c, name: e.target.value }))}
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="new-client-phone" className={labelClass}>
                          Phone
                        </label>
                        <input
                          id="new-client-phone"
                          type="tel"
                          className={field}
                          maxLength={40}
                          value={newClient.phoneNumber}
                          onChange={(e) => setNewClient((c) => ({ ...c, phoneNumber: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="new-client-email" className={labelClass}>
                          Email
                        </label>
                        <input
                          id="new-client-email"
                          type="email"
                          className={field}
                          maxLength={320}
                          value={newClient.email}
                          onChange={(e) => setNewClient((c) => ({ ...c, email: e.target.value }))}
                        />
                      </div>
                    </div>
                    <p className="text-meta text-muted">Email or phone is required. The client is added to Clients when you save.</p>
                  </div>
                )}
              </>
            )}
          </Section>

          <Section title="Trip">
            {tripChip() ?? (
              <>
                <SlidingTabs tabs={TRIP_TABS} activeTab={tripType} onChange={setTripType} ariaLabel="Trip type" />
                {tripType === 'resort' ? (
                  resort ? (
                    <Chip title={resort.location} meta={`${formatMoney(resort.price)} / night`} onChange={() => setResort(null)} />
                  ) : (
                    <LookupPicker
                      token={token}
                      kind="resorts"
                      emptyHint="New resorts are added on the Resorts page."
                      label="Resorts"
                      placeholder="Search resorts"
                      selectedId={resort?.id}
                      onSelect={setResort}
                      describe={describeResort}
                    />
                  )
                ) : pkg ? (
                  <Chip title={packageTitle(pkg)} meta={describePackage(pkg).meta} onChange={() => setPkg(null)} />
                ) : (
                  <LookupPicker
                    token={token}
                    kind="packages"
                    emptyHint="New packages are added on the Packages page."
                    label="Packages"
                    placeholder="Search packages"
                    selectedId={pkg?.id}
                    onSelect={pickPackage}
                    describe={describePackage}
                  />
                )}
              </>
            )}
          </Section>
          </div>

          <div className="space-y-4">
          <Section title="Dates and money">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="travel-start" className={labelClass}>
                  Travel start
                </label>
                <input id="travel-start" type="date" className={field} value={travelStart} onChange={(e) => setTravelStart(e.target.value)} />
              </div>
              <div>
                <label htmlFor="travel-end" className={labelClass}>
                  Travel end
                </label>
                <input
                  id="travel-end"
                  type="date"
                  className={field}
                  min={travelStart || undefined}
                  value={travelEnd}
                  onChange={(e) => setTravelEnd(e.target.value)}
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="members" className={labelClass}>
                  Members
                </label>
                <input
                  id="members"
                  type="number"
                  min={1}
                  max={500}
                  className={field}
                  value={members}
                  onChange={(e) => setMembers(e.target.value)}
                />
              </div>
            </div>
            <p className="text-meta text-muted">
              {nights ? `${nights} night${nights === 1 ? '' : 's'}` : 'Pick both dates to see the nights.'}
              {tripType === 'resort' && unitPrice !== null && unitPrice !== undefined && nights
                ? ` · ${formatMoney(Number(unitPrice).toFixed(2))} × ${nights} = ${formatMoney(calculatedTotal)}`
                : ''}
              {tripType === 'package' && pkg?.totalDays ? ` · Package is ${pkg.totalDays} days` : ''}
            </p>
            <div>
              <label htmlFor="total-amount" className={labelClass}>
                Total (₹)
              </label>
              <input
                id="total-amount"
                inputMode="decimal"
                className={field}
                value={shownTotal}
                placeholder={tripType === 'resort' ? 'Calculated from the dates' : 'From the package price'}
                onChange={(e) => {
                  setTotalTouched(true)
                  setResetTotal(false)
                  setManualTotal(e.target.value)
                }}
              />
              {totalTouched ? (
                <p className="mt-1.5 text-meta text-muted">
                  Manual total — date changes will not recalculate it.{' '}
                  <button
                    type="button"
                    className="font-medium text-accent-strong underline-offset-2 hover:underline"
                    onClick={() => {
                      setTotalTouched(false)
                      setManualTotal('')
                      setResetTotal(true)
                    }}
                  >
                    Use the calculated total
                  </button>
                </p>
              ) : null}
            </div>
          </Section>

          <Section title="Status and notes">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {editing ? (
              <p className="text-body-sm text-muted">Change the status from the booking’s details.</p>
            ) : (
              <div>
                <label htmlFor="booking-status" className={labelClass}>
                  Status
                </label>
                <Dropdown id="booking-status" className={field} value={status} onChange={setStatus} options={STATUS_OPTIONS} />
                <p className="mt-1.5 text-meta text-muted">Partially paid and Paid follow the payments you record after saving.</p>
              </div>
            )}
            {canAssign ? (
              <div>
                <label htmlFor="assigned-staff" className={labelClass}>
                  Assigned staff
                </label>
                <Dropdown
                  id="assigned-staff"
                  className={field}
                  value={assignedUserId}
                  onChange={setAssignedUserId}
                  options={[{ value: '', label: 'Not assigned' }, ...staff.map((person) => ({ value: person.id, label: person.username }))]}
                />
              </div>
            ) : null}
            </div>
            <div>
              <label htmlFor="booking-notes" className={labelClass}>
                Notes
              </label>
              <textarea
                id="booking-notes"
                rows={3}
                maxLength={4000}
                className={`${field} h-auto py-2`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </Section>
          </div>
          </div>

          {error ? <ErrorLine message={error} /> : null}
          {existingClientConflict ? (
            <button
              type="button"
              className={BUTTON.neutral}
              onClick={() => {
                setClientMode('existing')
                setClient({ id: existingClientConflict.id, name: existingClientConflict.name })
                setExistingClientConflict(null)
                setError('')
              }}
            >
              Use existing client: {existingClientConflict.name}
            </button>
          ) : null}
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-line bg-surface p-4">
          <button type="button" className={BUTTON.neutral} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={BUTTON.primary} disabled={busy}>
            {busy ? 'Saving...' : editing ? 'Save changes' : 'Create booking'}
          </button>
        </footer>
      </form>
    </DrawerShell>
  )
}
