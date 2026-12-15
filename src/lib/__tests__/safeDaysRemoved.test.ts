import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_CALENDAR_STYLE, DEFAULT_SETTINGS, sanitizeCalendarStyle, sanitizeSettings } from '../settings'
import { forecastWindow } from '../cycle'
import type { DayEntry } from '../../types'

/**
 * Issue #59 — the whole safe-days concept is gone. Safe days were a
 * post-fertile window the calendar could highlight (plus a Settings toggle and
 * a user-pickable "Safe" colour). The feature is deleted, so these guards stop
 * the concept from creeping back in code, copy, stored settings or forecast
 * output.
 */

const SRC_DIR = path.resolve(__dirname, '../..')
const REPO_ROOT = path.resolve(SRC_DIR, '..')

/**
 * Recursive file walk. Test files are skipped: they are allowed to name the
 * removed feature when asserting its absence.
 */
function sourceFiles(dir: string, out: string[] = [], ext = /\.tsx?$/): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') sourceFiles(full, out, ext)
    }
    else if (ext.test(entry.name)) out.push(full)
  }
  return out
}

/**
 * Every file the removal must hold for: shipped source under src/, plus the
 * diagnostics and E2E scripts that drive it. The scripts live outside src/ and
 * two of them carried safe-day code (#59 deleted it there first), so a src-only
 * scan would stay green if it came back.
 */
function scannedFiles(): string[] {
  const files = sourceFiles(SRC_DIR)
  files.push(...sourceFiles(path.join(REPO_ROOT, 'scripts'), [], /\.(?:cjs|mjs|js)$/))
  for (const entry of fs.readdirSync(REPO_ROOT, { withFileTypes: true })) {
    if (entry.isFile() && /\.(?:cjs|mjs)$/.test(entry.name)) files.push(path.join(REPO_ROOT, entry.name))
  }
  return files
}

/** Safe-day wording only — allows unrelated "safe" usage (GPU-safe, sorted-safe). */
const SAFE_DAY_WORDING = /safe[\s_-]?days?/i

describe('safe days removed (#59)', () => {
  it('no source, script or diagnostic file mentions safe days, showSafeDays or a safe legend/colour key', () => {
    const hits: string[] = []
    for (const file of scannedFiles()) {
      const text = fs.readFileSync(file, 'utf8')
      const rel = path.relative(REPO_ROOT, file)
      if (SAFE_DAY_WORDING.test(text)) hits.push(`${rel}: safe-day wording`)
      if (/showSafeDays/.test(text)) hits.push(`${rel}: showSafeDays`)
      if (/data-legend=["']safe["']/.test(text)) hits.push(`${rel}: safe legend`)
      if (/["']safe["']\s*:/.test(text)) hits.push(`${rel}: safe colour key`)
    }
    expect(hits).toEqual([])
  })

  it('the diagnostics that once seeded the toggle and probed the safe legend stay clean', () => {
    // verify-inf-future.cjs seeded showSafeDays and probed [data-legend="safe"];
    // scripts/bloom-settings-e2e.cjs carried the removed sage ring default.
    const files = ['verify-inf-future.cjs', 'scripts/bloom-settings-e2e.cjs']
    const hits: string[] = []
    for (const rel of files) {
      const text = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')
      if (SAFE_DAY_WORDING.test(text)) hits.push(`${rel}: safe-day wording`)
      if (/showSafeDays/.test(text)) hits.push(`${rel}: showSafeDays`)
      if (/data-legend=["']safe["']/.test(text)) hits.push(`${rel}: safe legend`)
      if (/#8fae8b/.test(text)) hits.push(`${rel}: sage ring colour`)
    }
    expect(hits).toEqual([])
  })

  it('Settings and CalendarStyle carry no safe-day fields', () => {
    expect(Object.keys(DEFAULT_SETTINGS)).not.toContain('showSafeDays')
    expect(Object.keys(DEFAULT_CALENDAR_STYLE)).not.toContain('safe')
    const types = fs.readFileSync(path.resolve(SRC_DIR, 'types.ts'), 'utf8')
    expect(types).not.toMatch(SAFE_DAY_WORDING)
    expect(types).not.toContain('showSafeDays')
  })

  it('drops legacy safe-day settings from stored blobs instead of reviving them', () => {
    const settings = sanitizeSettings({ showSafeDays: true } as never)
    expect(Object.keys(settings)).not.toContain('showSafeDays')
    expect(JSON.stringify(settings)).not.toMatch(SAFE_DAY_WORDING)

    const style = sanitizeCalendarStyle({ safe: '#123456' } as never)
    expect(Object.keys(style)).not.toContain('safe')
    expect(Object.values(style)).not.toContain('#123456')
  })

  it('forecastWindow returns no safe-day day list', () => {
    const entries: DayEntry[] = ['2026-01-01', '2026-01-02', '2026-01-29', '2026-01-30'].map((date) => ({
      date,
      flow: 'medium',
      symptoms: [],
    }))
    const forecast = forecastWindow(entries, undefined, '2026-01-01', '2026-06-30')
    expect(Object.keys(forecast).sort()).toEqual(['fertileDays', 'ovulationDays', 'predictedDays'])
    const text = JSON.stringify(forecast)
    expect(text).not.toMatch(SAFE_DAY_WORDING)
  })

  it('Settings page renders no safe-days switch', () => {
    const card = fs.readFileSync(path.join(SRC_DIR, 'components/SettingsCard.tsx'), 'utf8')
    expect(card).not.toMatch(SAFE_DAY_WORDING)
    expect(card).not.toContain('settings-show-safe-days')
  })

  it('the sage palette that carried the safe-day colour is gone', () => {
    // Sage (#e3eddd / #8fae8b) existed only as the safe-day fill and ring hue.
    const hits: string[] = []
    for (const file of scannedFiles()) {
      const text = fs.readFileSync(file, 'utf8')
      if (/\bsage\b/i.test(text)) hits.push(path.relative(REPO_ROOT, file))
    }
    expect(hits).toEqual([])
    const css = fs.readFileSync(path.join(SRC_DIR, 'index.css'), 'utf8')
    expect(css).not.toContain('--color-sage')
    expect(css).not.toContain('#e3eddd')
  })
})
