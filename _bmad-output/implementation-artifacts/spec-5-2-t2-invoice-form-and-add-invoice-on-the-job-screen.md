---
title: '5.2-T2 Invoice form and Add invoice on the Job screen'
type: 'feature'
created: '2026-12-10'
status: 'done'
baseline_commit: 'd6349e3ef2bee0020848c067f61f9cffe573b415'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story2/design-note-invoice-form-and-add-invoice-on-the-job-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider can't make an Invoice from the Job screen: `InvoicePart` draws nothing without an Invoice, and there is no Invoice form. 5.2-T1 already gives `POST /api/jobs/{jobId}/invoices` (`InvoicesClient.createInvoice`). Issue #479.

**Approach:** Follow the approved design note (A2, B2). Move the Estimate form page and its parts to `shared/documents/` under neutral names, add a `kind` (`'estimate' | 'invoice'`, default `'estimate'`), and make the Invoice the page's fifth mode at `/jobs/:jobId/invoices/new`. Job screen: "No invoice yet." + **Add invoice** by `canAddInvoice`; "No estimate." with no button when the Job has an Invoice. Layouts: `layouts/invoice-form/` (approved, commit d6349e3e).

## Boundaries & Constraints

**Always:**
- Renames: `EstimateFormPage`→`DocumentFormPage` (`app-document-form-page`), `EstimateSheet`→`DocumentSheet` (`app-document-sheet`, its `EstimateSheet*` types → `DocumentSheet*`), `EstimateLine`→`DocumentLine`, `EstimateLineItem`→`DocumentLineItem`, `EstimateTotals`/`EstimateTaxLine`→`DocumentTotals`/`DocumentTaxLine`, `estimate-money.ts`→`document-money.ts` (`documentTotals`, `DocumentTaxSettings`, `DocumentMoneyItem`, `DocumentAmounts`, `formatRate`), `estimate-views.ts` form/part exports → `document-views.ts`, `EstimateDraftService`→`DocumentDraftService`, `EstimateComment`→`DocumentComment`. `ChooseJob`, `ChooseJobCard`, `job-choice.ts` move unchanged in name. `estimateEditUrlOf`, `estimateReviseUrlOf` stay in `features/estimates/estimate-views.ts`.
- `shared/` imports nothing from `features/`, specs included. Shared fixtures: `shared/testing/dom.testing.ts` (`text`, `textOfIds`, `accessibleName`), `shared/jobs/jobs.testing.ts` (`jobListItem`, `jobListVisit`), `shared/documents/documents.testing.ts` (document fixtures); `features/jobs/jobs.testing.ts` and `features/estimates/estimates.testing.ts` re-export them so other specs don't change.
- The five Estimate form specs stay in `features/estimates/estimate-form-page/` (they mount `ESTIMATES_ROUTES`); only imports, class names and selectors change, never assertions. Component specs move with their files.
- `kind` is read once from route `data`; Invoice differences live only in: words, open rule, create call, failure branches, where Save goes, tax prompt text, draft key.
- Empty rows (both kinds): two `.empty-row`, `aria-hidden`, each an empty circle, "Item", "$0.00 × 0", "$0.00" right. **Replaced by BUG-016 (#512, 10 Dec 2026):** the circle and the "$0.00" on the right are gone; each row shows only "Item" over "$0.00 × 0", as in Story 4.1 AC5.
- Sheet by kind: invoice heading "Invoice" before Save with "Number and date after Save · Due on receipt"; saved "Invoice I-0001" and "Created MM/DD/YYYY · Due on receipt"; limit "An invoice can have up to 20 items.". Estimate unchanged.
- `canAddInvoice(status, hasEstimate, hasInvoice)` in `shared/invoices/invoice-rules.ts`: Active, no Estimate, no Invoice. `canAddEstimate(status, hasEstimate, hasInvoice)` also needs no Invoice; list callers pass `false` (no `hasInvoice` in `JobListItemResponse`).
- Toasts `ToastService.show(ERROR_MESSAGES[code], { icon: false })` after leaving, as the Estimate form's `Job_invoiced`.
- Commits (decided 10 Dec 2026 by the developer, option a): (1) move and rename, no behaviour change, all tests green; (2) failing tests against the new names, with stubs; (3) the build. Full spec kept despite its size (developer, 10 Dec 2026).

**Never:** server or `openapi.json` changes; `hasInvoice` in the Jobs list (deferred to 5.6, add a `deferred-work.md` entry); the Invoice screen (5.3-T2), Edit/Delete of an Invoice; a tax line on the empty form; an ESLint rule change.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Job, nothing yet | Active, no Estimate, no Invoice | "No estimate yet." + Add estimate; "No invoice yet." + Add invoice → `invoices/new` | N/A |
| Job, Estimate Pending/Rejected | estimate set | Invoice part "No invoice yet.", no button | N/A |
| Job, Invoice only | invoice set, no estimate | Invoice row; Estimate part "No estimate.", no button | N/A |
| Canceled/Completed, none | not Active | "No invoice yet.", no button | N/A |
| Open form, Job can't take one | stale or direct URL | back to the Job (replace), no sheet | load error + Try again on failed read |
| Save | ≥1 row | one POST `{ items }`; 201 → `invoices/{id}` replacing the form, "‹ Job" | double tap sends once |
| Taxable, rate 0 | Save | "Set up tax rate", "This invoice has taxable items, but your tax rate isn't set up yet."; Go to Settings keeps rows, "‹ Invoice" | `estimate.tax_rate_required` opens it too |
| Refused | `job.locked` / `job.completed_locked` / 404 | back to the Job, no banner | — |
| Refused | `invoice.estimate_exists` / `invoice.already_exists` | back to the Job + toast, no icon | — |
| Refused | other `estimate.*` on items / changed_elsewhere / network | refused banner / conflict banner with Reload / save banner with Try again | Reload re-checks `canAddInvoice` |
| Close | Cancel, "‹ Job", Back | with rows "Discard changes?"; none: closes | picker open: Back closes it first |

</frozen-after-approval>

## Code Map

- `features/estimates/estimate-form-page/estimate-form-page.ts` -- modes L260-276; load `rxResource` L366; `awayTargetOf` L1289 (`canAddEstimate` L1290); save L852-912 (create L880, `openEstimate` L1223); `onSaveFailed` L1031-1090 (`LOCKED_CODES` L106, `Job_invoiced` toast L1068); `TAX_PROMPT` L116; `goToSettings` L815-844; `restoreDraft` L556; header back L522. `.html` banners L3-36, sheet L74-98, tax prompt L133-141, choose job L145.
- `features/estimates/estimate.service.ts` -- create L28, update L33, revise L45, delete L54, get L59, generateLink L66, job L71, profile L76. Form calls move to `shared/documents/document-form.service.ts` (+ `createInvoice`); EstimatePage keeps get/delete/generateLink.
- `features/estimates/estimate-views.ts` -- form/part exports move (`EstimateLineItem`, `QUANTITY_MAX_MESSAGE`, `lineItemOf`, `isRowOf`, `requestItemsOf`, `sameItems`, `newRowId`, `ESTIMATE_LOAD_ERROR_MESSAGE`, `ESTIMATE_DELETE_ERROR_MESSAGE`, `CUSTOMER_AFTER_JOB_TEXT`, `JOB_TAKEN_MESSAGE`, `listOriginOf`, `estimateUrlOf`, `REVISE_DATA_KEY`).
- `features/estimates/estimate-sheet/` -- heading L176-182, `EMPTY_ROWS` L65, empty rows `.html` L85-90, `.scss` L218.
- Importers to update: `estimate-page/estimate-page.ts`, `customer-estimate-page/customer-estimate-page.ts`, `estimates.routes.ts`, `layout/provider-shell/provider-shell.ts` L12/L58, `provider-routes.ts` L112, `provider-routes.spec.ts` L1/L100; specs using the selectors (`estimate-page*.spec.ts`, `customer-estimate-page.spec.ts`, `estimate-form-*.spec.ts`).
- `features/jobs/estimate-part/`, `invoice-part/` -- add `invoiced` / `canAdd`+`add`; `job-page/job-page.html` L89-98, `job-page.ts` L209, `addEstimate` L638.
- `canAddEstimate` callers: `job-page.html:92`, `job-choice.ts:21`, form L1290, `estimates-and-invoices-page.ts:233`.
- `features/invoices/invoices.routes.ts` -- add `new` before `:id`.
- `api/error-messages.ts` -- `Invoice_estimate_exists` L181, `Invoice_already_exists` L182 (texts exist). `api-client.ts`: `createInvoice(jobId, CreateInvoiceRequest)` L2157.
- Specs to model: `features/jobs/job-page/job-page-invoice.spec.ts`, `job-page-estimate.spec.ts`, `estimate-form-page.spec.ts` (mounts `ESTIMATES_ROUTES` L144).

## Tasks & Acceptance

**Execution:**
- [x] Commit 1 -- `git mv` to `shared/documents/` and rename per Always; shared fixtures; update importers and `client.md` (`shared/documents/` business folder holding a routed page) -- no behaviour change; `npm run check` green.
- [x] Commit 2 -- failing specs: `features/invoices/invoice-form.spec.ts` (mounts `INVOICES_ROUTES`; layout order, empty rows, items, Save, tax prompt, failures, close), `job-page-invoice.spec.ts`, `invoice-part.spec.ts`, `estimate-part.spec.ts`, `invoice-rules.spec.ts`, `estimate-rules.spec.ts`, `document-sheet.spec.ts` (kind words, empty rows); stubs so they compile.
- [x] Commit 3 -- `invoice-rules.ts`, `estimate-rules.ts`, parts, job page `addInvoice`, sheet `kind` and empty rows, form invoice mode, `document-form.service.ts` `createInvoice`, draft key by kind, `invoices.routes.ts` `new` (title "New invoice", `data: { fullScreen: true, kind: 'invoice' }`), `deferred-work.md` entry.

**Acceptance Criteria:**
- Given the Estimate form specs, when run after commits 1 and 3, then every assertion passes unchanged.
- Given the screens at 360 px and 200% text, then they match `layouts/invoice-form/` and `estimate_new_empty_360`.

## Implementation Notes

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap | New Estimate form's `canAddEstimate` with `!!job.invoice` (open and Reload) has no form-level test | medium | Pre-verified: no Estimate form spec uses a Job with `invoice`; dropping the argument would fail nothing | patch |
| 2 | edge-case, blind | Invoice form shows "An estimate can have up to 20 items." when the server refuses `estimate.too_many_items` | low | Real, but the form never sends more than 20 rows (sheet blocks it), and the design note accepts the Estimate texts (risk 4); fix adds a branch | rejected |
| 3 | edge-case, blind | A bare 404 (no problem body) on Invoice Save goes back to the Job and drops the rows | low | `isNotFound` is true for a `SwaggerException` 404 (`api-errors.ts:8-15`); the from-list branch checks `code === resource.not_found` for this reason; direct correction | patch |
| 4 | edge-case | Invoice refusal whose navigation to the Job fails leaves the form with no banner | low | Same pattern as the existing Estimate `job.locked` branch; a failed navigation to the Job is not shown reachable; fix adds a branch | rejected |
| 5 | edge-case (claim) | Estimate form spec assertions were edited (selectors in `expect`, stub swapped) | false | The frozen Always allows "imports, class names and selectors" to change; no expected value changed | rejected |
| 6 | blind | Invoice limit tied to `ESTIMATE_ITEMS_MAX` with nothing keeping it in sync; message written in the client | false | 5.2-T1 decision A: the server uses one `EstimateRules.MaxItems` for both documents, so they cannot drift; the note is sheet text, not an API error | rejected |
| 7 | blind | Matrix row "Estimate Pending/Rejected → no Add invoice" untested on the Job screen | false | `job-page-invoice.spec.ts` `it.each([Draft, NotApproved])` "a Job with an Estimate (%s) shows 'No invoice yet.' with no Add invoice" | rejected |
| 8 | blind | `client.md` lines still describe only the Estimate form (full screen route, return target, overlay history, api-limits) | low | Real stale lines; fix edits a rules file | defer (CLAUDE.md flow step 6 updates the rules) |
| 9 | blind | Leftover Estimate wording in shared doc comments ("an `DocumentLine`", "the Estimate sheet holds it", "The new Estimate form: the empty rows") | low | Real; comment-only direct corrections | patch |
| 10 | blind | `TAX_PROMPTS` repeats heading and action for both kinds | low | Two literal strings; no named caller that diverges; restructuring fix | rejected |
| 11 | blind | Spec not committed, logs empty | false | The spec is committed with the review result; fixing it edits this build's spec | rejected |
| 12 | blind | `deferred-work.md` entry cites "decision D1", not in the spec | false | The design note's section 3 names it "Option D1" (Choose job); traceable | rejected |
| 13 | blind | Reload re-check and opening on a Job with an Invoice untested on the Invoice form | false | `invoice-form.spec.ts` opening loop has "a Job with an Invoice"; L701-706 Reload "now has an Estimate" / "now has an Invoice" | rejected |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests, build pass.
- `cd src/client && npm audit --audit-level=high` -- expected: no high findings.
