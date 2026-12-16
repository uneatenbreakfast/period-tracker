import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FOLLOW_MAX_PX,
  FOLLOW_SLOP_PX,
  TABS,
  followOffset,
  nextTab,
  prevTab,
  swipeDirection,
  SWIPE_THRESHOLD_PX,
  tabDelta,
} from '../swipeTabs'

describe('swipeDirection', () => {
  it('returns null for a tap (no movement)', () => {
    expect(swipeDirection(0, 0)).toBeNull()
    expect(swipeDirection(5, 3)).toBeNull()
  })

  it('returns null for vertical scrolls (dy dominates)', () => {
    expect(swipeDirection(10, 200)).toBeNull()
    expect(swipeDirection(-14, -300)).toBeNull()
  })

  it('returns null for diagonal draws (dy within ratio of dx)', () => {
    expect(swipeDirection(-60, -55)).toBeNull()
    expect(swipeDirection(70, 60)).toBeNull()
  })

  it("returns 'left' when dx passes the threshold to the left", () => {
    expect(swipeDirection(-SWIPE_THRESHOLD_PX, 0)).toBe('left')
    expect(swipeDirection(-120, 30)).toBe('left')
  })

  it("returns 'right' when dx passes the threshold to the right", () => {
    expect(swipeDirection(SWIPE_THRESHOLD_PX, -5)).toBe('right')
    expect(swipeDirection(90, 40)).toBe('right')
  })

  it('honours a custom threshold', () => {
    expect(swipeDirection(-30, 0)).toBeNull()
    expect(swipeDirection(-30, 0, 20)).toBe('left')
  })
})

describe('TABS order', () => {
  it('summary is the first tab', () => {
    expect(TABS[0]).toBe('summary')
    expect(TABS).toEqual(['summary', 'calendar', 'health', 'trends'])
  })

  it('settings is not a tab (issue #66: it is a page behind the header cog)', () => {
    expect(TABS).not.toContain('settings')
  })
})

describe('Summary tab render branch', () => {
  const appSource = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8')

  it('renders a summary-tab container for the summary tab, ahead of trends', () => {
    const summaryAt = appSource.indexOf("tab === 'summary' ? (")
    const trendsAt = appSource.indexOf("tab === 'trends' ? (")
    expect(summaryAt).toBeGreaterThan(-1)
    expect(trendsAt).toBeGreaterThan(summaryAt)

    // Slice the summary branch up to the trends branch, so a misplaced
    // data-testid or a deleted branch is caught by source shape.
    const summaryBranch = appSource.slice(summaryAt, trendsAt)
    expect(summaryBranch).toContain('data-testid="summary-tab"')
    expect(summaryBranch).toContain('ref={setMainRef}')
    expect(summaryBranch).toContain('<SummaryStageCard')
    expect(summaryBranch).toContain('entries={snap.entries}')
    expect(summaryBranch).not.toContain('<Calendar')
    expect(summaryBranch).not.toContain('<TrendsCard')
  })
})

describe('tab nav fits the max-w-md column', () => {
  const appSource = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8')

  it('lets every tab shrink to share the row at sm and wider', () => {
    const navStart = appSource.indexOf('aria-label="Views"')
    const navEnd = appSource.indexOf('</nav>', navStart)
    expect(navStart).toBeGreaterThan(-1)
    expect(navEnd).toBeGreaterThan(navStart)
    const navBlock = appSource.slice(navStart, navEnd)

    // 5 tabs at a fixed width overflow the 416px column; the buttons must be
    // able to shrink, so a fixed `sm:flex-none` (the old 4-tab sizing) is a bug.
    expect(navBlock).not.toContain('sm:flex-none')
    expect(navBlock).toContain('flex-1')
    expect(navBlock).toContain('min-w-0')
  })
})

describe('nextTab / prevTab', () => {
  it('nextTab walks forward through the nav order', () => {
    expect(nextTab('summary')).toBe('calendar')
    expect(nextTab('calendar')).toBe('health')
    expect(nextTab('health')).toBe('trends')
  })

  it('nextTab wraps from the last tab to the first', () => {
    expect(nextTab('trends')).toBe('summary')
  })

  it('prevTab walks backward through the nav order', () => {
    expect(prevTab('calendar')).toBe('summary')
    expect(prevTab('health')).toBe('calendar')
    expect(prevTab('trends')).toBe('health')
  })

  it('prevTab wraps from the first tab to the last', () => {
    expect(prevTab('summary')).toBe('trends')
  })
})

describe('tabDelta', () => {
  it('is +1 moving forward through the nav order', () => {
    expect(tabDelta('calendar', 'health')).toBe(1)
    expect(tabDelta('health', 'trends')).toBe(1)
    expect(tabDelta('summary', 'trends')).toBe(1)
  })

  it('is -1 moving backward through the nav order', () => {
    expect(tabDelta('health', 'calendar')).toBe(-1)
    expect(tabDelta('trends', 'health')).toBe(-1)
  })

  it('maps wrap-around to the short way (trends → summary = backward)', () => {
    expect(tabDelta('trends', 'summary')).toBe(-1)
    expect(tabDelta('summary', 'trends')).toBe(1)
  })

  it('is 0 for the same tab', () => {
    expect(tabDelta('trends', 'trends')).toBe(0)
  })
})

describe('followOffset', () => {
  it('returns null below the slop (taps, tiny jitter)', () => {
    expect(followOffset(0, 0)).toBeNull()
    expect(followOffset(5, 2)).toBeNull()
    expect(followOffset(FOLLOW_SLOP_PX - 1, 0)).toBeNull()
  })

  it('returns null for vertical and diagonal drift (scroll owns those)', () => {
    expect(followOffset(10, 200)).toBeNull()
    expect(followOffset(-60, -55)).toBeNull()
  })

  it('returns raw horizontal travel once the slop is beaten', () => {
    expect(followOffset(-48, 0)).toBe(-48)
    expect(followOffset(90, 40)).toBe(90)
  })

  it('clamps to ±FOLLOW_MAX_PX so long swipes settle fast', () => {
    expect(followOffset(-300, 0)).toBe(-FOLLOW_MAX_PX)
    expect(followOffset(250, -5)).toBe(FOLLOW_MAX_PX)
  })
})