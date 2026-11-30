---
title: '3.3-T2b Tests: Visits part and the Add visit and Edit visit sheets on the New Job form'
type: 'feature'
created: '2026-11-26'
status: 'done'
baseline_commit: '9a51e528c008d1a514fd5ee93549cf02506c0d60'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story3/design-note-visits-part-and-visit-sheets-tests.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.3 needs the Visit card, the Visits part and one Visit sheet (Add visit, Edit visit, view only) on the New Job form, and 3.3-T2c needs failing tests to build them against (issue #226).

**Approach:** Add empty stubs and failing Vitest component tests, as the approved design note says (about 37 tests). Nothing is built; every new test compiles and fails except those the built `VisitsPart` already meets.

## Boundaries & Constraints

**Always:**
- BA documents of 25 Nov over the issue: the new card (day in blue, bold start, grey "–end", Purpose, ›); an end earlier than the start is the next day and shows "(next day)" (only its presence is tested); only an end equal to the start is an error; ✕, **Cancel** and **Save**; "This is too long. Please shorten it." on Save.
- BA answers of 26 Nov: the year shows on the card when the Visit isn't in the current year ("Thu, Jan 7, 2027"); a Visit is view only once its day and its end have both passed, as `JobRules.IsVisitLocked` (locked at exactly the end; a 10:00 PM–1:00 AM Visit from yesterday is editable at 12:59 AM, view only at 1:00 AM); time fields follow the phone's 12- or 24-hour setting (native inputs, tests set `HH:mm` values). The card keeps 12-hour times.
- "Now" comes from a new token `VISIT_NOW` (Provider's local `{ date: 'yyyy-MM-dd', time: 'HH:mm' }`), fixed in every test to 2026-11-25 09:00 unless a test sets another.
- Find elements by role, accessible name and text only; message texts from `error-messages.ts` (`Visit_*`, `Job_visits_required`), never literals.
- The Visit type is the generated `CreateVisitRequest`; the sheet emits `date` `yyyy-MM-dd`, times `HH:mm:ss`, trimmed Purpose.

**Never:**
- No build of the card, part or sheet; no change to `NewJobPage`, `AddVisitSheet` or the 3.1 specs; don't empty `VisitsPart`'s template.
- Don't pin undecided things: where "(next day)" sits, the view-only line, the sentence in "Delete this visit?", Back/Esc/swipe on the replaced content, the overlap warning.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Empty Save | Add visit, nothing typed | "Choose a start time.", "Choose an end time.", "Add a purpose."; focus Start time | nothing emitted |
| Equal end | 8:00 AM–8:00 AM | "End time must be after the start." under End time | nothing emitted |
| Next day | 10:00 PM–1:00 AM | no error, "(next day)" by End time | `saved` emitted |
| Long Purpose | 101 characters | too-long text; field keeps all 101 | nothing emitted |
| Over by end | yesterday 10 PM–1 AM, now 01:00 | view only | — |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/visits-part/visits-part.ts` (+ `.html`) -- built in 3.1-T2c: `visits`, `invalid`, `errorId`, `addPressed`, `focus()`, `MAX_VISITS`, `compareVisits`; shows cards in the given order (the page sorts on add).
- `src/client/src/app/features/jobs/new-job-page/new-job-page.ts` (+ `.html`) -- opens `<app-add-visit-sheet (done) (closed)>` in place of the form (`child` signal); `NEW_JOB_MESSAGES.visitRequired`. Do not change.
- `src/client/src/app/features/jobs/new-job-page/new-job-page-real-children.spec.ts` -- the pattern for real-children tests (`CustomersClient` stub, `dialogNamed`, `tap`, `settle`).
- `src/client/src/app/features/jobs/new-job-page/new-job-page.spec.ts` -- `type()` (set value, fire `input`), Enter test (`dispatchEvent` returns false), toast check `TestBed.inject(ToastService).toast()`.
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- `role="dialog"` labelled by `heading`, ✕ `aria-label="Close"`, `closeRequested`, `appSheetFooter` slot.
- `src/client/src/app/shared/ui/form-footer/form-footer.ts`, `form-footer.testing.ts` -- Cancel/Save, "Discard changes?" with **Keep editing**/**Discard**; `discardDialog(root)`.
- `src/client/src/app/shared/ui/confirm-dialog/confirm-dialog.ts` -- `role="alertdialog"`; `keepLabel`, `actionVariant="danger"` (as Delete item in My Items).
- `src/client/src/app/shared/formatting/` -- `formatTimeRange`, `formatDate`; no weekday helper yet.
- `src/server/ServiceProvider.Domain/Jobs/JobRules.cs` `IsVisitLocked` -- the lock rule the client mirrors: locked when now ≥ max(end, end of the Visit's day).

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/features/jobs/visit-now.ts` -- `VisitNow` type and `VISIT_NOW` token (factory: browser's local date and time) -- stub for the fixed "now".
- [x] `src/client/src/app/features/jobs/visit-card/visit-card.ts` -- stub `VisitCard`: input `visit`, output `pressed`, empty template.
- [x] `src/client/src/app/features/jobs/visit-sheet/visit-sheet.ts` -- stub `VisitSheet`: inputs `visit` (`CreateVisitRequest | null`), `canDelete`, `locked`; outputs `saved`, `deleted`, `closed`; empty template.
- [x] `src/client/src/app/features/jobs/visits-part/visits-part.ts` -- add input `readOnly` and output `opened` (unused by the template).
- [x] `visit-card/visit-card.spec.ts` -- 6 card tests (design note section 1).
- [x] `visits-part/visits-part.spec.ts` -- 5 tests with a test host.
- [x] `visit-sheet/visit-sheet.spec.ts` -- 20 tests: Add visit 10, Edit visit 3, view only 4, Discard 3 (a test host binds the inputs and records outputs).
- [x] `new-job-page/new-job-page-visits.spec.ts` -- 6 New Job tests with real children.
- [x] Commits: stubs; card and part; sheet; New Job form; each ends "(3.3-T2b)".

**Acceptance Criteria:**
- Given the new specs, when `npx tsc -p tsconfig.spec.json --noEmit` runs, then it passes.
- Given the new specs, when they run, then every test fails except ones `VisitsPart` already meets (Add visit below the list and hidden at 5), which are listed in Implementation Notes.
- Given the existing specs, when `npm test` runs, then every test outside the four new files still passes.
- Given `npm run lint` and `npm run format:check`, then both pass.

## Implementation Notes

- 42 new tests: card 6, part 5, sheet 25 (Add visit 13, Edit visit 4, view only 5, Discard 3), New Job form 6 (37 from the design note, and 5 added after review: a past date refused, Save after fixed errors, a 100-character Purpose saved, a changed Visit saved, a Visit of today whose end has passed stays editable). 41 fail; 1 passes at once, as `VisitsPart` built in 3.1-T2c meets it: "shows Add visit below the list, hides it at 5 Visits and shows it again after one is removed" (`visits-part.spec.ts`). Every other spec still passes.
- `VISIT_NOW` is an `InjectionToken<() => VisitNow>` (`providedIn: 'root'`); the stub factory returns the browser's local `{ date, time }` through `wallClock`. Tests provide `{ provide: VISIT_NOW, useValue: () => now }`.
- "An error under a field" is checked through the field's `aria-describedby` text (the pattern the New Job form uses), so the tests pin no CSS or tag.
- View only is checked as: no Save, no Delete visit, and no enabled, non-read-only `input`/`textarea`/`select`; its values are looked for in the sheet's text or field values, so the view-only layout and its line stay open. The title of the view-only sheet is not pinned.
- "(next day)" is checked only as text on the card and in the sheet. "Delete this visit?" pins the heading, **Keep visit** and **Delete**, not the sentence.
- In the New Job tests the Customer row is tapped by a name that starts with the Customer's name (it also shows the email and phone).

- After `bmad-review` (26 Nov, developer decisions): `VisitView` (`visit-view.ts`) for the card and sheet; `opened` emits the index; "Yesterday" and "Tomorrow" across month and year ends; the Visit sheet stays a dialog that replaces New job (one dialog at a time); a reverted edit still asks "Discard changes?"; shared helpers in `jobs.testing.ts`; "now" read again on Save. 56 tests: 55 fail, 1 passes (the part's Add visit below the list). Other client tests (2216), type check, lint, format and build pass.

## Spec Change Log

## Review Triage Log

| # | Layer | Location | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap | visit-sheet.spec.ts View only | medium | No test that a Visit dated today whose end has passed stays editable; "locked when now ≥ end" would pass all three view-only tests. Pre-verified gap. | patch |
| 2 | verification-gap + edge-case | new-job-page-visits.spec.ts:291 | high | `2026-11-2${5 + n}` gives `2026-11-210` for n = 5; jsdom empties an invalid date, so the test can never pass after 3.3-T2c. | patch |
| 3 | edge-case | visits-part.spec.ts:145 | low | If "Visit 4" is missing, `indexOf` is -1 and the order check passes without checking; a direct one-line fix. | patch |
| 4 | edge-case | new-job-page-visits.spec.ts:306, visit-sheet.spec.ts:434,494 | low | A missing dialog behind `!` gives a TypeError instead of a clear failure, which 3.3-T2c will meet while building; a direct fix. | patch |
| 5 | blind | new-job-page-visits.spec.ts | false | Visits reaching the Job: `new-job-page.spec.ts` "sends the Customer id, Address, trimmed description and Visits once" asserts `visits`, and the sheet test asserts the emitted format. | reject |
| 6 | blind | visit-sheet.spec.ts Add visit | low | No test that a past date typed past `min` (possible in desktop browsers) for a Visit that is over is refused; the server refuses it as `visit.date_in_past`. A direct test. | patch |
| 7 | blind | visit-sheet.spec.ts Enter test | low | A pasted line break in Purpose is not tested (the 3.1 description test covers it for the description); a direct addition. | patch |
| 8 | blind | visit-sheet.spec.ts View only | medium | No test that a view-only sheet can be closed; a sheet without a close control would leave the Provider stuck. | patch |
| 9 | blind | visit-sheet.spec.ts Delete confirm | low | `closed` is not checked after Delete or Keep visit, and the second confirm is taken unnamed; a sheet emitting both `deleted` and `closed` would pass. | patch |
| 10 | blind | visit-sheet.spec.ts Edit visit | low | No sheet test saves a changed Visit; only the New Job test covers it. A direct test. | patch |
| 11 | blind | visit-sheet.spec.ts Add visit | low | Nothing shows that a sheet with errors saves once the fields are fixed; stale errors that block Save would pass. | patch |
| 12 | blind | visit-sheet.spec.ts Add visit | low | The 100-character boundary is not saved in the sheet; an off-by-one limit would pass. | patch |
| 13 | blind | visits-part.spec.ts opened | false | The part emits the object it was given, so two Visits with the same values stay distinct objects; the page can find the tapped one by reference. | reject |
| 14 | blind | visits-part.spec.ts | false | `invalid`, `errorId` and `focus()` stay covered by `new-job-page.spec.ts` (errors under Visits, focus on the first error); a broken template fails those. | reject |
| 15 | blind | visits-part.spec.ts readOnly | medium | The readOnly test does not tap a card; a Completed or Canceled Job must still open each Visit (view only). | patch |
| 16 | blind | spec Code Map sorting | false | The Code Map describes the code as it is now (the page sorts on add); the fix would edit this spec. | reject |
| 17 | blind | visit-card.spec.ts | low | The accessible name is not checked for "(next day)", and no card test uses an earlier year; both direct additions. | patch |
| 18 | blind | visit-card.spec.ts 100 characters | false | The test name claims only that the text is shown whole, which it checks; CSS truncation cannot be measured in jsdom and the test does not claim it. | reject |
| 19 | blind | visit-now.ts | false | The spec asks for a factory that returns the browser's local date and time; the Provider time zone is 3.3-T2c. | reject |
| 20 | blind | four specs, helpers | low | The helpers are copied and differ slightly; a shared testing file adds new surface for a cosmetic gain, unlikely to cause failures. Rejected. | reject |
| 21 | blind | spec Verification | false | The fix would edit this build's spec; `npm run check` runs before the PR (CLAUDE.md flow). | reject |

## Verification

**Commands:**
- `cd src/client && npx tsc -p tsconfig.spec.json --noEmit` -- expected: no errors.
- `cd src/client && npx ng test --watch=false` -- expected: only new tests fail.
- `cd src/client && npm run lint && npm run format:check` -- expected: pass.
