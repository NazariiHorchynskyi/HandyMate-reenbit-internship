---
title: 'BUG-014 Visit form: our own Date and time fields'
type: 'bugfix'
created: '2026-12-09'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '164d09c673c2d9673261906e3523b7900bfaec65'
context:
  - '{project-root}/docs/design/epic3/story3/design-note-visit-date-and-time-fields.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Visit sheet uses native `type="date"` and `type="time"` inputs. On an iPhone with a non-US region they show "2 Dec 2026" and "18:13", and iOS ignores `min`, so past days can be tapped and only Save refuses them (#396; Story 3.3 AC3–AC4, NFR6).

**Approach:** Tests first. Replace the three inputs with our own Signal Forms controls: a Date field that opens our calendar dialog (Cally's `<calendar-date>` grid inside), and Start and End time fields that open our time dialog with hour, minute and AM/PM wheels. Both dialogs share one frame. The model keeps `yyyy-MM-dd` and `HH:mm`, so the rules, overlap warning and Save don't change.

## Boundaries & Constraints

**Always:**
- Decisions (developer, 8–9 Dec; design note A1, B2, C2, D1, E1): look as `layouts/visit-date-time-fields/*_360.png` (HTML in `docs/design/epic3/story3/visit-date-time-fields/project/`).
- **Fields:** a button-like box with our text and icon (calendar, clock): Date `formatDate` ("12/09/2026"), times `formatTime` ("6:13 PM") or the grey hint "Choose time"; label stays "Date *", "Start time *", "End time *" and is the control's accessible name together with the value. Red border and `aria-invalid` only when the sheet shows an error (the sheet passes it; never bound from form validity).
- **Picker dialog frame** (`shared/ui/picker-dialog/`): centred `role="dialog"` `aria-modal` labelled by its title ("Select date" / "Select time"), scrim, Cancel and OK text buttons, built like `ConfirmDialog` (focus in on open, Tab wraps, focus pulled back, outside made `inert`, Esc and scrim = Cancel, focus back to the opener). Inside the open `Sheet` it stops its own Esc and Tab.
- **Date dialog:** "Sat, Dec 12" heading from `formatWeekdayDate`; Cally `<calendar-date>` + one `<calendar-month>` with `locale="en-US"`, `first-day-of-week="7"`, `format-weekday="narrow"`, `show-outside-days`, `min` from the sheet's `minDate()`, `today` from `VISIT_NOW` (never the phone clock); our ‹ › icons in its `previous`/`next` slots. Day parts styled to 48 px cells with tokens: chosen filled `--color-primary`, today ringed, `:disabled` days `--color-ink-disabled`, `outside` days `--color-ink-secondary`; Saturdays and Sundays (`day-6`, `day-7`, and their weekday letters) `--color-danger`, outside at `color-mix` 80% with white, disabled at 45%. Day number size capped so 200% text doesn't overlap. A day tap only moves the choice; OK writes it.
- **Time dialog:** three `role="listbox"` wheels "Hour" (1–12), "Minute" (00–59), "AM or PM", middle row `aria-selected` on a `--color-primary-tint` band; CSS scroll snap; hour and minute wheels loop (list rendered three times, re-centred silently to the middle copy on scroll end — `scrollend` or a short timer fallback); AM/PM has two rows, no loop. Tap on a row selects it and scrolls it to the middle. Keys: ↑/↓ one row, Page Up/Down 5 (minutes), Home/End. Rows sized in `rem`. Opening value: the field's value; empty Start → 08:00; empty End → Start + 1 h (wrapping past midnight) or 08:00 with no Start. OK writes `HH:mm` (12 AM = `00`, 12 PM = `12`).
- **Back:** `VisitSheet.requestClose()` closes an open date or time dialog first (as Cancel), like "Delete this visit?".
- `cally` imported only in `date-field.ts`; `CUSTOM_ELEMENTS_SCHEMA` only there. Pure logic (`HH:mm` ↔ parts, row at a scroll offset, loop index) in `time-wheel.ts`. No `toLocale*`; tokens and `rem()` only.

**Never:** server or API changes; changing `visit-rules.ts` rules or the Save, overlap and "over" logic; the view-only sheet; native date/time inputs anywhere in the sheet; Angular Material or another picker library; changing existing spec assertions other than how values are entered.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Format | value `2026-12-02`, `18:13` | "12/02/2026", "6:13 PM" on any locale | N/A |
| Past day | today 12/09, `min` 12/09 | Dec 1–8 and Nov 29–30 disabled; ‹ disabled in December | can't be chosen |
| Provider zone | phone date ≠ `VISIT_NOW` date | ring and `min` follow `VISIT_NOW` | N/A |
| Cancel | pick Dec 12, Cancel / Esc / scrim / Back | value unchanged, dialog closed, focus on field | N/A |
| Empty start | Start '' | opens 8 : 00 AM | N/A |
| Empty end | Start 23:30, End '' | opens 12 : 30 AM | N/A |
| Noon/midnight | 12 : 00 AM / 12 : 00 PM, OK | `00:00` / `12:00` | N/A |
| Saving | `saving` true | fields don't open | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/visit-sheet/visit-sheet.{html,ts,scss}` -- the three native inputs (html 56–120) and the `.box/.picker/.box-hint` styles to replace; `minDate()`, `now` (`VISIT_NOW`), `readonly(path, saving)`, `requestClose()` (closes `confirmingDelete` first), `focusBoundControl()` on errors.
- `src/client/src/app/shared/ui/confirm-dialog/confirm-dialog.ts` -- pattern for the dialog frame (inert, focus guard, Esc/Tab inside a Sheet).
- `src/client/src/app/shared/formatting/{date,time}.ts` -- `formatDate`, `formatWeekdayDate`, `formatTime`; reuse, don't duplicate.
- `src/client/src/app/shared/ui/icon/icon.ts` -- `calendar`, `clock`, `chevron-left`, `chevron-right`.
- `src/client/src/styles/_fields.scss`, `_tokens.scss` -- `field-input`, `field-label`, typography mixins, colour tokens.
- Specs that type into the native inputs (`input.value = …` + `input` event on "Date", "Start time", "End time"): `visit-sheet/visit-sheet.spec.ts`, `visit-sheet-overlap.spec.ts`, `visit-sheet-now.spec.ts`, `job-page/job-page-visits.spec.ts`, `job-page/job-page-status.spec.ts`, `job-form/job-form-visits.spec.ts`, any other `jobs/**` spec found by `rg "Start time|'Date'"`.
- `src/client/package.json` -- add `cally` (^0.10.1).

## Tasks & Acceptance

**Execution:**
- [x] Spike: `npm install cally@^0.10.1`; render `<calendar-date>` in a throwaway spec under jsdom; record in Implementation Notes whether days can be clicked or the `change` event must be dispatched. Delete the spike.
- [x] `src/client/src/app/shared/ui/time-field/time-wheel.ts` + spec -- pure helpers for the matrix rows (parts ↔ `HH:mm`, defaults, row at offset, loop re-centre).
- [x] `src/client/src/app/shared/ui/picker-dialog/` (ts, scss, spec) -- the frame with `heading`, `confirmed`, `cancelled`, content slot.
- [x] `src/client/src/app/shared/ui/date-field/` (ts, html, scss, spec, `date-field.testing.ts` with `pickDate(container, label, 'yyyy-MM-dd')`) -- `FormValueControl<string>` with `min`, `today`, `readonly`, error inputs, `focus()`.
- [x] `src/client/src/app/shared/ui/time-field/` (ts, html, scss, spec, `time-field.testing.ts` with `pickTime(container, label, 'HH:mm')`) -- `FormValueControl<string>` with `after` (the Start time, for the End default), `readonly`, error inputs, `focus()`.
- [x] `visit-sheet.{html,ts,scss}` -- use the two fields, pass `minDate()`, today, errors; `requestClose()` closes an open picker first; remove the native-input styles.
- [x] The specs above -- enter Date and times through `pickDate`/`pickTime`; add Visit sheet tests for "Back closes the open picker first" and the US format on a field.

**Acceptance Criteria:**
- Given an iPhone in any region, when Add visit opens, then Date shows MM/DD/YYYY and filled times show 12-hour text.
- Given the date dialog, when a past day is tapped, then nothing is chosen and Save never sees a past date from the picker.
- Given the Visit sheet with Purpose typed, when a picker is opened and cancelled, then "Discard changes?" logic and the model are unchanged.
- Given `npm run check`, then format, lint, all tests and the build pass with no new budget warnings.

## Implementation Notes

- **Cally spike (jsdom 30):** `<calendar-date>` renders in jsdom with its shadow roots and styles; its day buttons can be clicked with `.click()` and fire `change` with `value` as `yyyy-MM-dd`; a day before `min` is a `disabled` button, so a click on it does nothing; ‹ on the month of `min` has `aria-disabled="true"`; › turns the month. Day `aria-label`s are "December 15" (no year). No `change` has to be dispatched by hand: `pickDate` taps ‹/›, the day and OK. The spike spec was deleted.
- **`minDate`, not `min`:** Signal Forms binds a custom control's `min` input from the form's own rules (`FIELD_STATE_KEY_TO_CONTROL_BINDING`), which would overwrite the sheet's `minDate()` with `undefined`. `DateField` takes the earliest day as `minDate`; `readonly` still comes from the form.
- **Field accessible name:** the button is named by `aria-labelledby="<page label id> <hidden "required" id> <value text id>"` ("Date required 12/09/2026"); "required" comes from the form's `REQUIRED` rule through the control's `required` input, as the page's `*` is hidden and a button takes no `aria-required`. The page's `<label for>` still points at it, so a tap on the label opens the dialog. Specs read the value from the control (`fieldValue`), not from the button.
- **Extra files:** `shared/ui/time-field/wheel.ts` (+ scss), the one-wheel `role="listbox"` component used three times by the time dialog; `shared/ui/picker-dialog/picker-dialog.testing.ts`, the helpers both testing files share (find a field by accessible name, its dialog, Cancel/OK); `field-button` mixin in `styles/_fields.scss` for the two field looks.
- **Spec helpers:** besides `pickDate`/`pickTime` (through the UI), `forceDate`/`forceTime` set a value no picker gives (empty, or a day before the earliest one: a sheet left open past midnight) through the control (`getDebugNode(...).componentInstance.value.set`). The Visit specs' `type()` helpers route Date and the times to them; the native-input assertions (`.type === 'date'`, `getAttribute('min')`, `.readOnly`) became "is a picker field" (`aria-haspopup="dialog"`), the calendar's `min` (`earliestDay()`, opens and cancels the date dialog) and `aria-disabled`.
- **Wheel height:** rows are `rem(44px)` and the column is exactly 5 rows, or exactly 3 rows under `@media (max-height: rem(660px))` (5 rows × 3: when 5 rows would take more than a third of the screen). It replaced `min(5 rows, max(3 rows, 30dvh))`, which gave a fraction of a row on short phones (360×640) and was invalid where `dvh` is missing. A rem in a media query follows the browser's default font size setting and zoom, not iOS Dynamic Type. The list is padded by half a column less half a row, so row `i` is centred at `scrollTop = i × rowHeight` and `rowAt` is a rounding.
- **Day number cap:** `::part(td)` can't be a size container (table cells ignore containment), so the day number is `min(var(--typography-meta-font-size), 8.5vw)`. The day button fills its cell at `--spacing-tap-target` high; the chosen fill and today's ring are a `::before` circle `min(rem(40px), 100%)` with `aspect-ratio: 1` behind the number.
- **Not checkable in jsdom:** scrolling, snap and the silent re-centring of the wheels, Cally's look through its parts, and the first focus on the calendar's day (jsdom gets the dialog or the day). These are the iPhone/Android manual checks.

## Spec Change Log

## Review Triage Log

| # | Source | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | gap | Wheel scroll settle (`settle`, `scrollend`, timer fallback, re-centre) has no test | medium | pre-verified: no wheel spec; jsdom rows are 0 high so `settle()` returns early on every tested path | patch (with 9) |
| 2 | gap | Nothing checks the Visit sheet passes `VISIT_NOW` today to the calendar | low | pre-verified: Visit specs read only `calendar-date.min`; a wrong `[today]` binding passes every test | patch |
| 3 | blind | Rapid ↓ at the loop wrap scrolls back ~59 rows before settling | low | real visual spin on keyboard only (value ends right); fix adds a scroll-position branch; keyboard on a phone is rare | rejected |
| 4 | blind | `30dvh` without a `vh` fallback leaves `--wheel-height` invalid on browsers without `dvh` | low | `sheet.scss` writes `100vh` then `100dvh`; time-field.scss has no fallback; one-line fix | patch |
| 5 | blind | Wheel height not a whole odd number of rows on short phones (360×640: ~4.4 rows) | low | `min(5 rows, max(3 rows, 30dvh))` gives partial rows; small phones are common for the target user | patch |
| 6 | blind | Value before `minDate` (an over unsaved Visit) makes Cally focus a disabled day: no day reachable by keyboard | low | `[focusedDate]="choice() \|\| minDate() \|\| today()"`; Cally gives tabindex 0 only to the focused day; direct fix: the later of choice and minDate | patch |
| 7 | blind | picker-dialog.scss uses `--spacing-5` as a radius and `rem(20px)` padding | low | confirm-dialog uses `--rounded-lg` and spacing tokens; token misuse diverges from DESIGN tokens | patch |
| 8 | blind | DateField and TimeField duplicate the button shell and methods | low | real duplication but no named failure; fix is a refactor, not a direct correction | rejected |
| 9 | blind | `Wheel` has no spec; `.chosen` set on all three copies | medium | same root cause as 1; the extra `.chosen` rows sit 60 rows away from the band and never show (that part false) | patch (with 1) |
| 10 | blind | No Visit-sheet test that Esc or the picker scrim leaves the sheet alone | low | only covered against a generic parent in picker-dialog.spec; a test is a direct addition | patch |
| 11 | blind | client.md / CLAUDE.md lack `cally`, `atomico` and the new `shared/ui` folders | low | true; agent-context files | defer (flow step 6) |
| 12 | blind | Comments not re-wrapped (visit-sheet.ts ~150-char line, visit-sheet.spec.ts header) | low | lines exceed the ~120 wrap used around them; direct fix | patch |
| 13 | blind | Hour wheel moves 5 hours on Page Up/Down | false | the spec sets Page Up/Down 5 for minutes and says nothing for hours; a 5-row page step on a listbox is not a defect | rejected |
| 14 | blind | `type()` helper silently uses `setDate` for past dates | low | test-only; past dates can't come from the picker by design; fix means rewriting call sites | rejected |
| 15 | edge | OK tapped while a wheel still coasts writes the last settled value, not the row on the band | medium | `confirm()` reads `hour/minute/period` signals, set only in `settle()` on `scrollend` or after 120 ms | patch |
| 16 | edge | `openPicker` copies an invalid value into `choice` | false | the model holds `yyyy-MM-dd` from the server or Cally, or `''`; no path gives an invalid string | rejected |
| 17 | edge | OK with an empty field and no day tapped closes with the field still empty | low | Date always opens with a value in the sheet (today); fix adds a branch | rejected |
| 18 | edge | `DATE_PATTERN` accepts impossible dates (2026-02-30) | false | values only come from the API (`DateOnly`) or Cally; no impossible date reaches the field | rejected |
| 19 | edge | `TABBABLE` matches `tabindex="-1"` buttons (Cally's roving days) | low | the selector is wrong for Tab order; one-selector fix | patch |
| 20 | edge | Claim "Save never sees a past date from the picker" vs an overnight Visit's earlier `minDate` | false | `minDate()` = the Visit's own earlier date by design (note, Story 3.3); the matrix row is about today's `min` | rejected |

## Design Notes

Field host pattern (Signal Forms custom control):
```ts
export class TimeField implements FormValueControl<string> {
  readonly value = model('');
  readonly readonly = input(false);
  readonly showError = input(false);      // not "invalid": that is bound from form state
  readonly describedBy = input<string | null>(null);
  focus(): void { this.button().nativeElement.focus(); }
}
```

Loop: render `[...rows, ...rows, ...rows]`; on scroll end take `index = round(scrollTop / rowHeight)`, `value = rows[index % n]`, then set `scrollTop = (n + index % n) * rowHeight` with `behavior: 'instant'`.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests, build pass
- `cd src/client && npm audit --audit-level=high` -- expected: no high findings

**Manual checks (if no CLI):**
- iPhone (region Ukraine) and Android on staging: the layouts' seven states; wheels snap and loop without a jump; VoiceOver reads "Hour, 7".
