import { useEffect, useState } from 'react'
import Loader from '../../appcomponents/loader.jsx'

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

const METHOD_NOTES = {
  round_robin: 'by Round robin',
  single_user: 'by Single user',
  creator: 'by the Creator rule',
}
const REASON_NOTES = {
  access_removed: 'lost access to the pipeline',
  user_deleted: 'user deleted',
  user_deactivated: 'user deactivated',
}

/** "Sales (New)", or just the pipeline when the stage was not recorded. */
const place = (pipeline, stage) => `${pipeline || 'a pipeline'}${stage ? ` (${stage})` : ''}`

const ownerLine = (meta) =>
  meta.toUsername
    ? `Assigned to ${meta.toUsername}${METHOD_NOTES[meta.method] ? ` ${METHOD_NOTES[meta.method]}` : ''}`
    : null

/** Turns a history entry into a title and its detail lines. */
function describe({ action, meta: rawMeta }) {
  const meta = rawMeta || {}
  switch (action) {
    case 'created': {
      if (meta.source === 'imported') {
        return { title: 'Added client', lines: [meta.importName ? `Imported via "${meta.importName}"` : 'Imported'] }
      }
      if (meta.via === 'booking') return { title: 'Added client', lines: ['Added while creating a booking'] }
      return { title: 'Added client', lines: [meta.via === 'crm' ? 'Added manually via CRM' : 'Added manually'] }
    }
    case 'booking_created': {
      const what = [meta.bookingNumber, meta.tripTitle].filter(Boolean).join(' · ')
      return {
        title: 'Booking created',
        lines: [meta.pipelineName ? `${what} from CRM deal in "${meta.pipelineName}"` : what || null],
      }
    }
    case 'updated': {
      const fields = (meta.changedFields ?? []).map((field) =>
        field === 'customFields' ? 'additional fields' : field === 'phoneNumber' ? 'phone' : field,
      )
      return { title: 'Edited client', lines: [fields.length ? `Changed: ${fields.join(', ')}` : null] }
    }
    case 'added_to_pipeline':
      return {
        title: 'Added to pipeline',
        lines: [
          meta.fromPipelineName
            ? `From ${place(meta.fromPipelineName, meta.fromStageName)} to ${place(meta.pipelineName, meta.stageName)}`
            : `Added to ${place(meta.pipelineName, meta.stageName)}`,
          ownerLine(meta),
        ],
      }
    case 'stage_changed':
      return { title: 'Moved stage', lines: [`${meta.fromStageName || 'Unknown'} → ${meta.stageName || 'Unknown'}`] }
    case 'pipeline_changed':
      return {
        title: 'Moved pipeline',
        lines: [
          `${place(meta.fromPipelineName, meta.fromStageName)} → ${place(meta.pipelineName, meta.stageName)}`,
          ownerLine(meta) ?? (meta.fromUsername ? `No longer assigned to ${meta.fromUsername}` : null),
        ],
      }
    case 'assignment_changed': {
      if (!meta.toUserId) {
        const reason = REASON_NOTES[meta.reason]
        return {
          title: 'Unassigned',
          lines: [meta.fromUsername ? `Was assigned to ${meta.fromUsername}${reason ? ` (${reason})` : ''}` : null],
        }
      }
      return {
        title: meta.fromUserId ? 'Changed owner' : 'Assigned',
        lines: [
          meta.fromUserId
            ? `${meta.fromUsername || 'Unknown user'} → ${meta.toUsername || 'Unknown user'}`
            : ownerLine(meta),
        ],
      }
    }
    case 'removed_from_pipeline':
      return meta.reason === 'pipeline_deleted'
        ? { title: 'Pipeline deleted', lines: [`Deal removed with ${place(meta.pipelineName, meta.stageName)}`] }
        : { title: 'Deleted deal', lines: [`Removed from ${place(meta.pipelineName, meta.stageName)}`] }
    case 'remark_added':
      return { title: 'Added a remark', lines: [], remark: meta.text }
    default:
      return { title: action, lines: [] }
  }
}

function ActivityEntry({ entry, last, showDeal }) {
  const { title, lines, remark } = describe(entry)
  return (
    <li
      className="relative ml-5 rounded-[10px] border px-3 py-2.5"
      style={{ borderColor: 'var(--ew-line)', background: 'var(--ew-surface)' }}
    >
      {/* Timeline: dot on the connector line; the line runs down to the next card. */}
      <span aria-hidden className="absolute -left-[18px] top-4 h-2.5 w-2.5 rounded-full bg-[#cc785c]" />
      {!last ? (
        <span aria-hidden className="absolute -bottom-[31px] -left-[13px] top-[21px] z-10 w-px bg-[#cc785c]/45" />
      ) : null}
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 break-words text-sm text-[var(--ew-ink)]">
          <span className="font-semibold">{entry.actor?.username ?? 'System'}</span>
          <span className="text-[var(--ew-muted)]"> · {title}</span>
        </p>
        <time dateTime={entry.createdAt} className="shrink-0 text-[11px] tabular-nums text-[var(--ew-muted)]">
          {formatDateTime(entry.createdAt)}
        </time>
      </div>
      {remark ? (
        <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xs bg-[#cc785c]/10 px-2.5 py-2 text-sm leading-5 text-[var(--ew-ink)]">
          {remark}
        </p>
      ) : null}
      {lines.filter(Boolean).map((line) => (
        <p key={line} className="mt-1 break-words text-xs text-[var(--ew-muted)]">
          {line}
        </p>
      ))}
      {showDeal && entry.dealId ? (
        <p className="mt-1.5 text-[11px] tabular-nums text-[var(--ew-muted)]">
          Deal #{entry.dealId}
          {entry.meta?.pipelineName ? ` · ${entry.meta.pipelineName}` : ''}
        </p>
      ) : null}
    </li>
  )
}

/**
 * History timeline, latest first, 20 per page. Used by the client drawer (every
 * entry, `showDeal` names the deal each one belongs to) and the deal drawer.
 *
 * `loadPage(page)` must be stable (useCallback): a new function reloads the list.
 * `firstPage` replaces the list with a fresh first page, e.g. after a remark.
 */
export default function ActivityThread({ loadPage, firstPage = null, showDeal = false }) {
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  const showFirstPage = (data) => {
    setItems(Array.isArray(data?.items) ? data.items : [])
    setHasMore(Boolean(data?.hasMore))
    setPage(1)
    setError('')
    setStatus('ready')
  }

  useEffect(() => {
    let alive = true
    setStatus('loading')
    setError('')
    loadPage(1)
      .then((data) => {
        if (alive) showFirstPage(data)
      })
      .catch((err) => {
        if (!alive) return
        setError(err?.message || 'Unable to load history.')
        setStatus('error')
      })
    return () => {
      alive = false
    }
  }, [loadPage, reloadTick])

  useEffect(() => {
    if (firstPage) showFirstPage(firstPage)
  }, [firstPage])

  const loadMore = () => {
    setLoadingMore(true)
    setError('')
    loadPage(page + 1)
      .then((data) => {
        setItems((current) => {
          // New entries shift the pages, so the next page can repeat the last rows.
          const known = new Set(current.map((entry) => entry.id))
          return [...current, ...(data?.items ?? []).filter((entry) => !known.has(entry.id))]
        })
        setPage((current) => current + 1)
        setHasMore(Boolean(data?.hasMore))
      })
      .catch((err) => setError(err?.message || 'Unable to load history.'))
      .finally(() => setLoadingMore(false))
  }

  if (status === 'loading') {
    return (
      <div className="flex h-40 items-center justify-center" role="status" aria-label="Loading history">
        <Loader size={2} />
      </div>
    )
  }

  const errorBox = error ? (
    <div className="rounded-xs border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger-strong" role="alert">
      {error}
      {status === 'error' ? (
        <button type="button" onClick={() => setReloadTick((tick) => tick + 1)} className="ml-2 font-medium underline">
          Retry
        </button>
      ) : null}
    </div>
  ) : null
  if (status === 'error') return errorBox

  return (
    <>
      <ul className="relative space-y-2">
        {items.map((entry, index) => (
          <ActivityEntry key={entry.id} entry={entry} last={index === items.length - 1} showDeal={showDeal} />
        ))}
        {!items.length ? (
          <li
            className="rounded-[10px] border border-dashed px-3 py-6 text-center text-sm text-[var(--ew-muted)]"
            style={{ borderColor: 'var(--ew-line)' }}
          >
            No activity recorded yet.
          </li>
        ) : null}
      </ul>
      {hasMore ? (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-[10px] border border-dashed text-xs font-medium transition-colors disabled:cursor-wait"
          style={{ borderColor: 'var(--ew-line)' }}
        >
          {loadingMore ? <Loader size={1.1} /> : 'Load more'}
        </button>
      ) : null}
      {errorBox ? <div className="mt-2">{errorBox}</div> : null}
    </>
  )
}
