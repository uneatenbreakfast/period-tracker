# Settings & Appearance

## Overview
Tune the prediction defaults (cycle length, period length), the first weekday, and every colour the calendar, trend bars and health ring use.

## Entry Points & Preconditions
- **Route / Command:** `/` -> `Settings` tab (`[data-tab="settings"]`).
- **Auth / Role:** None (local-only data).
- **Flags / Setup:** None. Settings persist automatically with the snapshot.

## Core User Flows
1. **Change cycle length:** Click `[data-testid="settings-cycle-length-plus"]` / `[data-testid="settings-cycle-length-minus"]` -> verify `[data-testid="settings-cycle-length-value"]` updates and predictions on the Calendar shift. Range 15–60 (buttons disable at the bounds).
2. **Change period length:** Click `[data-testid="settings-period-length-plus"]` / `-minus` -> verify `[data-testid="settings-period-length-value"]` updates. Range 1–15; this value also caps the calendar drag length.
3. **Change the first weekday:** Click the switch `[data-testid="settings-week-start-toggle"]` -> verify `aria-checked` flips and the weekday strip `[data-calendar-weekdays]` reorders (`Sun … Sat` vs `Mon … Sun`).
4. **Open the colour picker:** Click a swatch such as `[data-testid="settings-style-period-input"]` -> verify a dialog (`role=dialog`, `aria-label="Period color"`) opens with the HSV box, hue bar, hex field and palette chips.
5. **Pick a colour:** Drag inside `[data-testid="color-picker-sv"]` or `[data-testid="color-picker-hue"]`, or click a preset `[data-testid="color-picker-preset-<hex>"]` -> verify the swatch updates live and the calendar re-tints immediately (no save step).
6. **Type a hex code:** Enter `#f2318e` (or shorthand `#f28`) into `[data-testid="color-picker-hex-input"]` -> verify the value commits when it matches `#rgb` / `#rrggbb`.
7. **Close the picker:** Click `Done` or the `role=button[name="Close"]` ✕, or click the backdrop -> verify the dialog unmounts and the chosen colour is kept.

## Key Selectors & Endpoints
- **Tab button:** `[data-tab="settings"]`
- **Steppers:** `[data-testid="settings-cycle-length"]`, `-minus`, `-value`, `-plus`; `[data-testid="settings-period-length"]`, `-minus`, `-value`, `-plus`
- **Week start switch:** `[data-testid="settings-week-start-toggle"]` (`role=switch`, `aria-checked`)
- **Colour rows:** `[data-testid="settings-style-<key>"]`; swatch buttons `[data-testid="settings-style-<key>-input"]` with `aria-label="Change <Label> color"`
- **Colour keys:** `period`, `predictedBg`, `fertile`, `ovulation`, `monthTint`, `trendFertile`, `trendOvulation`, `ringFollicular`, `ringOvulation`, `ringLuteal`
- **Picker dialog:** `role=dialog[name="<Label> color"]` (portaled to `document.body`)
- **Picker controls:** `[data-testid="color-picker-sv"]`, `[data-testid="color-picker-hue"]`, `[data-testid="color-picker-hex-input"]`, `[data-testid="color-picker-preset-<hex>"]`
- **Persistence:** `localStorage["bloom.snapshot.v1"]` (settings live in the same blob as entries)

## Edge Cases & Traps
- Colour changes commit **on every pointer move** — a single click on a swatch already persists. There is no Save/Cancel, only `Done`.
- Two different fields are both labelled `Ovulation` (calendar day and health ring), so `aria-label="Change Ovulation color"` is ambiguous. Use the `data-testid` (`settings-style-ovulation-input` vs `settings-style-ringOvulation-input`).
- The picker is rendered through `createPortal` into `document.body`, outside the settings card — scope queries from `body`, not from the tab panel.
- The picker root also carries `[data-sheet]`, which the calendar swipe handler treats as an interactive surface (swipes there never change tabs).
- Hex input accepts 3- and 6-digit values, upper or lower case; invalid text is ignored (no error message) and resets to the current colour on blur.
- Stepper buttons are `disabled` at the min/max (`SETTINGS_LIMITS`), so clicks silently do nothing at the bounds.
- `Month tint` only paints even months; `Period` also drives the trend-bar period segment and the ring's period phase, so one change moves three surfaces.
- Values are sanitised on load (`sanitizeSettings`): out-of-range numbers clamp, bad hex falls back to the shipped default.

## Code Ownership
- **UI / Entry:** `src/components/SettingsCard.tsx` (steppers, switch, style rows), `src/components/ColorPickerModal.tsx`, mounted from `src/App.tsx`
- **State / Logic:** `src/lib/settings.ts` (`DEFAULT_SETTINGS`, `DEFAULT_CALENDAR_STYLE`, `SETTINGS_LIMITS`, `sanitizeSettings`, `sanitizeCalendarStyle`), `src/lib/color.ts` (`hexToHsv`, `hsvToHex`, `saturate`, `darken`, `desaturate`), `src/types.ts` (`Settings`, `CalendarStyle`)
- **Tests:** `src/lib/__tests__/settings.test.ts`, `src/lib/__tests__/color.test.ts`, `src/lib/__tests__/ui.test.ts`
