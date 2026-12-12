import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loginRequest, UNAUTHORIZED_EVENT } from './api.js'
import { AuthContext } from './auth-context.js'
import { fetchMyAccess } from '../settings/api.js'

const STORAGE_KEY = 'ew.erp.session'

// Consecutive network failures before we stop retrying and show the
// "backend not reachable" wrapper. Two lets a single dropped request (sleep,
// brief network blip) self-heal on the next focus/interval without the user
// seeing a full outage screen.
const UNREACHABLE_THRESHOLD = 2

// Access is re-checked every minute while the API answers, and every 10
// seconds after a network failure so the console recovers quickly.
const REFRESH_MS = 60_000
const OUTAGE_PROBE_MS = 10_000

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)
  const [accessRefreshError, setAccessRefreshError] = useState('')
  const [menuAccessLoading, setMenuAccessLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [backendUnreachable, setBackendUnreachable] = useState(false)
  const networkFailures = useRef(0)

  useEffect(() => {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  }, [session])

  const refreshMenuAccess = useCallback(async () => {
    const token = session?.token
    if (!token) return
    setMenuAccessLoading(true)
    try {
      const access = await fetchMyAccess(token)
      networkFailures.current = 0
      setBackendUnreachable(false)
      setSession((current) => (
        current?.token === token
          ? {
              ...current,
              user: { ...current.user, role: access.role },
              grantedMenus: access.grantedMenus,
            }
          : current
      ))
      setAccessRefreshError('')
    } catch (error) {
      if (error?.isSessionError) {
        // Token rejected: end the session now and show the expired-session
        // screen instead of a retryable "cannot reach the server" error.
        setSession(null)
        setAccessRefreshError('')
        setSessionExpired(true)
      } else if (error?.isNetworkError) {
        // Network failure: a single blip self-heals on the next probe, but
        // consecutive failures mean the backend is down — flip to the
        // full-screen unreachable state.
        networkFailures.current += 1
        if (networkFailures.current >= UNREACHABLE_THRESHOLD) {
          setBackendUnreachable(true)
          setAccessRefreshError('')
        } else {
          setAccessRefreshError(error?.message || 'Unable to refresh menu access.')
        }
      } else {
        setAccessRefreshError(error?.message || 'Unable to refresh menu access.')
      }
    } finally {
      setMenuAccessLoading(false)
    }
  }, [session?.token])

  // Exposed so the full-screen notice's "Try again" can probe immediately.
  const retryBackend = useCallback(() => {
    void refreshMenuAccess()
  }, [refreshMenuAccess])

  useEffect(() => {
    const token = session?.token
    if (!token) {
      setAccessRefreshError('')
      setMenuAccessLoading(false)
      return undefined
    }

    let cancelled = false
    let timer
    const load = async () => {
      try {
        const access = await fetchMyAccess(token)
        if (cancelled) return
        networkFailures.current = 0
        setBackendUnreachable(false)
        setSession((current) => (
          current?.token === token
            ? {
                ...current,
                user: { ...current.user, role: access.role },
                grantedMenus: access.grantedMenus,
              }
            : current
        ))
        setAccessRefreshError('')
      } catch (error) {
        if (cancelled) return
        if (error?.isSessionError) {
          // Token rejected (401): clear the session and show the expired
          // screen rather than a server-error banner.
          setSession(null)
          setAccessRefreshError('')
          setSessionExpired(true)
        } else if (error?.isNetworkError) {
          // Network failure: same escalation as the manual refresh. Once the
          // threshold is reached the console shows the unreachable wrapper;
          // the focus/interval listeners keep probing so it recovers on its
          // own when the backend answers again.
          networkFailures.current += 1
          if (networkFailures.current >= UNREACHABLE_THRESHOLD) {
            setBackendUnreachable(true)
            setAccessRefreshError('')
          } else {
            setAccessRefreshError(error?.message || 'Unable to refresh menu access.')
          }
        } else {
          setAccessRefreshError(error?.message || 'Unable to refresh menu access.')
        }
      } finally {
        if (!cancelled) {
          setMenuAccessLoading(false)
          window.clearTimeout(timer)
          timer = window.setTimeout(load, networkFailures.current > 0 ? OUTAGE_PROBE_MS : REFRESH_MS)
        }
      }
    }

    // Only block the UI on the first load; later refreshes keep the current
    // grants so users are not bounced to the no-access screen.
    if (!Array.isArray(session?.grantedMenus)) setMenuAccessLoading(true)
    void load()
    const refreshOnFocus = () => void load()
    window.addEventListener('focus', refreshOnFocus)
    window.addEventListener(UNAUTHORIZED_EVENT, refreshOnFocus)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.removeEventListener('focus', refreshOnFocus)
      window.removeEventListener(UNAUTHORIZED_EVENT, refreshOnFocus)
    }
  }, [session?.token])

  const grantedMenus = Array.isArray(session?.grantedMenus) ? session.grantedMenus : []
  const isSuperuser = session?.user?.role === 'superadmin' || session?.user?.role === 'superuser'
  const canAccess = (key) => {
    // Superadmins always have every menu, even before access resolves.
    if (isSuperuser) return true
    // Only block on the very first load, when grants have never resolved.
    if (menuAccessLoading && !Array.isArray(session?.grantedMenus)) return false
    return grantedMenus.includes(key)
  }

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      grantedMenus,
      accessRefreshError,
      menuAccessLoading,
      isAuthenticated: Boolean(session?.token),
      sessionExpired,
      backendUnreachable,
      retryBackend,
      canAccess,
      refreshMenuAccess,
      login: async (credentials) => {
        const data = await loginRequest(credentials)
        setMenuAccessLoading(true)
        setSessionExpired(false)
        setBackendUnreachable(false)
        networkFailures.current = 0
        setSession(data)
        return data
      },
      logout: () => {
        setMenuAccessLoading(false)
        setSessionExpired(false)
        setBackendUnreachable(false)
        networkFailures.current = 0
        setSession(null)
      },
    }),
    [session, grantedMenus, accessRefreshError, menuAccessLoading, sessionExpired, backendUnreachable, retryBackend, refreshMenuAccess],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
