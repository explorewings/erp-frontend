import { useEffect, useRef, useState } from 'react'
import { LuCheck, LuSearch, LuUser } from 'react-icons/lu'
import Loader from '../../appcomponents/loader.jsx'
import { fetchStaffLookup } from '../api.js'

const LIMIT = 20

/**
 * Person button with a dropdown of users: a search field as its header,
 * searched on the server, then "Everyone" and the matching users.
 * `value` is the chosen user `{ id, username }` or null.
 */
export default function BookingUserMenu({ token, value, onChange, buttonClassName }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    inputRef.current?.focus()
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

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!open) return undefined
    let alive = true
    setLoading(true)
    setError('')
    fetchStaffLookup(token, { q: query, limit: LIMIT })
      .then((rows) => alive && setUsers(Array.isArray(rows) ? rows : []))
      .catch((err) => alive && setError(err.message || 'Unable to load users.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [open, token, query])

  const choose = (user) => {
    onChange(user ? { id: user.id, username: user.username } : null)
    setOpen(false)
  }

  const row = (selected) =>
    `flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-body-sm transition-colors ${
      selected ? 'bg-accent-soft font-medium text-accent-strong' : 'text-ink hover:bg-ground'
    }`

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={value ? `Staff: ${value.username}` : 'Filter by staff'}
        title={value ? `Staff: ${value.username}` : 'Filter by staff'}
        className={`${buttonClassName} relative`}
      >
        <LuUser className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        {value ? (
          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-pill border-2 border-surface bg-ink" aria-hidden="true" />
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-40 mt-2 flex w-64 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xs border border-line bg-surface shadow-panel">
          <div className="border-b border-line p-2">
            <label className="relative block">
              <LuSearch className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users"
                aria-label="Search users by name or email"
                className="h-9 w-full rounded-xs border border-field bg-surface pl-8 pr-3 text-body-sm text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/15"
              />
            </label>
          </div>

          <div className="relative max-h-72 overflow-y-auto py-1.5" aria-busy={loading}>
            {!query ? (
              <button type="button" onClick={() => choose(null)} className={row(!value)}>
                Everyone
                {!value ? <LuCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
              </button>
            ) : null}
            {users.map((user) => {
              const selected = value?.id === user.id
              return (
                <button key={user.id} type="button" onClick={() => choose(user)} className={row(selected)}>
                  <span className="min-w-0">
                    <span className="block truncate">{user.username}</span>
                    <span className="block truncate text-meta font-normal text-muted">{user.email}</span>
                  </span>
                  {selected ? <LuCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                </button>
              )
            })}
            {!loading && !error && query && users.length === 0 ? (
              <p className="px-3.5 py-4 text-center text-body-sm text-muted">No users found.</p>
            ) : null}
            {error ? (
              <p className="px-3.5 py-4 text-center text-body-sm text-danger-strong" role="alert">
                {error}
              </p>
            ) : null}
            {loading ? (
              <div className="flex items-center justify-center py-3" role="status" aria-label="Loading users">
                <Loader size={1.4} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
