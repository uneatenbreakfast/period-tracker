import { DROP_BBOX, DROP_PATH } from './CycleRing'

// Shared stage glyphs: the drop (period) and the five-petal flower
// (fertile / ovulation). One geometry source for the Summary stage ring and
// the Trends cycle bars, so both screens draw the same icons.

/** Flower glyph geometry: five petals on a circle around the glyph centre. */
export const PETAL_ORBIT = 7
export const PETAL_RADIUS = 6.5
export const PETAL_ANGLES = [0, 72, 144, 216, 288]
/** Outline stroke of the unfilled drop, in drop glyph units. */
export const DROP_OUTLINE_STROKE = 1.7
/** Square glyph box (glyph units) that holds either glyph, centred on GLYPH_CENTER. */
export const GLYPH_SIZE = 32
export const GLYPH_CENTER = GLYPH_SIZE / 2

/** Glyph bounding box around a centre. */
export interface GlyphBox {
  centerX: number
  centerY: number
  width: number
  height: number
}

/** Bounding box of the flower glyph (petal box) drawn around `center`. */
export function flowerBBox(center: number): GlyphBox {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const deg of PETAL_ANGLES) {
    const a = (deg * Math.PI) / 180
    const cx = center + PETAL_ORBIT * Math.sin(a)
    const cy = center - PETAL_ORBIT * Math.cos(a)
    minX = Math.min(minX, cx - PETAL_RADIUS)
    maxX = Math.max(maxX, cx + PETAL_RADIUS)
    minY = Math.min(minY, cy - PETAL_RADIUS)
    maxY = Math.max(maxY, cy + PETAL_RADIUS)
  }
  return {
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    width: maxX - minX,
    height: maxY - minY,
  }
}

/** Flower glyph height in glyph units — the drop matches it. */
const FLOWER_HEIGHT = flowerBBox(0).height
const DROP_SCALE = FLOWER_HEIGHT / DROP_BBOX.height

export function Petals({ center, fill }: { center: number; fill: string }) {
  return (
    <>
      {PETAL_ANGLES.map((deg) => (
        <circle
          key={deg}
          cx={center}
          cy={center - PETAL_ORBIT}
          r={PETAL_RADIUS}
          fill={fill}
          transform={`rotate(${deg} ${center} ${center})`}
        />
      ))}
    </>
  )
}

export function FlowerGlyph({
  center,
  petalColor,
  markColor,
}: {
  center: number
  petalColor: string
  markColor: string
}) {
  return (
    <>
      <Petals center={center} fill={petalColor} />
      <circle cx={center} cy={center} r={4.5} fill="#ffffff" />
      <circle cx={center} cy={center} r={3} fill={markColor} />
    </>
  )
}

/** Drop glyph scaled to the flower's height, centred on (cx, cy). */
export function DropGlyph({
  cx,
  cy,
  color,
  filled,
  rimColor,
}: {
  cx: number
  cy: number
  color: string
  filled: boolean
  /** Optional rim stroke around a filled drop (e.g. period colour on a white fill). */
  rimColor?: string
}) {
  const x = cx - (DROP_BBOX.x + DROP_BBOX.width / 2) * DROP_SCALE
  const y = cy - (DROP_BBOX.y + DROP_BBOX.height / 2) * DROP_SCALE
  const rim = filled ? rimColor : undefined
  return (
    <g transform={`translate(${x} ${y}) scale(${DROP_SCALE})`}>
      <path
        d={DROP_PATH}
        fill={filled ? color : 'none'}
        stroke={rim ?? (filled ? 'none' : color)}
        strokeWidth={rim || !filled ? DROP_OUTLINE_STROKE : undefined}
        strokeLinejoin="round"
      />
    </g>
  )
}
