---
title: '3.3-T1b Endpoints to add, edit and delete a Visit on a Job'
type: 'feature'
created: '2026-11-25'
status: 'done'
route: 'dispatch'
baseline_commit: '2fe2b9b7899bd737069c5cc14066b33310acacaa'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story3/design-note-visit-endpoints.md'
  - '{project-root}/docs/design/epic3/story3/design-note-visit-endpoints-tests.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 3.3-T1a (#223) left stubs and failing tests for `POST /api/jobs/{jobId}/visits`, `PUT` and `DELETE .../visits/{visitId}` and a Visit `Version`. Issue #224 needs them implemented on top of 3.1-T1b (merged in `origin/feature/3.1-add-job-and-new-job-form`).

**Approach:** Bring in 3.1-T1b, then implement the stubs as the approved design note says (decisions A1, B2, C1, D1, E1 and 1–8), making every 3.3-T1a test pass with only the listed test updates.

## Boundaries & Constraints

**Decisions (25 Nov 2026):**
- **Branch base (a):** reset `task/job-edit-delete-api-#224` to `origin/feature/3.3-visits-on-a-job` (2381d5d), cherry-pick the design-note commit (81c9335) and commit the new `epic-3-context.md`, then merge `origin/feature/3.1-add-job-and-new-job-form` and resolve its 7 conflicts (`server.md`, `JobsController`, `VisitResponse`, `openapi.json`, `Job`, `Visit`, `JobRepository`), keeping 3.1 code plus the 3.3-T1a additions. The old head stays in the reflog.
- **Spec size:** kept as one spec (about 2,100 tokens).

**Always:**
- Handler order: read Provider → local now (`JobRules.NowIn`) → `VisitValidator` (add, update; nothing loaded on error) → `FindAsync` (404 for no Job or a Visit not in it) → update: `version` ≠ `Visit.Version` → 409 → Domain (`VisitRuleException` → 400) → one save (`false` → 409).
- **Lock (D1):** `JobRules.IsVisitLocked(date, start, end, localNow)` = `localNow >= max(date+1 00:00, end moment)`; end moment = `date + end`, +1 day when end < start. Same-day Visit locks at midnight after its day; 11 PM–1 AM locks at 1 AM next day.
- **Validator (A1, E1):** `VisitValidator.Validate(VisitCardInput, DateTime localNow)` shares the per-Visit checks of `JobValidator` (plain field names); `visit.date_in_past` when the sent Visit would be locked. `JobValidator` keeps the day rule.
- **Domain (B2):** `Job.AddVisit(VisitInput, DateTime localNow)`, `UpdateVisit(Guid, VisitInput, DateTime localNow)`, `RemoveVisit(Guid, DateTime localNow)`. Add/update throw `ArgumentException` for a broken value or a Visit that would be locked; update/remove throw `VisitRule.PastLocked` for a locked stored Visit (checked before `VisitsRequired`, C1). New Visit: `Position` = max + 1, `Version` 0. Add/remove: `Job.Version` + 1; update: `Visit.Version` + 1 only.
- **23-hour limit removed (decision 8):** `MaxVisitHours`, its checks, `visit.duration_too_long` in `JobErrorCodes`/`ErrorCodes`/`error-messages.ts`, doc comments. `JobRules.VisitLength` stays.
- Texts: `visit.past_locked` "This visit is over and can't be changed."; `visit.end_not_after_start` "End time must be after the start."
- `Visits.Version`: concurrency token, default 0, `ValueGeneratedNever`; migration `AddVisitVersion` generated after the merge. `GET` returns `version` per Visit.
- Controller remarks on one line; `openapi.json` and `src/client/src/app/api/generated` regenerated.

**Never:**
- Change 3.1/3.3-T1a tests beyond: `DateOnly today` → local `DateTime` arguments, end-before-start error cases → equal end, the 23-hour test → valid, `ErrorCodesTests` count. Anything else that looks wrong: stop and report.
- An overlap check, a Job-status lock, a `Visits` `DbSet`, a client screen; push or commit without the developer asking.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected | Error Handling |
|---|---|---|---|
| Add | valid, 4 Visits | 201 Visit, `version` 0; Job `version` +1 | N/A |
| 6th | 5 Visits | 400 `job.too_many_visits` on `visits` | nothing saved |
| Overnight add | 11 PM–1 AM today | 201, as sent | N/A |
| Edit running overnight Visit | yesterday 11 PM–1 AM, now 12:30 AM, same date sent | 200, `version` +1 | N/A |
| Edit after its end | same, now 1:00 AM | 400 `visit.date_in_past` on `date` | nothing saved |
| Delete locked | yesterday 9–10 AM | 400 `visit.past_locked` on `visitId` | nothing saved |
| Stale | old `version` | 409 `resource.changed_elsewhere` | nothing saved |
| Foreign / deleted | B's Job, other Job's Visit | 404 `resource.not_found` | same as missing |
| 9:00–8:59 | any | valid (no 23-hour limit) | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Jobs/JobRules.cs` -- add `NowIn`, `IsVisitLocked`; drop `MaxVisitHours`.
- `.../Domain/Jobs/Job.cs` -- after merge: 3.1 `Create` + private `GuardVisit` (reuse, minus the 23-hour check); fill `AddVisit`/`UpdateVisit`/`RemoveVisit`; `Visit.Create` is `internal` (takes position, `utcNow` for the v7 id — derive from `localNow` or pass a fresh `Guid.CreateVersion7()`).
- `.../Domain/Jobs/Visit.cs` -- merge 3.1 (`Position`, `Create`) with 3.3 `Version`; add internal `Update`.
- `.../Application/Jobs/JobValidator.cs` -- extract `ValidateVisit` into a shared internal method with a field prefix and a date check delegate; remove duration branch.
- `.../Application/Jobs/VisitValidator.cs`, `AddVisit/`, `UpdateVisit/`, `DeleteVisit/` handlers -- copy `CatalogItems/UpdateCatalogItem/UpdateCatalogItemCommandHandler.cs`; Provider read as in `CreateJob/CreateJobCommandHandler.cs` (3.1).
- `.../Application/Jobs/JobDetails.cs` -- keep `VisitDetails.Version`; `IJobRepository.FindAsync` from 3.3.
- `.../Infrastructure/Persistence/JobRepository.cs` -- 3.1 body + `FindAsync` (`dbContext.Jobs.SingleOrDefaultAsync`), `version` in the `GetAsync` projection.
- `.../Infrastructure/Persistence/Configurations/JobConfiguration.cs` -- `Version` in `OwnsMany`; migration via the server.md command.
- `.../Api/Controllers/JobsController.cs` -- 3.1 actions + 3.3 actions; mapping like `CatalogItemsController.cs` (`ApiProblems.Conflict()`, `NotFound()`, `ValidationFailed`); add → `CreatedAtRoute(GetJobRoute, {id = jobId}, visit)`.
- `.../Api/Dto/*Visit*.cs`, `Errors/ErrorCodes.cs` -- end/past doc comments; drop `VisitDurationTooLong`.
- `src/client/src/app/api/error-messages.ts` -- texts above; `error-messages.spec.ts` needs a text per code.
- Tests to update: `Domain.Tests/Jobs/JobVisitTests.cs`, `Application.Tests/Jobs/VisitValidatorTests.cs`, `JobValidatorTests.cs`, `AddVisit/AddVisitCommandHandlerTests.cs`, `Api.Tests/Controllers/JobsControllerTests.Visits.cs`, `Api.Tests/Errors/ErrorCodesTests.cs`.

## Tasks & Acceptance

**Execution:**
- [x] git -- branch base per decision (a); resolve conflicts keeping 3.1 code plus 3.3-T1a additions.
- [x] Domain -- `JobRules`, `Visit`, `Job` per Always; remove the 23-hour limit.
- [x] Application -- shared Visit checks, `VisitValidator`, three handlers, codes.
- [x] Infrastructure -- `FindAsync`, `Version` mapping, `AddVisitVersion` migration.
- [x] Api -- three actions, DTO docs, `ErrorCodes`; build to rewrite `openapi.json`.
- [x] Client -- `npm run api:generate`, `error-messages.ts`.
- [x] Tests -- listed updates; new: lock at 12:59/1:00 AM for 11 PM–1 AM and at 12:00 AM for a same-day Visit (Domain, validator); add/update to a locked Visit throws (Domain); handler edit at 12:30 AM; 9:00–8:59 valid.

**Acceptance Criteria:**
- Given the merged branch, when all server tests run, then every 3.1 and 3.3-T1a test passes and the architecture tests pass.
- Given the build, when `openapi.json` and the client are regenerated, then neither contains `visit.duration_too_long` and both contain the three Visit operations.

## Implementation Notes

- Branch reset to `origin/feature/3.3-visits-on-a-job` (old head 81c9335 in the reflog); design note cherry-picked (709ae03); `epic-3-context.md` committed (c47c84d); `origin/feature/3.1` merged in 2fe2b9b (the baseline). The merge keeps 3.1-T1b code plus the 3.3-T1a stubs: `Job.AddVisit/UpdateVisit/RemoveVisit`, `JobRepository.FindAsync`, `VisitValidator`, the three handlers and the three controller actions still throw or answer 501. Merge-only fixes: duplicate `VisitDateInPast` removed from `JobErrorCodes`/`ErrorCodes`; `VisitResponse.From` and the `GetAsync` projection carry `Version`; `ErrorCodesTests` job count 19 (18 after the 23-hour code goes). `openapi.json`/client are still the 3.1 ones. After the merge the 3.1 Domain and Application Job tests pass (37 + 82).
- Implementation (25 Nov 2026): all layers done; Tests task open. 5 3.3-T1a handler tests fail in setup, not in the code under test: their `Given` builds the Job with `Job.Create` at 05:00 UTC Nov 25 in New York (already Nov 25) with a Nov 24 Visit, which the 3.1-T1b guard in `Job.Create` refuses. Fixing them needs a test change outside the allowed list, so it was reported, not made. Also removed the 9:00 to 8:59 row from the 3.1 `JobTests.BrokenRules` (the Domain copy of the 23-hour test) and added a valid test for it.

- Developer-approved (25 Nov 2026): the `Given` setup of `UpdateVisitCommandHandlerTests` and `DeleteVisitCommandHandlerTests` creates the Job a day before the handler clock (`UtcNow.AddDays(-1)`), because 3.1-T1b's `Job.Create` refuses a Visit before its own day; assertions unchanged.
- `JobTests.BrokenRules` lost its 9:00–8:59 row (a 23-hour-limit case, now valid) and gained `A_Visit_from_9_AM_to_8_59_AM_is_accepted`.
- Matrix audit: added `JobsControllerTests.AddVisit_from_11_PM_to_1_AM_today_returns_201_with_the_times_as_sent` (the overnight-add row had no API test).
- Verification: format clean; Release build 0 warnings; tests Architecture 10, Domain 361, Application 601, Infrastructure 311 (+1 skipped), Api 519 (+9 skipped), all passing. Client: `api:generate`, format, lint and build pass; `npm run check` fails only on the 29 3.1-T2b tests written to fail until 3.1-T2c (`new-job-page.spec.ts`, `provider-shell.spec.ts`, `main-nav.spec.ts`), the same without this task's client changes.

- Review patches (step 4): `JobRepositoryTests` (stale Visit update and concurrent add, two contexts on SQL Server), token assertions in `AppDbContextModelTests`, `JobVisitTests` for the only locked Visit and the 10 PM–12 AM boundary, `Location`/`no-store` assertions in `JobsControllerTests.Visits`. Re-verified: format clean; Release build 0 warnings; Architecture 10, Domain 363, Application 601, Infrastructure 314 (+1 skipped), Api 519 (+9 skipped) all pass; `npm run check` still fails only on the 29 3.1-T2b tests.

- After the build (developer-requested): `ValidateVisit` and the Visit field names moved into `VisitValidator`; the one-line text check moved into the new `OneLineTextValidator`. From `/bmad-review`: `IsVisitLocked` never locks 9999-12-31; `NowIn` holds the first pass of a repeated daylight-saving hour one tick before the repeat; PUT requires `version` (`JsonRequired`); with an incomplete time window the validator refuses only what is surely over (no end: before yesterday); `Job.AddVisit` takes `utcNow` for the Visit id; one `ValidationFailed` helper in `JobsController`; new tests: `JobRulesTests`, handler tests at 2:00 AM Chicago, three more `JobRepositoryTests` interleavings, `VisitValidatorDomainParityTests`; "Linda Carter" replaced in `JobRepositoryTests`. Re-verified: Domain 370, Application 617, Infrastructure 317 (+1 skipped), Api 520 (+9 skipped), Architecture 10; format clean; 0 warnings; client unchanged except the 29 3.1-T2b tests.

- Developer's decision (25 Nov 2026): creating a Job uses the add/edit date rule too. `JobValidator.Validate(JobInput, DateTime localNow)` and `Job.Create` refuse only a Visit that is already over (`IsVisitLocked`); `VisitValidator.ValidateVisit` takes `localNow` instead of a delegate. Re-verified: Domain 371, Application 620, Infrastructure 317 (+1 skipped), Api 520 (+9 skipped), Architecture 10; client generation stable.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap, blind | No database test that a stale Visit update or a concurrent add/delete is caught by the `Visit.Version`/`Job.Version` tokens (no `JobRepositoryTests`; `AppDbContextModelTests` checks only `Provider.Version`) | medium | Pre-verified: the API stale test is refused by the in-memory check; handler tests mock the repository; removing `IsConcurrencyToken()` breaks no test, so a 6th Visit or a silent overwrite could ship | patch |
| 2 | verification-gap | "past locked before only Visit" on delete is untested | low | Pre-verified: every test of the only Visit uses a Visit that is not locked; swapping the checks in `RemoveVisit` passes all tests; the fix is one test | patch |
| 3 | verification-gap | `Location` on the add 201 and `no-store` on the 201/200/204 Visit answers are untested | low | Pre-verified: `Location` is asserted only for Job create; direct assertion additions | patch |
| 4 | blind | A Visit ending exactly at 12:00 AM (10 PM–12 AM) has no lock-boundary test | low | `IsVisitLocked`: end = next midnight = `dayOver`, locks at midnight (correct today); the `>=` boundary is unguarded; a direct test addition | patch |
| 5 | verification-gap, blind | A locked Visit sent back with its own past date gets `visit.date_in_past`, not `visit.past_locked` | low | Real, but accepted in the design note (risk 8, the stale form after midnight; E1 keeps validation before load); a locked Visit is view only on the client | rejected |
| 6 | edge-case | `date` 9999-12-31 makes `IsVisitLocked` overflow (`AddDays(1)`) → 500 | low | Real for a crafted request; the date picker can't send it and 3.1 left extreme dates alone; the fix adds a guard branch | rejected |
| 7 | edge-case | DST fall-back repeats 1:00–1:59 AM, so a Visit ending 1:30 AM can lock, unlock, lock | low | Real once a year for an hour, only for that end time; fixing needs UTC conversion of local Visit times | rejected |
| 8 | edge-case, blind | `JobRules.VisitLength` has no caller | low | True, but the approved intent keeps it ("`JobRules.VisitLength` stays") for 3.3-T4 and 3.8 | rejected |
| 9 | edge-case, blind | `.claude/rules/server.md` still says "up to 23 hours", misses `VisitRuleErrors.cs` and `FindAsync` | low | True; agent-context file, updated in flow step 6 | defer |
| 10 | blind | "End time must be after the start." contradicts the next-day rule | false | The text is the BA decision of 25 Nov 2026, fixed in the intent | rejected |
| 11 | blind | Without the 23-hour limit a slip (2 PM–1 PM) saves a ~23-hour Visit | false | Decision 8 of the intent removes the limit; 2 PM–1 PM was accepted with the limit too | rejected |
| 12 | blind | `AddVisit` can add a Visit dated before the Job's `CreatedOn` (11 PM–1 AM yesterday at 12:30 AM) | low | Real and intended: the design note E1 allows adding a running past-midnight Visit until its end | rejected |
| 13 | blind | `AddVisit` makes the Visit id from the system clock, not `TimeProvider` | low | Real; no test or rule depends on the id's time; fixing adds a parameter to a public method | rejected |
| 14 | blind | No test makes `SaveChangesAsync` return `false` for add or delete | false | `AddVisitCommandHandlerTests` (line 111) and `DeleteVisitCommandHandlerTests` (line 116) stub `false` and expect `ChangedElsewhere`; the database part is #1 | rejected |
| 15 | blind | "Design Note 3.3-T1b, decision 8" points at nothing | false | Section 4 of the note has decision 8 ("The 23-hour limit is removed") | rejected |
| 16 | blind | "Choose today or a later date." does not fit added or changed Visits | false | A locked Visit is always dated before today (a Visit dated today never locks before midnight), so the advice is right | rejected |
| 17 | blind | `AddVisitVersionMigrationTests` may not match the configured default | false | It asserts `int`, `NO`, `((0))` and passed against SQL Server in this run | rejected |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- 0 warnings
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- all pass
- `cd src/client && npm run api:generate && npm run check` -- passes
