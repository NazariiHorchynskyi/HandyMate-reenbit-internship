---
title: '5.9-T2 Customer invoice page from the link, and the Payment page'
type: 'feature'
created: '2026-12-13'
status: 'done'
baseline_commit: 'e175b519d0ec6c75a7a69498a4048b9a54270102'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story9/design-note-customers-invoice-page-and-payment-page.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Customer who taps an Invoice link has no page: `/i/{token}` falls to the signed-in shell, so they can't see or pay the Invoice. The server is done (5.9-T1: `PublicInvoicesClient` read, version, pay; `invoiceAnswer` on the 409 body).

**Approach:** Build the client of the approved design note 5.9-T2 (the note is the source) to the approved layouts in `layouts/customer-invoice/`: a public lazy route `/i/:token` whose layout component holds a shared store, the Invoice page (`''`) and the Payment page (`pay`). First move the Estimate page's version watch, end cards, banner, answer line and head handling into `shared/documents/customer-link/` and put the Estimate page on them; then commit the failing tests; then build.

## Boundaries & Constraints

**Always:** The note's decisions: Reject shows the toast "Coming soon" and sends nothing (a `ToastService` + `ToastOutlet` provided by the public layout); every company phone a `tel:` link (`callablePhones`); Pay failure is the danger banner "Couldn't pay." / "Check your signal and try again." above the card and **Pay** reads **Try again**; the Payment page has the "Payment" header, the centred card and the amber test notice (layout `payment_page_360`). Cancel and every return from the Payment page: `Location.back()` when the Invoice page opened it (navigation state `fromInvoice`), else `/i/{token}` with `replaceUrl`. The Payment page shows only a Pending Invoice; anything else replaces the address with `/i/{token}`. One Pay request at a time. The version watch runs only on the Invoice page, with `setInterval`. Card texts, sentence case, `formatDate`. The Estimate page spec passes with **no change**; other existing specs keep their expectations.

**Never:** Reject's sheet or call (5.10-T2); the Provider's Paid label, row or Paid in cash button; emails; server, `openapi.json` or generated-client changes; a support footer; a 640 px layout file; `add_header` in an nginx location; a confirm dialog before Pay (the Payment page is the confirmation).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Pending | 200, no answer | Sheet as Invoice ("Invoice I-0001", "Created … · Due on receipt"), bar **Reject** + **Pay $187.43** | N/A |
| Paid / Rejected | `paidOn` / `rejectedOn` | Green "Paid MM/DD/YYYY." with check / amber "You rejected this invoice on MM/DD/YYYY."; no bar | N/A |
| Nothing taxable | `tax` null | No tax line | N/A |
| 404 / 410 / no signal | read fails | Only "This link has expired." / only "This invoice was canceled." / "Couldn't load." + Try again | Try again reads again |
| Change while open | `/version` higher (60 s or tab back) | Banner "This invoice was just updated." + Refresh | 404/410 → card; other failure ignored |
| Pay $X | tap | `/i/{token}/pay`, no second read | N/A |
| Pay | 200 | Back to the Invoice: Paid line, no buttons; Back doesn't reopen Payment | N/A |
| Pay conflict | 409 `resource.changed_elsewhere` | Invoice with the banner | N/A |
| Pay answered | 409 `invoice.already_answered` | Invoice with the saved answer (fresh read, else `invoiceAnswer`) | N/A |
| Pay gone | 404 / 410 | Invoice route with the card | N/A |
| Pay no signal | status 0, 429, 5xx | Danger banner, **Try again** | Try again sends again |
| Pay timeout | 15 s | One quiet read; Paid → as 200 | Else as no signal |
| Payment address | opened directly | Pending → Payment page after one read; else `/i/{token}` in place | N/A |

</frozen-after-approval>

## Code Map

- `features/estimates/customer-estimate-page/customer-estimate-page.{ts,html,scss}` -- source of the moved parts. Keep exporting `VERSION_CHECK_INTERVAL_MS`, `IDLE_STOP_MS` (re-export); keep host `tabindex="-1"` and host listeners `pointerdown`/`keydown`/`wheel` calling the watch's `wake()`. Answer/send logic stays here.
- `features/estimates/customer-estimate-page/customer-estimate-page.spec.ts` -- must pass unchanged: fakes only `setInterval`; exact `getPublicEstimateVersion`/`getPublicEstimate` call counts; whole-page text equals the card title on 404/410 (icons render no text); focus on the card title (always for "Couldn't load.", else when focus was on the page/body) or on the page host.
- `shared/documents/customer-link/` (new) -- `CustomerVersionWatch` (injectable provided by the page: interval, visibility, idle stop, one check at a time, highest version, `wake()`); `CustomerEndCard` (classes `.end .card .card-icon .card-title .card-text .retry`, h1 `tabindex=-1`, `focus(always)`); `CustomerUpdatedBanner` (`app-banner` info, `.notice`, `strong.notice-title`, Refresh `busy`); `CustomerAnswerLine` (`p.answer` / `p.answer.rejected`, `role=status`, check icon); `customerPageHead()` (robots + install tags, restore on destroy). Move the matching scss rules with them.
- `features/estimates/customer-estimate.service.ts` -- `CUSTOMER_REQUEST_TIMEOUT_MS` stays exported here; the Invoice service reuses it.
- `api/api-errors.ts` -- add `isInvoiceAlreadyAnswered` (code `invoice.already_answered`); `isAlreadyAnswered` stays Estimate-only. `isGone`, `isNotFound`, `isChangedElsewhere`, `statusOf`, `problemOf` reused.
- `api/generated/api-client.ts` -- `PublicInvoicesClient.getPublicInvoice`, `getPublicInvoiceVersion`, `payPublicInvoice(token, { version })`; `PublicInvoiceResponse`; `ApiInvoiceAnswer` on `ApiProblemDetails.invoiceAnswer`. Read only.
- `shared/documents/document-sheet/` -- `kind="invoice"`, `callablePhones`, `stored`; no change.
- `shared/ui/banner` (`danger`, `info`), `sticky-action-bar`, `skeleton`, `spinner`, `icon`, `toast` (`ToastService` is component-provided by design; `ToastOutlet`).
- `features/invoices/` (new files) -- `customer-invoice.routes.ts`, `customer-invoice.service.ts`, `customer-invoice-layout/` (provides `CustomerInvoiceStore`, `ToastService`; head; 640 px column; reloads when `token` changes), `customer-invoice-page/`, `payment-page/`, `customer-invoice-footer/`; fixtures in `invoices.testing.ts` (style of `publicEstimate` in `estimates.testing.ts`).
- `app.routes.ts` (+ `app.routes.spec.ts`) -- `{ path: 'i', loadChildren }` next to `e`, no guard.
- `app.config.ts` (+ spec), `ngsw-config.json` -- `isCustomerPath` true for `/i/`; `!/i/**` in `navigationUrls`.
- `src/client/nginx/default.conf.template` -- `location ^~ /e/` and `^~ /i/`: `access_log off; expires -1; try_files /index.html =404;` (never `$uri /index.html`: the internal redirect logs the token).

## Tasks & Acceptance

**Execution:**
- [x] `shared/documents/customer-link/*` + specs, `customer-estimate-page.*` -- move the parts, Estimate page on them, a `CustomerVersionWatch` spec -- commit "Move the customer page's version check, cards and banner into shared code"; Estimate spec unchanged and green.
- [x] `features/invoices/customer-invoice-page/*.spec.ts`, `payment-page/*.spec.ts`, `customer-invoice.service.spec.ts`, additions to `app.routes.spec.ts`, `app.config.spec.ts`, `api-errors` spec -- failing tests for the matrix and the card's Tests list, with a stubbed `PublicInvoicesClient`, fake `setInterval`; minimal stubs so they compile -- commit "Add failing tests for the customer's invoice page and payment page".
- [x] `features/invoices/*` new files, `app.routes.ts`, `api-errors.ts`, `app.config.ts`, `ngsw-config.json` -- the build, styles to the layouts.
- [x] `src/client/nginx/default.conf.template` -- the two locations.
- [x] `.claude/rules/client.md`, `CLAUDE.md` Project Structure -- new folders if the rules list them.

**Acceptance Criteria:**
- Given no session, when `/i/abc` or `/i/abc/pay` opens, then no guard runs, no shell shows, and no `Authorization` header is sent.
- Given `/i/…` shows (either page), then robots is `noindex` and the install tags are out of `<head>`; after leaving, both are as before and no request runs.
- Given the Payment page with Pay running, when Pay is tapped again or Cancel, then nothing more is sent and Cancel is inactive.
- Given the Estimate page spec, when it runs after the refactor, then it passes with no change.

## Implementation Notes

- Commits: `5e9404ee` (shared parts, Estimate page on them; its spec unchanged), `fbb24d29` (failing tests with compile stubs), `3bdbea35` (build, nginx, rules).
- `CUSTOMER_REQUEST_TIMEOUT_MS` lives in `shared/documents/customer-link/customer-request.ts` (features may not import each other); `customer-estimate.service.ts` re-exports it.
- `CustomerInvoiceStore` is in `features/invoices/customer-invoice.store.ts`; "shown again after the Payment page" is `markPaymentShown` / `takePaymentShown` (checking "the store already has the Invoice" misfired: the lazy page can mount after the first read).
- The routes carry no `title`; each page sets its own ("Invoice" / "Payment" while loading or on a card).
- The page specs call `router.initialNavigation()` so `Location.back()` works under `provideLocationMocks()` (added in the build commit).
- `app.config.spec.ts`: the `navigationUrls` expectation gained `'!/i/**'` (required by this spec).
- nginx checked by hand on `nginx-unprivileged:1.29-alpine`: `/i/<token>`, `/i/<token>/pay`, `/e/<token>` answer 200 with `no-cache`, HSTS and CSP, and no log line.
- Not checked by eye in a browser at 360 px / 200% text; the toast offset on the public layout is untested in a browser.

## Spec Change Log

## Review Triage Log

| Source | Finding | Verdict | Evidence / route |
|---|---|---|---|
| blind + edge | Cancel (twice, or after Pay resolved) runs `Location.back()` again while leaving | medium | `cancel()` checks only `payingState`; `back()` sets `leaving` then `finally` clears `paying`; the pop is async. Route: patch (guard `leaving`). |
| blind + edge | A Pay answer after the Payment page is destroyed (browser Back) is dropped though the store outlives it | medium | `pay()`/`payFailed()` return on `destroyRef.destroyed` before touching the layout's store; the Invoice page keeps Pay for a paid Invoice until a check. Route: patch (apply the store change, skip navigation). |
| blind | Payment page takes no focus on open; focus falls to `<body>` with the tapped Pay $X | medium | No host `tabindex` and no focus handling in `payment-page.ts`. Route: patch. |
| blind | `fromInvoice` read with a hand-written key, not the exported `FROM_INVOICE_STATE` | low | Rename on either side silently makes every open "direct"; fix is a direct correction. Route: patch (one shared guard). |
| blind | `markPaymentShown()` runs before the Invoice is known Pending: a direct `/pay` of a Paid/404 Invoice sends one extra version check | low | Constructor call; the redirected Invoice page consumes the flag and calls `check()`. Direct move. Route: patch. |
| edge | `refresh()` runs `afterNextRender` with a destroyed page's injector when Pay $X is tapped during Refresh | low | No `destroyed` guard after `await store.refresh()` (the Estimate page has one). Route: patch. |
| blind | `CustomerEndCard` keeps `host: { class: 'end' }` with no rule | low | The `.end` rule moved to `:host`; deletion. Route: patch. |
| verification-gap + blind | Invoice store Refresh branches untested (404/410 → card, read after a check ended the page, older version keeps the banner) | medium | Pre-verified; Estimate twins exist (spec lines ~1361/1376/1421/1442). Route: patch (port the four tests). |
| verification-gap + blind | `already_answered` with no fresh answer and no `invoiceAnswer` untested | low | Pre-verified; Estimate twin at line 556. Route: patch (one test). |
| verification-gap | nginx `/e/` and `/i/` locations never exercised by CI | medium | Pre-verified: the `web-image` step curls neither path nor reads the logs. Route: patch (curl 200 + `<app-root`, CSP header, no token in `docker logs`). |
| verification-gap + blind | No test for an answer of an older token being dropped | low | Pre-verified gap; the scenario needs two tokens in one document, which no UI produces. Route: defer (filed disposition). |
| edge | Version check for the old token in flight when the token changes | false | No UI navigates between tokens; a new link is a new page load (4.7-T2 triage rejected the same). Rejected. |
| edge | Pay or its read in flight when the token changes | false | Same: unreachable in the app. Rejected. |
| blind | `open()` leaves `refreshingState`/`paymentShown`; `read()` has no stale guard | false | Same: token changes within one document are unreachable. Rejected. |
| blind | `already_answered` fallback shows the answer on the old version; a later check raises the banner on a Paid line | low | Only when the read after a 409 fails; the Estimate page does the same; a banner on stale data is correct. Rejected. |
| edge | Pay timeout whose read answers 404/410 shows "Couldn't pay." instead of the card | low | Next tap answers 404/410 and shows the card; the fix adds an error channel to `read()`. Rejected. |
| blind | Refresh double tap, 408 and a standalone footer spec untested | low | Footer busy/no-emit is pinned by the Payment page double-tap test; Refresh busy by the store guard. Rejected. |
| blind | `.column`/`.loading`/skeleton styles copied in three pages; end-kind mapping repeated | low | No named breakage; a shared stylesheet adds surface. Rejected. |

## Design Notes

The store lives in the layout (the `:token` route's component with `<router-outlet>`), so Invoice ↔ Payment moves need no read and the 409 outcomes reach the Invoice page directly. The version watch is provided by the Invoice page only; on showing again after the Payment page it checks once at once. Tab titles: "Invoice I-0001 from {business}", "Payment for invoice I-0001 from {business}".

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
- `cd src/client && npm run api:generate` -- expected: no change in `src/app/api/generated`.
- `cd src/client && npm audit --audit-level=high` -- expected: no new findings.

**Manual checks (if no CLI):**
- Private window, 360 px and 200% text: pages match `layouts/customer-invoice/`; Pay → Paid; `docker compose logs web` after opening `/i/<token>` and `/e/<token>` holds no token, and the response keeps HSTS and CSP.
