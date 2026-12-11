---
title: '5.7/5.8-T1 Edit and delete a Pending Invoice, add it again (server)'
type: 'feature'
created: '2026-12-10'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '33c49ee6fd07c38c2a39d5310634ea072eccfcca'
context:
  - '{project-root}/docs/design/epic5/story7/design-note-edit-delete-and-add-again-of-an-invoice-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Pending Invoice can't be edited or deleted, and a Job whose Invoice was deleted can't get one back from its approved Estimate. The failing tests are committed (`33c49ee6`: Domain, Api, client texts).

**Approach:** As the approved Design Note 5.7/5.8-T1: `PUT /api/invoices/{id}` (`Invoice.Update` through `PricedLineItems.Prepare`), `DELETE /api/invoices/{id}?version=N` and `POST /api/jobs/{jobId}/invoices/from-estimate` (`Invoice.CreateFromEstimate`), each mirroring the Estimate's edit and delete and the direct Invoice create.

**Decisions (developer, 10 Dec 2026):** one text for `invoice.not_pending` everywhere, "This invoice can't be changed any more." (Generate link too); Add again on a Job with an Invoice is `409 invoice.already_exists`, as the direct create (a deliberate deviation from the card, which lists it with the 400 codes; recorded in the note); `canAddInvoice` changes in T2, not here; `CreateFromEstimate` dates the Invoice today in the Provider's time zone; `invoice.estimate_not_approved` reads "This job's estimate isn't approved yet." (the BA may change it).

## Boundaries & Constraints

**Always:** Make the committed tests pass without changing what they expect. Commits in order: note fix (the 409 deviation); C Edit; D Delete; E Add again; F texts and comments; then bmad-review fixes; `.claude/rules/server.md` and `client.md` lines in their own last commit by exact path. Run the server tests (and client tests where touched) after each commit. Version checked before status; status before items; items before tax. A refusal changes nothing and uses no number. Release build rewrites `openapi.json`; regenerate the client and commit both.

**Never:** No migration, no new package, no push. No change to `canAddInvoice` or any screen. Do not reformat `Invoice.cs` lines 148, 208, 209 (Windows-only `dotnet format` whitespace claim; CI decides). No edit of BA/QA docs. No change of committed test expectations (adding a forwarding member to a test double for a new interface member is allowed).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit | Pending, current `version`, valid items | `200` read back: items replaced (new ids, order sent), tax from current Settings, totals, `version` + 1; number, day, Customer copies, Job, link kept | stale `409`; not Pending `400 invoice.not_pending` on `id`; item and tax codes as create |
| Delete | Pending, current `version` | `204`; Invoice and Line items gone; Job `invoice: null`; counter unchanged | stale `409`; not Pending `invoice.not_pending`; missing `404`; lost save → `204` if gone else `409` |
| Add again | Active Job, Approved Estimate, no Invoice | `201` + `Location`: Pending, Estimate's items/tax/totals, next number, today; Estimate stays Approved | `404`; `job.locked`; `job.completed_locked`; `409 invoice.already_exists`; `invoice.estimate_not_approved` (no Estimate or not Approved), all on `jobId`; lost save re-reads the Job |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Invoices/Invoice.cs` -- replace the `Update` stub (~L275): `GuardPending()` first, owner check (`ArgumentException`), `PricedLineItems.Prepare`, build new items with `InvoiceLineItem.Create(Guid.CreateVersion7(utcNow), Id, position, item)` then set tax copy and money and swap `_items`, `Version++` (as `Estimate.Update` + `ApplyItems`, Estimate.cs ~L159, ~L385). `CreateFromEstimate`: `CreatedOn = JobRules.TodayIn(utcNow, provider.TimeZoneId)` instead of `approvedOn` (still require Approved); update both doc comments. Add `GuardDeletable`-style use: delete uses `GuardPending`.
- `src/server/ServiceProvider.Domain/Invoices/InvoiceRule.cs` -- `NotPending` doc: Generate link, edit, delete.
- `src/server/ServiceProvider.Application/Invoices/IInvoiceRepository.cs` + `src/server/ServiceProvider.Infrastructure/Persistence/InvoiceRepository.cs` -- add `void Remove(Invoice invoice)` (`dbContext.Invoices.Remove`; owned Line items cascade). Existing `SaveChangesAsync` already maps lost Version/deleted row to `ChangedElsewhere`.
- `src/server/tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.InvoiceCreate.cs` -- `RacingInvoiceRepository`: forward `Remove` only.
- New `src/server/ServiceProvider.Application/Invoices/UpdateInvoice/` (Command `(InvoiceId, Items, Version)`, Handler, Result) -- mirror `UpdateEstimateCommandHandler`: find → 404; version → ChangedElsewhere; `GuardPending` → `invoice.not_pending` on `id`; `LineItemValidator.ValidateItems`; provider; `ValidateTaxRate`; `Update(provider, now, items via EstimateChange.ToLineItem)`; save; read back with `IInvoiceReader.GetAsync`. Errors as `EstimateError` (the create's type) so the controller reuses `ValidationFailed`.
- New `.../Invoices/DeleteInvoice/` -- mirror `DeleteEstimateCommandHandler` (lost save: gone → Deleted).
- New `.../Invoices/CreateInvoiceFromEstimate/` -- mirror `CreateInvoiceCommandHandler` (provider, `jobRepository.FindAsync` with Estimate and Invoice, `CheckJob` order: Canceled, Completed, Invoice → AlreadyExists, Estimate null or not Approved → `invoice.estimate_not_approved`; `Invoice.CreateFromEstimate`; `repository.Add`; `jobRepository.GuardVersion(job)`; save; lost save re-reads the Job). Reuse `CreateInvoiceResult`.
- `src/server/ServiceProvider.Application/DependencyInjection.cs` -- register the three handlers (~L119).
- `src/server/ServiceProvider.Application/Invoices/InvoiceErrorCodes.cs` -- docs of `NotPending`, `AlreadyExists`, `EstimateNotApproved`.
- `src/server/ServiceProvider.Api/Controllers/InvoicesController.cs` -- `PUT api/invoices/{id:guid}` (`UpdateInvoice`, `[RequestSizeLimit]` as create, 200/400/401/404/409/500), `DELETE api/invoices/{id:guid}` (`[FromQuery, BindRequired] int version`, 204), `POST api/jobs/{jobId:guid}/invoices/from-estimate` (`CreateInvoiceFromEstimate`, no body, 201 `CreatedAtRoute`). `no-store` on all. One-line remarks (no line breaks: openapi.json CRLF). Mirror EstimatesController L96–135.
- New `src/server/ServiceProvider.Api/Dto/UpdateInvoiceRequest.cs` -- as `UpdateEstimateRequest`.
- `src/client/src/app/api/error-messages.ts` -- `Invoice_not_pending` and `Invoice_estimate_not_approved` texts with comments.

## Tasks & Acceptance

**Execution:**
- [x] `docs/design/epic5/story7/design-note-…api.md` -- decision 2 as a deliberate deviation from the card; decisions 3–4 confirmed -- note commit
- [x] Domain `Invoice.cs`, `InvoiceRule.cs`; Application `UpdateInvoice/`, DI; Api controller PUT, `UpdateInvoiceRequest` -- commit C, server tests
- [x] `IInvoiceRepository`, `InvoiceRepository`, Racing double; `DeleteInvoice/`; controller DELETE -- commit D, server tests
- [x] `CreateInvoiceFromEstimate/`; controller POST; `CreateFromEstimate` date -- commit E, server tests
- [x] `error-messages.ts`, Release build, `openapi.json`, `npm run api:generate` -- commit F, client tests
- [ ] `.claude/rules/server.md`, `client.md` -- own last commit after review

**Acceptance Criteria:**
- Given commits C–F, when `dotnet test ServiceProvider.slnx -c Release` runs, then 0 failed.
- Given commit F, when `npm run check` runs, then all green, and `openapi.json` and `src/app/api/generated` have no diff after build and generate.

## Implementation Notes

- Built in this session, not by a subagent, so each stage is its own commit with exact paths: note `3ea77841`, C Edit `6be6f1d9`, D Delete `ca704396`, E Add again `d60f90c4`, F texts and comments `677d435f`, matrix audit test `6f397ea2`.
- `openapi.json` and the generated client went into each of C, D and E (not only F), so every commit's contract matches its code; F changed neither.
- The tests commit `33c49ee6` also broke `ErrorCodesTests.Every_Invoice_code_from_Application_is_published_with_its_public_string` (it pins the count of Invoice codes at 3); E updates it to 4 and pins `invoice.estimate_not_approved`. It was missed because the full suite was not run on `33c49ee6`.
- D adds `Remove` to the test double `RacingInvoiceRepository` (a forwarding member only).
- Add again reuses `CreateInvoiceResult` and the controller's 201 mapping (`ToCreatedResult`, shared by both creates).
- `Invoice.Update` builds its items inline (as `Estimate.ApplyItems`); its lambda comment (lines ~305–306) gets the same Windows-only `dotnet format` WHITESPACE claim as lines 148, 208, 209; left as is, CI on Linux decides.
- The `canAddInvoice` doc comment (client) now says T2 takes the Approved-Estimate case; no logic change.
- Matrix audit: the Delete lost-save row (`204` when gone, else `409`) had no test; added in `6f397ea2`.

## Spec Change Log

## Review Triage Log

Layers: blind-hunter, edge-case-hunter, verification-gap (none skipped). Patches in `400849b7` and `cf09dcdc`.

| # | Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Delete of a Pending Invoice on a Completed Job, then Add again refuses with `job.completed_locked` (edge, blind) | maybe-false | defer | `Job.Complete` has no caller outside tests today (Epic 8); "completing a paid Job" suggests the Invoice is Paid first. Settled when Epic 8 defines Complete. |
| 2 | Edit of a Pending Invoice on a Completed Job (edge) | maybe-false | defer | Same as 1: unreachable until Epic 8; grouped in the same deferred entry. |
| 3 | An Edit that loses to a Delete may be a 500 from the Line item FK (edge) | false | reject | New race test (`delete` case) answers `409 resource.changed_elsewhere`; the Version token check fails first. |
| 4 | `CreatedOn` no longer tied to `ApprovedOn` on approval (edge, blind) | low | reject | `AnswerEstimateCommandHandler` passes the same `now` to `Approve` and `CreateFromEstimate`, and the Estimate's and the Provider's time zones are one; enforcing it would add a parameter. |
| 5 | Add again: no race test for a Job canceled, completed or edited before the save (gap) | medium | patch | Added `An_AddAgain_that_loses_the_race_to_a_change_of_the_Job_...` (3 cases). |
| 6 | Edit: no race test for a lost save (gap) | medium | patch | Added `An_EditInvoice_that_loses_the_race_to_another_change_...` (edit, cancel, delete). |
| 7 | Edit and Delete: no test for a missing or text `version` (gap) | medium | patch | Added the two theories, as `EstimateEditDelete` and `EditDelete`. |
| 8 | DELETE remarks: "its Pending or Rejected Estimate can be changed again" (blind) | low | patch | No Estimate status is Pending; now "no longer refused with `estimate.invoiced`" (`cf09dcdc`). |
| 9 | DELETE remarks state `I-0002` as fact (blind) | low | patch | Now "for example". |
| 10 | `invoice.estimate_not_approved` text is odd with no Estimate, and "yet" for a Rejected one (blind) | low | reject | The text is the developer's decision; raised for the BA in the report. |
| 11 | `invoice.not_pending` text vaguer for Generate link; "any more" vs "anymore" (blind) | low | reject | One text everywhere is the developer's decision; spelling raised in the report. |
| 12 | Delete uses `InvoiceError`, Edit `EstimateError`; `IdField` repeated (blind) | low | reject | Mirrors `DeleteEstimate` and `UpdateEstimate`; merging would change shared types. |
| 13 | Add again reads back `job.Invoice!.Id`, a side effect (blind) | low | patch | Keeps the made Invoice and reads `invoice.Id`. |
| 14 | `ExplainLostSaveAsync` assumes the tracker is cleared (blind) | false | reject | The new Add again race test's `edit` case answers `changed_elsewhere`, not `already_exists`, so the Job is read fresh. |
| 15 | An Edit losing to a Delete is 409, not 404 (blind) | low | reject | The client reads again on 409 and gets 404; matches the Estimate edit. |
| 16 | The Delete race test covers two scenarios with a one-case comment (blind) | low | patch | Comment now names both. |
| 17 | PUT remarks leave out the 404 after the save (blind) | low | patch | Added. |
| 18 | `ToCreatedResult` comment says "items" for both creates; the arm comment lost (blind) | low | patch | Rewritten. |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: 0 failed
- `cd src/client && npm run check` -- expected: all green
