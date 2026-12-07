# Data Backup & Restore

## Overview
Export all logged days and settings to a JSON file, re-import that file, or wipe everything back to defaults.

## Entry Points & Preconditions
- **Route / Command:** `/` -> `Settings` tab -> the `Data` section at the bottom of the settings card.
- **Auth / Role:** None (local-only data; there is no server account).
- **Flags / Setup:** None. Storage is `localStorage["bloom.snapshot.v1"]` holding a versioned blob (`version: 1`).

## Core User Flows
1. **Export a backup:** Click `role=button[name="Export all data"]` -> verify a download named `bloom-backup-<YYYY-MM-DD>.json` containing `{ version, entries, settings, updatedAt }`.
2. **Import a backup:** Click the `Import data` label (hidden `input[type=file][accept=".json"]`) and choose a file -> confirm the dialog `Import N days of data? This will replace your current data.` -> verify the calendar and settings reflect the imported blob.
3. **Reject an invalid file:** Import a non-Bloom or wrong-version JSON -> verify an alert `Invalid backup file. Please select a valid Bloom export.` and that existing data is untouched.
4. **Wipe everything:** Click `[data-testid="settings-clear-all"]` (`Clear all data`) -> confirm `Delete all N logged day(s) and reset settings to defaults? …` -> verify all entries and colours/lengths return to defaults.
5. **Check the storage footer:** Verify the settings footer reads `Logged N day(s) · stored locally on this device` with the live entry count.

## Key Selectors & Endpoints
- **Export button:** `role=button[name="Export all data"]`
- **Import control:** `role=button[name="Import data"]` label wrapping a hidden `input[type="file"][accept=".json"]`
- **Destructive action:** `[data-testid="settings-clear-all"]`
- **Settings footer:** text `Logged N day(s) · stored locally on this device`
- **Storage key:** `localStorage["bloom.snapshot.v1"]`
- **Blob shape:** `Snapshot` — `{ version: 1, entries: DayEntry[], settings: Settings, updatedAt: string }`

## Edge Cases & Traps
- Import and clear both use **native `window.confirm`**, and a bad file uses **native `alert`**. Automation must register a dialog handler before clicking, or the page will block.
- Import replaces the entire snapshot, **including settings** (colours, cycle length, week start) — it is not a merge.
- The file input is reset (`e.target.value = ''`) after each pick, so re-importing the same file twice still fires `change`.
- `parseSnapshot` rejects blobs whose `version !== 1` or whose `entries` is not an array; entries with an invalid ISO date or missing `symptoms` array are silently dropped rather than failing the import.
- Legacy blobs without `settings` are accepted and defaulted via `sanitizeSettings`.
- `Clear all data` persists the empty snapshot immediately (`saveSnapshot` inside `clearAllData`), so closing the tab right after cannot resurrect the old data.
- Export uses a Blob + programmatic anchor click, so the file only exists as a browser download — there is no server endpoint and no upload.

## Code Ownership
- **UI / Entry:** `src/components/SettingsCard.tsx` (`Data` section), handlers in `src/App.tsx` (`handleExport`, `handleImport`, `handleClearAll`)
- **State / Logic:** `src/lib/storage.ts` (`serializeSnapshot`, `parseSnapshot`, `saveSnapshot`, `loadSnapshot`, `clearAllData`, `createLocalStorageAdapter`, `SNAPSHOT_VERSION`), `src/lib/settings.ts` (`sanitizeSettings`)
- **Tests:** `src/lib/__tests__/export-import.test.ts`, `src/lib/__tests__/storage.test.ts`, `src/lib/__tests__/settings.test.ts`
