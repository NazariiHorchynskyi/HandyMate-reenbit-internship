---
title: '3.6-T1 Endpoints to edit and delete a Job'
type: 'feature'
created: '2026-11-30'
status: 'done'
baseline_commit: '4828c332d6b8a5bfa0545fd3df5964f9421aa148'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story6/design-note-edit-and-delete-job-endpoints.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.6 needs a server to edit a Job's description and address and to delete a Job, plus the delete facts on the Job answer, before the screens (3.6-T2) can be built (issue #307).

**Approach:** Tests first, then code, as the approved design note: `PUT /api/jobs/{id}`, `DELETE /api/jobs/{id}`, `canBeDeleted`/`hasDraftDocuments`/`hasExpenses` on `JobResponse`, one delete guard `JobRules.CanBeDeleted(status)`.

## Boundaries & Constraints

**Always:**
- Decisions of the note: A2 (new `JobRule` `Locked`, `CompletedLocked`, `CannotBeDeleted` + `JobRuleException`, mapped by `JobRuleErrors` on `id`; `JobStatusRule` untouched), B1 (`JobValidator.ValidateEdit(description, address)` reusing the create checks, errors in order `description`, `address`), C1, D2 (DELETE has no version), E1 (load tracked, Domain guard, `Remove`, one save), F1 renamed (`JobStatusChange` → `JobChange`, `JobStatusChangeResult` → `JobChangeResult`, `JobStatusChangeStatus` → `JobChangeStatus`; behaviour unchanged).
- Edit order: validate (nothing loaded) → not found → stale `version` → `Job.Update` rule → save → read back (`200` whole Job, `no-store`). Delete order: not found → `Job.GuardDelete()` → save (`204`). Lost race on either save → `409`.
- `Job.Update` checks its arguments first (as `Cancel`), then Canceled → `Locked`, Completed → `CompletedLocked`; sets trimmed description and cleaned address, `Version` + 1; Customer, Visits, Status, CreatedOn untouched. `GuardDelete`: Completed → `CompletedLocked`, Canceled → `Locked`, then `!CanBeDeleted` → `CannotBeDeleted`.
- The three new fields are appended after `Version` in `JobDetails` and `JobResponse`; `hasDraftDocuments` and `hasExpenses` are always `false`.
- New code `job.cannot_be_deleted` in `JobErrorCodes` and `ErrorCodes`; client text "This job can't be deleted anymore."
- Two stages: stage 1 = compiling stubs (methods/handlers throw `NotImplementedException`, actions `501`) and every new test, which fails; stage 2 = real code until all pass.
- No commits during the build (developer's decision, 30 Nov 2026): the developer commits everything after the review.
- Full spec kept above the 1,600-token target (developer's decision, 30 Nov 2026).

**Never:** a migration; screens or client behaviour (only the regenerated client, the text and spec fixtures); Estimates, Invoices, Expenses; a version on DELETE; changing `JobStatusRule` or the behaviour of the 3.5 actions; staging `.claude/`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected | Error |
|---|---|---|---|
| Edit | Active Job, valid body, current `version` | `200`, new values, `version` + 1, Visits and Customer unchanged | N/A |
| Edit invalid | empty/spaces, 101 chars or a line break in description; address > 250 or bad char | `400 validation.failed` with every code; nothing loaded | — |
| Edit stale / lost | older `version`; another save wins | `409` | nothing saved |
| Edit locked | Canceled / Completed | `400` `job.locked` / `job.completed_locked` on `id` | nothing saved |
| Delete | Active Job | `204`; Job and Visits gone in one save; `GET` → `404`; Customer still readable | N/A |
| Delete locked | Canceled / Completed | `400` lock code on `id` | nothing deleted |
| Not found | unknown, deleted, Provider B's Job (PUT, DELETE) | `404 resource.not_found` | — |
| Read | `GET` Active / Canceled / Completed | `canBeDeleted` true / false / false; both "has" flags false | — |
| No token | PUT, DELETE | `401` | — |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Jobs/Job.cs` -- add `Update`, `CanBeDeleted`, `GuardDelete`; reuse `GuardOneLineText`, `GuardAddress`. New `JobRule.cs`, `JobRuleException.cs` (copy `JobStatusRule*.cs`); `JobRules.CanBeDeleted(JobStatus)`.
- `src/server/ServiceProvider.Application/Jobs/` -- `JobValidator` (+`ValidateEdit`, share `AddressError` and the description check); `JobRuleErrors.cs` **public** (Application internals are not visible to tests, so the `CannotBeDeleted` mapping can be pinned); `JobErrorCodes` +1; `JobDetails` +3; `IJobRepository.Remove(Job)`; rename `JobStatusChange.cs`, `JobStatusChangeResult.cs`, `JobStatusChangeStatus.cs` with `git mv` and update `CancelJob/`, `MoveToActive/`; new `UpdateJob/` (`UpdateJobCommand(Guid JobId, string? Description, string? Address, int Version)`, handler `(IJobRepository)`) and `DeleteJob/` (`DeleteJobCommand(Guid JobId)`, handler `(IJobRepository)`, `JobDeleteResult`/`JobDeleteStatus` copied from `VisitDeleteResult`); register both in `DependencyInjection.cs` (~line 87).
- `src/server/ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- `Remove` (`dbContext.Jobs.Remove`); `GetAsync` projects the three fields (`JobRules.CanBeDeleted(job.Status)`, `false`, `false`). `JobConfiguration` unchanged.
- `src/server/ServiceProvider.Api/` -- `JobsController` (`PUT {id:guid}` name `UpdateJob` → 200/400/401/404/409/500; `DELETE {id:guid}` name `DeleteJob` → 204/400/401/404/409/500; one-line remarks); `Dto/UpdateJobRequest.cs` (`Description`, `Address`, `Version` with `JsonRequired`, `Strict`, as `CancelJobRequest`); `JobResponse` +3; `Errors/ErrorCodes.cs` +`JobCannotBeDeleted`.
- `src/client/src/app/api/error-messages.ts` -- the text; JobResponse literals to extend: `features/jobs/job.service.spec.ts`, `job-page/job-page.spec.ts`, `job-page-status.spec.ts`, `job-page-visits.spec.ts`, `new-job-page/new-job-page.spec.ts`.
- Tests to copy: `Domain.Tests/Jobs/JobStatusTests.cs`; `Application.Tests/Jobs/CancelJob/CancelJobCommandHandlerTests.cs`, `DeleteVisit/`, `JobValidatorTests.cs`; `Infrastructure.Tests/Persistence/JobRepositoryTests.cs`; `Api.Tests/Controllers/JobsControllerTests.Statuses.cs` (`JobPropertyNames` gets the 3 names, `LockJobAsync`, `CompleteJobAsync`, version-body tests); `Api.Tests/Errors/ErrorCodesTests.cs` (count 22 → 23).

## Tasks & Acceptance

**Execution:**
- [x] Stage 1 stubs in Domain, Application, Infrastructure (`Remove` throws), Api (`501`), DTOs, codes, `JobDetails`/`JobResponse` fields, the rename (real, not stubbed) -- compile.
- [x] `Domain.Tests/Jobs/JobEditTests.cs`, `JobRulesTests.cs` -- Update, CanBeDeleted, GuardDelete per the matrix.
- [x] `Application.Tests/Jobs/JobValidatorTests.cs` -- `ValidateEdit`: required, 100 ok / 101, line break, empty address ok, 251, bad char, all errors at once; `JobRuleErrorsTests.cs` -- the three mappings on `id`.
- [x] `Application.Tests/Jobs/UpdateJob/`, `DeleteJob/` -- invalid loads nothing; not found; stale (update only); locked saves nothing; lost save; update reads back; delete calls `Remove` once and saves once.
- [x] `Infrastructure.Tests/Persistence/JobRepositoryTests.cs` -- `Remove` + save deletes the Job and its Visits, the Customer stays; `GetAsync` flags per status.
- [x] `Api.Tests/Controllers/JobsControllerTests.EditDelete.cs` -- the matrix end to end, plus PUT without `version` or with it as text → `400`; Customer `GET` after delete; `ErrorCodesTests` publishes `job.cannot_be_deleted`.
- [x] Stage 2: real code; `openapi.json` by the build; `npm run api:generate`; text and fixtures.

**Acceptance Criteria:**
- Given stage 1, when the server tests run, then only the new tests fail (except `401`, error-code and mapping-free ones that pass on stubs) and every existing test passes.
- Given stage 2, when the Verification commands run, then all pass and `openapi.json` and the generated client are regenerated.

## Implementation Notes

- Implemented by a subagent from this spec in two stages. Stage 1 (stubs + new tests): only the new tests failed (Domain 22, Application 31, Infrastructure 4, Api 18); the `401`, error-code and model-binding tests passed on the stubs; every existing test passed. Stage 2: all pass.
- The three `JobStatusChange*` files were renamed with `git mv` (staged); everything else is unstaged. Docker Desktop was started for the database tests.
- Client: `npm run check` stops at the tests: 21 failures, all from commit `43d381b` (3.5-T2b stubs: job menu, status chip, job statuses, `JobService.cancel`/`moveToActive`), none from this task; format, lint and build pass.
- Review patch: `ErrorCodes` summaries of `JobLocked` and `JobCompletedLocked` now name the edit and delete on `id`.
- Verification after the patch (2026-11-30): `dotnet format` no changes; Release build 0 warnings; tests Domain 421, Application 690, Infrastructure 336 (1 skipped), Api 573 (9 skipped), Architecture 18, 0 failed; `npm run api:generate` done.
- Not committed (frozen decision): the developer commits after the review. `.claude/rules/server.md` is updated in CLAUDE.md Flow step 6.
- After `bmad-review` (2026-11-30), fixed: a read back that finds the Job deleted on another device right after the save is `NotFound` (`404`), not a `500` (`JobChange`, also for cancel and move to Active); `JobChangeStatus.Invalid`, `JobChangeResult` and the PUT remarks say an error on `id` is the Job's state (reload), not a field; a TODO in `JobRepository.GetAsync` and a `deferred-work.md` entry tie the two `false` flags to Epics 4–6. New tests: API races through a wrapped `IJobRepository` (`RacingJobRepository`: a Visit add before a PUT's save → `409`; a Visit add or edit before a DELETE's save → `409`, also covering the DELETE `409` mapping; a delete before the PUT's read back → `404`), a PUT with a `null` body → `400`, a PUT without `address` clears it (API and handler), the handler's read-back miss. Server tests: Domain 421, Application 692, Infrastructure 336 (1 skipped), Api 579 (9 skipped), Architecture 18, 0 failed; client format, lint, build pass.
- One lock rule (developer's choice after `bmad-review`, adversarial finding 9, option 1): `JobRules.IsLocked(status)` (every status but Active) is the only place that decides a Job is locked; `Job.GuardNotLocked` (Visits), `Job.Update` and `Job.GuardDelete` use it, and `JobRules.CanBeDeleted` is `!IsLocked`. Each guard keeps its own code (`LockRule()`: Completed → `CompletedLocked`, else `Locked`). `Cancel` keeps its own switch (Canceled there is "already canceled", not a lock). New `Domain.Tests/Jobs/JobLockTests.cs` checks every `JobStatus` against every guard; a new status fails it until the test can reach it. Server tests: Domain 437, 0 failed.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge-case, blind | Two DELETEs of the same Job at once: the loser gets `409`, not `404` | low | Real: the second DELETE matches no row and EF throws a concurrency error. Rare (the client sends one delete per tap), and `409` leads to Reload, which then shows not found. The fix adds a re-read branch | rejected (low) |
| 2 | edge-case | PUT racing a DELETE answers `409`, not `404` | low | Real, same cause as row 1; Reload then shows not found | rejected (low) |
| 3 | edge-case, blind | An edit that changes nothing still raises `Version` | low | Real, but the Edit sheet closes without a request when nothing changed (Story 3.6); the guard would be a new branch | rejected (low) |
| 4 | edge-case, blind | `.claude/rules/server.md` lists the renamed `JobStatusChange*` files and none of the new ones | low | Real; the fix edits a rules file | defer → CLAUDE.md Flow step 6 of this task |
| 5 | blind | `ErrorCodes` summaries of `JobLocked` and `JobCompletedLocked` don't mention edit and delete on `id` | low | Real: `ErrorCodes.cs` lines 243 and 252; direct correction | patch |
| 6 | blind | `UpdateJobRequest` schema marks `address` required while the doc says "missing means none" | false | `CreateJobRequest` has the same `required` list (`address` included); a missing `address` binds to null and clears it, as documented | rejected |
| 7 | blind | No test of a delete racing a Visit edit or add | low | The owned Visit's `Version` token and the Job's token are both in the `DELETE`s, so the outcome is `409`; only the test is missing | rejected (low) |
| 8 | blind | `JobDeleteResult` cites decision F1 | false | Design note section 4, item 6 (F1) names `JobDeleteResult` | rejected |
| 9 | blind | `error-messages.ts` cites "decision 8" | false | Design note section 4, item 8 is the error text | rejected |
| 10 | blind | `Update` and `GuardDelete` check Canceled and Completed in opposite order; `CannotBeDeleted` branch unreachable | false | The two statuses exclude each other, so the order has no effect; the unreachable branch is the spec's Design Notes, pinned by `JobRuleErrorsTests` and `JobRulesTests` | rejected |
| 11 | blind | Create and edit report field errors in a different order | false | Spec Always (B1): edit errors follow the edit body, `description` then `address` | rejected |
| 12 | blind | Spec has empty Implementation Notes and logs | false | The fix edits this build's spec | rejected |
| 13 | verification-gap | No verification gaps found | — | — | — |

## Design Notes

- `job.cannot_be_deleted` cannot be reached by any Job today (every Active Job can be deleted); only `JobRuleErrorsTests` and `JobRulesTests` pin it. The real case comes with Epic 4.
- EF Core keeps the `Version` token on the `DELETE`, so a change saved between load and save gives `DbUpdateConcurrencyException` → `SaveChangesAsync` false → `409`.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- 0 warnings; `openapi.json` rewritten
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- all pass (known Windows failures: `Europe/Kyiv` theory, `ProvidersControllerTests.Each_Provider_reads_its_own_profile`)
- `cd src/client && npm run api:generate && npm run check` -- format, lint and build pass; the tests pass except the 21 failures from commit `43d381b` (the 3.5-T2b stubs with their failing tests), none from this task
