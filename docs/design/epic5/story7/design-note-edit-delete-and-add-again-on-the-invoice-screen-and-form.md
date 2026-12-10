# Design Note: 5.7/5.8-T2. Edit, Delete and Add invoice again on the Invoice screen and form
**Task:** [5.7/5.8-T2 Edit, Delete and Add invoice again on the Invoice screen and form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/530) (Story 5.7: "Edit a Pending Invoice", #439; Story 5.8: "Delete a Pending Invoice and add it again", #440)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-10

## 1. What this touches
**Client only.** Edit in the Invoice screen's header (5.3-T2) opens the shared document form in a new mode, **Edit invoice**, in place of the 5.3-T2 stub at `/jobs/:jobId/invoices/:id/edit`: the title "Invoice I-0001", the saved items with − / + and ×, Choose items (items already on the Invoice grey in the Item picker), the totals, **Delete** under them, Cancel and Save. Delete asks "Delete this invoice?" and returns to where the Invoice was opened from. On a Job whose Estimate is Approved and whose Invoice was deleted, **Add invoice** makes the new Invoice at once from the Estimate.

The card has three steps: **1)** the layouts in `layouts/invoice-edit/` (drawn, waiting for the BA); **2)** the failing tests; **3)** the build. This note covers all of it; no test or code is written before the layouts are approved.

**Built on:** 5.7/5.8-T1 (`PUT /api/invoices/{id}`, `DELETE /api/invoices/{id}?version=N`, `POST /api/jobs/{jobId}/invoices/from-estimate`, `canAddInvoice` on the Job read; on `task/invoice-edit-delete-#529`, the base of this branch), 5.3-T2 (the Invoice screen and the edit stub), 5.2-T2 (the Invoice mode of the shared form), 5.1-T2 (the Invoice part), 4.4-T2 (the edit mode and Delete of the shared form), 4.2-T2 and 4.2-T3 (the Item picker and the lines), 5.5-T2 (the Invoices list's return target).

**Not in scope:** the Invoice screen itself, Generate link and Copy link (5.3-T2); Paid in cash (8.9); the Customer's page and "This link has expired." (5.9); Revise a Rejected Invoice (5.11); Add invoice from the list (5.6-T1); Expenses and Profit on the Job screen (Epic 6).

## 2. Data flow
**Backend contract** (5.7/5.8-T1, no change): `PUT` takes the items and the version and answers `InvoiceResponse`; `DELETE` answers `204`, `404` when already gone; `from-estimate` takes no body and answers the new `InvoiceResponse`. Errors: `400` with `invoice.not_pending`, `invoice.estimate_not_approved`, `invoice.already_exists`, `job.locked`, `job.completed_locked`, `estimate.tax_rate_required` and the item codes; `409` for a stale version.

1. The Invoice screen (Pending only) shows **Edit**; a tap opens `…/invoices/:id/edit` with the screen's return target in router state (the Job, or the Invoices list from 5.5-T2).
2. The form reads `GET /api/invoices/{id}` and the profile, fills the sheet with the saved items, and keeps them as what "changed" is measured against. A non-Pending Invoice opens its screen in place of the form.
3. Choose items, − / +, × change only the form's rows (up to 20); the Item picker greys the items already on the Invoice. Nothing is sent until Save.
4. **Save** → `PUT` with the items and the version → back to the Invoice screen, which reads again: the new lines and totals, the same number, created date and link. Failures: no signal → the save banner; `409` → the conflict banner with Reload; `invoice.not_pending` → the form closes and the screen reads again; a Taxable item with no rate → "Set up tax rate".
5. **Delete** → "Delete this invoice?" (Keep invoice first and in focus) → `DELETE ?version=N` → `204` or `404` → back to the origin with no toast; the Job reads again and its Invoice part shows "No invoice yet.". No signal → the delete banner with Try again; `409` or `invoice.not_pending` → the Invoice reads again.
6. On the Job: an Active Job with an Approved Estimate and no Invoice gets **Add invoice** (`canAddInvoice`). A tap → `POST …/invoices/from-estimate` once → the new Invoice screen (I-0002) opens with "‹ Job", no toast. `invoice.already_exists`, `invoice.estimate_not_approved`, `job.locked` → the Job reads again. A Job with no Estimate still opens the new Invoice form.

## 3. Alternatives

### A. How Edit invoice joins the shared form
#### Option A1: First collect the five modes into one `Record<FormMode, ModeSpec>` (the deferred note on the sixth mode), then add `editInvoice` as one more entry
- **Pros:**
  - The compiler asks for every field of the new mode; no branch silently falls into an Estimate one.
  - The card asks for it; the deferred work says it must come before the sixth mode.
- **Cons:**
  - About 250–300 changed lines in a page others wrote (5.2-T2 modes), before any new behaviour.
#### Option A2: Add `editInvoice` beside the about 40 `this.mode === …` conditions
- **Cons:**
  - A missed condition is a silent bug; the deferred note warns against exactly this.
#### Option A3: A separate Invoice edit page
- **Cons:**
  - A copy of the form's dirty check, picker, tax prompt, banners and Delete.

### B. Who calls from-estimate on Add invoice
#### Option B1: The Invoice part stays a view (`canAdd` input, `add` output); the Job page decides: an Approved Estimate → `from-estimate`, else the new Invoice form
- **Pros:**
  - The part keeps no services, as every part of the Job screen; the Job page already owns `busy`, the reload and the navigation.
- **Cons:**
  - The card says "InvoicePart calls from-estimate"; this is the same behaviour from its parent.
#### Option B2: The Invoice part injects the service and calls it
- **Cons:**
  - The only part with a request; it would need the busy state and the reload from the page anyway.

### C. Back after a Delete
#### Option C1: The return target kept in router state from the Invoice screen, then `backTo(origin.url, 2)`, as the Estimate's Delete (4.4-T2)
- **Pros:**
  - The same helpers and history shape (origin → Invoice → form); the Job reads again on return.
- **Cons:**
  - Back to the Invoices list works only when 5.5-T2 passes its target.
#### Option C2: Always to the Job
- **Cons:**
  - Against Story 5.8 ("or the Invoices list").

## 4. Chosen approach and why
1. **Open 1 (BA decision):** after Add invoice the new Invoice I-0002 opens at once with "‹ Job" and no toast, as the Story 5.8 mockup, slide 2, frames 2 → 3.
2. **Open 2 (BA decision):** a Rejected Invoice is not deleted, as the Story 5.8 criteria say (only Pending); it is changed by Revise (5.11).
3. **Form modes: Option A1.** Nazarii's modes of the shared form (5.2-T2) move into `Record<FormMode, ModeSpec>` in a commit of its own with every spec green and no spec change, then `editInvoice` is added once: it reads an Invoice, requires Pending, saves with `PUT /api/invoices/{id}`, has Delete ("Delete this invoice?", Keep invoice), and its title is the number.  
   **Reason:** the card and the deferred note; the compiler covers the sixth mode.
4. **Add invoice again: Option B1.** `canAddInvoice` (`shared/invoices/invoice-rules.ts`) also takes an Active Job with an Approved Estimate and no Invoice; `JobPage.addInvoice` calls `from-estimate` for it.  
   **Reason:** the parts stay views; the Job page already has the busy state and the reload. A deliberate departure from the card ("InvoicePart calls from-estimate"), agreed with the developer on 10 Dec: the Provider sees the same behaviour.
5. **Back after Delete: Option C1.** Return to the Invoices list after a Delete works once 5.5-T2 (Nazarii) is merged; until then the origin is the Job.  
   **Reason:** the same mechanism as the Estimate's Delete.
6. **Expenses and Profit:** the layouts draw them as the BA mockups do; they come to the Job screen in Epic 6, so until then the Job screen differs from `job_after_delete` (no Expenses part).
7. **Delete dialog:** the shared confirm dialog in the danger variant, stacked (Keep first), `keepLabel="Keep invoice"`; no change to the dialog.
8. **Layouts (step 1, drawn):** `layouts/invoice-edit/` at 360 px, HTML in `docs/design/epic5/story7/invoice-edit/project/`, made from the 4.4 Estimate edit, 4.2 Item picker and 5.3 Invoice screen layouts with the data of the BA mockups: `invoice_pending_screen`, `invoice_edit_form`, `item_picker_edit`, `invoice_after_edit` (5.7 data: I-0001, 12/08/2026, three items, $282.43 → $360.31, the link kept), `invoice_delete_confirm`, `job_after_delete`, `invoice_added_again` (5.8 data: I-0001 of 12/01/2026 with two items, $162.43; I-0002 of 12/10/2026), `invoice_rejected_screen` (no mockup; 5.3's 200% layout with the Rejected chip and no Edit, Paid in cash or footer). S amber (BUG-017), M blue. The parts the app already has (sheet, header, Job parts, picker) are drawn as the app draws them.
9. **Tests (step 2) and build (step 3)** as the card lists them. The API calls do not go into `invoice.service.ts`, as the card says, but where their callers can import them: `shared/documents/document-form.service.ts` gets `getInvoice`, `updateInvoice` and `deleteInvoice` for the shared form, and `features/jobs/job.service.ts` gets `addInvoiceFromEstimate` for the Job screen. `shared/` never imports from `features/`, and features don't import each other (`.claude/rules/client.md`); a deliberate departure from the card, agreed with the developer on 10 Dec. `npm run api:generate` must give no diff (5.7/5.8-T1 already has it). The stub `invoice-edit-page` and its spec go; the route `:id/edit` loads the shared form with `kindData('invoice')`.
10. **Commits:** (1) this note and the layouts; (2) the `Record<FormMode, ModeSpec>` move, green; (3) the failing tests; (4) the code. **Docs after the build:** `.claude/rules/client.md` (the form's modes, `features/invoices/`).

## 5. Risks and impact
1. **Other people's code:** the form's modes (Nazarii, 5.2-T2; Andriy and Roman before), `invoice-rules.ts` (5.2-T2), the Invoice part and the stub page (5.1-T2, 5.3-T2) change. Each owner is told before the change; the move is its own commit.
2. **The mode move:** five Estimate and Invoice form specs must pass unchanged; a behaviour change there is a bug of the move.
3. **canAddInvoice:** the Job screen and the new Invoice form both use it; a Job with an Approved Estimate must go to `from-estimate`, never to the empty form (the server would answer `invoice.estimate_exists`).
4. **Depends on 5.5-T2:** until it is merged, an Invoice opened from the list returns to the Job after a Delete.
5. **Base branch:** 5.7/5.8-T1 is in review; a change there means a merge here.
6. **Double tap on Add invoice:** one request only (busy); the server also gives one Invoice for two calls.
7. **Data isolation:** another Provider's Invoice id gives `404`, shown as the load error or treated as "already deleted".

## 6. Technologies
- Angular – 22.2.4 (standalone, `OnPush`, signals, `rxResource`), TypeScript – 6.0.3, RxJS – 7.8.2.
- NSwag – 14.7.1 (`InvoicesClient.updateInvoice`, `deleteInvoice`, the from-estimate call).
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** the 5.7 and 5.8 mockups use different example Invoices (12/08/2026 with three items and $282.43; 12/01/2026 with two items, "Mulch, 3 cubic yards" and $162.43). The layouts follow each mockup. Is that fine, or should one data set be used?
- **Acceptance criteria:** the 5.8 mockup's Job shows no Profit part with no Invoice and a Profit part with numbers after Add invoice; the 4.4 layout `job_after_delete` shows Profit with "Add an invoice and your expenses to see the profit of this job.". Which is right in Epic 6?
- **Acceptance criteria:** the 5.8 mockup draws a compact company block, "No invoice yet." inside a card, the phone without its icon and no Add visit; the layouts keep the app's look (5.1-T2, 5.3-T2). Please confirm.
- **Acceptance criteria:** `invoice_rejected_screen` has no mockup: the Rejected chip in amber, no Edit, no Paid in cash, no link footer. Please confirm.
- **Future considerations:** none.

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 3.5 h** for steps 2 and 3 (the layouts are drawn).

Compared with 4.4-T2, the same Edit and Delete for the Estimate, estimated 3 h (layouts 0.5 h, tests 1 h, build 1 h, checks 0.5 h), and 5.3-T2, whose build was estimated 1.5 h and took 35 min plus 30 min of QA fixes. This task adds the mode move and Add invoice again.

- the `Record<FormMode, ModeSpec>` move with green specs – 1 h;
- stubs and failing tests – 1 h;
- the edit mode, Delete, the header, canAddInvoice and Add invoice again, the service – 1 h;
- checks, reviews, manual check at 360 px and 200% text – 0.5 h.
