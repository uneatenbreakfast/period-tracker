// Summary tab cycle-stage card model (BLOOM: Summary tab widget, reference
// image 2x2 grid of stage cards). Pure logic, no DOM — the card shows the
// current stage of the cycle depending on today's day.

import type { DayEntry, Settings } from '../types'
import {
  cycleDayInfo,
  cycleDayLabelOn,
  detectCycles,
  expectedPeriodLength,
  isPeriodDay,
  predictNext,
  type CycleDayInfo,
  type CyclePhase,
} from './cycle'
import { diffDays } from './dates'

export type SummaryStageState = 'none' | 'period' | 'before-fertile' | 'fertile' | 'luteal'

export interface SummaryStage {
  state: SummaryStageState
  /** Whole days until the next boundary; when the period is overdue, days past the expected start; null when no cycle data. */
  days: number | null
  /** Small caption under the big day count, e.g. "until next period". */
  caption: string
  /** Center icon: pink drop for period messages, blue flower for fertile messages. */
  icon: 'none' | 'drop' | 'flower'
  /** Ring geometry (segments + today dot); null when no cycle data. */
  info: CycleDayInfo | null
  /**
   * 1-based cycle day for the ring label. Matches the dot's day on a running
   * cycle; when the period is late the dot stays pinned but the label keeps the
   * real elapsed day. Null when no cycle data.
   */
  cycleDay: number | null
}

/**
 * Ring geometry for a running period: the logged period segment ends at the
 * days logged so far, but the card counts to the expected end. Copy the info
 * with the period arc drawn to `end` (never mutates `info`) so the today dot
 * sits inside the pink arc while the period is running.
 */
function withPeriodArcEnd(info: CycleDayInfo, end: number): CycleDayInfo {
  const target = Math.min(end, info.cycleLength)
  return {
    ...info,
    segments: info.segments.map((s) => {
      if (s.phase === 'period') return { ...s, end: Math.max(s.end, target) }
      // Later phases start where the wider period arc stops, so arcs never overlap.
      if (s.start < target) return { ...s, start: Math.min(target, s.end) }
      return s
    }),
  }
}

/** Current cycle stage for today, worded like the reference card examples. */
export function summaryStage(entries: DayEntry[], today: string, settings?: Settings): SummaryStage {
  const info = cycleDayInfo(entries, today, settings)
  if (!info) {
    return {
      state: 'none',
      days: null,
      caption: 'Log your period to see your stage',
      icon: 'none',
      info: null,
      cycleDay: null,
    }
  }

  const day = info.dayInCycle

  // A late period: the predicted next start has come and gone with no period
  // logged on or after it. `cycleDayInfo` folds today into the next predicted
  // cycle, so reading `info.phase` here would report the unstarted cycle's
  // phases as if they were now. Report the overdue days instead.
  const nextStart = predictNext(entries, settings).nextPeriodStart
  if (nextStart !== null && nextStart <= today) {
    const loggedSince = entries.some((e) => isPeriodDay(e) && e.date >= nextStart && e.date <= today)
    if (!loggedSince) {
      const late = diffDays(today, nextStart)
      // Due today or overdue: pin the dot to the last luteal day of the last
      // logged cycle and drop the fertile arc. Nothing of the predicted cycle
      // has begun, so the ring shows only the logged period, not the forecast
      // phases — and it agrees with the countdown instead of drawing day 1.
      const overdueInfo: CycleDayInfo = {
        ...info,
        dayInCycle: info.cycleLength - 1,
        phase: 'luteal',
        segments: info.segments.filter((s) => s.phase !== 'ovulation'),
      }
      // The dot is pinned for geometry, but the label keeps counting real
      // elapsed days (the same count the day picker uses), never cycling back
      // to day 1 while the next period has not started.
      const elapsedDay = cycleDayLabelOn(entries, today, settings, today)?.day ?? info.cycleLength
      return {
        state: 'luteal',
        days: late,
        caption: late === 0 ? 'until next period' : 'past due',
        icon: 'drop',
        info: overdueInfo,
        cycleDay: elapsedDay,
      }
    }
  }

  const periodEnd = info.segments.find((s) => s.phase === 'period')?.end ?? 0
  const fertile = info.segments.find((s) => s.phase === 'ovulation')
  const fertileStart = fertile?.start ?? 0
  const fertileEnd = fertile?.end ?? 0
  // The period segment ends at the LOGGED period length, which while a period
  // is running equals the days logged so far. Predicting the end from that
  // length made the countdown 0 on every logged day, so extend it to the
  // expected period length (completed periods) while the period may still be
  // open — today inside the logged span or at most 1 day past its last logged
  // day. A quiet log (2+ days) means the period has ended: a short or
  // under-logged period must not keep the period state and its pink arc.
  const cycles = detectCycles(entries)
  const lastPeriodDay = cycles[cycles.length - 1]?.end
  const periodMayBeOpen = lastPeriodDay !== undefined && diffDays(today, lastPeriodDay) <= 1
  const expectedPeriodEnd = Math.min(
    periodMayBeOpen
      ? Math.max(periodEnd, expectedPeriodLength(cycles.slice(0, -1), settings?.periodLength))
      : periodEnd,
    info.cycleLength,
  )
  // The period/follicular boundary also uses the expected length: a partly
  // logged period (days 1-2 of an expected 5) must stay in the period state on
  // day 3, not fall through to the follicular one. When the period is closed
  // the expected end is the logged end, so `info.phase` decides the state.
  const phase: CyclePhase = day < expectedPeriodEnd ? 'period' : info.phase

  switch (phase) {
    case 'period': {
      // Segment ends are exclusive, so the last inclusive period day is
      // expectedPeriodEnd - 1. Counting to that day keeps one convention
      // across all four states: days until the named boundary day.
      const left = expectedPeriodEnd - 1 - day
      return {
        state: 'period',
        days: Math.max(0, left),
        caption: 'until period ends',
        icon: 'drop',
        info: withPeriodArcEnd(info, expectedPeriodEnd),
        cycleDay: day + 1,
      }
    }
    case 'follicular':
      return {
        state: 'before-fertile',
        days: Math.max(1, fertileStart - day),
        caption: 'until fertile window',
        icon: 'flower',
        info,
        cycleDay: day + 1,
      }
    case 'ovulation': {
      const left = fertileEnd - 1 - day
      return {
        state: 'fertile',
        days: Math.max(0, left),
        caption: 'left in fertile window',
        icon: 'flower',
        info,
        cycleDay: day + 1,
      }
    }
    default:
      return {
        state: 'luteal',
        days: Math.max(1, info.cycleLength - day),
        caption: 'until next period',
        icon: 'drop',
        info,
        cycleDay: day + 1,
      }
  }
}

/** Big text: "3 days" (singular "1 day"). */
export function stageDaysLabel(days: number | null): string {
  if (days === null) return '—'
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

/**
 * Small label inside the ring, under the icon: "Day 11". Takes the 1-based
 * cycle day (same numbering as the day picker). Null when no cycle data.
 */
export function stageDayLabel(cycleDay: number | null | undefined): string | null {
  if (cycleDay === null || cycleDay === undefined || !Number.isFinite(cycleDay)) return null
  return `Day ${cycleDay}`
}
