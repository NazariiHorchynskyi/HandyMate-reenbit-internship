# Design Note: 5.10-T2. Reject on the Customer's Invoice page, and the answers and Paid in cash on the Provider's screens
**Task:** [5.10-T2 Reject on the Customer's Invoice page, and the answers and Paid in cash on the Provider's screens](https://github.com/Reenbit/camp-2026-mmartsinko/issues/556) (Story 5.10: "Customer rejects the Invoice"; Story 8.9: "Mark an Invoice as paid in cash", built here by the BA decision of 11 Dec 2026)  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-14

## 1. What this touches
The client side of Story 5.10 and of **Paid in cash**, in three steps: layouts, then failing Vitest tests, then the build. The Invoice version of 4.8-T2.

- **The Customer's Invoice page** (5.9-T2, `/i/{token}`): **Reject**, today the "Coming soon" toast, opens a compact bottom sheet: "What would you like changed?", ✕, a text field, "Required · up to 1,000 characters" and **Send**. **Send** posts `POST /api/public/invoices/{token}/reject` with `{ version, comment }`; the `200` body shows the amber "You rejected this invoice on MM/DD/YYYY." with no buttons. The amber line itself is already built by 5.9-T2; only the sheet and the send are new.
- **The shared reject sheet:** the Estimate page's sheet (4.8-T2, inside `customer-estimate-page.ts`/`.html`) moves to `shared/documents/customer-link/customer-reject-sheet/`, and both Customer pages use it. The sheet owns the sending cycle and takes the request as a function from the page, so it knows neither document (decision 1). The Estimate page specs pass unchanged.
- **The Provider's Invoice screen** (5.3-T2, `features/invoices/invoice-page/`):
  - **Rejected:** the comment box on top (the shared `document-comment`, "Dana asked:" with the first word of the Customer's name, the comment in quotes) and **Revise** in the sticky bar (a stub until 5.11-T2). No Edit, link footer or **Paid in cash**, as today.
  - **Paid:** a "Paid MM/DD/YYYY" row under Total, or "Paid in cash MM/DD/YYYY" when `paymentMethod` is `Cash`; no buttons.
  - **Paid in cash** (Pending, with or without a link): the stub opens the shared confirm dialog "Paid in cash?" with "Invoice I-0001 for Total $187.43", **Yes, paid** (filled blue) and **Cancel**; **Yes, paid** posts `POST /api/invoices/{id}/paid-in-cash` with `{ version }`.
- **The Job screen:** the Invoice row already takes its chip from `invoiceStatusLook` (Rejected warning, Paid success); this task adds specs only. The Job card gets a "Paid MM/DD/YYYY" line for a Completed Job (decision 5).
- **Services:** `CustomerInvoiceService` (the card's "`public-invoices.service`") gets `reject`; `InvoiceService` (the card's "`invoices.service`") gets `payInCash`. The generated types already have `rejectedOn`, `customerComment`, `paidOn` and `paymentMethod`; `npm run api:generate` is expected to change nothing.
- **Server:** no change. 5.10/5.11-T1 (#591) has Reject; 5.9-T1 has Paid in cash.

**Not in scope** (the card): the Revise form and its request (5.11-T2), Pay and the Payment page (5.9-T1, 5.9-T2), the emails (5.10/5.11-T1), the in-app notification (Story 6.7).

## 2. Data flow
**Reject** (Customer's page, Pending):
1. **Reject** → the sheet opens with the comment typed before, if any. **Send** is inactive while the field is empty or has only spaces.
2. **✕**, Esc or a tap outside → the sheet closes, nothing is sent, the focus returns to **Reject**; the text stays for the next open.
3. **Send** → the comment is trimmed; over 1,000 characters → "This is too long. Please shorten it." under the field, nothing sent. Otherwise `POST …/reject` with the shown Invoice's `version` and the comment; **Send** shows the spinner and a second tap does nothing.
4. `200` → `CustomerInvoiceStore.show(body)` (`rejectedOn` set) → the amber line, no bar.

**Reject failures** (the same outcomes as Pay on the Payment page, through the same store methods):
1. `409 resource.changed_elsewhere` → the sheet closes; `store.markUpdated(version)` → "This invoice was just updated." with **Refresh**.
2. `409 invoice.already_answered` → the store's quiet read (or the body's `invoiceAnswer`) → the saved answer (Paid or Rejected), no buttons.
3. `404` → "This link has expired."; `410` → "This invoice was canceled." (`store.end`).
4. Timeout → one quiet read: answered → that answer; else as no signal.
5. No signal, `429`, `5xx` → the sheet stays with "Couldn't send. Check your signal and try again." and **Try again** in place of **Send**; the comment stays.
6. `400 invoice.comment_required` / `invoice.comment_too_long` on `comment` → the message under the field.
7. Another `4xx` (not `408` or `429`), or `409 invoice.already_answered` with no answer anywhere → the Invoice is read again: an answer or a card closes the sheet and shows it; still Pending, or the read fails → the sheet stays with "Couldn't send…" and **Try again**, which sends the version now shown (PR review, 15 Dec 2026).

**Provider, Invoice screen** (`GET /api/invoices/{id}`):
1. **Rejected** → the warning chip, the comment box (`customerComment`, plain text, line breaks kept), the sheet, **Revise** in the sticky bar → "Coming soon", nothing sent.
2. **Paid** → the success chip, the sheet with "Paid MM/DD/YYYY" (`Online`) or "Paid in cash MM/DD/YYYY" (`Cash`) under Total; no header Edit, no footer.
3. **Paid in cash** (Pending) → the dialog; the focus starts on **Cancel**. **Cancel**, Esc or a tap outside → nothing sent.
4. **Yes, paid** → `POST /api/invoices/{id}/paid-in-cash` with `{ version }`; spinner, no second request. `200` → the screen shows the body (Paid, "Paid in cash MM/DD/YYYY", no Edit, no buttons); the dialog closes.
5. Failures (PR review, 15 Dec 2026): no signal, `408`, `429` or `5xx` → the dialog closes and the screen's save banner "Couldn't save. Check your signal and try again." with **Try again** (sends again). Refused (`400 invoice.not_pending`, `409`, `404`, any other `4xx`) or no answer within 15 seconds → the dialog closes and the Invoice is read once more: no longer Pending → it shows, no banner; still Pending → it shows with the save banner and **Try again**, which sends the fresh version; `404` → the screen's "not found" state; the read fails → the save banner. The Provider never sees nothing happen, and never gets a Try again on a stale version.

**The Job afterwards:** the Job screen reads the Job when opened: Paid in cash completed it (5.9-T1), so it shows the Completed chip, "Paid MM/DD/YYYY" on the card and the Invoice row with the Paid chip. After a Reject, the Invoice row shows the Rejected chip and the Job stays Active.

## 3. Alternatives

### A. The shared reject sheet: what it holds
#### Option A: A presentational component: the sheet, the field, the hint, the error and Send / Try again; the page keeps the comment and the sending state and does the request
- **Pros:**
  - The smallest component.
- **Cons:**
  - Each page keeps its own copy of the sending cycle: trim, the 1,000-character check, one request at a time, "Couldn't send…" and **Try again**, the field error; the inputs (`sending`, `sendFailed`, `error`) and outputs (`send`, `closeRequested`, `edited`) are wired on both pages.
#### Option B: The component owns the sending cycle and takes the request as a function input, `send(comment)`, that returns a neutral result
- **Pros:**
  - The sheet knows neither the Invoice nor the Estimate: the page's function sends its own request and turns the answer into one of four results; the sheet acts on the result alone.
  - The sending cycle is written and tested once, in the sheet's own spec with a stubbed `send`.
  - Each page keeps its own outcomes behind the function: the Estimate page its local state, the Invoice page `CustomerInvoiceStore`.
- **Cons:**
  - The Estimate page's `send()` and `failed()` serve Approve and Reject together today; Reject's half moves into the sheet, so the page changes more than in Option A (its specs are the proof).
  - The comment still lives on the page (two-way `model`): the sheet is destroyed on close and the text must survive.
#### Option C: A copy on the Invoice page
- **Cons:**
  - The card forbids it.

### B. The Customer's reject outcomes on the Invoice page
#### Option A: Reuse the store's Pay outcomes (`show`, `markUpdated`, `end`, the quiet read, `invoiceAnswer`)
- **Pros:**
  - One meaning for each failure on both Invoice pages; already tested with Pay.
- **Cons:**
  - The store's quiet read is named after Pay and may need a neutral name.
#### Option B: Copy the Estimate page's `failed()` into the Invoice page
- **Cons:**
  - A third copy of the same rules, beside the store's.

### C. The Paid row under Total
`DocumentSheet` already draws "Approved on MM/DD/YYYY" under Total from its `approvedOn` input (4.8-T2).
#### Option A: Two inputs beside it, `paidOn` and `paidInCash`, drawn with the same row
- **Pros:**
  - The same look and place as "Approved on", by the card's words; the Estimate screen is unchanged.
- **Cons:**
  - Three inputs for one row.
#### Option B: One text input for the row (`totalNote`), the page writes "Approved on …", "Paid …" or "Paid in cash …"
- **Pros:**
  - One input for every answer.
- **Cons:**
  - The Estimate screen and its sheet specs change; the date formatting moves to each page.
#### Option C: The page puts the row in the sheet's end slot
- **Cons:**
  - The slot sits after the totals block, not in it; the row would not match "Approved on".

### D. The payment date on the Job
The card's test list says "the Job shows Completed with its payment date"; its layout list (`job_completed_paid`) shows only the labels. `JobResponse` has `paidOn`; the Job card shows only the description, "Created MM/DD/YYYY" and the chip. The Jobs list row already shows "Paid MM/DD/YYYY".
#### Option A: A "Paid MM/DD/YYYY" line on the Job card for a Completed Job
- **Pros:**
  - Meets the card's test; the same words as the Jobs list row.
- **Cons:**
  - A Canceled Job still shows no date there (not asked).
#### Option B: No change: the chip on the Job, the date on the list row and on the Invoice
- **Pros:**
  - No change to the Job card.
- **Cons:**
  - The card's test as written fails.

### E. Revise until 5.11-T2
#### Option A: The toast "Coming soon", as **Paid in cash** (5.3-T2) and **Reject** (5.9-T2)
- **Pros:**
  - A Provider never taps a button that does nothing; it is replaced in the same story.
- **Cons:**
  - A toast that 5.11-T2 removes.
#### Option B: Do nothing
- **Cons:**
  - A dead button.

## 4. Chosen approach and why
1. **A: Option B, `CustomerRejectSheet` with a `send` function** in `shared/documents/customer-link/customer-reject-sheet/` (selector `app-customer-reject-sheet`), with no import from `features/`:
   - **Inputs and outputs:** `send = input.required<(comment: string) => Promise<RejectSendResult>>()`; `comment = model.required<string>()` (the page's signal, so the text survives closing); `closeRequested` (✕, Esc, the scrim; ignored while sending) and `finished` (the page hides the sheet).
   - **The result** (`RejectSendResult`, in the same folder): `{ kind: 'done' }` (the page shows the answer, a saved answer, the banner or a card) → `finished`; `{ kind: 'failed' }` (no signal, timeout with no answer, `429`, `5xx`) → the sheet stays with "Couldn't send. Check your signal and try again." and **Try again**; `{ kind: 'invalid', message }` (`400` on `comment`) → the message under the field.
   - **The sheet does:** the trim; **Send** inactive while the trimmed text is empty; over 1,000 characters → "This is too long. Please shorten it." and no call; one call at a time (spinner, `aria-busy`, a second tap does nothing); typing clears the error; a rejected promise counts as `failed`. It keeps the 4.8-T2 DOM, ids, texts and focus (initial focus in the field).
   - **`REJECT_COMMENT_MAX_LENGTH`** moves there; the Estimate page re-exports it so its spec imports stay.
   - **Each page's function** sends its own request, does what the answer means on that page, and returns the result. The Estimate page's `failed()` becomes a mapping that Approve (its dialog) and Reject (the sheet's result) both use, so the two answers keep one set of rules.
   - The move is its own commit before the Invoice code, with the sheet's own spec (a stubbed `send`).

   **Reason:** the sending cycle is the same for both documents and is written once; what an answer means stays with the page that owns the document.
2. **B: Option A, the store's outcomes, behind the Invoice page's `send` function.** `sendReject(comment)` calls `CustomerInvoiceService.reject(token, version, comment)` (15-second timeout, as Pay): `200` → `store.show(body)`, `done`; `409 resource.changed_elsewhere` → `store.markUpdated(version)`, `done`; `409 invoice.already_answered` → the store's quiet read (or `invoiceAnswer`), `done`; `404` / `410` → `store.end`, `done`; timeout → the quiet read, `done` if answered, else `failed`; `400` on `comment` → `invalid`; another `4xx` (not `408`/`429`) or an already-answered with no answer → the Invoice read again (`store.reload()` reports `shown`, `ended` or `failed`): an answer or a card → `done`, still Pending or a failed read → `failed`; anything else → `failed`. The page keeps only `rejecting` and the comment. The shared `Sheet` gives the focus back to **Reject** when it closes. **Reject** stays usable while the banner is up (5.9-T2): its send gets the `409` and shows the banner again.  
   **Reason:** Pay and Reject answer the same Invoice with the same failures.
3. **C: Option A, `paidOn` and `paidInCash` on `DocumentSheet`**, drawn as the "Approved on" row: "Paid 11/24/2026" or "Paid in cash 11/24/2026". `invoice-page` passes them only for a Paid Invoice. Dates are formatted from the `YYYY-MM-DD` text (`formatDate`), never through `Date`.  
   **Reason:** the card's "as the 'Approved on' row", with no change to the Estimate screen.
4. **The comment box:** `app-document-comment` above the status-and-sheet block as on the Estimate screen, with `customerName` and `customerComment`, only while Rejected. Plain interpolation, `white-space: pre-line` (4.8-T2), so markup shows as text and line breaks stay.
5. **D: Option A, "Paid MM/DD/YYYY" on the Job card** (`paidOn` input, shown only for Completed), under "Created".  
   **Reason:** the card's test asks for the date; the words match the Jobs list row. Asked in section 7.
6. **E: Option A, "Coming soon" for Revise** in a sticky bar with one filled button (as `EstimateFooter`'s Revise), shown only for Rejected.
7. **Paid in cash:** the shared `ConfirmDialog` (`heading` "Paid in cash?", `actionLabel` "Yes, paid", `keepLabel` "Cancel", `actionVariant` primary, `busy` while sending) with its content slot for "Invoice <span nowrap>I-0001</span> for Total **$187.43**" (as **Approve** in 4.8-T2). `InvoiceService.payInCash(id, version)` through `InvoicesClient.payInvoiceInCash`. The `200` body replaces the shown Invoice (no second read). The call has a 15-second time limit (`PAY_IN_CASH_TIMEOUT_MS`). A failure closes the dialog: no signal, `408`, `429`, `5xx` → the screen's danger banner with **Try again** (as Generate link); a refused request (`400 invoice.not_pending`, `409`, `404`, any other `4xx`) or a timeout → one quiet read: no longer Pending → shown, no banner; still Pending → shown with the banner; `404` → not found; the read fails → the banner (data flow, step 5).  
   **Reason:** the card's words; the save banner is how this screen already shows a failed save.
8. **Layouts drawn (11):**
   - Customer: `reject_sheet`, `reject_sheet_empty` (**Send** inactive), `reject_sheet_large_text` (200%), `rejected_customer`, `answer_changed`.
   - Provider: `provider_rejected`, `provider_paid`, `paid_in_cash_confirm`, `provider_paid_in_cash`.
   - Job: `job_invoice_rejected`, `job_completed_paid` (with the "Paid 11/24/2026" line of decision 5).
9. **Differences from the card, with the choice:**
    - **The name:** the card's "Linda asked:" → "Dana asked:", with the made-up Customer "Dana Pryor" of 4.8-T2 on every artboard (the 5.9-T2 layouts' "Oak Street Apartments" would read "Oak asked:", the open business-name question).
    - **No grab handle** on the sheet (BUG-023, BA 10 Dec), as the card says; the 4.8-T2 artboards are not redrawn.
    - **The failure states** of the sheet (too long, no signal) are the same shared sheet as 4.8-T2 and are not drawn again.
    - **One Invoice on every screen:** the Provider's screens and the Job show the Customer's Invoice of 5.9-T2 (Brightline Plumbing, "Replace the kitchen faucet", Total $187.43), not the 5.3-T2 sample (Green Lawn Care, $282.43), so the dialog reads the card's "Total $187.43".
    - **`answer_changed`:** **Pay $187.43** is drawn inactive and the focus ring is on **Reject**, as built in 5.9-T2 (the 5.9-T2 artboard shows **Pay** active).
    - **`reject_sheet_large_text`:** the sheet's body is drawn scrolled to its end, so the hint shows above **Send**; the title's "?" wraps to its own line at this width.
    - **`job_completed_paid`:** a Completed Job has no **Add visit** and no menu (the Job screen of 3.4-T2).

## 5. Risks and impact
1. **Refactoring the Estimate page's sheet:** the sheet and Reject's half of the sending state leave the page, and `failed()` becomes a mapping shared by Approve and Reject. Focus (initial focus in the field, return to **Reject**), `aria-describedby` ids, the "keep the text" rule and Approve's dialog must not change; the Estimate page specs, unchanged, are the proof.
2. **Money on one tap:** Paid in cash can't be undone and completes the Job. The dialog is the confirmation; `busy` blocks a second request; the server's version check refuses a stale screen.
3. **Cash while the Customer's page is open:** the Customer's version watch shows the "just updated" banner; **Refresh** shows "✓ Paid MM/DD/YYYY." A Reject sent meanwhile gets `409 already_answered` and shows Paid. Covered by the T1 and 5.9-T2 rules; tested on the Reject send.
4. **Plain text only:** the comment is shown on both sides by interpolation, never `innerHTML`; a spec sends `<b>` and expects text.
5. **Dates:** `rejectedOn` and `paidOn` are the Provider's day; a `Date` made from them would show the day before west of UTC.
6. **The business name in "… asked:":** still open with the BA since 4.6-T2.
7. **PR size:** layouts, the shared sheet move, the tests and the build go in separate commits so the stack can stay under 1,000 lines each.

## 6. Technologies
- Angular – 22.2.4 (signals, `model`, signal forms), TypeScript – 6.0.3, RxJS – 7.8.2, SCSS.
- Shared UI: `Sheet` (compact, title at start), `ConfirmDialog` (content slot), `StatusChip`, `StickyActionBar`, `Banner`, `ToastService`; `DocumentSheet`, `DocumentComment`, the `customer-link` parts of 5.9-T2.
- NSwag 14 generated `PublicInvoicesClient.rejectPublicInvoice` and `InvoicesClient.payInvoiceInCash` (from 5.10/5.11-T1 and 5.9-T1).
- Vitest – 5.0.5, jsdom – 30.1.3.
- Layouts: plain HTML artboards at 360 px, Google Chrome headless for the PNGs.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** the Job's payment date: a "Paid MM/DD/YYYY" line on the Job card for a Completed Job (proposed, decision 5), or only the Completed chip, as the card's layout list shows?
- **Requirements:** **Revise** until 5.11-T2: the "Coming soon" toast (proposed), or nothing?
- **Acceptance criteria:** after **Paid in cash**, the Customer's page shows "✓ Paid MM/DD/YYYY." (no "in cash"); confirm this is wanted.
- **Requirements:** the business Customer's name in "… asked:" (open since 4.6-T2).

## 8. Estimate
4.5 Hours.

- layouts (11 artboards, copied from 4.8-T2, 5.9-T2, 5.3-T2 and 5.1-T2) – 1 h;
- failing tests (the shared sheet with a stubbed `send`, the Customer's failures, the Provider's Rejected and Paid screens, Paid in cash, the Job) – 1.5 h;
- build (the shared sheet and the Estimate page on it, Reject on the Invoice page, the comment box, Revise, the Paid row, Paid in cash, the Job card) – 1.5 h;
- checks, reviews, fixes – 0.5 h.
