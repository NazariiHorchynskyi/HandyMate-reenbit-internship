---
title: '5.5-T1 Invoices list endpoint (server)'
type: 'feature'
created: '2026-12-10'
status: 'in-progress'
baseline_commit: '1f2a39f662e77124cf15bc2cef042225bedf6353'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story5/design-note-invoices-list-endpoint.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Invoices tab of Estimates & Invoices (5.5-T2) has no data: the server cannot list a Provider's Invoices. Story 5.5 (issue #483) needs `GET /api/invoices`, the same as the Estimates list (4.13-T1) for the other document.

**Approach:** Follow the approved design note. One projection query `Invoices` joined to `Jobs`, no Line items, `{ items }`. **Two parts, in order, with a hard stop between them:** Part 1 writes the tests and the compiling stubs; Part 2 is the implementation and starts only when the developer says so in chat.

## Boundaries & Constraints

**Always:**
- **Phase gate:** do Part 1 only. Do not write real implementation code (reader query, handler body, controller body, DI wiring beyond what a stub needs to compile) until the developer says "implement". After Part 1, stop and report; leave the spec `in-progress`. Do not commit; the developer does.
- Contract as design note sections 2 and 4: `GET /api/invoices` (`ListInvoices`), `200` `{ items }`, `Cache-Control: no-store`; `401` with no token; a new Provider gets `{ items: [] }`.
- Row: `id`, `number`, `status` (string enum `InvoiceStatus`), `createdOn`, `total` (stored, tax included), `jobId`, `jobTitle` (the Job's current description, live), `customerName`, `address` (copies on the Invoice; null when empty). Every status listed: Pending, Rejected, Paid, Canceled.
- Order: `CreatedOn` descending, then the length of `Number`, then `Number` as text, descending (`I-0047` before `I-0046`, `I-10000` before `I-9999`; changed by the developer after the pull request review).
- Isolation only through the existing `ProviderIsolationFilter` (no explicit `Where`); both Invoices and Jobs. A handler with no current Provider throws `InvalidOperationException` and reads nothing.
- `InvoiceListItem` and `InvoiceListItemResponse` `ToString()` show the id only (personal data). Controller remarks on one line.
- Tests set Rejected, Paid and Canceled by SQL (`UPDATE Invoices SET Status = ...`), as the Estimate list tests do. New files follow `.editorconfig`; `dotnet format` is clean.

**Never:**
- No Domain change, no migration, no new index, no paging or search parameters, no Line items in the query, no new `IgnoreQueryFilters` caller, no method on `Invoice` for tests.
- No client screen (5.5-T2). No change to `IInvoiceReader` or existing behaviour.
- No commit, no push, no staging of `.claude/`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| No Invoices | New Provider | `200`, no-store, `{ items: [] }` | N/A |
| Every status | Invoices in Pending, Rejected, Paid, Canceled | all four rows, each with its status | N/A |
| Order | Different days; same day with `I-0001`, `I-0002` | newest day first; same day highest number first | N/A |
| Row content | Invoice with Customer, Job, address | `id`, `number`, `status`, `createdOn`, `total`, `jobId`, `jobTitle`, `customerName`, `address` exactly | `address` null when none |
| Edit Job later | Job description changed, Customer renamed | `jobTitle` shows the new text; `customerName` stays the copy | N/A |
| Two ways of creating | Invoice from an approval (5.1) and a direct one (5.2) | both listed with their stored copies | N/A |
| Job with Estimate and Invoice | Approved Estimate and its Invoice | Invoice listed in `/api/invoices`; Estimate stays in `/api/estimates` | N/A |
| Other Provider | A and B each have Invoices | each sees only their own | N/A |
| No token | Request without `Authorization` | `401` `unauthorized` | N/A |
| No current Provider | Handler or reader without a Provider | handler throws; reader returns nothing | bug, not an answer |

</frozen-after-approval>

## Code Map

Mirror the Estimates list (4.13-T1), file for file:
- `ServiceProvider.Application/Estimates/ListEstimates/*` -- pattern for the new `Application/Invoices/ListInvoices/` (`ListInvoicesQuery`, `ListInvoicesQueryHandler`, `IInvoiceListReader`, `InvoiceListItem` with `InvoiceStatus` and a `PrintMembers` showing the id only); register the handler in `Application/DependencyInjection.cs` (~line 118).
- `ServiceProvider.Infrastructure/Persistence/EstimateListReader.cs` -- pattern for `InvoiceListReader` (join `Jobs` on `JobId`, `AsNoTracking`, order, projection, the number-order comment); register next to `IInvoiceReader` in `Infrastructure/DependencyInjection.cs` (~line 85).
- `ServiceProvider.Api/Dto/EstimateListResponse.cs` -- pattern for `InvoiceListResponse` and `InvoiceListItemResponse` (string enum converter, strict decimal, one-line summaries).
- `ServiceProvider.Api/Controllers/EstimatesController.cs` (`ListAsync`, line ~65) -- pattern for `InvoicesController.ListAsync` (`[HttpGet("api/invoices", Name = "ListInvoices")]`; add the handler to the constructor). Keep `GetAsync` route `api/invoices/{id:guid}` working.
- Tests to copy: `Application.Tests/Estimates/ListEstimates/ListEstimatesQueryHandlerTests.cs`; `Infrastructure.Tests/Persistence/EstimateRepositoryTests.List.cs` (SQL status updates, order, live title, isolation; use the helpers of `InvoiceRepositoryTests.cs` for seeding Invoices); `Api.Tests/Controllers/JobsControllerTests.EstimateList.cs` and the Invoice helpers in `JobsControllerTests.Invoices.cs` / `.InvoiceCreate.cs`; `Api.Tests/Dto/EstimateListResponseTests.cs`.
- Not touched in Part 1: `openapi.json`, `src/client` (regenerated in Part 2).

## Tasks & Acceptance

### Part 1 — Tests and stubs (now)

**Execution:**
- [x] Stubs (compile only): `Application/Invoices/ListInvoices/*` (query, `IInvoiceListReader`, `InvoiceListItem` complete with `ToString()`, handler throwing `NotImplementedException`); `Infrastructure/Persistence/InvoiceListReader.cs` throwing; DI registrations; `Api/Dto/InvoiceListResponse.cs` (mapping `From` may be real: it has no behaviour to design); `InvoicesController.ListAsync` returning `501` -- fixes the contract so tests compile
- [x] `Application.Tests/Invoices/ListInvoices/ListInvoicesQueryHandlerTests.cs` -- returns the reader's rows unchanged; no Provider is a bug and reads nothing; row `ToString()` shows the id only
- [x] `Infrastructure.Tests/Persistence/InvoiceListReaderTests.cs` (SQL Server) -- empty list; every status with row content and null address; order by day then number; live Job title and copied Customer name; Invoice made from an approval and a direct one; no other Provider's Invoices and nothing without a current Provider
- [x] `Api.Tests/Controllers/JobsControllerTests.InvoiceList.cs` -- empty `200` + no-store + `{ items }`; a row with its property names, Job title, stored total, never another Provider's Invoice; Job with Estimate and Invoice (Invoice listed); `401`
- [x] `Api.Tests/Dto/InvoiceListResponseTests.cs` -- the row `ToString()` has no personal data (the list record prints only its collection type, so a list test would prove nothing); `From` maps every field and keeps a missing address null
- [x] Run the new tests: they compile and fail only on `NotImplementedException` or `501`; existing tests still pass. Then STOP and report.

### Part 2 — Implementation (only when the developer says "implement")

**Execution:**
- [x] Remove the `#pragma warning disable CS9113` lines from `ListInvoicesQueryHandler` and `InvoiceListReader`, and wire `ListInvoicesQueryHandler` into the controller
- [x] `InvoiceListReader` -- the one projection query, order (length, then text); `ListInvoicesQueryHandler` -- guard the Provider, return the rows; `InvoicesController.ListAsync` -- `no-store`, `200`, responses and one-line remarks
- [x] Build to rewrite `openapi.json`; `npm run api:generate` in `src/client` (commit `src/app/api/generated`)
- [x] `.claude/rules/server.md` and the Project Structure of `CLAUDE.md` -- name the new files in `server.md`; `CLAUDE.md` unchanged: no new folders, projects or packages (flow step 6)
- [x] Run the full checks (Verification)

**Acceptance Criteria:**
- Given Part 1, when the new tests run, then they fail only on `NotImplementedException` or `501`, and every existing test passes.
- Given Part 2, when `dotnet test`, `dotnet format --verify-no-changes` and `npm run check` run, then all pass, `openapi.json` shows only `GET /api/invoices` and its schemas, and no migration exists.
- Given a Provider with Invoices of all statuses, when the list is read, then the database is hit with one query and no Line item is read.

## Implementation Notes

- Part 1 done 2026-12-10, nothing committed. Stubs: `Application/Invoices/ListInvoices/*`, `InvoiceListReader` (throws), `InvoiceListResponse` (real mapping), `InvoicesController.ListAsync` (`501`, no handler yet), DI lines. Tests: `ListInvoicesQueryHandlerTests` (3 fail on `NotImplementedException`, the `ToString` one passes), `InvoiceListResponseTests` (3 pass: the DTO mapping is real), `InvoiceListReaderTests` (5) and `EstimateRepositoryTests.InvoiceList.cs` (approval and direct Invoice; sits in the Estimate repository class for its private approval helpers), `JobsControllerTests.InvoiceList.cs` (4).
- Part 2 done 2026-12-10: handler, `InvoiceListReader`, `ListAsync` (no-store), `openapi.json`, regenerated client, `.claude/rules/server.md`. All new tests pass; `dotnet format` clean; the unrelated failures `JobTests.CreatedOn... Europe/Kyiv`, `ProvidersControllerTests.Each_Provider_reads_its_own_profile` and a log test (`PasswordResetTests` / `ChangePasswordTests`) fail on a clean baseline too.
- (Part 1) The SQL Server and API tests were first run with Docker before Part 2: all new tests with logic failed only on `NotImplementedException` or `501`.
- `openapi.json` was rewritten by the stub build and reverted: it is regenerated in Part 2. `dotnet format --verify-no-changes` is clean; Release build has 0 warnings.

## Spec Change Log

- 2026-12-10, renegotiated by the developer after the pull request review: the order of the same-day Invoices is the length of `Number`, then the text, so it stays right after `I-9999` (the text order alone fails silently there). The frozen Order rule, the reader, the design note (decision 3, risk 1, new Option A2), `server.md` and a test with `I-10000` follow. Avoided: a silent wrong order after `I-9999`. KEEP: one query, no parsing, no migration.

## Review Triage Log

## Verification

**Commands (from `src/server`):**
- `dotnet test ServiceProvider.slnx -c Release --filter "FullyQualifiedName~ListInvoices|FullyQualifiedName~InvoiceList"` -- Part 1: new tests fail only on `NotImplementedException`/`501`; Part 2: pass (Docker running)
- `dotnet format ServiceProvider.slnx --verify-no-changes` -- no changes
- `dotnet build ServiceProvider.slnx -c Release` -- 0 warnings; `git diff -- ServiceProvider.Api/openapi.json` only the new endpoint (Part 2)
- `dotnet test ServiceProvider.slnx -c Release` and `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- all pass; none
- `npm run api:generate && npm run check` (from `src/client`, Part 2) -- pass
