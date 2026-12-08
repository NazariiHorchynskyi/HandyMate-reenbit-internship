# Design Note: 5.1-T2. The Invoice part of the Job screen
**Task:** [5.1-T2 The Invoice part of the Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/464) (Story 5.1: "Invoice created automatically when the Estimate is approved", #254)  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-08

## 1. What this touches
**Client only.** The Job screen (`/jobs/:id`) gets a new **Invoice** part under the Estimate part, shown only when the Job has an Invoice: "Invoice I-0001" and "Created MM/DD/YYYY" on the left, the total over the status chip on the right, then ›. A tap opens `invoices/{id}`, which is a stub page until Story 5.3 replaces it.

The card has three steps, done in this order and each in its own commit: **1)** the layouts in `layouts/invoice-part/` at 360 px (approved before any test); **2)** the failing tests; **3)** the build. This note covers all three.

**Built on:** 5.1-T1 (PRs #489 tests and #490 code, not merged yet): the Job's `invoice` object and `InvoicesClient.getInvoice`. The Job screen already has `EstimatePart`, `StatusChip` and the Estimate row look (4.1-T2), which the new part copies.

**Not in scope:** "No invoice yet." and **Add invoice** (5.2); the Invoice screen and its route (5.3); `canAddEstimate` checking `job.invoice` (a follow-up of 5.1-T1 in `deferred-work.md`, together with the server's `NoJobInvoiceReader`); the Estimate being locked after approval (already works since 4.8: Edit exists only for Pending); Expenses; Cancel texts of the Job (4.12-T1, 5.4).

## 2. Data flow
**Backend contract** (from PR #490, `GET /api/jobs/{id}` → `JobResponse`):

- `invoice`: `InvoiceSummaryResponse`, **null** when the Job has none. The generated client types it `InvoiceSummaryResponse | undefined`, but the JSON carries `null`, so the part must treat both as "no Invoice".
- `InvoiceSummaryResponse`: `id` (guid), `number` (`"I-0001"`), `status` (`Pending`, `Rejected`, `Paid`, `Canceled`; a new one is always `Pending`), `createdOn` (`DateOnly`, the approval day in the Provider's time zone, `"2026-12-08"`), `total` (decimal USD, copied from the Estimate, never worked out again), `version`.
- "Due on receipt" is screen text, not in the contract; the Job screen does not show it (only the Invoice screen, 5.3).
- No new endpoint is needed: the Job screen reads the Job once and `invoice` comes with it.

**Sequence:**

1. The Provider opens the Job; `JobService.get` returns the Job with `invoice` (or null).
2. `job-page` passes `j.invoice` to `<app-invoice-part>` inside `@if (j.invoice)`, after `<app-estimate-part>`. No Invoice: nothing is drawn, no heading.
3. `InvoicePart` builds one row view: `Invoice I-0001`, `Created 12/08/2026` (`formatDate`), `$282.43` (`formatCurrency`), the chip word and family from the status registry, and an accessible name "Invoice I-0001, Created 12/08/2026, $282.43, Pending".
4. A tap on the row emits `opened`; `job-page` navigates to `['invoices', invoice.id]` relative to the Job route, as `openEstimate` does for the Estimate, with the same return-target state, so the next screen can say "‹ Job".
5. The route `/jobs/:jobId/invoices/:id` shows a stub page ("Invoice" title) until 5.3.

An Invoice does not change on this screen: after an approval the Provider sees it the next time the Job is read (opening the screen or **Reload**), as with the Estimate's status today.

## 3. Alternatives

### A. The component
#### Option A: a new `InvoicePart` beside `EstimatePart` (as the card says)
- **Pros:**
  - Nothing of 4.1-T2 changes; the Estimate part and its tests stay as they are.
  - The Invoice part has no "empty" state in this story, so it is smaller than the Estimate part.
- **Cons:**
  - The row's markup is copied; its SCSS is shared through a mixin (see the decision below), so only the markup is.

#### Option B: one shared row component (`document-row`) used by both parts
- **Pros:**
  - One row look for both; a later change is made once.
- **Cons:**
  - Changes 4.1-T2's tested code in a task that only adds something.
  - A bigger diff, with a risk of breaking the Estimate row.

### B. How the status shows
#### Option A: a registry `shared/invoices/invoice-statuses.ts`, as `shared/estimates/estimate-statuses.ts`
- **Pros:**
  - The same pattern: one place for the word and the chip family of all four statuses, which 5.3, 5.6 (the Invoices list) and the Customer's page will reuse.
  - An unknown status throws, as the Estimate registry does.
- **Cons:**
  - Four statuses are written while only Pending can appear now; a new folder in `shared/` (client rules list its exceptions).

#### Option B: only "Pending" in the part
- **Pros:**
  - The smallest change.
- **Cons:**
  - The next story would have to move it; the server enum already has four values.

### C. The route of the stub
#### Option A: `/jobs/:jobId/invoices/:id`, mounted like `jobs/:jobId/estimates` in `provider-routes.ts`, with a stub page
- **Pros:**
  - The same shape as the Estimate: the row navigates relative to the Job route. 5.3 replaces the stub's component and nothing else moves.
  - The real tap and the real URL are tested now.
- **Cons:**
  - A throw-away page and a new lazy route file.

#### Option B: the row has no › and does nothing until 5.3
- **Pros:**
  - No stub.
- **Cons:**
  - Contradicts the layout (› on the row), and the tests of the card ("Row tap: opens `invoices/{id}`"). The BA's question 1 is answered: a stub.

#### Option C: the stub as one more child of `jobs.routes.ts` (`:id/invoices/:invoiceId`)
- **Cons:**
  - A different place from the Estimate screens, and 5.3 would have to move it.

### D. What `invoice` looks like in the fixtures
#### Option A: `invoice: undefined` in the Job fixtures, as the card says
- **Pros:**
  - Matches the generated type.
- **Cons:**
  - The server sends `null`; PR #490 already put `invoice: undefined` in the fixtures it touched (12 specs), so there is nothing to add except for new fixtures.

#### Option B: `invoice: null`
- **Cons:**
  - Does not compile against `InvoiceSummaryResponse | undefined`.

## 4. Chosen approach and why
1. **Component: Option A, a new `InvoicePart`.**  
   **Reason:** the card says so, and the Estimate part keeps its component and its tests. **Changed in the build (developer decision, after the review):** the row's SCSS is not copied but moved into one mixin, `styles/_document-row.scss` (`document-row`), included by both `estimate-part.scss` and `invoice-part.scss`, so a change is made once. The markup is still two copies; a shared row component is a follow-up once 5.3 and 5.6 show whether a third copy appears.
2. **Status: Option A, the registry `shared/invoices/invoice-statuses.ts`** (`INVOICE_STATUSES`, `invoiceStatusLook`): Pending → "Pending" neutral, Rejected → "Rejected" warning, Paid → "Paid" success, Canceled → "Canceled" danger.  
   **Reason:** the same pattern as Estimates, and the other Invoice screens need it. The words and families follow the Estimate chips; the layout shows the Pending chip grey, as on the Estimate row.
3. **Route: Option C-of-the-card, i.e. Option A here:** `/jobs/:jobId/invoices/:id`, a new `features/invoices/invoices.routes.ts` with a stub `InvoicePage` showing only the header (the title "Invoice", "‹ Job" from the return target, no bell; the header is given back on leaving), mounted in `provider-routes.ts` next to `jobs/:jobId/estimates`.  
   **Reason:** the same shape as the Estimate; 5.3-T2 replaces the page without moving the route. The stub makes no API call. It takes any `:id` and `:jobId` without a check (the 5.3 page must check the Job; recorded in `deferred-work.md`, with the empty body).
   - **Shared code (added in the build):** the stub must not import from the Estimates feature, so `originOf` moved to `shared/history/return-target.ts`, `routeParam` to `shared/history/route-param.ts` and `jobUrlOf` to `shared/jobs/job-url.ts` (the Estimate pages use them from there; `estimate-views.ts` re-exports `jobUrlOf`). The header spec helpers `headerBack`, `headerTitle` and the new `headerBell` are in `layout/provider-shell/screen-header/screen-header.testing.ts` (`estimates.testing.ts` re-exports the first two).
4. **The part:** `features/jobs/invoice-part/` (`.ts`, `.html`, `.scss`, `.spec.ts`), `input()` `invoice` (`InvoiceSummaryResponse | undefined | null`) and `output()` `opened`; one row button with the number and "Created …" on the left, the total over the chip on the right, then ›; under 16 rem the two sides stack, as in the Estimate row. The heading "Invoice" is the same grey label as "Estimate".  
   **Reason:** the layouts, and the Estimate row it copies.
5. **Job screen:** `<app-invoice-part>` after `<app-estimate-part>`, inside `@if (j.invoice)`; `openInvoice()` mirrors `openEstimate()`. Nothing else on the screen changes: the **…** menu, Visits and the Estimate part are as they are.  
   **Reason:** the card; the Job's delete and cancel rules come from the server's `canBeDeleted`, not from the part.
6. **Layouts first (step 1), then red tests (step 2), then the build (step 3).** Layouts (done, PNGs in `layouts/invoice-part/`, HTML artboards in `docs/design/epic5/story1/invoice-part/project/`, copied from `job_with_estimate` of 4.1-T2, Chrome headless export as before) at 360 px: `job_with_invoice` (Estimate part, then "Invoice I-0001", "Created 12/08/2026", the total, the Pending chip, ›), `job_estimate_and_invoice` (an Approved Estimate and its Invoice), `job_no_invoice` (nothing under the Estimate part), and 200% text. The date in the layouts is 12/08/2026, as in the Story 5.1 mockups, not the card's 11/21/2026.  
   **Reason:** the card: "Get them approved before the tests".
7. **Tests** (next to `job-page-estimate.spec.ts`, as `job-page-invoice.spec.ts`, with a stubbed `JobService`, plus `invoice-part.spec.ts` and `invoice-statuses.spec.ts`):
   - No Invoice: no Invoice part; the check in `job-page.spec.ts` stays valid.
   - With an Invoice: the part comes after the Estimate part; the number, "Created MM/DD/YYYY", the total and the Pending chip show.
   - `invoice: null` (what the server sends) shows nothing, the same as `undefined`.
   - Row tap: navigates to `/jobs/:jobId/invoices/:id`; the stub page opens.
   - Both rows: the Estimate row still opens its screen.
   - The accessible name of the row; the status registry's four statuses and the unknown-status throw.
   - `invoice-page.spec.ts`: the Invoice screen has the title, "‹ Job" (or the return target it was opened with) and no bell, and gives the header back on leaving (the bell returns, the next screen's title shows).
   - `provider-routes.spec.ts`: the real `PROVIDER_ROUTES` entry `jobs/:jobId/invoices` lazy-loads `INVOICES_ROUTES`.
   - 360 px and 200% text: the row's sides stack and nothing is cut off (checked in the browser, as for the Estimate part).
8. **Docs after the build:** `.claude/rules/client.md` (the Tech Stack is unchanged; the Project Structure gets `invoice-part/`, `shared/invoices/`, `features/invoices/`, `_document-row`, `route-param.ts`, `job-url.ts` and `screen-header.testing.ts`, and the list of `shared/` exceptions), and the "Project Structure" of `CLAUDE.md` only if a top-level folder changes (none does).

## 5. Risks and impact
1. **Base branch:** the `invoice` field and `api-client.ts` come from 5.1-T1 (PRs #489 and #490, now merged). While this task was built it stood on #490's branch; before the PR is opened it is rebased onto `feature/5.1`, so the PR holds only this task's commits. After the rebase `npm run api:generate` must give no diff, and the fixtures already carry `invoice: undefined`.
2. **`null` against `undefined`:** the generated type says `undefined`, the server sends `null`. The part and `@if (j.invoice)` treat both the same; a test pins `null`.
3. **Existing Estimate part:** its component, markup and spec are not changed (only its SCSS moves, see 7), so its spec and the Job screen's other specs must stay green. `canAddEstimate` still ignores `job.invoice`: on a Job with an Invoice **Add estimate** can show only if the Job has no Estimate, which an Invoice made by approval never has, so there is no wrong button now. The first Invoice without an Estimate comes with 5.2 and the follow-up must land there.
4. **A stub on a real route:** `/jobs/:jobId/invoices/:id` opens a page with only a title until 5.3. Nothing links to it except the row; no data is read, so there is no isolation question yet (the real page will call `GET /api/invoices/{id}`, which returns 404 for another Provider's id).
5. **Stale screen:** a Job opened before the Customer approves shows no Invoice until it is read again; the existing "Loading the latest…" read on return covers most cases. Not new.
6. **Large text and 360 px:** a long number or total can overflow; the stacking rule and `overflow-wrap` are the Estimate row's, shared through the mixin, and checked in the 200% layout and test.
7. **Estimate row restyled through a mixin:** the Estimate part's SCSS moves into `_document-row.scss`, so a slip in the move could change the Estimate row. The rules are moved as they are; the Estimate part's specs stay green, the compiled CSS of the Estimate part is identical before and after (compared with `sass`), and the row is checked in the browser at 360 px and 200% text. The markup of the two rows is still duplicated.
8. **Job in Canceled or Completed state:** the part shows the Invoice with its own status (the server sends Canceled or Paid when the later stories set them); the registry covers all four, so nothing throws.
9. **Not approved Estimate on a Job with an Invoice:** after approve, Cancel job and Move to Active, a Customer can reject the Draft again; the Estimate is Not approved, **Revise** is refused by the server (`estimate.invoiced`, 5.1-T1) and the Provider has no way out in the app. The client already shows the server's message for that code, and this task changes nothing about it.
   - **Mitigation:** known and recorded in `deferred-work.md` as a question for the BA (5.1-T1); the Invoice part itself shows the Invoice as it is.
10. **Moved shared code:** `originOf`, `routeParam` and `jobUrlOf` moved from `estimate-views.ts` to `shared/`, so the two Estimate pages changed their imports (no behaviour change).
   - **Mitigation:** their specs stay green; the Invoice screen does not import from the Estimates feature.
11. **Unknown Invoice status:** `invoiceStatusLook` throws for a status the registry does not have, which would break the Job screen (the Estimate registry behaves the same).
   - **Mitigation:** the server enum has the same four values, and a new status must be added to the registry with its story; a test pins the throw.

## 6. Technologies
- Angular – 22.2.4 (standalone components, `OnPush`, signal `input()` and `output()`, `@if`), TypeScript – 6.0.3.
- Angular Router – 22.2.4 (a lazy `loadChildren` route).
- NSwag – 14.7.1: `npm run api:generate` after 5.1-T1 is merged (`InvoiceSummaryResponse`, `InvoiceStatus`).
- SCSS with the design tokens and a shared mixin (`_document-row.scss`) (`var(--…)`, `rem()`), the shared `StatusChip`, `Icon` and `formatDate`/`formatCurrency`.
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** the stub page: only the title "Invoice", or also "‹ Job" in the header and a short line ("Coming soon", as the Estimate's Revise did)? Built as the title and the back only, until 5.3.
- **Acceptance criteria:** the example date: the card says 11/21/2026 and the Story 5.1 mockups say 12/08/2026. The layouts use 12/08/2026.
- **Testing:** is a Job that has an Invoice and no Estimate (5.2) in the layouts of this task? Not drawn here: it needs "No estimate yet." under it, which 5.2 settles.
- **Future considerations:** "No invoice yet." with **Add invoice** (5.2) will use the same `InvoicePart` slot; a shared row component (the markup; the SCSS is already shared) for both document parts if a third copy appears.

## 8. Estimate
1 hour.

- layouts (3 images at 360 px and the 200% text one) and their review – 20 min;
- failing tests (part, registry, Job screen, route) – 15 min;
- `InvoicePart`, registry, stub page and route, Job screen wiring – 20 min;
- check at 360 px and 200% text in the browser, rules and docs – 5 min.
