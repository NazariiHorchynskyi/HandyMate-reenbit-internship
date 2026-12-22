# Design Note: BUG-058. The Customer's paid Invoice says "You paid this invoice (in cash) on MM/DD/YYYY."
**Task:** [BUG-058 The Customer's paid Invoice says "Paid MM/DD/YYYY." instead of "You paid this invoice on MM/DD/YYYY." and doesn't say "in cash"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/725) (Story 5.9: "Customer opens the Invoice link and pays"; also Stories 8.2 and 8.9)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-22

## 1. What this touches
On the Customer's Invoice page (`/i/:token`) the green block of a Paid Invoice says "✓ Paid 11/24/2026.", whether the Customer paid online or the Provider recorded cash.

**The sources agree with the card** (`origin/main`, the BA's commit 650b813c, 22 Dec 2026): `epics.md` (the Invoice page states, Stories 5.9, 8.2 and 8.9), the PRD, `EXPERIENCE.md` (the Customer page states and the Payment page) and `DESIGN.md` (Customer's answer block): "✓ You paid this invoice on MM/DD/YYYY." when paid online, "✓ You paid this invoice in cash on MM/DD/YYYY." after **Paid in cash**, no buttons. The Provider's screens keep "Paid" and "Paid in cash" under Total.

**Cause.** `customer-invoice-page.ts` builds the line as `Paid ${date}.`. It can't say "in cash": the Customer's page never gets the payment method. The Invoice has it (`Invoice.PaymentMethod`, `Online` or `Cash`) and the Provider's `InvoiceResponse` sends it, but the public answers don't:
- `PublicInvoiceResponse`, the answer of the read, of Pay and of Reject, has `paidOn` only;
- `ApiInvoiceAnswer`, the saved answer in a `409 invoice.already_answered` body, has `paidOn` only. The Invoice page and the Payment page show the green block from it when the quiet read after the `409` gives nothing (for example the Provider recorded cash and the Customer then tapped Pay or Send).

**What changes:**
- **Server (the developer's decision, option A):** `paymentMethod`, the same `PaymentMethod` enum as the Provider's answer, nullable and written by name, is added to `PublicInvoiceView` and `PublicInvoiceResponse` (read from the Invoice by `PublicInvoiceReader`), and to `PublicInvoiceAnswer` and `ApiInvoiceAnswer` (the handlers' `AnswerOf` and the controller). `null` until the Invoice is Paid. `openapi.json` and the generated client follow.
- **Client:** `paidLine` becomes "You paid this invoice in cash on {date}." for `Cash` and "You paid this invoice on {date}." otherwise (`Online`, none, or a value the client doesn't know, as `paidLabelOf` does for the Provider). The function sits next to `paidLabelOf` in `shared/invoices/payment-methods.ts`, so both wordings of a method are in one place. The Invoice page and the Payment page copy `paymentMethod` from a `409` answer too.
- **Layout:** `layouts/customer-invoice/customer_invoice_paid_360.png` and its source `docs/design/epic5/story9/customer-invoice/project/customer_invoice_paid.html` get the new text and are exported again. No layout is added for "in cash" (the developer's decision): only the words differ.

**Not changed:** the Provider's Invoice screen ("Paid MM/DD/YYYY", "Paid in cash MM/DD/YYYY"); the Payment page's own texts; the Estimate page ("You approved this estimate on…"); the emails (no email to the Customer says "Paid"); dated design notes and specs; BA/QA documents.

## 2. Data flow
1. The Customer opens the link; the read answers the view with `paidOn` and `paymentMethod`.
2. Paid online (Pay on the Payment page, `200`): `paymentMethod` is `Online`; the green block says "You paid this invoice on 12/22/2026.".
3. Paid in cash by the Provider, then the link is opened: `Cash`; "You paid this invoice in cash on 12/22/2026.".
4. Cash recorded while the Customer's page was open, then Pay or Send: `409 invoice.already_answered`; the page reads again, or, when that read gives nothing, shows the body's `invoiceAnswer`, which now carries `Cash` too.
5. No buttons in each case, as before.

**Tests that fail before the fix:**
- Server, `PublicInvoicesControllerTests` (read as JSON): the view's fields include `paymentMethod`, `null` on a Pending Invoice; `Online` after Pay; `Cash` on the Customer's read after Paid in cash; `Cash` in the `409` `invoiceAnswer` of a Pay after Paid in cash.
- Client, `customer-invoice-page.spec.ts` and `payment-page.spec.ts`: the paid texts ("You paid this invoice on 11/24/2026." for online or no method, "You paid this invoice in cash on 11/24/2026." for cash, also from a `409` answer), no buttons.

The handler and reader tests (`PayInvoiceCommandHandlerTests`, `RejectInvoiceCommandHandlerTests`, `PublicInvoiceReaderTests`) build the records, so they change with the fix, when the new field exists.

## 3. Alternatives

### A. Where the text of the method lives on the client

#### Option A1: A function next to `paidLabelOf` in `shared/invoices/payment-methods.ts`
- **Pros:**
  - The Provider's and the Customer's words of a method sit together, with the same rule for an unknown method.
- **Cons:**
  - A shared file for a text only the Customer's page shows.

#### Option A2: In `customer-invoice-page.ts`
- **Pros:**
  - The text sits where it is shown.
- **Cons:**
  - A second place that decides what `Cash` means.

### B. A Paid Invoice with no method or one the client doesn't know

#### Option B1: "You paid this invoice on {date}."
- **Pros:**
  - The same rule as `paidLabelOf` ("Paid"); every Paid Invoice has a method, so this is only a guard.
- **Cons:**
  - It says the Customer paid when the method is missing.

#### Option B2: The old "Paid {date}."
- **Pros:**
  - Claims nothing about who paid.
- **Cons:**
  - A third text the docs don't have.

## 4. Chosen approach and why
1. **The text: Option A1.**  
   **Reason:** one place reads `PaymentMethod` for both sides, with one rule for a value the client doesn't know.

2. **No method: Option B1.**  
   **Reason:** it is the docs' text and the rule the Provider's screen already follows; the one Paid step (`Invoice.MarkPaid`, through Pay and Paid in cash) always writes a method; `CK_Invoices_PaymentMethod` only limits the value and allows `null`.

## 5. Risks and impact
1. **The public contract grows:** a new field in a `200` and in a `409` body. Old clients ignore it; the generated client and `openapi.json` are updated in the same commit.
2. **What the Customer learns:** only how the Invoice was paid, which the Customer already knows; no other Provider data.
3. **The `409` path:** the field comes from the same Invoice the answer comes from, so the method and the date never disagree.
4. **The files of others:** the server's public Invoice files and their tests (Andriy Kravchenko); `customer-invoice-page.*` and its spec (Nazarii Horchynskyi, Andriy Kravchenko, me); `payment-page.*` and its spec, `invoices.testing.ts`, `payment-methods.ts`, the `customer_invoice_paid` layout (Nazarii Horchynskyi).

## 6. Technologies
- .NET 10, ASP.NET Core, EF Core 10; xUnit with Testcontainers.
- Angular 22, TypeScript 6; Vitest with jsdom; NSwag 14 for the client.
- Google Chrome headless for the PNG export: 360 px wide at 1x, at the page's measured height (the new line wraps, so 1062 px instead of 1041).

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
2 Hours, done by Claude Code; the developer's review is not included. For comparison, BUG-056 (client only, three layouts) was estimated at 1.2 h; here the client change is smaller, but the server contract, its tests and the generated client are added.

- server: the field, the tests - 0.6;
- client: the text, the tests - 0.3;
- the layout - 0.2;
- review, fixes, `npm run check` and the server checks - 0.9.
