# Design Note: BUG-014. Visit form on iPhone: our own Date and time fields
**Task:** [BUG-014 Visit form on iPhone: Date and times show the phone's region format, and past days can be chosen in the calendar](https://github.com/Reenbit/camp-2026-mmartsinko/issues/396) (Story 3.3: "Visits on a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-08

## 1. What this touches
**Client only, tests first.** Add visit and Edit visit (the Job screen and Add job › Add visit) use the phone's own fields: `type="date"` and `type="time"` in `visit-sheet.html` (lines 61, 82, 104). On an iPhone with a non-US region they show "2 Dec 2026" and "18:13", and iOS ignores `min`, so past days can be tapped and only **Save** says "Choose today or a later date." Story 3.3 (AC3, AC4), NFR6 and the BA decisions of 24 and 25 Nov ask for "12/02/2026", "6:13 PM" and inactive past days.

This replaces them with our own fields:
- **Date:** our own field that always shows MM/DD/YYYY, and our own calendar dialog (layout `add_visit_date_picker`) with past days inactive. The month grid inside it is **Cally** (`<calendar-date>`, a small calendar web component); the field, the dialog, the heading and Cancel and OK are ours.
- **Start time and End time:** our own field that always shows the 12-hour time ("6:13 PM") or the grey hint "Choose time", and our own time dialog (layout `add_visit_time_picker`): "Select time", three wheels (hour 1–12, minute 00–59, AM and PM) and Cancel and OK. The same on every phone, always 12-hour.

Files:
- **New package:** `cally` 0.10.1 (MIT, one dependency: `atomico`) in `src/client/package.json`.
- **New, `shared/ui/date-field/`:** the field and its calendar dialog with Cally's `<calendar-date>` and `<calendar-month>` inside, a Signal Forms control (`[formField]`). The only place that imports `cally`.
- **New, `shared/ui/time-field/`:** the field and its time dialog with the three wheels, a Signal Forms control, and `time-wheel.ts` (pure: `HH:mm` to hour, minute and AM or PM and back, and the row a scroll position stops on).
- **New, `shared/ui/picker-dialog/`:** the frame both dialogs share (title, scrim, focus kept inside, Esc, Cancel and OK), built like `ConfirmDialog`.
- **New, `shared/ui/dialog-focus/`:** `DialogFocus`, the inert background, the Tab wrap (through shadow roots) and the focus given back, moved out of `ConfirmDialog` and used by it and `picker-dialog`, so the two dialogs behave the same (review of the pull requests). `ConfirmDialog` now also makes an element added while it is open, such as a toast, inert.
- **Changed:** `visit-sheet.html`, `.scss`, `.ts` (the two fields in place of the three inputs, Back closes the calendar first) and the Visit sheet specs that set the native values.

**Layouts** (360 px, the HTML in `docs/design/epic3/story3/visit-date-time-fields/project/`, the PNGs in `layouts/visit-date-time-fields/`): `add_visit_fields` (the fields in the US format, one empty time with the hint), `date_dialog` (past days inactive, today ringed, the chosen day filled, ‹ inactive, Nov 29–30 and Jan 1–2 around December, Saturdays and Sundays in red), `date_dialog_next_month` (‹ active, the last days of December and the first days of February around January), `time_dialog_start` (an empty Start time on 8:00 AM), `time_dialog_end` (an empty End time one hour after a 6:13 PM start), `date_dialog_large_text` and `time_dialog_large_text` (200% text: three rows on the wheels).

**Not in this task:** the server (it already refuses past dates), the view-only sheet and the cards (they already use `formatDate` and `formatTime`), and the other number fields of BUG-003 and BUG-006 (fixed).

## 2. Data flow
1. **Open.** The Visit sheet gives the Date field its value (`yyyy-MM-dd`), `min` (the existing `minDate()`: today in the Provider's time zone, or the Visit's own earlier date) and `today` (`VISIT_NOW`). The field shows `formatDate(value)`, for example "12/02/2026", whatever the phone's region. Each time field shows `formatTime(value)` ("6:13 PM") or "Choose time".
2. **Tap Date.** The calendar dialog opens over the dimmed sheet on the month of the value: "Select date", the chosen day as "Wed, Dec 2" (ours), then Cally's `<calendar-date>` with `value`, `min` and `today` from the field, `locale="en-US"` and `first-day-of-week="7"` (Sunday): the month heading "December 2026" with our ‹ and › icons in its `previous` and `next` slots, the weekdays S M T W T F S and the days, with the last days of the month before and the first days of the month after filling the first and last weeks in dark grey (`show-outside-days`). Days before `min` are light grey and can't be tapped or reached by keyboard, ‹ is inactive on the month of `min`, today is ringed and the chosen day is filled blue.
3. **Pick.** A tap on a day (Cally's `change` event, with the day as `yyyy-MM-dd`) moves the fill and the heading; nothing is saved yet. A tap on a day of the month before or after picks it and turns to its month. **OK** sets the field's value to that `yyyy-MM-dd` and closes the dialog. **Cancel**, Esc, the scrim and Back close it with nothing changed. The focus goes back to the Date field.
4. **Tap a time.** The time dialog opens: "Select time" and three wheels on the field's value, for example 6 : 13 PM, with a light blue band across the middle row; the number on the band is full size, dark and bold, and the others shrink and grey with their distance from it, following the scroll as it moves. An empty Start time opens on 8:00 AM (the layout); an empty End time opens one hour after the Start time, or on 8:00 AM with no Start time. Each wheel scrolls and stops on a row (CSS scroll snap); a tap on a row brings it to the middle. **OK** sets the field's value to `HH:mm` (6:13 PM is `18:13`) and the field shows "6:13 PM"; **Cancel**, Esc, the scrim and Back change nothing. The focus goes back to the field.
5. **The rest is as today.** The model still holds `yyyy-MM-dd` and `HH:mm`, so the field rules, "Discard changes?", the overlap warning (loaded once per Date) and Save don't change. The check on Save ("Choose today or a later date.") stays for a sheet left open past midnight.

## 3. Alternatives

### A. How the Date field stops past days
#### Option A1: our own field and dialog (layout `add_visit_date_picker`) with Cally's calendar inside
- **Pros:**
  - Past days are really inactive on every phone, and the field and the calendar always show the US format.
  - Cally does the hard part of the grid: `min`, today, Sunday first, month paging, keyboard moves (arrows, Page Up and Page Down, Home and End) and screen reader names. It takes and gives `yyyy-MM-dd` strings, as our model, and `today` can be set to the Provider's day.
  - Small (under 9 KB min+gzip), MIT, styled with our tokens through its CSS parts and custom properties.
- **Cons:**
  - A new dependency, before version 1.0 and kept by one maintainer.
  - A web component: Angular needs `CUSTOM_ELEMENTS_SCHEMA` in that one component, and its shadow DOM is styled only through its parts.
  - It replaces the phone's own date picker of the BA decision of 25 Nov (question in section 7).
#### Option A2: our own field and dialog, with our own month grid
- **Pros:**
  - No dependency.
- **Cons:**
  - About 1.5 h more: the grid, month and year ends, keyboard moves and screen reader names, all ours to test and keep.
#### Option A3: keep the phone's date picker, show our text over it, and move a past day to `min` when it is picked
- **Pros:**
  - Small change; the phone's picker stays.
- **Cons:**
  - Past days stay active in the iPhone's calendar, so the bug's second part isn't fixed, and a date that jumps by itself confuses the Provider.
#### Option A4: Angular Material's date picker
- **Pros:**
  - Keyboard and screen reader support from the Angular team, and a time picker in the same package.
- **Cons:**
  - `@angular/material` and `@angular/cdk` (about 11 MB of packages) and their theme to map to our tokens, for one field.
  - It works on `Date` objects in the phone's time zone, so it needs a date adapter for our `yyyy-MM-dd` values and the Provider's today.

### B. The time fields
#### Option B1: the phone's time picker under our own text
The `type="time"` input is transparent and stretched over the field, so a tap opens the phone's picker; our text shows the 12-hour value.
- **Pros:**
  - Fixes the format and keeps the BA decision of 25 Nov; the bug's Expected allows a 24-hour picker.
  - Little code.
- **Cons:**
  - The picker looks different on each phone, and a 24-hour phone shows 18:13 in the picker while the field shows 6:13 PM.
#### Option B2: our own time dialog with hour, minute and AM/PM wheels (layout `add_visit_time_picker`)
- **Pros:**
  - The same picker on every phone, always 12-hour, matching the field and the layout.
  - The same gesture as the phone's own wheels, which the Provider already knows.
- **Cons:**
  - Wheels are the hardest part: scroll snap behaves a little differently on iOS and Android, and the keyboard and screen reader support is ours.
  - It replaces the phone's own time picker of the BA decision of 25 Nov (question in section 7).
#### Option B3: our own time dialog with three columns of ▲ and ▼ buttons
- **Pros:**
  - Simple and exact; every change is one tap, easy to test and to read aloud.
- **Cons:**
  - Up to 30 taps to reach a minute, and it isn't the layout.
#### Option B4: a library (Ionic's `ion-datetime` or `ion-picker`)
- **Cons:**
  - It brings Ionic's core and theme for one dialog; no small Angular wheel picker fits our tokens.

### C. How the wheels move
#### Option C1: wheels with ends (hours 1 to 12, minutes 00 to 59)
- **Pros:**
  - Plain scroll lists with scroll snap: the least code, nothing to re-centre.
- **Cons:**
  - From 59 back to 00 is a scroll through the whole column; the empty space above 1 and 00 differs from the layout, where 58 and 59 sit above 00.
#### Option C2: wheels that go round (the layout: 59 is followed by 00)
- **Pros:**
  - The layout and the phone's own wheels; any value is a short scroll away.
- **Cons:**
  - Each list is repeated, and the scroll is moved back to the middle copy without a jump when it stops: more code and more to test on the iPhone.

### D. Where the dialogs open
#### Option D1: a centred dialog over the sheet, with Cancel and OK
- **Pros:**
  - The layout; the form under it doesn't move, and the sheet never gets taller than 90%.
  - Built like the confirm dialog (scrim, focus kept inside, Esc), which already opens over this sheet for Delete.
- **Cons:**
  - Two taps to pick a date (the day, then OK).
#### Option D2: a calendar and wheels that unfold under their field
- **Pros:**
  - One tap fewer to pick a date.
- **Cons:**
  - It pushes the fields under it down, often below the fold on a 360 px phone; a wheel inside the scrolling sheet fights the sheet's own scroll; and it isn't the layout.

### E. Where the code lives
#### Option E1: `shared/ui/date-field/`, `shared/ui/time-field/` and `shared/ui/picker-dialog/`; the two fields are Signal Forms controls (`FormValueControl<string>`)
- **Pros:**
  - `[formField]` binds them as it binds an input, so `dirty`, the errors and `focusBoundControl()` (through the control's `focus()`) keep working.
  - Presentational (inputs and outputs, no API), so any later date or time field can use them.
- **Cons:**
  - `shared/ui/` gets two more components to document.
#### Option E2: the dialogs and the fields inside `visit-sheet/`
- **Cons:**
  - A bigger Visit sheet, and a later date field would copy it.

## 4. Chosen approach and why
1. **A1.** **Reason:** the developer's choice of 9 Dec. Our own field and dialog make past days inactive on an iPhone, as Story 3.3 and the bug ask, and follow the layout. Cally gives a tested, accessible month grid that already speaks `yyyy-MM-dd`, for a small package and no theme.
2. **B2.** **Reason:** the developer's choice of 9 Dec: one look on every phone, always 12-hour, as the field and the layout. The wheels keep the gesture of the phone's own picker. Each wheel is a `role="listbox"` labelled "Hour", "Minute" and "AM or PM" with its middle row selected (`aria-selected`); arrow keys move a row, Page Up and Page Down by 5 minutes, and Tab goes from wheel to wheel.
3. **C2.** **Reason:** the layout and the phone's own wheels: 59 is followed by 00 and 12 by 1. Each list is repeated enough times for about 120 rows on each side of its middle copy (21 copies of the hours, 5 of the minutes), so a fast fling never runs off an end; when the scroll stops on a row outside the middle copy, it is moved to the same row of the middle copy without animation. Three copies were too few: a fling ran into empty space until the wheel stopped (developer check on the phone, 9 Dec). The AM/PM wheel has two rows and no loop. The row a scroll position stops on is worked out in `time-wheel.ts` (pure, tested), so the component only reads `scrollTop` when the scroll ends (`scrollend`, with a short timer where a browser has no `scrollend`).
4. **D1.** **Reason:** the layouts, and the form stays in place under them. Both dialogs use `picker-dialog`, built like `ConfirmDialog` and sharing `dialog-focus` with it (`role="dialog"` labelled "Select date" or "Select time", scrim, focus inside, Esc as Cancel, the focus back on the field); Cally is only the grid inside the date dialog.
5. **E1.** **Reason:** the client rules (`shared/ui/` is generic and presentational; Signal Forms). The model keeps `yyyy-MM-dd` and `HH:mm`, so `visit-rules.ts` and the save, overlap and "over" logic don't change. One dialog frame for both pickers keeps the scrim, focus and Esc rules in one place.
6. **How Cally is set up.** `import 'cally'` only in `date-field.ts`, so it loads with the Visit sheet's chunk, not at app start. Its attributes are fixed to the US: `locale="en-US"`, `first-day-of-week="7"` (Sunday; `0` is deprecated), `format-weekday="narrow"` (S M T W T F S), `show-outside-days` (the days of the months around fill the first and last weeks; part `outside`, dark grey, never shown as chosen), Saturdays and Sundays in red (`--color-danger` on the parts `day-6` and `day-7` of the days and their weekday letters; a day of the months around at 80% of it mixed with white, a day before `min` at 45%, with `color-mix()`), and `today` is set from `VISIT_NOW`, so the ring and the inactive days follow the Provider's time zone, not the phone's. The day buttons are styled through its parts (`day`, `selected`, `today`) to 48 px with our tokens; days before `min` are `disabled` buttons, greyed with `::part(day):disabled`. The heading over the grid ("Wed, Dec 2") comes from `shared/formatting/` (no `toLocale*`).

## 5. Risks and impact
1. **The Visit sheet specs:** they set `yyyy-MM-dd` on the date input. They move to a helper that opens the calendar and taps a day (or sets the value through the control), so the 3.3 specs need careful updating and must stay green.
2. **The wheels on real phones:** scroll snap, momentum and the silent re-centring (C2) behave a little differently in iOS Safari and Android Chrome, and a stop between two rows must always settle on one. jsdom has no layout, so the tests cover `time-wheel.ts`, the keyboard and taps on rows; the scrolling itself is checked on an iPhone and an Android phone. If the re-centring jumps on a phone, C1 (wheels with ends) is the fallback with no change to the rest.
3. **Screen readers and the wheels:** a scrolling list is not a native control. Each wheel is a labelled listbox with the middle row selected, so VoiceOver reads "Hour, 6" and the arrow keys and swipes up and down move it; checked with VoiceOver on the iPhone.
4. **Back while a dialog is open:** the Job screen and the New job form call `requestClose()` on Back. It must close the date or time dialog first, as it closes "Delete this visit?" now, or Back would ask "Discard changes?" behind the open dialog.
5. **Time zones:** `min` and today come from `VISIT_NOW` (the Provider's zone), as now. Left alone, Cally takes today from the phone's clock, so a Provider whose phone is in another zone could see the wrong day ringed near midnight; `today` is always set from `VISIT_NOW`, and a test pins it.
6. **Cally as a dependency:** before version 1.0, one maintainer and one dependency (`atomico`). It sits behind `date-field` only, so replacing it later (with our own grid, A2) touches one component. `npm audit` in CI covers it; the version is pinned in `package-lock.json`.
7. **Cally in the tests:** it renders in a shadow root with constructed style sheets, which jsdom may not fully support. A short spike first: if its days can't be clicked in jsdom, the field's specs set the value through Cally's `change` event, and the grid itself is checked on the iPhone.
8. **Large text and narrow screens:** seven 48 px columns need 336 px plus padding; at 360 px and with large text the grid may need smaller gaps. Cally's grid takes its width from our styles. The wheel rows are sized in `rem`, so large text makes them taller and the dialog shows fewer rows around the middle. Both are checked against the layouts at 360 px.
9. **The BA decisions of 25 Nov change:** the phone's own date and time pickers are replaced by ours. If the BA keeps the phone's date picker, only A3 is possible and the past days stay active on iPhones (question in section 7).
10. **The confirm dialog changes with the shared helper:** `ConfirmDialog` (Delete visit, Discard changes?, Archive customer, Approve and others) now uses `dialog-focus` too: an element added while it is open, such as a toast or a banner, is made inert as well, and Tab reaches anything focusable in its content slot (today it holds only text). Its specs stay green, a test covers the new case, and one confirm dialog is worth a look on staging.
11. **Existing behaviour:** the model, the API and the saved values don't change; the view-only sheet, the Visit cards and Home are untouched.

## 6. Technologies
- Angular 22.2.4 (standalone, OnPush, signals, Signal Forms `FormValueControl` and `[formField]`), TypeScript 6.0.3.
- SCSS with the design tokens (`styles/_tokens.scss`, `_fields`).
- `shared/formatting/` (`formatDate`, `formatTime`, `formatWeekdayDate`), `shared/ui/icon` (`calendar`, `clock`, `chevron-left`, `chevron-right`).
- CSS scroll snap and the `scrollend` event for the wheels.
- Vitest 5.0.5 with jsdom 30.1.3.
- Cally 0.10.1 (MIT; `<calendar-date>` and `<calendar-month>`, with `atomico` as its one dependency) – new.

## 7. Questions for the BA/QA intern
- **Requirements:** the BA decision of 25 Nov says a tap opens the phone's own date or time picker. The iPhone ignores `min` in its date picker and shows its region's format, so past days can only be inactive in our own calendar. Proposed: our own calendar and our own 12-hour time wheels on every phone, as the layouts `add_visit_date_picker` and `add_visit_time_picker` draw them.
- **Acceptance criteria:** where does an empty time open? Proposed: Start time on 8:00 AM (the layout); End time one hour after the Start time, or on 8:00 AM with no Start time.
- **Acceptance criteria:** every minute (00–59, as the layout), or steps of 5 minutes? Proposed: every minute.
- **Acceptance criteria:** the week starts on Sunday (S M T W T F S), as in the layout and US calendars. Proposed: yes.
- **Acceptance criteria:** how far ahead can a date be picked? Proposed: no limit; › is always active.
- **Testing:** the bug wasn't checked on Android. The new Date and time fields are the same on every phone, so the retest should cover an Android phone too, and the wheels with VoiceOver on the iPhone.

## 8. Estimate
11 hours.

- design note – 0.5 h;
- layouts (7 screens) – 0.5 h;
- Cally spike: install, render in the dialog and in jsdom – 0.5 h;
- the picker dialog frame (scrim, focus, Esc, Cancel and OK) with its tests – 1 h;
- the date field and its dialog with Cally, styled to the layout, with tests (MM/DD/YYYY, past days inactive, ‹ at the month of `min`, `today` from `VISIT_NOW`, OK, Cancel, the focus back on the field) – 2.5 h;
- `time-wheel.ts` with tests (`HH:mm` and back, 12 AM and 12 PM, the row a scroll stops on, the loop) – 1 h;
- the time field and its wheel dialog (scroll snap, re-centring, tap on a row, keyboard, listbox names, empty defaults) with tests – 2.5 h;
- the Visit sheet wiring, Back closing a dialog, the 3.3 spec updates – 1 h;
- the focus and inert code of both dialogs moved into `dialog-focus`, with tests (review of the pull requests) – 0.5 h;
- checks (format, lint, tests, build, `npm audit`) and a check on an iPhone and an Android phone on staging – 1 h.
