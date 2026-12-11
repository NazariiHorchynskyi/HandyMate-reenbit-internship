---
title: '5.3-T2 Invoice screen with Generate link and Copy link'
type: 'feature'
created: '2026-12-10'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '9ab18cc98ce7825fa700a6ef3f5a1db2ec51039c'
context:
  - '{project-root}/docs/design/epic5/story3/design-note-invoice-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Invoice screen at `/jobs/:jobId/invoices/:id` is a stub (header only), so the Provider cannot see an Invoice or share its link; 43 committed client tests (03b5d7d8) describe the real screen and are red.

**Approach:** Build the Invoice twin of the Estimate screen from the approved Design Note 5.3-T2: `InvoiceService`, the real `InvoicePage` on the shared sheet (`kind="invoice"`), Paid in cash in a new sheet end slot, a link-only `DocumentFooter` with a thin `EstimateFooter` wrapper keeping Revise, the amber S badge everywhere (BUG-017) and the Edit invoice stub.

## Boundaries & Constraints

**Always:** Client only (`src/client`). Make the committed tests pass without changing what they expect; the Estimate screen specs and the moved specs pass unchanged. Mirror `EstimatePage` (signals, `rxResource`, `OnPush`, generated `InvoicesClient`, `ToastService`, `ClipboardService`). `npm run api:generate` gives no diff. Shared code stays in `shared/documents/` and imports nothing from `features/`. The Customer's page fills no end slot.

**Never:** No server change, no new package, no edit of BA/QA docs or `.claude/`. No `word`/`terms` on `DocumentSheetHeading` (the sheet's `kind` draws "Invoice I-0001" and "· Due on receipt"). Paid in cash and Edit do nothing real (8.9, 5.7). No logging of the link. No push.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | Pending, no link | Chip "Pending", sheet "Invoice I-0001", "Created MM/DD/YYYY · Due on receipt", Paid in cash after Total, footer Generate link, header Edit | N/A |
| Expired link | `link` null, past `linkExpiresAt` | Same as no link | N/A |
| Generate | tap | One POST, button inactive + busy, answer replaces the Invoice, focus on Copy link, "The link works until MM/DD/YYYY." (Provider's zone) | offline/5xx → save banner with Try again; `400 invoice.not_pending`, 409, 404 → GET again, no banner |
| Copy | `copy` true / false | Toast "Link copied." with check for 6 s / hint + read-only field under the sheet, focused, link selected | N/A |
| Paid in cash | tap | Toast "Coming soon" with no check, nothing sent | N/A |
| Other status | Rejected, Paid, Canceled | Chip, no footer, no Paid in cash, no Edit | N/A |
| Back | from Job / other target | "‹ Job" / target on its own row (`stacked`), passed on to Edit | N/A |
| Load fails | offline or 404 | "Couldn't load…" with Try again | Try again reads again |
| Edit stub | `:id/edit` | "Edit invoice", "‹ Invoice" (history back keeps the Invoice's target), no bell, no body | N/A |

</frozen-after-approval>

## Code Map

- `features/estimates/estimate-page/estimate-page.ts` -- the model page. Move `worksUntilOf` (L364) to `shared/documents/link-time.ts`; replace `readsAgain` (L383) with `readsAgainAfterGenerate(error, ApiFieldErrorCode.Estimate_not_draft)`; render `<app-estimate-footer>` again (same inputs/outputs). `estimate-page.scss` -- copy for the Invoice page.
- `shared/documents/document-footer/document-footer.ts` -- drop `status`, `reviseRequested`, the `revise` case, `EstimateStatus` import: `link ? 'copy' : 'generate'`. Keep `generating`, `generateRequested`, `copyRequested`, `focusCopy()`; update its doc comment.
- `features/estimates/estimate-footer/estimate-footer.ts` (new) -- `EstimateFooter` with the old API (`status`, `link`, `worksUntil`, `generating`, three outputs, `focusCopy()`): Draft → `DocumentFooter`; NotApproved → sticky bar with Revise; else nothing. Styles: Revise button as the footer's `.primary` (move that rule or `@include button-primary` from `_fields.scss`).
- `api/api-errors.ts` -- add `readsAgainAfterGenerate(error, fieldCode: ApiFieldErrorCode): boolean` (body of `readsAgain`, with the code as a parameter); tests in `api-errors.spec.ts`.
- `features/invoices/invoice.service.ts` -- replace the stub: `inject(InvoicesClient)`, `getInvoice(id)`, `generateInvoiceLink(id)`.
- `features/invoices/invoice-page/invoice-page.ts` (+ `.scss`) -- replace the stub as EstimatePage: no comment, no Revise; footer only while Pending; `<button appSheetEnd class="paid-in-cash">Paid in cash</button>` while Pending, toast `show('Coming soon', { icon: false })`; Edit only while Pending → `${INVOICE_URL}/edit` with `returnStateOf(origin)`; no `setActiveTab` (Jobs stays the tab). Header title `Invoice ${number}`.
- `shared/documents/document-sheet/document-sheet.html` -- `<ng-content select="[appSheetEnd]" />` after `<app-document-totals>`, inside `<article>`; spacing in `.scss`; mention in the class doc.
- `shared/documents/document-line/document-line.html` (+ class doc in `.ts`) -- `[class.service]="service()"` (drop `&& editable()`).
- `features/invoices/invoice-edit-page/invoice-edit-page.ts` -- header: `setBell(false)`, `setBack({ label: 'Invoice', url: invoice URL })` (default back goes through history, keeping the Invoice's state), `set('Edit invoice', null)`, `clear()` on destroy.
- Do not change: the committed specs (03b5d7d8), `invoices.routes.ts` (route done), `customer-estimate-page`, generated code.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/api/api-errors.ts` + `.spec.ts` -- `readsAgainAfterGenerate` with cases for 404, 409, the given field code, another code, offline -- one rule for both pages
- [x] `src/client/src/app/shared/documents/link-time.ts` + `link-time.spec.ts` -- `worksUntilOf` moved, with zone, no zone, bad date -- shared by both pages
- [x] `src/client/src/app/shared/documents/document-footer/*` -- link-only footer -- D1
- [x] `src/client/src/app/features/estimates/estimate-footer/*` and `estimate-page/estimate-page.ts` -- wrapper with Revise; page uses wrapper, `link-time`, `readsAgainAfterGenerate` -- Estimate screen unchanged
- [x] `src/client/src/app/shared/documents/document-sheet/*`, `document-line/*` -- end slot; amber S in read-only rows -- C1, BUG-017
- [x] `src/client/src/app/features/invoices/invoice.service.ts`, `invoice-page/*`, `invoice-edit-page/invoice-edit-page.ts` -- the screen and the stub

**Acceptance Criteria:**
- Given the committed suite, when `npm run check` runs, then format, lint, all tests and the build pass.
- Given `npm run api:generate`, then `git diff -- src/app/api/generated` is empty.
- Given the Estimate screen in each status, then it looks and behaves as before, except S is amber.

## Implementation Notes

- Deferred: the `document-sheet.scss` style budget warning (6.36 kB / 5 kB), see deferred-work.md.

- `InvoiceService` methods are `get(id)` and `generateLink(id)` (as the committed `invoice.service.spec.ts` and design note decision 6 call them), wrapping `InvoicesClient.getInvoice` and `generateInvoiceLink`; the Code Map's `getInvoice`/`generateInvoiceLink` names are the generated client's.
- The sheet's end slot is `<div class="end"><ng-content select="[appSheetEnd]" /></div>` after the totals; `.end:empty` hides it, so an empty slot adds no space (the Customer's page).
- `EstimateFooter` draws its own sticky bar for Revise with `@include button-primary` and the same desktop padding as `DocumentFooter`.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | verification-gap | No Invoice test holds the re-read after a 409 open to show Generate link stays inactive | medium | Pre-verified gap; the Estimate twin has it (estimate-page.spec.ts). Patch: new test |
| 2 | verification-gap | No Invoice test that the focus moves to the save-failure banner | medium | Pre-verified gap; Estimate twin has it. Patch: new test |
| 3 | edge-case | Route `:id` changes while Generate is in flight, old answer replaces new Invoice | low | Real only if the component is reused across Invoice ids; no screen navigates Invoice to Invoice; same as EstimatePage. Rejected: unlikely, fix adds guards |
| 4 | edge-case | failed/copyFailed not reset when `:id` changes | low | Same trigger as 3. Rejected |
| 5 | edge-case | copyFailed stays after the link changes | low | The field always shows the current `v.link`; Generate (the only way to a new link) shows only with no link, when the field is hidden. Rejected |
| 6 | edge-case | Banner Try again while the re-read runs | false | The re-read path sets `failed` false before `reload()`, so the banner is gone while it runs |
| 7 | edge-case | Job origin with trailing slash or query renders stacked | low | Origin URLs come from app code (`jobUrlOf`, `returnStateOf`); same check as EstimatePage. Rejected |
| 8 | blind | document-footer.scss comment still lists estimate_rejected_360 | low | Real; direct correction. Patch |
| 9 | blind | estimate-footer.scss copies the desktop bar padding of document-footer.scss | low | Two-rule duplication; fix adds a mixin. Rejected |
| 10 | blind | EstimateFooter has no spec of its own | low | All branches covered through estimate-page specs (Draft, Rejected/Revise, Approved, Canceled, focusCopy). Rejected |
| 11 | blind | Edit invoice loses the return target on a deep link | false | Matches the matrix ("history back keeps the Invoice's target") and the doc comment states the URL fallback; stub until 5.7 |
| 12 | blind | document-line comment contradicts the BA mockup colours | false | The reworded comment cites decision 7/BUG-017 for colour; the mockup reference now covers only price and chip layout |
| 13 | blind | readsAgainAfterGenerate tests miss cause-409, bare 409, swagger(400) | low | Real gaps; tests only. Patch |
| 14 | blind | InvoicePage duplicates EstimatePage's generate/copy flow | low | Deliberate twin per Design Note 5.3-T2; extraction is a refactor beyond a direct fix. Rejected |
| 15 | blind | copyFailed never reset | low | Same as 5. Rejected |
| 16 | blind | JOB_STATUS_SAVE_ERROR_MESSAGE named for another action | low | Pre-existing on the Estimate screen; text is right. Rejected |
| 17 | blind | api-client.ts and openapi.json modified by line endings | false | Not in the diff and not committed (commit by exact paths) |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: all green, 0 failed tests
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: exit 0
