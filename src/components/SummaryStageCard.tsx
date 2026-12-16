import { useMemo } from 'react'
import type { CalendarStyle, DayEntry, Settings } from '../types'
import type { CycleDayInfo } from '../lib/cycle'
import { stageDayLabel, stageDaysLabel, summaryStage } from '../lib/summaryStage'
import { ringPhaseColor } from '../lib/ringColor'
import CycleRing, {
  DROP_BBOX,
  DROP_PATH,
  RING_CENTER,
  RING_TRACK_COLOR,
  type CycleRingArc,
} from './CycleRing'

// Reference style: white rounded card, gray progress ring with pink period
// arc + blue fertile arc, dark today dot, centered icon (drop / flower),
// big day count, small caption.

const STROKE = 9
const SEGMENT_GAP = 4
/** Outline stroke of the unfilled drop, in drop glyph units. */
const DROP_OUTLINE_STROKE = 1.7
/** Icon lifted in the ring so the "Day N" label fits under it. */
const ICON_LIFT = 9
/** Flower glyph geometry: five petals on a circle above the ring centre. */
const PETAL_ORBIT = 7
const PETAL_RADIUS = 6.5
const PETAL_ANGLES = [0, 72, 144, 216, 288]
/** Baseline of the day label, in ring viewBox units (center is 60). */
const DAY_LABEL_Y = 84
const DAY_LABEL_SIZE = 12

interface BBox {
  centerX: number
  centerY: number
  width: number
  height: number
}

/** Bounding box of the flower glyph in ring viewBox units (no lift applied). */
function flowerBBox(): BBox {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const deg of PETAL_ANGLES) {
    const a = (deg * Math.PI) / 180
    const cx = RING_CENTER + PETAL_ORBIT * Math.sin(a)
    const cy = RING_CENTER - PETAL_ORBIT * Math.cos(a)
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

const FLOWER_BOX = flowerBBox()
/** Drop is scaled to the flower's height so both stage icons read the same size. */
const DROP_SCALE = FLOWER_BOX.height / DROP_BBOX.height

/** Period + ovulation arcs, colored from the user's calendar style. */
function stageArcs(info: CycleDayInfo | null, style: CalendarStyle): CycleRingArc[] {
  const arcs: CycleRingArc[] = []
  const period = info?.segments.find((s) => s.phase === 'period')
  if (period) arcs.push({ key: 'period', start: period.start, end: period.end, color: ringPhaseColor('period', style, 'stage') })
  const ovulation = info?.segments.find((s) => s.phase === 'ovulation')
  if (ovulation) {
    arcs.push({
      key: 'ovulation',
      start: ovulation.start,
      end: ovulation.end,
      color: ringPhaseColor('ovulation', style, 'stage'),
    })
  }
  return arcs
}

function Flower({ petalColor, markColor }: { petalColor: string; markColor: string }) {
  const petals = PETAL_ANGLES.map((deg) => (
    <circle
      key={deg}
      cx={RING_CENTER}
      cy={RING_CENTER - PETAL_ORBIT}
      r={PETAL_RADIUS}
      fill={petalColor}
      transform={`rotate(${deg} ${RING_CENTER} ${RING_CENTER})`}
    />
  ))
  return (
    <g aria-hidden transform={`translate(0 ${-ICON_LIFT})`}>
      {petals}
      <circle cx={RING_CENTER} cy={RING_CENTER} r={4.5} fill="#ffffff" />
      <circle cx={RING_CENTER} cy={RING_CENTER} r={3} fill={markColor} />
    </g>
  )
}

function Drop({ color, filled }: { color: string; filled: boolean }) {
  // Same height and visual centre as the flower glyph.
  const x = FLOWER_BOX.centerX - (DROP_BBOX.x + DROP_BBOX.width / 2) * DROP_SCALE
  const y = FLOWER_BOX.centerY - ICON_LIFT - (DROP_BBOX.y + DROP_BBOX.height / 2) * DROP_SCALE
  return (
    <g transform={`translate(${x} ${y}) scale(${DROP_SCALE})`} aria-hidden>
      <path
        d={DROP_PATH}
        fill={filled ? color : 'none'}
        stroke={filled ? 'none' : color}
        strokeWidth={filled ? undefined : DROP_OUTLINE_STROKE}
        strokeLinejoin="round"
      />
    </g>
  )
}

function DayLabel({ text }: { text: string }) {
  return (
    <text
      x={RING_CENTER}
      y={DAY_LABEL_Y}
      textAnchor="middle"
      fontSize={DAY_LABEL_SIZE}
      fontWeight={700}
      fill="#57424e"
    >
      {text}
    </text>
  )
}

interface StageRingProps {
  info: CycleDayInfo | null
  icon: 'none' | 'drop' | 'flower'
  /** Filled drop for a running period; outline drop in every other stage. */
  dropFilled: boolean
  style: CalendarStyle
  /** 1-based cycle day for the ring label; the model picks it (real elapsed day when late). */
  cycleDay: number | null
}

function StageRing({ info, icon, dropFilled, style, cycleDay }: StageRingProps) {
  const dayLabel = stageDayLabel(cycleDay)
  return (
    <CycleRing
      info={info}
      arcs={stageArcs(info, style)}
      trackColor={RING_TRACK_COLOR}
      stroke={STROKE}
      gap={SEGMENT_GAP}
      sizeClass="h-52 w-52"
      label="Cycle stage ring"
    >
      {icon === 'flower' && <Flower petalColor={style.fertile} markColor={style.trendOvulation} />}
      {icon === 'drop' && <Drop color={style.period} filled={dropFilled} />}
      {dayLabel && <DayLabel text={dayLabel} />}
    </CycleRing>
  )
}

interface SummaryStageCardProps {
  entries: DayEntry[]
  settings: Settings
  today: string
}

export default function SummaryStageCard({ entries, settings, today }: SummaryStageCardProps) {
  const stage = useMemo(() => summaryStage(entries, today, settings), [entries, today, settings])

  return (
    <section
      data-testid="summary-stage-card"
      data-stage={stage.state}
      className="flex flex-col items-center gap-4 rounded-3xl bg-white px-6 py-9 text-center shadow-[0_6px_24px_rgba(217,111,147,0.12)]"
    >
      <StageRing
        info={stage.info}
        icon={stage.icon}
        dropFilled={stage.state === 'period'}
        style={settings.style}
        cycleDay={stage.cycleDay}
      />
      <p className="text-2xl font-extrabold tracking-tight text-ink">{stageDaysLabel(stage.days)}</p>
      <p className="-mt-3 text-sm font-semibold text-ink-soft">{stage.caption}</p>
    </section>
  )
}
