# Cycle Predictions on the Calendar

## Overview
See predicted period days, the fertile window, ovulation days and "day N of your cycle" for any date, projected forward across every loaded month.

## Entry Points & Preconditions
- **Route / Command:** `/` -> Calendar tab. Markers render directly on the grid; the readout sits in the footer under the calendar.
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** At least one period must be logged — with zero entries `forecastWindow` returns empty sets and the footer shows `No cycle yet`.

## Core User Flows
1. **See the forward forecast:** With ≥1 logged period, scroll the calendar -> verify predicted days render with a solid pink background fill, fertile-window days with a filled blue strip, and one ovulation day circle per predicted cycle.
2. **Read the cycle position:** Click any day cell -> verify `[data-testid="calendar-cycle-day"]` shows `Day N of M` (or `Day N` / `No cycle yet` when the total is unknown) and `[data-testid="calendar-cycle-date"]` shows the long date.
3. **Confirm a note marker:** Log notes on a day -> verify `[data-testid="calendar-note-dot"]` (`aria-label="Has note"`) appears on that cell.
4. **Scroll into the future:** Scroll to the bottom edge -> verify further months append and keep showing predicted/fertile/ovulation markers (forecast recomputes for the wider window).

## Key Selectors & Endpoints
- **Cycle-day readout:** `[data-testid="calendar-cycle-day"]`
- **Selected date text:** `[data-testid="calendar-cycle-date"]`
- **Ovulation marker:** `[data-testid="calendar-ovulation-ring"]` (`aria-hidden`, no role/name)
- **Note dot:** `[data-testid="calendar-note-dot"]`
- **Day cell:** `button[aria-label="YYYY-MM-DD"]`
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- Predicted and fertile days have **no text label or test id** — only a background fill (strip spans carry `data-origin="predicted"` / `"fertile"`). Assert via computed style or the ovulation/note test ids, never by text.
- The ovulation marker is `aria-hidden`, so `getByRole` cannot find it; the calendar exposes it only as a `data-testid` on a decorative span.
- An ovulating cell also paints an ovulation-day disc (`style.ovulation`), and the selected/today cell paints a ring; both live inside the same cell, so `querySelector` inside the cell is safer than page-level selectors when checking selection.
- Prediction math: next start = last start + recency-weighted average cycle length (default 28 until 2+ cycles are logged), ovulation = start − 14 (`LUTEAL_PHASE_DAYS`), fertile window = ovulation − 5 / + 1 (`FERTILE_RANGE`).
- Past months use retrospective estimates (`historicalEstimates`) computed from each cycle's **actual** observed length, not the average; cycles whose gap exceeds `MAX_CYCLE_LENGTH_DAYS` (90) are skipped rather than guessed.
- Marker colours are user-configurable, so colour assertions are fragile — compare against `localStorage` settings, not hard-coded hex.
- Nothing is persisted by this feature; it is a pure read of `entries` + `settings`.

## Code Ownership
- **UI / Entry:** `src/components/Calendar.tsx` (forecast memos, cell shape/fill rendering, footer readout)
- **State / Logic:** `src/lib/cycle.ts` (`predictNext`, `forecastWindow`, `historicalEstimates`, `cycleDayLabel`, `cycleDayInfo`, `LUTEAL_PHASE_DAYS`, `FERTILE_RANGE`), `src/lib/rangeStyle.ts` (`runShape`, `cellFillStyle`, `selectionRingColor`)
- **Tests:** `src/lib/__tests__/cycle.test.ts`, `src/lib/__tests__/calendar.test.ts`, `src/lib/__tests__/monthTint.test.ts`, `src/lib/__tests__/futureMonthTint.test.ts`
