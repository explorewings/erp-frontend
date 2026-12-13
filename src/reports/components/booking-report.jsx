import { useEffect, useMemo, useState } from 'react'
import { LuDownload } from 'react-icons/lu'
import Loader from '../../appcomponents/loader.jsx'
import Dropdown from '../../appcomponents/dropdown.jsx'
import BookingMonthChart from './booking-month-chart.jsx'
import { exportBookingReport, fetchBookingReport, fetchReportStaff } from '../../bookings/api.js'
import { formatMoney } from '../../bookings/lib/money.js'
import { PAYMENT_STATUS, STATUS, todayIst } from '../../bookings/lib/booking-rules.js'

/* ------------------------------------------------------------ periods */

const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** Period presets, computed from today in IST. Month numbers are 1-12. */
function presetRange(preset, today = todayIst()) {
  const [y, m] = today.split('-').map(Number)
  switch (preset) {
    case 'last_month': {
      const ly = m === 1 ? y - 1 : y
      const lm = m === 1 ? 12 : m - 1
      return { from: iso(ly, lm, 1), to: iso(ly, lm, lastDay(ly, lm)) }
    }
    case 'quarter': {
      const qm = Math.floor((m - 1) / 3) * 3 + 1
      return { from: iso(y, qm, 1), to: iso(y, qm + 2, lastDay(y, qm + 2)) }
    }
    case 'year':
      return { from: iso(y, 1, 1), to: iso(y, 12, 31) }
    case 'last_12': {
      const sy = m === 12 ? y : y - 1
      const sm = m === 12 ? 1 : m + 1
      return { from: iso(sy, sm, 1), to: iso(y, m, lastDay(y, m)) }
    }
    default:
      return { from: iso(y, m, 1), to: iso(y, m, lastDay(y, m)) }
  }
}

const ROLE_LABELS = { staff: 'Staff', admin: 'Admin', superadmin: 'Superadmin', superuser: 'Superuser' }

const PRESETS = [
  { id: 'month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'quarter', label: 'This quarter' },
  { id: 'year', label: 'This year' },
  { id: 'last_12', label: 'Last 12 months' },
  { id: 'custom', label: 'Custom' },
]

const monthLabel = (value) => {
  const [y, m] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
}
const count = (n) => new Intl.NumberFormat('en-IN').format(n)

const control =
  'h-9 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15 disabled:opacity-60'

/* ------------------------------------------------------------ pieces */

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
/** Headline money: whole rupees (paise stay in the tables' tooltips and the CSV). */
const inr = (value) => rupees.format(Math.round(Number(value ?? 0)))
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? '' : 's'}`

function Card({ title, caption, action, children, className = '' }) {
  return (
    <section className={`min-w-0 rounded-control border border-line bg-surface ${className}`}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="text-body-sm font-semibold text-ink">{title}</h3>
          {caption ? <p className="mt-0.5 text-meta text-muted">{caption}</p> : null}
        </div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

function Tile({ label, value, note, tone, children }) {
  return (
    <div className="min-w-0 rounded-control border border-line bg-surface p-4">
      <p className="text-label text-muted">{label}</p>
      <p className={`mt-1 truncate text-2xl font-semibold tabular-nums ${tone === 'accent' ? 'text-accent-strong' : 'text-ink'}`}>{value}</p>
      {children}
      {note ? <p className="mt-1 text-meta text-muted">{note}</p> : null}
    </div>
  )
}

/** A label, a thin single-hue bar for its share, and the figures. */
function ShareRow({ label, share, primary, secondary }) {
  return (
    <li className="grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-3 py-1.5">
      <span className="truncate text-body-sm text-ink">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-ground" aria-hidden="true">
        <span className="block h-full rounded-full bg-[#cc785c]" style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
      <span className="text-right text-body-sm tabular-nums text-ink">
        {primary}
        {secondary ? <span className="ml-2 text-meta text-muted">{secondary}</span> : null}
      </span>
    </li>
  )
}

/** Compact table: names left, numbers right, never stretched across a wide screen. */
function CompactTable({ columns, rows, onRowClick, rowLabel, empty }) {
  if (rows.length === 0) return <p className="text-body-sm text-muted">{empty}</p>
  return (
    <div className="-mx-4 overflow-x-auto">
      <table className="w-full text-body-sm">
        <thead>
          <tr className="border-b border-line text-label text-muted">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={`whitespace-nowrap px-4 pb-2 font-medium ${column.numeric ? 'text-right' : 'text-left'}`}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className={`border-b border-line last:border-b-0 ${onRowClick ? 'cursor-pointer hover:bg-ground focus-within:bg-ground' : ''}`}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((column, index) => (
                <td key={column.key} className={`whitespace-nowrap px-4 py-2 ${column.numeric ? 'text-right tabular-nums' : 'text-left'} text-ink`}>
                  {index === 0 && onRowClick ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onRowClick(row)
                      }}
                      aria-label={rowLabel?.(row)}
                      className="max-w-[14rem] truncate text-left font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    >
                      {column.render ? column.render(row) : row[column.key]}
                    </button>
                  ) : column.render ? (
                    column.render(row)
                  ) : (
                    row[column.key]
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const sumMoney = (rows, key) => rows.reduce((total, row) => total + Number(row[key] ?? 0), 0).toFixed(2)
const sumInt = (rows, key) => rows.reduce((total, row) => total + (row[key] ?? 0), 0)

/* ------------------------------------------------------------ report */

/**
 * Reports → Bookings: overall booking report for superadmin / superuser.
 * Booked and outstanding leave cancelled bookings out; "Received in period"
 * counts payments by their paid date.
 */
export default function BookingReport({ token }) {
  const [preset, setPreset] = useState('month')
  const [range, setRange] = useState(() => presetRange('month'))
  const [basis, setBasis] = useState('booked')
  const [tripType, setTripType] = useState('')
  const [assignedUserId, setAssignedUserId] = useState('')
  const [staff, setStaff] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const params = useMemo(
    () => ({ from: range.from, to: range.to, basis, tripType, assignedUserId }),
    [range, basis, tripType, assignedUserId],
  )
  const rangeValid = Boolean(range.from && range.to && range.from <= range.to)

  useEffect(() => {
    let alive = true
    fetchReportStaff(token)
      .then((rows) => alive && setStaff(Array.isArray(rows) ? rows : []))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [token])

  useEffect(() => {
    if (!rangeValid) return undefined
    let alive = true
    setLoading(true)
    setError('')
    fetchBookingReport(token, params)
      .then((result) => alive && setData(result))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [token, params, rangeValid])

  const exportCsv = async () => {
    setExporting(true)
    setExportError('')
    try {
      const { filename, csv } = await exportBookingReport(token, params)
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setExportError(err.message)
    } finally {
      setExporting(false)
    }
  }

  const t = data?.totals
  const months = data?.byMonth ?? []
  const staffRows = data?.byStaff ?? []
  const isEmpty = t ? t.bookings === 0 && t.paymentsInPeriod === 0 : false
  const collectedPct = t && Number(t.booked) > 0 ? Math.min(100, Math.round((Number(t.received) / Number(t.booked)) * 100)) : 0
  const withBalance = (data?.byPaymentStatus ?? [])
    .filter((row) => Number(row.outstanding) > 0)
    .reduce((total, row) => total + row.bookings, 0)
  const filteredStaffName =
    assignedUserId === 'none'
      ? 'no one (not assigned)'
      : assignedUserId
        ? (staff.find((person) => person.id === assignedUserId)?.username ?? null)
        : null

  return (
    <section className="w-full space-y-4" aria-busy={loading}>
      {/* Controls */}
      <div className="grid grid-cols-2 gap-2 rounded-control border border-line bg-surface p-3 sm:grid-cols-3 lg:grid-cols-7">
        <label className="text-label text-muted">
          Period
          <Dropdown
            className={`${control} mt-1`}
            value={preset}
            onChange={(next) => {
              setPreset(next)
              if (next !== 'custom') setRange(presetRange(next))
            }}
            options={PRESETS.map((option) => ({ value: option.id, label: option.label }))}
          />
        </label>
        <label className="text-label text-muted">
          From
          <input
            type="date"
            className={`${control} mt-1`}
            value={range.from}
            onChange={(event) => {
              setPreset('custom')
              setRange((current) => ({ ...current, from: event.target.value }))
            }}
          />
        </label>
        <label className="text-label text-muted">
          To
          <input
            type="date"
            className={`${control} mt-1`}
            value={range.to}
            min={range.from || undefined}
            onChange={(event) => {
              setPreset('custom')
              setRange((current) => ({ ...current, to: event.target.value }))
            }}
          />
        </label>
        <label className="text-label text-muted">
          Count bookings by
          <Dropdown
            className={`${control} mt-1`}
            value={basis}
            onChange={setBasis}
            options={[
              { value: 'booked', label: 'Booking date' },
              { value: 'travel', label: 'Travel date' },
            ]}
          />
        </label>
        <label className="text-label text-muted">
          Trip
          <Dropdown
            className={`${control} mt-1`}
            value={tripType}
            onChange={setTripType}
            options={[
              { value: '', label: 'All trips' },
              { value: 'resort', label: 'Resorts' },
              { value: 'package', label: 'Packages' },
            ]}
          />
        </label>
        <label className="text-label text-muted">
          Staff
          <Dropdown
            className={`${control} mt-1`}
            value={assignedUserId}
            onChange={setAssignedUserId}
            options={[
              { value: '', label: 'Everyone' },
              { value: 'none', label: 'Not assigned' },
              ...staff.map((person) => ({
                value: person.id,
                label: `${person.username} · ${ROLE_LABELS[person.role] ?? person.role}${person.active === false ? ' (inactive)' : ''}`,
              })),
            ]}
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting || !rangeValid}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xs bg-[#cc785c] px-3 text-body-sm font-medium text-white transition-colors hover:bg-[#b36a4e] disabled:opacity-60"
          >
            <LuDownload className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {!rangeValid ? (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-body-sm text-danger-strong">
          Pick a start date on or before the end date.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-body-sm text-danger-strong">
          {error}
        </p>
      ) : null}
      {exportError ? (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-body-sm text-danger-strong">
          {exportError}
        </p>
      ) : null}

      {loading && !data ? (
        <div className="flex h-48 items-center justify-center" role="status" aria-label="Loading the booking report">
          <Loader size={2} />
        </div>
      ) : t ? (
        isEmpty ? (
          <div className="flex flex-col items-center justify-center rounded-control border border-line bg-surface px-6 py-16 text-center">
            <h3 className="text-title text-ink">No bookings in this period</h3>
            <p className="mt-2 max-w-md text-body-sm text-muted">
              Try a longer period{assignedUserId || tripType ? ', or clear the Trip and Staff filters' : ''}.
            </p>
          </div>
        ) : (
          <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            {filteredStaffName ? (
              <p className="flex flex-wrap items-center gap-2 text-body-sm text-ink">
                Showing bookings assigned to <span className="font-semibold">{filteredStaffName}</span>
                <button
                  type="button"
                  onClick={() => setAssignedUserId('')}
                  className="rounded-pill border border-line px-2.5 py-0.5 text-meta font-medium text-muted hover:bg-ground hover:text-ink"
                >
                  Show everyone
                </button>
              </p>
            ) : null}

            {/* 1. The four numbers that matter */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Tile label="Bookings" value={count(t.liveBookings)} note={`${plural(t.travellers, 'traveller')} · ${plural(t.nights, 'night')}`} />
              <Tile label="Booked value" value={inr(t.booked)} note="Cancelled bookings not included" />
              <Tile label="Collected" value={inr(t.received)}>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-ground" role="img" aria-label={`${collectedPct}% of the booked value collected`}>
                  <div className="h-full rounded-full bg-[#cc785c]" style={{ width: `${collectedPct}%` }} />
                </div>
                <p className="mt-1 text-meta text-muted">{collectedPct}% of booked value</p>
              </Tile>
              <Tile
                label="Outstanding"
                value={inr(t.outstanding)}
                tone={Number(t.outstanding) > 0 ? 'accent' : undefined}
                note={withBalance ? `Still to collect on ${plural(withBalance, 'booking')}` : 'Nothing left to collect'}
              />
            </div>

            {/* 2. One line for the extras */}
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-muted">
              <span>
                <span className="font-semibold text-ink">{inr(t.receivedInPeriod)}</span> received in this period from{' '}
                {plural(t.paymentsInPeriod, 'payment')}
              </span>
              <span aria-hidden="true">·</span>
              {t.cancelled ? (
                <span className={Number(t.paidOnCancelled) > 0 ? 'font-medium text-danger-strong' : ''}>
                  {plural(t.cancelled, 'cancelled booking')} ({inr(t.cancelledValue)})
                  {Number(t.paidOnCancelled) > 0 ? ` — ${inr(t.paidOnCancelled)} was paid on them and may need a refund` : ''}
                </span>
              ) : (
                <span>No cancellations</span>
              )}
            </p>

            {/* 3. Trend + where bookings stand */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <Card
                className="xl:col-span-2"
                title={basis === 'travel' ? 'Booked vs collected, by travel month' : 'Booked vs collected, by booking month'}
                caption="Each column is the month's booked value: collected at the bottom, still outstanding on top."
              >
                <BookingMonthChart months={months} />
                <details className="mt-3">
                  <summary className="cursor-pointer text-meta font-medium text-accent-strong">Show as a table</summary>
                  <div className="mt-3">
                    <CompactTable
                      empty="Nothing in this period."
                      columns={[
                        { key: 'month', label: 'Month', render: (row) => (row.isTotal ? 'Total' : monthLabel(row.month)) },
                        { key: 'bookings', label: 'Bookings', numeric: true, render: (row) => count(row.bookings) },
                        { key: 'cancelled', label: 'Cancelled', numeric: true, render: (row) => count(row.cancelled) },
                        { key: 'booked', label: 'Booked', numeric: true, render: (row) => formatMoney(row.booked) },
                        { key: 'received', label: 'Collected', numeric: true, render: (row) => formatMoney(row.received) },
                        {
                          key: 'outstanding',
                          label: 'Outstanding',
                          numeric: true,
                          render: (row) => formatMoney(Math.max(0, Number(row.booked) - Number(row.received)).toFixed(2)),
                        },
                      ]}
                      rows={[
                        ...months.map((row) => ({ ...row, key: row.month })),
                        ...(months.length > 1
                          ? [
                              {
                                key: 'total',
                                isTotal: true,
                                bookings: sumInt(months, 'bookings'),
                                cancelled: sumInt(months, 'cancelled'),
                                booked: sumMoney(months, 'booked'),
                                received: sumMoney(months, 'received'),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                </details>
              </Card>

              <Card title="Where bookings stand" caption="Share of bookings in this period.">
                <p className="text-label font-medium uppercase tracking-[0.08em] text-muted">Status</p>
                <ul className="mt-1">
                  {['pending', 'confirmed', 'cancelled'].map((key) => {
                    const row = data.byStatus.find((r) => r.status === key)
                    const n = row?.bookings ?? 0
                    return (
                      <ShareRow
                        key={key}
                        label={STATUS[key].label}
                        share={t.bookings ? n / t.bookings : 0}
                        primary={count(n)}
                        secondary={row ? inr(row.value) : null}
                      />
                    )
                  })}
                </ul>
                <p className="mt-4 text-label font-medium uppercase tracking-[0.08em] text-muted">Payment (active bookings)</p>
                <ul className="mt-1">
                  {['unpaid', 'partially_paid', 'paid'].map((key) => {
                    const row = data.byPaymentStatus.find((r) => r.paymentStatus === key)
                    const n = row?.bookings ?? 0
                    return (
                      <ShareRow
                        key={key}
                        label={PAYMENT_STATUS[key].label}
                        share={t.liveBookings ? n / t.liveBookings : 0}
                        primary={count(n)}
                        secondary={row && Number(row.outstanding) > 0 ? `${inr(row.outstanding)} due` : null}
                      />
                    )
                  })}
                </ul>
              </Card>
            </div>

            {/* 4. People and trips */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <Card title="By staff" caption={assignedUserId ? 'Filtered to one person.' : 'Click a name to see only their bookings.'}>
                <CompactTable
                  empty="Nothing in this period."
                  onRowClick={assignedUserId ? undefined : (row) => setAssignedUserId(row.user?.id ?? 'none')}
                  rowLabel={(row) => `Show only bookings assigned to ${row.user?.username ?? 'no one'}`}
                  columns={[
                    { key: 'user', label: 'Staff', render: (row) => row.user?.username ?? 'Not assigned' },
                    { key: 'bookings', label: 'Bookings', numeric: true, render: (row) => count(row.bookings) },
                    { key: 'booked', label: 'Booked', numeric: true, render: (row) => inr(row.booked) },
                    { key: 'received', label: 'Collected', numeric: true, render: (row) => inr(row.received) },
                    { key: 'outstanding', label: 'Outstanding', numeric: true, render: (row) => inr(row.outstanding) },
                  ]}
                  rows={staffRows.map((row) => ({ ...row, key: row.user?.id ?? 'none' }))}
                />
              </Card>
              <Card title="Top trips" caption="Highest booked value first (up to 15).">
                <CompactTable
                  empty="Nothing in this period."
                  columns={[
                    {
                      key: 'tripTitle',
                      label: 'Trip',
                      render: (row) => (
                        <span className="block max-w-[16rem] truncate" title={row.tripTitle}>
                          {row.tripTitle}
                          <span className="ml-1.5 text-meta text-muted">{row.tripType === 'package' ? 'Package' : 'Resort'}</span>
                        </span>
                      ),
                    },
                    { key: 'bookings', label: 'Bookings', numeric: true, render: (row) => count(row.bookings) },
                    { key: 'travellers', label: 'Travellers', numeric: true, render: (row) => count(row.travellers) },
                    { key: 'booked', label: 'Booked', numeric: true, render: (row) => inr(row.booked) },
                  ]}
                  rows={(data.topTrips ?? []).map((row) => ({ ...row, key: `${row.tripType}:${row.tripTitle}` }))}
                />
              </Card>
            </div>
          </div>
        )
      ) : null}
    </section>
  )
}
