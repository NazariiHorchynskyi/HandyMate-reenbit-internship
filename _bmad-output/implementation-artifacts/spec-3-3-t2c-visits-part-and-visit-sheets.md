---
title: '3.3-T2c Build the Visits part and the Add visit and Edit visit sheets'
type: 'feature'
created: '2026-11-26'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '908e21e2bc776c7e5abc8e429f90ac56ca76bf5a'
context:
  - '{project-root}/docs/design/epic3/story3/design-note-visits-part-and-visit-sheets-build.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The New job form still opens the 3.1 "coming soon" Add visit placeholder and shows Visits as plain text; the 3.3-T2b tests (55 failing) pin the Visit card, the Visits part and one Visit sheet (Add visit, Edit visit, view only), and the client has no Provider time zone for "now".

**Approach:** Build the card, the part and the sheet from the approved design note and the layouts (`layouts/visits/`), wire the sheet into the New Job page in place of the placeholder, and add the Provider's `timeZoneId` to `GET /api/me` so `VISIT_NOW` runs in the Provider's zone.

## Boundaries & Constraints

**Always:**
- Decisions (developer, 26 Nov): A2 (`timeZoneId` on `/api/me`, browser zone until it answers or when it fails); B1 (native `type="date"`/`type="time"`, styled as the layouts' text fields: icon right, grey "Choose time" while empty, no "(next day)" anywhere (developer decision, 27 Nov)); C1 (Signal Forms, texts from `ERROR_MESSAGES`, shown after Save, focus the first error); D2 (changed = any field differs from the values it opened with; a value typed back is no change); E1 (shared confirm dialog, `actionVariant="danger"`, **Keep visit** / **Delete**, sentence "It will be removed from this job.").
- One test changes with D2: in `visit-sheet.spec.ts` "asks Discard changes? for an edit typed back…" becomes: closes at once, no dialog, `closed` 1. No other 3.3-T2b test changes.
- Client lock = `JobRules.IsVisitLocked`: over when now ≥ max(end, start of the next day), the end on the next day when end < start. "Now" is read again on Save.
- Edit visit `min` = the earlier of today and the Visit's date. View only: title "Visit", ✕, values as text (MM/DD/YYYY, "8:00 AM"), lock icon + "This visit is over. It can't be changed.", one **Close**; no field to type in.
- Back and Esc on the Visit sheet act as its ✕ (Discard first after changes). Nothing is sent on a Visit's Save; Delete removes it from the form's list.
- `features/` never import each other; `shared/` stays generic.

**Never:** the overlap warning (3.3-T4), the Job screen (3.3-T3), Home, `visits[n]` errors on a card; side-by-side confirm buttons; `maxlength` on Purpose; literal error texts; a migration.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected |
|---|---|---|
| Next day | start 22:00, end 01:00 | no error, no "(next day)" text; saves `22:00:00`/`01:00:00`; card "…, 10:00 PM–1:00 AM" |
| Equal times | 08:00–08:00 | "End time must be after the start." under End time, focus there |
| Past Add | date before today, over | "Choose today or a later date." under Date |
| Became over | Edit open on a saved Visit (`unsaved` false, the Job screen in 3.3-T3), Visit ends before Save or Delete | "This visit is over and can't be changed.", nothing emitted; on the New Job form (`unsaved`) an over Visit gets "Choose today or a later date." under Date instead |
| Typed back | Edit, Purpose changed then restored, ✕ | closes at once |
| No zone yet | `/api/me` pending or failed | browser zone |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/visit-card/visit-card.ts`, `visit-sheet/visit-sheet.ts` -- stubs with the final inputs/outputs; keep the API.
- `.../jobs/visits-part/visits-part.ts` (+ html, scss) -- maps `CreateVisitRequest` to `VisitView`, keeps `compareVisits`, `MAX_VISITS`, `focus()`; build `readOnly`, `opened` (index in input).
- `.../jobs/visit-now.ts` -- root fallback factory; add `provideVisitNow()`.
- `.../jobs/new-job-page/new-job-page.ts` (+ html) -- `Child`, `onVisitAdded`, `closeChild`, `requestClose()` (Back); `new-job-validators.ts` -- `LINE_BREAKS`, `cleanDescription`, `oneLine` to move.
- `.../jobs/add-visit-sheet/` -- delete.
- `.../jobs/new-job-page/new-job-page.spec.ts` (stand-in `app-add-visit-sheet`, `done`, lines ~123–184, 295–298, 505–510, 885–896) and `new-job-page-real-children.spec.ts` (test "placeholder", line 116) -- switch to `app-visit-sheet` (`saved`).
- `src/client/src/app/shared/formatting/time.ts` (`formatTime` private), `date.ts` (`wallClock(instant, timeZone?)`, `pad`, `formatDate`), `formatting.ts` barrel.
- `src/client/src/app/shared/ui/sheet`, `form-footer` (`dirty`, `requestClose`, `closed`), `confirm-dialog`, `field-error` -- reuse unchanged.
- `src/client/src/app/auth/current-user.service.ts` -- shell-scoped; `features/tax-and-time-zone/tax-and-time-zone.service.ts` -- `save()`.
- Server: `Application/Auth/GetMe/GetMeQuery.cs`, `GetMeQueryHandler.cs`; `Application/Providers/GetProvider/IProviderReader.cs`; `Infrastructure/Persistence/ProviderReader.cs`; `Api/Dto/MeResponse.cs`; `Api/Controllers/MeController.cs`; tests `Application.Tests/Auth/GetMe/GetMeQueryHandlerTests.cs`, `Api.Tests/Controllers/MeControllerTests.cs`.
- `Domain/Jobs/JobRules.cs` `IsVisitLocked` -- the rule to copy; do not change.

## Tasks & Acceptance

**Execution:**
- [x] Server GetMe -- add `FindTimeZoneAsync(providerId)` to `IProviderReader`/`ProviderReader` (one column, no logo signing); `GetMeResult` and `MeResponse` get `TimeZoneId`; handler reads it (Provider missing, or its read fails → the user with a null zone, 200; changed 27 Nov from `auth.unauthorized`); update both test classes; build to rewrite `openapi.json`; `npm run api:generate`; add `timeZoneId` to client specs that build a `MeResponse`.
- [x] `auth/current-user.service.ts` -- `timeZoneId` computed (null while loading or empty); `tax-and-time-zone.service.ts` -- reload the current user after a successful save.
- [x] `visit-now.ts` -- `nowIn(timeZone?)` and `provideVisitNow()`: with `CurrentUserService` injected (optional) → "now" in its zone, else the parent `VISIT_NOW` (`skipSelf`), so tests' fixed "now" still wins; `NewJobPage` lists it in `providers`.
- [x] `shared/formatting` -- export `formatTime`; add `formatVisitDay(date, today)` (Today/Tomorrow/Yesterday across month and year ends, "Mon, Nov 23", year when not this year) with unit tests.
- [x] `features/jobs/visit-rules.ts` (+ spec) -- `isVisitOver`, `endsNextDay`, `HH:mm`↔`HH:mm:ss`, `CreateVisitRequest`↔`VisitView`; `features/jobs/one-line-text.ts` -- the moved one-line helpers (New Job form imports them).
- [x] `visit-card/` -- template, scss per layouts and design note §4.8.
- [x] `visits-part/` -- cards sorted stably, `opened` index, Add visit hidden at 5 or `readOnly`.
- [x] `visit-sheet/` -- three modes, Signal Forms, Save checks with "now" re-read, Delete confirm, D2 `dirty` to sheet and footer, public `requestClose()` for Back.
- [x] `new-job-page/` -- `Child` = `'chooseCustomer' | 'visit'` + edited index; add/replace/remove then sort; `canDelete` = more than one Visit; `locked` from `readOnly` (false here); Back → `visitSheet.requestClose()`; delete `add-visit-sheet/`; update the two 3.1 specs.
- [x] `visit-sheet.spec.ts` -- the one D2 test change.

**Acceptance Criteria:**
- Given the branch, when `npm run check` runs in `src/client`, then all client tests pass, the 56 Visits tests included.
- Given the server, when `dotnet test` runs, then all pass and `GET /api/me` returns the Provider's `timeZoneId`.
- Given a Provider whose zone is America/Los_Angeles on a phone set to New York, at 1:30 AM on Nov 26 in New York (10:30 PM on Nov 25 in Los Angeles), when a Visit of Nov 25, 10 PM–1 AM is opened, then it opens as Edit visit, not view only.

## Implementation Notes

- Built by one subagent from this spec; checked against the diff from `baseline_commit`.
- Choices made during the build: ~~"(next day)" in End time sits at the right of the field, before the clock icon~~ (superseded 27 Nov: no "(next day)" anywhere); a Visit that became over since the sheet opened shows "This visit is over and can't be changed." as a danger banner at the top of the sheet; the view-only line shows only for a Visit that is over (not for one that is view only because of `locked`); `cleanDescription` is now `cleanOneLine` in `one-line-text.ts`; ~~`new-job-page.spec.ts` lines ~881–882 now expect `formatVisitDay` text~~ (superseded 27 Nov: back to the 3.1 `formatDate` text); `calendar` and `clock` icons are added to the shared `Icon` (`lock` was already there); `VisitsPart.focus()` falls back to the first card when Add visit is hidden.
- Verification: client `npm run check` green (2322 tests). `company-profile-form.spec.ts` failed twice (`localStorage.length` 1) in about 7 full runs on this branch and passed the other 5 runs and alone; 0 of 3 runs at the baseline. After the review patches: the first `npm run check` hit the same 2 failures again, then 7 runs (3 of them after touching changed files) were green; the spec never clears `localStorage` before it starts, so a key left by another file in the same worker fails it. The source was not found; left as a flaky-test risk. Server: Release build, `dotnet format`, Application, Domain and Architecture tests green; the database tests (Api, Infrastructure) need Docker, which was not running.
- Review patches (8): the sheet reads "now" untracked when it opens; `VisitsPart.focus(visitIndex?)` puts focus back on the edited card; delete clears server Visits errors; new tests for the page's Provider zone (Los Angeles and a New York control), Back on the real sheet (changed, delete confirm, view only), focus after the 5th Visit and after an edit, a New York twin in `visit-now.spec.ts`; comments rewrapped. Client: 2330 tests. Server: Release build 0 warnings, `dotnet format` clean; `openapi.json` changes only for `timeZoneId`.
- `src/client/node_modules` was deleted mid-build by removing a temporary baseline worktree that held a junction to it; the subagent restored it with `npm ci` (lock file unchanged).
- After `bmad-review` (27 Nov, developer decisions): `VisitSheet.unsaved` (the New Job form passes `true`): an over Visit opens as Edit visit with Delete visit and its Save shows "Choose today or a later date." under Date; `/api/me` returns `timeZoneId` null (not 401) when it can't be read (`openapi.json`: nullable); `CurrentUserService.reload()` keeps only the latest answer; new `ProviderReaderTests` (Testcontainers) for `FindTimeZoneAsync`; tests for the view-only line and formats, Edit `min`, a zone change with Edit visit open, server Visits errors cleared on Delete, and the date error's lifetime. One 3.3-T2b assertion tightened: the overnight Edit visit `min` is the Visit's own date. Verified: client `npm run check` 2343 tests; server Release build 0 warnings, `dotnet format` clean, Application 621, Domain 371, Architecture 10, Infrastructure 320 (1 skipped), Api 522 (9 skipped).
- 27 Nov, developer decisions after the manual look: the Visit card is two lines, "MM/DD/YYYY, h:mm AM–h:mm PM" in bold and the Purpose in grey, with › (the Job screen layout); no "(next day)" anywhere (card, End time field, view-only values); `formatVisitDay` kept for the Home card (3.8). `visit-card.spec.ts` rewritten; the 3.3-T2b "next day" sheet test now expects no "(next day)"; `new-job-page.spec.ts` back to the 3.1 `formatDate` assertion; the Provider-zone pair uses the Add visit date and the Save result. Client `npm run check`: 2339 tests.
- 27 Nov: Firefox drew its own calendar and clock beside ours (it ignores `::-webkit-calendar-picker-indicator`); `visit-sheet.scss` hides our icon in Firefox (`@supports (-moz-appearance: none)`), checked in Firefox and Edge headless. The flaky `localStorage` failures came from `auth.interceptor.spec.ts` and `auth.service.spec.ts` leaving `serviceProvider.refreshToken` behind (spec files share one `localStorage`); they now clear it after each test, and both company-profile specs start from an empty one. `npm run check` green 4 times in a row (2339 tests).
- 27 Nov, after the second `bmad-review`: a test that "now" is read once when the sheet opens (`unsaved` false); `min` is today for an over Visit; Delete re-checks "now" like Save (saved Visits only); `GetMeQueryHandler` turns a `DbException` from the zone read into a null zone; the page finds the sheet with `viewChild(VisitSheet)`; `cleanOneLine` normalizes to NFC as the server does; `isVisitOver` comment states what is and isn't copied from the server; shared `FixedCurrentProvider` in the server tests' Shared folder for `ProviderReaderTests`. Verified: client `npm run check` 2344 tests; server Release build 0 warnings, `dotnet format` clean, Application 623, Domain 371, Architecture 10, Infrastructure 320 (1 skipped), Api 522 (9 skipped).

## Spec Change Log

- 27 Nov, developer decisions after the build (the human renegotiated the frozen block): (1) on the New Job form (`VisitSheet.unsaved`) an over Visit opens as Edit visit with Delete visit and its Save shows "Choose today or a later date." under Date; the "became over" banner is kept for saved Visits (Job screen, 3.3-T3) and is not reachable on the New Job form. (2) `/api/me` returns the user with a null `timeZoneId` instead of 401 when the Provider's zone can't be read. (3) The Visit card is two lines (date and window in bold, Purpose in grey); no "(next day)" anywhere; `formatVisitDay` kept for Home (3.8). The Intent's B1 line and the "Next day" and "Became over" matrix rows were updated to match. Known-bad states avoided: an unsaved over Visit that can't be fixed; a missing zone signing the user out. KEEP: the lock rule (`isVisitOver`), "now" read once when the sheet opens and again on Save, D2 `dirty`.

## Review Triage Log

| Finding | Claim | Verdict | Evidence / route |
|---|---|---|---|
| G1 verification-gap | NewJobPage `provideVisitNow()` never exercised with `CurrentUserService` | medium | patch: pre-verified; removing the provider leaves every spec green. |
| G2 verification-gap + B6 blind | Back/Esc on the real Visit sheet untested (changed, delete confirm open, view only) | medium | patch: pre-verified; only the stub test covers Back. |
| G3 verification-gap | `VisitsPart.focus()` fallback to the first card unpinned | low | patch: pre-verified; one assertion. |
| B1 blind + E2, E6 edge + G other | Sheet `mode`/`minDate` track `timeZoneId` through `now()`: `/api/me` answering while the sheet is open can flip edit↔view and drop typed values | medium | patch: `now()` under `provideVisitNow()` reads a signal inside `computed`; read it untracked when the sheet opens. |
| B2 blind + E1 edge | "Today" on a card and `minDate` stale across midnight | low | rejected: needs a clock-tick signal (new complexity); a form open across midnight is rare and Save re-reads "now". |
| B3 blind | After Edit visit closes, focus goes to Add visit, not the edited card; page doc says "what opened it" | low | patch: keyboard and screen-reader users meet it on every edit; `focus(index?)` on the part. |
| B4 blind | `onVisitDeleted` keeps server Visits errors that `onVisitSaved` clears | low | patch: direct one-line correction. |
| B5 blind + E4 edge | After "became over" the form stays editable and Save keeps refusing | low | rejected: needs the sheet open past the Visit's lock moment; matrix row behaviour (message, nothing emitted) holds; a new flow is more than a direct fix. |
| E3 edge | An unsaved Visit that became over opens view only with no Delete on the New Job form | low | rejected: needs the New Job form open past a Visit's lock moment; the fix is a new UX rule, not a direct correction. |
| B7 blind | Acceptance test in `visit-now.spec.ts` passes trivially in a Pacific-zone runner; node leaks on failure | low | patch: add a New York control case and clean up in `finally`/`afterEach`. |
| B8 blind | `visit-rules.ts` has its own `addDays`/`pad` beside `shared/formatting/date.ts` | low | rejected: no caller diverges today; a refactor, not a correction. |
| B9 blind + E9 edge | `.claude/rules/client.md` still lists `add-visit-sheet/` and lacks the new files | low | defer: agent-context file; done in Flow step 6 of this task. |
| B10 blind | Api and Infrastructure database tests (incl. new `MeControllerTests` and `FindTimeZoneAsync`) not run: Docker down | maybe-false | kept open: settled by `dotnet test` with Docker running before the PR; flagged to the developer. |
| B11 blind | New comments over the 100/120 wrap (real-children spec header, `readOnly`/`opened` JSDoc in `visits-part.ts`) | low | patch: rewrap. |
| B12 blind | Fixed element ids in the Visit sheet | false | only one Visit sheet can be in the document (one child at a time); New Job page uses fixed ids the same way. |
| B13 blind | `/api/me` reads twice and a missing Provider now gives 401 | false | by the spec (Provider missing → `auth.unauthorized`); the auth interceptor already handles a 401 from `/api/me`. Superseded 27 Nov: a missing Provider now gives the user with a null zone (200). |
| E5 edge | Caret jumps to the end after pasting a line break into Purpose | low | rejected: same pattern as the Job description (3.1); rare; fix adds selection handling. |
| E7 edge | Card throws on an empty date | false | every Visit in the list comes from the sheet, which always sets the date; no path gives `''`. |
| E8 edge | Year 9999+ dates compare wrongly in `isVisitOver` | low | rejected: absurd input; not met in everyday use. |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: green; `openapi.json` diff only `timeZoneId`.
- `cd src/client && npm run api:generate && npm run check` -- expected: format, lint, all tests, build pass.
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes.
