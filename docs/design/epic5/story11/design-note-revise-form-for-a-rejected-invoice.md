# Design Note: 5.11-T2. Revise form for a Rejected Invoice, with the Customer's comment
**Task:** [5.11-T2 Revise form for a Rejected Invoice, with the Customer's comment](https://github.com/Reenbit/camp-2026-mmartsinko/issues/557) (Story 5.11: "Revise a Rejected Invoice")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-14

## 1. What this touches
The client side of Revise for the Invoice, the twin of 4.11-T2. On a Rejected Invoice the **Revise** button (5.10-T2) opens the Invoice form of 5.7/5.8-T2 in a new Revise mode: the Customer's comment pinned on top, no Delete, **Cancel** and **Save**, with Save always active. Save sends `POST /api/invoices/{id}/revise` (5.10/5.11-T1) and the Invoice screen shows Pending again. The Customer's page (5.9-T2), the Reject (5.10-T2) and **Paid in cash** don't change. **Order of work:** this note, the layouts in `layouts/invoice-revise/` (the Story 5.11 mockups at 360 px, plus the second-reject and 200% text screens), the failing Vitest tests with a stubbed invoices service, then the build.

- **Client:** the route `invoices/:id/revise` (`REVISE_DATA_KEY`, full screen) loading `DocumentFormPage`; one new entry in its `Record<FormMode, ModeSpec>`; `DocumentFormService.reviseInvoice`, calling the generated `InvoicesClient.reviseInvoice` (the form's calls live in `shared/`, which cannot import `features/invoices/invoice.service.ts`); `npm run api:generate` (brings `reviseInvoice`); the **Revise** button (`invoiceReviseUrlOf`) opens the route with the screen's return target in the router state, once per tap and not while the Invoice is read again or Paid in cash is sending; `DocumentComment` is reused.
- **Layouts:** `layouts/invoice-revise/` (the form, the form after a second Reject, Pending after Save, the Customer's page after a Revise, 200% text).
- **Docs:** `.claude/rules/client.md` and the Project Structure, if the task changes them. **Server:** nothing.
- **Depends on:** 5.7/5.8-T2, 5.3-T2 and 5.9-T2 are in `main`; 5.10/5.11-T1 (the endpoint and `reviseInvoice`) is in the feature branch, which needs `main` merged first. 5.10-T2 (the Rejected screen and the **Revise** button) is in the branch too (15 Dec 2026), so the button is built in this task.

## 2. Data flow
**Opening:**
1. **Revise** on a Rejected Invoice goes to `/jobs/:jobId/invoices/:id/revise`.
2. The form reads the Invoice and the company profile, fills the sheet with the saved Line items and the current tax, and pins "Linda asked:" with the comment. No status chip, no Delete.
3. An Invoice that is not Rejected opens its own screen in place of the form.

**Save** (active with at least one Line item, even with no changes):
1. A Taxable item with no tax rate set up → the "Set up tax rate" pop-up.
2. `POST /api/invoices/{id}/revise` with `{ items, version }`.
3. `200` → the Invoice screen reads the Invoice: Pending with **Edit**, the same number and created date, no comment, **Paid in cash**, "The link works until <date 7 days from Save>." and **Copy link**. Save starts a new 7 days and nothing is sent to the Customer.

**Close:** **Cancel**, "‹ Job" or Back with changes → "Discard changes?"; with none it closes at once. The Invoice stays Rejected, with the comment and **Revise**.

**Failures:** no signal → the save-failure banner, values stay; `409` → the conflict banner with **Reload**; `400 invoice.not_revisable` → the form closes and the Invoice reloads.

**The Customer's page:** open after a Revise, it shows "This invoice was just updated." with **Refresh**; after a tap, **Reject** and **Pay** are back. A second Reject replaces the comment, so the screen and the form show only the latest. No code; only tests.

## 3. Alternatives
### A. How the form knows it is in the Invoice's Revise mode
#### Option A: A new `FormMode` (`reviseInvoice`) with its own `ModeSpec`, from the route `:id/revise` of the Invoice kind
- **Pros:** visible in the URL, so a reload keeps it; one entry in the `Record`, as 5.7/5.8-T2 made it; the Estimate's and the Invoice's Revise cannot be mixed up.
- **Cons:** one more mode, and its `ModeSpec` repeats most of the Estimate's `revise`.

#### Option B: Reuse `revise` and branch on the kind inside it
- **Pros:** no new mode name.
- **Cons:** every `mode === 'revise'` also needs a kind test; one forgotten place sends an Invoice to the Estimate's service.

### B. How the revise call reaches `invoices.service`
#### Option A: `DocumentFormService.revise` takes the kind and calls the Estimate's or the Invoice's service
- **Pros:** the form keeps one way to save, as for create, update and delete.
- **Cons:** one more method that branches on the kind.

#### Option B: The form calls `invoices.service` directly
- **Pros:** no change in the document service.
- **Cons:** the form knows two services again, which 5.7/5.8-T2 removed.

## 4. Chosen approach and why
1. **Mode: Option A.**  
   **Reason:** same as new, edit and the Estimate's revise; it survives a reload and keeps `invoice.not_pending` for edit only. The `ModeSpec`: kind `invoice`, reads `saved`, required status Rejected, closes to and saves to `saved`, no Delete, comment pinned, Save active with no changes.
2. **Request: Option A.**  
   **Reason:** the card asks for the document service; the form stays free of per-kind services.
3. **Comment: `DocumentComment`, as it is.**  
   **Reason:** the card and the mockup ask for the same block; the Customer's name is shown as on the Estimate. A comment of only spaces shows no quote.
4. **Errors:** a `reviseInvoice` case in the failure `switch` (like `editInvoice`) closes the form on `invoice.not_revisable` with `backTo(savedUrl())`. This goes the same way for the Invoice as for the Estimate: `savedUrl()` picks the Invoice's URL by kind. The text is already in `error-messages.ts`.
5. **Tests:** every point of the card's "Tests", committed failing first, next to the Estimate revise specs. The Estimate revise, Invoice form and Invoice screen specs pass unchanged.

## 5. Risks and impact
1. **A large form file** (about 1,600 lines): the new mode touches the opening, Save, the failures and the Back guard; the existing specs for every other mode stay green.
2. **Save with no changes** raises the version and starts a new 7 days; decided (BA, 7 Dec 2026), and the server accepts it.
3. **A stale form:** a second Revise elsewhere gives `409`; an Invoice no longer Rejected gives `invoice.not_revisable`. The client doesn't repeat either.
4. **Order of merges:** the **Revise** button and the specs of the Rejected screen come from 5.10-T2 (now in the branch); both change the Invoice screen, so a task started before it is merged conflicts there.
5. **The Customer's open page** relies on the version check (5.9-T2) and the server rule that the comment shows only while `RejectedOn` is set; both are covered by tests.
6. **A tax rate changed in Settings:** Revise's Save is always active and the server copies the current rate, so the form's total is the one saved, and Cancel needs no "Discard changes?" for it (unlike Edit, BUG-021).
6. **200% text:** the pinned comment and the footer must not hide the totals; checked with the 200% layout.

## 6. Technologies
- Angular 22, TypeScript 6, RxJS 7, SCSS; Vitest.
- NSwag 14 generated client (`reviseInvoice`), regenerated with `npm run api:generate`.
- No new packages.

## 7. Questions for the BA/QA intern
None. The Customer's name in the comment is as in the Estimate, and Save starts a new 7 days (Story 5.11 criteria).

## 8. Estimate
**3 hours.**

- the failing Vitest tests with the stubbed service - 1.5 h;
- build (route, mode, service, Revise button, `api:generate`, docs) - 1.5 h.
