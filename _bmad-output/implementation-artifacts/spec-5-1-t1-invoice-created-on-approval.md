---
title: '5.1-T1 The Invoice is created when the Customer approves the Estimate (server)'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: 'e8369310369aba8488dc3632c9c2c2906e95a943'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story1/design-note-invoice-created-on-approval.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** When the Customer approves an Estimate from the link (4.8-T1), nothing bills the Job: Story 5.1 (issue #463) wants a Pending Invoice made at once, as a copy of the Estimate, with the Provider's own `I-0001` numbers, readable by id and on the Job. The failing tests are committed (`e8369310`).

**Approach:** Follow the approved design note: own tables `Invoices` and `InvoiceLineItems` (a copy, no `EstimateId`), `Provider.TakeNextInvoiceNumber`, `Invoice.CreateFromEstimate` called by `AnswerEstimateCommandHandler` on Approve before the one save, `GET /api/invoices/{id}`, the Job's `invoice` summary, and Delete job taking a Pending Invoice. One migration `AddInvoices`; `openapi.json` and the client regenerated.

## Boundaries & Constraints

**Always:**
- Decisions as approved: (1) a Job that already has an Invoice gets the answer and its event saved and no second Invoice, no number used; (2) a Provider's save at the same moment makes the Customer hear `409 resource.changed_elsewhere` once, no retry; (3) `JobRules.CanBeDeleted` allows a Pending Invoice, `hasDraftDocuments` is true with it, `JobRepository.Remove` deletes it with the Job in one save; (4) `Invoice` is `IProviderOwned`; the public approve loads its source inside `PublicEstimateRepository` after `ActAsProvider`, with filtered queries only.
- `InvoiceStatus` = Pending, Rejected, Paid, Canceled (as `epics.md`); only Pending is used.
- Every check of `CreateFromEstimate` runs before the number is taken; a refused or failed approval stores nothing and uses no number.
- The 4.8-T1 order of checks stays; a refused answer loads nothing for the Invoice.
- Touch others' code (Job, JobRules, JobDetails, JobRepository, Provider) only as the note says.

**Never:**
- No new `IgnoreQueryFilters` caller; the architecture test lists stay unchanged.
- No change to `Job.CarryStatusToDocuments` (Cancel job leaves the Invoice Pending; 5.5).
- No Invoice screen, Job screen part, Edit, email, or Customer page change; no retry loop.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approve | Draft, working link, current version | 200; Estimate Approved, event, Pending Invoice `I-n` (copy), `LastInvoiceNumber`+1, one save | N/A |
| Reject or refused answer | reject, stale, answered, Canceled, expired | as 4.8-T1; no Invoice, no number | N/A |
| Job already has an Invoice | approved, Cancel, Move to Active, approved | 200; answer and event saved; same Invoice | N/A |
| Job gone after lookup | source null | lost-save path → `404 estimate.link_expired` | nothing saved |
| Provider saved meanwhile | Provider version changed | lost save → `409 resource.changed_elsewhere` | nothing stored |
| Second Invoice for the Job meanwhile | unique `IX_Invoices_JobId` / number index (2601/2627) | lost save, no 500 | tracker cleared |
| Delete job | Draft Estimate + Pending Invoice | 204; both and their items gone | N/A |
| Read another Provider's Invoice | id of another Provider | `404 resource.not_found` | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Invoices/Invoice.cs` -- stub; implement `CreateFromEstimate` like `Estimate.Create` (guards, then number, `Guid.CreateVersion7(utcNow)`, `JobRules.TodayIn(utcNow, provider.TimeZoneId)`, copy, `InvoiceLineItem.CopyOf`, `job.AttachInvoice`).
- `ServiceProvider.Domain/Invoices/InvoiceRules.cs`, `Providers/Provider.cs` -- `FormatNumber` like `EstimateRules.FormatNumber`; `TakeNextInvoiceNumber` like `TakeNextEstimateNumber`.
- `ServiceProvider.Domain/Jobs/JobRules.cs`, `Job.cs` -- `CanBeDeleted` third parameter; `Job.CanBeDeleted` passes `Invoice?.Status`.
- `ServiceProvider.Application/Estimates/PublicEstimates/AnswerEstimate/AnswerEstimateCommandHandler.cs` -- after the version/comment checks, on Approve load `FindInvoiceSourceAsync` (null → `LostSaveAsync`), approve, add the Invoice when `job.Invoice is null`.
- `ServiceProvider.Application/Invoices/GetInvoice/GetInvoiceQueryHandler.cs` -- return `reader.GetAsync`.
- `ServiceProvider.Infrastructure/Persistence/PublicEstimateRepository.cs` -- `FindInvoiceSourceAsync` (Provider by id; Job by id with `Include(Invoice)`; filtered), `AddInvoice`, catch 2601/2627 on the two Invoice indexes and 547 on the Invoice→Job key as `ChangedElsewhere`.
- `ServiceProvider.Infrastructure/Persistence/Configurations/InvoiceConfiguration.cs` (new) -- mirror `EstimateConfiguration` minus link/answer; names `IX_Invoices_JobId`, `IX_Invoices_ProviderId_Number`, `CK_Invoices_Status`, `CK_InvoiceLineItems_Quantity`; Job FK Restrict.
- `ProviderConfiguration.cs`, `AppDbContext.cs` -- remove the temporary ignores; map `LastInvoiceNumber` default 0; add `DbSet<Invoice> Invoices`.
- `InvoiceReader.cs` -- like `EstimateReader` (no-tracking, items by Position).
- `JobRepository.cs` -- `FindAsync` includes Invoice; `Remove` removes it; `GetAsync` adds `InvoiceSummary` and the delete facts.
- `Migrations/*_AddInvoices.cs` -- generated with dotnet-ef.
- `ServiceProvider.Api/openapi.json`, `src/client/src/app/api/generated` -- regenerated.
- Tests (do not weaken): `tests/**/*Invoice*`, `JobRulesTests`, `ProviderTests`, `AppDbContextModelTests`, `AddInvoicesMigrationTests`.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `InvoiceRules.FormatNumber`, `Provider.TakeNextInvoiceNumber`, `Invoice.CreateFromEstimate`, `JobRules`/`Job.CanBeDeleted`.
- [x] Application: handler change; `GetInvoiceQueryHandler`.
- [x] Infrastructure: `InvoiceConfiguration`, `DbSet`, Provider column, remove ignores, `PublicEstimateRepository`, `InvoiceReader`, `JobRepository`; migration `AddInvoices`.
- [x] Api: `JobResponse`/controller already wired; summary docs on the approve endpoint mention the Invoice.
- [x] Regenerate `openapi.json` and the client; `npm run check`.

**Acceptance Criteria:**
- Given the committed tests of `e8369310`, when the server tests run with Docker, then they all pass and no other test fails.
- Given the build, then `dotnet format --verify-no-changes` is clean and the Release build has no warnings.

## Implementation Notes

## Spec Change Log

## Review Triage Log

Iteration 0: blind-hunter, edge-case-hunter and verification-gap layers on the diff since `e8369310~1` (generated migration Designer, snapshot, `openapi.json` and the client left out).

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | blind | Generated files (openapi, Designer, snapshot, client) not in the patch | false | reject | Left out on purpose; `The_model_has_no_pending_changes_after_the_migration`, `AppDbContextModelTests` and `npm run check` cover them. |
| 2 | blind, edge | Approved again after Cancel, Move to Active and an edit: the kept Pending Invoice no longer matches the Estimate | medium | defer | Real, but decision 1 (frozen intent) keeps the Invoice; already a future consideration in the note; BA question. |
| 3 | blind | Cancel job leaves the Invoice Pending | false | reject | Intent: no change to `CarryStatusToDocuments` (5.5). |
| 4 | blind | `CanBeDeleted` optional invoice parameter; `ReadJobAsync` passes null | false | reject | `ReadJobAsync` is called only by `GetAsync`, which runs the guard again with both statuses. |
| 5 | blind | `JobDetails.Invoice = null` default lets constructors drop it | false | reject | The only production constructor is `ReadJobAsync`, overwritten by `GetAsync`; the default is how 4.1 added the Estimate. |
| 6 | blind | Stale `HasDraftDocuments`/`CanBeDeleted` docs, "(and later Invoice)", `InvoiceStatus.Canceled` says Story 5.4 | low | patch | Docs now name the Pending Invoice; Canceled is Story 5.5 in `epics.md`. |
| 7 | blind, edge | `CreatedOn` from `provider.TimeZoneId` while `ApprovedOn` used `target.TimeZoneId` (a time zone change between the two loads) | low | patch | `CreatedOn` now is `estimate.ApprovedOn`, checked in the Approved guard. |
| 8 | blind | A Provider save at the same moment gives the Customer 409 | false | reject | Decision 2 (frozen intent), named in the note's risks. |
| 9 | blind | `GET /api/invoices/{id}` lacks 401 / unknown id / no-store tests | low | reject | Same `[Authorize]` and `ApiProblems.NotFound()` path as every Provider read; other-Provider and deleted 404 are tested. |
| 10 | blind | `nameof(job)` for any mismatch | low | reject | Cosmetic; the guard cannot be reached from the handler. |
| 11 | blind, gap | A realistic person's name in `GetInvoiceQueryHandlerTests` | low | patch | CLAUDE.md rule; now `Test Customer`. |
| 12 | blind | Source load tracks the Invoice items; `GetAsync` 3 round trips | low | reject | One small query per approval and per Job read, as the Estimate summary. |
| 13 | blind | No log when the number index refuses | low | reject | Handled as a lost race, as the Estimate number. |
| 14 | blind | Line item V7 ids share one time | false | reject | Same as `Estimate.Create`; order is `Position`. |
| 15 | gap | `IX_Invoices_ProviderId_Number` branch of `IsInvoiceRefused` untested | medium | patch | Added `A_repeated_Invoice_number_makes_the_approval_lose_without_an_error_and_stores_nothing`. |
| 16 | gap | Job deleted between the source load and the save untested | medium | patch | Added `An_approval_whose_Job_is_deleted_between_the_load_and_the_save_loses_without_an_error_and_stores_no_Invoice`. |

`bmad-review` (adversarial, edge-case-hunter, verification-gap) after the fixes above:

| # | Lens | Finding | Verdict | Route | Evidence |
|---|------|---------|---------|-------|----------|
| 17 | adversarial, edge | Kept Invoice differs from a re-approved Estimate (also after the Draft is deleted and a new Estimate made) | medium | defer | Same as #2; the deferred entry now names both paths. |
| 18 | adversarial | Reject after Cancel and Move to Active leaves the earlier Pending Invoice | medium | defer | Real: the handler adds nothing on Reject and nothing cancels the Invoice; a BA question with #17. |
| 19 | adversarial | `CarryStatusToDocuments` comment says "Epic 5 adds the Invoice here"; Cancel leaves it Pending | low | patch | Comment now names Story 5.5 and says the Invoice stays Pending until then; the behaviour is the frozen intent. |
| 20 | adversarial | Delete job hard-deletes a Pending Invoice and leaves a number gap; `HasDraftDocuments` name | false | reject | Decision 3 (frozen intent): number never reused; renaming the flag changes the client contract, out of scope. |
| 21 | adversarial, edge | Approval raises `Provider.Version`; Provider's save meets 409 | false | reject | Decision 2, named in the note's risks. |
| 22 | adversarial | Only three constraint names are handled; Provider FK and Line item FK fall to 500 | false | reject | The Provider row is loaded tracked in the same request and a Provider is never deleted by the app; Line items are inserted with their Invoice in one batch. |
| 23 | adversarial | Optional `invoiceStatus` / `JobDetails.Invoice` defaults | false | reject | As #4 and #5. |
| 24 | adversarial, edge | No Job status check before the Invoice; a Draft on a Completed Job | false | reject | Complete is not reachable yet (Epic 8); already deferred by 4.8-T1. |
| 25 | adversarial | Extra queries on approve and on the Job read | low | reject | As #12. |
| 26 | adversarial | `CreatedOn` after a re-approval keeps the first day | medium | defer | Part of #17. |
| 27 | adversarial | Invoice read has no company block or Job title | false | reject | The Invoice screen is Story 5.4, out of scope. |
| 28 | adversarial | Missing tests (reject after reactivation, edit then approve, limits, 401, Api-level Provider race) | low | reject | The first two pin deferred behaviour (#17, #18); the rest follow existing paths already tested. |
| 29 | gap | `HasDraftDocuments` with only a Pending Invoice untested | medium | patch | Added `A_Job_whose_only_document_is_a_Pending_Invoice_can_be_deleted_and_warns_that_it_goes_too`. |
| 30 | gap | The Job-deleted test does not reach the `FK_Invoices_Jobs_JobId` arm | low | reject | Checked: with the arm disabled the test still passes (the Estimate-gone or concurrency arm wins today's batch order); the test pins the result, and the arm stays as a guard for another order. |

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes` (from `src/server`) -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings
- `dotnet test ServiceProvider.slnx` -- expected: all pass
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: none
- `npm run api:generate && npm run check` (from `src/client`) -- expected: pass
