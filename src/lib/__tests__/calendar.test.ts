import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const source = fs.readFileSync(path.resolve(__dirname, '../../components/Calendar.tsx'), 'utf8')
const rangeStyleSource = fs.readFileSync(path.resolve(__dirname, '../rangeStyle.ts'), 'utf8')
const appSource = fs.readFileSync(path.resolve(__dirname, '../../App.tsx'), 'utf8')

describe('calendar ovulation marker', () => {
  it('does not render a separate ovulation marker dot', () => {
    expect(source).not.toContain('calendar-ovulation-icon')
    expect(source).not.toContain('function OvulationMarker')
    expect(source).not.toContain('right-0.5 top-0.5 z-20')
  })

  it('renders ovulation days as filled darker-blue circles, ringed when selected', () => {
    expect(source).toContain("m-auto h-[1.875rem] w-[1.875rem] rounded-full ${ovulationRingColor ? '' : 'border-2'} ${selectionBorderColor ? 'border-2' : ''}")
    expect(source).toContain('backgroundColor: ovulationRingColor')
    expect(source).not.toContain('style={{ borderColor: ovulationRingColor ?? selRingColor! }}')
    // A selected ovulation day keeps its fill and adds the same selection
    // ring geometry every other selected day uses, inverted against that fill.
    expect(source).toContain('const selectionBorderColor = ovulationRingColor')
    expect(source).toContain('ovulationSelectionRingColor(calStyle)')
    expect(source).toContain('borderColor: selectionBorderColor')
    expect(source).toContain("data-selection-ring={selectionBorderColor ? 'true' : undefined}")
  })

  it('renders the ovulation day number in white', () => {
    expect(source).toContain("style={isOvulation ? { color: '#fff' } : undefined}")
  })

  it('uses the ovulation background setting for the ovulation circle', () => {
    expect(source).toContain('const ovulationRingColor = isOvulation ? calStyle.ovulation : null')
    // Strip fill and text shade are derived in cellFillStyle (rangeStyle), so
    // Calendar must not derive its own shade.
    expect(source).toContain('cellFillStyle(shape, false, false, false, calStyle, shapeOrigin)')
    expect(source).not.toContain('darken(')
    expect(source).not.toContain('saturate(')
    expect(source).not.toContain('desaturate(')
  })

  it('fades the fertile/ovulation strip ends instead of using rounded caps', () => {
    expect(source).toContain('fertileRunStyle')
    expect(rangeStyleSource).toContain("linear-gradient(to right, ${clear} 0%, ${solid} 100%)")
  })

  it('blends the fertile strip over the period strip on overlap days', () => {
    expect(source).toContain("shapeOrigin === 'period' && fertileShape")
    expect(source).toContain('fertileOverlapStyle(fertileShape, calStyle.fertile)')
    expect(rangeStyleSource).toContain("mixBlendMode: 'multiply'")
  })

  it('renders today as the same selection circle used by selected days', () => {
    expect(source).toContain('const selRingColor = isSelected || isToday')
    expect(source).toContain('{isToday && !isSelected ? (')
    expect(source).toContain('h-8 w-8 rounded-full border-2')
    expect(source).not.toContain('bottom-1 left-1/2 z-10 h-1 w-1')
  })

  it('shows TODAY above the circle without shifting day-number alignment', () => {
    expect(source).toContain('TODAY')
    expect(source).not.toContain("{isToday && <span className=\"text-[9px] font-extrabold leading-none text-gray-800\">Today</span>}")
    expect(source).toContain('pointer-events-none absolute left-1/2 -top-0.5 z-10 -translate-x-1/2 text-[9px] font-extrabold leading-none ${TODAY_ACCENT_CLASS}')
    expect(source).toContain('className="relative z-10 flex items-center justify-center"')
    expect(source).toContain('<span>{Number(cell.iso.slice(8))}</span>')
  })

  it('renders note dot for explicitly saved notes, including an empty note after chip changes', () => {
    expect(source).toContain('data-testid="calendar-note-dot"')
    expect(source).toContain('absolute bottom-3 left-1/2 z-20 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-current')
    expect(source).toContain('`currentColor` follows cell text contrast on every fill.')
    expect(source).toContain("{entry?.notes !== undefined ? (")
    expect(source).not.toContain('NoteIcon')
  })

  it('prompts to save chip-only changes before closing the day sheet', () => {
    const sheetSource = fs.readFileSync(path.resolve(__dirname, '../../components/DaySheet.tsx'), 'utf8')
    expect(sheetSource).toContain('Save notes before leaving this day?')
    expect(sheetSource).toContain('onToggleFlow(f.value)')
    expect(sheetSource).toContain('onToggleSymptom(s.key)')
    expect(sheetSource).toContain('onSaveNotes(notes.trim())')
  })

  it('saves an explicit empty note so chip changes get a calendar dot', () => {
    expect(appSource).toContain('onSaveNotes={saveNotes}')
    expect(appSource).toContain('notes: notes.trim()')
  })

  it('does not render a calendar legend', () => {
    expect(source).not.toContain('data-testid="calendar-legend"')
    expect(source).not.toContain('data-legend=')
    expect(source).not.toContain('showLegend')
  })

  it('the infinite-future diagnostic probes only markup the calendar still renders', () => {
    const diag = fs.readFileSync(path.resolve(__dirname, '../../../verify-inf-future.cjs'), 'utf8')
    // No legend exists, so a legend probe would report a permanent false state.
    expect(diag).not.toContain('data-legend')
    expect(diag).not.toContain('results.legend')
    // Predicted days draw the solid fill on the inset strip span, not on the
    // day button, so the count must read the descendant.
    expect(diag).toContain('b.querySelector(\'[data-origin="predicted"]\')')
    expect(diag).not.toContain("b.className.includes('border-dashed')")
    // No dashed outline exists any more, so no probe may still look for it.
    expect(diag).not.toContain('border-dashed')
    expect(diag).not.toContain('totalDashedCells')
  })

  it('shows current day of cycle below the calendar grid', () => {
    expect(source).toContain("import { cycleDayLabel, forecastWindow, historicalEstimates } from '../lib/cycle'")
    expect(source).toContain('data-testid="calendar-cycle-day"')
    expect(source).toContain('data-testid="calendar-cycle-date"')
    expect(source).toContain("const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })")
    expect(source).toContain('const year = date.getFullYear()')
    expect(source).toContain('return `${weekday}, ${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${year}`')
    expect(source).toContain('const displayedDate = selectedDate ?? today')
    expect(source).toContain('cycleDayLabel(snap.entries, displayedDate, snap.settings)')
    expect(source).toContain('{fmtDay(displayedDate)}')
    expect(source).toContain('<div className="border-t border-gray-200 pt-3">')
    expect(source).not.toContain('<div className="mt-3 border-t border-gray-200 pt-3">')
    expect(source).toContain('className="flex flex-col items-start gap-0.5 px-4 text-left text-sm font-bold text-ink-soft"')
    expect(source).not.toContain('className="flex items-center justify-center gap-2 px-4 text-center text-sm font-bold text-ink-soft"')
    expect(source).not.toContain('<span aria-hidden="true">·</span>')
    expect(source).toContain('data-testid="calendar-cycle-date"')
    expect(source).not.toContain('border-t border-rose-100')
    expect(source).toContain("? `Day ${cycleDay.day}`")
    expect(source).toContain("`Day ${cycleDay.day} of ${cycleDay.total}`")
  })

  it('links the calendar date colour to the day sheet date colour through one shared class', () => {
    const sheetSource = fs.readFileSync(path.resolve(__dirname, '../../components/DaySheet.tsx'), 'utf8')
    const summarySource = fs.readFileSync(
      path.resolve(__dirname, '../../components/DaySummary.tsx'),
      'utf8'
    )
    const uiSource = fs.readFileSync(path.resolve(__dirname, '../ui.ts'), 'utf8')
    const sharedValue = /export const DAY_DATE_TEXT_CLASS = '([^']+)'/.exec(uiSource)?.[1]
    expect(sharedValue).toMatch(/^text-/)
    const dateSpan = /data-testid="calendar-cycle-date"[^>]*className=\{[`"]([^`"]*)[`"]/.exec(source)?.[1]
    const sheetHeading = /<h2 className=\{[`"]([^`"]*)[`"]\}>\{title\}<\/h2>/.exec(sheetSource)?.[1]
    const summaryHeading = /<h2 className=\{[`"]([^`"]*)[`"]\}>\{title\}<\/h2>/.exec(summarySource)?.[1]
    expect(dateSpan).toBeTruthy()
    expect(sheetHeading).toBeTruthy()
    expect(summaryHeading).toBeTruthy()
    // Every heading must read the shared constant, not a typed copy of its value.
    expect(dateSpan).toContain('${DAY_DATE_TEXT_CLASS}')
    expect(sheetHeading).toContain('${DAY_DATE_TEXT_CLASS}')
    expect(summaryHeading).toContain('${DAY_DATE_TEXT_CLASS}')
    expect(dateSpan).not.toContain(sharedValue!)
    expect(sheetHeading).not.toContain(sharedValue!)
    expect(summaryHeading).not.toContain(sharedValue!)
    const colourTokens = (cls: string) =>
      cls
        .replace('${DAY_DATE_TEXT_CLASS}', sharedValue!)
        .split(/\s+/)
        .filter((token) => token.startsWith('text-') && token !== 'text-xl' && token !== 'text-lg')
    expect(colourTokens(dateSpan!)).toEqual(colourTokens(sheetHeading!))
    expect(colourTokens(dateSpan!)).toEqual(colourTokens(summaryHeading!))
    expect(colourTokens(dateSpan!)).toEqual([sharedValue])
  })

  it('renders the date text with semibold weight, not extra-bold', () => {
    const dateSpan = /data-testid="calendar-cycle-date"[^>]*className=\{?[`"]([^`"]*)[`"]/.exec(source)?.[1]
    expect(dateSpan).toBeTruthy()
    const tokens = dateSpan!.split(/\s+/)
    expect(tokens).toContain('font-semibold')
    expect(tokens).not.toContain('font-extrabold')
    expect(tokens).not.toContain('font-black')
  })

  it('rounds month-tint corners without sharp L-shaped wraps', () => {
    expect(source).toContain('calStyle.monthTint')
    expect(source).toContain('backgroundColor: calStyle.monthTint')
    expect(source).not.toContain('futureMonthBackground')
    expect(source).toContain('borderRadius: `${seg.tl ? TINT_RADIUS_PX')
    expect(source).not.toContain('tintCutsByRow')
    expect(source).not.toContain("borderRadius: cut.corner === 'tl'")
    expect(source).not.toContain("? '0 0 100% 0'")
    expect(rangeStyleSource).toContain('export const TINT_RADIUS_PX = 8')
  })

  it('uses extra-bold font for calendar weekday labels', () => {
    expect(source).toContain('text-center text-[11px] font-extrabold uppercase tracking-wider text-ink-soft')
  })

  it('adds a light shadow to the calendar weekday row', () => {
    expect(source).toContain('className="mb-1 bg-white px-4 pb-1.5 pt-3 shadow-[0_3px_8px_-4px_rgba(0,0,0,0.28)]"')
  })

  it('uses extra-bold dark-grey font for calendar month labels above aligned day numbers', () => {
    expect(source).toContain("text-[9px] font-extrabold uppercase leading-none tracking-wide text-gray-800")
    expect(source).toContain('pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2')
    expect(source).toContain('className="relative z-10 flex items-center justify-center"')
    expect(source).not.toContain('relative z-10 flex flex-col items-center justify-center gap-0.5')
  })

  it('shows the year after the January month heading', () => {
    expect(source).toContain(
      '{monthHeadingLabel(Number(cell.iso.slice(5, 7)), Number(cell.iso.slice(0, 4)))}'
    )
    expect(source).not.toContain('{MONTH_NAMES[Number(cell.iso.slice(5, 7)) - 1].slice(0, 3)}')
  })

  it('keeps the month heading on one line', () => {
    expect(source).toContain(
      'text-[9px] font-extrabold uppercase leading-none tracking-wide text-gray-800 whitespace-nowrap'
    )
  })

  it('fills predicted calendar days with the predicted background, no dashed outline', () => {
    expect(rangeStyleSource).not.toContain('border-dashed')
    expect(rangeStyleSource).toContain('backgroundColor: style.predictedBg')
    // The predicted strip fill is derived by cellFillStyle (single owner), so
    // the behavioural rangeStyle test covers the colour the user sees.
    expect(source).toContain('cellFillStyle(shape, false, false, false, calStyle, shapeOrigin)')
    expect(source).not.toContain('calStyle.predictedBg')
    expect(source).not.toContain('borderColor: calStyle.predicted')
    expect(source).not.toContain('predictedStripBorder')
  })

  it('removes calendar-only gap below view nav', () => {
    expect(appSource).toContain("tab === 'calendar' ? 'mb-0' : 'mb-5'")
  })

  it('places notes & mood button beneath calendar date summary', () => {
    expect(source).toContain('onOpenForm?: () => void')
    expect(source).toContain('{onOpenForm && (')
    expect(source).toContain('Open notes &amp; mood')
    expect(source).toContain('className="mx-4 mt-2 mb-3 w-[calc(100%-2rem)] rounded-full bg-rose-400 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-500"')
    expect(source).not.toContain('className="mx-4 mt-2 mb-3 w-[calc(100%-2rem)] rounded-full bg-rose-400 px-5 py-3 text-sm font-bold text-white shadow-[0_3px_10px_rgba(217,111,147,0.4)] transition-colors hover:bg-rose-500"')
    expect(source).toContain('data-testid="calendar-cycle-date"')
    expect(source.indexOf('data-testid="calendar-cycle-date"')).toBeLessThan(source.indexOf('Open notes &amp; mood'))
    expect(appSource).not.toContain("import DaySummary from './components/DaySummary'")
    expect(appSource).toContain('onOpenForm={() => {')
    expect(appSource).toContain('setFormDate(selectedDate)')
    expect(appSource).toContain('formDate && (')
    expect(appSource).toContain('<DaySheet')
  })
})
