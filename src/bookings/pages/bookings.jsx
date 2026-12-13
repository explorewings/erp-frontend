import { useCallback, useEffect, useState } from 'react'
import { LuFilter, LuPlus, LuX } from 'react-icons/lu'
import { useAuth } from '../../authetication/auth-context.js'
import Loader from '../../appcomponents/loader.jsx'
import Toast from '../../appcomponents/toast.jsx'
import Dropdown from '../../appcomponents/dropdown.jsx'
import SlidingTabs from '../../crm/components/sliding-tabs.jsx'
import { fetchBookings, fetchLookup } from '../api.js'
import { isSuperRole } from '../lib/booking-rules.js'
import BookingCards from '../components/booking-cards.jsx'
import BookingDrawer from '../components/booking-drawer.jsx'
import BookingFormDrawer from '../components/booking-form-drawer.jsx'
import BookingsTable from '../components/bookings-table.jsx'

const LIMIT = 20
const TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'cancelled', label: 'Cancelled' },
]
const EMPTY_FILTERS = { q: '', paymentStatus: '', tripType: '', travelFrom: '', travelTo: '', assignedUserId: '' }

const control =
  'h-9 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15'
const iconButton =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-xs bg-[#cc785c] text-white transition-colors hover:bg-[#b36a4e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30 sm:h-9 sm:w-9 md:h-10 md:w-10'

/** Booking list (docs/booking-plan.md §13.1) — composed like the Clients page. */
export default function Bookings() {
  const { token, user } = useAuth()
  const isSuper = isSuperRole(user?.role)
  const [tab, setTab] = useState('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [staff, setStaff] = useState([])
  const [toast, setToast] = useState(null)

  // Search is typed freely; the list follows it after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => (current.q === search.trim() ? current : { ...current, q: search.trim() }))
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!isSuper) return undefined
    let alive = true
    fetchLookup(token, 'staff')
      .then((rows) => alive && setStaff(Array.isArray(rows) ? rows : []))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [token, isSuper])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    fetchBookings(token, {
      page,
      limit: LIMIT,
      status: tab === 'all' ? undefined : [tab],
      paymentStatus: filters.paymentStatus ? [filters.paymentStatus] : undefined,
      tripType: filters.tripType,
      travelFrom: filters.travelFrom,
      travelTo: filters.travelTo,
      assignedUserId: filters.assignedUserId,
      q: filters.q,
    })
      .then((result) => {
        if (!alive) return
        setData(result)
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [token, page, tab, filters, refreshKey])

  const notify = useCallback((message, type = 'success') => setToast({ message, type, key: Date.now() }), [])
  const setFilterValue = (key) => (value) => {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }
  const setFilter = (key) => (event) => setFilterValue(key)(event.target.value)
  const activeFilterCount = ['paymentStatus', 'tripType', 'travelFrom', 'travelTo', 'assignedUserId'].filter(
    (key) => filters[key],
  ).length
  const listProps = {
    items: data.items,
    loading,
    error,
    page,
    totalPages: data.totalPages,
    total: data.total,
    onPrevious: () => setPage((current) => Math.max(1, current - 1)),
    onNext: () => setPage((current) => Math.min(data.totalPages, current + 1)),
    onView: (booking) => setOpenId(booking.id),
  }
  const isEmpty = !loading && !error && data.total === 0 && tab === 'all' && !filters.q && activeFilterCount === 0

  return (
    <>
      <section className="relative flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex w-full items-center justify-between gap-2 md:gap-3 md:px-4">
          <div className="min-w-0 overflow-x-auto">
            <SlidingTabs
              tabs={TABS}
              activeTab={tab}
              onChange={(next) => {
                setTab(next)
                setPage(1)
              }}
              ariaLabel="Booking status"
              idPrefix="bookings"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="booking-filters"
              aria-label={activeFilterCount ? `Filters (${activeFilterCount} on)` : 'Filters'}
              className={`${iconButton} relative`}
            >
              <LuFilter className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              {activeFilterCount ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-pill bg-ink px-1 text-[10px] font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <button type="button" onClick={() => setCreating(true)} aria-label="New booking" title="New booking" className={iconButton}>
              <LuPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="w-full md:px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search booking number, client, phone or trip"
              aria-label="Search bookings"
              className={`${control} sm:max-w-md`}
            />
          </div>
          {filtersOpen ? (
            <div
              id="booking-filters"
              className="mt-2 grid grid-cols-2 gap-2 rounded-xs border border-line bg-surface p-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              <label className="text-label text-muted">
                Payment
                <Dropdown
                  className={`${control} mt-1`}
                  value={filters.paymentStatus}
                  onChange={setFilterValue('paymentStatus')}
                  options={[
                    { value: '', label: 'Any' },
                    { value: 'unpaid', label: 'Unpaid' },
                    { value: 'partially_paid', label: 'Partially paid' },
                    { value: 'paid', label: 'Paid' },
                  ]}
                />
              </label>
              <label className="text-label text-muted">
                Trip
                <Dropdown
                  className={`${control} mt-1`}
                  value={filters.tripType}
                  onChange={setFilterValue('tripType')}
                  options={[
                    { value: '', label: 'Any' },
                    { value: 'resort', label: 'Resort' },
                    { value: 'package', label: 'Package' },
                  ]}
                />
              </label>
              <label className="text-label text-muted">
                Travelling from
                <input type="date" className={`${control} mt-1`} value={filters.travelFrom} onChange={setFilter('travelFrom')} />
              </label>
              <label className="text-label text-muted">
                Travelling to
                <input type="date" className={`${control} mt-1`} value={filters.travelTo} onChange={setFilter('travelTo')} />
              </label>
              {isSuper ? (
                <label className="text-label text-muted">
                  Staff
                  <Dropdown
                    className={`${control} mt-1`}
                    value={filters.assignedUserId}
                    onChange={setFilterValue('assignedUserId')}
                    options={[{ value: '', label: 'Anyone' }, ...staff.map((person) => ({ value: person.id, label: person.username }))]}
                  />
                </label>
              ) : null}
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setFilters((current) => ({ ...EMPTY_FILTERS, q: current.q }))
                    setPage(1)
                  }}
                  disabled={!activeFilterCount}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xs border border-line px-3 text-body-sm font-medium text-ink transition-colors hover:bg-ground disabled:opacity-50"
                >
                  <LuX className="h-4 w-4" aria-hidden="true" />
                  Clear filters
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto" aria-busy={loading}>
          <div className={`min-h-full ${loading ? 'blur-sm' : ''}`}>
            <div className="flex min-h-full w-full flex-col p-0 pb-16 md:p-4">
              {isEmpty ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                  <h2 className="text-title text-ink">No bookings yet</h2>
                  <p className="mt-2 max-w-md text-body-sm text-muted">
                    Bookings you create for clients — a resort stay or a package — appear here with their payments and history.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-xs bg-[#cc785c] px-4 text-body-sm font-medium text-white transition-colors hover:bg-[#b36a4e]"
                  >
                    <LuPlus className="h-4 w-4" aria-hidden="true" />
                    New booking
                  </button>
                </div>
              ) : (
                <section id={`bookings-panel-${tab}`} role="tabpanel" aria-labelledby={`bookings-tab-${tab}`}>
                  <BookingsTable {...listProps} />
                  <BookingCards {...listProps} />
                </section>
              )}
            </div>
          </div>
          {loading ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center" role="status" aria-label="Loading bookings">
              <Loader size={2.2} />
            </div>
          ) : null}
        </div>
      </section>

      {creating ? (
        <BookingFormDrawer
          token={token}
          user={user}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false)
            setPage(1)
            setRefreshKey((current) => current + 1)
            setOpenId(saved.id)
            notify(`${saved.bookingNumber} created.`)
          }}
        />
      ) : null}

      {openId ? (
        <BookingDrawer
          key={openId}
          token={token}
          user={user}
          bookingId={openId}
          notify={notify}
          onClose={() => setOpenId(null)}
          onChanged={() => setRefreshKey((current) => current + 1)}
        />
      ) : null}

      <Toast
        key={toast?.key}
        open={Boolean(toast)}
        message={toast?.message}
        type={toast?.type}
        centerWithinMain
        onClose={() => setToast(null)}
      />
    </>
  )
}
