---
title: '5.6-T1 Add an invoice from the Invoices list, with Choose job (tests, then build)'
type: 'feature'
created: '2026-12-11'
status: 'done'
route: 'dispatch'
baseline_commit: '5bfd96f5734cd8a368813b6388a7618e4cb2c19f'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story6/design-note-add-an-invoice-from-the-invoices-list.md'
  - '{project-root}/.claude/rules/client.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Add invoice on the Invoices tab is a "Coming soon" toast. Choose job and Add estimate pass `false` for `hasInvoice`, so a Job with an Invoice is offered for an Estimate and Save is refused.

**Approach:** Build the approved Design Note (sections 1–4): the Jobs list gets `hasInvoice`; the form gets a fifth mode `invoiceFromList` (decision A1); both Adds share one check. Failing tests first, then the build, in one pass with no commits.

## Boundaries & Constraints

**Always:**
- Server: `JobListItem`/`JobListItemResponse` get a last required `HasInvoice` (`job.Invoice != null`, same single query, inside isolation, one SQL command). Regenerate `openapi.json` and the client (`npm run api:generate`). No new endpoint, no migration. `POST /api/jobs/{jobId}/invoices` stays the authority.
- `jobsToChoose(items, kind = 'estimate')` uses `canAddEstimate` or `canAddInvoice` with the real `hasInvoice`; `ChooseJob` gets a `kind` input (default 'estimate'); Add estimate passes `hasInvoice` too.
- `NEW_INVOICE_FROM_LIST_URL` = `/more/estimates-and-invoices/new-invoice`; route in `provider-routes.ts` before `more`, title "New invoice", `data: { fullScreen: true, fromList: true, kind: 'invoice' }` (via `kindData`), lazy `DocumentFormPage`.
- `formModeOf` checks `fromList` first, with `kind` 'invoice' giving `invoiceFromList`. One predicate `isFromList(mode)` (true for both) replaces every `=== 'fromList'` test; `kind` is 'invoice' for `invoiceFromList`. Every row of the note's table is covered by a test of the Invoice kind.
- `listOriginOf` default and the back label follow the kind ("‹ Invoices"). Save → `documents.createInvoice(chosenJobId, rows)` → back to origin. Job taken (`isLocked`, `invoice.already_exists`, `invoice.estimate_exists`, `404 resource.not_found`): clear Job, toast "That job can't take an invoice any more. Choose another job.", reopen Choose job, keep items. Bare `404`: save banner with Try again. `openExisting` never runs for an Invoice. Reload on `resource.changed_elsewhere` reads the profile only.
- Draft: `keepChosen(job, items, kind)` and `takeChosen(mark, kind)`; an Estimate and an Invoice draft never meet.
- Tab: Add invoice and Add estimate share one check; `failedAdd` ('estimate' | 'invoice' | none) replaces `jobsFailed`, and Try again re-runs that Add. The form or the no-Job dialog opens only when the open tab is the one where Add was tapped and has not changed since (not even away and back). Try again on the other tab only takes the banner away. Return target `{ label: 'Invoices', url: <list URL with tab and ?q=> }`.
- The Estimate form from the list and from the Job screen are unchanged; their specs pass unchanged. Step B tests fail on assertions, never on compile.

**Never:** Invoice screen/link, Edit, Delete, a server flag `canAddInvoice`, new packages, a feature importing another feature, commits, real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Job has an Invoice | any status; Estimate or not | `hasInvoice` true; not in Choose job (either kind) | N/A |
| Invoice deleted | after DELETE | `hasInvoice` false again | N/A |
| Other Provider | their Invoices | never counted | N/A |
| No eligible Jobs | Add invoice | "No jobs without an estimate or an invoice." / OK, list stays | N/A |
| Read fails | Add invoice | banner + Try again re-runs Add invoice | banner |
| Tab switched | Add tapped, tab changes | no form, no dialog; failure shows banner on the open tab | N/A |
| Save 201 | Job + items | back to Invoices list, new Invoice on top | N/A |
| Job taken | 409/400/404 codes | Job cleared, sheet reopens, items stay | toast |

</frozen-after-approval>

## Code Map

Server (`src/server`):
- `ServiceProvider.Application/Jobs/ListJobs/JobListItem.cs:21-33` -- last param `HasInvoice` + `<param>`; keep id-only `PrintMembers`.
- `ServiceProvider.Infrastructure/Persistence/JobListReader.cs:24-26,45-62` -- `job.Invoice != null` after `job.Estimate != null`; still one SQL command.
- `ServiceProvider.Api/Dto/JobListResponse.cs:35-64` -- `HasInvoice`, one-line `<param>`, `From`.
- Tests: `JobListReaderTests.cs:243-307` (twin the HasEstimate tests; add local `SaveInvoiceAsync` via `DirectInvoiceTestData.CreateAsync`), `JobsControllerTests.List.cs:18,81-125` (`ListItemPropertyNames`; helpers `CreateDirectInvoiceAsync`, `SignUpWithTaxAsync`), ctor calls `JobListResponseTests.cs:26,38`, `ListJobsQueryHandlerTests.cs:49-93`.
- `ServiceProvider.Api/openapi.json` (regenerated by build; commit); `.claude/rules/server.md:165,193`.

Client (`src/client/src/app`):
- `shared/documents/document-form-page/document-form-page.ts` -- mode type 171, `formModeOf` 174-185, `kind` 327, `fromList` tests at 178, 337, 346, 442, 505, 531, 534, 558, 584, 622, 814, 826, 892, 956, 992, 1030, 1160, 1192; save switch 986-997; job-taken branch 1160 (model: `newInvoice` 1125-1155, `invoiceTakenOf` 1483, `isLocked` 1497); `openExisting` 1294. `.html:42` (Job field) and `:146`.
- `shared/documents/document-views.ts:117,120` -- `listOriginOf`, `JOB_TAKEN_MESSAGE` (by kind). `document-draft.service.ts:58-90` + spec.
- `shared/documents/job-choice.ts:19-22`, `choose-job/choose-job.ts:82-85` (no inputs today) + specs; `shared/estimates/estimate-rules.ts` (fix doc comment); `shared/invoices/invoice-rules.ts`.
- `features/estimates-and-invoices/estimates-and-invoices-page/` -- `.ts`: `jobsFailed` 114, `addInvoice` 243, `addEstimate` 252, `checkJobsAndOpen` 266-309 (reads `JobListService.list()`, not `estimates-list.service`), tab guard 285; `.html:10-18,53`; spec: stub test 473, tab-switch tests 533-694, Add estimate tests 1091-1316. `../document-kinds.ts:78` `INVOICE_LIST`.
- `shared/estimates/estimate-urls.ts` -- add `NEW_INVOICE_FROM_LIST_URL` beside its twin (the note's "shared/invoices/" has no URL file). `layout/provider-shell/provider-routes.ts:55-114` (+ `data` type gets `kind`), spec 80-101.
- Twin specs: `features/estimates/estimate-form-page/estimate-form-from-list.spec.ts` (model), `features/invoices/invoice-form.spec.ts`, `invoices.testing.ts`.
- `hasInvoice: false` in `shared/jobs/jobs.testing.ts:27`, `features/jobs/job-groups.spec.ts:27`, `shared/jobs/job-list.service.spec.ts:36-62`. `.claude/rules/client.md:204,226` and others (flow step 6).

## Tasks & Acceptance

**Execution (step B, tests + stubs):**
- [x] Server: `HasInvoice` stub (`false`) and tests per the matrix (any status, deleted, other Provider, one command, property name, DTO mapping) -- fail on assertions.
- [x] Client: regenerate client; stubs (`isFromList`, mode, route, kind params, `NEW_INVOICE_FROM_LIST_URL`); new `invoice-form-from-list.spec.ts` (one test per row of the note's table), Choose job and `jobsToChoose` kind tests, Estimates-tab fix tests, draft kind tests, the four tab-switch tests plus Add invoice and `failedAdd` tests (replace the Coming-soon test), route spec -- fail on assertions.

**Execution (step C, build):**
- [x] Server projection and DTO; rebuild `openapi.json`.
- [x] Client: rule/job-choice/Choose job `kind`, draft `kind`, route + URL, form `invoiceFromList` (`isFromList` everywhere), tab (shared check, `failedAdd`, tab guard), `hasInvoice: false` helpers.

**Acceptance Criteria:**
- Given step B, then every new or changed test compiles and fails on an assertion, and every other test passes.
- Given step C, when the checks run, then format, lint, all tests and builds pass with the step B tests unchanged and the existing Estimate specs unchanged.
- Given Save from the Invoices list, when it succeeds, then the Invoices list shows the new Invoice on top (not the 60 s cached rows).
- Given 200% text at 360 px, then the form and the sheet show nothing cut.

## Implementation Notes

- Steps B and C ran in one pass with no commits, as in 4.14-T1, so there was no separate red run. The agent stubbed first and saw 54 of 360 client tests fail on assertions (none on compile); the server database tests were first run after the build (Docker was down).
- `NEW_INVOICE_FROM_LIST_URL` and a new `INVOICES_LIST_URL` (`/more/estimates-and-invoices?tab=invoices`, the default back target) sit in `shared/estimates/estimate-urls.ts`, next to their twins; the note's "shared/invoices/" has no URL file. `listOriginOf(state, kind)` and `JOB_TAKEN_MESSAGE` (a record by kind) are in `shared/documents/document-views.ts`.
- The tab page has no `estimates-list.service.ts jobs()`: both Adds read `JobListService.list()`. `failedAdd` replaced `jobsFailed`; `retryAdd()` runs the Add that failed.
- `job.invoiced` is also treated as "taken" on the Invoice form (it is in `LOCKED_CODES`, shared with the Estimate form); the Invoice endpoint does not return it today.
- The existing draft-service spec calls changed only by the new `kind` argument; the Estimate form-from-list spec is unchanged.
- Server checks: format and Release build pass; Application, Architecture and Infrastructure tests pass. Two environment-only failures (no `Europe/Kyiv` time zone on this Windows machine): `JobTests.CreatedOn_is_the_day_in_the_Providers_time_zone` (confirmed alone, no Jobs-list code in its path) and `ProvidersControllerTests.Each_Provider_reads_its_own_profile`. Client `npm run check` passes. Not run: `dotnet list package --vulnerable`, `npm audit`, the 360 px / 200% text check.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | blind, verification-gap | DTO and handler tests give HasEstimate and HasInvoice equal values, so a swapped mapping passes | medium | Real: `JobListResponseTests.cs:26,68`, `ListJobsQueryHandlerTests.cs:62,94` use `true, true` and `false, false`. Patch (distinct values). |
| 2 | blind | Rule for "a Job takes a document" is chosen in `jobsToChoose` and again in `ADDS.takes` | low | Real: the note's alternative C names this drift. Patch (use `jobsToChoose` in the page). |
| 3 | blind, edge, verification-gap | "After the form closes with Save" test never saves | low | Real: the title overclaims; the Save half is in the form spec, the re-read half in the page spec. Patch (rename). |
| 4 | verification-gap | Busy guard shared by both Adds tested one button at a time | low | Real, pre-verified. Patch (one test). |
| 5 | blind | Diff (3,278 lines) is far above the 1,000-line PR limit | low | Real. Rejected: the developer chose "Keep full spec" knowing the note's risk 9. |
| 6 | blind | 5.6 layouts cited but not in `layouts/`; 7 versus 10 frames | low | Real and known (the developer supplied them in the session). Rejected: the developer adds the files; the spec says so. |
| 7 | blind, edge | `INVOICES_LIST_URL` hard-codes `?tab=invoices`, and sits in the Estimate URL file against the note | low | Real. `shared/` cannot import the feature's `tabParamOf`, so it is not derived; patched later at the developer's request with a pin test in `document-tabs.spec.ts` (the `?tab=` value is the Invoices tab's own parameter). The location is recorded in Implementation Notes. |
| 8 | blind | `onSaveFailed` comment, `JOB_TAKEN_MESSAGE` comment and the note disagree about `job.invoiced` | low | Real, comments only; the behaviour is the shared locked code list. Rejected: no harm. |
| 9 | blind | Try again on the other tab silently only takes the banner away | false | Decision E1 of the note (con recorded and accepted by the developer); the banner shows on both tabs by the 5.5-T2 decision. |
| 10 | blind, edge | `retryAdd` has `?? 'estimate'` that could open the Estimate form | false | The banner renders only while `failedAdd` is set, and a tap while `checking` is ignored; the fallback is unreachable. |
| 11 | blind, edge | `openExisting` guard still lists modes by name; `estimate.already_exists` on `invoiceFromList` untested and falls to the save banner | false | `POST /api/jobs/{id}/invoices` never returns `estimate.already_exists` (it returns `invoice.already_exists` or `invoice.estimate_exists`), and the Invoice taken test asserts `readJob` is not called. |
| 12 | blind, edge | Route table imports `kindData` and `DocumentKind` from `document-views` (eager) | low | Real but harmless: the shell already loads the generated API client eagerly, and the spec asks for `kindData`. Rejected. |
| 13 | blind | Near-duplicate and fragile tests (two Try again tests, `wait(0)` twice, fixture counts, raw SQL table names) | low | Real, cosmetic. Rejected: no named harm. |
| 14 | blind | Fixture names look real | false | "Dana Pryor", "Owen Talbot" and "Lone Star Home Services" are fixtures already used by `document-card.spec.ts` at the baseline. |
| 15 | blind | Spec file is stale (Code Map line numbers, empty notes, "Coming soon" Problem) | low | Rejected: its fix edits this build's spec; the notes are filled in above. |
| 16 | edge | Jobs list without `hasInvoice` (older server) treats it as no Invoice | false | Required field of one contract, built and shipped together; the generated type forces it. |
| 17 | edge | Spec claims "Estimate specs pass unchanged" but the draft-service spec was edited | low | Rejected: the new `kind` argument forces the call change; the form specs are unchanged. |
| 18 | edge | Add Invoice, cache-bypass after a real Save is inferred | low | Same as 3; patched by the rename. |
| 19 | verification-gap | `[kind]` wiring on `app-choose-job` unobservable while both rules are equal | low | Real, but nothing can fail today; Choose job's own `kind` tests cover the filter. Rejected. |

## Design Notes

The 5.6 layouts (10 frames at 360 px, shared by the developer in the session) are the visual reference; they are now in `layouts/invoice-from-list/` as three boards. They match the note, with "invoice" instead of "estimate" as in 4.14. They show no banner or toast, which the note describes in words. Twin references: `layouts/estimate-from-list/`, `layouts/invoice-form/`.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: pass.
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.
