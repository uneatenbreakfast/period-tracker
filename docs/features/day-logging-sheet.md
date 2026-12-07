# Day Logging Sheet (Flow, Symptoms, Notes)

## Overview
Log or edit one day's period flow, symptoms and free-text notes in a bottom-sheet form opened from the calendar footer.

## Entry Points & Preconditions
- **Route / Command:** `/` -> Calendar tab. Select a day, then click `Open notes & mood` in the footer below the calendar.
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** None. The button only appears when the calendar supplies `onOpenForm` (always true in `App.tsx`).

## Core User Flows
1. **Open the form:** Click a day cell (`button[aria-label="2026-03-14"]`) -> click `button` with text `Open notes & mood` -> verify the sheet `[data-sheet]` appears with the long-form date heading (e.g. `Saturday, March 14`) and the subtitle `Nothing logged yet` (or `Logged day — tap chips to edit`).
2. **Set period flow:** Click one of the four flow chips — `▪️ Spotting`, `💧 Light`, `💧💧 Medium`, `💧💧💧 Heavy` -> verify the chip turns solid rose and the matching calendar cell gains a period fill.
3. **Clear a flow:** Click the currently active flow chip again -> verify the chip deselects and the day's fill is removed (the entry is dropped entirely if it has no symptoms and no notes).
4. **Toggle symptoms:** Click any of the ten symptom chips (`Cramps`, `Headache`, `Bloating`, `Fatigue`, `Mood swings`, `Tender breasts`, `Breakouts`, `Backache`, `Nausea`, `Cravings`) -> verify the chip turns gray/solid and stays selected across reopen.
5. **Save notes:** Type into the textarea (placeholder `Anything you want to remember about this day…`) -> click `Save notes` -> verify the calendar cell shows the note dot `[data-testid="calendar-note-dot"]`.
6. **Clear the day:** With an entry present, click `Clear this day` -> verify the sheet closes and the day's fill/note dot disappear.

## Key Selectors & Endpoints
- **Sheet root:** `[data-sheet]` (also used by the colour picker — scope with the date heading when both could mount)
- **Close button:** `role=button[name="Close"]` (renders `✕`)
- **Section headings:** `Period flow`, `Symptoms`, `Notes`
- **Flow chips:** buttons by visible text — `Spotting`, `Light`, `Medium`, `Heavy`
- **Symptom chips:** buttons by visible text — `Cramps`, `Headache`, `Bloating`, `Fatigue`, `Mood swings`, `Tender breasts`, `Breakouts`, `Backache`, `Nausea`, `Cravings`
- **Notes field:** `textarea[placeholder="Anything you want to remember about this day…"]`
- **Save button:** `role=button[name="Save notes"]` (only rendered while notes are dirty)
- **Destructive action:** `role=button[name="Clear this day"]`
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- Flow and symptom clicks persist **immediately** (no Save). Notes are only written by `Save notes` — closing without saving prompts `window.confirm('Save notes before leaving this day?')` then `window.confirm('Discard unsaved notes?')`.
- Clicking the backdrop closes the sheet and runs the same unsaved-notes prompts; a dialog handler is required in automation whenever the notes field is dirty.
- The sheet closes on day selection change, so it cannot stay open while browsing other days.
- Tapping the active flow chip is a clear, not a no-op — do not use double-click to "confirm".
- `Clear this day` renders only when an entry exists for the date.
- Flow chips have no `data-testid`; text/emoji text is the only stable hook.

## Code Ownership
- **UI / Entry:** `src/components/DaySheet.tsx`, opened from `src/App.tsx` (`formDate` state) and `src/components/Calendar.tsx` (footer button)
- **State / Logic:** `src/App.tsx` (`toggleFlow`, `toggleSymptom`, `saveNotes`, `clearDay`), `src/lib/storage.ts` (`upsertReact`, `removeEntry`), `src/lib/symptoms.ts` (`FLOW_LEVELS`, `SYMPTOMS`), `src/lib/ui.ts` (`orderedSymptomKeys`)
- **Tests:** `src/lib/__tests__/storage.test.ts`, `src/lib/__tests__/ui.test.ts`, `src/lib/__tests__/calendar.test.ts`
