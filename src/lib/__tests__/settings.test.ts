import { describe, expect, it } from 'vitest'
import type { CalendarStyle } from '../../types'
import {
  DEFAULT_CALENDAR_STYLE,
  DEFAULT_SETTINGS,
  sanitizeCalendarStyle,
  SETTINGS_LIMITS,
  sanitizeSettings,
} from '../settings'

describe('sanitizeSettings', () => {
  it('defaults when missing or empty', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS)
  })

  it('passes valid values through unchanged', () => {
    expect(sanitizeSettings({ cycleLength: 32, periodLength: 4 })).toEqual({
      ...DEFAULT_SETTINGS,
      cycleLength: 32,
      periodLength: 4,
    })
    expect(sanitizeSettings({ cycleLength: 28, periodLength: 5 })).toEqual(DEFAULT_SETTINGS)
  })

  it('clamps values below the minimum', () => {
    expect(
      sanitizeSettings({ cycleLength: SETTINGS_LIMITS.cycleLength.min - 1, periodLength: 0 }),
    ).toEqual({
      ...DEFAULT_SETTINGS,
      cycleLength: SETTINGS_LIMITS.cycleLength.min,
      periodLength: SETTINGS_LIMITS.periodLength.min,
    })
  })

  it('clamps values above the maximum', () => {
    expect(
      sanitizeSettings({ cycleLength: 999, periodLength: 40 }),
    ).toEqual({
      ...DEFAULT_SETTINGS,
      cycleLength: SETTINGS_LIMITS.cycleLength.max,
      periodLength: SETTINGS_LIMITS.periodLength.max,
    })
  })

  it('rounds fractional input', () => {
    expect(sanitizeSettings({ cycleLength: 28.6, periodLength: 4.2 })).toEqual({
      ...DEFAULT_SETTINGS,
      cycleLength: 29,
      periodLength: 4,
    })
  })

  it('falls back per-field on garbage input', () => {
    // Corrupted blob shape — as a malformed localStorage payload would produce.
    const garbage = JSON.parse('{"cycleLength":"28","periodLength":null,"extra":true}')
    expect(sanitizeSettings(garbage)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings({ cycleLength: Infinity, periodLength: NaN })).toEqual(DEFAULT_SETTINGS)
  })

  it('defaults and preserves Sunday-first calendar setting', () => {
    expect(DEFAULT_SETTINGS.weekStartsSunday).toBe(true)
    expect(sanitizeSettings({ weekStartsSunday: false }).weekStartsSunday).toBe(false)
    expect(sanitizeSettings({ weekStartsSunday: 'yes' as unknown as boolean }).weekStartsSunday).toBe(true)
  })
})

describe('sanitizeCalendarStyle', () => {
  it('defaults when missing or empty', () => {
    expect(sanitizeCalendarStyle(undefined)).toEqual(DEFAULT_CALENDAR_STYLE)
    expect(sanitizeCalendarStyle(null)).toEqual(DEFAULT_CALENDAR_STYLE)
    expect(sanitizeCalendarStyle({})).toEqual(DEFAULT_CALENDAR_STYLE)
    expect(sanitizeCalendarStyle('nope' as unknown as null)).toEqual(DEFAULT_CALENDAR_STYLE)
  })

  it('passes valid hex through unchanged (lowercased)', () => {
    expect(sanitizeCalendarStyle({ period: '#123456' }).period).toBe('#123456')
    expect(sanitizeSettings({ cycleLength: 28, style: { ...DEFAULT_CALENDAR_STYLE, period: '#ABCDEF' } }).style.period).toBe('#abcdef')
    expect(
      sanitizeSettings({
        cycleLength: 28,
        style: { ...DEFAULT_CALENDAR_STYLE, period: '#123456', predictedBg: '#abcdef', fertile: '#0f0f0f' },
      }).style,
    ).toEqual({
      ...DEFAULT_CALENDAR_STYLE,
      period: '#123456',
      predictedBg: '#abcdef',
      fertile: '#0f0f0f',
    })
  })

  it('expands 3-digit short hex', () => {
    expect(sanitizeCalendarStyle({ period: '#abc' }).period).toBe('#aabbcc')
    expect(sanitizeCalendarStyle({ period: '#F00' }).period).toBe('#ff0000')
  })

  it('per-field fallback on garbage, partial objects keep remaining defaults', () => {
    expect(sanitizeCalendarStyle({ period: 'rose' })).toEqual({
      ...DEFAULT_CALENDAR_STYLE,

    })
    expect(sanitizeCalendarStyle({ period: '#12345' }).period).toBe(DEFAULT_CALENDAR_STYLE.period)
    expect(sanitizeCalendarStyle({ period: 42 as unknown as string }).period).toBe(DEFAULT_CALENDAR_STYLE.period)
  })

  it('sanitizes the trend/ring/month-tint fields (BLOOM-0023)', () => {
    expect(sanitizeCalendarStyle({ monthTint: '#AA11BB' }).monthTint).toBe('#aa11bb')
    expect(sanitizeCalendarStyle({ trendFertile: '#888' }).trendFertile).toBe('#888888')
    expect(sanitizeCalendarStyle({ trendOvulation: '#12345' }).trendOvulation).toBe(
      DEFAULT_CALENDAR_STYLE.trendOvulation,
    )
    expect(sanitizeCalendarStyle({ ringFollicular: '#00ff00', ringLuteal: 'nope' })).toEqual({
      ...DEFAULT_CALENDAR_STYLE,
      ringFollicular: '#00ff00',
    })
    // A legacy blob with only the original 5 calendar fields keeps new defaults.
    expect(
      sanitizeCalendarStyle({
        period: '#3366ff',
        predicted: '#e89db9',
        fertile: DEFAULT_CALENDAR_STYLE.fertile,
        ovulation: DEFAULT_CALENDAR_STYLE.ovulation,
      } as unknown as Partial<CalendarStyle>),
    ).toEqual({
      ...DEFAULT_CALENDAR_STYLE,
      period: '#3366ff',
    })
  })

  it('survives the full settings sanitize path (legacy blob → defaults)', () => {
    const legacy = JSON.parse('{"cycleLength":"28","periodLength":null}')
    expect(sanitizeSettings(legacy).style).toEqual(DEFAULT_CALENDAR_STYLE)
  })

  it('uses gray for predicted-period luteal ring days', () => {
    expect(DEFAULT_CALENDAR_STYLE.ringLuteal).toBe(DEFAULT_CALENDAR_STYLE.ringFollicular)
    expect(DEFAULT_CALENDAR_STYLE.ringLuteal).toBe('#e5e7eb')
    expect(sanitizeCalendarStyle({ ringLuteal: '#8fae8b' }).ringLuteal).toBe('#e5e7eb')
  })

  it('uses the shipped calendar defaults', () => {
    expect(DEFAULT_CALENDAR_STYLE.period).toBe('#f2318e')
    expect(DEFAULT_CALENDAR_STYLE.predictedBg).toBe('#fbc0dc')
    expect(DEFAULT_CALENDAR_STYLE.fertile).toBe('#9ad6f2')
    expect(DEFAULT_CALENDAR_STYLE.ovulation).toBe('#4bb7e8')
    expect(DEFAULT_CALENDAR_STYLE.trendFertile).toBe('#9ad6f2')
    expect(DEFAULT_CALENDAR_STYLE.trendOvulation).toBe('#4bb7e8')
  })

  it('migrates legacy shipped defaults to the new defaults', () => {
    expect(sanitizeCalendarStyle({ period: '#f2318c' }).period).toBe('#f2318e')
    expect(sanitizeCalendarStyle({ period: '#F2318C' }).period).toBe('#f2318e')
    expect(sanitizeCalendarStyle({ fertile: '#99d6f2' }).fertile).toBe('#9ad6f2')
    expect(sanitizeCalendarStyle({ trendFertile: '#99d6f2' }).trendFertile).toBe('#9ad6f2')
    expect(sanitizeCalendarStyle({ ovulation: '#9ca3af' }).ovulation).toBe('#4bb7e8')
    expect(sanitizeCalendarStyle({ trendOvulation: '#4bb5e5' }).trendOvulation).toBe('#4bb7e8')
    // Explicit custom picks survive.
    expect(sanitizeCalendarStyle({ period: '#123456' }).period).toBe('#123456')
    expect(sanitizeCalendarStyle({ ovulation: '#82ccef' }).ovulation).toBe('#82ccef')
  })

  it('migrates the predicted outline setting to a predicted background', () => {
    // Legacy outline picked by the user becomes the background fill.
    expect(
      sanitizeCalendarStyle({ predicted: '#3366ff' } as unknown as Partial<CalendarStyle>).predictedBg,
    ).toBe('#3366ff')
    expect(
      sanitizeCalendarStyle({ predicted: '#abc' } as unknown as Partial<CalendarStyle>).predictedBg,
    ).toBe('#aabbcc')
    // The old shipped outline default is not a real pick.
    expect(
      sanitizeCalendarStyle({ predicted: '#e89db9' } as unknown as Partial<CalendarStyle>).predictedBg,
    ).toBe('#fbc0dc')
    expect(
      sanitizeCalendarStyle({ predicted: '#E89DB9' } as unknown as Partial<CalendarStyle>).predictedBg,
    ).toBe('#fbc0dc')
    // An explicit predictedBg wins over the legacy key.
    expect(
      sanitizeCalendarStyle({ predicted: '#3366ff', predictedBg: '#00ff00' } as unknown as Partial<CalendarStyle>)
        .predictedBg,
    ).toBe('#00ff00')
  })

  it('monthTint uses light gray #eff0f2, not ovulation blue', () => {
    expect(DEFAULT_CALENDAR_STYLE.monthTint).toBe('#eff0f2')
    expect(DEFAULT_CALENDAR_STYLE.monthTint).not.toBe(DEFAULT_CALENDAR_STYLE.fertile)
    // Legacy blobs without the field inherit the light gray default.
    expect(sanitizeCalendarStyle({}).monthTint).toBe('#eff0f2')
    // Blobs that stored old colored/gray defaults migrate to light gray.
    expect(sanitizeCalendarStyle({ monthTint: '#dfe3e8' }).monthTint).toBe('#eff0f2')
    expect(sanitizeCalendarStyle({ monthTint: '#eef0f2' }).monthTint).toBe('#eff0f2')
    expect(sanitizeCalendarStyle({ monthTint: '#8ac9e6' }).monthTint).toBe('#eff0f2')
    expect(sanitizeCalendarStyle({ monthTint: '#5bbce8' }).monthTint).toBe('#eff0f2')
    expect(sanitizeCalendarStyle({ monthTint: '#EFF0F2' }).monthTint).toBe('#eff0f2')
  })
})