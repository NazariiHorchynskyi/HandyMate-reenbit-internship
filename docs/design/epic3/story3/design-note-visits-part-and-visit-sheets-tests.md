# Design Note: 3.3-T2b. Tests: Visits part and the Add visit and Edit visit sheets on the New Job form
**Task:** [3.3-T2b Tests: Visits part and the Add visit and Edit visit sheets on the New Job form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/226) (Story 3.3: "Visits on a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-26

## 1. What this touches
**Client only, tests first.** The failing Vitest component tests for 3.3-T2c: the Visits part, the Visit card and one Visit sheet (Add visit, Edit visit, view only) on the New Job form. On that form a Visit's **Save** sends nothing: the Visits stay on the form and go with the Job (3.1-T2c). Every new test compiles and fails, except one the built Visits part already meets (section 5).

**Base.** `feature/3.3-visits-on-a-job`, rebased onto `main` at `55c33d9` (Merge #287), which has the New Job form (3.1-T2c, `feature/3.1-add-job-and-new-job-form`) and the BA changes of 25 Nov. The PR targets `feature/3.3-visits-on-a-job` (decision A). The branch has the built `VisitsPart` (`visits`, `invalid`, `errorId`, `addPressed`, `focus()`, `MAX_VISITS`, `compareVisits`), the New Job page that keeps the Visits sorted and opens the 3.1 `AddVisitSheet` placeholder (`done`, `closed`) in place of the form, the generated `JobsClient` and Visit types, and the `Visit_*` texts in `error-messages.ts`. The 3.3-T2a layouts (#278) are not merged yet.

**The BA documents of 25 Nov win over the issue** (as in the 3.3-T2a layouts note):
- **Visit card:** the day in blue on the left ("Today", "Tomorrow" or "Mon, Nov 30"), the start time in bold and the end time in grey ("–10:00 AM"), a thin vertical line, the Purpose in bold (wraps, never cut off), and ›. It replaces "11/23/2026, 8:00 AM–12:00 PM" from the issue. One card for Home, the Job screen and New job.
- **Next day:** an end time earlier than the start is the next day and shows "(next day)". Only an end time equal to the start is an error ("End time must be after the start."). Where "(next day)" sits on the card isn't decided, so the tests check only that the card shows it.
- **Too long Purpose:** on **Save**, "This is too long. Please shorten it." shows under the field.
- **Footer:** the sheet has ✕, **Cancel** and **Save**; Cancel does what ✕ does.

**Stubs (`src/client/src/app/features/jobs/`),** empty templates, doc comment "Stub for 3.3-T2b; 3.3-T2c builds it":
- `visit-view.ts`: `VisitView`, the Visit as the card and the sheet show it (`date` `yyyy-MM-dd`, `startTime` and `endTime` `HH:mm:ss`, `purpose`, all required, no id); the New Job form maps the generated `CreateVisitRequest` to it, the Job screen maps `VisitResponse`.
- `visit-card/`: `VisitCard`, input `visit` (`VisitView`), output `pressed`.
- `visit-sheet/`: `VisitSheet` (one sheet for add, edit and view only), inputs `visit` (`VisitView`, `null` for Add visit), `canDelete`, `locked`; outputs `saved` (a `VisitView` as the request takes it), `deleted`, `closed`.
- `visits-part/`: the built `VisitsPart` gets the new input `readOnly` and the output `opened` (the index of the tapped Visit in `visits`, not its place on screen), not yet used by its template. Its template is not emptied, because the 3.1 tests need it, so some of its tests pass at once (section 5).
- `visit-now.ts`: the token `VISIT_NOW`, a function that returns the date and time now in the Provider's time zone (`{ date: 'yyyy-MM-dd', time: 'HH:mm' }`); the sheet needs the time too, to tell when a Visit past midnight is over. Its factory is the fallback (the browser's date and time); 3.3-T2c gives the Provider's time zone, read synchronously, for example from a signal filled once the profile is loaded.
- `jobs.testing.ts`: the test helpers the four new specs share (`text`, `accessibleName`, `findDialogIn`).

The Visits part keeps the generated `CreateVisitRequest` (`date` `yyyy-MM-dd`, `startTime` and `endTime` `HH:mm:ss`, `purpose`). `NewJobPage` is not changed here: it still opens the `AddVisitSheet` placeholder. 3.3-T2c replaces it with `VisitSheet`, opens Edit visit from a card and removes the placeholder.

**Tests (56), now fixed to Wed, 11/25/2026, 9:00 AM unless a test says otherwise:**
- **Visit card (`visit-card.spec.ts`, 10):** "Today", "8:00 AM", "–12:00 PM" and the Purpose, in that order; "Tomorrow" for 11/26, across a month end and across a year end (no year); "Yesterday" for 11/24; "Mon, Nov 23" and "Mon, Nov 30" for other days of this year; "Thu, Jan 7, 2027" and "Tue, Dec 30, 2025" in another year; "(next day)" for 10:00 PM to 1:00 AM; a 100-character Purpose shown whole; the accessible name includes the day, both times and the Purpose.
- **Visits part (`visits-part.spec.ts`, 6, with a test host):** Visits given out of order are listed by date, then start time; a Visit added for an earlier date moves to the top; **Add visit** is below the list, hidden at 5 Visits and shown again after one is removed; a tap on a card emits `opened` with its index in the Visits given, also for two identical Visits (kept in the given order); with `readOnly` there is no **Add visit** and a card still opens.
- **Visit sheet (`visit-sheet.spec.ts`, 33), Add visit:** the title "Add visit", ✕ named "Close", **Cancel** and **Save**; Date is today, Start time, End time and Purpose are empty; the date input has `min` today; Save on an empty sheet shows "Choose a start time.", "Choose an end time.", "Add a purpose.", focuses Start time and emits nothing; a cleared Date gives "Choose a date."; an end equal to the start gives the error under End time; an earlier end gives no error, shows "(next day)" by End time and saves; Purpose of spaces only gives "Add a purpose."; 101 characters give the "too long" error and the field keeps all 101; Enter adds no line break and doesn't save; a valid Save emits `date` as `yyyy-MM-dd`, the times as `HH:mm:ss` (2:30 PM as `14:30:00`) and the trimmed Purpose.
- **Edit visit:** a changed Visit saves its new values; a cleared Start time gives its error; the overnight Visit's own past date is not blocked by `min`; "Edit visit" filled with the Visit's date, times and Purpose; **Delete visit** above **Save** with `canDelete`, none without it; "Delete this visit?" with **Keep visit** and **Delete**: Delete emits `deleted`, Keep visit emits nothing and keeps the sheet.
- **View only:** a Visit from today whose end has passed stays editable; a same-day Visit from yesterday at 12:30 AM is view only; the overnight case also across a month end; "now" is read again on Save (a Visit that became over shows "This visit is over and can't be changed.", a Date that became past shows "Choose today or a later date."); ✕ closes a view-only sheet; a Visit dated two days ago has no Save, no Delete visit and no field to type in, and shows its values; a Visit from yesterday, 10:00 PM to 1:00 AM, at 12:59 AM opens as Edit visit and saves with its own date; the same Visit at 1:00 AM opens view only; `locked` (set by the part's `readOnly`) makes a Visit dated today or later view only.
- **Discard:** an edit changed back to the original value still asks; ✕ with changes asks "Discard changes?", and **Keep editing** keeps the values; **Discard** emits `closed` and nothing else; ✕ and **Cancel** with no changes close at once.
- **On the New Job form (`new-job-page-visits.spec.ts`, 7, one dialog at a time; real children, as `new-job-page-real-children.spec.ts`; they fail while the page opens the placeholder):** **Add visit** replaces the New job content with "Add visit", and a valid Save brings the form back with every value kept, the Visit in the list and no toast; a saved Visit clears "Add at least one visit."; a tap on a card opens "Edit visit", and after Save the card shows the change and the list is sorted again; Delete on one of 5 Visits removes it, with no toast, and **Add visit** comes back; the only Visit has no **Delete visit**; Discard leaves the list and the form unchanged.

Elements are found by role, accessible name and text only, as in the 3.1 tests.

**Not in this task:** a server error on one Visit (`visits[n]`) shown on its card (deferred from 3.1-T2c to Story 3.3, left for 3.3-T2c), the Job screen (3.3-T3), the overlap warning (3.3-T4), Completed and Canceled Jobs (3.5-T2c, which only sets `readOnly`), Home (3.8), Back, Esc and swiping on the replaced content (not decided), the build (3.3-T2c).

## 2. Data flow
1. **List.** The form gives the part its Visits; the part sorts them by date, then start time, and shows a card each, with **Add visit** below while there are fewer than 5 and the part isn't `readOnly`.
2. **Open.** **Add visit** or a tap on a card replaces the New job content with the Visit sheet, empty (Date today) or filled. A Visit that is over (its day and its end have both passed, the server's rule), or any Visit when `locked`, opens view only.
3. **Save.** The sheet checks the four fields and shows every message under its field, with focus on the first; nothing leaves the sheet. A valid Visit is turned into the request shape (`yyyy-MM-dd`, `HH:mm:ss`, trimmed Purpose) and emitted; the form adds it or puts it in place of the edited one and comes back.
4. **Delete.** Delete visit asks "Delete this visit?"; Delete removes the Visit from the form, Keep visit returns to the sheet.
5. **Close.** ✕ or Cancel with no changes go straight back to the form; with changes "Discard changes?" asks first, and Discard goes back with the list unchanged.

## 3. Alternatives

### A. How the tests treat the built `VisitsPart`
#### Option A1: extend it (new `readOnly` and `opened` only), keep its template
- **Pros:**
  - The 3.1 tests stay green; the part is not created twice, as the 3.1-T2b note asked.
- **Cons:**
  - Some part tests pass at once (Add visit below the list, hidden at 5).
#### Option A2: empty its template so every test fails
- **Cons:**
  - Breaks the 3.1 New Job tests that are green now.

### B. Add, Edit and view only
#### Option B1: one `VisitSheet` with `visit`, `canDelete` and `locked`
- **Pros:**
  - The same fields and rules once; the Job screen (3.3-T3) reuses it.
- **Cons:**
  - The title, footer and fields change with the mode.
#### Option B2: separate Add, Edit and View components
- **Cons:**
  - The rules are written and tested three times.

### C. How the tests fix "now"
#### Option C1: an injection token `VISIT_NOW` (a function that returns the Provider's local date and `HH:mm`)
- **Pros:**
  - The tests set the Provider's day and time directly, in any time zone; a function keeps working across midnight.
- **Cons:**
  - One new token, and 3.3-T2c must give it the Provider's time zone.
#### Option C2: fake timers (`vi.setSystemTime`)
- **Cons:**
  - Gives the browser's day, not the Provider's; fake timers interfere with Angular's scheduling in these tests.

### D. How the time and date fields are filled in the tests
#### Option D1: native `<input type="date">` and `<input type="time">`, found by their labels; the tests set `2026-11-27` and `14:30` and fire `input`
- **Pros:**
  - The phone's own picker, as the BA asked; `min` blocks past days.
- **Cons:**
  - The field looks different on each phone (the tests can't check how it shows the time).
#### Option D2: text fields that open a picker of our own
- **Cons:**
  - Not the phone's picker; much more to build and test.

## 4. Chosen approach and why
1. **A1, extend the built `VisitsPart`.** **Reason:** no green test turns red; the tests that pass at once are listed in the PR.
2. **B1, one `VisitSheet`;** `VisitCard` on its own, for Home and the Job screen to reuse. **Reason:** one set of rules for add, edit and view.
3. **C1, `VISIT_NOW`.** **Reason:** the issue asks for a fixed today in the Provider's time zone, and the lock of a Visit past midnight needs the time too.
4. **D1, native inputs.** **Reason:** the BA decision of 25 Nov (the phone's own picker), and the BA answer of 26 Nov: the time fields follow the phone's setting, 24-hour (14:30) or 12-hour (2:30 PM). The tests check the field's value and the output, not how the phone shows it. The card keeps the 12-hour time of Story 3.3 ("9:00 AM").
5. **The part sorts** by date, then start time (today the page sorts on add), so the order is right after an edit too; it reuses `compareVisits`.
6. **A Visit is view only once it is over, as the server locks it** (BA answer, 26 Nov 2026): its day and its end have both passed (`JobRules.IsVisitLocked`). A Visit dated today stays editable all day; a Visit from yesterday, 10:00 PM to 1:00 AM, stays editable until 1:00 AM today, and its own date is not refused while it isn't over.
7. **The year on the card** (BA answer, 26 Nov 2026: data is kept for two years): shown when the Visit's year isn't the current one, for example "Thu, Jan 7, 2027"; "Mon, Nov 30" in this year, as the Story shows.
8. **Not pinned until the BA answers:** the text of the view-only line, the sentence in "Delete this visit?", the place of "(next day)" on the card.
9. **The texts** come from `error-messages.ts` (`Visit_*` codes), not literals.
10. **Developer decisions of 26 Nov 2026 (after review):**
    - The day label is "Today", "Tomorrow" or "Yesterday" around today, also across a month or year end ("Tomorrow" for 1/1, no year); other days are "Mon, Nov 23", with the year outside the current year.
    - `opened` emits the index of the Visit in the list given to the part, so two identical Visits are told apart; ties keep the given order.
    - The card and the sheet take `VisitView`, so the Job screen can map its saved Visits to it.
    - On the New Job form the Visit sheet replaces the New job sheet (the page's `@switch`, as the Item picker's form), so it stays a dialog and only one dialog shows at a time; it is not a region inside New job.
    - An edit changed back to the original value still counts as a change: ✕ asks "Discard changes?".
11. **Commits:** stubs; card and part; sheet; New Job form. Each ends "(3.3-T2b)".

## 5. Risks and impact
1. **The rebased `feature/3.3-visits-on-a-job`** has new commit hashes, so the remote branch needs a force push (with lease) before this PR; anyone with the old branch must reset to it.
2. **Some tests pass at once:** Add visit below the list and hidden at 5 Visits (built in 3.1-T2c). They stay as checks for 3.3-T2c.
3. **The 3.1 stand-in `app-add-visit-sheet`** in `new-job-page.spec.ts` (with `remove: { imports: [ChooseCustomer, AddVisitSheet] }`) stays. 3.3-T2c swaps it for `VisitSheet` in the override and updates the placeholder test in `new-job-page-real-children.spec.ts` (✕ of the Add visit placeholder).
4. **The client and the server must lock a Visit at the same moment:** the client copies `IsVisitLocked` (locked at exactly 1:00 AM, not after). If they disagree near the end of a Visit, a Save shows the server's "This visit is over and can't be changed.".
5. **The Provider's time zone isn't in the client yet:** `VISIT_NOW` falls back to the browser's date and time until 3.3-T2c reads it; then the Provider's day and the browser's day can differ near midnight.
6. **Midnight on an open form:** a Visit added late at night can be dated before today when the Job is saved; the server answers `visit.date_in_past` (3.1-T2c shows it).
7. **"(next day)" on the card can move** when the BA decides, so its test checks only the text.
8. **Red build** until 3.3-T2c is merged.

## 6. Technologies
- Angular – 22.2.4 (standalone, signals, signal forms, `TestBed`, `provideRouter`).
- Vitest – 5.0.5 with jsdom 30.1.3; TypeScript – 6.0.3; RxJS – 7.8.2.
- Helpers: `shared/formatting/` (`formatTimeRange`, `formatDate`), `form-footer.testing.ts` (`discardDialog`), `error-messages.ts`.

## 7. Questions for the BA/QA intern
- **Requirements:** where "(next day)" sits on the card; the line on the view-only sheet; the sentence in "Delete this visit?" (all still open from 3.3-T2a).
- **Requirements:** Back, Esc and swiping on the Add visit and Edit visit content of the New Job sheet (not decided; not tested here).

## 8. Estimate
5.5 Hours.

- design note – 0.5 h;
- stubs and the `VISIT_NOW` token – 0.5 h;
- card and part tests (11) – 1 h;
- sheet tests (20) – 2.25 h;
- New Job form tests (6) – 0.75 h;
- compile and red check, lint, review – 0.5 h.
