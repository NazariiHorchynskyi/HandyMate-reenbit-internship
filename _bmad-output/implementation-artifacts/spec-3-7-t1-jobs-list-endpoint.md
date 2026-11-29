---
title: '3.7-T1 Jobs list endpoint: GET /api/jobs with the next and last Visit'
type: 'feature'
created: '2026-11-29'
status: 'done'
baseline_commit: 'd8b908945c5f441302cff1bea090f42571f0288e'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story7/design-note-jobs-list-endpoint.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Jobs screen (Story 3.7, card #309) needs all of the Provider's Jobs in one answer, with the Provider's local date and, per Job, the next Visit not yet over or the last Visit when all are over.

**Approach:** `GET /api/jobs` → `{ today, items }`, built as the Customer list: query, handler, reader port, one SQL projection through `dbContext.Jobs`. Tests first: commit (a) = failing tests + compiling stubs; commit (b) = the bodies, `openapi.json`, the regenerated client. Design note sections 2–5 are the contract.

## Boundaries & Constraints

**Always:**
- Item fields: `id`, `description`, `status` (string enum, as `JobResponse`), `address?`, `customerName`, `customerPhones` (10 digits, saved order, `[]` when none), `nextVisit?`, `lastVisit?`, `paidOn?`, `canceledOn?`; Visit summary `{ date, startTime, endTime, purpose }`.
- Over: a Visit ends at `date + endTime` (+1 day when `endTime < startTime`) and is over when that end is `<=` local now. Not over in SQL: `Date > T` or (`Date = T` and (`EndTime < StartTime` or `EndTime > t`)) or (`Date = Y` and `EndTime < StartTime` and `EndTime > t`).
- `nextVisit`: earliest not over by `Date`, `StartTime`, `Position`. `lastVisit`: latest by `Date`, `StartTime`, `Position` descending, and null whenever `nextVisit` is set. Both null for a Job with no Visits.
- Local now from `JobRules.NowIn(timeProvider.GetUtcNow(), timeZoneId)`; `today` is its date.
- One query: id by `TOP(1)` subquery, then the Visit by `OUTER APPLY` (design note 3D option C; no `ROW_NUMBER`). Rows by `CreatedOn` descending, then `Id`. Isolation filter only, never `IgnoreQueryFilters`.
- `200` with `Cache-Control: no-store`; `401` without a token. Nothing logged; read-model records print only the id.
- Commit (a): every new test fails for the right reason (exception or assertion, not compile), except the `401` test; every older test passes. After commit (a) no test expectation changes without the developer's OK.

**Never:** use or change `IsVisitLocked`; add a migration or index; paging or search parameters; build the Jobs screen or Home; stage `openapi.json` in commit (a), `.claude/`, or push.

## I/O & Edge-Case Matrix

| Scenario | Input / State (local now) | Expected |
|----------|--------------|----------|
| Empty | no Jobs | `{ today, items: [] }` |
| Time zone | 2026-11-30 07:30 UTC, Los Angeles | `today` 2026-11-29; reader gets 11/29 23:30 |
| Next | Visits Y 8–9, T 8–9, T+1 8–9; at 10:00 / 8:30 | next T+1 / T; last null |
| Boundary | T 8–9 at 9:00 | T is over |
| All over | every Visit ended | next null; last the latest by date and start (overlapping 6–17 and 7–8 → 7–8) |
| Past midnight | Y 22:00–01:00 at 00:30 / 01:00 | next Y / over |
| Statuses | Canceled, Completed | `canceledOn`, `paidOn` set; Active both null |
| Empty fields | no address, no phones | `address` null, `customerPhones` `[]` |
| Isolation | Provider B, nobody signed in | B sees only its own; nobody → empty |
| No token | — | `401 auth.unauthorized` |

</frozen-after-approval>

## Code Map

- `Application/Jobs/ListJobs/` (new) -- `ListJobsQuery` (no fields), `ListJobsQueryHandler(IJobListReader, IProviderReader, ICurrentProvider, TimeProvider)`, `IJobListReader.ListAsync(DateTime localNow, CancellationToken)` → `IReadOnlyList<JobListItem>`, `JobList(DateOnly Today, IReadOnlyList<JobListItem> Items)`, `JobListItem`, `JobListVisit`. Copy `Customers/ListCustomers/*` (PrintMembers id-only). Missing Provider or time zone: `InvalidOperationException`, as `CreateJobCommandHandler`. Register in `Application/DependencyInjection.cs` (~line 88).
- `Application/Providers/GetProvider/IProviderReader.FindTimeZoneAsync` -- reuse.
- `Infrastructure/Persistence/JobListReader.cs` (new) -- shape of `JobRepository.GetAsync` (join Customers, phones by `Position`); `let` ids then `job.Visits.Where(v => v.Id == id)...FirstOrDefault()`; null `lastVisit` in C# when `nextVisit` set. Register in `Infrastructure/DependencyInjection.cs` (~line 67).
- `Api/Controllers/JobsController.cs` -- `[HttpGet(Name = "ListJobs")]`, 200/401/500, one-line remarks; stub via `NotImplementedYet()` (commit `698f2e6`). `Api/Dto/JobListResponse.cs` (new) -- `JobListResponse`, `JobListItemResponse`, `JobListVisitResponse`, status with `JsonStringEnumConverter<JobStatus>`.
- Tests to copy: `Infrastructure.Tests/Persistence/CustomerListReaderTests.cs` (seed, `LogTo` SQL capture), `JobRepositoryTests.cs`; `Application.Tests/Jobs/CancelJob/CancelJobCommandHandlerTests.cs` (`FixedTimeProvider`, NSubstitute); `Api.Tests/Controllers/JobsControllerTests*.cs` helpers (`SignUpAsync`, `SendAsync`, `Day`, `TodayIn`, `CompleteJobAsync`, `CancelUrl`).

## Tasks & Acceptance

**Execution (commit a):**
- [x] Application, Infrastructure, Api -- real records, port, DTOs, registrations; handler and reader throw `NotImplementedException`; action answers `501`.
- [x] `Infrastructure.Tests/Persistence/JobListReaderTests.cs` -- matrix rows Empty to Isolation on SQL Server with a fixed local now (Jobs created with an earlier `utcNow`); row order; a Job whose Visits are deleted in SQL; exactly one SQL command with `OUTER APPLY` and no `ROW_NUMBER`.
- [x] `Application.Tests/Jobs/ListJobs/ListJobsQueryHandlerTests.cs` -- Los Angeles row; returns the reader's rows unchanged.
- [x] `Api.Tests/Controllers/JobsControllerTests.List.cs` -- empty (`today` = today in Chicago, property names, `no-store`); full row (names and values, next = `Day(1)` Visit); no address, no phones; Canceled and Completed; Provider B; `401`.
- [x] Run, report counts, commit (a) without `openapi.json`.

**Execution (commit b):**
- [x] Handler, reader, action bodies; `openapi.json`; `npm run api:generate`; review loop, checks, `bmad-review`; commit (b).

**Acceptance Criteria:**
- Given commit (b), when the checks of the prompt's Step 4 run, then Release build has 0 warnings, `openapi.json` and the generated client have no diff after regeneration, format passes, all tests pass except the known Windows `Europe/Kyiv` ones.

## Implementation Notes

- Two phases. Phase 1: only the commit (a) tasks (stubs and the three test files); build, run the tests, report the counts, and stop without committing: the orchestrator commits (a). Phase 2 (commit b) starts only when asked. Never commit, stage or push yourself.
- Phase 1 done, commit (a) `53f6eb9`: 26 new tests fail (Application 4, Infrastructure 17, Api 5; the `401` test passes), every older test passes (Architecture 18, Domain 399). Three tests beyond the list: the two `InvalidOperationException` handler cases (Code Map rule) and the Position tie-break (decision 3B). `openapi.json` rewritten by the build, left for commit (b).
- Phase 2: handler, reader (the design note's query shape) and action bodies. Review patches: comment and doc wording only (rows 1, 3, 4, 5 of the triage log). Checks on 2026-11-29: Release build 0 warnings, `openapi.json` unchanged by a second build, server tests 0 failed (Domain 399, Application 663, Architecture 18, Infrastructure 348 + 1 skipped, Api 556 + 9 skipped), format clean, client regenerated (`listJobs`). `npm run check`: format and lint pass; 21 client tests fail in 6 files of the 3.5-T2b status chip and Job menu stubs, already failing on the base branch (their implementation, 3.5-T2c, is not merged into it); not from this task.
- After `bmad-review`: `ToString()` tests added (row 13); final run Application 664, Api 560 + 9 skipped, the rest unchanged, 0 failed; `openapi.json` and the client unchanged by a rebuild and regeneration.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind, edge-case | Docs say "newest Job first", but same-day Jobs come in `uniqueidentifier` order (`CreatedOn` is a date) | low | Real: the order is by day, then stable by id (design note 3E); the client sorts each tab itself | patch (reword the docs; the committed order test stays) |
| 2 | blind | The order test accepts any same-day GUID order | false | It pins design note 3E (day, then `Id` as SQL Server orders it); same root as 1 | rejected |
| 3 | blind | Reader comment "the (ProviderId, CreatedOn) index gives the order" is wrong: the `Id` tie-break and the phones need a sort | low | Real: comment only | patch |
| 4 | blind, edge-case, verification-gap | Test comments still say "501 until commit (b)", "handler is a stub", "passes with the stub already" | low | Real: out of date after the bodies | patch |
| 5 | blind | Comments use labels ("decision D, option C", "Decision B/C", "section 2") | low | Real: opaque without the note; direct correction | patch |
| 6 | blind | Realistic names in test data ("Anna Rivers", "Bob Stone", "Mary-Jane O'Brien", "Linda") | low | Invented generic names, the same style as the existing Job and Customer tests; no known person | rejected (low) |
| 7 | blind | `lastVisit` subquery runs even when `nextVisit` is set, then is dropped in C# | low | At most 5 rows per seek; "one of the two" is covered by the theory at 10:00 (past Visit present, `LastVisit` null) | rejected (low) |
| 8 | blind | Fall-back DST hour reports a Visit ending at 1:30 as over during the first pass | false | `JobRules.NowIn` returns one tick before the repeated hour during its first pass, so such a Visit is still running | rejected |
| 9 | blind | API tests never show a filled `lastVisit` on the wire | low | Past Visits can't be made through the API on the real clock; `lastVisit` uses the same DTO as `nextVisit`, whose JSON is pinned | rejected (low) |
| 10 | blind | Past-midnight cases for a Visit dated tomorrow, and today before its start, are untested | low | Both go through branches already pinned (`Date > T`; `Date = T` with `EndTime < StartTime` at 23:30) | rejected (low) |
| 11 | blind | `EndTime == StartTime` is not specified | false | The Domain and validator refuse it (`visit.end_not_after_start`) | rejected |
| 12 | blind | The Customer isolation filter in the SQL is not asserted | low | The filter is in the SQL (design note section 2); a Job can only point at its own Provider's Customer (create checks it) | rejected (low) |
| 13 | bmad-review: verification-gap, adversarial | No test pins that the new records' `ToString()` carries no personal data (the Customer list has one) | medium | Real: deleting a `PrintMembers` override fails no test | patch (new `Api.Tests/Dto/JobListResponseTests.cs` and one handler test; no existing expectation changed) |
| 14 | bmad-review: adversarial | Unbounded list, no paging | low | Design note risk 4; the card asks for no paging | defer (`deferred-work.md`) |
| 15 | bmad-review: adversarial | 200 advertises `text/plain` and `text/json` too | false | Every existing `ProducesResponseType<T>(200)` in the API does the same; not from this change | rejected |
| 16 | bmad-review: adversarial | Generated client types say `undefined`, the server sends `null` | false | NSwag `fromJS` turns `null` into `undefined`, as for every existing response type | rejected |
| 17 | bmad-review: adversarial | A changed time zone reads stored Visits in the new zone | low | Epic 3 decision: Visits are stored as local times with no zone | rejected (by design) |
| 18 | bmad-review: edge-case | Design note says "the same boundary as `IsVisitLocked`", but locking also waits for midnight | low | Real wording slip: only the `>=` comparison is shared, as section 1 says | patch (note wording, in the progress commit) |
| 19 | bmad-review: edge-case, adversarial | Fall-back DST: a Visit ending in the repeated hour stays next until its second occurrence | low | By design in `JobRules.NowIn`, documented there | rejected (by design) |
| 20 | bmad-review: adversarial | Repeats of rows 1, 6, 7, 9, 11, 12; one clock read in the handler; inner Customer join | low | Same verdicts as those rows; the handler reads the clock once; a Job's Customer always exists and archive is not a query filter | rejected |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- 0 warnings
- `cd src/server && dotnet test ServiceProvider.slnx` -- (a) only the new tests fail; (b) all pass
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- no changes
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated && npm run check` -- clean, green (b)
