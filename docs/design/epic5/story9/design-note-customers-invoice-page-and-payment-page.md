# Design Note: 5.9-T2. Customer's Invoice page from the link, and the Payment page
**Task:** [5.9-T2 Customer's Invoice page from the link, and the Payment page](https://github.com/Reenbit/camp-2026-mmartsinko/issues/554) (Story 5.9: "Customer opens the Invoice link and pays")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-13

## 1. What this touches
The Customer's Invoice page `/i/{token}` and the simulated Payment page `/i/{token}/pay` in the client, the Invoice twin of the Estimate's Customer page (4.7-T2, 4.8-T2).

- **Layouts:** `layouts/customer-invoice/` at 360 px, redrawn from the Story 5.9 mockups (the end cards and the banner copied from `layouts/customer-estimate/`): `customer_invoice`, `customer_invoice_no_tax`, `payment_page`, `payment_error`, `customer_invoice_paid`, `customer_invoice_rejected`, `customer_invoice_updated`, `customer_link_expired`, `customer_invoice_canceled`, `customer_invoice_error` and `customer_invoice_large_text` (200%). The HTML sources are in `docs/design/epic5/story9/customer-invoice/project/`, as 4.7-T2's.
- **Routes:** `/i` in `app.routes.ts`, with no guard and outside the Provider's shell, lazy-loaded through `features/invoices/customer-invoice.routes.ts`: `:token` holds the public layout, with `''` (the Invoice page) and `pay` (the Payment page) as its children.
- **New in `features/invoices/`:**
  - `customer-invoice.service.ts`: the read, the version and Pay through `PublicInvoicesClient`, with the Estimate's 15-second timeout;
  - `customer-invoice-layout/`: the parent of both pages; it holds the loaded Invoice for both (`CustomerInvoiceStore`, provided here), the page's head (robots, install tags) and a `ToastService` with its outlet;
  - `customer-invoice-page/`: the sheet as an Invoice, the answer line, the "just updated" banner, the footer;
  - `payment-page/`: the Payment page;
  - `customer-invoice-footer/`: the two-button sticky bar that both pages use (**Reject** / **Pay $X**, and **Cancel** / **Pay**).
- **Moved out of `customer-estimate-page.ts` into `shared/documents/customer-link/`** (the card: "the same code as the Estimate page, moved into shared code"):
  - `CustomerVersionWatch`: the 60-second poll, the check when the tab comes back into view, one check at a time, the idle stop after 60 minutes, and the highest version seen;
  - `CustomerEndCard`: the expired, canceled and "Couldn't load." cards;
  - `CustomerUpdatedBanner`: "This … was just updated." with **Refresh**;
  - `CustomerAnswerLine`: the green and amber lines on top;
  - `customerPageHead()`: robots `noindex`, the install tags taken out of `<head>` and put back on leave, and the previous robots value restored.

  The Estimate page then uses these parts, with the same DOM and texts.
- **Small shared changes:**
  - `api-errors.ts`: `isInvoiceAlreadyAnswered`;
  - `app.config.ts`: `isCustomerPath` also matches `/i/`, so the service worker isn't registered there;
  - `ngsw-config.json`: `!/i/**` in `navigationUrls`.
- **nginx:** `/e/` and `/i/` get their own locations with `access_log off` (Open 4 of the card), with the change to the card's `try_files` described in decision 7.

**Not in scope** (the card): Reject and its sheet (5.10-T2), the Provider's Paid label and "Paid MM/DD/YYYY" row (5.10-T2), the emails (5.10/5.11-T1), the Provider's **Paid in cash** button (5.10-T2), real card payments (Release 2).

## 2. Data flow
**The Invoice page** (`/i/{token}`):
1. The Customer taps the link. The router matches `/i/:token` before the signed-in shell: no guard, no header, no tab bar. The layout sets robots `noindex`, takes the install tags out of `<head>`, and the store reads `GET /api/public/invoices/{token}` (no `Authorization`: the interceptor already lets `/api/public/` pass). The skeleton shows meanwhile.
2. The answer decides what shows:
   - **200, Pending** (`paidOn` and `rejectedOn` null) → the sheet as an Invoice (company block with each phone as a `tel:` link, the logo or the initials, "Invoice I-0001", "Created MM/DD/YYYY · Due on receipt", the Job title in bold, the For card, the items with S/M, "unit price × quantity" and Taxable / Not taxable, Subtotal, tax line, Total), and the sticky bar with **Reject** (outlined) and **Pay $187.43** (filled blue, the total).
   - **200, `paidOn`** → "✓ Paid 11/24/2026." in green on top, no bar.
   - **200, `rejectedOn`** → "You rejected this invoice on 11/24/2026." in amber on top, no bar.
   - **404** → only "This link has expired."; **410** → only "This invoice was canceled.".
   - **No answer, timeout, 429 or 5xx** → "Couldn't load.", "Check your signal and try again." and **Try again**, which reads again.
3. While the Invoice shows and the tab is visible, `CustomerVersionWatch` asks `GET …/{token}/version` every 60 seconds and when the tab comes back into view; it stops while the tab is hidden, while the banner is up and after 60 minutes with no activity. A higher version → the banner "This invoice was just updated." / "Refresh the page to see the latest version." with **Refresh**; 404 or 410 → the card; any other failure → nothing. **Refresh** reads again; on success the banner goes.
4. **Reject** shows the toast "Coming soon" and sends nothing (until 5.10-T2). **Pay $187.43** opens `/i/{token}/pay`, with a navigation-state mark that it came from the Invoice page.

**The Payment page** (`/i/{token}/pay`):
1. It shows the store's Invoice; opened directly (a reload, a copied address), the store reads it first, with the skeleton.
2. Only a Pending Invoice shows the Payment page. Anything else (Paid, Rejected, 404, 410, "Couldn't load.") opens `/i/{token}` in place of the current entry, which shows the answer or the card.
3. The page: "Payment", the business name, "Invoice I-0001 · Replace the kitchen faucet", "Amount to pay", "$187.43", the notice "This is a test payment. No real money is charged.", and the bar with **Cancel** (outlined) and **Pay** (filled blue).
4. **Cancel** → back to the Invoice, nothing sent: `Location.back()` when the Invoice page opened it, else `/i/{token}` in place of the current entry.
5. **Pay** → `POST …/{token}/pay` with `{ version }` of the shown Invoice. While it runs, **Pay** shows the spinner and is `aria-disabled`, a second tap does nothing, and **Cancel** is inactive. Then:
   - **200** → the store takes the body (`paidOn` set) and the page returns to the Invoice the same way as Cancel → "✓ Paid MM/DD/YYYY.", no buttons;
   - **409 `invoice.already_answered`** → the store reads the Invoice again (or, if that read fails, takes `invoiceAnswer` from the body) and returns → the saved answer; with no answer anywhere it reads again and returns, never "Couldn't pay.";
   - **409 `resource.changed_elsewhere`** → the store marks "updated" and returns → the Invoice with the banner;
   - **404 / 410** → the store ends in its card and returns → the card;
   - **timeout** → one quiet read (5-second limit): Paid or Rejected → that answer; 404 / 410 → the card; still Pending or no answer → as no signal;
   - **no signal, 429, 5xx** → the page stays with the danger banner "Couldn't pay." / "Check your signal and try again." (proposed text, decision 9) above the card, and **Pay** reads **Try again**;
   - **another 4xx** → the store reads again and the page returns.

**Leaving** `/i/…` destroys the layout, which stops the watch and the listener, removes the robots tag (or restores the old value) and puts the install tags back. The tab title names the Invoice and the business ("Invoice I-0001 from {business}", on the Payment page "Payment for invoice I-0001 from {business}").

## 3. Alternatives

### A. How the Invoice page and the Payment page share the Invoice
#### Option A: A store provided by a parent layout component of `:token`
- **Pros:**
  - **Pay $X** opens the Payment page with no second read: on a weak signal the Customer sees it at once.
  - After Pay, the 200 body, the "updated" mark and the saved answer reach the Invoice page directly; no router state to carry them.
  - The layout's lifetime is exactly "on `/i/{token}/…`", the right place for the robots tag, the install tags and the toast outlet, so moving between the two pages doesn't take them out and put them back.
- **Cons:**
  - One more component and one service.
#### Option B: Each page reads the Invoice by itself
- **Pros:**
  - Each page stands alone; no shared state.
- **Cons:**
  - A read on every move between the pages, and the banner after a 409 has to travel in router state.
#### Option C: One page with a "paying" mode, no route of its own
- **Pros:**
  - The smallest code.
- **Cons:**
  - The card asks for the route `/i/{token}/pay`; the browser's Back would leave the Invoice instead of closing the Payment page.

### B. How the Estimate page's watch, banner and cards become shared code
#### Option A: Small shared parts: an injectable `CustomerVersionWatch`, three presentational components, one head helper
- **Pros:**
  - Each page keeps its own answer logic (Approve/Reject vs Pay); only what is the same is shared.
  - The watch is tested on its own with fake timers; the page specs stay as they are.
- **Cons:**
  - The Estimate page changes in about 300 lines; its specs are the proof.
#### Option B: An abstract base page that both extend
- **Pros:**
  - The least code.
- **Cons:**
  - Inheritance between components that inject different services; the Estimate's 900-line page becomes the base of the Invoice's.
#### Option C: A copy in the Invoice page
- **Cons:**
  - The card forbids it; two copies of a timer with an idle stop drift apart.

### C. Reject until 5.10-T2 (Open 1 of the card)
#### Option A: The toast "Coming soon", from a `ToastService` provided in the public layout
- **Pros:**
  - The same answer as **Paid in cash** in 5.3-T2; a Customer of 60 doesn't tap a button that does nothing.
  - About five lines: `ToastService` is provided per component by design, and `ToastOutlet` already exists.
- **Cons:**
  - A toast on a Customer's page that 5.10-T2 removes.
#### Option B: Do nothing, as 4.7-T2's stubs did
- **Pros:**
  - No code.
- **Cons:**
  - A dead button on a page the Customer uses once.

### D. Where Cancel and the return after Pay go
#### Option A: `Location.back()` when the Invoice page opened the Payment page, else `/i/{token}` in place of the current entry
- **Pros:**
  - Back after paying never shows the Payment page again, and the history has no doubled Invoice entry.
  - A Payment page opened directly never leaves the site on Cancel.
- **Cons:**
  - A navigation-state mark (`fromInvoice`); `APP_HISTORY` is the shell's and isn't there on public pages.
#### Option B: Always navigate to `/i/{token}`
- **Cons:**
  - Each return adds an entry: Back from the Paid Invoice goes to the Payment page, which then redirects.

### E. The nginx location for `/i/` and `/e/`
#### Option A: As the card writes it: `access_log off; try_files $uri /index.html;`
- **Cons:**
  - The token is still logged. The last parameter of `try_files` is an internal redirect to `location = /index.html`, and nginx writes the access log in the location where the request ends, with the original request line `GET /i/{token}`.
#### Option B: `location ^~ /i/ { access_log off; expires -1; try_files /index.html =404; }`, the same for `/e/`
- **Pros:**
  - A non-last `try_files` file is served inside the same location, so no redirect and no log line.
  - `expires -1` as `index.html` has today; no `add_header`, so HSTS and CSP stay; `^~` keeps the regex locations out.
- **Cons:**
  - Differs from the card's text; checked by hand (no nginx tests in the repo).

## 4. Chosen approach and why
1. **Where:** `features/invoices/`, as 4.7-T2 decision 1: `customer-invoice.routes.ts` (`CUSTOMER_INVOICE_ROUTES`), `customer-invoice-layout/`, `customer-invoice-page/`, `payment-page/`, `customer-invoice-footer/`, `customer-invoice.service.ts` (the twin of `CustomerEstimateService`; the card's "`public-invoices.service`" names the same thing). `app.routes.ts` gets `{ path: 'i', loadChildren: … }` next to `e`.  
   **Reason:** the sheet and the Invoice rules are already reached from here; no import between features.
2. **Sharing: A, Option A.** `CustomerInvoiceStore` (signals) is provided by `CustomerInvoiceLayout`, the `:token` route's component, with a `<router-outlet>`. It holds the token, the state (`loading`, `document`, `expired`, `canceled`, `error`), the "updated" mark and the one highest version seen. Its methods: `open(token)` (reads again when the token changes), `load()`, `refresh()` and `reload()` (Refresh, no skeleton), a quiet read for Pay's outcomes, `show(invoice)`, `end(error)`, `seen(version)` (a version check), `markUpdated(sentVersion)` (Pay's `409 resource.changed_elsewhere`), and `markPaymentShown()` / `takePaymentShown()` (the Invoice page, shown again after the Payment page, checks at once). While the banner is up or Refresh is reading, **Pay $X** is inactive. The layout also sets the head (`customerPageHead()`), provides `ToastService` with `<app-toast-outlet>`, and draws the white one-column page (max 640 px), as `/e/:token`.  
   **Reason:** one read for both pages, and the 409 outcomes reach the Invoice page without router state.
3. **Shared code: B, Option A,** in `shared/documents/customer-link/`. `CustomerVersionWatch` only polls and reports; the highest version seen is kept by its owner (the Estimate page, or `CustomerInvoiceStore`, which outlives the Invoice page). `CUSTOMER_REQUEST_TIMEOUT_MS` moves to `customer-link/customer-request.ts` (features don't import each other); the Estimate page re-exports `VERSION_CHECK_INTERVAL_MS` and `IDLE_STOP_MS`, and `customer-estimate.service.ts` re-exports `CUSTOMER_REQUEST_TIMEOUT_MS`, so its spec imports don't change. The cards, banner and answer line keep the Estimate's DOM, classes and roles.  
   **Reason:** the card asks for it, and "the Estimate page specs pass unchanged" holds the refactor to the same behaviour.
4. **Version watch:** `CustomerVersionWatch` is provided by the Invoice page (not the layout), so it runs only while the Invoice page shows; when the Invoice page shows again after the Payment page, it checks once at once. On the Payment page a change is caught by Pay's `409 resource.changed_elsewhere`.  
   **Reason:** the Customer's attention is on the Payment page; Pay's version is the real check.
5. **Reject: C, Option A**, "Coming soon" (the card's proposal), until 5.10-T2 replaces the handler. Asked in section 7.
6. **Cancel and the return: D, Option A.** **Pay $X** navigates to `pay` with the state `{ fromInvoice: true }` (`customer-invoice-navigation.ts`); Cancel, the return after Pay (and its 409, 404, 410) and the redirect of a Payment page whose Invoice is not Pending all use `Location.back()` with the mark, else `router.navigate(['/i', token], { replaceUrl: true })`.  
   **Reason:** the browser history matches what the Customer did.
7. **nginx: E, Option B** for `/i/` and `/e/` (Open 4: fix `/e/` here too).  
   **Reason:** Option A logs the token anyway. Checked by hand: `docker compose logs web` after opening `/i/<token>` and `/e/<token>` has no line with the token, and the response still has HSTS, CSP and `Cache-Control: no-cache`.
8. **Service worker:** `isCustomerPath` matches `/e/` and `/i/`; `ngsw-config.json` adds `!/i/**`. `/api/public/*` is on the API host with no data groups, so the worker never caches it (as 4.7-T2).
9. **Texts** (sentence case): the card's words. The Payment page's failure text is not in the card; proposed: "Couldn't pay. Check your signal and try again." (the shared "Couldn't send…" of 4.8-T2 reads wrong for a payment). The Paid line is the check icon and "Paid 11/24/2026.", read as "Paid 11/24/2026.". `isInvoiceAlreadyAnswered` sits next to `isAlreadyAnswered`, which stays Estimate-only.
10. **One phone or each:** the sheet draws every company phone as a call link (`callablePhones`), as on the Estimate page; the card says "the phone", and the Provider usually has one.

## 5. Risks and impact
1. **Refactoring a finished page:** the Estimate page's watch, cards, banner, answer line and head handling move to shared parts. The risk is a change in timing or focus (the card's title focus, the banner's `busy`). Its specs must pass with no change. The move is its own commit, before the Invoice code, so it is reviewed apart.
2. **Money on one tap:** Pay is irreversible in the MVP (no refund, the Job completes, T1 risk 13). The Payment page is the confirmation; a double tap sends one request; a timeout reads before offering **Try again**, so a slow 200 isn't paid twice (a second Pay would be `409 already_answered` anyway).
3. **The store outlives a token change:** if the router reuses the layout for another token (a link opened in the same tab from history), the old Invoice could show. The store reads again whenever the `token` parameter changes.
4. **nginx logs:** a wrong location would put tokens in the container logs, which Azure keeps. Checked by hand at 7; Azure Container Apps' own ingress logs aren't turned on in the Bicep (no change here).
5. **Service worker on a Provider's device:** a worker installed before this change serves `/i/*` from its `index.html` until it updates, as for `/e/*` in 4.7-T2; the data is still live.
6. **Rate limit:** the Estimate and Invoice links share 60 requests a minute per IP (T1). The poll uses 1; a Customer with both pages open uses 2.
7. **The Payment page look is a proposal (OQ-62):** if the BA changes it, only `payment-page/` and its layouts change.
8. **Reject "Coming soon":** a Customer who wants to reject can't until 5.10-T2; it ships in the same story.

## 6. Technologies
- Angular – 22.2.4 (router child routes and navigation state, `Location`, `Meta`, `Title`, signals), @angular/service-worker – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- NSwag-generated `PublicInvoicesClient` of 5.9-T1 (`npm run api:generate` is expected to change nothing).
- Vitest – 5.0.5, jsdom – 30.1.3 (fake timers, `document.visibilityState`).
- nginx (the web image's config template).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** **Reject** until 5.10-T2: the toast "Coming soon" (proposed, as **Paid in cash** in 5.3-T2), or nothing?
- **Requirements:** the Payment page's texts and look (OQ-62): build as in the mockup (proposed), with "Couldn't pay. Check your signal and try again." as its failure text?
- **Requirements:** the support footer ("Problem with this document? Contact support@…") on the Customer's pages: open since 4.7-T2; not built here unless decided.
- **Acceptance criteria:** fix the Estimate links' tokens in the nginx log (`/e/*`) together with `/i/*` here (proposed)?
- **Acceptance criteria:** every company phone as a call link (as on the Estimate page), not only the first?

## 8. Estimate
6 Hours.

- layouts (12 PNGs from HTML, mostly copied from `customer-estimate`) – 1 h;
- failing tests – 1.5 h;
- the shared parts and the Estimate page on them – 1 h;
- the layout, store, Invoice page, Payment page, footer – 1.5 h;
- nginx, service worker, `isCustomerPath`, the hand check in a private window and the container log – 0.5 h;
- checks, reviews, fixes – 0.5 h.
