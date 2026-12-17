import type { DayEntry } from '../types'
import { addDays } from './dates'
import { cycleRowSpanDays, type CycleTrendRow } from './cycle'
import { SYMPTOMS } from './symptoms'

/** Day numbers printed over the day-scale dot row. 1 and the last day are always shown. */
export function cycleScaleLabels(dayCount: number): number[] {
  if (dayCount <= 1) return [1]
  if (dayCount <= 6) return Array.from({ length: dayCount }, (_, i) => i + 1)
  const labels = new Set<number>([1, dayCount])
  // Four inner labels spread evenly across the span (5 marks total, like the reference).
  for (let i = 1; i <= 4; i++) {
    labels.add(Math.round(1 + (i * (dayCount - 1)) / 5))
  }
  return [...labels].sort((a, b) => a - b)
}

export interface CycleMetricRow {
  key: string
  label: string
  /** 1-based day numbers inside the cycle where this symptom is logged. */
  days: number[]
}

/** Last period day (inclusive) — start + period length − 1. */
export function cyclePeriodEnd(row: CycleTrendRow): string {
  return addDays(row.start, Math.max(0, row.periodLength - 1))
}

/** Ovulation date for the row (null when the cycle has no ovulation estimate). */
export function cycleOvulationDate(row: CycleTrendRow): string | null {
  return row.ovulationDay === null ? null : addDays(row.start, row.ovulationDay - 1)
}

/**
 * One row per symptom logged inside the selected cycle, in catalog order.
 * Days are 1-based positions in the cycle, so the metric dots line up with the
 * day scale above them.
 */
export function cycleMetricRows(entries: DayEntry[], row: CycleTrendRow): CycleMetricRow[] {
  const span = cycleRowSpanDays(row)
  const byDate = new Map<string, DayEntry>()
  for (const e of entries) byDate.set(e.date, e)
  const daySets = new Map<string, number[]>()
  for (let d = 1; d <= span; d++) {
    const entry = byDate.get(addDays(row.start, d - 1))
    if (!entry) continue
    for (const key of entry.symptoms) {
      const list = daySets.get(key) ?? []
      list.push(d)
      daySets.set(key, list)
    }
  }
  const rows: CycleMetricRow[] = []
  for (const s of SYMPTOMS) {
    const days = daySets.get(s.key)
    if (days && days.length > 0) rows.push({ key: s.key, label: s.label, days })
  }
  // Unknown keys (older or imported data) still show, after the catalog order.
  for (const [key, days] of daySets) {
    if (!SYMPTOMS.some((s) => s.key === key)) rows.push({ key, label: key, days })
  }
  return rows
}
