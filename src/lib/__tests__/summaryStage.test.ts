import { describe, expect, it } from 'vitest'
import type { DayEntry } from '../../types'
import { DEFAULT_SETTINGS } from '../settings'
import { stageDayLabel, stageDaysLabel, summaryStage } from '../summaryStage'

const day = (date: string): DayEntry => ({ date, flow: 'medium', symptoms: [] })

// One logged period: Mar 1-5, 2026. Default 28-day cycle → next start Mar 29,
// ovulation Mar 15, fertile window Mar 10-16 (day offsets 9..16).
const entries: DayEntry[] = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'].map(day)

describe('summaryStage', () => {
  it('returns the empty state when no period is logged', () => {
    const s = summaryStage([], '2026-03-03', DEFAULT_SETTINGS)
    expect(s.state).toBe('none')
    expect(s.days).toBeNull()
    expect(s.icon).toBe('none')
    expect(s.info).toBeNull()
    expect(s.cycleDay).toBeNull()
  })

  it('during a period: counts days until the period ends', () => {
    // Mar 3 → period ends Mar 5: 2 days away.
    const s = summaryStage(entries, '2026-03-03', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(2)
    expect(s.caption).toBe('until period ends')
    expect(s.icon).toBe('drop')
  })

  it('on the last period day: zero days, same caption wording', () => {
    const s = summaryStage(entries, '2026-03-05', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(0)
    expect(s.caption).toBe('until period ends')
  })

  it('REGRESSION ongoing period: counts down to the expected end, not the logged length', () => {
    // Only Mar 1-2 logged, today Mar 2. The period segment ends at the 2
    // logged days, so the old countdown read 0. Default period length is 5
    // days: last period day is day index 4, today is day index 1 → 3 days.
    const ongoing: DayEntry[] = ['2026-03-01', '2026-03-02'].map(day)
    const s = summaryStage(ongoing, '2026-03-02', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(3)
    expect(s.caption).toBe('until period ends')
  })

  it('REGRESSION ongoing period: expected length comes from completed periods only', () => {
    // Completed period Feb 1-5 (5 days). Running period logged only Mar 1
    // (today). Averaging in the 1 logged day would give 3 days expected; the
    // countdown must use the completed 5 → 4 days until the period ends.
    const partial: DayEntry[] = [
      ...['2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05'].map(day),
      day('2026-03-01'),
    ]
    const s = summaryStage(partial, '2026-03-01', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(4)
    expect(s.caption).toBe('until period ends')
  })

  it('REGRESSION ongoing period: a logged run longer than expected still ends at 0', () => {
    // 7 logged period days (Mar 1-7), yesterday's periods were 5 days. On the
    // last logged day the countdown is 0 and never negative.
    const long: DayEntry[] = Array.from({ length: 7 }, (_, i) => day(`2026-03-0${i + 1}`))
    const s = summaryStage(long, '2026-03-07', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(0)
  })

  it('after the period, before fertility: counts days until the fertile window', () => {
    const s = summaryStage(entries, '2026-03-07', DEFAULT_SETTINGS)
    expect(s.state).toBe('before-fertile')
    expect(s.days).toBe(3)
    expect(s.caption).toBe('until fertile window')
    expect(s.icon).toBe('flower')
  })

  it('inside the fertile window: counts days left in the window', () => {
    // Mar 13 → window Mar 10-16 ends Mar 16: 3 days left.
    const s = summaryStage(entries, '2026-03-13', DEFAULT_SETTINGS)
    expect(s.state).toBe('fertile')
    expect(s.days).toBe(3)
    expect(s.caption).toBe('left in fertile window')
    expect(s.icon).toBe('flower')
  })

  it('on the last fertile day: zero days, same caption wording', () => {
    const s = summaryStage(entries, '2026-03-16', DEFAULT_SETTINGS)
    expect(s.state).toBe('fertile')
    expect(s.days).toBe(0)
    expect(s.caption).toBe('left in fertile window')
  })

  it('after the fertile window: counts days until the next period', () => {
    const s = summaryStage(entries, '2026-03-20', DEFAULT_SETTINGS)
    expect(s.state).toBe('luteal')
    expect(s.days).toBe(9)
    expect(s.caption).toBe('until next period')
    expect(s.icon).toBe('drop')
  })

  it('carries the ring geometry for the current cycle', () => {
    const s = summaryStage(entries, '2026-03-20', DEFAULT_SETTINGS)
    expect(s.info?.cycleLength).toBe(28)
    expect(s.info?.dayInCycle).toBe(19)
  })

  it('reports a late period instead of the next predicted cycle', () => {
    // Predicted next start is Mar 29; nothing is logged after Mar 5.
    const s = summaryStage(entries, '2026-04-05', DEFAULT_SETTINGS)
    expect(s.state).not.toBe('period')
    expect(s.state).toBe('luteal')
    expect(s.days).toBe(7)
    expect(s.caption).toBe('past due')
    expect(s.icon).toBe('drop')
  })

  it('pins the late ring to the last logged cycle and drops the fertile arc', () => {
    const s = summaryStage(entries, '2026-04-05', DEFAULT_SETTINGS)
    // No wrapped next-cycle day: the dot sits on the last luteal day (27 of 28).
    expect(s.info?.dayInCycle).toBe(27)
    expect(s.info?.phase).toBe('luteal')
    // The forecast fertile window is not drawn for a cycle that has not started.
    expect(s.info?.segments.some((seg) => seg.phase === 'ovulation')).toBe(false)
    // The logged period arc stays.
    expect(s.info?.segments.some((seg) => seg.phase === 'period')).toBe(true)
  })

  it('REGRESSION overdue: ring label keeps the real elapsed day while the dot stays pinned', () => {
    // Mar 1 → Apr 5 is 35 elapsed days → cycle day 36, not the pinned day 28.
    const s = summaryStage(entries, '2026-04-05', DEFAULT_SETTINGS)
    expect(s.caption).toBe('past due')
    expect(s.days).toBe(7)
    expect(s.cycleDay).toBe(36)
    expect(s.info?.dayInCycle).toBe(27)
  })

  it('REGRESSION overdue: label keeps counting even 42 days past due', () => {
    // Probe case from review: 2026-05-10 → 42 days past due, label day 71.
    const s = summaryStage(entries, '2026-05-10', DEFAULT_SETTINGS)
    expect(s.state).toBe('luteal')
    expect(s.days).toBe(42)
    expect(s.caption).toBe('past due')
    expect(s.cycleDay).toBe(71)
    expect(s.info?.dayInCycle).toBe(27)
  })

  it('does not report the unstarted cycle on the predicted start day', () => {
    const s = summaryStage(entries, '2026-03-29', DEFAULT_SETTINGS)
    expect(s.caption).toBe('until next period')
    expect(s.days).toBe(0)
    // REGRESSION: the due day used to draw the unstarted cycle (day 1, period
    // dot at the start of the period arc). It now pins like an overdue day.
    expect(s.state).toBe('luteal')
    expect(s.icon).toBe('drop')
    expect(s.info?.dayInCycle).toBe(27)
    expect(s.info?.phase).toBe('luteal')
    expect(s.info?.segments.some((seg) => seg.phase === 'ovulation')).toBe(false)
    // Real elapsed day on the due day: Mar 1 → Mar 29 is cycle day 29.
    expect(s.cycleDay).toBe(29)
    expect(s.cycleDay! > s.info!.cycleLength).toBe(true)
  })

  it('REGRESSION partial period: day 3 of an expected 5-day period stays in the period state', () => {
    // Days 1-2 logged (Apr 1-2), today Apr 3. The logged segment ends at 2,
    // but the expected period is 5 days → 2 days until the period ends.
    const partial: DayEntry[] = [day('2026-04-01'), day('2026-04-02')]
    const s = summaryStage(partial, '2026-04-03', DEFAULT_SETTINGS)
    expect(s.state).toBe('period')
    expect(s.days).toBe(2)
    expect(s.caption).toBe('until period ends')
    expect(s.icon).toBe('drop')
    expect(s.cycleDay).toBe(3)
  })

  it('REGRESSION partial period: the ring period arc reaches the expected end', () => {
    // Days 1-2 logged (Apr 1-2), today Apr 3. The logged segment ends at 2;
    // the ring must draw the period arc to the expected 5 days so the today
    // dot (day 3) sits inside the pink arc.
    const partial: DayEntry[] = [day('2026-04-01'), day('2026-04-02')]
    const s = summaryStage(partial, '2026-04-03', DEFAULT_SETTINGS)
    const segments = s.info!.segments
    expect(segments.find((seg) => seg.phase === 'period')?.end).toBe(5)
    expect(s.info!.dayInCycle).toBe(2)
    // Later phases start where the wider period arc stops: no overlap.
    expect(segments.find((seg) => seg.phase === 'follicular')?.start).toBe(5)
  })

  it('resumes normal stages once a new period is logged after the prediction', () => {
    const withNew: DayEntry[] = [...entries, day('2026-03-29'), day('2026-03-30')]
    const s = summaryStage(withNew, '2026-04-03', DEFAULT_SETTINGS)
    expect(s.state).toBe('before-fertile')
    expect(s.caption).toBe('until fertile window')
    expect(s.info?.dayInCycle).toBe(5)
  })

  it('REGRESSION short period: a quiet log drops the period state after 2 days', () => {
    // History Feb 1-5 (5 days = expected length), then only Mar 1-2 logged.
    // The period ended Mar 2. On Mar 4 (2 days after) and Mar 5 (3 days
    // after) the card must not still report "period / until period ends".
    const short: DayEntry[] = [
      ...['2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05'].map(day),
      day('2026-03-01'),
      day('2026-03-02'),
    ]
    expect(summaryStage(short, '2026-03-03', DEFAULT_SETTINGS).state).toBe('period')
    for (const date of ['2026-03-04', '2026-03-05']) {
      const s = summaryStage(short, date, DEFAULT_SETTINGS)
      expect(s.state).not.toBe('period')
      expect(s.caption).not.toBe('until period ends')
      expect(s.state).toBe('before-fertile')
      // The ring uses the logged period arc, not the extended one.
      expect(s.info?.segments.find((seg) => seg.phase === 'period')?.end).toBe(2)
    }
  })
})

describe('stageDaysLabel', () => {
  it('pluralizes days and handles a single day', () => {
    expect(stageDaysLabel(3)).toBe('3 days')
    expect(stageDaysLabel(1)).toBe('1 day')
    expect(stageDaysLabel(null)).toBe('—')
  })
})

describe('stageDayLabel', () => {
  it('labels the 1-based cycle day for the ring center', () => {
    expect(stageDayLabel(11)).toBe('Day 11')
    expect(stageDayLabel(1)).toBe('Day 1')
  })

  it('returns null when there is no cycle day', () => {
    expect(stageDayLabel(null)).toBeNull()
    expect(stageDayLabel(undefined)).toBeNull()
  })
})
