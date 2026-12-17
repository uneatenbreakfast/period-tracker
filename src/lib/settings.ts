import type { CalendarStyle, Settings } from '../types'

/** Bloom's PRD pastel palette (index.css @theme) — the shipped defaults. */
export const DEFAULT_CALENDAR_STYLE: CalendarStyle = {
  period: '#f2318e', // period pink (calendar + trends bars)
  predictedBg: '#fbc0dc', // light pink (predicted period background)
  fertile: '#9ad6f2', // light blue (fertile/ovulation band background)
  ovulation: '#4bb7e8', // ovulation day background

  monthTint: '#eff0f2', // light gray wash behind alternating months
  trendFertile: '#9ad6f2', // fertile-window blue (trends bars, follows fertile)
  trendOvulation: '#4bb7e8', // marker circle on cycle bars
  ringFollicular: '#e5e7eb', // gray-200
  ringOvulation: '#f4a88e', // peach-400
  ringLuteal: '#e5e7eb', // gray-200 — predicted-period ring days match follicular track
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

/** Old shipped calendar defaults → migrate a stored value to the current default. */
const LEGACY_SHIPPED_DEFAULTS: Partial<Record<keyof CalendarStyle, string[]>> = {
  period: ['#f2318c'],
  fertile: ['#99d6f2'],
  ovulation: ['#9ca3af'],
  trendFertile: ['#99d6f2'],
  trendOvulation: ['#4bb5e5'],
}

/** Old shipped predicted-period OUTLINE color — not a real background pick. */
const LEGACY_PREDICTED_OUTLINE = '#e89db9'

/** Old colored/default tints that migrate to the shipped neutral gray. */
const LEGACY_MONTH_TINTS = ['#e0d6f2', '#dfe3e8', '#eef0f2', '#8ac9e6', '#5bbce8']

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
    'predictedBg',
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
    const lower = typeof v === 'string' ? v.toLowerCase() : ''
    const isLegacyTint = key === 'monthTint' && LEGACY_MONTH_TINTS.includes(lower)
    const isLegacyGreenPredictedRing = key === 'ringLuteal' && lower === '#8fae8b'
    const isLegacyDefault = LEGACY_SHIPPED_DEFAULTS[key]?.includes(lower) ?? false
    if (typeof v === 'string' && HEX_RE.test(v) && !isLegacyTint && !isLegacyGreenPredictedRing && !isLegacyDefault) {
      out[key] = v.length === 4 ? expandHex(lower) : lower
    }
  }
  // Migrate a stored predicted-period OUTLINE color into the background
  // setting, unless it is the old shipped outline default (every snapshot
  // saved that value) — legacy snapshots get the new default background.
  const legacyPredicted = (raw as { predicted?: unknown }).predicted
  const hasPredictedBg = typeof raw.predictedBg === 'string' && HEX_RE.test(raw.predictedBg)
  if (!hasPredictedBg && typeof legacyPredicted === 'string' && HEX_RE.test(legacyPredicted)) {
    const lower = legacyPredicted.toLowerCase()
    const norm = lower.length === 4 ? expandHex(lower) : lower
    if (norm !== LEGACY_PREDICTED_OUTLINE) out.predictedBg = norm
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