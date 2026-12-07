# Cycle Trends

## Overview
Compare cycle lengths over time: average stats, one expandable bar row per cycle, and outlier flagging.

## Entry Points & Preconditions
- **Route / Command:** `/` -> `Trends` tab (`[data-tab="trends"]`).
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** Needs enough logged periods to detect at least one cycle; otherwise the tab shows the `No trends yet` placeholder.

## Core User Flows
1. **Open trends:** Click the `Trends` tab -> verify the panel `[data-testid="trends-panel"]` renders (or the dashed `No trends yet` card when no cycles exist).
2. **Read the averages:** Verify the three stat tiles — `Average Period Length` (`[data-testid="stat-period"]`), `Average Estimated Ovulation` (`[data-testid="stat-ovulation"]`), `Average Cycle Length` (`[data-testid="stat-cycle"]`). A tile with no data shows `—`.
3. **Inspect one cycle:** Click a cycle row `[data-testid="cycle-row-<startISO>"]` (e.g. `cycle-row-2026-02-03`) -> verify `aria-expanded` flips to `true` and the detail block `[data-testid="cycle-detail-<startISO>"]` appears with `Fertile window: …` and `Next period: …`.
4. **Collapse the row:** Click the same row again -> verify the detail block is removed.
5. **Read a cycle bar:** Verify `[data-testid="cycle-bar-<startISO>"]` contains `[data-testid="cycle-bar-period"]`, an optional `[data-testid="cycle-bar-fertile"]`, and `[data-testid="cycle-bar-ovulation-marker"]` when a fertile window exists.
6. **Spot an outlier:** Verify outlier rows carry the badge `Outlier · omitted from averages` (`[data-testid="cycle-outlier-<startISO>"]`) and show `—` for cycle length.

## Key Selectors & Endpoints
- **Tab button:** `[data-tab="trends"]`
- **Panel root:** `[data-testid="trends-panel"]`
- **Stat tiles:** `[data-testid="stat-period"]`, `[data-testid="stat-ovulation"]`, `[data-testid="stat-cycle"]`
- **Cycle row (toggle):** `[data-testid="cycle-row-<YYYY-MM-DD>"]` (`aria-expanded` reflects state)
- **Cycle detail:** `[data-testid="cycle-detail-<YYYY-MM-DD>"]`
- **Cycle bar parts:** `[data-testid="cycle-bar-<YYYY-MM-DD>"]`, `cycle-bar-period`, `cycle-bar-fertile`, `cycle-bar-ovulation-marker`
- **Outlier badge:** `[data-testid="cycle-outlier-<YYYY-MM-DD>"]`
- **Empty state:** text `No trends yet`
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- Row and bar test ids are keyed by the cycle's **start ISO date**, so tests must derive the key from logged data rather than hard-coding it.
- Only one row can be expanded at a time (`openStart` is a single value); opening a second row collapses the first.
- Another cycle's detail block only renders when that row also has a `nextStart` — the last (current) cycle has none, so expanding it may show no detail.
- Rows are reversed for display (newest first) while `rows` in logic is ascending; index-based assumptions will be wrong.
- `cycle-bar-fertile` and `cycle-bar-ovulation-marker` are conditional on the row having a fertile window.
- Stat values fall back to the user's Settings defaults while data is thin — a `28`/`5` reading may be the default rather than an observed average.
- Outlier cycles are excluded from averages but still listed.

## Code Ownership
- **UI / Entry:** `src/components/TrendsCard.tsx`, mounted from `src/App.tsx` (trends tab branch)
- **State / Logic:** `src/lib/cycle.ts` (`cycleTrends`, `cycleBarLayout`, `CycleTrendRow`, `CycleTrendStats`), `src/lib/ui.ts` (`formatRange`, `formatDayShort`, `ordinal`)
- **Tests:** `src/lib/__tests__/cycle.test.ts`
