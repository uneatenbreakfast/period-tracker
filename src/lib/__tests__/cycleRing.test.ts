import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import MenstrualHealthCard from '../../components/MenstrualHealthCard'
import SummaryStageCard from '../../components/SummaryStageCard'
import TrendsCard from '../../components/TrendsCard'
import CycleDetailCard from '../../components/CycleDetailCard'
import {
  DROP_BBOX,
  DROP_PATH,
  RING_CENTER,
  RING_RADIUS,
  RING_TRACK_COLOR,
} from '../../components/CycleRing'
import type { DayEntry, Prediction, Settings, Snapshot } from '../../types'
import { mixHex } from '../color'
import { cycleTrends } from '../cycle'
import { DEFAULT_SETTINGS } from '../settings'

// Render assertions, not source tokens: these tests fail if the card's real
// markup changes (ring size, label position, glyphs, arc colours).

const day = (date: string): DayEntry => ({ date, flow: 'medium', symptoms: [] })

// One logged period: Mar 1-5, 2026. Default 28-day cycle → next start Mar 29,
// fertile window Mar 10-16.
const entries: DayEntry[] = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'].map(day)

const settings: Settings = DEFAULT_SETTINGS

function renderSummary(today: string, s: Settings = settings): string {
  return renderToStaticMarkup(createElement(SummaryStageCard, { entries, settings: s, today }))
}

function renderHealth(s: Settings = settings): string {
  const prediction: Prediction = {
    nextPeriodStart: '2026-03-29',
    daysUntil: 18,
    ovulationDay: '2026-03-15',
    fertileWindow: { start: '2026-03-10', end: '2026-03-16' },
    avgCycleLength: 28,
  }
  const snap: Snapshot = { version: 1, entries, settings: s, updatedAt: '2026-03-11T00:00:00.000Z' }
  return renderToStaticMarkup(
    createElement(MenstrualHealthCard, {
      prediction,
      entryCount: entries.length,
      snap,
      settings: s,
      onLogToConfirm: () => {},
    }),
  )
}

describe('cycle ring track color', () => {
  it('draws one fixed gray track on both cards, not a user-pickable phase colour', () => {
    const custom: Settings = { ...settings, style: { ...settings.style, ringFollicular: '#123456' } }
    const summary = renderSummary('2026-03-11', custom)
    const health = renderHealth()
    expect(summary).toContain(`stroke="${RING_TRACK_COLOR}"`)
    expect(health).toContain(`stroke="${RING_TRACK_COLOR}"`)
    // The summary ring never uses the follicular track colour.
    expect(summary).not.toContain('#123456')
  })
})

describe('summary stage card size', () => {
  it('draws the 208px stage ring (h-52), bigger than the default health ring', () => {
    const summary = renderSummary('2026-03-11')
    expect(summary).toContain('class="h-52 w-52 shrink-0"')
    // 176px (h-44) is the reverted size: reject it.
    expect(summary).not.toContain('h-44')
    expect(renderHealth()).toContain('class="h-28 w-28 shrink-0"')
  })

  it('uses the day count and caption sizes', () => {
    const html = renderSummary('2026-03-11')
    expect(html).toContain('text-2xl')
    expect(html).toContain('text-sm')
    // The day count is 24px (text-2xl) per spec; reject the other sizes.
    expect(html).not.toContain('text-4xl')
    expect(html).not.toContain('text-3xl')
    expect(html).not.toContain('text-xs')
  })
})

describe('summary stage ring contents', () => {
  it('draws "Day 11" inside the ring, below the centre and under a lifted flower icon', () => {
    // Mar 11 → 10 elapsed days → cycle day 11, inside the fertile window.
    const html = renderSummary('2026-03-11')
    const match = /<text([^>]*)>Day 11<\/text>/.exec(html)
    expect(match).not.toBeNull()
    const attrs = match![1]
    expect(attrs).toContain(`x="${RING_CENTER}"`)
    expect(attrs).toContain('text-anchor="middle"')
    const y = Number(/y="([\d.]+)"/.exec(attrs)![1])
    // Label baseline sits below the ring centre.
    expect(y).toBeGreaterThan(RING_CENTER)

    // Flower glyph: five petals (rotate steps of 72°) lifted above the centre.
    expect(html).toContain(`rotate(72 ${RING_CENTER} ${RING_CENTER})`)
    const lift = /translate\(0 -([\d.]+)\)/.exec(html)
    expect(lift).not.toBeNull()
    const lifted = Number(lift![1])
    const petalCenterY = RING_CENTER - 7 - lifted
    const petalBottom = petalCenterY + 6.5
    expect(petalCenterY).toBeLessThan(RING_CENTER)
    // Petals stop above the label, so the label stays readable inside the ring.
    expect(petalBottom).toBeLessThan(y)
    expect(html).not.toContain(DROP_PATH)
  })

  it('draws the drop glyph for the period stage', () => {
    // Mar 4 → cycle day 4, still in the period.
    const html = renderSummary('2026-03-04')
    expect(html).toContain('>Day 4</text>')
    expect(html).toContain(DROP_PATH)
    expect(html).not.toContain('rotate(72')
  })

  it('strokes the period and fertile arcs in the user colours', () => {
    const custom: Settings = {
      ...settings,
      style: { ...settings.style, period: '#aa0000', fertile: '#0000bb' },
    }
    const html = renderSummary('2026-03-11', custom)
    expect(html).toContain('stroke="#aa0000"')
    expect(html).toContain('stroke="#0000bb"')
    // Today dot stays fixed chrome.
    expect(html).toContain('r="5"')
    expect(html).toContain('fill="#57424e"')
  })

  it('labels the real elapsed day when the period is late', () => {
    // Apr 5 → 7 days past due, elapsed cycle day 36 (dot stays pinned).
    const html = renderSummary('2026-04-05')
    expect(html).toContain('>Day 36</text>')
    expect(html).toContain('past due')
    expect(html).toContain('7 days')
  })
})

interface Box {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** Flower glyph box in ring units, from the rendered petals and group lift. */
function flowerBox(html: string): Box {
  const lift = Number(/translate\(0 -([\d.]+)\)/.exec(html)![1])
  const petals = /<circle cx="60" cy="([\d.]+)" r="([\d.]+)" fill="[^"]*" transform="rotate\(([\d.]+) 60 60\)"/g
  const box: Box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  let m: RegExpExecArray | null
  while ((m = petals.exec(html)) !== null) {
    const cy0 = Number(m[1])
    const r = Number(m[2])
    const a = (Number(m[3]) * Math.PI) / 180
    // Petal centre orbits the ring centre; SVG rotate() is clockwise.
    const cx = RING_CENTER - (cy0 - RING_CENTER) * Math.sin(a)
    const cy = RING_CENTER + (cy0 - RING_CENTER) * Math.cos(a) - lift
    box.minX = Math.min(box.minX, cx - r)
    box.maxX = Math.max(box.maxX, cx + r)
    box.minY = Math.min(box.minY, cy - r)
    box.maxY = Math.max(box.maxY, cy + r)
  }
  expect(box.minX).toBeLessThan(Infinity)
  return box
}

/** Drop glyph box in ring units, from the rendered group transform. */
function dropBox(html: string): Box {
  const t = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(html)
  expect(t).not.toBeNull()
  const [tx, ty, s] = [Number(t![1]), Number(t![2]), Number(t![3])]
  return {
    minX: tx + DROP_BBOX.x * s,
    maxX: tx + (DROP_BBOX.x + DROP_BBOX.width) * s,
    minY: ty + DROP_BBOX.y * s,
    maxY: ty + (DROP_BBOX.y + DROP_BBOX.height) * s,
  }
}

describe('summary stage drop icon weight', () => {
  /** The rendered <path> for the drop glyph (attributes included). */
  function dropTag(html: string): string {
    const at = html.indexOf(`d="${DROP_PATH}"`)
    expect(at).toBeGreaterThan(-1)
    const start = html.lastIndexOf('<path', at)
    // React renders SVG children with an explicit closing tag, not self-closing.
    const close = html.indexOf('</path>', at)
    const end = close === -1 ? html.indexOf('/>', at) + 2 : close + '</path>'.length
    return html.slice(start, end)
  }

  const custom: Settings = {
    ...settings,
    style: { ...settings.style, period: '#aa0000' },
  }

  it('fills the drop only during the period stage', () => {
    // Mar 4 → cycle day 4, in the period.
    const html = renderSummary('2026-03-04', custom)
    expect(html).toContain('data-stage="period"')
    const tag = dropTag(html)
    expect(tag).toContain('fill="#aa0000"')
    expect(tag).not.toContain('fill="none"')
    expect(tag).not.toContain('stroke="#aa0000"')
  })

  it('draws the drop as an outline before the period (luteal stage)', () => {
    // Mar 20 → luteal stage, period long gone.
    const html = renderSummary('2026-03-20', custom)
    expect(html).toContain('data-stage="luteal"')
    const tag = dropTag(html)
    expect(tag).toContain('fill="none"')
    expect(tag).toContain('stroke="#aa0000"')
    expect(tag).toMatch(/stroke-width="[\d.]+"/)
  })

  it('keeps the drop outlined when the period is past due', () => {
    // Apr 5 → 7 days past due.
    const html = renderSummary('2026-04-05', custom)
    expect(html).toContain('past due')
    const tag = dropTag(html)
    expect(tag).toContain('fill="none"')
    expect(tag).toContain('stroke="#aa0000"')
  })
})

describe('summary stage icon sizes', () => {
  it('draws the drop the same height and centre as the flower', () => {
    const flower = flowerBox(renderSummary('2026-03-11')) // fertile stage
    const drop = dropBox(renderSummary('2026-03-04')) // period stage
    const flowerHeight = flower.maxY - flower.minY
    const dropHeight = drop.maxY - drop.minY
    expect(dropHeight).toBeCloseTo(flowerHeight, 1)
    expect(Math.abs(dropHeight - flowerHeight)).toBeLessThan(0.1)
    // Vertically centred on the flower, not hanging below it.
    const flowerMid = (flower.minY + flower.maxY) / 2
    const dropMid = (drop.minY + drop.maxY) / 2
    expect(Math.abs(dropMid - flowerMid)).toBeLessThan(0.1)
    // Horizontally centred on the ring.
    const dropMidX = (drop.minX + drop.maxX) / 2
    expect(Math.abs(dropMidX - RING_CENTER)).toBeLessThan(0.1)
    // Still above the day label.
    const labelY = Number(/<text[^>]*y="([\d.]+)"[^>]*>Day 4<\/text>/.exec(renderSummary('2026-03-04'))![1])
    expect(drop.maxY).toBeLessThan(labelY - 0.5)
  })
})

describe('summary stage partial period and shared phase colours', () => {
  it('REGRESSION partial period: the period arc reaches the expected end and holds the today dot', () => {
    // Days 1-2 logged (Apr 1-2), today Apr 3: expected 5-day period. The arc
    // must span the expected 5 days, not the 2 logged days, so day 3 sits in it.
    const partial: DayEntry[] = [day('2026-04-01'), day('2026-04-02')]
    const html = renderToStaticMarkup(
      createElement(SummaryStageCard, { entries: partial, settings, today: '2026-04-03' }),
    )
    expect(html).toContain('data-stage="period"')
    expect(html).toContain('>Day 3</text>')
    const m = new RegExp(
      `stroke="${settings.style.period}"[^>]*stroke-dasharray="([^ "]+) ([^ "]+)"`,
    ).exec(html)
    expect(m).not.toBeNull()
    // CycleRing draws dash = frac * circumference - gap; the stage gap is 4.
    const circumference = 2 * Math.PI * RING_RADIUS
    const coveredDays = ((Number(m![1]) + 4) / circumference) * 28
    expect(coveredDays).toBeCloseTo(5, 1)
    // Day 3 is the 3rd day of the arc (index 2), inside the 5-day span.
    expect(2).toBeLessThan(coveredDays)
  })

  it('shares one phase-colour rule: ovulation uses each ring palette', () => {
    const custom: Settings = {
      ...settings,
      style: { ...settings.style, fertile: '#0000bb', ringOvulation: '#aa5500' },
    }
    const summary = renderSummary('2026-03-11', custom)
    const health = renderHealth(custom)
    // Stage ring: calendar fertile colour.
    expect(summary).toContain('stroke="#0000bb"')
    expect(summary).not.toContain('#aa5500')
    // Health ring: ovulation phase stroke.
    expect(health).toContain('stroke="#aa5500"')
    expect(health).not.toContain('#0000bb')
  })
})

describe('trends bar-start drop marker', () => {
  it('keeps the period colour as the rim of the white drop (legible on pale picks)', () => {
    const custom: Settings = { ...settings, style: { ...settings.style, period: '#ffeeee' } }
    const snap: Snapshot = { version: 1, entries, settings: custom, updatedAt: '2026-03-11T00:00:00.000Z' }
    const html = renderToStaticMarkup(createElement(TrendsCard, { snap, settings: custom }))
    const at = html.indexOf('aria-label="Period start"')
    expect(at).toBeGreaterThan(-1)
    const glyph = html.slice(at, html.indexOf('</svg>', at))
    expect(glyph).toContain('fill="#ffffff"')
    expect(glyph).toContain('stroke="#ffeeee"')
    expect(glyph).toMatch(/stroke-width="[\d.]+"/)
  })
})

describe('trends cycle bar overlap and ovulation marker', () => {
  // A 10-day period in a 28-day cycle: the fertile window starts on day 10
  // (ovulation day 15, 5 days before), so days 10 overlap the period. The bar
  // must show the blended overlap band, not push the fertile band past it.
  const longPeriod: DayEntry[] = Array.from({ length: 10 }, (_, i) =>
    day(`2026-03-${String(i + 1).padStart(2, '0')}`),
  )
  const renderCard = (s: Settings): string => {
    const snap: Snapshot = { version: 1, entries: longPeriod, settings: s, updatedAt: '2026-03-11T00:00:00.000Z' }
    return renderToStaticMarkup(createElement(TrendsCard, { snap, settings: s }))
  }

  it('draws the overlap band in a blend of the period and fertile colours', () => {
    const custom: Settings = { ...settings, style: { ...settings.style, period: '#aa0000', trendFertile: '#0000bb' } }
    const html = renderCard(custom)
    const tag = /<div[^>]*data-testid="cycle-bar-overlap"[^>]*>/.exec(html)
    expect(tag).not.toBeNull()
    const bg = /background-color:(#[0-9a-fA-F]{6})/.exec(tag![0])
    expect(bg).not.toBeNull()
    const expected = mixHex(custom.style.period, custom.style.trendFertile, 0.5)
    expect(bg![1].toLowerCase()).toBe(expected.toLowerCase())
    // Distinct from both source colours, so the band reads as a blend.
    expect(bg![1].toLowerCase()).not.toBe(custom.style.period.toLowerCase())
    expect(bg![1].toLowerCase()).not.toBe(custom.style.trendFertile.toLowerCase())
  })

  it('marks ovulation with the shared five-petal flower, not a heart', () => {
    const html = renderCard(settings)
    const at = html.indexOf('aria-label="Ovulation day"')
    expect(at).toBeGreaterThan(-1)
    const glyph = html.slice(at, html.indexOf('</svg>', at))
    const petals = glyph.match(/<circle[^>]*transform="rotate\([^)]*\)"[^>]*>/g) ?? []
    expect(petals).toHaveLength(5)
    for (const petal of petals) expect(petal).toContain('fill="#ffffff"')
    // Rotate steps of 72°: the same flower geometry as the Summary stage ring.
    expect(glyph).toContain('rotate(0 ')
    expect(glyph).toContain('rotate(288 ')
    // The old marker was a heart path; it must be gone.
    expect(glyph).not.toContain('<path')
  })
})

describe('trends stat tile period icon and bar marker sizes', () => {
  const renderCard = (custom: Settings): string => {
    const snap: Snapshot = { version: 1, entries, settings: custom, updatedAt: '2026-03-11T00:00:00.000Z' }
    return renderToStaticMarkup(createElement(TrendsCard, { snap, settings: custom }))
  }

  it('draws the period stat icon as a filled circle with a white drop, same size as ovulation', () => {
    const custom: Settings = { ...settings, style: { ...settings.style, period: '#aa0000' } }
    const html = renderCard(custom)
    const period = /<div[^>]*data-testid="stat-period"[^>]*>([\s\S]*?)<\/div>/.exec(html)
    expect(period).not.toBeNull()
    const body = period![1]
    // Circle badge in the period colour, same h-9 w-9 box the ovulation badge uses.
    expect(body).toMatch(/rounded-full/)
    expect(body).toContain('background-color:#aa0000')
    expect(body).toContain('h-9 w-9')
    // The drop inside is a white filled drop, not an outline glyph.
    expect(body).toContain('fill="#ffffff"')
    expect(body).not.toContain('fill="none"')
    expect(body).toContain('h-5 w-5')
    const ovulation = /<div[^>]*data-testid="stat-ovulation"[^>]*>([\s\S]*?)<\/div>/.exec(html)
    expect(ovulation![1]).toContain('h-9 w-9')
    expect(ovulation![1]).toContain('h-5 w-5')
  })

  it('keeps fixed white glyph ink for period and ovulation badges on any pick', () => {
    const custom: Settings = {
      ...settings,
      style: { ...settings.style, period: '#ffeeee', trendOvulation: '#99d6f2' },
    }
    const html = renderCard(custom)

    // Period stat badge: white filled drop on the period fill.
    const periodBadge = /<div[^>]*data-testid="stat-period"[^>]*>([\s\S]*?)<\/div>/.exec(html)![1]
    expect(periodBadge).toContain('background-color:#ffeeee')
    expect(periodBadge).toContain('fill="#ffffff"')
    expect(periodBadge).not.toContain('fill="none"')

    // Ovulation stat badge: white petals with a centre mark in trendOvulation.
    const ovulationBadge = /<div[^>]*data-testid="stat-ovulation"[^>]*>([\s\S]*?)<\/div>/.exec(html)![1]
    expect(ovulationBadge).toContain('background-color:#99d6f2')
    const badgePetals = ovulationBadge.match(/<circle[^>]*transform="rotate\([^)]*\)"[^>]*>/g) ?? []
    expect(badgePetals).toHaveLength(5)
    for (const petal of badgePetals) expect(petal).toContain('fill="#ffffff"')
    const marks = ovulationBadge.match(/<circle[^>]*r="3"[^>]*>/g) ?? []
    expect(marks).toHaveLength(1)
    expect(marks[0]).toContain('fill="#99d6f2"')

    // Bar ovulation marker: white petals, trendOvulation centre.
    const at = html.indexOf('aria-label="Ovulation day"')
    const markerGlyph = html.slice(at, html.indexOf('</svg>', at))
    const markerPetals = markerGlyph.match(/<circle[^>]*transform="rotate\([^)]*\)"[^>]*>/g) ?? []
    expect(markerPetals).toHaveLength(5)
    for (const petal of markerPetals) expect(petal).toContain('fill="#ffffff"')
  })

  it('keeps the cycle bar markers inside the 14px bar height', () => {
    const html = renderCard(settings)
    const drop = /<svg[^>]*aria-label="Period start"[^>]*>/.exec(html)
    expect(drop).not.toBeNull()
    expect(drop![0]).toContain('h-3 w-3')
    const marker = /<span[^>]*data-testid="cycle-bar-ovulation-marker"[^>]*>/.exec(html)
    expect(marker).not.toBeNull()
    // 14px badge = bar height; the flower inside is smaller still.
    expect(marker![0]).toContain('h-3.5 w-3.5')
    expect(marker![0]).not.toContain('h-[18px]')
    const flower = /<svg[^>]*aria-label="Ovulation day"[^>]*>/.exec(html)
    expect(flower![0]).toContain('h-2.5 w-2.5')
  })

  it('renders the Day/Days unit text extrabold like the number', () => {
    const html = renderCard(settings)
    const units = html.match(/<span class="ml-1 text-xs[^"]*">(Day|Days)<\/span>/g) ?? []
    expect(units).toHaveLength(3)
    for (const unit of units) expect(unit).toContain('font-extrabold')
    // The number keeps font-extrabold; the unit must not fall back to a light weight.
    const number = /<span class="block text-lg[^"]*">/.exec(html)
    expect(number).not.toBeNull()
    expect(number![0]).toContain('font-extrabold')
  })
})

describe('shared stage badges', () => {
  it('paints the same white stage glyph in the Trends tile and the detail row', () => {
    const list = renderToStaticMarkup(
      createElement(TrendsCard, {
        snap: { version: 1, entries, settings, updatedAt: '2026-03-11T00:00:00.000Z' },
        settings,
      }),
    )
    const { rows } = cycleTrends(entries, settings)
    const snap: Snapshot = { version: 1, entries, settings, updatedAt: '2026-03-11T00:00:00.000Z' }
    const detail = renderToStaticMarkup(
      createElement(CycleDetailCard, { snap, settings, row: rows[0], onBack: () => {} }),
    )
    const glyph = (html: string, testId: string): string => {
      const tile = html.split(`data-testid="${testId}"`)[1]
      const inner = /<svg[^>]*>([\s\S]*?)<\/svg>/.exec(tile)
      expect(inner).not.toBeNull()
      return inner![1]
    }
    const listDrop = glyph(list, 'stat-period')
    const detailDrop = glyph(detail, 'detail-period')
    expect(listDrop).toContain('fill="#ffffff"')
    expect(detailDrop).toBe(listDrop)

    const listFlower = glyph(list, 'stat-ovulation')
    const detailFlower = glyph(detail, 'detail-ovulation')
    expect(listFlower).toContain('fill="#ffffff"')
    expect(detailFlower).toBe(listFlower)
  })
})
