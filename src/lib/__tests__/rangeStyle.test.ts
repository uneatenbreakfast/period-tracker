import { describe, expect, it } from 'vitest'
import {
  cellFillClass,
  cellFillStyle,
  cellHighlightClass,
  cellHighlightStyle,
  cellLayoutClass,
  dragShape,
  fertileOverlapStyle,
  fertileRunStyle,
  isTintMonth,
  monthScoopClass,
  ovulationSelectionRingColor,
  runShape,
  SELECTION_RING_PLAIN,
  selectionRingColor,
  TINT_RADIUS_PX,
} from '../rangeStyle'
import { DEFAULT_CALENDAR_STYLE } from '../settings'
import { darken } from '../color'

describe('month tint corner scale', () => {
  it('uses compact white corner cutouts', () => {
    expect(TINT_RADIUS_PX).toBe(8)
  })
})

describe('isTintMonth', () => {
  it('tints even months — August (the reported break) included', () => {
    expect(isTintMonth('2026-02')).toBe(true)
    expect(isTintMonth('2026-04')).toBe(true)
    expect(isTintMonth('2026-06')).toBe(true)
    expect(isTintMonth('2026-08')).toBe(true)
    expect(isTintMonth('2026-10')).toBe(true)
    expect(isTintMonth('2026-12')).toBe(true)
  })

  it('leaves odd months plain', () => {
    expect(isTintMonth('2026-01')).toBe(false)
    expect(isTintMonth('2026-03')).toBe(false)
    expect(isTintMonth('2026-05')).toBe(false)
    expect(isTintMonth('2026-07')).toBe(false)
    expect(isTintMonth('2026-09')).toBe(false)
    expect(isTintMonth('2026-11')).toBe(false)
  })

  it('reads the month slot from an ISO date or a YYYY-MM key', () => {
    // Full ISO date string: Calendar passes cell.iso; monthKey is slice(0,7).
    expect(isTintMonth('2026-08-15')).toBe(true)
    expect(isTintMonth('2026-08')).toBe(true)
  })
})

describe('runShape', () => {
  const flowDays = new Set(['2025-07-15', '2025-07-16', '2025-07-17', '2025-07-18'])
  const hasFlow = (iso: string) => flowDays.has(iso)

  it('single day run', () => {
    expect(runShape('2025-07-20', hasFlow)).toBeNull()
    expect(runShape('2025-07-15', (i) => i === '2025-07-15')).toBe('single')
  })

  it('start of run', () => {
    expect(runShape('2025-07-15', hasFlow)).toBe('start')
  })

  it('middle of run', () => {
    expect(runShape('2025-07-16', hasFlow)).toBe('middle')
    expect(runShape('2025-07-17', hasFlow)).toBe('middle')
  })

  it('end of run', () => {
    expect(runShape('2025-07-18', hasFlow)).toBe('end')
  })

  it('cross-month run', () => {
    const crossFlow = new Set(['2025-07-30', '2025-07-31', '2025-08-01', '2025-08-02'])
    const crossHas = (iso: string) => crossFlow.has(iso)
    expect(runShape('2025-07-30', crossHas)).toBe('start')
    expect(runShape('2025-07-31', crossHas)).toBe('middle')
    expect(runShape('2025-08-01', crossHas)).toBe('middle')
    expect(runShape('2025-08-02', crossHas)).toBe('end')
  })
})

describe('dragShape', () => {
  it('single day range', () => {
    expect(dragShape('2025-07-15', '2025-07-15', '2025-07-15')).toBe('single')
  })

  it('start of range', () => {
    expect(dragShape('2025-07-15', '2025-07-15', '2025-07-18')).toBe('start')
  })

  it('middle of range', () => {
    expect(dragShape('2025-07-16', '2025-07-15', '2025-07-18')).toBe('middle')
  })

  it('end of range', () => {
    expect(dragShape('2025-07-18', '2025-07-15', '2025-07-18')).toBe('end')
  })

  it('reversed range (from > to)', () => {
    expect(dragShape('2025-07-15', '2025-07-18', '2025-07-15')).toBe('start')
    expect(dragShape('2025-07-18', '2025-07-18', '2025-07-15')).toBe('end')
  })

  it('outside range', () => {
    expect(dragShape('2025-07-10', '2025-07-15', '2025-07-18')).toBeNull()
    expect(dragShape('2025-07-20', '2025-07-15', '2025-07-18')).toBeNull()
  })
})

describe('monthScoopClass', () => {
  it('self-tinted returns empty', () => {
    expect(monthScoopClass(true, true, true)).toBe('')
  })

  it('tl scoop: left+top tinted', () => {
    expect(monthScoopClass(false, true, true)).toBe('tl')
  })

  it('br scoop: right+bottom tinted', () => {
    expect(monthScoopClass(false, false, false, true, true)).toBe('br')
  })

  it('no tinted neighbors returns empty', () => {
    expect(monthScoopClass(false, false, false)).toBe('')
  })

  it('only left tinted returns empty', () => {
    expect(monthScoopClass(false, true, false)).toBe('')
  })

  it('only top tinted returns empty', () => {
    expect(monthScoopClass(false, false, true)).toBe('')
  })

  it('only right tinted returns empty', () => {
    expect(monthScoopClass(false, false, false, true, false)).toBe('')
  })

  it('only bottom tinted returns empty', () => {
    expect(monthScoopClass(false, false, false, false, true)).toBe('')
  })
})


// Month backgrounds are now rendered as unified SVG shapes behind the grid.
// cellLayoutClass and cellFillClass no longer handle tint/scoop per-cell.
describe('cellHighlightClass', () => {
  it('keeps vertical margin while connected days touch side-to-side', () => {
    expect(cellHighlightClass('single')).toBe('absolute inset-y-[8px] left-[10px] right-[10px] rounded-full')
    expect(cellHighlightClass('start')).toBe('absolute inset-y-[8px] left-0 w-full rounded-l-full rounded-r-none')
    expect(cellHighlightClass('middle')).toBe('absolute inset-y-[8px] left-0 right-0 rounded-none')
    expect(cellHighlightClass('end')).toBe('absolute inset-y-[8px] right-0 w-full rounded-r-full rounded-l-none')
  })


  it('predicted ranges use plain strip geometry, no dashed border', () => {
    expect(cellHighlightClass('single', 'predicted')).toBe(cellHighlightClass('single'))
    expect(cellHighlightClass('start', 'predicted')).toBe(cellHighlightClass('start'))
    expect(cellHighlightClass('middle', 'predicted')).not.toContain('border')
    expect(cellHighlightClass('end', 'predicted')).not.toContain('border')
  })
})

describe('cellHighlightStyle', () => {
  it('keeps rounded caps on range overlays', () => {
    expect(cellHighlightStyle('start')).toEqual({ borderRadius: '9999px 0 0 9999px' })
    expect(cellHighlightStyle('middle')).toEqual({ borderRadius: 0 })
    expect(cellHighlightStyle('end')).toEqual({ borderRadius: '0 9999px 9999px 0' })
  })
})

describe('cellLayoutClass', () => {
  it('capsule strip geometry (rounded caps)', () => {
    expect(cellLayoutClass('start')).toBe('w-full rounded-l-full rounded-r-none')
    expect(cellLayoutClass('middle')).toBe('w-full rounded-none')
    expect(cellLayoutClass('end')).toBe('w-full rounded-r-full rounded-l-none')
  })

  it('a lone day keeps its circle', () => {
    expect(cellLayoutClass('single')).toBe('mx-auto w-full max-w-11 rounded-full')
  })

  it('unshaped cells get centered circle', () => {
    expect(cellLayoutClass(null)).toBe('mx-auto w-full max-w-11 rounded-full')
  })
})

describe('cellFillClass', () => {
  it('tinted months: shaped cells are transparent (SVG bg shows through)', () => {
    expect(cellFillClass('start', false, false, true)).toBe('font-bold text-white')
    expect(cellFillClass('end', false, false, true)).toBe('font-bold text-white')
    expect(cellFillClass('middle', false, false, true)).toBe('font-bold text-white')
    expect(cellFillClass('single', false, false, true)).toBe('font-bold text-white')
  })

  it('untinted months: shaped period cells keep white text (fill moved to style)', () => {
    expect(cellFillClass('start', false, false, false)).toBe('font-bold text-white')
    expect(cellFillClass('end', false, false, false)).toBe('font-bold text-white')
    expect(cellFillClass('middle', false, false, false)).toBe('font-bold text-white')
    expect(cellFillClass('single', false, false, false)).toBe('font-bold text-white')
  })

  it('fertile window: no color utilities (they moved to cellFillStyle)', () => {
    expect(cellFillClass(null, true, false, false)).toBe('font-semibold')
    expect(cellFillClass(null, true, false, true)).toBe('font-semibold')
  })


  it('predicted days: dotted border geometry only, no black color classes', () => {
    expect(cellFillClass(null, false, true, true)).toBe('')
    expect(cellFillClass(null, false, true, false)).toBe('')
  })

  it('predicted shaped strip: no duplicate button outline or fill', () => {
    // Shaped predicted cells must NOT carry a background fill.
    for (const shape of ['start', 'middle', 'end', 'single'] as const) {
      const cls = cellFillClass(shape, false, true, true, 'predicted')
      expect(cls).not.toContain('border')
      expect(cls).not.toContain('bg-')
      expect(cls).not.toContain('rose')

    }

  })

  it('unshaped, non-fertile, non-predicted, non-safe cells are transparent', () => {
    expect(cellFillClass(null, false, false, true)).toBe('')
    expect(cellFillClass(null, false, false, false)).toBe('')
  })

  it('period fill wins over fertile/predicted/safe markers', () => {
    expect(cellFillClass('middle', true, true, false)).toBe('font-bold text-white')
    expect(cellFillClass('middle', false, true, false)).toBe('font-bold text-white')
  })
})

describe('cellFillStyle', () => {
  const style = DEFAULT_CALENDAR_STYLE

  it('period shape on untinted month: solid period fill, no text color', () => {
    expect(cellFillStyle('start', false, false, false, style)).toEqual({
      backgroundColor: '#f2318e',
    })
  })

  it('period shape on tinted month: transparent (Calendar paints child overlay)', () => {
    expect(cellFillStyle('middle', false, false, true, style)).toEqual({})
  })

  it('fertile: fill + darkened text shade', () => {
    expect(cellFillStyle(null, true, false, false, style)).toEqual({
      backgroundColor: '#9ad6f2',
      color: '#597c8c',
    })
    expect(cellFillStyle('start', false, false, true, style, 'fertile')).toEqual({
      backgroundColor: '#9ad6f2',
      color: '#597c8c',
    })
  })


  it('predicted: solid predicted background fill + darkened text', () => {
    expect(cellFillStyle(null, false, true, true, style)).toEqual({
      backgroundColor: '#fbc0dc',
      color: '#926f80',
    })
    expect(cellFillStyle('middle', false, true, true, style, 'predicted')).toEqual({
      backgroundColor: '#fbc0dc',
      color: '#926f80',
    })
  })

  it('derives predicted fill from the predicted background, not the period color', () => {
    const custom = { ...style, period: '#123456', predictedBg: '#00ff00' }
    expect(cellFillStyle(null, false, true, false, custom)).toEqual({
      backgroundColor: '#00ff00',
      color: darken('#00ff00', 0.42),
    })
  })

  it('custom colors flow through (user-picked)', () => {
    const custom = {
      ...DEFAULT_CALENDAR_STYLE,
      period: '#123456',
      predictedBg: '#abcdef',
      fertile: '#0f0f0f',
      ovulation: '#112233',
    }
    expect(cellFillStyle('single', false, false, false, custom)).toEqual({
      backgroundColor: '#123456',
    })
    expect(cellFillStyle(null, false, true, false, custom)).toEqual({
      backgroundColor: '#abcdef',
      color: darken('#abcdef', 0.42),
    })
    expect(cellFillStyle(null, true, false, false, custom)).toEqual({
      backgroundColor: '#0f0f0f',
      color: darken('#0f0f0f', 0.42),
    })

  })

  it('unmarked cells get no styles', () => {
    expect(cellFillStyle(null, false, false, true, style)).toEqual({})
    expect(cellFillStyle(null, false, false, false, style)).toEqual({})
  })

describe('selectionRingColor', () => {
  const style = DEFAULT_CALENDAR_STYLE

  it('static rose ring on unshaped cells — same-size marker, no fill to invert', () => {
    expect(selectionRingColor(null, undefined, style)).toBe(SELECTION_RING_PLAIN)
    expect(selectionRingColor(null, 'period', style)).toBe(SELECTION_RING_PLAIN)
  })

  it('white ring on the default dark period fill (inverted vs highlight)', () => {
    expect(selectionRingColor('single', 'period', style)).toBe('#ffffff')
    expect(selectionRingColor('start', 'period', style)).toBe('#ffffff')
    expect(selectionRingColor('middle', 'period', style)).toBe('#ffffff')
    expect(selectionRingColor('end', 'period', style)).toBe('#ffffff')
  })

  it('drag-preview cells (origin undefined) use the period fill contrast', () => {
    expect(selectionRingColor('middle', undefined, style)).toBe('#ffffff')
  })

  it('darkened ring on light fertile/safe fills (never white-on-white)', () => {
    expect(selectionRingColor('middle', 'fertile', style)).toBe('#3b515c')

  })

  it('inverted ring on the solid predicted fill', () => {
    expect(selectionRingColor('middle', 'predicted', style)).toBe('#5f4954')
    expect(selectionRingColor('start', 'predicted', style)).toBe('#5f4954')
  })

  it('follows a user-picked light period color (inverts to a dark ring)', () => {
    const custom = { ...style, period: '#ffe0ec' }
    expect(selectionRingColor('middle', 'period', custom)).not.toBe('#ffffff')
    const dark = { ...style, period: '#123456' }
    expect(selectionRingColor('middle', 'period', dark)).toBe('#ffffff')
  })
})

describe('ovulationSelectionRingColor', () => {
  const style = DEFAULT_CALENDAR_STYLE

  it('inverts against the default light-blue ovulation fill (dark ring, not the fill)', () => {
    const ring = ovulationSelectionRingColor(style)
    expect(ring).not.toBe(style.ovulation)
    expect(ring).not.toBe('#ffffff')
  })

  it('white ring on a dark ovulation fill', () => {
    expect(ovulationSelectionRingColor({ ...style, ovulation: '#123456' })).toBe('#ffffff')
  })
})

describe('fertileRunStyle', () => {
  it('fades in at the run start (transparent → solid, no cap radius)', () => {
    expect(fertileRunStyle('start', '#99d6f2')).toEqual({
      backgroundImage:
        'linear-gradient(to right, rgba(153, 214, 242, 0) 0%, rgba(153, 214, 242, 1) 100%)',
      borderRadius: 0,
    })
  })

  it('fades out at the run end (solid → transparent)', () => {
    expect(fertileRunStyle('end', '#99d6f2')).toEqual({
      backgroundImage:
        'linear-gradient(to right, rgba(153, 214, 242, 1) 0%, rgba(153, 214, 242, 0) 100%)',
      borderRadius: 0,
    })
  })

  it('fades both ends for a one-day fertile run', () => {
    expect(fertileRunStyle('single', '#00aa00')).toEqual({
      backgroundImage:
        'linear-gradient(to right, rgba(0, 170, 0, 0) 0%, rgba(0, 170, 0, 1) 50%, rgba(0, 170, 0, 0) 100%)',
      borderRadius: 0,
    })
  })

  it('interior fertile days stay a solid square strip', () => {
    expect(fertileRunStyle('middle', '#99d6f2')).toEqual({
      backgroundColor: '#99d6f2',
      borderRadius: 0,
    })
  })
})

describe('fertileOverlapStyle', () => {
  it('keeps the fertile fade gradient and multiplies it over the period strip', () => {
    expect(fertileOverlapStyle('start', '#99d6f2')).toEqual({
      backgroundImage:
        'linear-gradient(to right, rgba(153, 214, 242, 0) 0%, rgba(153, 214, 242, 1) 100%)',
      borderRadius: 0,
      mixBlendMode: 'multiply',
    })
  })

  it('fades the overlap edge on the fertile run end too', () => {
    expect(fertileOverlapStyle('end', '#99d6f2')).toEqual({
      backgroundImage:
        'linear-gradient(to right, rgba(153, 214, 242, 1) 0%, rgba(153, 214, 242, 0) 100%)',
      borderRadius: 0,
      mixBlendMode: 'multiply',
    })
  })

  it('blends a solid interior overlap day with multiply', () => {
    expect(fertileOverlapStyle('middle', '#99d6f2')).toEqual({
      backgroundColor: '#99d6f2',
      borderRadius: 0,
      mixBlendMode: 'multiply',
    })
  })
})

})
