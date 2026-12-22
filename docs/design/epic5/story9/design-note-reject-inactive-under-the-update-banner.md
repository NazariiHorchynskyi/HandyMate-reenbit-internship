# Design Note: BUG-056. Reject stays active under the "This invoice was just updated" banner
**Task:** [BUG-056 Reject stays active under the "This invoice was just updated" banner](https://github.com/Reenbit/camp-2026-mmartsinko/issues/721) (Story 5.9: "Customer opens the Invoice link and pays"; also Story 5.10)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-22

## 1. What this touches
On the Customer's Invoice page (`/i/:token`), once the Provider changes the Invoice, the banner "This invoice was just updated. Refresh the page to see the latest version." shows with **Refresh**. Under it only **Pay $X** is inactive. **Reject** still opens the sheet; after **Send** the server refuses the old version (`409 resource.changed_elsewhere`), the sheet closes and the banner shows again. The Customer wrote a comment for nothing.

**Cause.** `customer-invoice-page.ts` passes `stale()` (the banner is up, or Refresh is reading) to the footer as `[inactive]`, and `CustomerInvoiceFooter` applies `inactive` to the filled button only. The comment above `stale` says "**Reject** still works": it was the rule until the BA decision of 21 Dec 2026.

**The sources agree with the issue** (`origin/main`, 22 Dec 2026):
- `epics.md` Story 5.9: "While the banner shows, and while Refresh reads, **Pay** and **Reject** are inactive, so the Customer never pays or rejects an old version (BA decision, 21 Dec 2026; the code has only **Pay** inactive)." UX-DR summary line: "Pay and Reject are inactive under the "just updated" banner (Story 5.9)".
- `EXPERIENCE.md`, the Customer page states table, "Updated while open": "**Pay** and **Reject** are inactive until **Refresh** (BA decision, 21 Dec 2026)".
- Story 5.11: after **Refresh**, "the latest version with **Reject** and **Pay**".
- The card BUG-056 (`qa/bugs/epic-5/5.9-customer-opens-and-pays/`): the same expected result; its note for the developer has only the code reference.

**What changes** (client only):
- `CustomerInvoiceFooter`: while `inactive`, the outlined button is `aria-disabled` too and a tap on it emits nothing. Its look is already there: `button-secondary` draws `[aria-disabled='true']` with the grey border and grey text, as **Cancel** on the Payment page while Pay runs. No new screen-reader text: inactive **Pay** has only `aria-disabled`, and **Reject** gets the same. Only the Invoice page sets `inactive`, so the Payment page doesn't change.
- `customer-invoice-page.ts`: `reject()` does nothing while `stale()`, as `pay()`; the comments above `stale`, on the class (the paragraph on Reject) and in the footer say the new rule.
- Tests: `customer-invoice-page.spec.ts` (section 2).
- Layouts: three of our layouts draw the Invoice page under the banner with an active **Reject** (two also with an active **Pay**). Their HTML sources are changed and the PNGs exported again: `layouts/customer-invoice/customer_invoice_updated_360.png` (source `docs/design/epic5/story9/customer-invoice/project/customer_invoice_updated.html`), `layouts/customer-invoice-reject/answer_changed_360.png` (source `docs/design/epic5/story10/customer-invoice-reject/project/answer_changed.html`) and `layouts/invoice-revise/customer_page_after_revise_360.png` (source `layouts/invoice-revise/source/customer_page_after_revise.html`). Both buttons are drawn inactive: **Pay** grey filled, as in `answer_changed`, **Reject** with the grey border and text.

**Not changed:**
- The Reject sheet that is already open when the banner shows: it stays as built (section 3, B). **Send** sends, the `409` closes the sheet, the banner shows and the comment is kept for the next Reject after **Refresh**.
- The Customer's Estimate page: **Approve** and **Reject** stay active under "This estimate was just updated."; Story 4.7 and `EXPERIENCE.md` give the Estimate the banner only (section 7).
- The server and the API: the `409` on an old version stays the guard.
- Dated records: the 5.9-T2 and 5.10-T2 design notes and specs.
- BA/QA documents.

## 2. Data flow
1. The Customer has the Invoice page open; the version check (every 60 s, and on a return to the tab) finds a higher version and `CustomerInvoiceStore` marks the Invoice updated.
2. The page shows the banner; `stale()` is true, so the footer draws **Reject** and **Pay $X** `aria-disabled` and grey; a tap on either emits nothing, so no sheet opens and no Payment page opens.
3. **Refresh** reads the Invoice; while it reads, `stale()` stays true and both stay inactive.
4. A successful read shows the latest Invoice and takes the banner away; `stale()` is false and both buttons work again. A failed read keeps the banner, and both stay inactive.

**Tests that fail before the fix** (`customer-invoice-page.spec.ts`):
- Under the banner, **Reject** and **Pay** are both inactive, and a tap on **Reject** opens no sheet (the test "…; Reject still works" changes to this).
- While **Refresh** reads, **Reject** is inactive too, and active after a successful Refresh (added to "Pay is inactive while Refresh reads…").
- "while the banner is up, Reject sends and its 409 shows the banner again" becomes "while the banner is up, Reject opens no sheet and sends nothing".
- "409 changed elsewhere: the sheet closes, … the comment kept" now checks that **Reject** is inactive under the banner, and taps **Refresh** before it opens the sheet again to check the comment.
- A sheet opened before the banner showed stays, **Send** sends the shown version, and its `409` closes it to the banner with the focus on the inactive **Reject** (B1).

The first four tests were written by Nazarii Horchynskyi (5.9-T2 review fixes and 5.10-T2); the fifth is new, from the review of this task.

**Tests that pass before and after** (guards of what stays): after a successful Refresh, **Reject** opens the sheet again.

## 3. Alternatives

### A. Where the rule lives

#### Option A1: `inactive` covers both footer buttons
- **Pros:**
  - One input and one rule: the footer is inactive while the shown Invoice is out of date. The Invoice page is the only place that sets it.
- **Cons:**
  - The footer can't make only one button inactive any more (nothing needs that now).

#### Option A2: A second input for the outlined button
- **Pros:**
  - Each button is set on its own.
- **Cons:**
  - Two inputs that always get the same value.

### B. The Reject sheet is already open when the banner shows (the docs don't say)

#### Option B1: Keep it as built
The sheet stays; **Send** gets the `409`, the sheet closes, the banner shows, and the comment is kept for the next Reject after **Refresh**.
- **Pros:**
  - No change, and nothing vanishes while the Customer types; nothing old is ever saved.
- **Cons:**
  - The Customer may finish a comment and learn only after **Send** that the Invoice changed.

#### Option B2: Close the sheet as the banner shows
Not while **Send** is on its way; the comment is kept, the focus goes back to **Reject**.
- **Pros:**
  - The Customer learns at once that the Invoice changed.
- **Cons:**
  - The sheet closes under the Customer's fingers while they type; a new behaviour the docs don't describe.

#### Option B3: Keep the sheet and make Send inactive with a line in it
- **Pros:**
  - The comment stays in view, and the reason is said where the Customer looks.
- **Cons:**
  - New text and a new state of the shared sheet, which the Estimate page uses too; needs the BA's words.

### C. The focus after the `409` closes the sheet

#### Option C1: On **Reject**, as built
- **Pros:**
  - The sheet gives the focus back to the button that opened it, as everywhere; the banner is a `role="status"` region, so its words are read; `answer_changed` already draws it.
- **Cons:**
  - The focus sits on a button that is now inactive.

#### Option C2: On **Refresh**
- **Pros:**
  - The focus is on the next useful action.
- **Cons:**
  - The page takes the focus away from the sheet's own return.

## 4. Chosen approach and why
1. **Where the rule lives: Option A1.**  
   **Reason:** The rule is about the Invoice shown, not about one button, and only the Invoice page sets it.

2. **The sheet already open: Option B1, the developer's decision (the docs don't say).**  
   **Reason:** The rule of the docs holds: the server refuses an old version, so the Customer never rejects one, and the comment is never lost. A sheet that closes while a 60-year-old types, or a new state of the shared sheet with words the BA hasn't given, would be the bigger surprise for a case that needs the Provider to save while the Customer is typing.

3. **The focus: Option C1.**  
   **Reason:** It is the sheet's rule everywhere, an inactive button can still be focused and is read as "dimmed", and the banner is announced.

## 5. Risks and impact
1. **The Payment page:** it uses the same footer with `busy` only; `inactive` stays false there, so **Cancel** and **Pay** don't change. Its tests run with the rest.
2. **A Refresh that fails:** the banner stays, so both buttons stay inactive until a Refresh works; this is the rule of the docs.
3. **The sheet already open:** with B1 a Customer who opened the sheet before the banner can still tap **Send** and get the banner back, with the comment kept; nothing old is saved.
4. **The files of others:** `customer-invoice-page.ts`, its spec, `customer-invoice-footer.ts` and the three layouts and their sources were written by Nazarii Horchynskyi (5.9-T2, 5.10-T2), `customer_page_after_revise` with Andriy Kravchenko (5.11).

## 6. Technologies
- Angular – 22, TypeScript – 6; Vitest with jsdom.
- Google Chrome headless for the PNG export: 360 px wide at 1x, at each old PNG's height.
- No new package; no server change.

## 7. Questions for the BA/QA intern
- **Requirements:** on the Customer's Estimate page **Approve** and **Reject** stay active under "This estimate was just updated." (Story 4.7 asks only for the banner). Should they be inactive too, as on the Invoice?

## 8. Estimate
1.2 Hours, done by Claude Code; the developer's review is not included. For comparison, BUG-034 (a band's name and look, one layout with a new HTML source) was estimated at 1 h; here the layout sources exist, but there are three of them.

- tests and the fix - 0.3;
- the three layouts: their sources and the export - 0.4;
- review, fixes and `npm run check` - 0.5.
