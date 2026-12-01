---
title: '3.3-T1a Failing tests and stubs for the add, edit and delete Visit endpoints'
type: 'feature'
created: '2026-11-25'
status: 'done'
baseline_commit: '7eaa800484c2c87e474cba354d2c8625599df25b'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story3/design-note-visit-endpoints-tests.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.3 needs `POST /api/jobs/{jobId}/visits`, `PUT` and `DELETE .../visits/{visitId}` and a `Version` on each Visit. 3.3-T1b (#224) needs the stubs that fix the contract and the failing tests first (issue #223, design note `design-note-visit-endpoints-tests.md`, section 4.1 is the contract).

**Approach:** Add compiling stubs exactly as section 4.1 names them: every new method throws `NotImplementedException`, every new action returns `501`. Then write the tests of section 4.3, copying the style of the 3.1 Job tests. The branch starts from `feature/3.1-add-job-and-new-job-form` and relies only on the 3.1-T1a stubs.

## Boundaries & Constraints

**Always:**
- Every new test compiles. Each one fails against the stubs, except: `No_token_returns_401` for the three new actions, the unreadable-body case, and the new error-codes test in `ErrorCodesTests`. Every existing test that passes today still passes; architecture tests included. `HasPendingModelChanges` stays false: no `DbSet`, configuration or migration.
- Rules and codes as design note 4.2. Field names: Visit errors use the plain names `date`, `startTime`, `endTime`, `purpose`; Job rules use `visits`; `visit.past_locked` uses `visitId`. Tests compare against `JobErrorCodes` / `ErrorCodes` constants, not string literals. Two new constants: `visit.date_in_past`, `visit.past_locked` (so `JobErrorCodes` has 18; `ErrorCodesTests` expects 18).
- Validation order: validation (needs `today`), then not found, then stale `version`, then the Job rules. The date is compared as a day in the Provider's time zone; today is valid.
- Add and remove raise `Job.Version`; update raises only the Visit's `Version`. A Visit is created at `Version` 0.
- The new Visit answers carry `version` and no Job version: `{ date, endTime, id, purpose, startTime, version }`. `201` for add, `200` for update, `204` for delete. Times stay `HH:mm:ss`.
- Tests that need a Job use `Job.Create`, which is still a stub: they fail for that reason too (design note, risk 1). Do not work around it.
- New `.cs` files follow `src/server/.editorconfig` and pass `dotnet format`; XML remarks on the controller stay on one line.

**Never:**
- Write real logic, an EF configuration, a `DbSet` or a migration; texts in `error-messages.ts`; the day (overlap) query; the past-date test on `POST /api/jobs` (design note decision 2).
- Stage `openapi.json`, the generated client or `.claude/`. Commit or push (the developer commits).
- Change an existing test or production behaviour, except the four minimal edits that the new contract forces: `VisitDetails` gets a last `int Version` parameter, so the two `new VisitDetails(...)` calls in the 3.1 handler tests pass the Visit's version; the 3.1 API create test adds `version` to the Visit property names; `AddJobsMigrationTests.The_Visits_table_has_the_columns...` adds the `Version` column (`int`, `NO`, `((0))`); `ErrorCodes` and both `DependencyInjection.cs` get the new entries.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Add | valid body, Job has 1–4 Visits | `201`, the Visit with `version` 0; `GET` shows it sorted; Job `version` +1; an overlapping Visit is saved | N/A |
| Update | valid body, current `version` | `200`, the Visit with `version` +1, purpose trimmed; Job `version` unchanged | N/A |
| Delete | Job has 2+ Visits | `204`; `GET` no longer shows it; Job `version` +1 | N/A |
| Invalid fields | empty or broken body, date before today | `400 validation.failed`, every field error at once | nothing saved, Job not loaded |
| 6th Visit / only Visit | add to a Job with 5 / delete the last | `400` `job.too_many_visits` / `job.visits_required` on `visits` | nothing changes |
| Past Visit | update or delete a Visit dated before today | `400 visit.past_locked` on `visitId` | nothing changes |
| Not found | unknown Job; another Provider's Job; another Job's Visit; deleted Visit | `404 resource.not_found`, same body for all | N/A |
| Stale / lost save | old `version`; another save wins the race | `409 resource.changed_elsewhere` | nothing saved |
| No token | the three actions | `401` | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Jobs/Job.cs`, `Visit.cs`, `VisitInput.cs` -- add `Visit.Version`, `Job.AddVisit(VisitInput)` returning the `Visit`, `UpdateVisit(Guid visitId, VisitInput, DateOnly today)`, `RemoveVisit(Guid visitId, DateOnly today)` (stubs); new `VisitRuleException` (public `Rule`) and `VisitRule` { TooManyVisits, VisitsRequired, PastLocked } in `Domain/Jobs/`. An unknown Visit id is an `ArgumentException`. Visit fields keep the `JobRules` rules (broken value: `ArgumentException`).
- `src/server/ServiceProvider.Application/Jobs/` -- add `VisitValidator.Validate(VisitCardInput, DateOnly today)` (stub; reuses `JobValidator` field constants, adds `visit.date_in_past` on `date`); `VisitChangeResult` + `VisitChangeStatus` { Saved, Invalid, NotFound, ChangedElsewhere } carrying a `VisitDetails` or `JobError`s; `VisitDeleteResult` + `VisitDeleteStatus` { Deleted, Invalid, NotFound, ChangedElsewhere }; `VisitDetails` gets `int Version` last; `IJobRepository.FindAsync(Guid jobId, CancellationToken)` returns the tracked `Job?` with its Visits; `JobErrorCodes.VisitDateInPast`, `VisitPastLocked`. Copy `CatalogItems/UpdateCatalogItem/` and `ChangeResult` for shape.
- `src/server/ServiceProvider.Application/Jobs/AddVisit/`, `UpdateVisit/`, `DeleteVisit/` -- `AddVisitCommand(Guid JobId, VisitCardInput Visit)`, `UpdateVisitCommand(Guid JobId, Guid VisitId, VisitCardInput Visit, int Version)`, `DeleteVisitCommand(Guid JobId, Guid VisitId)`; handlers `AddVisitCommandHandler`, `UpdateVisitCommandHandler`, `DeleteVisitCommandHandler`, each with constructor `(IJobRepository, IProviderRepository, ICurrentProvider, TimeProvider)` (delete needs `today` too, for the past lock); `HandleAsync` throws, with the discard line of `CreateJobCommandHandler`. Register in `Application/DependencyInjection.cs` (line ~77).
- `src/server/ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- `FindAsync` throwing stub.
- `src/server/ServiceProvider.Api/Controllers/JobsController.cs`, `Dto/` -- `POST {jobId:guid}/visits` (route `AddVisit`), `PUT {jobId:guid}/visits/{visitId:guid}` (`UpdateVisit`), `DELETE` same (`DeleteVisit`), each `501` via `NotImplementedYet()`, with `ProducesResponseType` for `201/200/204`, `400`, `401`, `404`, `409`, `500` as fits; `AddVisitRequest`, `UpdateVisitRequest` (+ `int Version`, `JsonNumberHandling.Strict`, as `UpdateCatalogItemRequest`); `VisitResponse` gets `int Version` last. `Errors/ErrorCodes.cs` gets `VisitDateInPast`, `VisitPastLocked`.
- Tests to copy: `tests/ServiceProvider.Domain.Tests/Jobs/JobTests.cs`; `tests/ServiceProvider.Application.Tests/Jobs/JobValidatorTests.cs`, `.../CreateJob/CreateJobCommandHandlerTests.cs` (Chicago 05:00 UTC trick, `FixedTimeProvider`), `.../CatalogItems/UpdateCatalogItem/UpdateCatalogItemCommandHandlerTests.cs` (stale and lost save); `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddJobsMigrationTests.cs`; `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.cs` (helpers `SignUpAsync`, `SendAsync`, `AssertValidationFailedAsync`, `AssertNotFoundProblemAsync`, `DatabaseFactoryAsync`) and `TestSupport/MutableTimeProvider.cs` (advance the handler's clock; the access token is checked against the system clock, so the token stays valid).
- Do not change `AppDbContextModelTests`, the 3.1 `JobValidator`/`CreateJobCommandHandler` stubs or their tests.

## Tasks & Acceptance

**Execution:**
- [x] `Domain/Jobs/` -- `Visit.Version`, `VisitRuleException`, `VisitRule`, `Job.AddVisit/UpdateVisit/RemoveVisit` stubs -- section 4.1 contract.
- [x] `Application/Jobs/` -- `VisitValidator`, two result types, `VisitDetails.Version`, `IJobRepository.FindAsync`, two codes, `AddVisit/UpdateVisit/DeleteVisit` commands and handlers, DI -- contract and registration.
- [x] `Infrastructure/Persistence/JobRepository.cs` -- `FindAsync` stub.
- [x] `Api/` -- three stub actions, two request DTOs, `VisitResponse.Version`, two `ErrorCodes` entries.
- [x] `tests/ServiceProvider.Domain.Tests/Jobs/JobVisitTests.cs` -- add (5th fine, 6th throws `TooManyVisits`; raises `Job.Version`, returns the trimmed Visit at `Version` 0); update (fields and trimmed purpose, Visit `Version` +1 and `Job.Version` unchanged, past Visit throws `PastLocked`, Visit dated today fine, unknown id and broken value throw `ArgumentException`); remove (Visit gone, `Job.Version` +1, only Visit throws `VisitsRequired`, past Visit throws `PastLocked`, unknown id `ArgumentException`).
- [x] `tests/ServiceProvider.Application.Tests/Jobs/VisitValidatorTests.cs` -- one test each: empty Date, Start, End, Purpose; end equal to and before start; Purpose 100 valid, 101 too long, spaces only, line break; date before today, today valid, every error at once.
- [x] `tests/ServiceProvider.Application.Tests/Jobs/AddVisit/`, `UpdateVisit/`, `DeleteVisit/` handler tests -- each calls the repository and saves once, answers as the result type; invalid input loads no Job; unknown or another Provider's Job and another Job's Visit are `NotFound`; stale `Version` and a lost save are `ChangedElsewhere`; 6th Visit, only Visit, past Visit are `Invalid` with the codes and fields of 4.2; today comes from the Provider's time zone (Chicago vs New York at 05:00 UTC); an overlapping Visit is saved. Update the two `VisitDetails(...)` calls in the 3.1 handler tests.
- [x] `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddVisitVersionMigrationTests.cs` -- `Visits.Version` is `int`, not null, default 0; add the `Version` row to the 3.1 Visits column test.
- [x] `tests/ServiceProvider.Api.Tests/Controllers/` (a `partial` `JobsControllerTests` in a new file) and `Errors/ErrorCodesTests.cs` -- the matrix rows end to end (past Visit made by moving the clock forward; Provider B gets `404` on add, update, delete; Job `version` +1 after add and delete, not after update; `GET` returns each Visit's `version`, sorted; `08:00` returns `08:00:00`; unreadable body `400` without field errors); `No_token_returns_401` for the three actions, with no `[AllowAnonymous]`; the 18 job and visit codes are published; add `version` to the 3.1 Visit property-names assertion.

**Acceptance Criteria:**
- Given the stubs, when the solution is built in Release, then it has 0 warnings, and `dotnet format --verify-no-changes` passes.
- Given Docker, when `dotnet test` runs, then only the new Visit tests fail (minus the passing ones listed under Always), the 3.1 Job tests keep failing, and every other existing test passes.

## Implementation Notes

- Implemented by a subagent from this spec; checked against the diff since `baseline_commit`.
- Verification on 2026-11-25: `dotnet format --verify-no-changes` exit 0; Release build 0 warnings, 0 errors; Architecture 10/10 pass. Failing, all new Visit tests and 3.1 Job tests: Domain 58, Application 114, Api 29, Infrastructure 5 (the last two as reported by the subagent). Domain and Application failures are all `NotImplementedException` or `Assert.Throws` expecting `ArgumentException` against the stub. One unrelated failure, `ProvidersControllerTests.Each_Provider_reads_its_own_profile` (Europe/Kyiv vs America/New_York), also fails on a clean checkout of HEAD.
- Beyond the four edits listed under Never: `JobsControllerTests` is `partial` (new tests in `JobsControllerTests.Visits.cs`); the existing job-codes test now expects 18 codes; the new 401 test is `No_token_returns_401_on_the_Visit_actions` because `No_token_returns_401` already exists; `VisitRuleException` has the standard constructors (the rule defaults to `TooManyVisits` in the ones without a rule).
- `Infrastructure/DependencyInjection.cs` is unchanged: `IJobRepository` is already registered.
- The API past-Visit tests advance `MutableTimeProvider` and fail at `POST /api/jobs` against the stubs, so that path is unverified until 3.1-T1b and 3.3-T1b land.
- `openapi.json` is rewritten by the build and not staged. Nothing committed.
- After a second review pass (2026-11-25): added `UpdateVisit_with_the_version_as_a_string_is_refused` (passes against the stub, like the unreadable-date case); the update API test now moves a Visit from last to the middle with 3 Visits, and the follow-up PUT asserts `200`. Full run with Docker: Api 29 failing (28 Job tests and the unrelated Providers test), Infrastructure 5, Domain 58, Application 114, Architecture 10/10.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind, edge-case | `VisitRuleException` rule-less constructors default `Rule` to `TooManyVisits` | low | Real: a rule-less throw would read as too many Visits. Build passes without them (no CA1032) | patch (removed) |
| 2 | blind, edge-case | Missing `version` on PUT binds to 0 | low | Same as `UpdateCatalogItemRequest` and every other non-nullable `Version` in the API; a client that omits it is a client bug, and a new required-version code is outside the note | rejected (low) |
| 3 | blind, verification-gap, edge-case | No database test of the concurrency rules (6th-Visit race, update and delete races, `FindAsync`, mapping to `false`) | medium | Design note risk 6 records it; `JobRepository` is a stub, so the test needs the implementation | defer |
| 4 | blind | A Job with 5 Visits that are all past can neither take a 6th nor delete one | medium | Real: the 5-Visit limit and the past lock together leave no way out. The answer is a product decision (BA), not a test | defer |
| 5 | blind, verification-gap, edge-case | Order of `VisitsRequired` and `PastLocked` for the only, past Visit is not pinned | low | Both answers are 400 with a clear code; the spec's Design Notes say the order is left open on purpose | rejected (low) |
| 6 | blind, verification-gap, edge-case | No API test of `409` on add and delete | medium | Real, but a lost save cannot be forced through the API without a hook; belongs with the repository race test | defer |
| 7 | blind | `ChangedElsewhere` wording says Visit for add; remarks of POST and DELETE do not say when `409` occurs | low | Wording only | patch |
| 8 | verification-gap, edge-case | `VisitChangeStatus.Invalid` says nothing was loaded for field errors, but the Provider is | low | Wording only; the Job is not loaded | patch |
| 9 | blind, edge-case | Missing or unusable Provider time zone is untested in the three handlers | low | As 3.1 rows 12 and 22: a signed-in token always has its Provider, and sign-up stores only usable zones | rejected (false) |
| 10 | blind | The new-date rule is split between the validator and the Domain; `AddVisit` has no `today` | low | Decision B1 of the design note, as #223 lists them | rejected (false) |
| 11 | blind | The `Visits.Version` column is asserted in two migration tests | low | The 3.1 column test must list every column, and the note asks for the new test; the overlap is small | rejected (low) |
| 12 | blind | `openapi.json` and the Angular client are missing from the diff | false | `openapi.json` is excluded from the review diff only (changed, not staged); the client is 3.3-T3 work and the note says 3.3-T1b commits `openapi.json` | rejected (false) |
| 13 | blind | Task identifiers in comments; transient test comments; duplicated handler-test setup | low | Same style as the 3.1 Job tests and stubs | rejected (low) |
| 14 | blind | Missing API tests: PUT validation before 404, malformed route GUID, CR-only purpose, 4 to 5 Visits | low | Covered at validator, handler or Domain level; the 3.1 API tests make the same trade | rejected (low) |
| 15 | blind, edge-case | `AddVisit_with_an_empty_body...` used the real clock for both the date and the server | low | Real, tiny: a midnight crossing in Chicago would flip the date | patch (fixed clock) |
| 16 | edge-case | No test of a newer or negative version being `ChangedElsewhere` | low | `UpdateCatalogItem` tests only an older version; an inequality check is the natural code | rejected (low) |

## Design Notes

- The 6th-Visit race is not tested; the tests prove only that add and remove raise `Job.Version` (design note, risk 6). The order of the Job rules when both apply (only Visit that is also past) is not pinned.
- Where the design note leaves a name open (result and status types, command shapes, route names, the plain Visit field names) this spec decides, so 3.3-T1b keeps it as the contract.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings, 0 errors
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- expected: failures only in new Visit tests and the 3.1 Job tests; the passing set as in Always
- `git status` -- expected: `openapi.json` changed but not staged; nothing committed
