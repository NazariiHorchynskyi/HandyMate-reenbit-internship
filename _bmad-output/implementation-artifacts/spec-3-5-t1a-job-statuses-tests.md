---
title: '3.5-T1a Failing tests and stubs for Job statuses, Cancel Job and Move to Active'
type: 'feature'
created: '2026-11-26'
status: 'done'
baseline_commit: 'a19bc692ccdfaf342deefce25a61a4b7275132eb'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story5/design-note-job-statuses-tests.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.5 needs Job statuses (Active, Completed, Canceled), `POST /api/jobs/{id}/cancel` and `/move-to-active`, and `job.locked` on the Visit endpoints. 3.5-T1b (#237) needs the stubs that fix the contract and the failing tests first (issue #236; design note `design-note-job-statuses-tests.md`, section 4 is the contract).

**Approach:** Add compiling stubs exactly as design note 4.1 names them: new methods throw `NotImplementedException`, new actions return `501`. Then write the tests of 4.3 in the style of the 3.1 and 3.3 Job tests. The branch is cut from `feature/3.3-visits-on-a-job`, whose Job and Visit code is real.

## Boundaries & Constraints

**Always:**
- Every new test compiles and fails against the stubs, except: `No_token_returns_401` for the two new routes, the new-Job-is-Active test, the architecture test (G1) and the new error-codes test. Every other existing test still passes; `HasPendingModelChanges` stays false (no migration; `JobConfiguration` ignores `CanceledOn` and `PaidOn`, decision H1).
- Rules, codes and fields as design note 4.1 and 4.2: `id` on the status actions, `jobId` for `job.locked` on Visit actions. Tests compare against `JobErrorCodes` / `ErrorCodes` constants, not literals; `JobErrorCodes` and `ErrorCodes` get four codes (22 job and visit codes in all).
- Status handlers: not found, then stale `Version` (`ChangedElsewhere`), then the Job rule. Visit handlers: `job.locked` (Domain `VisitRule.JobLocked`) comes before every other Job rule.
- `Cancel`, `MoveToActive` and `Complete` each raise `Job.Version` by 1 and never touch the Visits. `Complete(default)` is an `ArgumentException`.
- `CancelJobCommandHandler(IJobRepository, IProviderRepository, ICurrentProvider, TimeProvider)` passes today in the Provider's zone (`JobRules.NowIn`) to `Cancel`; `MoveToActiveCommandHandler(IJobRepository)`. Both read the Job back with `GetAsync` and answer `JobStatusChangeResult.Changed(JobDetails)`; the API answers `200` with the whole `JobResponse`.
- New `.cs` files follow `src/server/.editorconfig` and pass `dotnet format`; the `JobStatus` summary and controller remarks stay on one line.

**Never:**
- Write real logic, a migration, the `CHECK`, the EF mapping of the new columns, texts, `openapi.json` or the client; stage `openapi.json` or `.claude/`; commit or push.
- Change an existing test or behaviour, except the edits the contract forces: `JobDetails` and `JobResponse` get `CanceledOn` and `PaidOn` (`DateOnly?`, after `CreatedOn`), so the `new JobDetails(...)` in `GetJobQueryHandlerTests`, `JobRepository.GetAsync` (passes `null`, `null`) and the Job property names in `JobsControllerTests` change; `AddJobsMigrationTests` lists the two new `date` columns (fails until T1b); `ErrorCodesTests` expects 22 codes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Cancel | Active Job, current `version` | `200`, `Canceled`, `canceledOn` = today in the Provider's zone, `version` +1, Visits unchanged | N/A |
| Move to Active | Canceled Job | `200`, `Active`, `canceledOn` null, `version` +1 | N/A |
| Refused change | cancel Completed / Canceled; move an Active or Completed Job | `400` `job.completed_locked` / `job.already_canceled` / `job.not_canceled` on `id` | nothing saved |
| Locked Visits | add, edit, delete a Visit of a Completed or Canceled Job, any Visits | `400 job.locked` on `jobId`, before every other rule | nothing saved |
| Stale / lost save | old `version`; another save wins | `409 resource.changed_elsewhere` | nothing saved |
| Not found | unknown or another Provider's Job | `404 resource.not_found` | N/A |
| Complete (Epic 8) | `Complete(paidOn)` on Active | `Completed`, `PaidOn` set, `Version` +1; Canceled or Completed throws `JobStatusRuleException(NotActive)` | `default` date: `ArgumentException` |
| Quiet cancel | cancel | no email sent | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Jobs/` -- `JobStatus` + `Completed`, `Canceled`; `Job.CanceledOn`, `PaidOn`, `Cancel(DateOnly)`, `MoveToActive()`, `Complete(DateOnly)` (stubs); new `JobStatusRuleException` (public `Rule`) and `JobStatusRule`; `VisitRule.JobLocked`. Copy `VisitRuleException.cs`.
- `src/server/ServiceProvider.Application/Jobs/` -- `JobErrorCodes` (+4), `JobDetails` (+2), `JobStatusChangeResult` and its status enum (copy `VisitDeleteResult.cs`), `CancelJob/` and `MoveToActive/` (command `(Guid JobId, int Version)` + handler throwing, with the discard line of `CreateJobCommandHandler`), registration in `Application/DependencyInjection.cs` (line ~84). Leave `VisitRuleErrors` and `GetJob` alone.
- `src/server/ServiceProvider.Infrastructure/Persistence/` -- `Configurations/JobConfiguration.cs` `Ignore` lines (marked for removal by 3.5-T1b); `JobRepository.GetAsync` projection.
- `src/server/ServiceProvider.Api/` -- `JobsController` (+2 handlers, `POST {id:guid}/cancel` route `CancelJob`, `POST {id:guid}/move-to-active` route `MoveToActive`, each `501` through `NotImplementedYet()` as in commit `698f2e6`, `ProducesResponseType` 200/400/401/404/409/500); `Dto/CancelJobRequest.cs`, `MoveToActiveRequest.cs` (`int Version`, `JsonRequired`, `JsonNumberHandling.Strict`, as `UpdateVisitRequest`); `JobResponse` (+2); `Errors/ErrorCodes.cs` (+4, from `JobErrorCodes`).
- Tests to copy: `Domain.Tests/Jobs/JobVisitTests.cs`; `Application.Tests/Jobs/DeleteVisit/DeleteVisitCommandHandlerTests.cs` (Chicago/New York at 05:00 UTC, `Given`) and `UpdateVisit/` (stale, lost save); `Infrastructure.Tests/Persistence/JobRepositoryTests.cs` (`SeedProviderAsync`, `CreateContextAsync`) and `Migrations/AddVisitVersionMigrationTests.cs`; `Api.Tests/Controllers/JobsControllerTests.cs` helpers (`SignUpAsync`, `SendAsync`, `AssertValidationFailedAsync`, `AssertNotFoundProblemAsync`) and `RecordingEmailSender` through `new ApiFactory(emailSender: ..., connectionString: ...)`; `ArchitectureTests/NoCustomerDeleteTests.cs`.

## Tasks & Acceptance

**Execution:**
- [x] `Domain/Jobs/`, `Application/Jobs/`, `Infrastructure/Persistence/`, `Api/` -- the stubs listed in the Code Map -- design note 4.1.
- [x] `Domain.Tests/Jobs/JobStatusTests.cs` -- new Job Active with no dates; `Cancel`, `MoveToActive`, `Complete` as design note 4.3 (dates, `Version` +1, each refusal with its `JobStatusRule`, Visits unchanged, `default` date); `JobLockedVisitTests.cs` -- `AddVisit`, `UpdateVisit`, `RemoveVisit` throw `JobLocked` on Completed and Canceled Jobs, also for the only Visit, a Visit that is over, 5 Visits.
- [x] `Application.Tests/Jobs/CancelJob/`, `MoveToActive/` -- load once, save once, answer `Changed`; stale version, lost save, unknown or another Provider's Job; refused rule saves nothing; `CanceledOn` in Chicago vs New York at 05:00 UTC (F1); and in `AddVisit/`, `UpdateVisit/`, `DeleteVisit/` tests: `job.locked` on `jobId` ahead of the other rules; update the `JobDetails` call.
- [x] `Infrastructure.Tests/Persistence/Migrations/AddJobStatusesMigrationTests.cs` -- `CanceledOn`, `PaidOn` nullable `date`; `Status` accepts the three values and the database refuses another; the Jobs column test lists both columns. `JobRepositoryTests` -- round trip of cancel, move to Active and complete through `GetAsync`.
- [x] `Api.Tests/Controllers/JobsControllerTests.Statuses.cs`, `Errors/ErrorCodesTests.cs` -- the matrix end to end: cancel and move to Active `200`, `409` on both (old `version`), the three `400`s, `GET` returns the three fields, Visit `POST`, `PUT`, `DELETE` on Completed and Canceled Jobs, Provider B `404`, no token `401`, no email after cancel; a Completed Job is made in the database with `Job.Complete`; the four codes are published.
- [x] `ArchitectureTests/NoManualJobStatusTests.cs` -- no request DTO (`*Request`) or command (`*Command`) has a `JobStatus` member (G1).

**Acceptance Criteria:**
- Given the stubs, when the solution is built in Release, then there are 0 warnings and `dotnet format --verify-no-changes` passes.
- Given Docker, when `dotnet test` runs, then only the new tests fail (minus the passing ones under Always) and every other existing test passes.

## Implementation Notes

- Implemented by a subagent from this spec; checked against the diff since `baseline_commit`.
- Beyond the edits listed under Never: the `Details(...)` helper in `CreateJobCommandHandlerTests` also builds a `JobDetails` and got the two new arguments. `JobError`'s XML text names the two new fields (`id`, `jobId`).
- Verification on 2026-11-26 (before the patch round): `dotnet format --verify-no-changes` exit 0; Release build 0 warnings, 0 errors. Failing: Domain 28, Application 35, Infrastructure 12, Api 21; Architecture 13/13 pass. Two failures are not from this task and also fail on a clean HEAD on this Windows machine (no `Europe/Kyiv` zone): `JobTests.CreatedOn_is_the_day_in_the_Providers_time_zone(Europe/Kyiv)` and `ProvidersControllerTests.Each_Provider_reads_its_own_profile`. Passing new tests: the three architecture tests, the error-codes tests, `No_token_returns_401_on_the_status_actions`, the new-Job-is-Active test.
- The "refuses any other value" migration tests insert without the two date columns, so they fail for the right reason (no `CHECK` yet), not on a missing column.
- Domain tests that need a Canceled or Completed Job set it up through `Cancel` and `Complete`, so they fail inside the stub setup, not at the assertion they describe; the `Status` setter is private.
- `openapi.json` is rewritten by the build and not staged. Nothing is committed.
- `JobRule` and `JobRuleException` were renamed `JobStatusRule` and `JobStatusRuleException` at the developer's request (too close to `JobRules`); the design note 4.1 was updated to match.
- Split into two stacked PRs at the developer's request. PR 1 (branch `task/job-statuses-cancel-job-and-move-to-active-tests`): the Domain and Application stubs and tests, the `JobConfiguration` ignore lines and the `JobRepository` projection (the repository builds `JobDetails`, and the existing Job tests need the ignore), `ErrorCodes` with `ErrorCodesTests` (the existing test counts the codes of `JobErrorCodes`), this spec and the design note. PR 2 (`task/job-statuses-api-and-infrastructure-tests`, based on PR 1): the Api stubs (`JobsController` actions, the two request DTOs, `JobResponse`), the Infrastructure and Api tests and `NoManualJobStatusTests`.
- Second review pass (2026-11-26): the older-version `UpdateVisit` test now raises the Visit to version 1 and sends 0; `NoManualJobStatusTests` has five controls for its check (a plain member, a nullable, an array, a list, and one without a status). Architecture 18/18 pass.
- Review patches (2026-11-26): four API tests for a missing or text `version` on both new routes (they pass against the stub, as the 3.3 ones do); an UpdateVisit test of invalid input on a locked Job; stale "until 3.1-T1b" comments reworded; an obviously fake Customer name in `AddJobStatusesMigrationTests`.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap, edge-case, blind | No test of the `version` body rules (`{}`, text) on cancel and move-to-active; `UpdateVisit` has them | medium | Real: no test sends such a body; dropping `JsonRequired` would bind `{}` to version 0 and skip the 409 | patch |
| 2 | blind, edge-case | `UpdateVisit` with invalid input on a locked Job is not pinned (only `AddVisit` is) | low | Real, tiny: the spec says validation comes before the Job rules | patch |
| 3 | blind | New handler tests say "also fail until 3.1-T1b", but `Job.Create` is real | low | Real: wrong comment in two files | patch |
| 4 | blind | New migration test uses the Customer name "Linda Carter" | low | CLAUDE.md forbids real people's names; direct fix | patch |
| 5 | blind | Stub actions are in the OpenAPI contract and answer a bare `501` | false | Same as 3.1-T1a and 3.3-T1a; `openapi.json` is rewritten by 3.5-T1b | rejected |
| 6 | blind | Stub discards and "Stub" comments will rot; nothing fails if a stub ships | low | Same pattern as commit `698f2e6`; 3.5-T1b replaces every stub, and its tests would fail otherwise | rejected (low) |
| 7 | blind | The suite is red by design; the branch cannot merge alone | false | Design note risk 1 | rejected |
| 8 | blind | Decision letters in comments are opaque | low | Same style as the 3.1 and 3.3 files | rejected (low) |
| 9 | blind, edge-case | A newer-than-current `version` is untested | low | `UpdateVisit` tests only an older one; an inequality check is the natural code | rejected (low) |
| 10 | blind, edge-case | `Cancel(default)` accepted; order of rules for `Complete(default)` on a Canceled Job | low | Left open on purpose (Design Notes); the fix adds a guard | rejected (low) |
| 11 | blind, edge-case | No invariant ties `Status` to `CanceledOn` and `PaidOn` | low | A second `CHECK` is outside design note decision 3; the Domain is the only writer | rejected (low) |
| 12 | blind | `CHECK` case sensitivity untested | low | The app writes the exact names; the default collation is a database setting | rejected (low) |
| 13 | blind | `AddJobsMigrationTests` overlaps the new migration test | false | That test lists every Jobs column; the spec forces the edit | rejected |
| 14 | blind | `Lock(status)` helper duplicated; `AddVisit` has no "missing Job is not found before job.locked" test | low | Same style as existing handler tests; the order is already pinned in Update and Delete | rejected (low) |
| 15 | blind, edge-case | `NoManualJobStatusTests` misses nested body types, query parameters and a `.../complete` route | low | Design note G1 accepts the gap | rejected (low) |
| 16 | blind | Generated client and error texts are missing | false | Spec Never: 3.5-T1b and 3.5-T2 | rejected |
| 17 | edge-case | Missing Provider in `CancelJob` handler is untested | low | As 3.3 triage row 9: a signed-in token always has its Provider | rejected (false) |
| 18 | edge-case | `JobStatusRule.NotActive` has no error code | false | Design note C1: no endpoint, so no public code | rejected |
| 19 | verification-gap | `VisitRuleErrors` has no `JobLocked` case | false | Real logic is 3.5-T1b; the tests for it fail by design | rejected |
| 20 | edge-case (second pass) | `An_older_version_is_checked_before_job_locked` sends version 1 to a Visit at version 0, a newer one, not an older one | low | Real: the test name and the data disagreed | patch |
| 21 | verification-gap (second pass) | `NoManualJobStatusTests` never proves its check can find a `JobStatus` member | low | Real: a broken check would leave both guard tests green | patch |
| 22 | adversarial (second pass) | `UpdateVisit` does not raise `Job.Version`, so a Visit `PUT` racing a cancel can commit on a Canceled Job | medium | Real, but it needs a contract change from 3.3; the developer judged it not critical | rejected (not critical) |

## Design Notes

- Where the design note leaves a name open (result and status types, command shapes, handler constructors, route names, the whole-Job answer) this spec decides, so 3.5-T1b keeps it as the contract.
- Not pinned: `Cancel(default)`, and which rule wins when a Job is Canceled and `Complete` gets `default`. "Existing rows stay Active" is not tested: the shared test database is fully migrated; the columns are nullable and every Active row already satisfies the `CHECK`.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings, 0 errors
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- expected: failures only in the new tests and the two edited ones (Jobs columns)
- `git status` -- expected: `openapi.json` changed but not staged; nothing committed
