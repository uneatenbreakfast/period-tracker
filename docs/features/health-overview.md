# Health Overview (Prediction Card & Cycle History)

## Overview
See when your next period is predicted, where you sit in the current cycle (phase ring), your fertile window, and a per-cycle history list.

## Entry Points & Preconditions
- **Route / Command:** `/` -> `Health` tab (`[data-tab="health"]`). Same page; tabs are in-app state, not URLs.
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** Predictions need ≥1 logged period. With zero entries the tab shows the `Welcome to Bloom` empty card instead of the ring/stats.

## Core User Flows
1. **Read the prediction:** Switch to Health -> verify the `Menstrual health` card headline (`Predicted period`, `Waiting for data`) and the subtext (`In N days · M/D`, `Today · Log to confirm`, `N days ago · Log to confirm`, `Logged today — period confirmed`).
2. **Read the cycle ring:** Verify the ring `svg[aria-label="Cycle progress ring"]` renders phase arcs in the configured colours with a dot at the current day.
3. **Log to confirm:** When the prediction is due or today, click `role=button[name="Log to confirm"]` -> verify today becomes the selected calendar day (switch back to `Calendar` and check `[data-testid="calendar-cycle-date"]`).
4. **Check fertile window and average:** Verify the `Fertile window` row shows `M/D – M/D` (or `Log your period to predict`) and the `Average cycle` row shows `N days`.
5. **Review cycle history:** Scroll below the card -> verify `Cycle history` lists one row per detected cycle with `Cycle N`, `started M/D` and an `N days` pill (`—` for the first cycle, which has no prior start).

## Key Selectors & Endpoints
- **Tab button:** `[data-tab="health"]` (also `data-active="true"` when selected)
- **Prediction card heading:** `Menstrual health`
- **Ring:** `svg[aria-label="Cycle progress ring"]`
- **Confirm action:** `role=button[name="Log to confirm"]`
- **Stat rows:** `Fertile window`, `Average cycle`
- **History card heading:** `Cycle history` (rows are plain list items, no test ids)
- **Empty state (no data):** heading text `Welcome to Bloom`
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- `Log to confirm` only sets the selected date to today — it does **not** open the notes/mood sheet and does not write any entry. Verification must return to the Calendar tab to see the effect.
- The button renders only when the predicted start is today or overdue (`showConfirm`).
- With zero entries the whole card is replaced by the welcome empty state — the ring and stat rows are absent, so absence-based assertions must branch on entry count.
- `Cycle history` renders nothing at all when no cycles are detected (`return null`), so the heading is not a reliable presence check.
- The ring folds today into the predicted cycle, so a cycle running past its average length still shows a position rather than wrapping.
- Phase colours come from user settings (`ringFollicular`, `ringOvulation`, `ringLuteal`, plus the shared `period` colour) — do not assert on hard-coded hex.

## Code Ownership
- **UI / Entry:** `src/components/MenstrualHealthCard.tsx`, `src/components/HistoryCard.tsx`, mounted from `src/App.tsx` (health tab branch)
- **State / Logic:** `src/lib/cycle.ts` (`predictNext`, `cycleDayInfo`, `CyclePhase`, `detectCycles`), `src/lib/ui.ts` (`cycleHistoryRows`, `formatShort`), `src/lib/storage.ts` (`getEntry`), `src/lib/dates.ts` (`diffDays`, `todayISO`)
- **Tests:** `src/lib/__tests__/health-card.test.ts`, `src/lib/__tests__/cycle.test.ts`
