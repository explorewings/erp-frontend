import { API_BASE_URL, getApiErrorMessage } from '../authetication/api.js'

/** Errors keep the HTTP status and the server body (e.g. CLIENT_EXISTS with the existing client). */
async function readResponse(response, fallback) {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(getApiErrorMessage(response, data, fallback))
    error.status = response.status
    error.code = data?.code
    error.data = data
    throw error
  }
  return data
}

function authHeaders(token, includeJson = false) {
  return {
    Authorization: `Bearer ${token}`,
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
  }
}

function send(token, method, path, body, fallback) {
  const init = { method, headers: authHeaders(token, body !== undefined) }
  if (body !== undefined) init.body = JSON.stringify(body)
  return fetch(`${API_BASE_URL}${path}`, init).then((response) => readResponse(response, fallback))
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      if (value.length) query.set(key, value.join(','))
    } else query.set(key, String(value))
  }
  return query.size ? `?${query}` : ''
}

export function fetchBookings(token, params = {}) {
  return send(token, 'GET', `/bookings${toQuery(params)}`, undefined, 'Unable to load bookings.')
}

/** Reports → Bookings (superadmin / superuser). */
export const fetchBookingReport = (token, params) =>
  send(token, 'GET', `/bookings/report${toQuery(params)}`, undefined, 'Unable to load the booking report.')
/** Every user for the report's Staff filter, including inactive ones. */
export const fetchReportStaff = (token) =>
  send(token, 'GET', '/bookings/report/staff', undefined, 'Unable to load the staff list.')
/** `{ filename, csv }` for the same period and filters. */
export const exportBookingReport = (token, params) =>
  send(token, 'GET', `/bookings/report/export${toQuery(params)}`, undefined, 'Unable to export the bookings.')

export const fetchBooking = (token, id) => send(token, 'GET', `/bookings/${id}`, undefined, 'Unable to load this booking.')
export const createBooking = (token, payload) => send(token, 'POST', '/bookings', payload, 'Unable to create the booking.')
export const updateBooking = (token, id, payload) => send(token, 'PATCH', `/bookings/${id}`, payload, 'Unable to save the booking.')
export const setBookingStatus = (token, id, payload) =>
  send(token, 'POST', `/bookings/${id}/status`, payload, 'Unable to change the status.')
export const assignBooking = (token, id, payload) =>
  send(token, 'POST', `/bookings/${id}/assign`, payload, 'Unable to assign the booking.')
export const deleteBooking = (token, id, version) =>
  send(token, 'DELETE', `/bookings/${id}`, { version }, 'Unable to delete the booking.')
export const fetchBookingHistory = (token, id, page = 1) =>
  send(token, 'GET', `/bookings/${id}/history?page=${page}`, undefined, 'Unable to load the history.')

/** multipart: amount, paidAt, invoiceId?, note?, file? */
export async function addBookingPayment(token, id, { amount, paidAt, invoiceId, note, file }) {
  const form = new FormData()
  form.set('amount', amount)
  form.set('paidAt', paidAt)
  if (invoiceId) form.set('invoiceId', invoiceId)
  if (note) form.set('note', note)
  if (file) form.set('file', file)
  const response = await fetch(`${API_BASE_URL}/bookings/${id}/payments`, {
    method: 'POST',
    headers: authHeaders(token),
    body: form,
  })
  return readResponse(response, 'Unable to record the payment.')
}

export const removeBookingPayment = (token, id, paymentId) =>
  send(token, 'DELETE', `/bookings/${id}/payments/${paymentId}`, undefined, 'Unable to remove the payment.')

export const fetchReceiptUrl = (token, paymentId) =>
  send(token, 'GET', `/bookings/receipts/${paymentId}`, undefined, 'Unable to open the receipt.')

/** Bookable users, searched on the server by username or email. */
export function fetchStaffLookup(token, params = {}) {
  return send(token, 'GET', `/bookings/lookups/staff${toQuery(params)}`, undefined, 'Unable to load users.')
}

export function fetchLookup(token, kind, q = '') {
  const query = q ? `?q=${encodeURIComponent(q)}` : ''
  return send(token, 'GET', `/bookings/lookups/${kind}${query}`, undefined, 'Unable to load the list.')
}
