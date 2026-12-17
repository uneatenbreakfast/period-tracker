import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CycleDetailCard from '../../components/CycleDetailCard'
import TrendsCard from '../../components/TrendsCard'
import type { DayEntry, Settings, Snapshot } from '../../types'
import { cycleBarLayout, cycleRowSpanDays, cycleTrends, type CycleTrendRow } from '../cycle'
import { cycleMetricRows, cycleOvulationDate, cycleScaleLabels } from '../cycleDetail'
import { DEFAULT_SETTINGS } from '../settings'
import { detailScrollY } from '../detailScroll'

const settings: Settings = DEFAULT_SETTINGS

function period(startISOs: string[], days: number): DayEntry[] {
  const out: DayEntry[] = []
  for (const start of startISOs) {
    for (let i = 0; i < days; i++) out.push({ date: addDaysISO(start, i), flow: 'medium', symptoms: [] })
  }
  return out
}

function addDaysISO(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

describe('cycleScaleLabels', () => {
  it('labels every day for short cycles', () => {
    expect(cycleScaleLabels(4)).toEqual([1, 2, 3, 4])
  })

  it('keeps day 1 and the last day and stays inside the span', () => {
    const labels = cycleScaleLabels(27)
    expect(labels[0]).toBe(1)
    expect(labels[labels.length - 1]).toBe(27)
    expect(labels).toEqual([...new Set(labels)].sort((a, b) => a - b))
    expect(labels.every((d) => d >= 1 && d <= 27)).toBe(true)
    expect(labels.length).toBeLessThanOrEqual(6)
  })
})

describe('cycle detail data', () => {
  // Three cycles: 28, 27 and 26 days. Symptoms logged inside the middle cycle.
  const entries: DayEntry[] = [
    ...period(['2026-03-01'], 6),
    ...period(['2026-03-29'], 5),
    ...period(['2026-04-25'], 5),
  ]
  entries.push(
    { date: '2026-03-30', symptoms: ['cramps'] },
    { date: '2026-03-31', symptoms: ['cramps', 'headache'] },
    { date: '2026-04-10', symptoms: ['acne'] },
    // Outside the middle cycle (in the next one) — must not show on it.
    { date: '2026-04-26', symptoms: ['acne'] },
  )
  const { rows } = cycleTrends(entries, settings)
  const middle: CycleTrendRow = rows[1]

  it('uses the cycle start-to-start length as the day span', () => {
    // Mar 1 -> Mar 29 = 28 days; Mar 29 -> Apr 25 = 27 days; last cycle uses the average.
    expect(cycleRowSpanDays(rows[0])).toBe(28)
    expect(cycleRowSpanDays(middle)).toBe(27)
    expect(cycleRowSpanDays(rows[2])).toBe(27)
  })

  it('lists only symptoms logged inside the cycle, with 1-based day numbers', () => {
    const metrics = cycleMetricRows(entries, middle)
    expect(metrics.map((m) => m.key)).toEqual(['cramps', 'headache', 'acne'])
    const cramps = metrics.find((m) => m.key === 'cramps')!
    // Middle cycle starts 2026-03-29: Mar 30 = day 2, Mar 31 = day 3.
    expect(cramps.days).toEqual([2, 3])
    expect(metrics.find((m) => m.key === 'headache')!.days).toEqual([3])
    // Apr 10 = day 13; the Apr 26 acne entry belongs to the next cycle.
    expect(metrics.find((m) => m.key === 'acne')!.days).toEqual([13])
  })

  it('computes the ovulation date from the cycle start and ovulation day', () => {
    expect(middle.ovulationDay).not.toBeNull()
    expect(cycleOvulationDate(middle)).toBe(addDaysISO(middle.start, middle.ovulationDay! - 1))
  })
})

describe('CycleDetailCard render', () => {
  const entries: DayEntry[] = [
    ...period(['2026-03-01'], 6),
    ...period(['2026-03-29'], 5),
    ...period(['2026-04-25'], 5),
  ]
  entries.push({ date: '2026-03-30', symptoms: ['cramps'] }, { date: '2026-04-05', symptoms: ['headache'] })
  const snap: Snapshot = { version: 1, entries, settings, updatedAt: '2026-04-30T00:00:00.000Z' }
  const { rows } = cycleTrends(entries, settings)
  const row = rows[1]
  const html = renderToStaticMarkup(
    createElement(CycleDetailCard, { snap, settings, row, onBack: () => {} }),
  )

  it('shows the cycle title, back control and three stat rows', () => {
    expect(html).toContain('data-testid="cycle-detail-page"')
    expect(html).toContain('data-testid="cycle-detail-back"')
    expect(html).toContain('data-testid="cycle-detail-title"')
    expect(html).toMatch(/cycle-detail-title[^>]*>29 Mar - 24 Apr 2026</)
    expect(html).toContain('data-testid="detail-period"')
    expect(html).toContain('5 Days')
    expect(html).toMatch(/detail-ovulation[\s\S]*?Cycle Day/)
    expect(html).toContain('data-testid="detail-cycle"')
  })

  it('puts the year after the date range in the heading', () => {
    const title = html.split('data-testid="cycle-detail-title"')[1].split('</h2>')[0]
    expect(title).toContain('29 Mar - 24 Apr 2026')
  })

  it('drops the fertile window and next period meta line', () => {
    expect(html).not.toContain('Fertile window')
    expect(html).not.toContain('Next period')
  })

  it('draws the period and ovulation row badges in the small filled circle with white glyphs', () => {
    const custom: Settings = {
      ...settings,
      style: { ...settings.style, period: '#ffeeee', trendOvulation: '#99d6f2' },
    }
    const out = renderToStaticMarkup(createElement(CycleDetailCard, { snap, settings: custom, row, onBack: () => {} }))
    const period = out.split('data-testid="detail-period"')[1].split('</li>')[0]
    expect(period).toContain('rounded-full')
    expect(period).toContain('h-6 w-6')
    expect(period).toContain('background-color:#ffeeee')
    expect(period).toContain('h-3.5 w-3.5')
    expect(period).toContain('fill="#ffffff"')
    expect(period).not.toContain('fill="none"')
    const ovulation = out.split('data-testid="detail-ovulation"')[1].split('</li>')[0]
    expect(ovulation).toContain('background-color:#99d6f2')
    expect(ovulation).toContain('h-6 w-6')
    expect(ovulation).toContain('h-3.5 w-3.5')
    const petals = ovulation.match(/<circle[^>]*transform="rotate\([^)]*\)"[^>]*>/g) ?? []
    expect(petals).toHaveLength(5)
    for (const petal of petals) expect(petal).toContain('fill="#ffffff"')
  })

  it('centres the day value in each stat row', () => {
    const values: [string, string][] = [
      ['detail-period-value', '5 Days'],
      ['detail-ovulation-value', '14th Cycle Day'],
      ['detail-cycle-value', '27 Days'],
    ]
    for (const [id, text] of values) {
      const cell = html.split(`data-testid="${id}">`)[1]?.split('</span>')[0]
      expect(cell).toBe(text)
    }
    const row = html.split('data-testid="detail-period"')[1].split('</li>')[0]
    expect(row).toContain('left-1/2')
    expect(row).toContain('-translate-x-1/2')
    expect(row).toContain('-translate-y-1/2')
  })

  it('draws one day dot per cycle day and the cycle bar', () => {
    const dots = html.split('data-testid="detail-day-dots"')[1] ?? ''
    expect(html).toContain('data-testid="detail-day-dots"')
    expect(html).toContain('data-testid="cycle-bar-2026-03-29"')
    expect(html).toContain('data-testid="detail-scale-label-1"')
    expect(html).toContain(`data-testid="detail-scale-label-${cycleRowSpanDays(row)}"`)
    expect(dots.length).toBeGreaterThan(0)
  })

  it('shows one metric row per logged symptom with logged-day dots', () => {
    expect(html).toContain('data-testid="cycle-metric-cramps"')
    expect(html).toContain('data-testid="cycle-metric-headache"')
    const cramps = html.split('data-testid="cycle-metric-cramps"')[1].split('</li>')[0]
    expect((cramps.match(/data-logged="true"/g) ?? []).length).toBe(1)
  })

  it('shows an empty message when no symptom is logged in the cycle', () => {
    const bare: Snapshot = { ...snap, entries: period(['2026-03-01'], 6).concat(period(['2026-03-29'], 5)) }
    const bareRow = cycleTrends(bare.entries, settings).rows[0]
    const out = renderToStaticMarkup(
      createElement(CycleDetailCard, { snap: bare, settings, row: bareRow, onBack: () => {} }),
    )
    expect(out).toContain('data-testid="cycle-metrics-empty"')
  })

  it('keeps the metric dot grid on the same horizontal inset as the day-scale dots', () => {
    const sections = html.split('<section')
    const scale = sections.find((s) => s.includes('data-testid="detail-day-dots"')) ?? ''
    expect(scale).toContain('px-5')
    for (const key of ['cramps', 'headache']) {
      const li = html.split(`data-testid="cycle-metric-${key}"`)[1].split('</li>')[0]
      expect(li).toContain('<div class="px-5 py-3"><div class="grid"')
    }
  })

  it('renders a tightly padded Back pill with the label on the chevron centre line', () => {
    const back = html.split('data-testid="cycle-detail-back"')[1].split('</button>')[0]
    // Chevron cropped to its ink so the pill padding is the real visual inset.
    // Sized to 12px tall (was 16px) so it matches the 13px Back label.
    expect(back).toMatch(/viewBox="7 4 10 16"[^>]*class="h-3 w-\[7\.5px\] shrink-0"/)
    // Equal left and right padding, 2px icon/text gap, no extra left margin.
    expect(back).toContain('absolute left-0 flex items-center gap-0.5 rounded-full px-2.5 py-1')
    // Half-pixel label nudge puts the glyph ink centre on the chevron centre.
    expect(back).toContain('<span class="translate-y-[0.5px] leading-[normal]">Back</span>')
  })
})

describe('outlier cycle detail', () => {
  // 2012 period (5 days) then a 2026 period: the 5237-day gap makes the 2012 row
  // an outlier. Its displayed range ends on its last period day (2012-02-18),
  // while cycleLength still holds the 28-day average for geometry.
  const entries: DayEntry[] = [
    ...period(['2012-02-14'], 5),
    ...period(['2026-06-17'], 2),
    { date: '2012-02-16', symptoms: ['headache'] }, // inside the period span
    { date: '2012-02-20', symptoms: ['cramps'] }, // past the row's end — outside it
  ]
  const snap: Snapshot = { version: 1, entries, settings, updatedAt: '2026-06-20T00:00:00.000Z' }
  const { rows } = cycleTrends(entries, settings)
  const outlier: CycleTrendRow = rows[0]

  it('spans the row end, not the averaged fallback length', () => {
    expect(outlier.isOutlier).toBe(true)
    expect(outlier.cycleLength).toBe(28)
    expect(outlier.end).toBe('2012-02-18')
    expect(cycleRowSpanDays(outlier)).toBe(5)
  })

  it('reads symptoms only inside the displayed range', () => {
    const metrics = cycleMetricRows(entries, outlier)
    expect(metrics.map((m) => m.key)).toEqual(['headache'])
    expect(metrics[0].days).toEqual([3])
  })

  it('renders title, day scale and bar on the same 5-day span', () => {
    const html = renderToStaticMarkup(
      createElement(CycleDetailCard, { snap, settings, row: outlier, onBack: () => {} }),
    )
    expect(html).toMatch(/cycle-detail-title[^>]*>14 Feb - 18 Feb 2012</)
    expect(html).toContain('data-testid="detail-scale-label-5"')
    expect(html).not.toContain('data-testid="detail-scale-label-6"')
    expect(html).not.toContain('data-testid="cycle-metric-cramps"')
    expect(html).toContain('data-testid="cycle-metric-headache"')
    const dots = (html.split('data-testid="detail-day-dots"')[1] ?? '').split('cycle-bar')[0]
    expect((dots.match(/h-1 w-1 rounded-full/g) ?? []).length).toBe(5)
    // Period segment covers the full track (5 of 5 days, not 5 of the 28-day average).
    expect(cycleBarLayout(outlier, cycleRowSpanDays(outlier)).periodEnd).toBe(1)
  })

  it('anchors the full-track period caption right without overlapping the cycle caption', () => {
    const html = renderToStaticMarkup(
      createElement(CycleDetailCard, { snap, settings, row: outlier, onBack: () => {} }),
    )
    const period = html.split('data-testid="detail-caption-period"')[1]?.split('</span>')[0] ?? ''
    expect(period).not.toContain('left:100%')
    expect(period).not.toContain('-translate-x-1/2')
    const row = html.split('data-testid="detail-caption-period"')[0].split('<div class="relative mt-1.5 h-4')[1] ?? ''
    expect(row).toContain('right-0')
    // Only one right-edge caption: the cycle-length dash is suppressed.
    expect(html).not.toContain('data-testid="detail-caption-cycle"')
    expect(row.split('right-0').length - 1).toBe(1)
  })
})

describe('shared day dot grid', () => {
  const entries: DayEntry[] = [
    ...period(['2026-03-01'], 6),
    ...period(['2026-03-29'], 5),
    ...period(['2026-04-25'], 5),
  ]
  entries.push({ date: '2026-03-30', symptoms: ['cramps'] })
  const snap: Snapshot = { version: 1, entries, settings, updatedAt: '2026-04-30T00:00:00.000Z' }
  const row = cycleTrends(entries, settings).rows[1]
  const html = renderToStaticMarkup(
    createElement(CycleDetailCard, { snap, settings, row, onBack: () => {} }),
  )
  const span = cycleRowSpanDays(row)

  it('gives the day scale and every metric row the same grid and cell wrappers', () => {
    const scale = html.split('data-testid="detail-day-dots"')[0].split('<div').pop() ?? ''
    const grid = `style="grid-template-columns:repeat(${span}, minmax(0, 1fr))"`
    expect(scale).toContain(grid)
    const metric = html.split('data-testid="cycle-metric-cramps"')[1] ?? ''
    expect(metric).toContain(grid)
    const cellClass = '<span class="flex h-2 items-center justify-center">'
    expect((html.split('data-testid="detail-day-dots"')[1].split('</div>')[0].match(new RegExp(cellClass, 'g')) ?? []).length).toBe(span)
    expect((metric.match(new RegExp(cellClass, 'g')) ?? []).length).toBe(span)
  })
})

describe('detailScrollY', () => {
  it('jumps to the top when the detail page opens', () => {
    expect(detailScrollY(false, true, 480)).toBe(0)
  })
  it('restores the saved offset when the detail page closes', () => {
    expect(detailScrollY(true, false, 480)).toBe(480)
  })
  it('leaves the scroll alone when the state does not change', () => {
    expect(detailScrollY(false, false, 480)).toBeNull()
    expect(detailScrollY(true, true, 480)).toBeNull()
  })
})

describe('TrendsCard navigation entry', () => {
  const entries = period(['2026-03-01', '2026-03-29', '2026-04-25'], 5)
  const snap: Snapshot = { version: 1, entries, settings, updatedAt: '2026-04-30T00:00:00.000Z' }

  it('renders the cycle list by default and no detail page', () => {
    const html = renderToStaticMarkup(createElement(TrendsCard, { snap, settings }))
    expect(html).toContain('data-testid="cycle-row-2026-03-29"')
    expect(html).not.toContain('data-testid="cycle-detail-page"')
  })
})
