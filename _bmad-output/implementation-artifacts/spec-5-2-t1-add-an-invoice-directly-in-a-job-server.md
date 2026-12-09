---
title: '5.2-T1 Add an invoice directly in a Job (server)'
type: 'feature'
created: '2026-12-09'
status: 'done'
baseline_commit: '45added966fb1d041803b3820eb3e733860ec931'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story2/design-note-add-an-invoice-directly-in-a-job-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot bill a Job that has no Estimate: an Invoice exists only after the Customer approves an Estimate (5.1). Story 5.2 (issue #478) wants `POST /api/jobs/{jobId}/invoices` with `{ items }` to make the Job's Pending Invoice directly, and a Job with an Invoice must really refuse a new Estimate.

**Approach:** Follow the approved design note. One shared Domain piece does the Line item checks and the money for `Estimate.Create`, `Update`, `Revise` and the new `Invoice.Create`; a new `Invoices/CreateInvoice` use case, `IInvoiceRepository`, a real `JobInvoiceReader`, `InvoicesController.PostAsync` returning `201` with the Invoice read back. No migration; `openapi.json` and the client regenerated.

## Boundaries & Constraints

**Always:**
- Decisions as approved: (A) one shared piece, public names stay (`EstimateRules.MaxItems`, `EstimateLineItemInput`, `LineItemValidator`, the `estimate.*` item codes); (B) no `canAdd...` fields in `JobResponse`, the client decides; (C) an Estimate on a Job with an Invoice stays `job.invoiced` on `jobId`; (D) item errors keep the `estimate.*` codes; (E) a new `IInvoiceRepository` with its own result (`Saved`, `AlreadyExists`, `ChangedElsewhere`); (F) check order: `404`, `job.locked`, `job.completed_locked`, `invoice.estimate_exists`, `invoice.already_exists`, items (`items_required`/`too_many_items` alone, then every item field, then `tax_rate_required`), all `400 validation.failed` on `jobId` or `items`, except `invoice.already_exists`, which is `409 Conflict` as `estimate.already_exists` (changed 9 Dec 2026 by the developer); (G) Delete job with a direct Invoice needs only a test; (H, added 9 Dec 2026 by the developer, design note decision H) both creates, Invoice and Estimate, check the Job's `Version` in their save and do not raise it: `IJobRepository.GuardVersion(job)` marks `Version` as modified with the same value, so the save adds `WHERE Version = <read>`; a lost save of either create re-reads the Job and answers, in this order: gone → `404`, Canceled → `job.locked`, Completed → `job.completed_locked` (both on `jobId`), then the Estimate and Invoice answers below, else `409`.
- Every check runs before the number is taken; a refused or failed save stores nothing and uses no number.
- Lost save, tracker cleared, no repeat: the unique index on the Job → `invoice.already_exists`; a lost Provider version or a repeated number → re-read the Job: an Estimate → `invoice.estimate_exists`, an Invoice → `invoice.already_exists`, gone → `404`, else `409 resource.changed_elsewhere`. `CreateEstimateCommandHandler` likewise re-reads: an Invoice → `job.invoiced`, an Estimate → `estimate.already_exists`.
- `Invoice.Create(provider, job, customer, utcNow, items)`: `CreatedOn` = today in the Provider's time zone; copies the Customer's name and first phone, the Job's address, the tax name and rate (null with no Taxable item); the Estimate tests pass unchanged.
- Body limit 64 KB and the 20-item/quantity limits in OpenAPI as for the Estimate; `Cache-Control: no-store`; `Location` of `GET /api/invoices/{id}`.

**Never:**
- No change to `JobResponse`, the Invoice screen/link, Edit, Delete, Add from the list, `CarryStatusToDocuments`, or any migration. No new `IgnoreQueryFilters` caller. No renaming of a published code.
- Client: only the regenerated client and `error-messages.ts` (`invoice.estimate_exists` "This job already has an estimate.", `invoice.already_exists` "This job already has an invoice.").

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Create | Active Job, no Estimate or Invoice, valid items | `201`, Pending `I-000N`, money stored, copies, `LastInvoiceNumber`+1, one save | N/A |
| Missing / other Provider's Job | unknown id | `404 resource.not_found`; nothing else asked | N/A |
| Locked Job | Canceled / Completed | `400 job.locked` / `job.completed_locked` on `jobId` | nothing saved |
| Job has an Estimate (any status) | Estimate exists | `400 invoice.estimate_exists` on `jobId` | no number used |
| Job has an Invoice | double tap | `409 invoice.already_exists` (a Conflict, no field list) | one Invoice only |
| Bad items | none, over 20, bad fields, Taxable with rate 0 | `items_required` / `too_many_items` on `items`; `items[i].field`; `tax_rate_required` | nothing saved |
| Estimate won the race | Estimate saved on another device first | `400 invoice.estimate_exists` | tracker cleared |
| Estimate with an Invoice | Create estimate after an Invoice | `400 job.invoiced` (real reader) | no number used |
| Estimate and Invoice at once | both requests together | exactly one wins, never both | the loser as above |
| Delete job | direct Pending Invoice | `204`; Invoice and items gone | N/A |
| Job changed after the check (both creates) | Job Canceled / Completed / edited on another device between the status check and the save | Canceled → `400 job.locked`, Completed → `400 job.completed_locked`, edited → `409 resource.changed_elsewhere`; no document, no number used, the Job's version unchanged | tracker cleared |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Estimates/Estimate.cs` -- move `Prepare`, `EstimateState`, `GuardItem` into a new internal shared piece (`Estimates/PricedLineItems.cs`); `Create`/`Update`/`Revise` call it; `ApplyItems` takes its result.
- `ServiceProvider.Domain/Invoices/Invoice.cs`, `InvoiceLineItem.cs` -- add `Invoice.Create` (guards like `Estimate.Create`: ownership, Active Job, no Estimate, no Invoice; then shared piece, `TakeNextInvoiceNumber`, `Job.AttachInvoice`) and `InvoiceLineItem.Create`; keep `CreateFromEstimate`.
- `ServiceProvider.Application/Estimates/LineItemValidator.cs`, `EstimateChange.cs` -- reuse as the one validator and `ToLineItem` mapping (doc comments only).
- `ServiceProvider.Application/Invoices/CreateInvoice/` (new) -- `CreateInvoiceCommand(JobId, Items)`, handler (like `CreateEstimateCommandHandler`), result/status (`Created`, `Invalid`, `NotFound`, `ChangedElsewhere`; plus `AlreadyExists` for the 409); `Invoices/InvoiceErrorCodes.cs`, `IInvoiceRepository.cs` (add, `FindCustomerAsync`, `SaveChangesAsync` → `InvoiceSaveResult`); register handler in `Application/DependencyInjection.cs`.
- `ServiceProvider.Application/Estimates/CreateEstimate/CreateEstimateCommandHandler.cs` -- on `ChangedElsewhere` re-read the Job: Invoice → `job.invoiced`, Estimate → already exists.
- `ServiceProvider.Application/Jobs/IJobInvoiceReader.cs` -- drop the "gap" remark.
- Decision H: `Application/Jobs/IJobRepository.cs` + `Infrastructure/Persistence/JobRepository.cs` -- `GuardVersion(Job)` (`Entry(job).Property(x => x.Version).IsModified = true`); `CreateInvoiceCommandHandler` and `CreateEstimateCommandHandler` call it before their save, and their lost-save re-read adds the Canceled and Completed answers (the Job is tracked and loaded by `FindAsync`, so the check must not break the isolation guard or the Estimate/Job attach).
- `ServiceProvider.Infrastructure/Persistence/InvoiceRepository.cs` (new, as `EstimateRepository`; catch `DbUpdateConcurrencyException`, 2601/2627 on `InvoiceConfiguration.JobIdIndexName` / `NumberIndexName`, FK 547 on `JobForeignKeyName`), `JobInvoiceReader.cs` (replaces `NoJobInvoiceReader.cs`, `AnyAsync` through the filter), move `DuplicateIndexOf` into one shared internal helper used by `EstimateRepository`, `PublicEstimateRepository`, `InvoiceRepository`; `Infrastructure/DependencyInjection.cs` (lines ~78-83).
- `ServiceProvider.Api/Controllers/InvoicesController.cs` -- `PostAsync` (`[HttpPost("api/jobs/{jobId:guid}/invoices")]`, 64 KB `[RequestSizeLimit]`, one-line `<remarks>`), `Dto/CreateInvoiceRequest.cs` (reuse `LineItemRequest`); `Errors/ErrorCodes.cs` (+2 codes, with `ErrorCodes.All`), `EstimateLimitsSchemaTransformer.cs` (also `CreateInvoiceRequest.Items`); `openapi.json` regenerated by the build.
- `src/client/src/app/api/error-messages.ts` (+ spec) and `src/app/api/generated` -- two messages; `npm run api:generate`.
- Tests (add): Domain `InvoiceTests` (create), shared-piece/Estimate tests unchanged; Application `CreateInvoiceCommandHandlerTests`, `CreateEstimateCommandHandlerTests` (re-read); Infrastructure `InvoiceRepositoryTests`, `JobInvoiceReaderTests`; Api `JobsControllerTests.InvoiceCreate` (create, order of checks, 401/404, double tap, Estimate/Invoice race, delete job with a direct Invoice); `ErrorCodesTests`; architecture tests unchanged.

## Tasks & Acceptance

**Execution:**
- [x] Domain: shared `PricedLineItems`; refactor `Estimate`; add `Invoice.Create`, `InvoiceLineItem.Create`; run the existing Estimate tests first (no behaviour change).
- [x] Application: `InvoiceErrorCodes`, `IInvoiceRepository`, `CreateInvoice` use case and DI; `CreateEstimate` re-read.
- [x] Infrastructure: `InvoiceRepository`, `JobInvoiceReader` (delete `NoJobInvoiceReader`), shared `DuplicateIndexOf`, DI.
- [x] Api: `PostAsync`, request, error codes, limits transformer; build to rewrite `openapi.json`.
- [x] Client: `npm run api:generate`, two messages in `error-messages.ts` and its spec.
- [x] Tests for every row of the I/O matrix and the repository lost-save cases.
- [x] Decision H: `GuardVersion` on `IJobRepository`/`JobRepository`; both create handlers call it and answer `job.locked` / `job.completed_locked` after a lost save; tests (Application handlers for both creates, Infrastructure for the guard with real SQL: a changed Job refuses the save, an unchanged one keeps its `Version`; Api for both endpoints); the existing Estimate tests unchanged.

**Acceptance Criteria:**
- Given the existing Estimate tests, when the server tests run with Docker, then all pass unchanged and the new ones pass.
- Given the build, then `dotnet format --verify-no-changes` is clean, the Release build has no warnings and `openapi.json` is committed; `npm run check` passes.

## Implementation Notes

## Spec Change Log

- 2026-12-09, renegotiated by the developer after the review: finding 4 (a Job canceled or completed between the status check and the save still gets its document) is not deferred; both creates check the Job's `Version` in their save without raising it (decision H, added to the frozen block, the matrix, the Code Map, the tasks and the design note). Avoided: a Job changed on another device getting a document (known-bad state), and raising `Job.Version` (it would make every open Job screen stale, decision B of 4.1-T1). KEEP: the creates and the Estimate tests as built (committed in `7d2a5383`); the guard is added on top.
- 2026-12-09, small follow-ups after a second review, agreed by the developer (no frozen-block change): the remarks of both create endpoints name the decision H outcomes (`404`, `job.locked`, `job.completed_locked`, `409`); the doc of `InvoiceSaveResult.ChangedElsewhere` names the Job's version; `JobRepository.GuardVersion` throws for an untracked Job; a deadlock victim (SQL error 1205) in the two create saves is `ChangedElsewhere`, not a `500` (the helper `UniqueKeyViolation` became `SaveFailure`); `invoice.already_exists` is `409`, not `400` (frozen block, matrix and design note changed by the developer); `.claude/rules/server.md` updated (CLAUDE.md step 6).

## Review Triage Log

Iteration 0: blind-hunter, edge-case-hunter and verification-gap layers on the diff since the baseline (generated `openapi.json` and client left out).

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | gap | The `409 resource.changed_elsewhere` answer of `POST /api/jobs/{jobId}/invoices` is not tested over HTTP | medium | patch | Handler and repository tests stop below the controller; added an API test modelled on the Estimate one. |
| 2 | blind | `A_second_Invoice_for_the_same_Job_from_stale_reads...` accepts two results; with a stale Provider read only `ChangedElsewhere` is possible | low | patch | Made strict; the premise was wrong: the Invoice INSERT runs before the Provider UPDATE, so the unique index answers `AlreadyExists` first. Asserts that, renamed, with a comment. |
| 3 | blind | `Invoice.Create` doc points to `EstimateRules` instead of `PricedLineItems.Prepare` | low | patch | Doc fixed. |
| 4 | gap, edge | A Job Canceled or Completed between the status check and the save still gets the Invoice (no Job version in the save) | medium | patch (changed by the developer) | Not deferred: decision H adds a Job version check to both creates. Original reasoning: same shape as `CreateEstimateCommandHandler` since 4.1 and the design note ("does not change the Job's `version`"); `CarryStatusToDocuments` does not touch the Invoice until 5.4-T1, so the Invoice stays Pending either way. |
| 5 | edge | `FK_Invoices_Jobs_JobId` (Job deleted after lookup) may give a generic 409 | false | reject | The handler re-reads the Job after a lost save and answers `404` when it is gone; covered by handler and repository tests. |
| 6 | edge, blind | Exception text of `Prepare` changed from "An Estimate..." to "A document..." | false | reject | Domain-only message, never shown to a user; no test asserts it (all Estimate tests pass unchanged). |
| 7 | edge | Literal `null` body gives `ArgumentNullException` / 500 | false | reject | `[ApiController]` refuses an empty or null body with `400` before the action runs; same line as `EstimatesController`. |
| 8 | edge | Lost Estimate save checks the Invoice before the Estimate | false | reject | Design note section 2: an Invoice found after a lost save is `job.invoiced`; both cannot exist after a double tap of the Estimate. |
| 9 | edge | `.claude/rules/server.md` and `CLAUDE.md` still name `NoJobInvoiceReader` | medium | defer | Agent-context files; CLAUDE.md flow step 6 updates them after the review. |
| 10 | gap | Race API tests are probabilistic | false | reject | The lost-save branches are covered deterministically by the handler and repository tests; the API tests check the outcome only. |
| 11 | gap | `Round(...) + 0.00m` in `InvoiceLineItem.Create` unobservable | false | reject | No wrong behaviour; the stored column fixes the scale. |
| 12 | blind | `PricedLineItems` lives in `Domain.Estimates` | low | reject | Design note decision A keeps the Estimate names; a move is churn with no named harm. |
| 13 | blind | Race closed only through `Provider.Version`, no constraint | false | reject | Design note risk 2 states it and a test pins both directions. |
| 14 | blind | `Invoice.Create` trusts that `job.Estimate`/`job.Invoice` are loaded | false | reject | Same as `Estimate.Create`; the only caller loads both through `JobRepository.FindAsync`. |
| 15 | blind | The reader and `job.Invoice` are two sources in the Estimate handler | false | reject | The design note keeps the reader port (existing tests swap it); the re-read answers a different question (after a lost save). |
| 16 | blind | `IsInvoiceRefused` duplicated in two repositories | low | reject | Three lines, same as before; moving it touches the Estimate answer path for no named harm. |
| 17 | blind | Duplicate copy code in `Invoice.Create`, `CreateFromEstimate`, `Estimate.Create` | low | reject | Pre-existing shape (the copy is the Estimate's); no divergence shown. |
| 18 | blind | The Invoice body reuses `LineItemRequest` | low | reject | A Code Map decision of this spec (no second copy of the DTO); the generated name is only a type name. |
| 19 | blind | No test of an empty, null or wrong content type body | low | reject | Framework behaviour, as for the Estimate endpoints. |
| 20 | blind | No way to fix a wrong direct Invoice; number gaps | false | reject | Edit is Story 5.7; gaps follow FR25 and decision G; not this task. |
| 21 | blind | Magic count in `ErrorCodesTests`, long remarks, no XML docs on the command and result | low | reject | Cosmetic; the remarks stay on one line on purpose for `openapi.json`. |

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes` (from `src/server`) -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings; `git diff -- ServiceProvider.Api/openapi.json` only the new endpoint and codes
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker running)
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: none
- `npm run api:generate && npm run check` (from `src/client`) -- expected: pass
