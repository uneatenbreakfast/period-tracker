# Period Range Editing

## Overview
Adjust or delete an already-committed period run by long-pressing it and dragging its start/end handles, then confirming in an inline "Edit period" modal.

## Entry Points & Preconditions
- **Route / Command:** `/` -> Calendar tab -> long-press (400 ms) any day cell that already has flow.
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** At least one period range must exist (created by a calendar drag or the day sheet).

## Core User Flows
1. **Enter edit mode:** Long-press a period day (`button[aria-label="2026-03-10"]`, `pointerdown` then hold > 400 ms) -> verify the inline modal `[data-edit-modal]` appears while the finger is still down, labelled `Edit period` with the range text `[data-edit-range]` (e.g. `Tue, Mar 10, 2026 – Sat, Mar 14, 2026`).
2. **Shorten / extend the run:** Drag the cell marked `[data-edit-handle="start"]` or `[data-edit-handle="end"]` to another day -> verify the capsule preview follows the edited bounds (WYSIWYG; nothing is saved yet).
3. **Save the edit:** Click `role=button[name="Save edit"]` (visible text `Save`) -> verify the run now spans exactly the edited bounds and days outside the new range are unmarked.
4. **Cancel:** Click `role=button[name="Cancel edit"]` (visible text `Cancel`) -> verify the original run is unchanged.
5. **Delete the run:** Click `role=button[name="Delete period"]` (visible text `Delete`) -> verify flow clears for the whole range and the undo toast appears with `Deleted N day(s)` plus an `Undo` button.
6. **Undo a delete:** Click the toast's `Undo` button within 5 s -> verify the captured entries are restored.

## Key Selectors & Endpoints
- **Edit modal:** `[data-edit-modal]` (absolutely positioned inside the week row; `pointer-events-none` container)
- **Edited range text:** `[data-edit-range]`
- **Modal actions:** `role=button[name="Save edit"]`, `role=button[name="Cancel edit"]`, `role=button[name="Delete period"]`
- **Draggable caps:** `[data-edit-handle="start"]`, `[data-edit-handle="end"]` (also carry a grip bar)
- **Undo toast:** absolute bottom toast with the message text and a `Undo` button (no test id)
- **Persistence:** `localStorage["bloom.snapshot.v1"]`

## Edge Cases & Traps
- Edit mode is entered at long-press **arm time**, not on release; the modal can be on screen while the pointer is still down.
- While editing, plain taps on other days do nothing (`onClick` returns early when `edit` is set) — day selection is blocked until Save/Cancel.
- The modal container is `pointer-events-none`; only its buttons accept clicks, so clicking the modal body does nothing.
- The modal flips above the row on the last week (`bottom-full`) and below otherwise — its position is not a stable selector.
- Save passes the **original** bounds alongside the new ones (`commitRangeEdit`), which sheds days the shortened/shifted run no longer covers. Editing through the plain additive drag path would leave the old tail marked.
- Delete builds the undo payload with `captureDeletedEntries` **before** mutating; the toast auto-dismisses after 5000 ms.
- Days that had symptoms or notes keep their entry minus the flow; only pure-flow days are removed outright.

## Code Ownership
- **UI / Entry:** `src/components/Calendar.tsx` (hold timer, `beginEdit`, handle drags, modal JSX)
- **State / Logic:** `src/lib/editRange.ts` (`runBoundsAt`, `beginEdit`, `extendEditRange`, `moveStart`, `moveEnd`, `commitEdit`, `deleteRange`, `editAnchorWeek`), `src/lib/storage.ts` (`commitRangeEdit`, `deleteRangeFlow`, `captureDeletedEntries`, `upsertEntry`), `src/App.tsx` (`commitRange`, `deleteRange`, `performUndo`, `undoState`)
- **Tests:** `src/lib/__tests__/editRange.test.ts`, `src/lib/__tests__/storage.test.ts`, `src/lib/__tests__/calendar.test.ts`
