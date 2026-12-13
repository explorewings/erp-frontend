/*
 * Money arrives from the API as decimal strings ("25000.00"). Compare in whole
 * paise so float rounding never decides anything; format with en-IN rupees.
 */

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

export const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

export function toPaise(value) {
  if (value === null || value === undefined || value === '') return 0
  const text = typeof value === 'number' ? value.toFixed(2) : String(value).trim()
  if (!MONEY_PATTERN.test(text)) return Number.NaN
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export function fromPaise(paise) {
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`
}

export function formatMoney(value) {
  const paise = toPaise(value)
  if (!Number.isFinite(paise)) return '—'
  return inr.format(paise / 100)
}

export function isValidMoney(value) {
  return MONEY_PATTERN.test(String(value ?? '').trim())
}
