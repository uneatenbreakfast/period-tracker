import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Settings, Snapshot } from '../types'
import { cycleTrends, trendListEntries } from '../lib/cycle'
import { formatRange, ordinal } from '../lib/ui'
import { detailScrollY } from '../lib/detailScroll'
import { CalendarIcon, CycleBar, StageBadge } from './CycleBar'
import CycleDetailCard from './CycleDetailCard'

interface StatTileProps {
  icon: React.ReactNode
  value: string
  unit: string
  label: string
  testId: string
}

/** Fitbit-style flat stat: icon top-left, bold value below it, label under the value. */
function StatTile({ icon, value, unit, label, testId }: StatTileProps) {
  return (
    <div className="flex items-start gap-2.5" data-testid={testId}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0">
        <span className="block text-lg font-extrabold leading-6 tracking-tight text-[#3d4147]">
          {value}
          {unit ? <span className="ml-1 text-xs font-extrabold text-[#8b9198]">{unit}</span> : null}
        </span>
        <span className="mt-0.5 block text-[11px] font-semibold leading-4 text-[#8b9198]">{label}</span>
      </span>
    </div>
  )
}

interface TrendsCardProps {
  snap: Snapshot
  /** User prediction defaults — seed the trends averages when data is thin (BLOOM-0002). */
  settings: Settings
}

export default function TrendsCard({ snap, settings }: TrendsCardProps) {
  const { rows, stats } = useMemo(() => cycleTrends(snap.entries, settings), [snap.entries, settings])
  /** Cycle whose detail page is open; null shows the averages + MY CYCLES list. */
  const [detailStart, setDetailStart] = useState<string | null>(null)
  const maxLen = useMemo(
    () => rows.reduce((m, r) => Math.max(m, r.cycleLength ?? r.periodLength), 0),
    [rows],
  )
  // Newest cycle first, with a year header wherever the year changes.
  const listEntries = useMemo(() => trendListEntries([...rows].reverse()), [rows])
  const detailRow = detailStart === null ? null : rows.find((r) => r.start === detailStart) ?? null

  // The list and the detail page share one page flow: remember where the list
  // was, jump to the top when the detail page replaces it, and restore on Back.
  const savedScrollY = useRef(0)
  const wasDetailOpen = useRef(false)
  useLayoutEffect(() => {
    const isOpen = detailStart !== null
    const target = detailScrollY(wasDetailOpen.current, isOpen, savedScrollY.current)
    wasDetailOpen.current = isOpen
    if (target !== null) window.scrollTo(0, target)
  }, [detailStart])

  if (detailRow) {
    return (
      <CycleDetailCard snap={snap} settings={settings} row={detailRow} onBack={() => setDetailStart(null)} />
    )
  }

  if (rows.length === 0) {
    return (
      <div className="-mx-4 rounded-3xl border-2 border-dashed border-rose-200 bg-rose-50/50 p-6 text-center">
        <p className="text-3xl">📊</p>
        <p className="mt-2 text-sm font-semibold text-ink">No trends yet</p>
        <p className="mt-1 text-sm text-ink-soft">
          Log a couple of cycles on the calendar to see averages and cycle history here.
        </p>
      </div>
    )
  }

  const statsTile = (testId: string, icon: React.ReactNode, value: string | null, unit: string, label: string) => (
    <StatTile testId={testId} icon={icon} value={value ?? '—'} unit={value === null ? '' : unit} label={label} />
  )

  return (
    <div className="-mx-4 flex flex-col gap-4 px-4 pb-6 pt-2" data-testid="trends-panel">
      <section className="rounded-3xl bg-white px-5 py-5 shadow-[0_6px_18px_rgba(0,0,0,0.08)]">
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-4">
          {statsTile(
            'stat-period',
            <StageBadge kind="drop" color={settings.style.period} size="stat" />,
            stats.avgPeriodLength === null ? null : String(stats.avgPeriodLength),
            'Days',
            'Average Period Length',
          )}
          {statsTile(
            'stat-ovulation',
            <StageBadge
              kind="flower"
              color={settings.style.trendOvulation}
              markColor={settings.style.trendOvulation}
              size="stat"
            />,
            stats.avgOvulationDay === null ? null : ordinal(stats.avgOvulationDay),
            'Day',
            'Average Estimated Ovulation',
          )}
          {statsTile(
            'stat-cycle',
            <CalendarIcon className="h-9 w-9 text-[#5a5a5f]" />,
            stats.avgCycleLength === null ? null : String(stats.avgCycleLength),
            'Days',
            'Average Cycle Length',
          )}
        </div>
      </section>

      <section
        className="overflow-hidden rounded-3xl bg-white shadow-[0_6px_18px_rgba(0,0,0,0.08)]"
        data-testid="my-cycles-card"
      >
        <h2 className="border-b border-[#e6e9ec] bg-[#f1f3f5] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#4f545c]">
          My cycles
        </h2>
        <ul>
          {listEntries.map((entry) =>
            entry.type === 'year' ? (
              <li
                key={`year-${entry.year}`}
                className="border-b border-[#eceef0] bg-[#fafbfc] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8b9198]"
                data-testid={`cycle-year-${entry.year}`}
              >
                {entry.year}
              </li>
            ) : (
              <li key={entry.row.start} className="border-b border-[#eceef0] px-4 last:border-b-0">
                <button
                  type="button"
                  onClick={() => {
                    savedScrollY.current = window.scrollY
                    setDetailStart(entry.row.start)
                  }}
                  className="w-full pb-3 pt-3 text-left"
                  data-testid={`cycle-row-${entry.row.start}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold leading-6 text-[#4b4e57]">
                      {formatRange(entry.row.start, entry.row.end)}
                    </span>
                    {entry.row.isOutlier && (
                      <span
                        className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase leading-4 tracking-wide text-amber-700"
                        data-testid={`cycle-outlier-${entry.row.start}`}
                      >
                        Outlier · omitted from averages
                      </span>
                    )}
                    <span className="shrink-0 text-lg leading-none text-[#878787]" aria-hidden>
                      ›
                    </span>
                  </span>
                  <span className="mt-1 block border-t border-[#eceef0]" aria-hidden />
                  <span className="mt-1.5 block text-[11px] font-semibold leading-5 text-[#4a4e58]">
                    <span className="font-bold text-[#3f434a]">Period:</span> {entry.row.periodLength} days
                    <span className="mx-1 text-[#c3c8ce]"> | </span>
                    <span className="font-bold text-[#3f434a]">Ovulation:</span>{' '}
                    {entry.row.ovulationDay === null ? '—' : `${ordinal(entry.row.ovulationDay)} day`}
                    <span className="mx-1 text-[#c3c8ce]"> | </span>
                    <span className="font-bold text-[#3f434a]">Cycle Length:</span>{' '}
                    {entry.row.isOutlier ? '—' : entry.row.cycleLength === null ? '—' : `${entry.row.cycleLength} days`}
                  </span>
                  <CycleBar row={entry.row} style={settings.style} maxLen={maxLen} />
                </button>
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  )
}
