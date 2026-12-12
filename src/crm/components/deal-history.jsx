import { useCallback, useState } from 'react'
import { useAuth } from '../../authetication/auth-context.js'
import Loader from '../../appcomponents/loader.jsx'
import ActivityThread from '../../clients/components/activity-thread.jsx'
import { addCrmDealRemark, fetchCrmDealHistory } from '../api.js'
import { isSuperRole } from '../utils.js'
import InlineError from './inline-error.jsx'

const MAX_REMARK_LENGTH = 2000

/** The remark box above the deal's timeline. */
function RemarksAndTimeline({ token, dealId }) {
  const [text, setText] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [firstPage, setFirstPage] = useState(null)
  const loadPage = useCallback((page) => fetchCrmDealHistory(token, dealId, page), [token, dealId])

  const submit = async (event) => {
    event.preventDefault()
    const remark = text.trim()
    if (!remark || isSaving) return
    setIsSaving(true)
    setError('')
    try {
      setFirstPage(await addCrmDealRemark(token, dealId, remark))
      setText('')
    } catch (err) {
      setError(err?.message || 'Unable to add the remark.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form onSubmit={submit} className="shrink-0 border-b border-[var(--ew-line)] px-5 py-4">
        <label htmlFor="deal-remark" className="text-xs font-medium text-[var(--ew-muted)]">
          Remark
        </label>
        <textarea
          id="deal-remark"
          rows={3}
          maxLength={MAX_REMARK_LENGTH}
          value={text}
          disabled={isSaving}
          placeholder="Write what happened or what’s next"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit(event)
            // Escape leaves the box instead of closing the drawer and losing the text.
            if (event.key === 'Escape') {
              event.stopPropagation()
              event.currentTarget.blur()
            }
          }}
          className="mt-1.5 block w-full resize-none rounded-xs border border-[var(--ew-field-line)] bg-[var(--ew-surface)] px-3 py-2 text-sm leading-5 text-[var(--ew-ink)] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
        />
        <InlineError className="mt-2">{error}</InlineError>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-[11px] text-[var(--ew-muted)]">Remarks can’t be edited or deleted.</p>
          <button
            type="submit"
            disabled={!text.trim() || isSaving}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xs bg-[#cc785c] px-4 text-sm font-medium text-white transition-colors hover:bg-[#b36a4e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? <Loader size={0.6} /> : null}
            Add remark
          </button>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <ActivityThread loadPage={loadPage} firstPage={firstPage} />
      </div>
    </div>
  )
}

/**
 * History tab of the deal drawer. Super roles see every deal's history, other
 * users only that of deals assigned to them (the server enforces the same).
 */
export default function DealHistory({ token, deal }) {
  const { user } = useAuth()
  if (!isSuperRole(user?.role) && deal.assignedUserId !== user?.id) {
    return (
      <p className="m-5 rounded-[10px] border border-dashed border-[var(--ew-line)] px-3 py-6 text-center text-sm text-[var(--ew-muted)]">
        You can only see the history of deals assigned to you.
      </p>
    )
  }
  return <RemarksAndTimeline token={token} dealId={deal.id} />
}
