import type { CalendarStyle, Settings } from '../types'

/** Bloom's PRD pastel palette (index.css @theme) — the shipped defaults. */
export const DEFAULT_CALENDAR_STYLE: CalendarStyle = {
  period: '#f2318c', // Fitbit period pink (calendar + trends bars)
  predicted: '#e89db9', // rose-300 (dashed outline)
  fertile: '#99d6f2', // light blue (calendar fertile/ovulation-day background)
  ovulation: '#9ca3af', // gray-400

  monthTint: '#eff0f2', // light gray wash behind alternating months
  trendFertile: '#99d6f2', // Fitbit fertile-window blue (trends bars)
  trendOvulation: '#4bb5e5', // marker circle on cycle bars (reference blue)
  ringFollicular: '#e5e7eb', // gray-200
  ringOvulation: '#f4a88e', // peach-400
  ringLuteal: '#e5e7eb', // gray-200 — predicted/safe days match follicular ring track
}

/** Fitbit-style defaults until the user customizes them (BLOOM-0002). */
export const DEFAULT_SETTINGS: Settings = {
  cycleLength: 28,
  periodLength: 5,

  weekStartsSunday: true,
  style: { ...DEFAULT_CALENDAR_STYLE },
}

/** Sanity bounds for the settings page steppers. */
export const SETTINGS_LIMITS = {
  cycleLength: { min: 15, max: 60 },
  periodLength: { min: 1, max: 15 },
} as const

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/** Expand a 3-digit short hex (`#abc`) into full `#aabbcc`. */
function expandHex(short: string): string {
  return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
}

/**
 * Coerce arbitrary stored/user input into a valid CalendarStyle: per-field
 * missing/garbage → default, valid hex (3 or 6 digits, any case) normalized
 * to lowercase 6-digit. Never returns a color object the UI can't render.
 */
export function sanitizeCalendarStyle(raw: Partial<CalendarStyle> | null | undefined): CalendarStyle {
  const out: CalendarStyle = { ...DEFAULT_CALENDAR_STYLE }
  if (!raw || typeof raw !== 'object') return out
  for (const key of [
    'period',
    'predicted',
    'fertile',
    'ovulation',

    'monthTint',
    'trendFertile',
    'trendOvulation',
    'ringFollicular',
    'ringOvulation',
    'ringLuteal',
  ] as const) {
    const v = raw[key]
    // Migrate old colored/default tints to the shipped neutral gray.
    const LEGACY_MONTH_TINTS = ['#e0d6f2', '#dfe3e8', '#eef0f2', '#8ac9e6', '#5bbce8']
    const isLegacyTint = key === 'monthTint' && typeof v === 'string' && LEGACY_MONTH_TINTS.includes(v.toLowerCase())
    const isLegacyGreenPredictedRing = key === 'ringLuteal' && typeof v === 'string' && v.toLowerCase() === '#8fae8b'
    if (typeof v === 'string' && HEX_RE.test(v) && !isLegacyTint && !isLegacyGreenPredictedRing) {
      out[key] = v.length === 4 ? expandHex(v.toLowerCase()) : v.toLowerCase()
    }
  }
  return out
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : NaN
  if (Number.isNaN(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

/**
 * Coerce arbitrary stored/user input into valid settings: missing or garbage
 * fields fall back to defaults, out-of-range numbers clamp to the limits.
 * Never returns a settings object the UI can't render.
 */
export function sanitizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  return {
    cycleLength: clampInt(
      raw?.cycleLength,
      SETTINGS_LIMITS.cycleLength.min,
      SETTINGS_LIMITS.cycleLength.max,
      DEFAULT_SETTINGS.cycleLength,
    ),
    periodLength: clampInt(
      raw?.periodLength,
      SETTINGS_LIMITS.periodLength.min,
      SETTINGS_LIMITS.periodLength.max,
      DEFAULT_SETTINGS.periodLength,
    ),

    weekStartsSunday: typeof raw?.weekStartsSunday === 'boolean' ? raw.weekStartsSunday : DEFAULT_SETTINGS.weekStartsSunday,
    style: sanitizeCalendarStyle(raw?.style),
  }
}