# Design Note: 5.3-T2. Invoice screen with Generate link and Copy link
**Task:** [5.3-T2 Invoice screen with Generate link and Copy link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/481) (Story 5.3: "Invoice screen, Generate link and Copy link", #256)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-09

## 1. What this touches
**Client only.** The stub Invoice screen of 5.1-T2 at `/jobs/:jobId/invoices/:id` becomes the real screen: the header ("‹ Job" or "‹ Invoices", "Invoice I-0001", Edit), the Pending label, the same printed sheet the Customer sees with "Due on receipt", **Paid in cash** under Total, and the footer with **Generate link**, or "The link works until MM/DD/YYYY." and **Copy link**. It is the Invoice twin of the 4.6-T2 Estimate screen.

The card has three steps: **1)** the layouts in `layouts/invoice-screen/` (drafted, shown to the BA on 10 Dec); **2)** the failing tests; **3)** the build, which starts with the move of the footer and the link field. The commits are in decision 10. This note covers all of it.

**Built on:** 5.3-T1 (`POST /api/invoices/{id}/link`; `GET /api/invoices/{id}` with `link`, `linkExpiresAt`, `jobDescription` and `company`; on `task/invoice-link-api-#480`, in review), 5.2-T2 (Nazarii's move of the Estimate parts to `shared/documents/` with neutral names: `DocumentSheet`, `DocumentLine`, `DocumentTotals`, `document-money`, the form page, the draft and the views; on `task/invoice-form-and-add-invoice-on-the-job-screen-shared-documents-#479`, PR 2 of 4), 5.1-T2 (the route, the stub page, `invoiceStatusLook`), 4.6-T2 (the Estimate screen, its footer, link field, `ClipboardService`), 4.2-T2 (the toast), 3.5-T2c (the status chip).

**Not in scope:** the Customer's page (5.9); Paid in cash itself (8.9); Edit (5.7) and Delete (5.8); the Rejected, Paid and Canceled looks (5.4-T1); the Invoices list (5.5).

## 2. Data flow
**Backend contract** (5.3-T1, no change): `GET /api/invoices/{id}` and `POST /api/invoices/{id}/link` both answer `InvoiceResponse`: number, status, `createdOn`, the Customer block, `jobDescription`, `items` (the same shape as the Estimate's items), the stored totals, `company`, `link` (null when never made or expired) and `linkExpiresAt`. Errors of Generate: `400 validation.failed` with `invoice.not_pending` on `id`, `404`, `409`. "Due on receipt" is screen text, not in the contract.

1. The Job's Invoice row (5.1-T2) opens `/jobs/:jobId/invoices/:id` with the return target in router state; a later Invoices list (5.5) passes its own ("‹ Invoices").
2. The page reads `GET /api/invoices/{id}` once (`InvoiceService.get`) and maps it to the sheet's inputs as the Estimate screen does: company, heading (number, created date, "Invoice", "Due on receipt"), Job title, For card, items, stored totals.
3. The header: the title "Invoice I-0001", the back from the return target ("‹ Job"; any other target on its own row, `stacked`), **Edit** for a Pending Invoice only.
4. Under the header: the status chip (`invoiceStatusLook`), the sheet with **Paid in cash** in its end slot (Pending only), and after a refused copy the hint and the read-only link field under the sheet.
5. The footer (`DocumentFooter`, decision 4): Pending with no `link` → **Generate link**; Pending with a `link` → "The link works until MM/DD/YYYY." (the Provider's time zone) and **Copy link**; any other status → none.
6. **Generate link** → `POST /api/invoices/{id}/link` once (inactive and busy while it runs) → the answer replaces the screen's Invoice, the focus goes to Copy link. No signal or a `5xx` → the save-failure banner with **Try again**; `400 invoice.not_pending`, `409` or `404` → `GET` again, no banner.
7. **Copy link** → `ClipboardService.copy(link)`: `true` → the toast "Link copied." with the check for 6 s; `false` → the hint and the field under the sheet, the focus on the field with the link selected. Nothing is sent to the Customer.
8. **Paid in cash** → the toast "Coming soon" without the check; nothing is sent. **Edit** → the stub page `…/invoices/:id/edit`.

## 3. Alternatives

### A. Where the shared parts of the screen live
Client rules: features don't import from each other, so `features/invoices/` cannot use anything left in `features/estimates/`. 5.2-T2 already moved the sheet, the line, the totals, `document-money`, the form page, the draft and the views to `shared/documents/` with neutral names. What the Invoice screen still needs from `features/estimates/` is `estimate-footer` and `estimate-link-field`.

#### Option A1: Reuse 5.2-T2's `shared/documents/` and move the footer and the link field there as `document-footer` and `document-link-field`
- **Pros:**
  - One sheet, line, totals, footer and link field for the Estimate, the Invoice and both Customer's pages: the card's "shared parts, not copies".
  - Nothing is moved twice; the names follow 5.2-T2's style, so no Invoice code says "Estimate".
  - Only two folders move, both written by the author of this note.
- **Cons:**
  - Depends on 5.2-T2's move reaching this branch first (decision 1).
#### Option A2: Move the footer and the link field keeping their `estimate-*` names
- **Cons:**
  - Mixed names in `shared/documents/`, against 5.2-T2's style; a rename later touches the same files again.
#### Option A3: Copy the footer and the link field into `features/invoices/`
- **Cons:**
  - The card forbids it; two footers drift apart.

### B. The Invoice's heading on the sheet
#### Option B1: `DocumentSheetHeading` gets an optional `word` ("Estimate" by default) and an optional `terms` ("Due on receipt", after "Created MM/DD/YYYY · ")
- **Pros:**
  - Two optional fields; the Estimate pages pass nothing and draw the same text.
- **Cons:**
  - The sheet knows one more line shape.
#### Option B2: A slot for the whole number block
- **Cons:**
  - Each page would draw the number and the date itself, which the sheet does now for three pages.

### C. Paid in cash on the sheet
#### Option C1: A slot at the end of the sheet (`[appSheetEnd]`, after the totals, inside the white sheet), filled only by the Invoice screen
- **Pros:**
  - As the BA mockup and `invoice_no_link` draw it; the Customer's page (5.9) leaves the slot empty, so the Customer never gets the button.
- **Cons:**
  - One more slot in the shared sheet.
#### Option C2: After the sheet, in the page
- **Cons:**
  - Outside the white sheet, unlike the mockup.

### D. The footer
#### Option D1: A shared `LinkFooter` (Generate link, or "works until" and Copy link, in the sticky bar); `EstimateFooter` keeps Revise and draws `LinkFooter` for a Draft (the shared footer is named `DocumentFooter`, decision 1)
- **Pros:**
  - `EstimateFooter` keeps its inputs, so its spec and the Estimate screen's specs need no change; the Invoice page uses `LinkFooter` with its own status rule.
- **Cons:**
  - One component more; `EstimateFooter` becomes a thin wrapper.
#### Option D2: `EstimateFooter` takes a neutral input in place of `status`
- **Cons:**
  - Changes the input its specs set, against the card's "Estimate screen specs pass unchanged".

### E. Edit until 5.7
#### Option E1: A stub page at `:id/edit` (the header, "‹ Invoice", no body), as the card says
- **Pros:**
  - The card; 5.7 replaces the page without moving the route, as 5.3 does with 5.1-T2's stub.
- **Cons:**
  - A throw-away page.
#### Option E2: The toast "Coming soon", as Paid in cash
- **Pros:**
  - No route.
- **Cons:**
  - Not what the card asks.

## 4. Chosen approach and why
1. **Shared parts: Option A1, reuse 5.2-T2's `shared/documents/`, move only the footer and the link field.**  
   **Reason:** the card's "not copies", nothing moved twice, one naming style. 5.3-T2 doesn't move `DocumentSheet`, `DocumentLine`, `DocumentTotals`, `document-money`, the form page, the draft or the views again; it uses them. What moves, each with its spec, from `features/estimates/` to `shared/documents/`: `estimate-footer/` → `document-footer/` (`DocumentFooter`, the `LinkFooter` of D1) and `estimate-link-field/` → `document-link-field/` (`DocumentLinkField`). New there: `link-time.ts` (`worksUntilOf`, moved out of `estimate-page.ts`). The failure rule of Generate (`readsAgain`) moves to `api/api-errors.ts` as `readsAgainAfterGenerate(error, fieldCode)`; the Estimate page passes `estimate.not_draft`, the Invoice page `invoice.not_pending`.  
   **Depends on 5.2-T2's move.** This branch needs Nazarii's `shared/documents/` before the move commit. **Open:** how it gets there (a new base on 5.2-T2's branch, or a merge of it) is still being agreed with the team.
2. **Heading: the sheet's `kind`, which 5.2-T2 added** (in place of Option B1). The Invoice page passes `kind="invoice"`, and the sheet already draws "Invoice I-0001" and "Created MM/DD/YYYY · Due on receipt" for it; `DocumentSheetHeading` gets no `word` or `terms`. **Reason:** the same words with no new input, already covered by `document-sheet.spec.ts`; the Estimate pages don't change.
3. **Paid in cash: Option C1**, an outlined full-width button (`button-secondary`), shown for a Pending Invoice; a tap shows the toast "Coming soon" without the check (as Revise did before 4.11). **Reason:** the mockup and the agreed layouts; the Customer's page never fills the slot.
4. **Footer: Option D1**, the shared footer being `DocumentFooter` (decision 1); the Estimate's `EstimateFooter` stays in `features/estimates/` as a thin wrapper that adds Revise. **Reason:** the Estimate screen's specs stay unchanged apart from import paths.
5. **Edit: Option E1**, a stub `invoice-edit-page` at `:id/edit` ("Edit invoice", "‹ Invoice" back to the screen with the return target passed on). **Reason:** the card.
6. **The page** (`features/invoices/invoice-page/`, replacing the stub): the same shape as `EstimatePage`: `rxResource` over `InvoiceService.get`, `view()` maps the answer, `generating`, `failed` and `copyFailed` signals, the banner above the chip, `DocumentFooter` after the column, `CurrentUserService` optional for the time zone. **`InvoiceService`** (`features/invoices/invoice.service.ts`, `InvoicesClient`): `get(id)` and `generateLink(id)`. The route title stays "Invoice"; the header title is set when the Invoice is read.
7. **Layouts (step 1, done):** `layouts/invoice-screen/` at 360 px, HTML in `docs/design/epic5/story3/invoice-screen/project/`, made from the 4.6 Estimate screen layouts with the data of the Story 5.3 mockups: `invoice_no_link`, `invoice_link_ready`, `invoice_link_copied`, `invoice_copy_failed`, `invoice_from_list`, `invoice_large_text`. Decided with the developer on 9 Dec: the link date 12/15/2026 (the card's 11/27/2026 is before the Invoice was made); "‹ Invoices" on its own row, as the app's `stacked` header; `invoice_from_list` shows an expired link (Generate link), as mockup state 4; Jobs is the active tab everywhere (the tab follows the URL `/jobs/…`); Paid in cash inside the sheet under Total; copy-failed and 200% follow the 4.6 Estimate screen as the app draws it now, so the hint and the field are under the sheet (the 4.6-T2 QA fix R3), not in the bar. **S badge amber (BUG-017, #514):** the BA wants S amber on every screen: text `--color-warning` (#8A5A00) on `--color-warning-tint` (#FFF4D6); M stays blue. The layouts draw it so (redrawn on 10 Dec). The shared line (`DocumentLine`) shows S amber in its read-only rows too, so the change also reaches the saved Estimate screen and the Customer's Estimate page, and it closes BUG-017.
8. **Tests (step 2)**, next to the Estimate screen specs, with a stubbed `InvoiceService` and `ClipboardService`; every new test fails on an assertion, never on a compile error (stubs first):
   - `invoice-page.spec.ts` (replaces the stub's spec): the Pending label, then the company block (logo or initials, name, phones, address), "Invoice I-0001", "Created MM/DD/YYYY · Due on receipt", the Job title in bold, the For card, the items with S/M, "unit price × quantity" and Taxable / Not taxable, Subtotal, the tax line, Total; the header ("‹ Job" from the Job, "‹ Invoices" stacked from another return target, the title "Invoice I-0001", Edit opens `…/edit`); load error and Try again.
   - `invoice-page-link.spec.ts`: Generate link sends one request (a second tap does nothing), then "The link works until MM/DD/YYYY." and Copy link, the focus on Copy link; `link` null with a past `linkExpiresAt` → Generate link again; Copy link writes the full link, "Link copied." for 6 s (fake timers), nothing sent; a refused clipboard → the hint and the field under the sheet, focused; Paid in cash on a Pending Invoice with and without a link, a tap → "Coming soon"; no signal → the banner with Try again; `400 invoice.not_pending`, `409`, `404` → read again, no banner.
   - `invoice.service.spec.ts`, `document-footer.spec.ts` (new: the moved footer had no spec of its own), `invoice-edit-page.spec.ts`, the sheet's end slot in `document-sheet.spec.ts` (its Invoice words already have tests from 5.2-T2), and the amber S in `document-line.spec.ts` (new) and in `document-sheet.spec.ts`, whose read-only rows no longer keep S blue (BUG-017).
   - The Estimate screen specs and the moved specs pass with no change to what they expect (only import paths of the moved files), except the S colour where a spec checks it.
9. **Build (step 3):** the move of the footer and the link field first, in its own commit with every test green; then the page, the service, the footer split, the amber S, the edit stub and the route. `npm run api:generate` must give no diff (5.3-T1 already has it).
10. **Commits:** (1) this note and the layouts, after the BA approves them; (2) the move of the footer and the link field, green; (3) the failing tests; (4) the code. **Docs after the build:** `.claude/rules/client.md` (the Project Structure: `shared/documents/`, `features/invoices/`; the `shared/` exceptions); the Tech Stack is unchanged.

## 5. Risks and impact
1. **Other people's code changes:** the moved `estimate-footer` and `estimate-link-field` are Roman's; `estimate-page` (Andriy, Nazarii, Roman) changes its imports and `readsAgain`; the shared `document-sheet` and `document-line` (Nazarii's move) get `word`, `terms`, the end slot and the amber S; the stub `invoice-page` and its spec (Andriy) are replaced. Each owner is told before the change; the move is a commit of its own, so it is easy to review.
2. **Depends on 5.2-T2:** the move commit can't start until 5.2-T2's `shared/documents/` is on this branch (decision 1, open item). A change to 5.2-T2 in review means a merge here.
3. **Base branch:** 5.3-T1 is still in review; this branch stands on `task/invoice-link-api-#480`. A change there in review means a merge here; the PR is opened after 5.3-T1 and 5.2-T2 are merged.
4. **Estimate screens and the Customer's page:** they draw the shared sheet and footer. Their specs must stay green, and the default `word` and no `terms` keep their text; checked at 360 px and 200% text.
5. **Open branches:** any branch that edits `estimate-footer` or `estimate-link-field` gets a conflict; git follows the move when only the path changed.
6. **A link that expires while the screen is open:** Copy link then copies a dead link, as on the Estimate screen (already in `deferred-work.md`).
7. **Data isolation:** another Provider's Invoice id gives `404` (5.3-T1), shown as the load error; the link is never logged.
8. **The S colour (BUG-017, #514):** S amber is decided (decision 7). It changes the shared `DocumentLine`, read-only rows included, so the saved Estimate screen and the Customer's Estimate page turn amber too, and BUG-017 is closed by this task; their screens are checked at 360 px.
9. **Paid in cash and Edit are placeholders:** a tap does nothing real until 8.9 and 5.7.

## 6. Technologies
- Angular – 22.2.4 (standalone, `OnPush`, `input()`, `output()`, `rxResource`, content projection), TypeScript – 6.0.3, RxJS – 7.8.2.
- Clipboard API through the existing `ClipboardService`.
- NSwag – 14.7.1 (`InvoicesClient.getInvoice`, `generateInvoiceLink`; `npm run api:generate` with no diff).
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** the card's example "The link works until 11/27/2026." is before the Invoice's date (12/08/2026); the layouts use 12/15/2026, as the mockup. Please fix the card.
- **Acceptance criteria:** copy-failed and 200% text are not in the Story 5.3 mockups; they follow the Estimate screen as the app draws it (the hint and the field under the sheet). Please confirm on `invoice_copy_failed` and `invoice_large_text`.
- **Acceptance criteria:** Paid in cash shows the toast "Coming soon" until 8.9, and Edit opens an empty "Edit invoice" page until 5.7. Is that fine for the demo?
- **Future considerations:** "Due on receipt" on the Customer's page (5.9) comes for free from the shared sheet.

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 1 h 45 min** for steps 2 and 3 (the layouts are drawn).

Compared with 4.6-T2, the same screen for the Estimate: tests estimated 50 min (step itself about 5 min, the reading before not recorded), build estimated 1.5 h, **actual 35 min** plus 30 min of QA fixes. This task has about the same tests and page, plus the move of the footer and the link field, the amber S and the edit stub, minus the comment and Revise.

- the move of the footer and the link field with green tests – 20 min;
- stubs and failing tests – 30 min;
- page, service, the footer split, the amber S, edit stub – 25 min;
- checks, reviews, fixes – 20 min;
- manual check at 360 px and 200% text, docs – 10 min.
