import { useMemo } from 'react'
import type { CalendarStyle, Prediction, Settings, Snapshot } from '../types'
import { cycleDayInfo, type CycleDayInfo } from '../lib/cycle'
import { diffDays, todayISO } from '../lib/dates'
import { ringPhaseColor } from '../lib/ringColor'
import { getEntry } from '../lib/storage'
import { formatShort } from '../lib/ui'
import CycleRing, { DROP_PATH, RING_TRACK_COLOR, type CycleRingArc } from './CycleRing'

// Phase strokes are user-pickable (BLOOM-0023) — mapped from CalendarStyle.
// Track + position dot stay fixed chrome.
const STROKE = 10
const SEGMENT_GAP = 2.5

/** All four phases of the cycle as ring arcs, in the user's phase colors. */
function ringArcs(info: CycleDayInfo | null, style: CalendarStyle): CycleRingArc[] {
  return (info?.segments ?? []).map((s) => ({
    key: s.phase,
    start: s.start,
    end: s.end,
    color: ringPhaseColor(s.phase, style, 'phases'),
  }))
}

interface MenstrualHealthCardProps {
  prediction: Prediction
  entryCount: number
  snap: Snapshot
  /** User prediction defaults — seed the ring when data is thin (BLOOM-0002). */
  settings: Settings
  /** Open the day sheet for today so the user can log flow ("Log to confirm"). */
  onLogToConfirm: () => void
}

export default function MenstrualHealthCard({
  prediction,
  entryCount,
  snap,
  settings,
  onLogToConfirm,
}: MenstrualHealthCardProps) {
  const today = todayISO()
  const info = useMemo(() => cycleDayInfo(snap.entries, today, settings), [snap.entries, today, settings])
  const loggedToday = getEntry(snap, today)?.flow !== undefined
  const next = prediction.nextPeriodStart

  if (entryCount === 0) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-rose-200 bg-rose-50/50 p-6 text-center">
        <p className="text-3xl">🌸</p>
        <p className="mt-2 text-sm font-semibold text-ink">Welcome to Bloom</p>
        <p className="mt-1 text-sm text-ink-soft">
          Tap a day on the calendar to log your period flow and symptoms. Predictions start after your first
          logged period.
        </p>
      </div>
    )
  }

  const due = next !== null && next <= today
  const daysLate = next === null ? null : Math.max(0, diffDays(today, next))
  const fertile = prediction.fertileWindow

  let headline = 'Predicted period'
  let subtext: string
  let showConfirm = false
  if (next === null) {
    headline = 'Waiting for data'
    subtext = 'Log your period to start predictions'
  } else if (loggedToday && due) {
    subtext = 'Logged today — period confirmed'
  } else if (next === today) {
    subtext = 'Today · Log to confirm'
    showConfirm = true
  } else if (due) {
    subtext = `${daysLate} ${daysLate === 1 ? 'day' : 'days'} ago · Log to confirm`
    showConfirm = true
  } else {
    subtext = `In ${prediction.daysUntil} ${prediction.daysUntil === 1 ? 'day' : 'days'} · ${formatShort(next)}`
  }

  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_6px_24px_rgba(217,111,147,0.12)]">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-ink-soft">Menstrual health</h2>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">{headline}</p>
          <p className="mt-0.5 text-xs font-semibold text-ink-soft">{subtext}</p>
          {showConfirm && (
            <button
              type="button"
              onClick={onLogToConfirm}
              className="mt-3 rounded-full bg-rose-400 px-5 py-2 text-sm font-bold text-white shadow-[0_3px_10px_rgba(217,111,147,0.4)] transition-colors hover:bg-rose-500"
            >
              Log to confirm
            </button>
          )}
        </div>
        <CycleRing
          info={info}
          arcs={ringArcs(info, settings.style)}
          trackColor={RING_TRACK_COLOR}
          stroke={STROKE}
          gap={SEGMENT_GAP}
          label="Cycle progress ring"
        >
          <svg x={-14} y={-14} viewBox="0 0 24 24" className="h-3 w-3" fill="#d96f93" aria-hidden>
            <path d={DROP_PATH} />
          </svg>
        </CycleRing>
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-rose-50 pt-3">
        <div className="flex items-center gap-3 rounded-2xl bg-gray-100 px-4 py-2.5 text-gray-700">
          <span className="text-lg">🌸</span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">Fertile window</p>
            <p className="text-sm font-bold">
              {fertile ? `${formatShort(fertile.start)} – ${formatShort(fertile.end)}` : 'Log your period to predict'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-peach-50 px-4 py-2.5 text-peach-400">
          <span className="text-lg">📅</span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">Average cycle</p>
            <p className="text-sm font-bold">{prediction.avgCycleLength} days</p>
          </div>
        </div>
      </div>
    </div>
  )
}