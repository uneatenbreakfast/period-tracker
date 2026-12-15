import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TABS } from '../swipeTabs'

// Issue #66 — Settings is a page opened from the header cog button, not a tab.
const appSource = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8')

describe('settings page entry point', () => {
  it('the header has a cog button that toggles the settings page', () => {
    const headerStart = appSource.indexOf('<header')
    const headerEnd = appSource.indexOf('</header>', headerStart)
    expect(headerStart).toBeGreaterThan(-1)
    expect(headerEnd).toBeGreaterThan(headerStart)
    const header = appSource.slice(headerStart, headerEnd)

    const cogAt = header.indexOf('data-testid="settings-cog"')
    expect(cogAt).toBeGreaterThan(-1)
    // Cog sits at the end of the header row: no sibling control after it.
    expect(header.slice(cogAt)).not.toContain('aria-label="Scroll to today"')
    expect(header).toContain("aria-label={settingsOpen ? 'Close settings' : 'Open settings'}")
    expect(header).toContain('onClick={() => setSettingsOpen((open) => !open)}')
    // A cog path is drawn inside the button (the button is not text-only).
    expect(header).toContain('<circle cx="12" cy="12"')
  })

  it('settings is removed from the tab list and the nav', () => {
    expect(TABS).toEqual(['summary', 'calendar', 'health', 'trends'])
    expect(appSource).not.toContain("tab === 'settings'")
    expect(appSource).not.toContain("'settings'")
    expect(appSource).not.toMatch(/\bsettings:\s*\{/)
  })

  it('renders the settings page branch before the tab branches', () => {
    const pageAt = appSource.indexOf('data-testid="settings-page"')
    const summaryAt = appSource.indexOf("tab === 'summary' ? (")
    expect(pageAt).toBeGreaterThan(-1)
    expect(summaryAt).toBeGreaterThan(pageAt)
    expect(appSource.slice(pageAt, summaryAt)).toContain('<SettingsCard')
  })

  it('hides the tab bar while the settings page is open', () => {
    const navWrap = appSource.indexOf('{!settingsOpen && (')
    expect(navWrap).toBeGreaterThan(-1)
    const navAt = appSource.indexOf('<nav', navWrap)
    const navEnd = appSource.indexOf('</nav>', navAt)
    expect(navAt).toBeGreaterThan(navWrap)
    expect(appSource.slice(navAt, navEnd)).toContain('View') // aria-label="Views"
    expect(appSource.slice(navEnd, navEnd + 40)).toContain(')}')
  })

  it('swipe gestures are ignored on the settings page', () => {
    const touchStart = appSource.indexOf('const onTouchStart')
    const body = appSource.slice(touchStart, touchStart + 400)
    expect(body).toContain('if (settingsOpen)')
  })
})

// The cog opens the page and the same button closes it. Both states must draw
// one identical disc, so the red X cannot read bigger or smaller than the cog.
describe('cog and close X share one geometry', () => {
  const btnStart = appSource.indexOf('data-testid="settings-cog"')
  const btnEnd = appSource.indexOf('</button>', btnStart)
  const button = appSource.slice(btnStart, btnEnd)

  it('declares one box and one glyph size for both states', () => {
    expect(appSource).toContain("export const HEADER_ICON_BUTTON = 'h-9 w-9'")
    expect(appSource).toContain("export const HEADER_ICON_GLYPH = 'h-5 w-5'")
    expect(button).not.toBe('')
  })

  it('styles the button the same in both states: one disc, no colour branch', () => {
    expect(button.match(/\$\{HEADER_ICON_BUTTON\}/g)).toHaveLength(1)
    // The open/close states no longer branch the class list at all.
    expect(button).not.toContain('transition-colors ${')
    // The cog disc is plain white: no pink ring around it.
    expect(button).toContain('rounded-full bg-white text-ink-soft')
    expect(button).not.toContain('border-rose')
    expect(button).toContain('hover:text-rose-500')
    expect(button).not.toContain('bg-rose-500')
    expect(button).not.toContain('text-white')
  })

  it('draws both glyphs in the shared 20px slot', () => {
    expect(button.match(/className=\{HEADER_ICON_GLYPH\}/g)).toHaveLength(2)
    // The old close glyph was a 16px box with an 8px cross inside: it read small.
    expect(button).not.toContain('className="h-4 w-4"')
    expect(button).not.toContain('M6 6l12 12')
  })

  it('gives the X the same stroke weight and caps as the cog', () => {
    const svgs = button.match(/<svg[^>]*>/g) ?? []
    expect(svgs).toHaveLength(2)
    // Identical svg tags: same viewBox, stroke weight, caps, slot.
    expect(svgs[0]).toBe(svgs[1])
    expect(svgs[0]).toContain('strokeWidth="1.9"')
    expect(svgs[0]).toContain('strokeLinecap="round"')
    expect(svgs[0]).toContain('strokeLinejoin="round"')
  })

  it('keeps the X ink smaller than the cog disc so the close glyph does not read too big', () => {
    // The cog spans 22 of the 24 units. A corner-to-corner X reads heavier than
    // the gear, so the X covers 14 units (about 0.6 of the cog span).
    const path = button.match(/<path d="([^"]+)" \/>/)?.[1]
    expect(path).toBe('M5 5l14 14M19 5L5 19')
    const m = path?.match(/^M(\d+) (\d+)l(\d+) (\d+)M(\d+) (\d+)L(\d+) (\d+)$/)
    expect(m).not.toBeNull()
    const [from, to] = [Number(m?.[1]), Number(m?.[3]) + Number(m?.[1])]
    expect(to - from).toBe(14)
  })
})
