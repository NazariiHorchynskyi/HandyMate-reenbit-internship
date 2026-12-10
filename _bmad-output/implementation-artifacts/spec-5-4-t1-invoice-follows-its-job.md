---
title: '5.4-T1 The Invoice follows its Job: cancel, back to Active, Paid locked'
type: 'feature'
created: '2026-12-10'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'c58c60f207911fec8e8f036a84d29bde9d463fba'
context:
  - '{project-root}/docs/design/epic5/story4/design-note-invoice-follows-its-job.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Cancel job and Move to Active leave the Job's Invoice as it was, so a canceled Job's bill stays payable from a working link; the Estimate screen still offers Edit and Revise while the Job has an Invoice. The failing tests are committed (`45b9bb33` server, `c58c60f2` `hasInvoice` contract and client).

**Approach:** As the approved Design Note 5.4-T1: `Invoice.Cancel()` and `Invoice.Reactivate()` (the Estimate's twins) called from `Job.CarryStatusToDocuments`; `EstimateReader` reads `HasInvoice` for real; the Estimate screen hides Edit and Revise and shows the grey line when `hasInvoice` and the Estimate is Pending or Rejected.

## Boundaries & Constraints

**Always:** Make the committed tests pass without changing what they expect. Two commits: C = the cascade (Domain and its comments); D = the Estimate screen (reader and client). Run the server and client tests after each commit. `LinkExpiresAt` is cleared on Cancel and on Move to Active; the token and number stay. A Paid Invoice is never changed by the cascade. `HasInvoice` is read through the Job's and Invoice's isolation filter in the same query. Generate link and Copy link stay on an invoiced Draft.

**Never:** No migration, no new package, no new endpoint, no push. No edit of BA/QA docs. `.claude/rules/` lines go in their own last commit by exact path, not in C or D. The three tests that pass at once stay as they are. No change to the Customer's page.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Cancel job | Pending or Rejected Invoice | Canceled, `LinkExpiresAt` null, token and number kept, Invoice `Version` + 1, one save with the Job | a lost race on the Invoice → the whole cancel loses, Job stays Active |
| Cancel job | Paid or Canceled Invoice | Invoice unchanged | N/A |
| Move to Active | Canceled Invoice | Pending, `LinkExpiresAt` null, `Version` + 1; Generate link gives the same token for 7 days | N/A |
| Refused change / Complete | any | Invoice unchanged | N/A |
| Estimate screen | `hasInvoice`, Draft or NotApproved | grey line "To change this estimate, delete the invoice first." between the header and the chip; no Edit, no Revise; link controls stay | N/A |
| Estimate screen | no Invoice, or Approved/Canceled | no line; Edit/Revise as before | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Invoices/Invoice.cs` -- replace the two stubs (`_ = Status;`) with the real bodies, mirroring `Estimate.Cancel` / `Estimate.Reactivate` (Estimate.cs ~L328–371); keep them `public` (Domain tests call them); doc comments already state the rules. Cancel: return for Paid or Canceled; else Status Canceled, `LinkExpiresAt = null`, `Version++`. Reactivate: only Canceled → Pending, `LinkExpiresAt = null`, `Version++`.
- `src/server/ServiceProvider.Domain/Jobs/Job.cs` -- `CarryStatusToDocuments` (~L383): `Invoice?.Cancel()` after `Estimate?.Cancel()`, `Invoice?.Reactivate()` after `Estimate?.Reactivate()`; Completed leaves both. Update the method comment ("Story 5.4 adds the Invoice here…" → done) and the `Cancel`/`MoveToActive`/`Complete`/`Invoice` property doc comments.
- `src/server/ServiceProvider.Domain/Invoices/InvoiceStatus.cs` -- `Canceled` doc says "(Story 5.4)" already; check, keep one line.
- `src/server/ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- `FindAsync` already includes the Invoice (L134–135); comments only if they say the Invoice stays Pending.
- `src/server/ServiceProvider.Infrastructure/Persistence/EstimateReader.cs` -- in the projection (~L30–60) add `HasInvoice = dbContext.Invoices.Any(invoice => invoice.JobId == estimate.JobId)`; pass `row.HasInvoice` instead of the stub `HasInvoice: false` (~L106).
- `src/client/src/app/features/estimates/estimate-page/estimate-page.ts` -- view: `invoiced = hasInvoice && (Draft || NotApproved)`; template: `<p class="invoiced">To change this estimate, delete the invoice first.</p>` before `.status` (after the banner); header Edit only when Draft and not `hasInvoice`; footer gets `[canRevise]="!v.invoiced"` (or equivalent); class doc comment. `estimate-page.scss`: `.invoiced` in `var(--color-ink-secondary)`, body size, `margin-block-end: var(--spacing-3)`.
- `src/client/src/app/features/estimates/estimate-footer/estimate-footer.ts` -- new input (default true) so NotApproved shows Revise only when allowed; nothing else.
- Do not change: committed tests, generated client, `openapi.json` (no contract change beyond `c58c60f2`), `customer-estimate-page`.

## Tasks & Acceptance

**Execution:**
- [x] `Invoice.cs`, `Job.cs` (+ comments in `InvoiceStatus.cs`, `JobRepository.cs` if stale) -- the cascade -- commit C, then server tests
- [x] `EstimateReader.cs`, `estimate-page.ts`/`.scss`, `estimate-footer.ts` -- the Estimate screen -- commit D, then server and client tests
- [x] `.claude/rules/server.md`, `.claude/rules/client.md` -- one line each (Invoice Cancel/Reactivate and the cascade; the Estimate screen's invoiced line) -- own last commit by exact path

**Acceptance Criteria:**
- Given commits C and D, when `dotnet test ServiceProvider.slnx` runs, then 0 failed (11 skipped as before).
- Given commit D, when `npm run check` runs, then format, lint, all tests and the build pass.
- Given `npm run api:generate` and the Release build, then `openapi.json` and `src/app/api/generated` have no content diff.

## Implementation Notes

- Built in this session, not by a subagent, so the commits keep exact paths: C `b3c88c34` (the cascade), D `9af3cca5` (the Estimate screen).
- C also updates the 5.1-T1 Domain test `A_Job_with_a_Draft_Estimate_and_a_Pending_Invoice_after_Cancel_and_Move_to_Active_…`: the Invoice's version is now 2 after Cancel and Move to Active (it pinned the old "stays Pending" behaviour).
- `Invoice.Cancel` and `Reactivate` stay `public`: the committed Domain tests call them directly.
- `EstimateFooter` got `canRevise` (default true); the page passes `!v.invoiced`. The grey line uses the `load-error` grey (`--color-ink-secondary`), body text, above the chip. No mockups exist for 5.4.
- The `.claude/rules/` lines are the task's own last commit, after bmad-review and its fixes, by exact path.
- The three tests that passed at once (Paid API, Invoice row, Approved/Canceled with no line) are unchanged.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | verification-gap | No verification gaps found | false | Nothing filed |
| 2 | edge-case | `IJobRepository.FindAsync` contract names only the Estimate; dropping the Invoice Include would silently skip the cascade | low | Real: the doc predates 5.4. Patch: the contract names the Invoice (`114e280d`) |
| 3 | edge-case + blind | `JobRepository.FindAsync` comment says the Invoice is loaded only for delete | low | Same root as 2. Patch (`114e280d`); the Api tests run Cancel and Move to Active through `FindAsync` and SQL Server |
| 4 | blind | `Invoice.Cancel`/`Reactivate` are `public`, the Estimate's are `internal` | low | Real inconsistency; the committed Domain tests call them directly and Domain has no `InternalsVisibleTo`; recorded in Implementation Notes. Rejected: fix adds an assembly attribute and changes committed tests |
| 5 | blind | `EstimatePage` works out the invoiced rule twice (view and header Edit) | low | Real drift risk. Patch: Edit reads `view().invoiced` (`114e280d`) |
| 6 | blind | "Job has an Invoice" is queried in `EstimateReader` and `EstimateRepository.JobHasInvoiceAsync` | low | Real; two one-line expressions. Patch: cross-reference comment (`114e280d`) |
| 7 | blind | `EstimateFooter.canRevise` has no footer spec | low | Covered through `estimate-page.spec.ts` (Rejected with an Invoice: no Revise, line shown); the footer has no spec of its own (5.3-T2 triage #10). Rejected |
| 8 | blind | The Paid guard comment says "not a path in use" | low | Overclaims for Epic 8. Patch: reworded (`114e280d`) |
| 9 | blind | The grey line text is inline in the template | low | Direct correction. Patch: `INVOICED_MESSAGE` constant (`114e280d`) |
| 10 | blind | No test of the Customer's page for a canceled or reactivated Invoice token | false | No Customer Invoice page or public Invoice endpoint exists yet (5.9); the Provider read is covered (`link` null after Cancel and Move to Active) |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: 0 failed
- `cd src/client && npm run check` -- expected: all green
