---
title: '4.5-T1 One Estimate per Job: the Estimate row and no Estimate after the Invoice'
type: 'feature'
created: '2026-12-04'
status: 'done'
route: 'dispatch'
baseline_commit: '7073b692a042eb987a8ff368c30361465aa09cb0'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story5/design-note-one-estimate-per-job.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The server lets a Job that already has an Invoice get an Estimate. The Job screen shows **Add estimate** from `status === Active` alone, so it has no single rule that Epic 5 can extend for Invoices (issue #407).

**Approach:** Follow the approved design note. Add the `IJobInvoiceReader` port, answered false until Epic 5. The create endpoint refuses a Job with an Invoice with `estimate.invoice_exists` on `jobId`. One client helper, `canAddEstimate(job)`, drives **Add estimate** and the form's check when it opens. `JobResponse` does not change. Tests first.

## Boundaries & Constraints

**Always:**
- **Create check order:** `404`, `job.locked`, `job.completed_locked`, `409 estimate.already_exists`, then **new** `400 validation.failed` with `estimate.invoice_exists` on `jobId`, then the item, count and tax checks. On the new error nothing is saved and no number is used.
- `IJobInvoiceReader.HasInvoiceAsync(jobId, ct)` is called only after the Job has been read through the isolation filter. `NoJobInvoiceReader` returns false, and its comment names Epic 5.
- **Publishing:** `estimate.invoice_exists` goes in `ErrorCodes` and in the create endpoint's remarks. Then `openapi.json` (Release build), the regenerated client, and the text "This job already has an invoice." in `error-messages.ts`.
- **The client helper:** `canAddEstimate(job)` = `job.status === Active && !job.estimate`. Its comment says Epic 5 adds `&& !job.invoice`.
- **The new Estimate form:** treats `estimate.invoice_exists` on `jobId` like `job.locked` (no banner, back to the Job). Its check when it opens keeps its order: not Active → Job; has an Estimate → open it; `!canAddEstimate` → Job; otherwise the form.
- **Estimate statuses:** the chip colours stay as built in 4.1-T2, so Canceled stays danger.

**Never:**
- No `canAddEstimate` on `JobResponse` or `JobListResponse`, no `hasInvoice` field, no migration, no Invoice entity.
- No change to the row's layout or CSS (it is already 64 px, `--spacing-row-min-height`), to `ESTIMATE_STATUSES`, or to the Estimate screen, its link or the lists.
- Do not stage, commit or push. The developer makes both commits.

**Decisions:**
- **Tests first (design note):** write the failing tests, with only the stubs they need to compile. Run them to show they fail, then HALT so the developer can commit (a). Then write the code for commit (b).
- **The Invoice source:** the port, not a property on `Job`, so tests can make it true. **Add estimate:** worked out in the client, not sent as a flag. **Chip:** stays as built (developer decisions, 2026-12-04).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Invoice | Active Job, no Estimate, `HasInvoice` true | `400`, `estimate.invoice_exists` on `jobId` | nothing saved, number unused |
| Order: lock | Canceled Job + `HasInvoice` true | `job.locked` | invoice not checked |
| Order: existing | Job with an Estimate + `HasInvoice` true | `409 estimate.already_exists` | N/A |
| Order: items | `HasInvoice` true + no items | `estimate.invoice_exists` only | N/A |
| Default | no stub | `NoJobInvoiceReader`: create works as before | N/A |
| Helper | Active/no Estimate; Active + Estimate; Canceled; Completed | true; false; false; false | N/A |
| Part: empty | no Estimate, helper true | "No estimate yet." + **Add estimate** | N/A |
| Part: row | Estimate E-0001, 2026-11-20, 187.43, Approved | "Estimate E-0001", "Created 11/20/2026", "$187.43", Approved chip, ›, no **Add estimate** | N/A |
| Part: locked | no Estimate, Canceled or Completed | "No estimate yet.", no **Add estimate** | N/A |
| Row tap | tap | Estimate screen with "‹ Job" | N/A |
| Form | Save answers `estimate.invoice_exists` on `jobId` | no banner, back to the Job | N/A |
| After delete | Job read again with no Estimate, Active | the empty part with **Add estimate** | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Jobs/IJobInvoiceReader.cs` (new) -- the port: `Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken)`.
- `src/server/ServiceProvider.Infrastructure/Persistence/NoJobInvoiceReader.cs` (new) -- returns false. Register it in `Infrastructure/DependencyInjection.cs` next to `IJobRepository` (line ~74, `AddScoped`).
- `src/server/ServiceProvider.Application/Estimates/EstimateErrorCodes.cs` -- `InvoiceExists = "estimate.invoice_exists"`.
- `src/server/ServiceProvider.Application/Estimates/CreateEstimate/CreateEstimateCommandHandler.cs` -- inject the port. After `job.Estimate is not null`, return `Invalid([new EstimateError(EstimateErrorCodes.InvoiceExists, EstimateValidator.JobIdField)])`. Update the `<summary>` order list.
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs` -- `EstimateInvoiceExists` next to `EstimateAlreadyExists` (line ~269). `ErrorCodes.All` feeds the OpenAPI enums.
- `src/server/ServiceProvider.Api/Controllers/EstimatesController.cs` -- the remarks on `PostAsync` (line 30): add the new check after `estimate.already_exists`.
- `src/client/src/app/shared/estimates/estimate-rules.ts` (new, with `.spec.ts`) -- `canAddEstimate(job: JobResponse): boolean`. `shared/estimates/` already holds the Estimate status registry, and both features use it.
- `src/client/src/app/features/jobs/job-page/job-page.html` (line 92) and `job-page.ts` (line 203, `activeStatus`) -- `[canAdd]="canAddEstimate(j)"`. Remove `activeStatus` if nothing else uses it.
- `src/client/src/app/features/estimates/estimate-form-page/estimate-form-page.ts` -- `LOCKED_CODES` (line 63) adds `ApiFieldErrorCode.Estimate_invoice_exists`. `awayTargetOf` (line ~460) uses the helper after the Estimate check. Update the doc comments (lines ~88 and ~468).
- `src/client/src/app/api/error-messages.ts` -- the text, next to `Estimate_already_exists` (line ~159). Regenerate with `npm run api:generate`.
- **Tests:**
  - `tests/ServiceProvider.Application.Tests/Estimates/CreateEstimate/CreateEstimateCommandHandlerTests.cs` -- add `Substitute.For<IJobInvoiceReader>()` to the constructor at line ~58;
  - `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.Estimates.cs` -- replace the port through the `ApiFactory` `configureServices` (`AddSingleton<IJobInvoiceReader>`), next to `A_locked_Job_returns_400...` (line 473) and `The_lock_is_answered_before...` (line 490);
  - `Api.Tests/Errors/ErrorCodesTests.cs`;
  - `features/jobs/estimate-part/estimate-part.spec.ts` -- an Approved row with $187.43 and ›;
  - `features/jobs/job-page/job-page-estimate.spec.ts`;
  - `features/estimates/estimate-form-page/estimate-form-page.spec.ts` -- next to the `job.locked` and `already_exists` cases (line ~516);
  - `api/error-messages.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] Tests in the Code Map -- a failing test for every matrix row, the published code and its text; only the compile stubs (empty port, code constant) -- tests first; HALT for commit (a)
- [x] `IJobInvoiceReader.cs`, `NoJobInvoiceReader.cs`, DI -- the port and its stand-in
- [x] `EstimateErrorCodes.cs`, `CreateEstimateCommandHandler.cs` -- the invoice check, in order
- [x] `ErrorCodes.cs`, `EstimatesController.cs` remarks, `openapi.json` (Release build), `npm run api:generate`, `error-messages.ts` -- publish the code
- [x] `estimate-rules.ts`, `job-page.html`/`.ts`, `estimate-form-page.ts` -- the helper and where it is used

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release`, `dotnet test -c Release` and `npm run check` run, then all pass, and `openapi.json` and `src/app/api/generated` show no new diff after regeneration.
- Given `openapi.json`, then `JobResponse` is unchanged and `estimate.invoice_exists` is in the error code enums.

## Implementation Notes

- The developer committed the test files alone as commit (a) (`8d2b5ece`). The compile stubs and `NoJobInvoiceReader` with its DI registration go into commit (b) with the code.
- The Api tests swap the port through `ApiFactory` `configureServices` with a settable fake that records the Jobs it was asked about. The handler tests stub it with NSubstitute.
- The form's check when it opens: not Active → Job; has an Estimate → open it; `!canAddEstimate` → Job. The last branch can't be reached until Epic 5 adds `invoice`.
- Known red that this change didn't cause: the Release build stops on CA2027 in `PasswordChangedEmailQaTests.cs:362` (unchanged since 1.4-T3), so the tests ran with `-p:WarningsNotAsErrors=CA2027`. `npm audit` reports `cross-spawn` and `minimatch`, with the lock file unchanged.
- The 64 px row height and the views at 360 px and 200% text stay manual checks: the test DOM doesn't apply the design tokens.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| An Invoice created between `HasInvoiceAsync` and the save lets an Estimate through, with no constraint behind it (edge, blind) | low | defer | No Invoice can be created until Epic 5, so it can't happen today. Epic 5 has to decide whether the Invoice side needs its own guard. Recorded in deferred-work. |
| The `ChangedElsewhere` path doesn't re-check the Invoice (edge) | false | rejected | Nothing creates Invoices before Epic 5, so a lost save can't be caused by one. |
| On `invoice_exists` the form drops the items and the Job offers **Add estimate** again (edge) | false | rejected | `NoJobInvoiceReader` never answers true, so the server never sends the code today. Epic 5 adds `!invoice` to the helper (deferred-work entry). |
| Design note decision 6 promises a 64 px row-height test, and none exists (blind) | low | rejected | jsdom doesn't apply the design tokens. The row already uses `--spacing-row-min-height` (64px), and the spec makes it a manual check. |
| No deferred-work entry for the Epic 5 follow-ups that design note risks 2 and 6 mention (blind) | medium | defer | `deferred-work.md` has no Invoice entry. Without one, Epic 5 could miss updating `canAddEstimate` and replacing `NoJobInvoiceReader`. Entry added. |
| The `awayTargetOf` branch for a refused Job can't be reached and has no test (blind) | low | rejected | Known and recorded in Implementation Notes. A test would need to mock the helper for a case Epic 5 will cover with real data. |
| `!== Active` changes behaviour for future statuses with no test (blind) | false | rejected | `JobStatus` has exactly Active, Completed and Canceled (`CK_Jobs_Status`), so the two conditions are the same. |
| The new error-text test is redundant with the `it.each` (blind) | false | rejected | The `it.each` only checks that `errorMessageFor` returns the map's own value. The new test pins the literal wording. |
| Long JSDoc line in `job-page.ts`; a short rewrapped line in the handler summary (blind) | low | patch | The `job-page.ts` comment line is about 170 characters against about 120 around it. Rewrap both by hand; Prettier doesn't wrap comments. |
| BOM and no final newline in the new C# files (blind) | false | rejected | The repo's C# files start with a BOM (for example `ErrorCodes.cs`), and `dotnet format --verify-no-changes` passes. |
| Handler test doesn't assert the cancellation token is passed (blind) | low | rejected | Same `Arg.Any<CancellationToken>()` pattern as the neighbouring tests, and no failure was named. |
| No proof that the Api fake's swap is live when `HasInvoice` is false (blind) | false | rejected | The true case asserts `invoices.Asked == [jobId]`, which only the swapped fake records. |
| The spec and the context change aren't in the diff (blind) | false | rejected | They were left out of the review diff on purpose. The developer decides what goes into the commits. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: succeeds
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker needed; the `Europe/Kyiv` tests were already red on the baseline)
- `cd src/client && npm run api:generate && npm run check` -- expected: passes

**Manual checks:**
- The Job screen at 360 px and at 200% text: the row matches mockup 2, and **Add estimate** shows only on an Active Job with no Estimate.
