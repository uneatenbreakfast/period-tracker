# Application Feature Map

Bloom (period tracker) is a single-page Vite + React app. There is **no router**: `/` renders one shell and the four tabs (`Calendar`, `Health`, `Trends`, `Settings`) are in-app state, selected via `[data-tab="<name>"]`. All data is local (`localStorage["bloom.snapshot.v1"]`); there is no auth and no server sync.

| Feature | Entry Point | File |
| :--- | :--- | :--- |
| Calendar Period Marking | `/` -> `Calendar` tab (drag a range on the grid) | [calendar-period-marking.md](./calendar-period-marking.md) |
| Day Logging Sheet (Flow, Symptoms, Notes) | `/` -> `Calendar` tab -> `Open notes & mood` | [day-logging-sheet.md](./day-logging-sheet.md) |
| Period Range Editing | `/` -> `Calendar` tab -> long-press a period day | [period-range-editing.md](./period-range-editing.md) |
| Cycle Predictions on the Calendar | `/` -> `Calendar` tab (markers + footer readout) | [cycle-predictions.md](./cycle-predictions.md) |
| Health Overview (Prediction Card & Cycle History) | `/` -> `Health` tab | [health-overview.md](./health-overview.md) |
| Cycle Trends | `/` -> `Trends` tab | [cycle-trends.md](./cycle-trends.md) |
| Settings & Appearance | `/` -> `Settings` tab | [settings-and-appearance.md](./settings-and-appearance.md) |
| Data Backup & Restore | `/` -> `Settings` tab -> `Data` section | [data-backup-restore.md](./data-backup-restore.md) |

## Shared conventions

- **Markup hooks:** day cells are `button[aria-label="YYYY-MM-DD"]`; month rows are `[data-month="YYYY-<0-based month>"]`; sheets/modals carry `[data-sheet]`.
- **Dialogs:** import/clear/unsaved-notes guards use native `window.confirm` / `alert` — attach a dialog handler before acting.
- **Test runner:** `bun test` (vitest, `src/lib/__tests__/*.test.ts`). Unit tests are pure-logic plus source-text assertions; there is no Playwright E2E suite checked in (`playwright` is only a devDependency).
