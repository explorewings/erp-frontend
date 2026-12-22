import { useEffect, useRef, useState } from 'react'
import { LuCheck, LuFilter, LuX } from 'react-icons/lu'

const GROUPS = [
  {
    key: 'status',
    label: 'Status',
    options: [
      { value: '', label: 'All' },
      { value: 'pending', label: 'Pending' },
      { value: 'confirmed', label: 'Confirmed' },
      { value: 'cancelled', label: 'Cancelled' },
    ],
  },
  {
    key: 'paymentStatus',
    label: 'Payment',
    options: [
      { value: '', label: 'Any' },
      { value: 'unpaid', label: 'Unpaid' },
      { value: 'partially_paid', label: 'Partially paid' },
      { value: 'paid', label: 'Paid' },
    ],
  },
]

/**
 * Filter button with a dropdown of two groups, Status and Payment. Stays open
 * while choosing so both can be set; closes on outside click or Escape.
 * `value` is `{ status, paymentStatus }` ('' = no filter).
 */
export default function BookingFilterMenu({ value, onChange, buttonClassName }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const activeCount = GROUPS.filter((group) => value[group.key]).length

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={activeCount ? `Filters (${activeCount} on)` : 'Filters'}
        title="Filters"
        className={`${buttonClassName} relative`}
      >
        <LuFilter className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        {activeCount ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-pill bg-ink px-1 text-[10px] font-semibold text-white">
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xs border border-line bg-surface shadow-panel">
          {GROUPS.map((group, index) => (
            <div
              key={group.key}
              role="group"
              aria-label={group.label}
              className={`py-1.5 ${index ? 'border-t border-line' : ''}`}
            >
              <p className="px-3.5 pb-1 pt-1.5 text-label font-semibold uppercase tracking-[0.08em] text-muted">
                {group.label}
              </p>
              {group.options.map((option) => {
                const selected = (value[group.key] ?? '') === option.value
                return (
                  <button
                    key={option.value || 'any'}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => onChange({ ...value, [group.key]: option.value })}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-body-sm transition-colors ${
                      selected ? 'bg-accent-soft font-medium text-accent-strong' : 'text-ink hover:bg-ground'
                    }`}
                  >
                    {option.label}
                    {selected ? <LuCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                  </button>
                )
              })}
            </div>
          ))}
          {activeCount ? (
            <div className="border-t border-line p-1.5">
              <button
                type="button"
                onClick={() => onChange({ status: '', paymentStatus: '' })}
                className="flex w-full items-center justify-center gap-1.5 rounded-xs px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-ground"
              >
                <LuX className="h-4 w-4" aria-hidden="true" />
                Clear filters
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
