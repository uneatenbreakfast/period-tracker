// One home for the phase-to-ring-colour rule. Both ring cards read it: the
// Menstrual health ring (all four phases) and the Summary stage ring (period +
// ovulation only). Callers pass the palette the ring shows.

import type { CalendarStyle } from '../types'
import type { CyclePhase } from './cycle'

/**
 * Which user-pickable palette a ring phase reads from:
 * - 'phases': the four health-ring strokes (BLOOM-0023).
 * - 'stage': the calendar colours the stage ring mirrors (period + fertile).
 */
export type RingPalette = 'phases' | 'stage'

/** The user-pickable colour of one cycle phase for the chosen ring palette. */
export function ringPhaseColor(phase: CyclePhase, style: CalendarStyle, palette: RingPalette): string {
  switch (phase) {
    case 'period':
      return style.period
    case 'follicular':
      return style.ringFollicular
    case 'ovulation':
      return palette === 'stage' ? style.fertile : style.ringOvulation
    case 'luteal':
      return style.ringLuteal
  }
}
