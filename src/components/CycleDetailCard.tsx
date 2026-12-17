import type { Settings, Snapshot } from '../types'
import type { CycleTrendRow } from '../lib/cycle'
import { cycleBarLayout, cycleRowSpanDays } from '../lib/cycle'
import {
  cycleMetricRows,
  cycleOvulationDate,
  cyclePeriodEnd,
  cycleScaleLabels,
} from '../lib/cycleDetail'
import { formatDayShort, formatRange, formatRangeYear, ordinal } from '../lib/ui'
import { CalendarIcon, CycleBar, StageBadge } from './CycleBar'

const GRID_DOT = 'h-1 w-1 rounded-full bg-[#dcdfe3]'

/** One row of day cells, one cell per cycle day. The day scale and every metric
 *  row use this so their dots stay on the same columns. */
function DayDotRow({
  span,
  className,
  testId,
  renderDot,
}: {
  span: number
  className?: string
  testId?: string
  renderDot: (day: number) => React.ReactNode
}) {
  return (
    <div
      className={className ? `grid ${className}` : 'grid'}
      style={{ gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }}
      data-testid={testId}
    >
      {Array.from({ length: span }, (_, i) => i + 1).map((d) => (
        <span key={d} className="flex h-2 items-center justify-center">
          {renderDot(d)}
        </span>
      ))}
    </div>
  )
}

function StatRow({
  icon,
  label,
  value,
  date,
  testId,
}: {
  icon: React.ReactNode
  label: string
  value: string
  date: string
  testId: string
}) {
  return (
    <li className="relative flex min-h-6 items-center justify-between gap-3" data-testid={testId}>
      <span className="flex items-center gap-2">
        {icon}
        <span className="text-[13px] font-bold text-[#4b4e57]">{label}</span>
      </span>
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[13px] font-semibold text-[#4a4e58]"
        data-testid={`${testId}-value`}
      >
        {value}
      </span>
      <span className="text-right text-[13px] font-semibold text-[#6e747a]">{date}</span>
    </li>
  )
}

interface CycleDetailCardProps {
  snap: Snapshot
  settings: Settings
  row: CycleTrendRow
  /** Return to the MY CYCLES list. */
  onBack: () => void
}

/**
 * One cycle's detail page (Fitbit reference): date range header, period /
 * ovulation / cycle rows, day scale with the cycle bar, then MY METRICS with
 * one dotted day row per symptom logged inside the cycle.
 */
export default function CycleDetailCard({ snap, settings, row, onBack }: CycleDetailCardProps) {
  const span = Math.max(1, cycleRowSpanDays(row))
  const labels = new Set(cycleScaleLabels(span))
  const days = Array.from({ length: span }, (_, i) => i + 1)
  const metrics = cycleMetricRows(snap.entries, row)
  const layout = cycleBarLayout(row, span)
  // Period spans the whole display range (outlier rows): anchor its caption to
  // the right edge instead of centring it on left:100%.
  const periodAtEnd = layout.periodEnd >= 1
  const ovulationDate = cycleOvulationDate(row)
  const cycleLengthValue = row.isOutlier || row.cycleLength === null ? '—' : `${row.cycleLength} Days`
  const style = settings.style

  return (
    <div className="-mx-4 flex flex-col gap-4 px-4 pb-6 pt-2" data-testid="cycle-detail-page">
      <section className="rounded-3xl bg-white px-5 py-5 shadow-[0_6px_18px_rgba(0,0,0,0.08)]">
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to cycles"
            data-testid="cycle-detail-back"
            className="absolute left-0 flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[13px] font-bold text-rose-500 hover:bg-rose-50"
          >
            <svg
              aria-hidden
              viewBox="7 4 10 16"
              className="h-3 w-[7.5px] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span className="translate-y-[0.5px] leading-[normal]">Back</span>
          </button>
          <h2
            className="text-[15px] font-extrabold tracking-tight text-[#3d4147]"
            data-testid="cycle-detail-title"
          >
            {formatRangeYear(row.start, row.end)}
          </h2>
        </div>
        <hr className="my-4 border-0 border-t border-[#eceef0]" />
        <ul className="flex flex-col gap-3">
          <StatRow
            testId="detail-period"
            icon={<StageBadge kind="drop" color={style.period} size="row" />}
            label="Period"
            value={`${row.periodLength} ${row.periodLength === 1 ? 'Day' : 'Days'}`}
            date={formatRange(row.start, cyclePeriodEnd(row))}
          />
          <StatRow
            testId="detail-ovulation"
            icon={
              <StageBadge
                kind="flower"
                color={style.trendOvulation}
                markColor={style.trendOvulation}
                size="row"
              />
            }
            label="Ovulation"
            value={row.ovulationDay === null ? '—' : `${ordinal(row.ovulationDay)} Cycle Day`}
            date={ovulationDate ? formatDayShort(ovulationDate) : ''}
          />
          <StatRow
            testId="detail-cycle"
            icon={<CalendarIcon className="h-6 w-6 text-[#5a5a5f]" />}
            label="Cycle"
            value={cycleLengthValue}
            date={formatRange(row.start, row.end)}
          />
        </ul>
      </section>

      <section className="rounded-3xl bg-white px-5 py-4 shadow-[0_6px_18px_rgba(0,0,0,0.08)]">
        <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#8b9198]">
          {formatDayShort(row.start).split(' ')[1]}
        </p>
        <div
          className="grid text-[10px] font-semibold leading-4 text-[#8b9198]"
          style={{ gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }}
        >
          {days.map((d) => (
            <span key={d} className="text-center" data-testid={labels.has(d) ? `detail-scale-label-${d}` : undefined}>
              {labels.has(d) ? d : ''}
            </span>
          ))}
        </div>
        <DayDotRow
          span={span}
          className="mt-1"
          testId="detail-day-dots"
          renderDot={() => <span className={GRID_DOT} />}
        />
        <CycleBar row={row} style={style} maxLen={span} />
        <div className="relative mt-1.5 h-4 text-[10px] font-bold text-[#6e747a]">
          <span className="absolute left-0 text-[9px] font-semibold uppercase tracking-wider text-[#8b9198]">
            Cycle
          </span>
          {periodAtEnd ? (
            <span className="absolute right-0" data-testid="detail-caption-period">
              {row.periodLength}
            </span>
          ) : (
            <span
              className="absolute -translate-x-1/2"
              style={{ left: `${layout.periodEnd * 100}%` }}
              data-testid="detail-caption-period"
            >
              {row.periodLength}
            </span>
          )}
          {layout.showFertile && row.ovulationDay !== null && (
            <span className="absolute -translate-x-1/2" style={{ left: `${layout.fertileEnd * 100}%` }}>
              {row.ovulationDay}
            </span>
          )}
          {!periodAtEnd && (
            <span className="absolute right-0" data-testid="detail-caption-cycle">
              {row.isOutlier ? '—' : span}
            </span>
          )}
        </div>
      </section>

      <section
        className="overflow-hidden rounded-3xl bg-white shadow-[0_6px_18px_rgba(0,0,0,0.08)]"
        data-testid="cycle-metrics-card"
      >
        <h3 className="border-b border-[#e6e9ec] bg-[#f1f3f5] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#4f545c]">
          My metrics
        </h3>
        {metrics.length === 0 ? (
          <p className="px-5 py-4 text-xs font-medium text-[#6e747a]" data-testid="cycle-metrics-empty">
            No symptoms logged in this cycle.
          </p>
        ) : (
          <ul>
            {metrics.map((m) => (
              <li key={m.key} className="border-b border-[#eceef0] last:border-b-0" data-testid={`cycle-metric-${m.key}`}>
                <div className="px-5 py-3">
                <DayDotRow
                  span={span}
                  renderDot={(d) => (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${m.days.includes(d) ? '' : 'bg-[#dcdfe3]'}`}
                      style={m.days.includes(d) ? { backgroundColor: style.period } : undefined}
                      data-logged={m.days.includes(d) ? 'true' : undefined}
                    />
                  )}
                />
                <p className="mt-2 text-[13px] font-bold text-[#4b4e57]">{m.label}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
