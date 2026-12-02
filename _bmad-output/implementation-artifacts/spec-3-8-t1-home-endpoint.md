---
title: '3.8-T1 Home endpoint: GET /api/home with the upcoming Visits'
type: 'feature'
created: '2026-11-30'
status: 'done'
baseline_commit: '8621409bfbec1231ddd01d4a1d4d3d1a57a6ece8'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story8/design-note-home-endpoint.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Home screen (Story 3.8, tasks T2 and T3, built by another developer) needs one answer with the Provider's local date, the business name, whether any Job exists, and the Visits of Active Jobs in the next 3 days that are not over.

**Approach:** `GET /api/home` → `{ today, businessName, hasJobs, visits }`, built like the Jobs list: query, handler, reader port, SQL through `dbContext`. Tests first, then the bodies, `openapi.json` and the regenerated client. Design note sections 2–5 are the contract.

## Boundaries & Constraints

**Always:**
- Fields: `today` (local date), `businessName?`, `hasJobs`, `visits[]` of `{ visitId, jobId, date, startTime, endTime, purpose, customerName, address?, jobDescription }`. Date and time formats as `VisitResponse`.
- Window: `Date <= T+2`, only **Active** Jobs, and not over: `Date > T` or (`Date = T` and (`EndTime < StartTime` or `EndTime > t`)) or (`Date = Y` and `EndTime < StartTime` and `EndTime > t`). End exactly now is over. Order: `Date`, `StartTime`, `Position`, `Id`. No limit.
- `hasJobs` is true for a Job of any status. A new Provider gets `{ businessName: null, hasJobs: false, visits: [] }`.
- Local now from `JobRules.NowIn(timeProvider.GetUtcNow(), timeZoneId)`; the handler owns "now", the reader owns the SQL rule and sets `Today`.
- Three reads: time zone (`IProviderReader.FindTimeZoneAsync`), name plus `hasJobs` (one small query), Visits (one projection: Active Jobs `SelectMany` Visits joined to Customers, no `ROW_NUMBER`). Isolation filter only, never `IgnoreQueryFilters`.
- The "not over" expression is one shared piece used by `HomeReader` and `JobListReader` (decision E); the existing Jobs list tests stay unchanged and green.
- `200` with `Cache-Control: no-store`; `401` without a token. Nothing logged; read-model and DTO records print only the Visit id.
- Tests first: new tests fail for the right reason (exception or assertion, not compile), except `401`; every older test passes.

**Never:** a migration or index; use `IsVisitLocked`; change the Jobs list behaviour or tests; paging or parameters; build the Home screen or the Paid card; commit, stage or push unless asked.

## I/O & Edge-Case Matrix

| Scenario | Input / State (local now) | Expected |
|----------|--------------|----------|
| New Provider | no Jobs, no name | `businessName` null, `hasJobs` false, `visits` `[]` |
| Time zone | 11:30 PM in Los Angeles (next day in UTC) | `today` = Los Angeles day; reader gets that local now |
| Only next week | Visits in 3+ days | `hasJobs` true, `visits` `[]` |
| Window | Visits T, T+1, T+2, T+3 | first three |
| Over | ended an hour ago / going on now / ends exactly now | not returned / returned / not returned |
| Past midnight | Y 10:00 PM–1:00 AM at 12:30 AM / 1:30 AM | returned / gone |
| Order | same day, different start; same start, same Job | by start, then entered order, then id |
| Status | Canceled and Completed Jobs with future Visits | not returned; `hasJobs` true if only those |
| Fields | no address | `address` null; customer name and job description of the Job |
| Isolation | Provider B | only B's Visits and name; nobody signed in → `401` |

</frozen-after-approval>

## Code Map

- `Application/Home/GetHome/` (new) -- `GetHomeQuery` (no fields), `GetHomeQueryHandler(IHomeReader, IProviderReader, ICurrentProvider, TimeProvider)`, `IHomeReader.GetAsync(DateTime localNow, CancellationToken)` → `HomeData(DateOnly Today, string? BusinessName, bool HasJobs, IReadOnlyList<HomeVisit> Visits)`, `HomeVisit`. Copy `Jobs/ListJobs/*` (PrintMembers id-only; the handler returns the reader's data unchanged). Missing Provider or time zone: `InvalidOperationException`. Register in `Application/DependencyInjection.cs` (~line 85).
- `Infrastructure/Persistence/HomeReader.cs` (new) -- model on `JobListReader.cs` (same today/yesterday/time split). `dbContext.Providers` for `BusinessName`, `dbContext.Jobs.Any()` for `hasJobs`. Shared expression, e.g. `Persistence/VisitSql.cs` (`IsNotOver(today, yesterday, time)` as `Expression<Func<Visit, bool>>`), also called from `JobListReader`'s `nextVisitId`. Register in `Infrastructure/DependencyInjection.cs` (~line 72).
- `Api/Controllers/HomeController.cs` (new) -- `[Route("api/home")]`, `[HttpGet(Name = "GetHome")]`, 200/401/500, one-line remarks (no line breaks: they reach `openapi.json`), `no-store`; stub via `NotImplementedYet()` first. `Api/Dto/HomeResponse.cs` (new) -- `HomeResponse`, `HomeVisitResponse`; model on `JobListResponse.cs`.
- `Api/openapi.json` + `src/client/src/app/api/generated/api-client.ts` -- regenerated by build and `npm run api:generate` (a new `HomeClient`); left out of the failing-tests commit.
- Tests to model: `tests/ServiceProvider.Infrastructure.Tests/Persistence/JobListReaderTests.cs` (seed, SQL capture), `tests/ServiceProvider.Application.Tests/Jobs/ListJobs/ListJobsQueryHandlerTests.cs`, `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.List.cs`, `Api.Tests/Dto/JobListResponseTests.cs` (`ToString` tests). Update `.claude/rules/server.md` structure (Home folder, reader, controller) after the build.

## Tasks & Acceptance

**Execution:**
- [x] Application, Infrastructure, Api -- real records, port, DTOs, registrations; handler and reader throw `NotImplementedException`; action answers `501` -- compiling stubs
- [x] `tests/.../Infrastructure.Tests/Persistence/HomeReaderTests.cs` -- matrix rows on SQL Server with a fixed local now (Jobs created with an earlier `utcNow`); exactly one Visits SQL command without `ROW_NUMBER`
- [x] `tests/.../Application.Tests/Home/GetHome/GetHomeQueryHandlerTests.cs` -- Los Angeles row; returns the reader's data; the two `InvalidOperationException` cases
- [x] `tests/.../Api.Tests/Controllers/HomeControllerTests.cs` + `Dto/HomeResponseTests.cs` -- empty (`today` in Chicago, four property names, `no-store`), full row, no address, name from profile, Provider B, `401`, `ToString` shows the id only
- [x] Run the tests: only the new ones fail (except `401`); report counts
- [x] Handler, reader, shared "not over" expression (`JobListReader` uses it), action bodies; `openapi.json`; `npm run api:generate`; update `.claude/rules/server.md`; add the `(ProviderId, Status)` index idea to `deferred-work.md`

**Acceptance Criteria:**
- Given the finished build, when the checks of the Verification section run, then the Release build has 0 warnings, `openapi.json` and the generated client have no diff after regeneration, format passes, and all tests pass (the known Windows `Europe/Kyiv` ones excepted).

## Implementation Notes

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge-case, blind | `HomeData.ToString()` prints the business name and the Visits list; no test covers it | low | Real: the spec says records print only the id; `HomeData` had no `PrintMembers` | patch (`PrintMembers`, culture-invariant date, one test; `HomeResponse` date made culture-invariant too) |
| 2 | edge-case, blind | Profile and Visits are separate reads with no shared snapshot (`hasJobs` vs `visits`) | low | Design note decision C accepts three reads; a Job created between them only shows on the next load | rejected (by design) |
| 3 | edge-case | `FirstOrDefaultAsync` on Providers without `OrderBy` | false | The isolation filter limits Providers to one row; `ProviderReader` does the same | rejected |
| 4 | edge-case, blind | Inner join to Customers may drop a Visit of an archived Customer | false | Archive is not a query filter (the Jobs list triage, row 20, the same join) | rejected |
| 5 | edge-case | `localNow` Kind or seconds not validated | low | The handler always passes `JobRules.NowIn`; same as `JobListReader` | rejected |
| 6 | edge-case | Zero-length Visit (end = start) untested | false | The Domain and validator refuse it (`visit.end_not_after_start`) | rejected |
| 7 | edge-case | Unknown time zone id gives 500 | false | `JobRules.NowIn` fails loudly by design; the 11 zones are validated on save | rejected |
| 8 | blind | Real-looking names in tests | low | Invented generic names, as in the existing Job and Customer tests; no known person | rejected |
| 9 | blind | No cap on the list; Visits not bounded by date before the Job seek; no index | low | Design note section 3 (no limit) and decision G (no index, in `deferred-work.md`) | rejected (by design) |
| 10 | blind | Brittle SQL-shape test; more edge tests (DST, midnight, archived Customer) | low | The test pins design note decision D; the DST rule is in `JobRules.NowIn`, tested there | rejected |
| 11 | blind | `no-store` only on 200; no `[Authorize]` seen | false | Same as every controller; the `401` test passes, so the global policy applies | rejected |
| 12 | blind | `listB` leftover name; task identifiers in comments | low | Cosmetic; comments follow the existing style | rejected |
| 13 | verification-gap | No gaps found | n/a | — | none |

## Design Notes

`HomeData` carries `Today` so the handler can return the reader's data unchanged (the design note's "handler returns the reader's data"); the reader takes it from the `localNow` it is given.

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- 0 warnings
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- all pass (new tests first fail, then pass)
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- no changes
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- clean after the first regeneration is committed
