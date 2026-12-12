import { useEffect, useState } from 'react'
import { useAuth } from '../../authetication/auth-context.js'
import { fetchPackages, fetchPackageCategories } from '../api.js'
import Loader from '../../appcomponents/loader.jsx'
import PageBar from '../../appcomponents/page-bar.jsx'
import SearchModal from '../../appcomponents/search-modal.jsx'
import Toast from '../../appcomponents/toast.jsx'
import Select from '../../appcomponents/select.jsx'
import { LuPlus, LuSearch } from 'react-icons/lu'
import AddPackageDrawer from '../components/add-package-drawer.jsx'
import PackageCard from '../components/package-card.jsx'
import PackageDrawer from '../components/packages-drawer.jsx'
import PackageFooter from '../components/footer.jsx'

const LIMIT = 20
const ADDITIONAL_CATEGORIES = ['Kerala']

function Packages() {
  const { token } = useAuth()
  const [searchOpen, setSearchOpen] = useState(false)
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [selectedPackage, setSelectedPackage] = useState(null)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!token) return
    fetchPackageCategories(token)
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]))
  }, [token])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setIsLoading(true)
    setError(null)
    fetchPackages(token, { category, page, limit: LIMIT })
      .then((data) => {
        if (cancelled) return
        setItems(Array.isArray(data?.items) ? data.items : [])
        setTotal(Number(data?.total) || 0)
        setTotalPages(Math.max(1, Number(data?.totalPages) || 1))
      })
      .catch((err) => {
        if (cancelled) return
        setError(err?.message || 'Unable to load packages.')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, category, page])

  useEffect(() => {
    setPage(1)
  }, [category])

  return (
    <>
    <section className="relative flex min-h-0 flex-1 flex-col md:gap-4">
      <PageBar className="justify-end">
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search packages"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs bg-[#cc785c] text-white transition-colors hover:bg-[#b36a4e] sm:h-9 sm:w-9 md:h-10 md:w-10"
          >
            <LuSearch className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            aria-label="Create package"
            className="flex h-8 w-8 items-center justify-center rounded-xs bg-[#cc785c] text-white transition-colors hover:bg-[#b36a4e] sm:h-9 sm:w-9 md:h-10 md:w-10"
          >
            <LuPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <Select
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All categories' },
              ...[...new Set([...categories, ...ADDITIONAL_CATEGORIES])].map((cat) => ({
                value: cat,
                label: cat,
              })),
            ]}
            iconOnly
          />
        </div>
      </PageBar>

      {error && (
        <div
          className="mx-auto w-full max-w-6xl rounded-xl border px-4 py-3 text-sm max-md:mt-3"
          style={{
            borderColor: 'rgba(194, 65, 12, 0.28)',
            background: 'rgba(194, 65, 12, 0.06)',
            color: 'var(--ew-accent-strong)',
          }}
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div
          className="flex min-h-0 flex-1 items-center justify-center text-sm text-[var(--ew-muted)]"
        >
          <Loader />
        </div>
      ) : (
        <div
          className="flex min-h-0 flex-1 flex-col"
        >
          <div
            className="min-h-0 flex-1 overflow-y-auto"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--ew-line) transparent',
            }}
          >
            {items.length > 0 ? (
              <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((pkg) => (
                  <PackageCard key={pkg.id} pkg={pkg} onView={setSelectedPackage} />
                ))}
              </div>
            ) : items.length === 0 && !error ? (
              <div className="py-12 text-center text-sm text-[var(--ew-muted)]">
                No packages found.
              </div>
            ) : null}
          </div>

          <PackageFooter
            page={page}
            totalPages={totalPages}
            total={total}
            onPrevious={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
            onNext={() =>
              setPage((currentPage) => Math.min(totalPages, currentPage + 1))
            }
            canPrevious={page > 1}
            canNext={page < totalPages}
            className="mx-[-1rem] border-t bg-surface sm:mx-[-2rem]"
          />
        </div>
      )}
    <SearchModal
      open={searchOpen}
      token={token}
      noun="packages"
      searchBy="location or description"
      fetchItems={fetchPackages}
      getTitle={(item) => item.location}
      getSubtitle={(item) => [item.category, item.price != null ? `INR ${item.price}` : null].filter(Boolean).join(' · ') || 'Uncategorized'}
      onClose={() => setSearchOpen(false)}
      onSelect={(item) => {
        setSearchOpen(false)
        setSelectedPackage(item)
      }}
    />
    <AddPackageDrawer
      open={isCreateOpen}
      token={token}
      onClose={() => setIsCreateOpen(false)}
      onCreated={(created) => {
        setItems((prev) => [created, ...prev])
        setTotal((prev) => prev + 1)
        setToast({ message: 'Package created', type: 'success' })
      }}
      onUpdated={(updated) => {
        setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      }}
    />
    <PackageDrawer
      open={!!selectedPackage}
      pkg={selectedPackage}
      token={token}
      onClose={() => setSelectedPackage(null)}
      onUpdate={(updated) => {
        setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
        setSelectedPackage(updated)
      }}
      onNotify={(message) => setToast({ message, type: 'success' })}
      onDeleted={(deletedId, cleanupWarnings) => {
        setItems((prev) => prev.filter((item) => item.id !== deletedId))
        // Search finds packages of every category; only count one this list includes.
        const isListed = category === 'all' || selectedPackage?.category === category
        const nextTotal = Math.max(0, total - (isListed ? 1 : 0))
        const nextTotalPages = Math.max(1, Math.ceil(nextTotal / LIMIT))
        setTotal(nextTotal)
        setPage((currentPage) => Math.min(currentPage, nextTotalPages))
        setSelectedPackage(null)
        setToast(
          cleanupWarnings.length > 0
            ? { message: `Package deleted. ${cleanupWarnings.join(' ')}`, type: 'error' }
            : { message: 'Package deleted', type: 'success' },
        )
      }}
    />
    </section>
    <Toast open={!!toast} message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />
    </>
  )
}

export default Packages
