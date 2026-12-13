import { useEffect, useState } from 'react'
import { LuCheck, LuSearch } from 'react-icons/lu'
import { fetchLookup } from '../api.js'

/**
 * One search field plus the 20 newest rows (docs/booking-plan.md §7.3, §13.3).
 * Typing searches on the server after 2 characters, debounced 300 ms.
 * `kind`: 'clients' | 'resorts' | 'packages'. `describe(row)` → { title, meta }.
 */
export default function LookupPicker({ token, kind, label, placeholder, selectedId, onSelect, describe, emptyHint }) {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    const term = query.trim()
    if (term.length === 1) return undefined
    let alive = true
    const timer = setTimeout(
      () => {
        setStatus('loading')
        fetchLookup(token, kind, term)
          .then((result) => {
            if (!alive) return
            setRows(Array.isArray(result) ? result : [])
            setStatus('ready')
          })
          .catch((err) => {
            if (!alive) return
            setError(err.message)
            setStatus('error')
          })
      },
      term ? 300 : 0,
    )
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [token, kind, query])

  const inputId = `lookup-${kind}`
  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <LuSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-xs border border-field bg-surface pl-9 pr-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
      </div>
      <div
        className="max-h-52 overflow-y-auto rounded-xs border border-line bg-surface"
        role="listbox"
        aria-label={label}
        aria-busy={status === 'loading'}
      >
        {status === 'error' ? (
          <p role="alert" className="px-3.5 py-3 text-body-sm text-danger-strong">
            {error}
          </p>
        ) : rows.length === 0 ? (
          <p className="px-3.5 py-3 text-body-sm text-muted">
            {status === 'loading' ? 'Loading...' : query.trim() ? 'Nothing matches that search.' : 'Nothing here yet.'}
            {status !== 'loading' && emptyHint ? <span className="mt-1 block text-meta">{emptyHint}</span> : null}
          </p>
        ) : (
          rows.map((row) => {
            const { title, meta } = describe(row)
            const selected = row.id === selectedId
            return (
              <button
                key={row.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(row)}
                className={`flex w-full items-center justify-between gap-3 border-b border-line px-3.5 py-2.5 text-left last:border-b-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40 ${
                  selected ? 'bg-accent-soft' : 'hover:bg-ground'
                }`}
              >
                <span className="min-w-0">
                  <span className={`block truncate text-body-sm font-medium ${selected ? 'text-accent-strong' : 'text-ink'}`}>
                    {title}
                  </span>
                  {meta ? <span className="block truncate text-meta text-muted">{meta}</span> : null}
                </span>
                {selected ? <LuCheck className="h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" /> : null}
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
