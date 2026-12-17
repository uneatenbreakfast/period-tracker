import type { CalendarStyle } from '../types'
import { cycleBarLayout, type CycleTrendRow } from '../lib/cycle'
import { mixHex } from '../lib/color'
import { DropGlyph, FlowerGlyph, GLYPH_CENTER, GLYPH_SIZE } from './StageGlyphs'

/** Shared stage glyphs (Summary tab icons) drawn in a 32-unit square box. */
export type GlyphKind = 'drop' | 'flower'

/** Stages icon: drop for period days, flower for ovulation. Shared by Trends and the cycle detail page. */
export function StageGlyph({
  kind,
  color,
  markColor,
  rimColor,
  filled = true,
  className,
  ...rest
}: {
  kind: GlyphKind
  color: string
  markColor?: string
  rimColor?: string
  /** Drop only: false draws the outline glyph, not a solid drop. */
  filled?: boolean
  className?: string
} & React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={`0 0 ${GLYPH_SIZE} ${GLYPH_SIZE}`} className={className} aria-hidden {...rest}>
      {kind === 'drop' ? (
        <DropGlyph cx={GLYPH_CENTER} cy={GLYPH_CENTER} color={color} filled={filled} rimColor={rimColor} />
      ) : (
        <FlowerGlyph center={GLYPH_CENTER} petalColor={color} markColor={markColor ?? color} />
      )}
    </svg>
  )
}

/** Filled circle badge with fixed white stage ink. Shared by the Trends stat tiles and the cycle detail rows. */
export function StageBadge({
  kind,
  color,
  markColor,
  size,
}: {
  kind: GlyphKind
  /** Badge fill: the user's period or ovulation colour. */
  color: string
  /** Flower only: centre mark, drawn in the badge fill so the white petals read on any pick. */
  markColor?: string
  /** 'stat' = h-9/w-9 badge + h-5/w-5 glyph (Trends tiles); 'row' = h-6/w-6 + h-3.5/w-3.5 (detail rows). */
  size: 'stat' | 'row'
}) {
  const box = size === 'stat' ? 'h-9 w-9' : 'h-6 w-6'
  const glyph = size === 'stat' ? 'h-5 w-5' : 'h-3.5 w-3.5'
  return (
    <span
      className={`flex ${box} items-center justify-center rounded-full`}
      style={{ backgroundColor: color }}
    >
      <StageGlyph kind={kind} color="#ffffff" markColor={markColor} className={glyph} />
    </span>
  )
}

/** Cycle calendar icon — the Summary tab calendar glyph. */
export function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  )
}

/** Fitbit-style cycle bar: period pill, fertile band, overlap band, drop + flower markers. */
export function CycleBar({
  row,
  style,
  maxLen,
}: {
  row: CycleTrendRow
  style: CalendarStyle
  maxLen: number
}) {
  const l = cycleBarLayout(row, maxLen)
  return (
    <div
      className="relative mt-2.5 h-[14px] rounded-full bg-[#e7ebee]"
      style={{ width: `${l.trackWidth * 100}%` }}
      data-testid={`cycle-bar-${row.start}`}
    >
      {l.showFertile && (
        <div
          className="absolute inset-y-0 rounded-full"
          style={{
            left: `${l.fertileStart * 100}%`,
            width: `${(l.fertileEnd - l.fertileStart) * 100}%`,
            backgroundColor: style.trendFertile,
          }}
          data-testid="cycle-bar-fertile"
        />
      )}
      <div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ width: `${l.periodEnd * 100}%`, backgroundColor: style.period }}
        data-testid="cycle-bar-period"
      />
      {l.showOverlap && (
        <div
          className="absolute inset-y-0 rounded-full"
          style={{
            left: `${l.overlapStart * 100}%`,
            width: `${(l.overlapEnd - l.overlapStart) * 100}%`,
            backgroundColor: mixHex(style.period, style.trendFertile, 0.5),
          }}
          data-testid="cycle-bar-overlap"
        />
      )}
      {/* White drop with the user's period rim so it stays legible on pale period picks. */}
      <StageGlyph
        kind="drop"
        color="#ffffff"
        rimColor={style.period}
        className="absolute left-[7px] top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2"
        aria-label="Period start"
      />
      {l.showFertile && (
        <span
          className="absolute top-1/2 z-10 flex h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
          style={{ right: `${(1 - l.fertileEnd) * 100}%`, backgroundColor: style.trendOvulation }}
          data-testid="cycle-bar-ovulation-marker"
        >
          <StageGlyph
            kind="flower"
            color="#ffffff"
            markColor={style.trendOvulation}
            className="h-2.5 w-2.5"
            aria-label="Ovulation day"
          />
        </span>
      )}
    </div>
  )
}
