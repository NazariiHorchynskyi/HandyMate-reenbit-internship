---
title: '5.7/5.8-T2 Edit, Delete and Add invoice again on the Invoice screen and form'
type: 'feature'
created: '2026-12-10'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '07b62c9c'
context:
  - '{project-root}/docs/design/epic5/story7/design-note-edit-delete-and-add-again-on-the-invoice-screen-and-form.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Pending Invoice can't be edited or deleted from the app, and a Job whose Invoice was deleted can't get it back from its Approved Estimate. The failing tests are committed (`07b62c9c`).

**Approach:** As the approved Design Note 5.7/5.8-T2: first collect the shared document form's five modes into one `Record<FormMode, ModeSpec>` with no behaviour change, then add the `editInvoice` mode (route `:id/edit`, Delete, back by the return target), `canAddInvoice` with an Approved Estimate, and Add invoice again on the Job screen (`from-estimate`, called by the Job page, not by InvoicePart); the 5.3-T2 stub goes.

**Decisions (developer, 10 Dec 2026):** tests and code now; layouts are approved by the BA tomorrow and any change comes as separate commits. Commits by exact paths, no push.

## Boundaries & Constraints

**Always:** The refactor commit changes only the form (Nazarii's file); the five Estimate form specs and `invoice-form.spec.ts` pass unchanged. Tests after each stage. `.claude/rules/client.md` in its own last commit.

**Never:** No server change, no `api:generate` diff, no BA/QA doc edit, no push.

</frozen-after-approval>

## Code Map

- `shared/documents/document-form-page/document-form-page.ts` + `.html` -- `MODES: Record<FormMode, ModeSpec>`, `modeRefusalOf` switch; `editInvoice` (reads `getInvoice`, Pending, `updateInvoice`, `deleteInvoice`, Delete dialog words by kind).
- `shared/documents/document-form.service.ts` -- `getInvoice`, `updateInvoice`, `deleteInvoice` (here, not in `features/invoices/invoice.service.ts`: `shared/` never imports a feature).
- `features/jobs/job.service.ts` -- `addInvoiceFromEstimate` (`InvoicesClient.createInvoiceFromEstimate`; features don't import each other).
- `shared/invoices/invoice-rules.ts` -- `canAddInvoice(…, estimateStatus?)`.
- `features/jobs/job-page/job-page.ts` + `.html` -- Add invoice: `invoices/new` or `from-estimate`.
- `features/invoices/invoices.routes.ts` -- `:id/edit` loads the form; `invoice-edit-page/` deleted.

## Implementation Notes

- Commits: refactor `fc838911`; services `612e51af`; Add invoice again `eb1fcdf9`; Edit invoice mode `bd028d35`; route and stub removal `532b0d65`; review fixes `e6282644`, `0892d7c5`, `e3d848a7`.
- The refactor first awaited the mode's refusal handler for every failure; that extra `await` broke 19 banner tests (timing), so `modeRefusalOf` returns the answer to run or `null` synchronously.
- `invoice-page.spec.ts`: the Edit test no longer checks that the stub page shows (the real form needs providers that spec does not give); `invoice-edit-form.spec.ts` `openEdit` covers that Edit reaches the form.
- Add invoice again: a refusal of `from-estimate` (`400`, `409`, `404`) reads the Job again with no banner; no signal or a `500` shows the Job screen's "Couldn't save…" with Try again, as Cancel job.

## Review Triage Log

Layers: adversarial, edge-case-hunter, verification-gap (none skipped). Patches in `e6282644`, `0892d7c5`, `e3d848a7`.

| # | Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- | --- |
| 1 | A second Add invoice tap after `from-estimate` answers and before the navigation ends sends again (edge, adversarial) | real | patch | `actionSaving` now stays until the Invoice opens (`e6282644`). |
| 2 | `addInvoice` relies on `canAdd` alone (edge) | low | patch | It checks `canAddInvoice` itself (`e6282644`). |
| 3 | Estimate-only comments and names in the now-shared code; `onModeRefusal` name (adversarial) | low | patch | `0892d7c5`. |
| 4 | Invoice screen comments still call Edit a stub (adversarial) | low | patch | `0892d7c5`. |
| 5 | No test: Cancel/Save from the Invoices list keep "‹ Invoices"; 404 on PUT; 404 on open (verification-gap) | medium | patch | Four tests in `e3d848a7`. |
| 6 | The URL check dropped from `invoice-page.spec.ts` (edge, adversarial) | false | reject | `openEdit` asserts `url() === EDIT_URL` after tapping the screen's Edit. |
| 7 | No message when `from-estimate` fails with no signal (adversarial) | real | patch | Developer: as Cancel job and Move to Active, "Couldn't save…" with Try again; refusals still read the Job again. |
| 8 | No busy look on Add invoice while `from-estimate` runs (adversarial) | low | defer | InvoicePart has no busy input; same as Add estimate today. |
| 9 | "‹ Job" on the Edit invoice form closes to the Invoice screen (adversarial) | false | reject | As the layout `invoice_edit_form` and the Estimate edit form. |
| 10 | Calls not in `invoice.service.ts` as the note says (adversarial) | real | report | Import rules force it; the developer decides on a note amendment. |
| 11 | `customerComment` cast for an Invoice; kind ternaries outside ModeSpec (adversarial) | low | defer | Settled when 5.11 Revise invoice adds a second Invoice mode with a comment. |
| 12 | Estimate and Invoice statuses in one union (adversarial) | false | reject | Both enums are strings with no shared value. |
| 13 | Tab title "Edit invoice" vs header "Invoice I-0001" (adversarial) | false | reject | Same as the Estimate edit route. |
| 14 | Rules doc and owners (adversarial) | — | report | Rules doc is the last commit; telling the owners is the developer's step. |

## Verification

- `cd src/client && npm run check` -- all green: 202 files, 3818 tests.
