export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001/rest/v1'

/** Fired when any request gets a 401, so the auth provider re-checks the session at once. */
export const UNAUTHORIZED_EVENT = 'ew:unauthorized'

export function getApiErrorMessage(response, data, fallback) {
  if (response.status === 401) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    return 'Your session has expired. Please sign in again.'
  }
  if (!data) return fallback
  const { message } = data
  if (Array.isArray(message)) return message[0] ?? fallback
  if (typeof message === 'string') return message
  return fallback
}

/**
 * Marks an Error as "the token was rejected" so the auth provider can clear the
 * session and show the expired-session screen. Network failures are NOT session
 * errors; only a real 401 from the API sets this flag.
 */
export class SessionExpiredError extends Error {
  constructor(message = 'Your session has expired.') {
    super(message)
    this.name = 'SessionExpiredError'
    this.isSessionError = true
  }
}

/**
 * Marks a network-level failure (fetch rejected: server down, DNS, CORS).
 * The auth provider uses this to show the "backend not reachable" wrapper;
 * a thrown error without this flag is an ordinary API error.
 */
export class BackendUnreachableError extends Error {
  constructor(message = 'Cannot reach the server.') {
    super(message)
    this.name = 'BackendUnreachableError'
    this.isNetworkError = true
  }
}

function extractMessage(data, fallback) {
  if (!data) return fallback
  const { message } = data
  if (Array.isArray(message)) return message[0] ?? fallback
  if (typeof message === 'string') return message
  return fallback
}

export async function loginRequest({ email, password }) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      extractMessage(data, 'Unable to sign in. Check your details and try again.'),
    )
  }

  return data
}

export async function checkHealth(timeoutMs = 5000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      signal: controller.signal,
    })
    if (!response.ok) {
      throw new Error(`Health check failed with status ${response.status}`)
    }
    return response.json()
  } finally {
    clearTimeout(timer)
  }
}
