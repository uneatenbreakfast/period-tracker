# Cycle Trends

## Overview
Compare cycle lengths over time: average stats, one expandable bar row per cycle, and outlier flagging.

## Entry Points & Preconditions
- **Route / Command:** `/` -> `Trends` tab (`[data-tab="trends"]`).
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** Needs enough logged periods to detect at least one cycle; otherwise the tab shows the `No trends yet` placeholder.

## Core User Flows
1. **Open trends:** Click the `Trends` tab -> verify the panel `[data-testid="trends-panel"]` renders (or the dashed `No trends yet` card when no cycles exist).
2. **Read the averages:** Verify the three stat tiles — `Average Period Length` (`[data-testid="stat-period"]`), `Average Estimated Ovulation` (`[data-testid="stat-ovulation"]`), `Average Cycle Length` (`[data-testid="stat-cycle"]`). A tile with no data shows `—`. The period tile icon is a filled circle (period colour, `h-9 w-9`, same box as the ovulation circle) holding a white filled drop glyph; the ovulation badge holds a white five-petal flower with a centre mark in `trendOvulation`; the unit text (`Days` / `Day`) is extrabold like the value.
3. **Open one cycle:** Click a cycle row `[data-testid="cycle-row-<startISO>"]` (e.g. `cycle-row-2026-02-03`) -> the MY CYCLES list is replaced by the cycle detail page `[data-testid="cycle-detail-page"]`. The page shows the centered title `[data-testid="cycle-detail-title"]` (`<start> - <end> <YYYY>`), a back control whose chevron sits centred on the text, then Period / Ovulation / Cycle rows, a day scale with the cycle bar, and the `MY METRICS` card.
4. **Read the detail rows:** `[data-testid="detail-period"]` shows `<N> Days` and the period date range; `[data-testid="detail-ovulation"]` shows the ordinal cycle day and the ovulation date; `[data-testid="detail-cycle"]` shows the cycle length and the cycle date range. Each row puts its day value `[data-testid="detail-<row>-value"]` on the card centre line, vertically centred in the row. No fertile window or next period meta line renders under the rows.
5. **Read the day scale:** `[data-testid="detail-day-dots"]` holds one dot per cycle day; `[data-testid="detail-scale-label-<day>"]` marks the day numbers; the cycle bar on the detail page is full width and keeps the period, fertile, overlap and marker parts.
6. **Read the metrics:** `[data-testid="cycle-metrics-card"]` lists one row `[data-testid="cycle-metric-<symptomKey>"]` per symptom logged inside the cycle date span. Each row has one dot per cycle day; logged days are coloured and carry `data-logged="true"`. No logged symptom shows `[data-testid="cycle-metrics-empty"]`.
7. **Go back:** Click `[data-testid="cycle-detail-back"]` -> the MY CYCLES list returns with all rows.
8. **Read a cycle bar:** Verify `[data-testid="cycle-bar-<startISO>"]` contains `[data-testid="cycle-bar-period"]`, an optional `[data-testid="cycle-bar-fertile"]`, an optional `[data-testid="cycle-bar-overlap"]` when fertile days overlap period days, and `[data-testid="cycle-bar-ovulation-marker"]` when a fertile window exists. The period marker is the Summary tab drop glyph; the ovulation marker is the Summary tab flower glyph.
9. **Spot an outlier:** Verify outlier rows carry the badge `Outlier · omitted from averages` (`[data-testid="cycle-outlier-<startISO>"]`) and show `—` for cycle length. The outlier detail page spans the row's own displayed range (its last period day), so the title, day scale, cycle bar and metric window all cover the period span only — never the averaged fallback length.
10. **Read the year headers:** Verify `[data-testid="cycle-year-<YYYY>"]` headers group the list — one header appears each time the year of the cycle start changes between rows.

## Key Selectors & Endpoints
- **Tab button:** `[data-tab="trends"]`
- **Panel root:** `[data-testid="trends-panel"]`
- **Stat tiles:** `[data-testid="stat-period"]`, `[data-testid="stat-ovulation"]`, `[data-testid="stat-cycle"]`
- **Cycle row (opens detail page):** `[data-testid="cycle-row-<YYYY-MM-DD>"]`
- **Cycle detail page:** `[data-testid="cycle-detail-page"]`, title `cycle-detail-title`, back `cycle-detail-back`, rows `detail-period` / `detail-ovulation` / `detail-cycle`, day scale `detail-day-dots` + `detail-scale-label-<day>`, metrics `cycle-metrics-card`, `cycle-metric-<symptomKey>`, `cycle-metrics-empty`
- **Cycle card + year headers:** `[data-testid="my-cycles-card"]`, `[data-testid="cycle-year-<YYYY>"]`
- **Cycle bar parts:** `[data-testid="cycle-bar-<YYYY-MM-DD>"]`, `cycle-bar-period`, `cycle-bar-fertile`, `cycle-bar-overlap`, `cycle-bar-ovulation-marker`
- **Outlier badge:** `[data-testid="cycle-outlier-<YYYY-MM-DD>"]`
- **Empty state:** text `No trends yet`
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- Row and bar test ids are keyed by the cycle's **start ISO date**, so tests must derive the key from logged data rather than hard-coding it.
- The detail page replaces the list in place (`detailStart` state in `TrendsCard`); it is not a route, so a reload returns to the list.
- The detail day span is the row's `cycleLength` (start-to-start), or `periodLength` when no length exists. The last cycle uses the average length, so its day scale can pass today.
- Metric rows come from entries whose date is inside `[start, start + span − 1]`, in symptom catalog order; unknown imported keys follow the catalog rows.
- Outlier rows show `—` for the cycle length and the ovulation date, and their bar keeps the period segment only.
- Rows are reversed for display (newest first) while `rows` in logic is ascending; index-based assumptions will be wrong.
- `cycle-bar-fertile` and `cycle-bar-ovulation-marker` are conditional on the row having a fertile window.
- `cycle-bar-overlap` only renders when the fertile window and the period share at least one day (`cycleBarLayout().showOverlap`); the fertile band is never pushed past the period.
- Row meta text reads `Period: N days | Ovulation: Nth day | Cycle Length: N days` (lower-case `days`/`day`, capital `Cycle Length`).
- Stat values fall back to the user's Settings defaults while data is thin — a `28`/`5` reading may be the default rather than an observed average.
- Outlier cycles are excluded from averages but still listed.

## Code Ownership
- **UI / Entry:** `src/components/TrendsCard.tsx` (averages + MY CYCLES list), `src/components/CycleDetailCard.tsx` (cycle detail page), mounted from `src/App.tsx` (trends tab branch)
- **Shared bar + icons:** `src/components/CycleBar.tsx` (`CycleBar`, `StageGlyph`, `StageBadge`, `CalendarIcon`) — `StageBadge` draws the filled circle + white glyph badge for both the Trends stat tiles (`size="stat"`) and the cycle detail rows (`size="row"`)
- **State / Logic:** `src/lib/cycle.ts` (`cycleTrends`, `cycleBarLayout`, `trendListEntries`, `CycleTrendRow`, `CycleTrendStats`), `src/lib/cycleDetail.ts` (`cycleScaleLabels`, `cycleMetricRows`, `cyclePeriodEnd`, `cycleOvulationDate` (span rule: `cycleRowSpanDays` in `cycle.ts`)), `src/lib/ui.ts` (`formatRange`, `formatDayShort`, `ordinal`)
- **Shared glyphs:** `src/components/StageGlyphs.tsx` (`DropGlyph`, `FlowerGlyph`) — also drawn by `SummaryStageCard`
- **Tests:** `src/lib/__tests__/cycle.test.ts` (bar math, year headers), `src/lib/__tests__/cycleRing.test.ts` (rendered bar: drop marker, overlap band colour, flower ovulation marker), `src/lib/__tests__/cycleDetail.test.ts` (detail page data + rendered markup), `scripts/bloom-trends-e2e.cjs` (browser: row -> detail page -> back)
