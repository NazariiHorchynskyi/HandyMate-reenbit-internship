---
title: '3.3-T4 Warn about overlapping Visits'
type: 'feature'
created: '2026-11-27'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '4d15155dd1240da17ba582ed7551474919a23251'
context:
  - '{project-root}/docs/design/epic3/story3/design-note-overlapping-visits-warning.md'
  - '{project-root}/.claude/rules/client.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** In Add visit or Edit visit, the Provider isn't told when the chosen window overlaps another Visit on any Job (UX-DR36, layout `add_visit_overlap`).

**Approach:** Write the tests first, then make them pass. The new `GET /api/visits?date=D` returns the Provider's Visits dated D-1, D and D+1. The Visit sheet loads them once per picked date, compares them and its `otherVisits` with the window, and shows an amber warning under End time that names the earliest overlap. Save is never blocked.

## Boundaries & Constraints

**Always:**
- Decisions (developer, 27 Nov; design note A1, B2, C2, D1, E1, F1):
  - **Answer:** `visitId`, `jobId`, `date`, `startTime`, `endTime`, sorted by date, start time, job id, visit id; `Cache-Control: no-store`.
  - **Access:** only the Provider's own Visits, read through `dbContext.Jobs` (an owned type can't be queried alone); no token → `401`.
  - **Date:** missing or malformed → `400 validation.failed` (`[BindRequired]`, the existing invalid-model factory). At `DateOnly.MinValue`/`MaxValue` the handler clamps the range.
- **Canceled Jobs:** their Visits are left out, but `JobStatus.Canceled` doesn't exist on this branch. Every status counts for now; append a `deferred-work.md` entry: whichever of 3.3-T4 and 3.5 merges second adds `Status != Canceled` and its test.
- **Overlap:** every window is counted in minutes from midnight of the picked date D (dated D-1: −1440 + start; dated D+1: +1440 + start). An end earlier than the start gets +1440. Windows overlap when `a.start < b.end && a.end > b.start`, so windows that only touch don't overlap. Compare only when both times are set and differ.
- **Text:** "You have another visit {formatTimeRange} that day." / "… the day before." / "… the next day.", for the earliest overlap by start minute.
- **Loading:** the sheet loads only in Add and Edit modes, only for a non-empty date, once per date value; time or Purpose changes don't reload. On a failed load, only `otherVisits` are compared.
- **Exclusions:** the loaded Visit whose id equals `visitId` is skipped. The New Job page passes its other unsaved Visits, without the edited index.
- **Look:** `<app-banner variant="warning">` (status role) between End time and Purpose. It's not an error: no `aria-invalid`, no focus move, and Save emits as before.
- `features/` never import each other; `shared/ui` doesn't call the API. Error texts in specs come from constants, not literals, where they exist.

**Never:** a server check on save, a migration, wiring the Job screen (3.3-T3), Home, changing 3.3-T2b test assertions (only their providers may change).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected |
|---|---|---|
| Same day | D 11:00–12:30 vs D 10:00–12:00 | "You have another visit 10:00 AM–12:00 PM that day." |
| Touching | D 12:00–13:00 vs D 10:00–12:00 | no warning |
| Day before | D 00:30–02:00 vs D-1 22:00–01:00 | "…10:00 PM–1:00 AM the day before." |
| Next day | D 22:00–01:00 vs D+1 00:30–02:00 | "…12:30 AM–2:00 AM the next day." |
| Several | two overlaps | the earliest start is named |
| Itself | Edit, `visitId` = a loaded Visit's id | not compared |
| Load fails | API error | no warning from server Visits; Save works |
| API range | date D | D-2 and D+2 not returned; Provider B gets `[]` |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Customers/ListCustomers/` (`ICustomerListReader`, handler) and `Infrastructure/Persistence/CustomerListReader.cs` -- the pattern to copy: a reader port, a no-tracking projection, the isolation filter applied implicitly.
- `Infrastructure/Persistence/JobRepository.cs` `GetAsync` -- the Visits projection; `JobConfiguration.cs` -- Visits are `OwnsMany`.
- `Application/DependencyInjection.cs` (line 80 and on, handlers) and `Infrastructure/DependencyInjection.cs` (line 67, readers) -- register the new handler and reader.
- `Api/Controllers/CustomersController.cs` `ListAsync` -- the GET list action shape and remarks on one line (the \r\n note in `JobsController`); the global fallback policy gives `401`.
- `Api/DependencyInjection.cs` `InvalidModelStateResponseFactory` -- produces the `400`.
- `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests*.cs` -- `DatabaseFactoryAsync`, `SignUpAsync`, `CreateJobWithVisitsAsync`, `Visit`, `DayIn(clock, n)`, `FixedTimeProvider`. Visits can't be created in the past, so test around `DayIn(clock, 2)`.
- `tests/ServiceProvider.Infrastructure.Tests/Persistence/CustomerListReaderTests.cs` -- the Testcontainers reader test pattern.
- `src/client/src/app/features/jobs/job.service.ts` (+ spec) -- add `visitsOn(date)` over the generated `VisitsClient` (`nswag.json` uses string dates).
- `.../jobs/visit-rules.ts` -- add the window and overlap functions beside `endsNextDay`, `toFieldTime`, `addDays`.
- `.../jobs/visit-sheet/visit-sheet.ts` (+ html) -- `model` (`date`, `start`, `end` as `HH:mm`), `mode`; `Banner` is already imported. Use `rxResource` (as in `choose-customer.ts`), with the params being a computed date that's `undefined` in view mode. Guard `value()` with `hasValue()`.
- `.../jobs/new-job-page/new-job-page.ts` (+ html line 7) -- `visits`, `editedIndex`, `visitViewOf`.
- Specs that render the real sheet must stub `JobService.visitsOn`: `visit-sheet.spec.ts` (`beforeEach` providers, line 91), `new-job-page-real-children.spec.ts` (line 32), `new-job-page-visits.spec.ts` (line 56). In `new-job-page.spec.ts`, `VisitSheetStub` (line 165) needs the `otherVisits` input.
- `src/client/src/app/shared/formatting/time.ts` `formatTimeRange` -- reuse.

## Tasks & Acceptance

**Execution (tests first, each seen failing before its code):**
- [x] Server tests:
  - `Api.Tests/Controllers/VisitsControllerTests.cs`: three days sorted, D±2 excluded, five fields, `no-store`, Provider B, `401`, missing and bad date `400`. Move the shared helpers to `TestSupport` if needed.
  - `Infrastructure.Tests/Persistence/VisitListReaderTests.cs`: range, order, isolation.
  - `Application.Tests/Jobs/ListVisitsOnDate/ListVisitsOnDateQueryHandlerTests.cs`: D±1 and the clamping at the edges.
- [x] Server code:
  - `Application/Jobs/ListVisitsOnDate/`: `ListVisitsOnDateQuery`, handler, `IVisitListReader.ListAsync(from, to)`, `DayVisit`.
  - `Infrastructure/Persistence/VisitListReader.cs`; register the handler and the reader.
  - `Api/Controllers/VisitsController.cs` (`api/visits`, `Name = "ListVisits"`) and `Api/Dto/DayVisitResponse.cs`.
  - Release build to rewrite `openapi.json`, then `npm run api:generate`.
- [x] Client tests:
  - `visit-rules.spec.ts`: the matrix rows on the pure functions.
  - `job.service.spec.ts`: `GET /api/visits?date=`.
  - New `visit-sheet/visit-sheet-overlap.spec.ts`: loads once per date, no reload on times, `visitId` skipped, `otherVisits` compared, earliest named, three texts, banner not an error with Save emitting, failed load, no load in view mode.
  - `new-job-page-visits.spec.ts`: the other unsaved Visits reach the sheet without the edited one.
  - Add the stubs listed in the Code Map.
- [x] Client code: `job.service.ts`, `visit-rules.ts`, `visit-sheet.ts`/`.html` (`otherVisits` and `visitId` inputs, the resource, the computed warning, the banner), `new-job-page.ts`/`.html` (`otherVisits` computed).
- [x] `_bmad-output/implementation-artifacts/deferred-work.md`: append the Canceled-filter entry.

**Acceptance Criteria:**
- Given the branch, when `dotnet test` (Docker running) and `npm run check` run, then everything passes and every 3.3-T2b assertion is unchanged.
- Given the New Job form with a Visit today 10:00 AM–12:00 PM, when Add visit picks today 11:00 AM–1:00 PM, then the warning names "10:00 AM–12:00 PM that day" and Save adds the Visit.

## Implementation Notes

- Built by one subagent from this spec; checked against the diff from `baseline_commit` (the generated `api-client.ts` read separately).
- Choices made during the build: `VisitSlot` (date, start, end) is the type the overlap rule and `otherVisits` take; `firstOverlap` returns the Visit and `'before' | 'same' | 'next'`, and `overlapWarning` picks the text; the sheet's `overlapDate` is `undefined` in view mode or for an empty Date, so `rxResource` stays idle; `openapi.json` gains a "Visits" tag.
- Outside the Code Map: `visit-now.spec.ts` also renders the real sheet and got the same `visitsOn` stub (providers only).
- The `400` for a bad date has no `no-store` header: it is answered before the action runs, as every invalid-model answer is today.
- Verification (orchestrator, after the build): client `npm run check` green, 2381 tests (one existing budget warning on `company-profile-form.scss`); server new tests green with Docker: Api 7, Infrastructure 4, Application 4. Every matrix row is covered in `visit-rules.spec.ts` and `visit-sheet-overlap.spec.ts` (API range and Provider B in `VisitsControllerTests`).
- Review patches (6): the overlap banner sits in an always-rendered `aria-live="polite"` container; a test that a late answer for an earlier Date is dropped (`settle()` in that spec gained a `waitForStable` flag, off only in that test, because a pending load keeps `whenStable()` from finishing); `JobService` class comment; "Test Customer" in `VisitsControllerTests`; design note section 2 step 3 (the Canceled filter waits for 3.5) and section 1 (no "UX-DR36"). Three entries deferred: `visitId` on the Job screen (3.3-T3), sub-second Visit times, the rules files.
- Verified after the patches: `dotnet format` clean, Release build, server tests Domain 371, Application 627, Architecture 10, Infrastructure 324 (1 skipped), Api 529 (9 skipped); client `api:generate` (no change) and `npm run check` green, 2382 tests.
- After `bmad-review` (27 Nov, developer asked to apply): one live region for the warning (an always-rendered `role="status"` wrapper; `Banner.announce` accepts `null` for no role, with a banner test); `overlapWarning` cuts the times to `HH:mm` so seconds or a fraction never throw; `firstOverlap` names the one that ends first when two start at the same minute; `JobService.visitsOn` turns an empty body (`null`) into `[]`; a skipped `Leaves_out_the_Visits_of_Canceled_Jobs` reader test waits for 3.5; an API test for 0001-01-01 and 9999-12-31; `deferred-work.md` entries without a blank line, as in the rest of the file. Verified: client `npm run check` 2386 tests; server format, Release build, Domain 371, Application 627, Architecture 10, Infrastructure 324 (2 skipped), Api 531 (9 skipped).

## Spec Change Log

## Review Triage Log

| Finding | Claim | Verdict | Evidence / route |
|---|---|---|---|
| VG | No verification gaps found | — | nothing to route. |
| E1 edge + E2 edge | A Visit time with fractional seconds makes `formatTime` throw in `overlapText` and breaks the sheet | low | the server keeps sub-second `TimeOnly` (no truncation in `VisitValidator`/`JobRules`), but the app always sends `HH:mm:ss`; only a hand-made API call stores one, and the Visit card's `formatTime` throws on it already. defer: pre-existing server rule. |
| E3 edge | "Once per date" isn't a cache: A → B → A loads A again | low | rejected: the resource reloads only when the Date value changes, which is what the issue asks; a per-date cache adds state for a rare extra request. |
| B1 blind | The design note says the reader "skips Visits of Canceled Jobs" though the code defers it | low | patch: section 2, step 3 contradicts section 4 and `deferred-work.md`; a wording fix. |
| B2 blind | "UX-DR36" in the design note is an identifier CLAUDE.md asks to avoid | low | patch: drop it; the layout name is enough. |
| B3 blind | 3.3-T3 must pass `visitId` or every Edit visit warns about itself | medium | defer: the Job screen isn't in this task; recorded in `deferred-work.md`. |
| B4 blind | The warning banner appears together with its `role="status"`, which many screen readers don't announce | low | patch: `overlapText`'s `@if` inserts the live region already filled; wrap it in an always-present `aria-live="polite"` container. |
| B5 blind | No test that a late answer for an earlier Date is dropped | low | patch: every stub is synchronous `of(...)`; add a test with a `Subject`. |
| B6 blind | Typing a year on desktop sends a request for each intermediate year | low | rejected: the target is the phone's picker, which sets whole dates; a debounce or guard adds complexity, and `rxResource` cancels the stale ones. |
| B7 blind | `firstOverlap` calls `overlapDayOf` twice per Visit | low | rejected: at most a few Visits; a refactor with no harm to users. |
| B8 blind | The rules files don't list the new endpoint, reader, inputs and functions | low | defer: agent-context files, done in Flow step 6. |
| B9 blind | `VisitsControllerTests` uses the first name "Linda" | low | patch: the name is common test data across the repo, but CLAUDE.md asks for no real names; the new file uses "Test Customer". |
| B10 blind | The spec named in `deferred-work.md` isn't in the diff | false | the spec was left out of the review diff on purpose; the file exists and goes into the same commit. |
| B11 blind | `JobService`'s class comment still says it covers only Jobs | low | patch: one comment. |
| B12 blind | The warning doesn't name the Job or Customer | false | the text is fixed by the issue and the `add_visit_overlap` layout; `jobId` is in the answer per the issue's contract. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: green; the `openapi.json` diff is only the new endpoint and schema.
- `cd src/client && npm run api:generate && npm run check` -- expected: format, lint, all tests and build pass.
