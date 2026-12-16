import { useMemo, useState } from 'react'
import type { CalendarStyle, Settings, Snapshot } from '../types'
import { cycleBarLayout, cycleTrends, trendListEntries, type CycleTrendRow } from '../lib/cycle'
import { mixHex } from '../lib/color'
import { formatDayShort, formatRange, ordinal } from '../lib/ui'
import { DropGlyph, FlowerGlyph, GLYPH_CENTER, GLYPH_SIZE } from './StageGlyphs'

/** Shared stage glyphs (Summary tab icons) drawn in a 32-unit square box. */
type GlyphKind = 'drop' | 'flower'

function StageGlyph({
  kind,
  color,
  markColor,
  rimColor,
  filled = true,
  className,
  ...rest
}: {
  kind: GlyphKind
  color: string
  markColor?: string
  rimColor?: string
  /** Drop only: false draws the outline glyph, not a solid drop. */
  filled?: boolean
  className?: string
} & React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={`0 0 ${GLYPH_SIZE} ${GLYPH_SIZE}`} className={className} aria-hidden {...rest}>
      {kind === 'drop' ? (
        <DropGlyph cx={GLYPH_CENTER} cy={GLYPH_CENTER} color={color} filled={filled} rimColor={rimColor} />
      ) : (
        <FlowerGlyph center={GLYPH_CENTER} petalColor={color} markColor={markColor ?? color} />
      )}
    </svg>
  )
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  )
}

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

function CycleBar({
  row,
  style,
  maxLen,
}: {
  row: CycleTrendRow
  style: CalendarStyle
  maxLen: number
}) {
  const l = cycleBarLayout(row, maxLen)
  return (
    <div
      className="relative mt-2.5 h-[14px] rounded-full bg-[#e7ebee]"
      style={{ width: `${l.trackWidth * 100}%` }}
      data-testid={`cycle-bar-${row.start}`}
    >
      {l.showFertile && (
        <div
          className="absolute inset-y-0 rounded-full"
          style={{
            left: `${l.fertileStart * 100}%`,
            width: `${(l.fertileEnd - l.fertileStart) * 100}%`,
            backgroundColor: style.trendFertile,
          }}
          data-testid="cycle-bar-fertile"
        />
      )}
      <div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ width: `${l.periodEnd * 100}%`, backgroundColor: style.period }}
        data-testid="cycle-bar-period"
      />
      {l.showOverlap && (
        <div
          className="absolute inset-y-0 rounded-full"
          style={{
            left: `${l.overlapStart * 100}%`,
            width: `${(l.overlapEnd - l.overlapStart) * 100}%`,
            backgroundColor: mixHex(style.period, style.trendFertile, 0.5),
          }}
          data-testid="cycle-bar-overlap"
        />
      )}
      {/* White drop with the user's period rim so it stays legible on pale period picks. */}
      <StageGlyph
        kind="drop"
        color="#ffffff"
        rimColor={style.period}
        className="absolute left-[7px] top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2"
        aria-label="Period start"
      />
      {l.showFertile && (
        <span
          className="absolute top-1/2 z-10 flex h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
          style={{ right: `${(1 - l.fertileEnd) * 100}%`, backgroundColor: style.trendOvulation }}
          data-testid="cycle-bar-ovulation-marker"
        >
          <StageGlyph
            kind="flower"
            color="#ffffff"
            markColor={style.trendOvulation}
            className="h-2.5 w-2.5"
            aria-label="Ovulation day"
          />
        </span>
      )}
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
  const [openStart, setOpenStart] = useState<string | null>(null)
  const maxLen = useMemo(
    () => rows.reduce((m, r) => Math.max(m, r.cycleLength ?? r.periodLength), 0),
    [rows],
  )
  // Newest cycle first, with a year header wherever the year changes.
  const listEntries = useMemo(() => trendListEntries([...rows].reverse()), [rows])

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
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: settings.style.period }}
            >
              <StageGlyph kind="drop" color="#ffffff" className="h-5 w-5" />
            </span>,
            stats.avgPeriodLength === null ? null : String(stats.avgPeriodLength),
            'Days',
            'Average Period Length',
          )}
          {statsTile(
            'stat-ovulation',
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: settings.style.trendOvulation }}
            >
              <StageGlyph
                kind="flower"
                color="#ffffff"
                markColor={settings.style.trendOvulation}
                className="h-5 w-5"
              />
            </span>,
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
                  onClick={() => setOpenStart(openStart === entry.row.start ? null : entry.row.start)}
                  className="w-full pb-3 pt-3 text-left"
                  data-testid={`cycle-row-${entry.row.start}`}
                  aria-expanded={openStart === entry.row.start}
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
                    <span
                      className={`shrink-0 text-lg leading-none text-[#878787] transition-transform duration-150 ${
                        openStart === entry.row.start ? 'rotate-90' : ''
                      }`}
                      aria-hidden
                    >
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
                {openStart === entry.row.start && entry.row.nextStart && (
                  <div
                    className="-mt-1 mb-3 flex flex-col gap-1 rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-xs font-medium text-[#6e747a]"
                    data-testid={`cycle-detail-${entry.row.start}`}
                  >
                    <span>
                      Fertile window:{' '}
                      {entry.row.fertileWindow
                        ? `${formatDayShort(entry.row.fertileWindow.start)} – ${formatDayShort(entry.row.fertileWindow.end)}`
                        : '—'}
                    </span>
                    <span>Next period: {formatDayShort(entry.row.nextStart)}</span>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  )
}
