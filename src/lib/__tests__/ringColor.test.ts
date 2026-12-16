import { describe, expect, it } from 'vitest'
import { ringPhaseColor } from '../ringColor'
import { DEFAULT_CALENDAR_STYLE } from '../settings'
import type { CalendarStyle } from '../../types'

const style: CalendarStyle = {
  ...DEFAULT_CALENDAR_STYLE,
  period: '#111111',
  fertile: '#222222',
  ringFollicular: '#333333',
  ringOvulation: '#444444',
  ringLuteal: '#555555',
}

describe('ringPhaseColor', () => {
  it('uses the four health-ring phase strokes for the phases palette', () => {
    expect(ringPhaseColor('period', style, 'phases')).toBe('#111111')
    expect(ringPhaseColor('follicular', style, 'phases')).toBe('#333333')
    expect(ringPhaseColor('ovulation', style, 'phases')).toBe('#444444')
    expect(ringPhaseColor('luteal', style, 'phases')).toBe('#555555')
  })

  it('uses the calendar colours for the stage palette', () => {
    expect(ringPhaseColor('period', style, 'stage')).toBe('#111111')
    expect(ringPhaseColor('ovulation', style, 'stage')).toBe('#222222')
  })
})
