import { API_BASE_URL, getApiErrorMessage, SessionExpiredError, BackendUnreachableError } from '../authetication/api.js'

export async function updateUser(token, id, payload) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users/${id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = getApiErrorMessage(response, data, 'Unable to update user.')
    throw new Error(message)
  }
  return data
}

export async function deleteUser(token, id) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = getApiErrorMessage(response, data, 'Unable to delete user.')
    throw new Error(message)
  }
  return data
}

export async function searchUsers(token, term = '', limit = 20) {
  const query = new URLSearchParams({ limit: String(limit) })
  if (term.trim()) query.set('search', term.trim())
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users?${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to load users.'))
  }
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: Number(data?.total) || 0,
  }
}

/** How many deals a user owns, for the warning before they are deactivated or deleted. */
export async function fetchUserDealCount(token, id) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users/${id}/deal-count`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(getApiErrorMessage(response, data, 'Unable to check this user’s deals.'))
  return data
}

export async function fetchUsers(token) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = getApiErrorMessage(response, data, 'Unable to load users.')
    throw new Error(message)
  }
  return Array.isArray(data) ? data : (data?.users ?? [])
}

export async function createUser(token, payload) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = getApiErrorMessage(response, data, 'Unable to create user.')
    const error = new Error(message)
    error.code = data?.code
    error.field = data?.field
    throw error
  }
  return data
}

export async function checkUserAvailability(token, payload) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/users/check-availability`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server. Is the API running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = getApiErrorMessage(
      response,
      data,
      'Unable to check username and email availability.',
    )
    throw new Error(message)
  }
  return data
}

export async function fetchMyAccess(token) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/settings/access/me`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
  } catch {
    throw new BackendUnreachableError('Cannot reach the server while refreshing menu access.')
  }
  if (response.status === 401) {
    throw new SessionExpiredError()
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to refresh menu access.'))
  }
  if (!data || !Array.isArray(data.grantedMenus) || typeof data.role !== 'string') {
    throw new Error('The server returned invalid menu access.')
  }
  return data
}

export async function fetchAccess(token, userId) {
  const response = await fetch(`${API_BASE_URL}/settings/access/${userId}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to load access.'))
  }
  return Array.isArray(data) ? data : []
}

export async function saveAccess(token, userId, codes) {
  const response = await fetch(`${API_BASE_URL}/settings/access/${userId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ codes }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to save access.'))
  }
  return data
}

export async function fetchMenuAccess(token, code) {
  const response = await fetch(`${API_BASE_URL}/settings/access/menu/${encodeURIComponent(code)}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to load access.'))
  }
  return Array.isArray(data) ? data : []
}

export async function saveMenuAccess(token, code, userIds) {
  const response = await fetch(`${API_BASE_URL}/settings/access/menu/${encodeURIComponent(code)}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userIds }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to save access.'))
  }
  return data
}

export async function fetchAccessItems(token, type) {
  const query = type ? `?type=${encodeURIComponent(type)}` : ''
  const response = await fetch(`${API_BASE_URL}/settings/access/items${query}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(getApiErrorMessage(response, data, 'Unable to load access items.'))
  }
  return Array.isArray(data) ? data : []
}
