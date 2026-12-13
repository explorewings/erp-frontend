import { useLayoutEffect, useRef, useState } from 'react'

/*
 * "Booked vs collected, by month": one stacked column per month, collected at
 * the base and the outstanding balance on top, so each column's height is the
 * month's booked value. Cancelled bookings are not in it.
 *
 * Colours were validated with the dataviz palette checker (light surface):
 * lightness band, chroma floor, CVD and normal-vision separation, contrast.
 */
export const SERIES = {
  collected: { label: 'Collected', color: '#cc785c' },
  outstanding: { label: 'Outstanding', color: '#3f7fb5' },
}

const HEIGHT = 240
const PAD = { top: 12, right: 8, bottom: 28, left: 52 }
const BAR_MAX = 24
const GAP = 2
const RADIUS = 4

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

/** A round axis maximum and 4 even steps. */
function niceScale(max) {
  if (max <= 0) return { top: 1000, ticks: [0, 250, 500, 750, 1000] }
  const rough = max / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => s >= rough)
  const top = step * 4
  return { top, ticks: [0, 1, 2, 3, 4].map((i) => i * step) }
}

/** A column segment with a rounded top and a square base. */
function segmentPath(x, y, width, height, roundTop) {
  if (height <= 0) return ''
  const r = roundTop ? Math.min(RADIUS, height, width / 2) : 0
  return [
    `M${x},${y + height}`,
    `L${x},${y + r}`,
    r ? `Q${x},${y} ${x + r},${y}` : '',
    `L${x + width - r},${y}`,
    r ? `Q${x + width},${y} ${x + width},${y + r}` : '',
    `L${x + width},${y + height}`,
    'Z',
  ].join(' ')
}

function shortMonth(value, withYear) {
  const [y, m] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { month: 'short', ...(withYear ? { year: '2-digit' } : {}), timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  )
}

function longMonth(value) {
  const [y, m] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
}

export default function BookingMonthChart({ months }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const node = wrapRef.current
    if (!node) return undefined
    const update = () => setWidth(node.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const data = months.map((row) => {
    const booked = Number(row.booked)
    const collected = Math.min(Number(row.received), booked)
    return { ...row, bookedN: booked, collectedN: collected, outstandingN: Math.max(0, booked - collected) }
  })
  const { top, ticks } = niceScale(Math.max(0, ...data.map((d) => d.bookedN)))
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const band = data.length ? plotW / data.length : 0
  const barW = Math.max(6, Math.min(BAR_MAX, band * 0.6))
  const y = (value) => PAD.top + plotH - (value / top) * plotH
  const labelEvery = band < 44 ? Math.ceil(44 / Math.max(band, 1)) : 1
  const active = hover === null ? null : data[hover]

  return (
    <div>
      {/* Legend: two series, keyed by a swatch beside text in text colours. */}
      <ul className="mb-3 flex flex-wrap gap-4 text-meta text-muted" aria-label="Legend">
        {Object.values(SERIES).map((series) => (
          <li key={series.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: series.color }} aria-hidden="true" />
            {series.label}
          </li>
        ))}
      </ul>
      <div ref={wrapRef} className="relative w-full" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={HEIGHT} role="img" aria-label="Booked value by month, split into collected and outstanding">
            {/* Gridlines and y-axis ticks */}
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--ew-line)" strokeWidth="1" />
                <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ew-muted)">
                  {tick === 0 ? '0' : compact.format(tick)}
                </text>
              </g>
            ))}

            {data.map((d, i) => {
              const cx = PAD.left + band * i + band / 2
              const x = cx - barW / 2
              const collectedTop = y(d.collectedN)
              const collectedH = PAD.top + plotH - collectedTop
              const outstandingTop = y(d.bookedN)
              // 2px surface gap between the two segments.
              const outstandingH = Math.max(0, collectedTop - outstandingTop - (d.collectedN > 0 ? GAP : 0))
              const showLabel = i % labelEvery === 0
              const withYear = i === 0 || d.month.endsWith('-01')
              return (
                <g key={d.month}>
                  <path d={segmentPath(x, collectedTop, barW, collectedH, d.outstandingN === 0)} fill={SERIES.collected.color} />
                  <path d={segmentPath(x, outstandingTop, barW, outstandingH, true)} fill={SERIES.outstanding.color} />
                  {showLabel ? (
                    <text x={cx} y={HEIGHT - 8} textAnchor="middle" fontSize="11" fill="var(--ew-muted)">
                      {shortMonth(d.month, withYear)}
                    </text>
                  ) : null}
                  {/* Hit target: the whole band, focusable for keyboard users. */}
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.top}
                    width={band}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${longMonth(d.month)}: booked ${rupees.format(d.bookedN)}, collected ${rupees.format(d.collectedN)}, outstanding ${rupees.format(d.outstandingN)}`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    style={{ outline: 'none', cursor: 'default' }}
                  />
                  {hover === i ? (
                    <line x1={cx} x2={cx} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--ew-line)" strokeWidth="1" pointerEvents="none" />
                  ) : null}
                </g>
              )
            })}
          </svg>
        ) : (
          <div style={{ height: HEIGHT }} />
        )}

        {active ? (
          <div
            role="status"
            className="pointer-events-none absolute z-10 min-w-[11rem] rounded-xs border border-line bg-surface px-3 py-2 shadow-panel"
            style={{
              top: 0,
              left: Math.min(Math.max(PAD.left + band * hover + band / 2 - 88, 0), Math.max(0, width - 180)),
            }}
          >
            <p className="text-meta font-medium text-ink">{longMonth(active.month)}</p>
            <dl className="mt-1.5 space-y-1 text-meta">
              <div className="flex items-center justify-between gap-4">
                <dd className="font-semibold tabular-nums text-ink">{rupees.format(active.bookedN)}</dd>
                <dt className="text-muted">Booked</dt>
              </div>
              {[
                ['collected', active.collectedN],
                ['outstanding', active.outstandingN],
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <dd className="flex items-center gap-1.5 font-semibold tabular-nums text-ink">
                    <span className="h-0.5 w-3 rounded-full" style={{ background: SERIES[key].color }} aria-hidden="true" />
                    {rupees.format(value)}
                  </dd>
                  <dt className="text-muted">{SERIES[key].label}</dt>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4">
                <dd className="font-semibold tabular-nums text-ink">{active.bookings}</dd>
                <dt className="text-muted">Bookings{active.cancelled ? ` · ${active.cancelled} cancelled` : ''}</dt>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </div>
  )
}
