# Calendar Period Marking

## Overview
Mark the days you were bleeding on a continuously scrolling month calendar, and see committed period runs as connected capsule strips.

## Entry Points & Preconditions
- **Route / Command:** `/` (GitHub Pages subpath `/period-tracker/`; relative `base: './'`). Single page, no router — the Calendar is the default tab (`[data-tab="calendar"]` is `data-active="true"` on load).
- **Auth / Role:** None. No accounts, no login. All data is local (`localStorage` key `bloom.snapshot.v1`).
- **Flags / Setup:** None. Run `bun run dev` (port 5174) or `bun run build`. `snap.settings.weekStartsSunday` (default `true`) changes only the column order.

## Core User Flows
1. **Open the calendar:** Navigate to `/` -> verify the `Views` nav exists with four tab buttons (`Calendar`, `Health`, `Trends`, `Settings`) and `[data-tab="calendar"]` is active.
2. **Mark a period by drag:** Press and hold a day cell for 400 ms (`LONG_PRESS_MS`, no movement beyond `SLOP_PX` = 10 px) -> drag across the following days -> release -> every day in the inclusive range gets flow `medium` (`DEFAULT_FLOW`) and renders as one capsule run (rounded start/end caps, flush middle).
3. **Tap a single day:** Click a day cell (`button[aria-label="2026-03-14"]`) -> verify the footer date readout (`[data-testid="calendar-cycle-date"]`) and cycle-day text (`[data-testid="calendar-cycle-day"]`) update to that date.
4. **Return to today:** Click the header pill `button[aria-label="Scroll to today"]` (visible text `Today`) -> verify the scroller `[data-calendar-scroll]` jumps to the month containing today.
5. **Scroll back / forward:** Scroll inside `[data-calendar-scroll]` -> verify 6 older months are prepended at the top edge (`LOAD_STEP = 6`, no cap, no button) and 6 future months are appended near the bottom edge (within `FUTURE_GROW_PX = 400`).

## Key Selectors & Endpoints
- **Calendar root:** `[data-calendar]`
- **Scroll box:** `[data-calendar-scroll]`
- **Weekday strip:** `[data-calendar-weekdays]`
- **Month row anchor:** `[data-month="2026-2"]` — format is `YYYY-<0-based month index>`, so March is `2026-2`, January is `2026-0`
- **Day cell:** `button[aria-label="YYYY-MM-DD"]` (the aria-label is the bare ISO date; this is also how the app hit-tests cells during a drag)
- **Edit handle cells:** `[data-edit-handle="start"]`, `[data-edit-handle="end"]`
- **Note marker:** `[data-testid="calendar-note-dot"]` (`aria-label="Has note"`)
- **Footer readout:** `[data-testid="calendar-cycle-day"]`, `[data-testid="calendar-cycle-date"]`
- **Persistence:** `localStorage["bloom.snapshot.v1"]` (JSON blob; no network calls)

## Edge Cases & Traps
- A drag only arms after a 400 ms hold. A quick drag scrolls the calendar instead — automation must `pointerdown`, wait > 400 ms, then `pointermove` across cells, then `pointerup`.
- Cells are `touch-none` and the list is scrolled by a JS touch handler, not native scrolling; mouse wheel still works but synthetic touch-drag will not scroll.
- Ranges are additive (`replaceRangeFlow`): a new drag never clears other period days in the same month. Several runs can coexist.
- A drag is clamped to `snap.settings.periodLength` days from the start cell.
- Releasing on the start cell commits nothing (`commitDrag` returns `null` for `start === end`) — a long press without a drag is still just a tap.
- The click that follows a committed drag is swallowed (`dragJustEnded` ref), so clicking immediately after a drag is a no-op. Wait a frame before the next click.
- Long-pressing a day that already has flow does not start a new range — it opens edit mode (see `period-range-editing.md`).
- Days outside the loaded month render at 15% opacity but are still real buttons and can be dragged.

## Code Ownership
- **UI / Entry:** `src/App.tsx` (tab shell), `src/components/Calendar.tsx` (grid, gestures, infinite scroll)
- **State / Logic:** `src/lib/rangeDrag.ts` (`beginDrag`/`armDrag`/`extendDrag`/`commitDrag`, `LONG_PRESS_MS`, `SLOP_PX`), `src/lib/dates.ts` (`continuousGrid`, `initialMonths`, `loadOlderMonths`, `loadNewerMonths`), `src/lib/rangeStyle.ts` (run/capsule shapes, fills), `src/lib/storage.ts` (`replaceRangeFlow`, `upsertReact`), `src/lib/haptics.ts`
- **Tests:** `src/lib/__tests__/rangeDrag.test.ts`, `src/lib/__tests__/calendar.test.ts`, `src/lib/__tests__/dates.test.ts`, `src/lib/__tests__/rangeStyle.test.ts`
