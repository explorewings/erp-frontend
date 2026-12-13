import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  LuCalendarDays,
  LuDownload,
  LuChevronLeft,
  LuChevronRight,
  LuExternalLink,
  LuFileText,
  LuLink2,
  LuMaximize2,
  LuMessageSquare,
  LuSearch,
  LuX,
} from 'react-icons/lu'
import Loader from '../../appcomponents/loader.jsx'
import { fetchTeamReports, updateReportRemarks } from '../api.js'
import ReportSettingsMenu from './report-settings-menu.jsx'

/*
 * Superadmin view of the daily reports, built to be read at a glance.
 *
 * Day:  who hasn't reported (name chips), then every report as a card,
 *       readable without clicking, with an inline remark.
 * Week: an attendance grid (people × days, worst first). Clicking a cell
 *       jumps to that day's card.
 */

const ZONE = 'Asia/Kolkata'
const DAY_MS = 86_400_000
const ROLE = { staff: 'Staff', admin: 'Admin', superadmin: 'Superadmin', superuser: 'Superuser' }

function nowInZone() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

// Plain dates as UTC midnights, so no local-zone shift can creep in.
const toUtc = (value) => Date.parse(`${value}T00:00:00Z`)
const addDays = (value, n) => new Date(toUtc(value) + n * DAY_MS).toISOString().slice(0, 10)
const weekdayOf = (value) => new Date(toUtc(value)).getUTCDay()
const mondayOf = (value) => addDays(value, -((weekdayOf(value) + 6) % 7))
const fmt = (value, options) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options }).format(new Date(toUtc(value)))
const longDay = (value) => fmt(value, { weekday: 'long', day: 'numeric', month: 'long' })
const timeOf = (iso) => new Intl.DateTimeFormat('en-IN', { timeZone: ZONE, hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
const dueLabel = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(new Date(Date.UTC(2000, 0, 1, h, m)))
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** off | future | open (today, before the due time) | due (a missing report counts as missing). */
function dayState(day, settings, now) {
  if (settings.skipDays.includes(weekdayOf(day))) return 'off'
  if (day > now.date) return 'future'
  if (day < now.date) return 'due'
  if (!settings.dueTime) return 'open'
  const [h, m] = settings.dueTime.split(':').map(Number)
  return now.minutes >= h * 60 + m ? 'due' : 'open'
}

function latestWorkingDay(from, skipDays) {
  let day = from
  for (let i = 0; i < 7 && skipDays.includes(weekdayOf(day)); i += 1) day = addDays(day, -1)
  return day
}

/** Per person, for the loaded week: how many working days were due and how many they sent. */
function weekRecord(data, days, now) {
  const record = new Map()
  for (const person of data.people) {
    let due = 0
    let sent = 0
    let late = 0
    for (const day of days) {
      const state = dayState(day, data, now)
      if (state === 'off' || state === 'future') continue
      const report = data.reports.find((r) => r.reportDate === day && r.createdBy === person.id)
      if (report) {
        sent += 1
        if (report.late) late += 1
      }
      if (state === 'due' || report) due += 1
    }
    record.set(person.id, { due, sent, late, missed: Math.max(0, due - sent) })
  }
  return record
}

const TAG = {
  onTime: 'border-accent/40 bg-accent-soft text-accent-strong',
  late: 'border-dashed border-[#cc785c] bg-surface text-accent-strong',
}

// Soft avatar colours, picked per name so the same person always gets the same one.
const AVATAR = [
  'bg-[#fde8df] text-[#9a4a2c]',
  'bg-[#e3effa] text-[#2c5f8a]',
  'bg-[#e6f4ea] text-[#2f6b3f]',
  'bg-[#f3e8fb] text-[#6b3d8f]',
  'bg-[#fff4d6] text-[#86620f]',
  'bg-[#e0f4f4] text-[#1f6a6a]',
  'bg-[#fbe5ee] text-[#8f3457]',
  'bg-[#ebedf0] text-[#4a5160]',
]
function avatarOf(name = '') {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  const digits = name.match(/\d+$/)?.[0] ?? ''
  const letters =
    parts.length > 1 ? parts[0][0] + parts[1][0] : digits ? (parts[0]?.[0] ?? '?') + digits.slice(0, 2) : (parts[0] ?? '?').slice(0, 2)
  return { initials: letters.toUpperCase(), cls: AVATAR[hash % AVATAR.length] }
}

function Avatar({ name, size = 'md' }) {
  const { initials, cls } = avatarOf(name)
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${cls} ${size === 'sm' ? 'h-6 w-6 text-[0.625rem]' : 'h-9 w-9 text-micro'}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

const DOT = {
  onTime: 'bg-[#cc785c]',
  late: 'border-[1.5px] border-[#cc785c] bg-surface',
  missing: 'bg-danger',
  open: 'border border-line',
  off: 'bg-line/60',
}

/** Mon–Sun dots for one person: this week at a glance. */
function WeekDots({ personId, expected, days, data, now }) {
  return (
    <span className="flex items-center gap-[3px]" aria-hidden="true">
      {days.map((day) => {
        const state = dayState(day, data, now)
        const report = data.reports.find((r) => r.reportDate === day && r.createdBy === personId)
        const tone = report ? (report.late ? 'late' : 'onTime') : state === 'off' ? 'off' : expected && state === 'due' ? 'missing' : 'open'
        return <span key={day} title={`${fmt(day, { weekday: 'short' })}`} className={`h-2 w-2 rounded-full ${DOT[tone]}`} />
      })}
    </span>
  )
}

/* ------------------------------------------------------------ remark */

// Ready-made phrases offered as chips in the Write box. The first one is also the one-click "Good work" button.
const QUICK_REMARKS = [
  'Good work 👍',
  'Excellent, keep it up! 🌟',
  'Noted, thank you.',
  'Please add more detail.',
  'Please send it before the due time.',
  'Follow up on these leads tomorrow.',
  'Share the quotation status in your next report.',
  'Update the client details in CRM.',
  'Collect the pending payment.',
  'Let’s discuss this tomorrow.',
]

function RemarkBox({ token, report, person, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(report.remarks ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (value) => {
    setBusy(true)
    setError('')
    try {
      const updated = await updateReportRemarks(token, report.id, value.trim() || null)
      onSaved(updated)
      setText(updated.remarks ?? '')
      setEditing(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return report.remarks ? (
      <div className="flex items-start gap-2 rounded-xs bg-accent-soft px-3 py-2">
        <LuMessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-body-sm text-ink">
          <span className="font-medium text-accent-strong">Your remark: </span>
          {report.remarks}
        </p>
        <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-meta font-medium text-accent-strong hover:underline">
          Edit
        </button>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save(QUICK_REMARKS[0])}
          disabled={busy}
          className="inline-flex h-8 items-center gap-1.5 rounded-pill bg-[#cc785c] px-3 text-meta font-medium text-white transition-colors hover:bg-[#b36a4e] disabled:opacity-60"
          title={`Send “${QUICK_REMARKS[0]}” to ${person.username}`}
        >
          {busy ? 'Sending…' : 'Good work 👍'}
        </button>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-line px-3 text-meta font-medium text-ink transition-colors hover:bg-ground"
        >
          <LuMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Write
        </button>
        {error ? <p className="text-meta text-danger-strong">{error}</p> : null}
      </div>
    )
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {QUICK_REMARKS.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => setText((current) => (current.trim() ? `${current.trim()} ${phrase}` : phrase))}
            className="rounded-pill border border-line bg-ground px-2.5 py-1 text-micro text-ink hover:border-[#cc785c] hover:text-accent-strong"
          >
            {phrase}
          </button>
        ))}
      </div>
      <label htmlFor={`remark-${report.id}`} className="sr-only">
        Remark for {person.username}
      </label>
      <textarea
        id={`remark-${report.id}`}
        rows={2}
        maxLength={4000}
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={`Feedback for ${person.username} — they get a notification`}
        className="w-full resize-none rounded-xs border border-field bg-surface px-3 py-2 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
      />
      <div className="mt-1.5 flex items-center justify-end gap-2">
        {error ? <p className="mr-auto text-meta text-danger-strong">{error}</p> : null}
        <button
          type="button"
          onClick={() => {
            setEditing(false)
            setText(report.remarks ?? '')
            setError('')
          }}
          className="rounded-xs px-3 py-1.5 text-meta font-medium text-muted hover:bg-ground"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void save(text)}
          disabled={busy || text.trim() === (report.remarks ?? '').trim()}
          className="rounded-xs bg-[#cc785c] px-3 py-1.5 text-meta font-medium text-white hover:bg-[#b36a4e] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
        >
          {busy ? 'Saving…' : 'Send remark'}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ attachments */

const FILE_KIND = {
  'application/pdf': { label: 'PDF', cls: 'bg-danger-soft text-danger-strong' },
  'application/msword': { label: 'Word', cls: 'bg-[#ebedf0] text-[#4a5160]' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { label: 'Word', cls: 'bg-[#ebedf0] text-[#4a5160]' },
  'application/vnd.ms-excel': { label: 'Excel', cls: 'bg-accent-soft text-accent-strong' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { label: 'Excel', cls: 'bg-accent-soft text-accent-strong' },
  'text/csv': { label: 'CSV', cls: 'bg-accent-soft text-accent-strong' },
  'text/plain': { label: 'Text', cls: 'bg-[#ebedf0] text-[#4a5160]' },
}
const fileSize = (bytes) =>
  !bytes ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

/** Full-size image over the page. Escape, the ✕ or a click outside closes it. */
function ImageViewer({ attachment, owner, onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Image from ${owner}`}
      className="fixed inset-0 z-[80] flex flex-col bg-[rgba(16,14,12,0.88)] p-4 sm:p-8"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="mb-3 flex items-center gap-3 text-white">
        <p className="min-w-0 flex-1 truncate text-body-sm">
          <span className="font-semibold">{owner}</span> · {attachment.name}
        </p>
        <a href={attachment.url} className="inline-flex h-9 items-center gap-1.5 rounded-xs bg-white/10 px-3 text-body-sm font-medium hover:bg-white/20">
          <LuDownload className="h-4 w-4" aria-hidden="true" /> Download
        </a>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-xs bg-white/10 hover:bg-white/20">
          <LuX className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <img src={attachment.previewUrl} alt={attachment.name || `Image from ${owner}`} className="max-h-full max-w-full rounded-xs object-contain shadow-2xl" />
      </div>
    </div>,
    document.body,
  )
}

function Attachment({ attachment, owner }) {
  const [viewing, setViewing] = useState(false)
  const [broken, setBroken] = useState(false)

  if (attachment.type === 'url') {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noreferrer"
        className="flex w-fit max-w-full items-center gap-1.5 rounded-xs border border-line px-2.5 py-1.5 text-meta font-medium text-ink hover:bg-ground"
      >
        <LuLink2 className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span className="truncate">{attachment.url}</span>
        <LuExternalLink className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
      </a>
    )
  }

  if (attachment.previewUrl && !broken) {
    return (
      <>
        <button
          type="button"
          onClick={() => setViewing(true)}
          className="group relative block w-full overflow-hidden rounded-xs border border-line bg-ground"
          aria-label={`View image ${attachment.name ?? ''} full size`}
        >
          <img
            src={attachment.previewUrl}
            alt={attachment.name || `Image from ${owner}`}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-44 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-pill bg-black/60 px-2 py-0.5 text-micro font-medium text-white">
            <LuMaximize2 className="h-3 w-3" aria-hidden="true" /> View
          </span>
        </button>
        {viewing ? <ImageViewer attachment={attachment} owner={owner} onClose={() => setViewing(false)} /> : null}
      </>
    )
  }

  const kind = FILE_KIND[attachment.contentType] ?? (attachment.contentType?.startsWith('image/') ? { label: 'Image', cls: 'bg-[#f3e8fb] text-[#6b3d8f]' } : { label: 'File', cls: 'bg-[#ebedf0] text-[#4a5160]' })
  return (
    <div className="flex items-center gap-3 rounded-xs border border-line bg-surface px-3 py-2">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xs ${kind.cls}`} aria-hidden="true">
        <LuFileText className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm font-medium text-ink">{attachment.name || 'Attached file'}</span>
        <span className="block text-micro text-muted">
          {kind.label}
          {attachment.size ? ` · ${fileSize(attachment.size)}` : ''}
        </span>
      </span>
      <a
        href={attachment.url}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xs border border-line px-2.5 text-meta font-medium text-ink hover:bg-ground"
      >
        <LuDownload className="h-3.5 w-3.5" aria-hidden="true" /> Download
      </a>
    </div>
  )
}

/* ------------------------------------------------------------ day */

function ReportCard({ token, person, report, record, days, data, now, highlight, onSaved }) {
  return (
    <article
      id={`report-card-${person.id}`}
      className={`flex flex-col rounded-control border bg-surface shadow-[0_1px_2px_rgba(20,20,20,0.04)] transition-shadow hover:shadow-[0_4px_14px_rgba(20,20,20,0.07)] ${
        highlight ? 'border-[#cc785c] ring-4 ring-accent/20' : 'border-line'
      }`}
    >
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar name={person.username} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h3 className="truncate text-body-sm font-semibold text-ink">{person.username}</h3>
            <span className={`rounded-pill border px-2 py-0.5 text-micro font-medium ${report.late ? TAG.late : TAG.onTime}`}>
              {report.late ? 'Late' : 'On time'} · {timeOf(report.submittedAt)}
            </span>
            {report.editedAt ? <span className="text-micro italic text-muted">edited</span> : null}
          </div>
          <div className="mt-1 flex items-center gap-2 text-micro text-muted">
            <span>{ROLE[person.role] ?? person.role}</span>
            <span aria-hidden="true">·</span>
            <WeekDots personId={person.id} expected={person.expected} days={days} data={data} now={now} />
            {record && person.expected ? (
              <span className={record.missed ? 'font-medium text-danger-strong' : ''}>
                {record.sent}/{record.due} this week
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <ol className="mt-3 flex-1 space-y-1.5 px-4">
        {report.reports.map((point, index) => (
          <li key={index} className="flex gap-2.5 text-body-sm leading-relaxed text-ink">
            <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[#cc785c]/70" aria-hidden="true" />
            <span className="min-w-0 whitespace-pre-wrap break-words">{point}</span>
          </li>
        ))}
      </ol>

      {report.attachment ? (
        <div className="mx-4 mt-3">
          <Attachment attachment={report.attachment} owner={person.username} />
        </div>
      ) : null}

      <div className="mt-4 rounded-b-control border-t border-line bg-ground/40 px-4 py-3">
        <RemarkBox token={token} report={report} person={person} onSaved={onSaved} />
      </div>
    </article>
  )
}

function StatTile({ label, value, sub, tone = 'ink', active, onClick, children }) {
  const toneCls = { ink: 'text-ink', danger: 'text-danger-strong', accent: 'text-accent-strong' }[tone]
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick, 'aria-pressed': active } : {})}
      className={`flex flex-col items-stretch justify-start rounded-control border bg-surface px-4 py-3 text-left transition-colors ${
        active ? 'border-[#cc785c] ring-2 ring-accent/20' : 'border-line'
      } ${onClick ? 'hover:border-[#cc785c]/60' : ''}`}
    >
      <span className="block text-label font-medium text-muted">{label}</span>
      <span className={`mt-1 block text-heading font-semibold leading-none tabular-nums ${toneCls}`}>{value}</span>
      {sub ? <span className="mt-1.5 block text-micro text-muted">{sub}</span> : null}
      {children}
    </Tag>
  )
}

function DayView({ token, day, days, data, now, record, highlight, onSaved }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const state = dayState(day, data, now)
  const byPerson = new Map(data.reports.filter((r) => r.reportDate === day).map((r) => [r.createdBy, r]))
  const expected = data.people.filter((person) => person.expected)
  const notIn = expected.filter((person) => !byPerson.has(person.id))
  const sent = data.people
    .filter((person) => byPerson.has(person.id))
    .map((person) => ({ person, report: byPerson.get(person.id) }))
    .sort((a, b) => a.report.submittedAt.localeCompare(b.report.submittedAt))
  const reportedExpected = expected.length - notIn.length
  const lateCount = sent.filter((row) => row.report.late).length
  const needRemark = sent.filter((row) => !row.report.remarks).length
  const pct = expected.length ? Math.round((reportedExpected / expected.length) * 100) : 0

  const needle = query.trim().toLowerCase()
  const shown = sent.filter(
    (row) =>
      (filter === 'all' || (filter === 'late' && row.report.late) || (filter === 'remark' && !row.report.remarks)) &&
      (!needle || row.person.username.toLowerCase().includes(needle)),
  )
  const toggle = (next) => setFilter((current) => (current === next ? 'all' : next))

  if (state === 'off') {
    return (
      <p className="rounded-control border border-line bg-surface px-4 py-12 text-center text-body-sm text-muted">
        {fmt(day, { weekday: 'long' })} is an off day — no reports are expected.
      </p>
    )
  }
  if (expected.length === 0 && sent.length === 0) {
    return (
      <p className="rounded-control border border-line bg-surface px-4 py-12 text-center text-body-sm text-muted">
        No one is set up to send daily reports. Give staff the Reports menu in Settings → Permissions.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {/* At a glance */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Reported" value={`${reportedExpected}/${expected.length}`} active={filter === 'all'} onClick={() => setFilter('all')}>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ground" aria-hidden="true">
            <span className="block h-full rounded-full bg-[#cc785c]" style={{ width: `${pct}%` }} />
          </span>
          <span className="mt-1 block text-micro text-muted">{pct}% of the team · show all</span>
        </StatTile>
        <StatTile
          label={state === 'due' ? 'Missing' : 'Not in yet'}
          value={notIn.length}
          tone={notIn.length && state === 'due' ? 'danger' : 'ink'}
          sub={notIn.length ? (state === 'due' ? 'Names below' : `Due by ${dueLabel(data.dueTime)}`) : 'Nobody — great'}
        />
        <StatTile
          label="Late"
          value={lateCount}
          tone={lateCount ? 'accent' : 'ink'}
          sub={lateCount ? 'Click to see who' : 'Everyone on time'}
          active={filter === 'late'}
          onClick={lateCount ? () => toggle('late') : undefined}
        />
        <StatTile
          label="Waiting for your remark"
          value={needRemark}
          tone={needRemark ? 'accent' : 'ink'}
          sub={needRemark ? 'Click to review them' : 'All reviewed ✓'}
          active={filter === 'remark'}
          onClick={needRemark ? () => toggle('remark') : undefined}
        />
      </div>

      {/* Who hasn't reported */}
      {notIn.length ? (
        <section
          className={`rounded-control border px-4 py-3 ${state === 'due' ? 'border-danger/25 bg-danger-soft' : 'border-line bg-surface'}`}
          aria-label="Not reported"
        >
          <h3 className={`text-body-sm font-semibold ${state === 'due' ? 'text-danger-strong' : 'text-ink'}`}>
            {state === 'due' || !data.dueTime ? `Didn’t report (${notIn.length})` : `Not in yet (${notIn.length}) — due by ${dueLabel(data.dueTime)}`}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {notIn.map((person) => {
              const missed = record.get(person.id)?.missed ?? 0
              return (
                <li
                  key={person.id}
                  className="inline-flex items-center gap-2 rounded-pill border border-line bg-surface py-1 pl-1 pr-3 text-meta text-ink"
                  title={missed ? `Missed ${plural(missed, 'day')} this week` : undefined}
                >
                  <Avatar name={person.username} size="sm" />
                  {person.username}
                  {missed > 1 ? <span className="rounded-pill bg-danger px-1.5 text-micro font-semibold text-white">{missed}× this week</span> : null}
                </li>
              )
            })}
          </ul>
        </section>
      ) : expected.length && state === 'due' ? (
        <p className="rounded-control border border-accent/30 bg-accent-soft px-4 py-3 text-body-sm font-medium text-accent-strong">
          ✓ Everyone has reported.
        </p>
      ) : null}

      {/* Reports */}
      {sent.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-sm font-semibold text-ink">
              {filter === 'late' ? 'Late reports' : filter === 'remark' ? 'Reports waiting for your remark' : 'Reports'}{' '}
              <span className="font-normal text-muted">({shown.length})</span>
              {filter !== 'all' ? (
                <button type="button" onClick={() => setFilter('all')} className="ml-2 text-meta font-medium text-accent-strong hover:underline">
                  Show all
                </button>
              ) : null}
            </h3>
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Search staff</span>
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search staff"
                className="h-9 w-full rounded-xs border border-field bg-surface pl-9 pr-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
              />
            </label>
          </div>

          {shown.length ? (
            <div className="grid items-stretch gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {shown.map(({ person, report }) => (
                <ReportCard
                  key={report.id}
                  token={token}
                  person={person}
                  report={report}
                  record={record.get(person.id)}
                  days={days}
                  data={data}
                  now={now}
                  highlight={highlight === person.id}
                  onSaved={onSaved}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-control border border-line bg-surface px-4 py-8 text-center text-body-sm text-muted">
              {needle ? `No report from anyone matching “${query.trim()}”.` : 'Nothing matches this filter.'}
            </p>
          )}
        </>
      ) : (
        <p className="rounded-control border border-line bg-surface px-4 py-12 text-center text-body-sm text-muted">
          No reports for {longDay(day)} yet.
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ week */

const CELL = {
  onTime: { mark: '✓', cls: 'bg-[#cc785c] text-white border-[#cc785c]', text: 'on time' },
  late: { mark: '✓', cls: 'border-dashed border-[#cc785c] bg-surface text-accent-strong', text: 'late' },
  missing: { mark: '✕', cls: 'bg-danger-soft text-danger-strong border-danger/25', text: 'missing' },
}

function WeekView({ days, data, now, record, onOpenDay }) {
  const [query, setQuery] = useState('')
  const states = days.map((day) => dayState(day, data, now))
  const needle = query.trim().toLowerCase()
  const people = data.people
    .filter((person) => person.expected || data.reports.some((r) => r.createdBy === person.id))
    .filter((person) => !needle || person.username.toLowerCase().includes(needle))
    // Worst first: the people who need a word come to the top.
    .sort((a, b) => (record.get(b.id)?.missed ?? 0) - (record.get(a.id)?.missed ?? 0) || a.username.localeCompare(b.username))

  return (
    <div className="space-y-3">
      <label className="relative block max-w-xs">
        <span className="sr-only">Search staff</span>
        <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search staff"
          className="h-9 w-full rounded-xs border border-field bg-surface pl-9 pr-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
      </label>

      <div className="overflow-x-auto rounded-control border border-line bg-surface">
        <table className="w-full min-w-[40rem] text-body-sm">
          <thead>
            <tr className="border-b border-line bg-ground/60">
              <th scope="col" className="px-4 py-2.5 text-left text-label font-medium text-muted">
                Staff
              </th>
              {days.map((day, i) => (
                <th key={day} scope="col" className={`px-1 py-2.5 text-center text-label font-medium ${day === now.date ? 'text-accent-strong' : 'text-muted'}`}>
                  {fmt(day, { weekday: 'short' })} <span className="font-normal">{fmt(day, { day: 'numeric' })}</span>
                  {states[i] === 'off' ? <span className="block text-micro font-normal">off</span> : null}
                </th>
              ))}
              <th scope="col" className="px-4 py-2.5 text-right text-label font-medium text-muted">
                Sent
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => {
              const rec = record.get(person.id)
              return (
                <tr key={person.id} className="border-b border-line last:border-b-0 hover:bg-ground/50">
                  <th scope="row" className="px-4 py-2 text-left font-normal">
                    <span className="font-semibold text-ink">{person.username}</span>
                    {!person.expected ? <span className="ml-1.5 text-micro text-muted">(not on list)</span> : null}
                  </th>
                  {days.map((day, i) => {
                    const report = data.reports.find((r) => r.reportDate === day && r.createdBy === person.id)
                    const state = states[i]
                    const kind = report ? (report.late ? 'late' : 'onTime') : person.expected && state === 'due' ? 'missing' : null
                    const label = `${person.username}, ${longDay(day)}`
                    return (
                      <td key={day} className="px-1 py-2 text-center">
                        {kind ? (
                          <button
                            type="button"
                            onClick={() => onOpenDay(day, report ? person.id : null)}
                            aria-label={`${label}: ${CELL[kind].text}${report ? ` at ${timeOf(report.submittedAt)}. Read report.` : '. Open day.'}`}
                            title={report ? `${CELL[kind].text} · ${timeOf(report.submittedAt)}` : 'missing'}
                            className={`inline-flex h-8 w-10 items-center justify-center rounded-xs border text-body-sm font-semibold transition hover:brightness-95 ${CELL[kind].cls}`}
                          >
                            {CELL[kind].mark}
                          </button>
                        ) : (
                          <span className="text-muted" aria-label={`${label}: ${state === 'off' ? 'off day' : 'not due'}`} role="img">
                            {state === 'off' ? '' : '·'}
                          </span>
                        )}
                      </td>
                    )
                  })}
                  <td className="px-4 py-2 text-right tabular-nums">
                    {person.expected ? (
                      <span className={rec.missed ? 'font-semibold text-danger-strong' : 'text-ink'}>
                        {rec.sent}/{rec.due}
                      </span>
                    ) : (
                      <span className="text-muted">{rec.sent}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="inline-flex h-5 w-6 items-center justify-center rounded-xs bg-[#cc785c] text-micro font-semibold text-white">✓</span> on time</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-flex h-5 w-6 items-center justify-center rounded-xs border border-dashed border-[#cc785c] text-micro font-semibold text-accent-strong">✓</span> late</span>
        <span><span className="font-semibold text-danger-strong">✕</span> missing</span>
        <span>Click a ✓ to read that report. People who missed the most are at the top.</span>
      </p>
    </div>
  )
}

/* ------------------------------------------------------------ page */

export default function TeamReports({ token }) {
  const [mode, setMode] = useState('day')
  const [day, setDay] = useState(() => nowInZone().date)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [settled, setSettled] = useState(false)
  const [highlight, setHighlight] = useState(null)
  const now = useMemo(() => nowInZone(), [data]) // refreshed with each load

  const weekStart = mondayOf(day)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetchTeamReports(token, weekStart, addDays(weekStart, 6))
      .then((result) => {
        if (!alive) return
        setData(result)
        if (!settled) {
          // First load: open on the latest working day, never on an off day.
          setSettled(true)
          setDay((current) => latestWorkingDay(current, result.skipDays))
        }
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, weekStart, reloadKey])

  // After jumping from the week grid, bring the chosen card into view.
  useEffect(() => {
    if (mode !== 'day' || !highlight) return undefined
    const timer = setTimeout(() => document.getElementById(`report-card-${highlight}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
    const clear = setTimeout(() => setHighlight(null), 2500)
    return () => {
      clearTimeout(timer)
      clearTimeout(clear)
    }
  }, [mode, highlight, day])

  const record = useMemo(() => (data ? weekRecord(data, days, now) : new Map()), [data, days, now])

  const today = nowInZone().date
  const latest = latestWorkingDay(today, data?.skipDays ?? [])
  const step = (direction) => {
    if (mode === 'week') return setDay((current) => addDays(current, direction * 7))
    let next = addDays(day, direction)
    for (let i = 0; i < 7 && data?.skipDays.includes(weekdayOf(next)); i += 1) next = addDays(next, direction)
    setDay(next)
  }

  const daySummary = (() => {
    if (!data || mode !== 'day' || day < data.from || day > data.to) return null
    const state = dayState(day, data, now)
    if (state === 'off' || state === 'future') return null
    const expected = data.people.filter((person) => person.expected)
    const done = expected.filter((person) => data.reports.some((r) => r.reportDate === day && r.createdBy === person.id)).length
    return { state, expected: expected.length, done, pct: expected.length ? Math.round((done / expected.length) * 100) : 0 }
  })()

  const title =
    mode === 'day'
      ? `${longDay(day)}${day === today ? ' · Today' : ''}`
      : `Week of ${fmt(weekStart, { day: 'numeric', month: 'short' })} – ${fmt(addDays(weekStart, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`
  const navButton = 'flex h-9 w-9 items-center justify-center rounded-xs border border-line bg-surface text-ink hover:bg-ground disabled:opacity-40'

  return (
    <section className="w-full space-y-4" aria-busy={loading}>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button type="button" className={navButton} onClick={() => step(-1)} aria-label={mode === 'day' ? 'Previous day' : 'Previous week'}>
            <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={navButton}
            onClick={() => step(1)}
            disabled={mode === 'day' ? day >= today : addDays(weekStart, 7) > today}
            aria-label={mode === 'day' ? 'Next day' : 'Next week'}
          >
            <LuChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-title text-ink">{title}</h2>
          {daySummary ? (
            <p className="text-body-sm text-muted">Daily reports{data?.dueTime ? ` · due by ${dueLabel(data.dueTime)}` : ''}</p>
          ) : mode === 'week' ? (
            <p className="text-body-sm text-muted">Who reported each day this week</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'day' && day !== latest ? (
            <button type="button" onClick={() => setDay(latest)} className="h-9 rounded-xs border border-line bg-surface px-3 text-body-sm font-medium text-ink hover:bg-ground">
              Latest
            </button>
          ) : null}
          <label className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-xs border border-line bg-surface px-3 text-body-sm font-medium text-ink hover:bg-ground focus-within:ring-4 focus-within:ring-accent/20">
            <LuCalendarDays className="h-4 w-4 text-muted" aria-hidden="true" />
            Pick a date
            <input
              type="date"
              aria-label="Go to date"
              value={day}
              max={today}
              onChange={(event) => event.target.value && setDay(event.target.value)}
              onClick={(event) => event.currentTarget.showPicker?.()}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <div className="flex rounded-xs border border-line bg-surface p-0.5" role="group" aria-label="View">
            {[
              ['day', 'Day'],
              ['week', 'Week'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
                className={`h-8 rounded-[3px] px-4 text-body-sm font-medium transition-colors ${mode === id ? 'bg-[#cc785c] text-white' : 'text-ink hover:bg-ground'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <ReportSettingsMenu token={token} onSaved={() => setReloadKey((key) => key + 1)} />
        </div>
      </div>


      {error ? (
        <p role="alert" className="rounded-xs border border-danger/30 bg-danger/5 px-4 py-3 text-body-sm text-danger-strong">
          {error}
        </p>
      ) : null}

      {!data || day < data.from || day > data.to ? (
        loading ? (
          <div className="flex h-48 items-center justify-center" role="status" aria-label="Loading reports">
            <Loader size={2} />
          </div>
        ) : null
      ) : (
        <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {mode === 'day' ? (
            <DayView
              key={day}
              token={token}
              day={day}
              days={days}
              data={data}
              now={now}
              record={record}
              highlight={highlight}
              onSaved={(updated) =>
                setData((current) => ({
                  ...current,
                  reports: current.reports.map((r) => (r.id === updated.id ? { ...r, ...updated, late: r.late } : r)),
                }))
              }
            />
          ) : (
            <WeekView
              days={days}
              data={data}
              now={now}
              record={record}
              onOpenDay={(nextDay, personId) => {
                setDay(nextDay)
                setMode('day')
                setHighlight(personId)
              }}
            />
          )}
        </div>
      )}
    </section>
  )
}
