import { useState } from 'react'
import { BUTTON, ErrorLine } from '../../calendar/components/drawer-shell.jsx'
import { addBookingPayment } from '../api.js'
import { formatMoney, isValidMoney, toPaise } from '../lib/money.js'
import { todayIst } from '../lib/booking-rules.js'

const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
const field =
  'h-10 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15'
const labelClass = 'mb-1.5 block text-label font-medium text-ink'

/** Amount, date, and an invoice id or a receipt upload (docs/booking-plan.md §7.2). */
export default function PaymentForm({ token, booking, onSaved, onCancel }) {
  const [amount, setAmount] = useState('')
  const [paidAt, setPaidAt] = useState(todayIst())
  const [invoiceId, setInvoiceId] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const validate = () => {
    if (!isValidMoney(amount) || toPaise(amount) <= 0) return 'Enter an amount above zero, with at most 2 decimals.'
    if (!paidAt) return 'Enter the payment date.'
    if (paidAt > todayIst()) return 'The payment date cannot be in the future.'
    if (!invoiceId.trim() && !file) return 'Enter an invoice id or upload a receipt.'
    if (file && !TYPES.includes(file.type)) return 'Receipts must be PNG, JPEG, WebP or PDF files.'
    if (file && file.size > MAX_BYTES) return 'Receipts can be at most 10 MB.'
    return ''
  }

  const submit = async (event) => {
    event.preventDefault()
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError('')
    try {
      const saved = await addBookingPayment(token, booking.id, {
        amount: amount.trim(),
        paidAt,
        invoiceId: invoiceId.trim(),
        note: note.trim(),
        file,
      })
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} aria-busy={busy} noValidate className="space-y-3 rounded-xs border border-accent/40 bg-surface p-4">
      <p className="text-label font-medium text-ink">
        Record a payment · balance {formatMoney(booking.balance)}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="payment-amount" className={labelClass}>
            Amount (₹)
          </label>
          <input id="payment-amount" inputMode="decimal" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label htmlFor="payment-date" className={labelClass}>
            Paid on
          </label>
          <input
            id="payment-date"
            type="date"
            className={field}
            max={todayIst()}
            min="2020-01-01"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label htmlFor="payment-invoice" className={labelClass}>
          Invoice id
        </label>
        <input id="payment-invoice" className={field} maxLength={200} value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
      </div>
      <div>
        <label htmlFor="payment-receipt" className={labelClass}>
          Receipt (PNG, JPEG, WebP or PDF, up to 10 MB)
        </label>
        <input
          id="payment-receipt"
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-body-sm text-ink file:mr-3 file:rounded-xs file:border file:border-field file:bg-surface file:px-3 file:py-1.5 file:text-body-sm file:text-ink hover:file:bg-ground"
        />
        <p className="mt-1 text-meta text-muted">An invoice id or a receipt is required.</p>
      </div>
      <div>
        <label htmlFor="payment-note" className={labelClass}>
          Note
        </label>
        <input id="payment-note" className={field} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error ? <ErrorLine message={error} /> : null}
      <div className="flex justify-end gap-2">
        <button type="button" className={BUTTON.neutral} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? 'Saving...' : 'Record payment'}
        </button>
      </div>
    </form>
  )
}
