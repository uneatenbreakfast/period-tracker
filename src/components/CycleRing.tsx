import type { ReactNode } from 'react'
import type { CycleDayInfo } from '../lib/cycle'

// One cycle progress ring shared by the Menstrual health card (all four phases)
// and the Summary stage card (period + ovulation). Callers pick the arcs, their
// colors, the gap and the stroke; the track is fixed chrome (RING_TRACK_COLOR)
// and the geometry plus the today dot stay in one place.

/** Fixed ring track (chrome). Not a phase color — user color picks drive arcs only. */
export const RING_TRACK_COLOR = '#f2e7e3'

export const RING_SIZE = 120
export const RING_CENTER = RING_SIZE / 2
export const RING_RADIUS = 46
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

/** Drop glyph path, drawn inside a 24x24 box. */
export const DROP_PATH = 'M12 2c.5 4.5 5.5 8.5 5.5 13a5.5 5.5 0 0 1-11 0C6.5 10.5 11.5 6.5 12 2z'
/** Bounding box of DROP_PATH in its own units (x, y, width, height). */
export const DROP_BBOX = { x: 6.5, y: 2, width: 11, height: 18.5 }

export interface CycleRingArc {
  key: string
  /** Half-open day range [start, end) within the cycle. */
  start: number
  end: number
  color: string
}

interface CycleRingProps {
  info: CycleDayInfo | null
  arcs: CycleRingArc[]
  trackColor: string
  /** Gap between arcs, in path units. */
  gap?: number
  stroke?: number
  /** Tailwind square size classes for the svg. */
  sizeClass?: string
  /** Accessible name of the svg. */
  label: string
  /** Optional marks drawn in the 0..RING_SIZE viewBox, under the today dot. */
  children?: ReactNode
}

export default function CycleRing({
  info,
  arcs,
  trackColor,
  gap = 2.5,
  stroke = 10,
  sizeClass = 'h-28 w-28',
  label,
  children,
}: CycleRingProps) {
  const total = info?.cycleLength ?? 1
  const day = info?.dayInCycle
  const angle = day !== undefined ? (day / total) * 2 * Math.PI - Math.PI / 2 : null

  return (
    <svg viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className={`${sizeClass} shrink-0`} aria-label={label}>
      <circle cx={RING_CENTER} cy={RING_CENTER} r={RING_RADIUS} fill="none" stroke={trackColor} strokeWidth={stroke} />
      {arcs.map((a) => {
        const frac = Math.max(a.end - a.start, 0) / total
        const dash = Math.max(frac * CIRCUMFERENCE - gap, 0)
        if (dash <= 0) return null
        const offset = (a.start / total) * CIRCUMFERENCE
        return (
          <circle
            key={a.key}
            cx={RING_CENTER}
            cy={RING_CENTER}
            r={RING_RADIUS}
            fill="none"
            stroke={a.color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
          />
        )
      })}
      {children}
      {angle !== null && (
        <circle
          cx={RING_CENTER + RING_RADIUS * Math.cos(angle)}
          cy={RING_CENTER + RING_RADIUS * Math.sin(angle)}
          r={5}
          fill="#57424e"
          stroke="#fff"
          strokeWidth={2}
        />
      )}
    </svg>
  )
}
