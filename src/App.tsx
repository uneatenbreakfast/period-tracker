import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FlowLevel, Snapshot } from './types'
import Calendar from './components/Calendar'
import DaySheet from './components/DaySheet'
import HistoryCard from './components/HistoryCard'
import MenstrualHealthCard from './components/MenstrualHealthCard'
import SettingsCard from './components/SettingsCard'
import SummaryStageCard from './components/SummaryStageCard'
import TrendsCard from './components/TrendsCard'
import { todayISO } from './lib/dates'
import { predictNext } from './lib/cycle'
import { DEFAULT_FLOW } from './lib/symptoms'
import {
  FOLLOW_MAX_PX,
  TABS,
  Tab,
  followOffset,
  nextTab,
  prevTab,
  swipeDirection,
  tabDelta,
} from './lib/swipeTabs'
import {
  captureDeletedEntries,
  clearAllData,
  createLocalStorageAdapter,
  deleteRangeFlow,
  getEntry,
  loadSnapshot,
  parseSnapshot,
  removeEntry,
  replaceRangeFlow,
  commitRangeEdit,
  saveSnapshot,
  serializeSnapshot,
  upsertEntry,
  upsertReact,
} from './lib/storage'

const storage = createLocalStorageAdapter()

// One geometry for the header cog / close button. Both states must use these,
// so the red X can never grow or shrink against the cog it replaces.
export const HEADER_ICON_BUTTON = 'h-9 w-9'
export const HEADER_ICON_GLYPH = 'h-5 w-5'

// Injected at build time by vite.config.ts define — build counter from VERSION.
declare const __APP_VERSION__: number

export default function App() {
  const [snap, setSnap] = useState<Snapshot>(() => loadSnapshot(storage))
  const [selectedDate, setSelectedDate] = useState<string | null>(todayISO())
  // Notes & mood form (DaySheet) opened from the inline day summary. Separate
  // from `selectedDate` so the summary stays beneath the calendar while the
  // form logs input, and so summary + form never stack in the same mount.
  const [formDate, setFormDate] = useState<string | null>(null)
  const [unsavedNotes, setUnsavedNotes] = useState<{ date: string; notes: string } | null>(null)
  const [tab, setTab] = useState<Tab>('calendar')
  // Settings is a page, not a tab. The header cog opens it; the same button
  // closes it and returns to the tab that was showing before.
  const [settingsOpen, setSettingsOpen] = useState(false)
  const now = new Date()

  // ── Tab-navigation motion (design-eng: glide, follow, settle) ──────────
  // Sliding underline: absolutely-positioned pill that glides between tabs
  // instead of each tab's border fading in/out.
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null)
  const navRef = useRef<HTMLElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const enterAnimRef = useRef<Animation | null>(null)
  // Where the NEXT tab's content enters from (px). Set by the tab-change
  // initiator — click (±ENTER_SLIDE_PX by direction) or swipe end (finger's
  // clamped travel) — consumed by the [tab] layout effect.
  const pendingEnterRef = useRef<number | null>(null)

  const measureIndicator = useCallback(() => {
    const nav = navRef.current
    if (!nav) return
    const btn = nav.querySelector<HTMLElement>(`[data-tab="${tab}"]`)
    if (!btn) return
    setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth })
  }, [tab, settingsOpen])

  useLayoutEffect(() => {
    measureIndicator()
    const onResize = () => measureIndicator()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [measureIndicator])

  // Glide the incoming tab content in from its starting offset (WAAPI —
  // interruptible + GPU, no layout). Opacity starts where the finger left it.
  const animateMainFrom = (offset: number) => {
    const el = mainRef.current
    if (!el) return
    enterAnimRef.current?.cancel()
    enterAnimRef.current = el.animate(
      [
        { opacity: 1 - Math.min(Math.abs(offset) / 240, 0.55), transform: `translateX(${offset}px)` },
        { opacity: 1, transform: 'translateX(0px)' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' },
    )
  }

  // Release a mid-drag position back to rest (non-navigating swipe).
  const settleMain = () => {
    const el = mainRef.current
    if (!el) return
    const t = el.style.transform
    if (!t) return
    const o = el.style.opacity || '1'
    enterAnimRef.current?.cancel()
    enterAnimRef.current = el.animate(
      [
        { transform: t, opacity: o },
        { transform: 'translateX(0px)', opacity: '1' },
      ],
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' },
    )
  }

  const cancelMainMotion = () => {
    enterAnimRef.current?.cancel()
    enterAnimRef.current = null
    const el = mainRef.current
    if (el) {
      el.style.transform = ''
      el.style.opacity = ''
    }
  }

  useEffect(() => saveSnapshot(snap, storage), [snap])

  const prediction = useMemo(() => predictNext(snap.entries, snap.settings), [snap.entries, snap.settings])

  const selectedEntry = formDate ? getEntry(snap, formDate) : undefined

  const apply = (date: string, patch: Partial<Snapshot['entries'][number]>) => {
    setSnap((s) => upsertReact(s, date, patch))
  }

  const toggleFlow = (flow: FlowLevel) => {
    if (!formDate) return
    const entry = getEntry(snap, formDate)
    if (entry?.flow === flow) {
      // tapping the active flow clears it; drop the day if nothing else remains
      setSnap((s) => {
        const next = upsertReact(s, formDate, { flow: undefined })
        const e = getEntry(next, formDate)
        if (e && !e.flow && e.symptoms.length === 0 && e.notes === undefined) return removeEntry(next, formDate)
        return next
      })
    } else {
      apply(formDate, { flow })
    }
  }

  const toggleSymptom = (key: string) => {
    if (!formDate) return
    const entry = getEntry(snap, formDate)
    const symptoms = entry?.symptoms.includes(key)
      ? entry.symptoms.filter((k) => k !== key)
      : [...(entry?.symptoms ?? []), key]
    apply(formDate, { symptoms })
  }

  const saveNotes = (notes: string) => {
    if (!formDate) return
    setSnap((s) => {
      const next = upsertReact(s, formDate, { notes })
      const e = getEntry(next, formDate)
      if (e && !e.flow && e.symptoms.length === 0 && e.notes === undefined) return removeEntry(next, formDate)
      return next
    })
  }

  const saveNotesForDate = (date: string, notes: string) => {
    setSnap((s) => upsertReact(s, date, { notes: notes.trim() }))
  }

  const clearDay = (date: string) => {
    setSnap((s) => removeEntry(s, date))
    setFormDate(null)
  }



  // Undo toast state — captures entries cleared by a destructive operation
  // so the user can restore them within a short window.
  const [undoState, setUndoState] = useState<{
    entries: Snapshot['entries']
    message: string
  } | null>(null)

  const dismissUndo = () => setUndoState(null)

  const performUndo = () => {
    if (!undoState) return
    setSnap((s) => {
      let next = s
      // Restore entries that were cleared by the operation
      for (const e of undoState.entries) {
        next = upsertEntry(next, e)
      }
      return next
    })
    setUndoState(null)
  }

  // Drag across calendar days: additive — the range is added without clearing
  // any other period days in the same month (multiple ranges can coexist).
  // Edit-mode Save carries the ORIGINAL bounds → commitRangeEdit sheds the days
  // the edited run no longer covers (shorten/shift must shrink the run, not
  // keep its old tail marked).
  const commitRange = (start: string, end: string, original?: { start: string; end: string }) => {
    setSnap((s) =>
      original
        ? commitRangeEdit(s, original.start, original.end, start, end, DEFAULT_FLOW)
        : replaceRangeFlow(s, start, end, DEFAULT_FLOW),
    )
    setUndoState(null)
  }

  // Delete button in edit mode: clears the committed range entirely.
  const deleteRange = (start: string, end: string) => {
    const deleted = captureDeletedEntries(snap, start, end)
    setSnap((s) => deleteRangeFlow(s, start, end))
    if (deleted.length > 0) {
      setUndoState({
        entries: deleted,
        message: `Deleted ${deleted.length} day${deleted.length === 1 ? '' : 's'}`,
      })
    } else {
      setUndoState(null)
    }
  }

  const handleExport = () => {
    const json = serializeSnapshot(snap)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bloom-backup-${todayISO()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleImport = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result
      if (typeof text !== 'string') return
      const parsed = parseSnapshot(text)
      if (!parsed) {
        alert('Invalid backup file. Please select a valid Bloom export.')
        return
      }
      if (confirm(`Import ${parsed.entries.length} days of data? This will replace your current data.`)) {
        setSnap(parsed)
      }
    }
    reader.readAsText(file)
  }

  const handleClearAll = () => {
    if (
      confirm(
        `Delete all ${snap.entries.length} logged day${snap.entries.length === 1 ? '' : 's'} and reset settings to defaults? This can't be undone — export a backup first if you want to keep your data.`,
      )
    ) {
      setUndoState(null)
      setSnap(clearAllData(storage))
    }
  }

  const scrollToMonth = (year: number, month: number) => {
    // scroll the calendar's inner box (data-calendar-scroll), not the page.
    // rect-based: current positions already reflect current scrollTop, so the
    // delta is exact (offsetTop is unreliable across the scroll container).
    const scroller = document.querySelector<HTMLElement>('[data-calendar-scroll]')
    const el = document.querySelector<HTMLElement>(`[data-month="${year}-${month}"]`)
    if (!el) return
    if (scroller) {
      scroller.scrollTop += el.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    } else {
      el.scrollIntoView({ block: 'start' })
    }
  }

  // Horizontal swipe on tab content switches tabs. Gestures that START inside
  // the calendar component never navigate — the calendar owns its touches
  // (vertical scroll, long-press range drag). During a horizontal gesture the
  // content FOLLOWS the finger (live transform — no layout); release either
  // glides the next tab in from the finger's position, or settles back.
  const gestureRef = useRef<{ x0: number; y0: number; x: number; y: number } | null>(null)

  const onTouchStart = (e: React.TouchEvent) => {
    if (settingsOpen) {
      gestureRef.current = null
      return
    }
    if (e.touches.length !== 1) {
      gestureRef.current = null
      return
    }
    if ((e.target as HTMLElement).closest('[data-calendar], [data-sheet]')) {
      gestureRef.current = null
      return
    }
    cancelMainMotion()
    const t = e.touches[0]
    gestureRef.current = { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY }
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const g = gestureRef.current
    if (!g) return
    const t = e.touches[0]
    g.x = t.clientX
    g.y = t.clientY
    // Horizontal dominance → content tracks the finger (clamped, GPU-only).
    const off = followOffset(g.x - g.x0, g.y - g.y0)
    const el = mainRef.current
    if (off === null || !el) return
    el.style.transform = `translateX(${off}px)`
    el.style.opacity = String(1 - Math.min(Math.abs(g.x - g.x0) / 240, 0.55))
  }

  const onTouchEnd = () => {
    const g = gestureRef.current
    gestureRef.current = null
    if (!g) return
    const dx = g.x - g.x0
    const dy = g.y - g.y0
    const dir = swipeDirection(dx, dy)
    if (dir === 'left') {
      pendingEnterRef.current = Math.max(-FOLLOW_MAX_PX, dx)
      setTab((t) => nextTab(t))
    } else if (dir === 'right') {
      pendingEnterRef.current = Math.min(FOLLOW_MAX_PX, dx)
      setTab((t) => prevTab(t))
    } else {
      settleMain()
    }
  }

  const onTouchCancel = () => {
    gestureRef.current = null
    cancelMainMotion()
  }

  // Change tabs (nav clicks). The next content enters from the direction of
  // travel; wrap-around counts as backward since calendar sits left.
  const switchTab = (next: Tab) => {
    if (next === tab) return
    pendingEnterRef.current = tabDelta(tab, next) * 20
    setTab(next)
  }

  // Consume the pending enter offset once the new tab's content is mounted.
  useLayoutEffect(() => {
    const from = pendingEnterRef.current
    pendingEnterRef.current = null
    if (from === null) return
    animateMainFrom(from)
  }, [tab])

  const setMainRef = (el: HTMLElement | null) => {
    mainRef.current = el
  }

  const swipeProps = {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel,
  }

  useEffect(() => {
    // land on the current month when the calendar first renders
    const id = requestAnimationFrame(() => scrollToMonth(now.getFullYear(), now.getMonth()))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    // Full-viewport wrapper: tab swipes work anywhere outside the interactive
    // surfaces (calendar range drag, day sheet) — on wide screens that means
    // the empty left/right margins of the centered max-w-md column.
    <div
      className={tab === 'calendar' && !settingsOpen ? 'flex h-dvh flex-col' : 'min-h-dvh'}
      onContextMenu={(event) => event.preventDefault()}
      {...swipeProps}
    >
      <div
        className={
          tab === 'calendar' && !settingsOpen
            ? 'flex min-h-0 w-full flex-1 flex-col'
            : tab === 'calendar' && settingsOpen
              ? // Opened from the calendar: same 16px top inset the header has on
                // that tab, so the cog does not move when it turns into the X.
                'mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-4 pb-6 pt-4'
              : 'mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-4 py-6'
        }
      >
      <header className={`mb-4 flex items-center justify-between gap-3 ${tab === 'calendar' && !settingsOpen ? 'px-4 pt-4' : ''}`}>
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink">
            <span className="text-rose-400">🌸</span> Bloom
          </h1>
          <p className="text-xs text-ink-soft">period tracking, softly</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        {tab === 'calendar' && !settingsOpen && (
          <button
            type="button"
            onClick={() => scrollToMonth(now.getFullYear(), now.getMonth())}
            aria-label="Scroll to today"
            className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-rose-500 shadow-[0_4px_14px_rgba(217,111,147,0.15)] transition-colors hover:bg-rose-50"
          >
            Today
          </button>
        )}
        <button
          type="button"
          data-testid="settings-cog"
          aria-label={settingsOpen ? 'Close settings' : 'Open settings'}
          aria-pressed={settingsOpen}
          title={settingsOpen ? 'Close settings' : 'Settings'}
          onClick={() => setSettingsOpen((open) => !open)}
          className={`grid ${HEADER_ICON_BUTTON} place-items-center rounded-full bg-white text-ink-soft shadow-[0_4px_14px_rgba(217,111,147,0.15)] transition-colors hover:text-rose-500`}
        >
          {settingsOpen ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={HEADER_ICON_GLYPH}>
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={HEADER_ICON_GLYPH}>
              <circle cx="12" cy="12" r="3.2" />
              <path d="M19.1 14.6a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.04-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.55-1.04 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08a1.7 1.7 0 0 0 .96-1.56V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1.03 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.56.96H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.55 1.03z" />
            </svg>
          )}
        </button>
        </div>
      </header>

      {!settingsOpen && (
      <nav
        ref={navRef}
        className={`relative flex gap-0.5 border-b border-rose-100 sm:gap-2 ${tab === 'calendar' ? 'mb-0' : 'mb-5'}`}
        aria-label="Views"
      >
        {(TABS as readonly Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            data-tab={t}
            data-active={tab === t ? 'true' : 'false'}
            onClick={() => switchTab(t)}
            className={`tab-btn -mb-px min-w-0 flex-1 whitespace-nowrap border-b-2 pb-2.5 text-center text-[11px] font-extrabold uppercase tracking-wide sm:text-xs sm:tracking-wide ${
              tab === t
                ? 'border-transparent text-ink'
                : 'border-transparent text-ink-soft hover:text-rose-500'
            }`}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
        {/* Glides to the active tab — transform+width only, 220ms ease-out */}
        <span
          aria-hidden="true"
          className={`tab-indicator absolute -bottom-px left-0 h-0.5 rounded-full bg-rose-500 ${
            indicator ? '' : 'hidden'
          }`}
          style={
            indicator
              ? { transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px` }
              : undefined
          }
        />
      </nav>
      )}

      {settingsOpen ? (
        <main ref={setMainRef} data-testid="settings-page" className="flex flex-col gap-4">
          <SettingsCard
            settings={snap.settings}
            onChange={(settings) => setSnap((s) => ({ ...s, settings }))}
            onExport={handleExport}
            onImport={handleImport}
            onClearAll={handleClearAll}
          />
          <footer className="pb-2 pt-1 text-center text-[11px] text-ink-soft/70">
            Logged {snap.entries.length} day{snap.entries.length === 1 ? '' : 's'} · stored locally on this device
          </footer>
        </main>
      ) : tab === 'summary' ? (
        <main
          ref={setMainRef}
          data-testid="summary-tab"
          className="flex flex-col gap-4"
        >
          <SummaryStageCard entries={snap.entries} settings={snap.settings} today={todayISO()} />
        </main>
      ) : tab === 'trends' ? (
        <main ref={setMainRef} className="flex flex-col gap-4">
          <TrendsCard snap={snap} settings={snap.settings} />
        </main>
      ) : tab === 'health' ? (
        <main ref={setMainRef} className="flex flex-col gap-4">
          <MenstrualHealthCard
            prediction={prediction}
            entryCount={snap.entries.length}
            snap={snap}
            settings={snap.settings}
            onLogToConfirm={() => setSelectedDate(todayISO())}
          />
          <HistoryCard snap={snap} />
        </main>
      ) : (
        <main ref={setMainRef} className="flex min-h-0 flex-1 flex-col gap-4">
          <Calendar
            snap={snap}
            selectedDate={selectedDate}
            onSelect={(d) => {
              if (formDate && unsavedNotes?.date === formDate) {
                const save = window.confirm('Save notes before leaving this day?')
                if (save) saveNotesForDate(formDate, unsavedNotes.notes)
                if (!save && !window.confirm('Discard unsaved notes?')) return
                setUnsavedNotes(null)
              }
              // Selecting a day updates calendar summary; close any open form.
              setFormDate(null)
              setSelectedDate(d)
            }}
            onRangeComplete={commitRange}
            onRangeDelete={deleteRange}
            onOpenForm={() => {
              if (selectedDate) setFormDate(selectedDate)
            }}
            maxPeriodDays={snap.settings.periodLength}
            undoState={undoState}
            onUndo={performUndo}
            onDismissUndo={dismissUndo}
          />

        </main>
      )}

      {formDate && (
        <DaySheet
          date={formDate}
          entry={selectedEntry}
          onToggleFlow={toggleFlow}
          onToggleSymptom={toggleSymptom}
          onSaveNotes={saveNotes}
          onDirtyChange={(dirty, notes) => setUnsavedNotes(dirty ? { date: formDate, notes } : null)}
          onClearDay={() => clearDay(formDate)}
          onClose={() => setFormDate(null)}
        />
      )}

      <span className="pointer-events-none fixed bottom-1 left-2 z-50 font-mono text-[10px] text-ink-soft">
        v{__APP_VERSION__}
      </span>
      </div>
    </div>
  )
}