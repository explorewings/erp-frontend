import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuPlus, LuSearch } from 'react-icons/lu'
import { useAuth } from '../../authetication/auth-context.js'
import Loader from '../../appcomponents/loader.jsx'
import PageBar from '../../appcomponents/page-bar.jsx'
import Toast from '../../appcomponents/toast.jsx'
import { fetchBookings } from '../api.js'
import { isSuperRole } from '../lib/booking-rules.js'
import BookingCards from '../components/booking-cards.jsx'
import PackageFooter from '../../packages/components/footer.jsx'
import BookingFilterMenu from '../components/booking-filter-menu.jsx'
import BookingUserMenu from '../components/booking-user-menu.jsx'
import BookingDrawer from '../components/booking-drawer.jsx'
import BookingFormDrawer from '../components/booking-form-drawer.jsx'

const LIMIT = 50
const EMPTY_FILTERS = { status: '', paymentStatus: '' }

const iconButton =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-xs bg-[#cc785c] text-white transition-colors hover:bg-[#b36a4e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30 sm:h-9 sm:w-9 md:h-10 md:w-10'

/** Booking list (docs/booking-plan.md §13.1) — composed like the Clients page. */
export default function Bookings() {
  const { token, user } = useAuth()
  const isSuper = isSuperRole(user?.role)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [staffFilter, setStaffFilter] = useState(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState(null)

  // Typed freely; the list follows after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    fetchBookings(token, {
      page,
      limit: LIMIT,
      status: filters.status ? [filters.status] : undefined,
      paymentStatus: filters.paymentStatus ? [filters.paymentStatus] : undefined,
      q: query || undefined,
      assignedUserId: staffFilter?.id,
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
  }, [token, page, filters, query, staffFilter, refreshKey])

  const notify = useCallback((message, type = 'success') => setToast({ message, type, key: Date.now() }), [])
  const pager = {
    page,
    totalPages: data.totalPages,
    total: data.total,
    onPrevious: () => setPage((current) => Math.max(1, current - 1)),
    onNext: () => setPage((current) => Math.min(data.totalPages, current + 1)),
    canPrevious: page > 1 && !loading,
    canNext: page < data.totalPages && !loading,
  }
  const isEmpty = !loading && !error && data.total === 0 && !query && !staffFilter && !filters.status && !filters.paymentStatus

  return (
    <>
      <section className="relative flex min-h-0 flex-1 flex-col md:gap-4">
        <PageBar className="justify-between max-sm:gap-1.5">
          <label className="relative min-w-0 flex-1 sm:max-w-sm">
            <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search bookings"
              aria-label="Search bookings by booking number, client, phone or trip"
              className="h-8 w-full rounded-xs border border-field bg-surface pl-9 pr-3 text-body-sm text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/15 sm:h-9 md:h-10"
            />
          </label>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-3">
            {isSuper ? (
              <BookingUserMenu
                token={token}
                value={staffFilter}
                onChange={(next) => {
                  setStaffFilter(next)
                  setPage(1)
                }}
                buttonClassName={iconButton}
              />
            ) : null}
            <BookingFilterMenu
              value={filters}
              onChange={(next) => {
                setFilters(next)
                setPage(1)
              }}
              buttonClassName={iconButton}
            />
            <button type="button" onClick={() => setCreating(true)} aria-label="New booking" title="New booking" className={iconButton}>
              <LuPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
          </div>
        </PageBar>

        <div className="relative -mx-4 min-h-0 flex-1 overflow-y-auto px-4 sm:-mx-8 sm:px-8 md:mx-0 md:px-0" aria-busy={loading}>
          <div className={`min-h-full ${loading ? 'blur-sm' : ''}`}>
            <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col pb-24 pt-4 md:p-4">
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
                <section aria-label="Bookings">
                  <BookingCards items={data.items} loading={loading} error={error} onView={(booking) => setOpenId(booking.id)} />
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

        {isEmpty ? null : (
          <>
            <PackageFooter {...pager} className="mx-[-1rem] hidden border-t bg-surface sm:mx-[-2rem] md:flex" />
            {createPortal(
              <PackageFooter
                {...pager}
                className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:hidden"
              />,
              document.body,
            )}
          </>
        )}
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
