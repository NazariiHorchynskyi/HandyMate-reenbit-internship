# Design Note: 5.2-T2. Invoice form and Add invoice on the Job screen
**Task:** [5.2-T2 Invoice form and Add invoice on the Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/479) (Story 5.2: "Add an invoice in a Job without an Estimate")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-09

## 1. What this touches
**Client only.** A Provider can make an Invoice from the Job screen without an Estimate, using the server endpoint of 5.2-T1 (`POST /api/jobs/{jobId}/invoices`, already in the generated client as `InvoicesClient.createInvoice`).

- **Job screen:**
  - The Invoice part is always drawn. With no Invoice it shows "No invoice yet." and, when the Job can take one, **Add invoice**.
  - The Estimate part says "No estimate." with no **Add estimate** when the Job has an Invoice.
- **Invoice form:** "New invoice", a full screen at `/jobs/:jobId/invoices/new` built like the new Estimate form:
  - the company block;
  - the heading "Invoice" and under it "Number and date after Save · Due on receipt";
  - the Job title and the **For** card from the Job;
  - the Line items with **Choose items**, − / + and ×, up to 20; with none, two placeholder rows drawn like a grey Line item: an empty circle, "Item", "$0.00 × 0" and "$0.00" on the right (since BUG-016 only "Item" over "$0.00 × 0", see decision 6);
  - the tax and the totals;
  - **Cancel** and **Save**.
  
  Save opens the Invoice screen (the stub of 5.1-T2) with "‹ Job".
- **One form for both documents:** the Estimate form page, its sheet, Line item row, totals, money and draft move to a new `shared/documents/` under neutral names (`DocumentFormPage`, `DocumentSheet`, `DocumentLine`, …). The page gets a `kind` (`'estimate'` or `'invoice'`) from its route, and the Invoice is its fifth mode, next to new, edit, revise and from the list.
- **The empty rows:** the new placeholder rows replace the plain grey boxes on both forms, since the sheet is shared.
- **Rules:**
  - a new `canAddInvoice`;
  - `canAddEstimate` also refuses a Job with an Invoice (the client part of 5.2-T1, decision B).

**Not in scope:**
- the Invoice screen and its link (5.3-T2);
- Edit and Delete of an Invoice (5.7, 5.8);
- Add invoice from the Invoices list and its Choose job (5.6);
- Add invoice on a Job with an Approved Estimate whose Invoice was deleted (5.9).

## 2. Data flow
**Backend contract:**
- **`GET /api/jobs/{id}`:** the Job with `estimate` and `invoice`, each null when there is none. No new field (5.2-T1, decision B).
- **`POST /api/jobs/{jobId}/invoices` with `{ items }`:** returns `201` with the Invoice. The refusals are:
  - `400` with `job.locked`, `job.completed_locked` or `invoice.estimate_exists` on `jobId`;
  - `409 invoice.already_exists`;
  - `400` with the `estimate.*` item codes, or `estimate.tax_rate_required`, on `items`;
  - `409 resource.changed_elsewhere`;
  - `404 resource.not_found`.

**Job screen:**
1. The Job is read as now.
2. `canAddInvoice(status, hasEstimate, hasInvoice)` is true for an Active Job with no Estimate and no Invoice. `canAddEstimate(status, hasEstimate, hasInvoice)` now also needs no Invoice.
3. The Invoice part shows one of these:
   - the Invoice's row (5.1-T2);
   - "No invoice yet." with **Add invoice** when `canAddInvoice`;
   - "No invoice yet." alone otherwise, for example with a Pending or Rejected Estimate, or on a Canceled or Completed Job.
4. The Estimate part shows "No estimate." without **Add estimate** when the Job has an Invoice and no Estimate. Otherwise it is as now.
5. **Add invoice** navigates to `invoices/new` relative to the Job, as **Add estimate** opens `estimates/new`.

**Invoice form:**
1. **Open:** the Job and the Company profile are read together. A Job that takes no Invoice is sent back before the sheet shows: a stale screen, or a direct URL. That is a Job that is not Active, or has an Estimate or an Invoice. A failed read shows "Couldn't load. Check your signal and try again." with **Try again**.
2. **The sheet:** the shared sheet with `kind="invoice"`:
   - the heading "Invoice" and "Number and date after Save · Due on receipt";
   - the Job title and the For card (the Customer's name, the Job's address and the first phone), from the Job and not editable;
   - with no items, two placeholder rows (an empty circle, "Item", "$0.00 × 0", "$0.00"; since BUG-016 only "Item" over "$0.00 × 0", see decision 6), decorative and hidden from screen readers, and $0.00;
   - **Choose items** filled blue.
   
   **Save** is inactive until there is one Line item.
3. **Items:** **Choose items** reads My Items and opens the Item picker with the room left (20 minus the rows), as on the Estimate form. Its answer adds a row for each item. − / + change the quantity and × removes a row. The totals are worked out live with the profile's tax name and rate.
4. **Save:** one `POST /api/jobs/{jobId}/invoices` with the rows; a double tap sends nothing more.
   - A Taxable item with the tax rate 0 sends nothing and opens "Set up tax rate", as on the Estimate form. **Go to Settings** keeps the rows over the trip to Tax & Time zone with "‹ Invoice".
5. **Saved (`201`):** the form's history entry is given back. The Invoice screen `invoices/{id}` opens in place of the form, so Back goes Invoice → Job, with "‹ Job". The Job screen shows the new Invoice's row the next time it is read.
6. **Failures:**
   - **No signal, a `500` or another unknown answer:** "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which sends the same rows.
   - **`job.locked` or `job.completed_locked`:** the form closes with no banner, back to the Job, which reads itself.
   - **`invoice.estimate_exists`:** the form closes with no banner, the Job reads itself, and the toast "This job already has an estimate." shows with no icon.
   - **`invoice.already_exists`:** the same with "This job already has an invoice.".
   - **`estimate.tax_rate_required`:** "Set up tax rate" opens.
   - **Another `estimate.*` code on `items`:** the refused banner with its text, as on the Estimate form.
   - **`409 resource.changed_elsewhere`:** the amber banner with **Reload**, which reads the Job and the profile again. A Job that now takes no Invoice closes the form as above. Otherwise the rows stay and Save can be tapped again.
   - **`404 resource.not_found`** (the Job was deleted meanwhile): back to the Job, which shows its not-found state. The Estimate modes keep their save banner here, as now.
7. **Close:** **Cancel**, "‹ Job" or Back:
   - with rows, they ask "Discard changes?" (Keep editing first);
   - with none, the form closes at once;
   - with the Item picker open, Back closes the picker first.

## 3. Alternatives

### A. How the Estimate form's parts are shared (features don't import each other)

#### Option A1: Move them to a new `shared/documents/`, keeping their names and selectors
The sheet, the Line item row, the totals, `estimate-money.ts` and the row helpers of `estimate-views.ts` move. The sheet gets a `kind` input (`'estimate'` or `'invoice'`) for its words. `features/estimates/` re-exports what its pages and specs import.
- **Pros:**
  - The Estimate form specs pass unchanged, as the task asks: their imports, selectors and assertions stay.
  - The same choice as 5.2-T1 (decision A): one shared piece, with the published names kept.
  - A small, mechanical diff in the Estimate pages.
- **Cons:**
  - The Invoice form uses `EstimateSheet` and `EstimateLine`, names that say "Estimate".
  - A seventh business folder in `shared/` (the client rules list them), plus the re-exports to keep.

#### Option A2: Move them and rename them to neutral names (`DocumentSheet`, `app-document-sheet`, `DocumentLine`)
- **Pros:**
  - Names that fit both documents.
- **Cons:**
  - Every Estimate spec that finds `app-estimate-sheet` or imports the old names changes, about 13 files. That breaks "the Estimate form specs pass unchanged".
  - A much bigger diff for the review.

#### Option A3: Put the Invoice form in `features/estimates/`, with no move
- **Pros:**
  - No move at all.
- **Cons:**
  - The Invoices feature (`/jobs/:jobId/invoices`, 5.1-T2) is split across two folders.
  - 5.3 to 5.12 would keep adding Invoice screens to the Estimates folder.

### B. The page of the form

#### Option B1: A new `InvoiceFormPage` in `features/invoices/`, with only the "new from a Job" mode
It uses the shared parts and a shared Item picker flow.
- **Pros:**
  - The 1,388-line Estimate form, with its four modes (new, edit, revise, from the list), is not touched beyond the move.
  - The Invoice page is small, and Edit (5.7) and Revise (5.12) can grow it the same way.
- **Cons:**
  - Some page logic is written twice: the load, the save failures and the history entry. Both use the same shared `FormFooter`, `OverlayHistory`, banners and `ScreenState`.

#### Option B2: One form page for both documents, with a `kind`, in `shared/documents/`
- **Pros:**
  - The least code.
- **Cons:**
  - A fifth mode in the biggest page of the app.
  - The Estimate specs would have to cover the Invoice branches too.

### C. Taxable items with no tax rate
#### Option C1: As on the Estimate form
On Save, "Set up tax rate" opens; **Go to Settings** keeps the rows in the draft service and comes back to the form. The draft service moves to `shared/documents/` with the parts, as `DocumentDraftService`. A draft carries its document, so an Estimate draft never reaches an Invoice form or the other way round.
- **Pros:**
  - "Tax and totals as on the Estimate" (the task, and the Invoice form row of EXPERIENCE.md); nothing typed is lost.
- **Cons:**
  - The draft service changes. Its Estimate uses and the Estimate tax specs stay as they are.
#### Option C2: Only the refused banner "Set up your tax rate in Settings."
- **Pros:**
  - No draft work.
- **Cons:**
  - The Provider must leave the form to fix it and loses the rows.

### D. Jobs with an Invoice in Choose job (the Estimates list, 4.14)
#### Option D1: No change now
The Jobs list item has no `hasInvoice`, so Choose job can still list a Job with an Invoice. Save is refused with `job.invoiced`, and the form already handles it: Choose job opens again with the toast "That job can't take an estimate any more. Choose another job.". A `deferred-work.md` entry asks 5.6 to add `hasInvoice` to the Jobs list, which Choose job for Invoices needs anyway.
- **Pros:**
  - Client only, as the task says; nothing breaks.
- **Cons:**
  - Until 5.6, a Job with an Invoice can be offered and then refused.
#### Option D2: Add `hasInvoice` to the Jobs list on the server now
- **Cons:**
  - A server change in a client task.

## 4. Chosen approach and why
1. **A2: move the parts to `shared/documents/` and give them neutral names.**  
   **Reason:** both documents use them, so the names say "document", not "Estimate". It is done once now, before Epic 5 adds more Invoice screens to them.
   - `EstimateSheet` → `DocumentSheet` (`app-document-sheet`), with `kind`;
   - `EstimateLine` → `DocumentLine` (`app-document-line`), `EstimateLineItem` → `DocumentLineItem`;
   - `EstimateTotals` → `DocumentTotals` (`app-document-totals`);
   - `estimate-money.ts` → `document-money.ts` (`documentTotals`, `DocumentTaxSettings`, `formatRate`);
   - the row helpers of `estimate-views.ts` → `document-views.ts`;
   - `EstimateDraftService` → `DocumentDraftService`.

   The sheet's words by `kind`:
   - "Estimate E-0001" or "Invoice I-0001"; before Save an Invoice has the heading "Invoice" (the mockups), and an Estimate stays without one, as now;
   - " · Due on receipt" after "Number and date after Save" and after "Created MM/DD/YYYY" for an Invoice;
   - the limit note "An estimate can have up to 20 items." or "An invoice can have up to 20 items.".

   The Estimate screen, the Customer's page and the Estimate specs change their imports and selectors to the new names; their assertions stay.
2. **B2: one `DocumentFormPage` in `shared/documents/document-form-page/`, with `kind` from the route `data`.**  
   **Reason:** the least code: the load, the Item picker flow, the save failures, the history entry and the close are written once. Features don't import each other, so the page used by both features sits in `shared/documents/`, with the parts only it uses:
   - Choose job, its card and `job-choice.ts` (5.6 needs them for the Invoices list too);
   - the Customer's comment of the revise mode;
   - `document-form.service.ts`: the form's calls (create, get, update and revise of an Estimate, create of an Invoice, the Job, the profile). `estimate.service.ts` keeps what the Estimate screen uses.

   Routes:
   - `estimates.routes.ts` (`new`, `:id/edit`, `:id/revise`) and `provider-routes.ts` (from the list) load it as now;
   - `invoices.routes.ts` adds `new` with `data: { fullScreen: true, kind: 'invoice' }`, title "New invoice".

   The client rules add `shared/documents/` to the business folders in `shared/`, as the one that also holds a routed page.

   The Invoice mode differs only in: the words, the open rule (`canAddInvoice`), the create call, the refusal codes (`invoice.*`, `404` back to the Job) and where Save goes (the Invoice screen). Edit (5.7) and Revise (5.12) of an Invoice can reuse the other modes the same way.
3. **The Item picker flow stays in the one page**, written once, so it needs no helper of its own.
4. **C1: "Set up tax rate" and Go to Settings as on the Estimate**, with `DocumentDraftService` and a draft tied to its document and Job, so an Estimate draft never reaches an Invoice form or the other way round.  
   **Reason:** the same tax rules on both documents, and no lost rows. The pop-up text says "This invoice has taxable items, but your tax rate isn't set up yet."
5. **D1: Choose job unchanged, plus a `deferred-work.md` entry for 5.6.**  
   **Reason:** a client-only task. The refusal is already handled, and the server change belongs with the Invoices list's Choose job.
6. **The empty rows:** two placeholder rows drawn like a Line item in grey: an empty circle where the type badge is, "Item", "$0.00 × 0" under it and "$0.00" on the right. They keep the class `empty-row` and `aria-hidden`, on both forms.  
   **Reason:** the developer's new look (9 Dec 2026). It shows what a row will hold before the first item is chosen.  
   **Replaced by BUG-016 (#512, 10 Dec 2026):** the circle and the "$0.00" on the right are gone; each row shows only "Item" over "$0.00 × 0", as in Story 4.1 AC5.
7. **Rules and parts:**
   - `canAddInvoice` in `shared/invoices/invoice-rules.ts`.
   - `canAddEstimate` takes `hasInvoice` and every caller passes it: the Job screen and the form pass `!!job.invoice`, and Choose job passes `false` until 5.6.
   - `InvoicePart` gets `canAdd` and `add` and is always drawn.
   - `EstimatePart` gets `invoiced`, which shows "No estimate." with no button.

   **Reason:** the client works out the buttons (4.5-T1, decision C; 5.2-T1, decision B). The server refuses the same Jobs.
8. **The refusal toasts come from the form, as the Estimate form shows "This job already has an invoice."** It calls `ToastService.show(text, { icon: false })` and then goes back to the Job.  
   **Reason:** the toast service is app-wide and the toast outlives the form, so the Job page needs no router state for it.

## 5. Risks and impact
1. **The move and rename touch every working Estimate screen:** the form, the Estimate screen and the Customer's page. About 14 spec files change their imports, selectors and paths, so the task's "Estimate form specs pass unchanged" holds for their assertions only. A slip changes what an Estimate shows. Mitigation:
   - the move and rename is its own commit, with no behaviour change, and Git shows the files as renamed;
   - in that commit the spec diffs are only names and paths; every Estimate spec must pass;
   - `kind` defaults to `'estimate'`.
2. **The biggest page of the app gets a fifth mode:** an Invoice branch could change an Estimate mode. Mitigation:
   - `kind` is read once from the route, and the Invoice differences sit in a few named places (words, open rule, create call, refusal codes, where Save goes);
   - the Invoice specs are their own file (`document-form-invoice.spec.ts`), and the five Estimate form specs run as before.
3. **The empty rows change on the Estimate form too:** a Provider sees the new placeholder rows on a new Estimate. The count (two), the class and `aria-hidden` stay, so the Estimate specs still pass; `estimate_new_empty_360` is redrawn.
4. **A routed page in `shared/`:** new for `shared/`, which held only parts and forms. The client rules say so, and `shared/` still imports nothing from `features/`.
5. **`canAddEstimate` changes:** a Job with a direct Invoice no longer offers **Add estimate**. Choose job still offers such Jobs until 5.6, and Save is then refused and handled (decision 5, D1).
6. **The `estimate.*` codes on an Invoice:** a refused row shows the same texts as on an Estimate. They are neutral except "An estimate can have up to 20 items.", and the form never sends more than 20 rows.
7. **Races:** an Estimate added on another device while the form is open gives `invoice.estimate_exists` and the toast (the story's case). A double tap sends one request, and `invoice.already_exists` covers a second device. Nothing is saved twice; the server checks it all (5.2-T1).
8. **After Save the Invoice screen is still the stub of 5.1-T2:** the Provider sees only the title and "‹ Job" until 5.3-T2. The Job screen shows the new row after Back.
9. **Accessibility and large text:**
   - the new parts follow the Estimate ones: the buttons are 48 px, "No invoice yet." is plain text, and the form's focus and announcements are those of the Estimate form;
   - the layouts include 200% text;
   - **Add invoice** in an empty part sits where **Add estimate** does, so the two parts look alike.
10. **Isolation and security:** no change. The client sends only the Job id and the rows; the server reads everything else for the signed-in Provider.
11. **Existing behaviour:** the Job screen with an Invoice from an approval does not change. The Invoice part was drawn only with an Invoice; it now always has its heading, which the Job screen specs of 5.1-T2 must be updated for (`job-page-invoice.spec.ts`, `invoice-part.spec.ts`).

## 6. Technologies
- Angular – 22.2.4 (standalone components, OnPush, signals, `input()`, `output()`, `model()`, the router with `loadComponent`), TypeScript – 6.0.3, RxJS – 7.8.2.
- The NSwag-generated client (NSwag – 14.7.1): `InvoicesClient.createInvoice`, `JobsClient`, the profile client, `api-limits.ts`.
- SCSS with the design tokens and the `document-row` mixin.
- Vitest – 5.0.5 with jsdom – 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** the mockups (issue #255, frame 2) show "Sales tax (8.25%) $0.00" on the empty form. The Estimate form shows the tax line only with a Taxable item and a rate above 0, and the task says "tax and totals as on the Estimate". Proposed: as on the Estimate, with no tax line until a Taxable item is chosen.
- **Requirements:** EXPERIENCE.md says **Add estimate** is greyed out once the Job has an Invoice. The story (BA decision, 8 Dec 2026) and the mockups say it isn't shown and the part says "No estimate.". This note follows them. Should EXPERIENCE.md be updated?
- **Acceptance criteria:** a Canceled or Completed Job with no Invoice: is it "No invoice yet." with no **Add invoice**, as "No estimate yet." without **Add estimate** today? Proposed: yes.
- **Acceptance criteria:** the words on the Invoice form are proposed as "This invoice has taxable items, but your tax rate isn't set up yet." and "An invoice can have up to 20 items.". Are they right?
- **Acceptance criteria:** is the Created line of a saved Invoice "Created MM/DD/YYYY · Due on receipt" on the form too? Proposed: yes, as on the Invoice screen of 5.4. The new form only shows "Number and date after Save · Due on receipt".
- **Future considerations:** Choose job from the Estimates list can still offer a Job with an Invoice until the Jobs list tells it (decision 5). Is 5.6 the right place for `hasInvoice`?

## 8. Estimate
12 Hours.

- layouts (9 Invoice screens and the redrawn `estimate_new_empty`) – 2 h;
- failing tests (Job screen, form, saving, closing, failures, the empty rows) – 2.5 h;
- moving and renaming the form page, sheet, row, totals, money, row helpers, draft service and Choose job to `shared/documents/`, with `kind`, and the Estimate specs' names and paths – 2.5 h;
- the Invoice mode of the form page, its route and `document-form.service.ts` – 2.5 h;
- the empty rows – 0.5 h;
- the Job screen: `canAddInvoice`, `canAddEstimate`, the two parts – 1 h;
- docs (`client.md`, `deferred-work.md`) and checks (format, lint, tests, build) – 1 h.
