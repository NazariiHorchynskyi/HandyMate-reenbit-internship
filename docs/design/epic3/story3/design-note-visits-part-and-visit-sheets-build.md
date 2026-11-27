# Design Note: 3.3-T2c. Build the Visits part and the Add visit and Edit visit sheets
**Task:** [3.3-T2c Build the Visits part and the Add visit and Edit visit sheets](https://github.com/Reenbit/camp-2026-mmartsinko/issues/227) (Story 3.3: "Visits on a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-26

## 1. What this touches
**Client, plus one field on the server.** Build what the 3.3-T2b tests pin (56 tests, 55 failing now; one of them changes, decision D) and wire it into the New Job form:
- **Visit card** (`visit-card/`, developer decision, 27 Nov): one button, at least 64 px high: on the first line the date and the window in bold ("11/19/2026, 9:00 AM–10:00 AM"), under it the Purpose in grey (wraps, never cut off), and › on the right. No "Today" or "Tomorrow" and no "(next day)". Its accessible name is the same text. The card with "Today" in a left column is Home's (Story 3.8), not this task's.
- **Visits part** (`visits-part/`): cards sorted by date, then start time (stable), **Add visit** below and hidden at 5 or when `readOnly`; a tap on a card emits `opened` with the Visit's index in `visits`.
- **Visit sheet** (`visit-sheet/`), one component on the shared sheet for three modes:
  - **Add visit:** Date (today by default, `min` today), then Start time, End time and Purpose, one under the other, labelled with *. The empty times show the grey hint "Choose time". An end earlier than the start is the next day; nothing on screen says "(next day)" (developer decision, 27 Nov).
  - **Edit visit:** filled from the Visit; **Delete visit** (white, red border and text, full width) above the footer when `canDelete`.
  - **View only:** for a saved Visit that is over, or any Visit while `locked`. On the New Job form (`unsaved`), a Visit that is over still opens as Edit visit, with Delete visit, and its Save shows "Choose today or a later date." under Date: nothing is saved yet, so it must stay fixable (developer decision, 27 Nov, after `bmad-review`). The title is "Visit" with ✕; the four values show as text (a grey label above each value; the date as MM/DD/YYYY, the times as "8:00 AM"); then a lock icon and the line "This visit is over. It can't be changed."; the only footer button is **Close** (white, blue border, full width).

  Add and Edit visit have ✕, **Cancel** and **Save**.
- **Shared formatting** (`shared/formatting/`): `formatVisitDay(date, today)` gives "Today", "Tomorrow", "Yesterday", "Mon, Nov 23", or "Thu, Jan 7, 2027" in another year; kept for the Home card (3.8), the Visit card doesn't use it. `formatTime` is exported for one 12-hour time.
- **Visit rules** (`features/jobs/visit-rules.ts`): the sheet's field checks; `isVisitOver(visit, now)`, copied from `JobRules.IsVisitLocked` (over once the Visit's day and its end have both passed); and the conversions between `VisitView`, the generated `CreateVisitRequest` and the field values (`HH:mm` ↔ `HH:mm:ss`).
- **"Now" in the Provider's time zone** (`VISIT_NOW`, decision A):
  - **Server:** `GET /api/me` also returns the Provider's `timeZoneId` (IANA, e.g. "America/Chicago"). `GetMeQueryHandler` reads it through the existing `IProviderReader` (null when it can't be read, so a missing zone never signs the user out); `MeResponse` and `GetMeResult` get the field; `openapi.json` and the generated client are rebuilt.
  - **Client:** `CurrentUserService` exposes `timeZoneId`; saving the Tax and time zone screen reloads it. `visit-now.ts` gets a provider factory that reads it from `CurrentUserService` (the browser's zone until `/api/me` answers); the New Job page provides `VISIT_NOW` with it, since `CurrentUserService` lives in the shell, not in root. When two reads of `/api/me` overlap, only the latest answer is used.
- **New Job page:** the Visit sheet replaces the 3.1 `AddVisitSheet` placeholder, which is deleted. A card opens Edit visit (`unsaved`, so never view only because it is over); Save adds the Visit or puts it in place, and Delete removes it. Nothing is sent until the Job is saved. Back and Esc on the Visit sheet do what ✕ does.
- **3.1 specs:** the stand-in in `new-job-page.spec.ts` becomes `app-visit-sheet` (`saved`, `closed`), and the placeholder test in `new-job-page-real-children.spec.ts` closes the real sheet.
- **3.3-T2b spec, one test changes (decision D):** the test that asks "Discard changes?" for an edit typed back to its original value (`visit-sheet.spec.ts`) becomes one that closes at once: no dialog, `closed` emitted once.
- **Other specs:** the specs that build a `MeResponse` get `timeZoneId`; `GetMeQueryHandlerTests` and `MeControllerTests` check the new field.

**Not in this task:** saving Visits on the Job screen (3.3-T3), the overlap warning (3.3-T4), Home (3.8), and showing a server error for one Visit (`visits[n]`) on its card (deferred from 3.1-T2c; it stays the banner).

## 2. Data flow
1. **List.** The New Job page holds the Visits (`CreateVisitRequest[]`) and gives them to the part. The part maps each to a `VisitView`, sorts them, and shows a card each with `formatDate` and `formatTimeRange`.
2. **Open.** **Add visit** opens the sheet with `visit` `null`. A card emits its index, and the page opens the sheet with that Visit, `canDelete` when there is more than one Visit, and `locked` from the part's `readOnly`. The sheet replaces the New job sheet, which keeps every value.
3. **Edit.** The sheet decides its mode from `locked`, `unsaved` and `isVisitOver(visit, now())`, read once when it opens. It counts as changed while any value differs from the one it opened with (today and empty fields for Add visit); a value typed back is no change.
4. **Save.** The sheet reads "now" again and checks the four fields.
   - Errors go under each field (linked with `aria-describedby`), and focus moves to the first one.
   - A Visit that is over is refused: "Choose today or a later date." on Date for a new date, or "This visit is over and can't be changed." for an edited saved Visit that became over; on the New Job form an over Visit gets "Choose today or a later date." under Date instead.
   - A valid Visit is emitted as a `VisitView` (`yyyy-MM-dd`, `HH:mm:ss`, trimmed Purpose). The page adds it or puts it in place, clears "Add at least one visit.", and the New job sheet comes back with no toast.
5. **Delete.** **Delete visit** asks "Delete this visit?" (**Keep visit** / **Delete**). Delete emits `deleted`, and the page removes the Visit at that index.
6. **Close.** ✕, Cancel, Back or Esc close the sheet at once when nothing changed; otherwise the footer asks "Discard changes?". Discard emits `closed` and the list stays as it was.

## 3. Alternatives

### A. Where "now" in the Provider's time zone comes from
#### Option A1: the New Job page provides `VISIT_NOW` from a jobs service that reads the Provider's time zone once
The service reads `GET /api/providers/{id}` with the id from `CurrentUserService`, and falls back to the browser's zone until the answer comes.
- **Pros:**
  - Client only, inside `features/jobs/`; the server's rule and the client's use the same zone.
- **Cons:**
  - One more request when the New Job form opens; the Job screen (3.3-T3) and Home (3.8) must provide it too.
#### Option A2: add `timeZoneId` to `GET /api/me` and read it from `CurrentUserService`
- **Pros:**
  - One app-wide source, loaded with the shell.
- **Cons:**
  - A server change, `openapi.json` and the generated client in a client task.
#### Option A3: keep the browser's time zone (the current fallback)
- **Cons:**
  - A Provider whose phone is in another zone sees Visits as editable that the server refuses, or the other way round.

### B. The time and date fields
#### Option B1: native `<input type="date">` and `<input type="time">` with labels, styled as the layouts' text fields
Each field sits in a box with our calendar or clock icon on the right; the browser's own picker button is made invisible and stretched over the box, so a tap anywhere opens the phone's picker. The hint "Choose time" is grey text inside the box, hidden from screen readers, shown only while the field is empty.
- **Pros:**
  - The phone's own pickers (BA decision); the time follows the phone's 12- or 24-hour setting (BA answer); `min` greys out past days; the tests set these values.
- **Cons:**
  - Their look differs by phone; the date shows as the phone formats it (MM/DD/YYYY on a US phone); hiding the empty "--:--" of a time field needs browser-specific styles.
#### Option B2: read-only text fields that open the picker with `showPicker()`
- **Cons:**
  - More code; the tests type values in, and `showPicker` isn't in jsdom.

### C. Field rules and errors
#### Option C1: Signal Forms with a schema (as the New Job form), errors from `ERROR_MESSAGES`, shown after Save
- **Pros:**
  - The project rule; the same errors the server sends.
- **Cons:**
  - The "over" check needs "now" at Save, so it runs in the Save handler, not in the schema.
#### Option C2: plain signals and a hand-written check
- **Cons:**
  - Against the client rules (Signal Forms).

### D. When the sheet counts as changed
#### Option D1: any input event marks it changed, even when the value is typed back
- **Pros:**
  - The developer's decision of 26 Nov; simple.
- **Cons:**
  - Asks "Discard changes?" when nothing really changed.
#### Option D2: compare the values with the ones the sheet opened with
- **Pros:**
  - "Discard changes?" only when something would really be lost; the same as most phone forms.
- **Cons:**
  - Changes the decision of 26 Nov and one 3.3-T2b test; the first values must be kept to compare with.

### E. The buttons of "Delete this visit?"
#### Option E1: the shared confirm dialog as it is: **Keep visit** (blue) on top, **Delete** (white, red) under it, both full width
- **Pros:**
  - The same as "Delete item" and "Discard changes?" in the app today; no change to shared UI.
- **Cons:**
  - The layouts and DESIGN.md (UX-DR15) put the two buttons of a destructive dialog side by side.
#### Option E2: add an opt-in side-by-side row to the shared confirm dialog and use it here
- **Pros:**
  - Matches the `delete_visit_confirm` layout and UX-DR15.
- **Cons:**
  - A change to shared UI in a feature task; Delete visit then looks different from Delete item until that one moves too.

## 4. Chosen approach and why
1. **A2.** **Reason:** one app-wide source of the Provider's zone, loaded once with the shell, that the Job screen (3.3-T3) and Home (3.8) use too, with no extra request per screen. The client and the server then lock a Visit at the same moment; the browser's zone stays the fallback until `/api/me` answers.
2. **B1.** **Reason:** the BA decisions and the tests.
   - In Edit visit, `min` is the earlier of today and the Visit's own date, so an overnight Visit from yesterday that isn't over yet can still be saved.
3. **C1.**
   - The Purpose is a one-line `textarea` that wraps, like the Job description: Enter is blocked, and a pasted line break becomes a space.
   - There is no `maxlength`: a too-long Purpose shows "This is too long. Please shorten it." on Save.
   - The one-line helpers move from `new-job-validators.ts` to `features/jobs/one-line-text.ts`, so the New Job form and the sheet share them.
4. **D2.** **Reason:** the developer's choice: no "Discard changes?" when nothing would be lost. The sheet keeps the values it opened with and passes `dirty` to the form footer while any field differs; the Purpose is compared as typed. The 3.3-T2b test changes with it.
5. **The view-only sheet** follows the layouts: the values as text, the line "This visit is over. It can't be changed." (proposed; question in section 7) and **Close**. ✕ and Close close it at once.
6. **"Delete this visit?": E1.** The shared confirm dialog with `actionVariant="danger"`, **Keep visit** and **Delete**, and the proposed sentence "It will be removed from this job." (question in section 7). **Reason:** the same dialog as Delete item and Discard; moving every destructive dialog to side-by-side buttons is one shared change for later, not part of this task.
7. **Back and Esc** on the Visit sheet do what ✕ does: back to the New Job form, asking "Discard changes?" first after changes. This is the layouts' proposal D1, as in the Item picker.
8. **Styles** follow the layouts (`layouts/visits/`) and the design tokens. On 27 Nov the boards with Visit cards (`new_job_visits`, `new_job_visit_next_day`, `new_job_five_visits`, `job_visits`) were redrawn with the new card, and `add_visit_next_day` without "(next day)".


## 5. Risks and impact
1. **The layouts' field look over native fields:** the icon and the hint "Choose time" sit over the phone's own field; a phone that draws its field differently can show them out of place. Checked by hand on iOS and Android.
2. **The New Job page changes:** the 3.1 tests (stand-in, real children, Back) must stay green with the new sheet.
3. **The time zone answer:** until `/api/me` answers, or when it fails, the browser's zone is used. Near midnight that can show the wrong "Today"; Save reads "now" again, and the server still checks.
4. **The API contract changes:** `MeResponse` gains a field. Old clients ignore it; every client spec that builds a `MeResponse` must add it, and `openapi.json` with the generated client must be committed together.
5. **A time zone changed on another device** reaches this one only on its next `/api/me` (the next app start); until then the old zone is used, and the server still checks.
6. **The client lock copies the server's:** a change in `JobRules.IsVisitLocked` needs the same change here; the tests pin the boundaries.
7. **Native fields differ by phone:** the date format and the time pickers follow the phone, unlike the layouts' fixed MM/DD/YYYY and 12-hour.
8. **Texts not agreed yet:** the view-only line and the Delete sentence may change after the BA answers.
9. **The Visits part is shared with the Job screen (3.3-T3):** its inputs (`visits`, `readOnly`, `opened`) must fit there unchanged.

## 6. Technologies
- .NET – 10 (ASP.NET Core Web API); xUnit – 2.9.3 with NSubstitute 6.2.0.
- NSwag – 14 (the generated client).
- Angular – 22.2.4 (standalone, signals, Signal Forms, OnPush).
- TypeScript – 6.0.3; RxJS – 7.8.2.
- Vitest – 5.0.5 with jsdom 30.1.3.
- Shared UI: `sheet`, `form-footer` (Discard), `confirm-dialog`, `field-error`; `shared/formatting/`.

## 7. Questions for the BA/QA intern
- **Requirements:** the line on the view-only sheet. Proposed: "This visit is over. It can't be changed."
- **Requirements:** the sentence in "Delete this visit?". Proposed: "It will be removed from this job."
- **Acceptance criteria:** Back, Esc and swiping on the Add visit and Edit visit content of the New Job sheet. Built as the layouts propose: back to the form, "Discard changes?" first after changes, no swipe.

## 8. Estimate
6 Hours.

- design note – 0.5 h;
- `timeZoneId` on `GET /api/me` (handler, DTO, server tests, regenerated client, client specs) –  0.5 h;
- formatting, visit rules and `VISIT_NOW` from `CurrentUserService` –  0.5 h;
- card and part – 1 h;
- sheet (three modes, validation, Delete, Discard with the compared values, the changed test) – 1.5 h;
- New Job wiring and the 3.1 specs – 1 h;
- styles from the layouts (the card, the fields over the native inputs, view only), checks, review – 1 h.
