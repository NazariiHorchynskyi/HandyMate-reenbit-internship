---
title: '5.10-T2 Reject on the Customer''s Invoice page, and the answers and Paid in cash on the Provider''s screens'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: 'f82c8f9737a6850479140b1310b713e7f6ed826e'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story10/design-note-reject-on-the-customers-invoice-page-and-paid-in-cash.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customer can't reject an Invoice (**Reject** shows "Coming soon"), and the Provider's Invoice screen can't show a Rejected or Paid Invoice's answer or mark one paid in cash (**Paid in cash** shows "Coming soon"). The server is done (5.10/5.11-T1, 5.9-T1).

**Approach:** Build the client of the approved design note 5.10-T2 to the approved layouts in `layouts/customer-invoice-reject/`. First move the Estimate page's reject sheet into a shared `CustomerRejectSheet` that owns the sending cycle and takes the request as a `send` function; then commit failing tests; then build Reject on the Invoice page, the Provider's Rejected and Paid screens, Paid in cash and the Job card's paid date.

## Boundaries & Constraints

**Always:** The note's decisions. The sheet imports nothing from `features/`; each page's `send(comment)` does its own request and returns `done | failed | invalid(message)`. The comment lives on the page (`model`), so it survives closing. Dates via `formatDate` from `YYYY-MM-DD` text. The comment shows by interpolation only. One request at a time for Reject and for Paid in cash. The Estimate Customer page spec passes with **no change**; other existing specs keep their expectations except the stubs this task replaces: `customer-invoice-page.spec.ts` "Reject shows the toast…" (:426) and the toast check in "while the banner is up… Reject still works" (:585); `invoice-page-link.spec.ts` "a tap shows the toast "Coming soon"…" (:272) and the Rejected case of "%s shows its chip, no footer button and no Paid in cash" (:341, Rejected now has **Revise**).

**Never:** The Revise form or request (5.11-T2: **Revise** shows "Coming soon"); Pay or the Payment page; server, `openapi.json` or generated-client changes; a grab handle; a "Canceled" date on the Job card; changes to the Estimate Provider screen.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open sheet | Pending, tap **Reject** | "What would you like changed?", ✕, field (text kept from before), "Required · up to 1,000 characters", **Send** inactive while blank | N/A |
| Close | ✕ / Esc / scrim | Nothing sent; focus on **Reject**; text kept | Ignored while sending |
| Too long | > 1,000 after trim | "This is too long. Please shorten it." under the field, no request | Typing clears it |
| Send | 200 | `POST …/reject` `{ version, comment: trimmed }` once; amber "You rejected this invoice on MM/DD/YYYY.", no bar; focus on the page (`keepFocus`) | N/A |
| Changed | 409 `resource.changed_elsewhere` | Sheet closes; "This invoice was just updated." + Refresh | N/A |
| Answered | 409 `invoice.already_answered` | Saved answer (quiet read, else `invoiceAnswer`), no bar | N/A |
| Gone | 404 / 410 | Only "This link has expired." / "This invoice was canceled." | N/A |
| Field | 400 `invoice.comment_*` on `comment` | Message under the field | N/A |
| No signal | status 0, 429, 5xx, timeout with no answer | Sheet stays: "Couldn't send. Check your signal and try again." + **Try again**; comment kept | Try again sends again |
| Rejected (Provider) | `status` Rejected | Rejected chip; "Dana asked:" + `"comment"` (straight quotes since BUG-030; was curly) above the sheet; **Revise** bar → "Coming soon"; no Edit, footer link buttons or Paid in cash | N/A |
| Paid (Provider) | `paidOn`, `paymentMethod` Online / Cash | Paid chip; "Paid MM/DD/YYYY" / "Paid in cash MM/DD/YYYY" row under Total; no buttons, no Edit | N/A |
| Paid in cash | Pending (with or without link) | Dialog "Paid in cash?", "Invoice I-0001 for **Total $187.43**", **Yes, paid** / **Cancel** (focus on Cancel); Cancel/Esc/scrim send nothing | N/A |
| Yes, paid | 200 | `POST /api/invoices/{id}/paid-in-cash` `{ version }` once; body shown: Paid, "Paid in cash …" row, no buttons | N/A |
| Yes, paid fails | 400 `invoice.not_pending` / 409 / 404 | Dialog closes; the Invoice is read again | N/A |
| Yes, paid fails | status 0, 5xx | Dialog closes; danger banner "Couldn't save. Check your signal and try again." + **Try again** (sends again), shown with or without a link | N/A |
| Job | Completed, `paidOn` | Card "Created …", Completed chip, "Paid MM/DD/YYYY"; Invoice row Paid / Rejected label | N/A |

</frozen-after-approval>

## Code Map

Paths under `src/client/src/app/`.
- `features/estimates/customer-estimate-page/customer-estimate-page.{ts,html,scss}` -- source of the sheet: html :68-116; ts state :159-188, `reject`/`closeReject`/`commentEdited`/`sendReject` :355-389, shared `send` :396, `failed` :426-493 (order: already answered → changed elsewhere (picks the button by `rejectingState`) → 404/410 → timeout → `commentFieldError` :510 → other 4xx except 408/429 refresh → failed), `closeAnswering` :522. scss :58-68, :99-139 (`.send-failed` is also the dialog's). `REJECT_COMMENT_MAX_LENGTH` :64 (re-export). Approve keeps the page's `sending`/`sendFailed`.
- `customer-estimate-page.spec.ts` -- Reject block :756-1098 uses DOM/role/text only (`[role="dialog"]`, `textarea`, `controlsNamed`, `app-sheet .scrim`, the Sheet's `.footer`); must stay unchanged and green.
- `shared/ui/sheet/sheet.ts` -- `heading`, `compact`, `titleAtStart`, `closeRequested(reason)`; `[appSheetFooter]` is an ng-content select; `data-sheet-initial-focus`; it refocuses its opener on destroy (no footer focus helper needed); no handle.
- `shared/documents/customer-link/` -- new `customer-reject-sheet/` here (siblings: answer line, banner, end card, `customer-request.ts`).
- `features/invoices/customer-invoice-page/customer-invoice-page.{ts,html}` -- `reject()` stub :224, `COMING_SOON_MESSAGE` :41 (remove if unused), footer at html :35-43.
- `features/invoices/customer-invoice.store.ts` -- `read(timeoutMs?)` (quiet read → `{kind:'invoice'|'failed'}`), `show`, `end`, `markUpdated(sentVersion)`, `reload`, `invoice()`, `token()`, `isPendingInvoice`.
- `features/invoices/payment-page/payment-page.ts` -- `payFailed` :175-229 is the outcome logic to mirror (`PAY_CHECK_TIMEOUT_MS` in the service).
- `features/invoices/customer-invoice.service.ts` (+ spec) -- add `reject(token, version, comment)` via `PublicInvoicesClient.rejectPublicInvoice(token, { version, comment })`, `CUSTOMER_REQUEST_TIMEOUT_MS`.
- `api/api-errors.ts` -- `isInvoiceAlreadyAnswered`, `isChangedElsewhere`, `isNotFound`, `isGone`, `statusOf`, `problemOf`, `readsAgainAfterGenerate(error, fieldCode)` (404, 409, 400 with that field code). `api/error-messages.ts` -- `ANSWER_SEND_ERROR_MESSAGE`, `errorMessageFor`, `Invoice_comment_*` texts, `JOB_STATUS_SAVE_ERROR_MESSAGE`.
- `features/invoices/invoice-page/invoice-page.{ts,scss}` -- inline template :94-151; `view` :203-246 (add comment, paid row data); `rxResource` `invoice` (`set`, `reload`); `generate()` :271-301 is the pattern for the cash call; the existing banner shows only `failed() && v.pending && !v.link`; `paidInCash()` :324.
- `features/estimates/estimate-page/estimate-page.ts` :127-141, `.scss` :51 -- how `app-document-comment` is placed; `estimate-footer.ts` :41-45 -- the Revise bar (`app-sticky-action-bar`, `.primary`, desktop padding in its scss).
- `shared/documents/document-sheet/document-sheet.{ts,html}` -- `approvedOn` :146 → `approvedDate` → `app-document-totals [approvedOn]`; `shared/documents/document-totals/document-totals.{ts,scss}` -- the `total-line approved` row (label hard-coded "Approved on", scss :60-66).
- `shared/ui/confirm-dialog/confirm-dialog.ts` -- `heading`, `actionLabel`, `keepLabel`, `actionVariant`, `busy`, `confirmed`, `cancelled`, ng-content; focus on keep. Approve's usage: `customer-estimate-page.html:45-66`.
- `features/invoices/invoice.service.ts` (+ spec, `HttpTestingController`) -- add `payInCash(id, version)` via `InvoicesClient.payInvoiceInCash(id, { version })`.
- `features/invoices/invoice-page/invoice-page{,-link}.spec.ts` -- stubs `InvoiceService` `{ get, generateLink }`; helpers in the link spec (`invoice`, `linked`, `offline`, `button`, `chip`, `whole`, `expectNoFooterButton`, `toastText`). Fixture `savedInvoice` in `shared/documents/documents.testing.ts:188` (total 282.43, customer "Maple Grove Townhomes").
- `features/jobs/job-card/job-card.{ts,html,scss}` -- inputs `description`, `createdOn`, `status`; `.meta` row. Used only in `job-page.html:70-75`. `job-page-status.spec.ts:262` regex `Created 11/18/2026\W*(Active|Completed|Canceled)` runs on a Job with `paidOn`: the paid line must come after the chip in the DOM. Wording as `job-row.ts:43-58`.
- `features/jobs/invoice-part/` -- labels already right (`invoice-part.spec.ts:143`); job-page specs have no Rejected/Paid Invoice yet.

## Tasks & Acceptance

**Execution:**
- [x] `shared/documents/customer-link/customer-reject-sheet/{customer-reject-sheet.ts,.scss,.spec.ts,reject-send-result.ts}`, `features/estimates/customer-estimate-page/*` -- the shared sheet (inputs `send`, `comment` model; outputs `closeRequested`, `finished`) with the 4.8-T2 DOM and texts; the Estimate page on it, its `failed()` turned into one mapping used by Approve and by its `send` function; a sheet spec with a stubbed `send` -- commit "Move the customer page's reject sheet into shared code"; Estimate spec unchanged and green.
- [x] Specs: `customer-invoice-page.spec.ts` (Reject rows of the matrix, the 409/answered/gone/field/no-signal cases, markup as text, double tap, focus), `customer-invoice.service.spec.ts`, `invoice.service.spec.ts`, `invoice-page-link.spec.ts` + a new `invoice-page-answers.spec.ts` (Rejected, Paid rows, Paid in cash dialog and outcomes, banner with a link), `document-totals` / `document-sheet` specs (paid rows), `job-card.spec.ts`, `job-page-invoice.spec.ts` (Rejected and Paid rows, Completed with date) -- failing tests with minimal compile stubs -- commit "Add failing tests for reject invoice and paid in cash screens".
- [x] `customer-invoice.service.ts`, `customer-invoice-page.{ts,html}` -- `reject` and the page's `send` function mirroring `payFailed` (quiet read with `PAY_CHECK_TIMEOUT_MS` on timeout), sheet shown while `rejecting`.
- [x] `document-totals.{ts,scss}`, `document-sheet.{ts,html}` -- `paidOn` and `paidInCash` inputs: a row like "Approved on" labelled "Paid" / "Paid in cash".
- [x] `invoice.service.ts`, `invoice-page.{ts,scss}` -- comment box (Rejected only), Revise bar ("Coming soon"), paid row, Paid in cash dialog and call with its own failure state and banner.
- [x] `job-card.{ts,html,scss}`, `job-page.html` -- `paidOn` input; "Paid MM/DD/YYYY" for Completed, after the chip in the DOM, laid out under "Created".
- [x] `.claude/rules/client.md`, `CLAUDE.md` -- only if they list the moved or new folders.

**Acceptance Criteria:**
- Given the Estimate Customer page spec, when it runs after the refactor, then it passes with no change.
- Given `CustomerRejectSheet`, when its imports are read, then none is from `features/`.
- Given a Rejected Invoice with `<b>x</b>\nline` as comment, when the Provider opens it, then the text shows literally with the line break.
- Given any screen of the matrix, when compared at 360 px and 200% text, then it matches `layouts/customer-invoice-reject/`.

## Implementation Notes

- Commits: `9831edc2` (shared `CustomerRejectSheet`, Estimate page on it; its spec unchanged), `d98303fb` (failing tests with compile stubs; 49 failed), `504e5ba9` (the build with the first review patches). The fixes of the second review (`/bmad-review`, 15 Dec 2026: findings chosen by the developer) follow in their own commit.
- `REJECT_COMMENT_TOO_LONG_MESSAGE` in `api/error-messages.ts` backs both `*_comment_too_long` codes and the sheet's own check (same text).
- The Estimate page's `failed(error, 'approve' | 'reject')` returns a `RejectSendResult`; Approve keeps its own `sending`/`sendFailed`. Side effect: a `400` on `comment` during Approve (no comment is sent, so not reachable) now shows "Couldn't send…" in the dialog instead of a field error the dialog never showed.
- Paid in cash failures reuse `readsAgainAfterGenerate(error, Invoice_not_pending)`; its own `cashFailed` banner shows with or without a link.
- Job card: CSS grid, the chip spanning both rows; "Paid …" after the chip in the DOM (`job-page-status.spec.ts:262`).
- Review patches: focus moves to the page (`#page`, `tabindex=-1`) after Paid in cash succeeds or reads again; Generate link and Paid in cash each clear the other's banner; five Reject failure tests, banner focus and a real markup test added. Checked by hand by the developer on 15 Dec 2026 (the manual check flows, 360 px and 200% text against `layouts/customer-invoice-reject/`): no issues.
- Verified: `npm run check` (format, lint, 212 files / 4,203 tests, build) passes (after the review patches: 212 files / 4,211 tests); `api:generate` no change; `npm audit --audit-level=high` exit 0.

## Spec Change Log

## Review Triage Log

| Source | Finding | Verdict | Evidence / route |
|---|---|---|---|
| verification-gap + blind | Invoice Reject: a non-comment 4xx (e.g. 400 on `version`) → `readAgain`, and 408 → `failed`, untested | medium | Pre-verified: no Reject test stubs those statuses; the Estimate twin has one (`customer-estimate-page.spec.ts:911`). Route: patch (tests). |
| verification-gap + blind | Invoice Reject: 409 already answered with no answer anywhere → `readAgain` untested | medium | Pre-verified: both already-answered tests exit earlier; the deliberate difference from the Estimate page is unprotected. Route: patch (test). |
| verification-gap + blind | Invoice Reject: timeout whose quiet read gives 404/410 → card, and the read's `PAY_CHECK_TIMEOUT_MS` limit, untested | medium | Pre-verified: both timeout tests answer the read at once. Route: patch (two tests). |
| verification-gap + blind | Paid in cash: focus on the save banner after a failure not asserted | low | Pre-verified: the failure `it.each` never checks `activeElement`; the Generate link twin does. Route: patch (assertion). |
| blind | Reject is sent while the page knows it is stale (banner up), certain to 409 | low | Real but intended: Design Note 5.10-T2 decision 2 and 5.9-T2 keep Reject usable while the banner is up; its 409 shows the banner again. Rejected: the fix changes the approved design. |
| blind | `invoiceAnswer` fallback keeps the old version, so a later check raises "just updated" over the answer | low | `show()` keeps the sent version; the next `seen()` raises the banner. Only when the quiet read after the 409 fails; Refresh then shows the true state; Pay does the same (carried from the 5.9-T2 triage). Rejected. |
| blind | `sendReject`/`rejectFailed` never check `destroyRef.destroyed`; a late answer changes the store the Payment page shares | false | The sheet is modal, so **Pay $X** can't be tapped while Reject sends; leaving `/i/` destroys the layout's store too, and `reload()` checks `destroyRef` (`stale()`). |
| blind + edge | Focus falls to `<body>` after a successful Paid in cash (and after its read again): the opener and footer go | medium | `ConfirmDialog` returns focus to **Paid in cash**, which the Paid screen no longer has; no focus handling after `invoice.set`/`reload`. Route: patch. |
| blind + edge | Two identical "Couldn't save…" banners can show; `cashFailed` is never cleared by Generate link | low | `failed()` and `cashFailed()` are independent; after a cash failure a successful Generate link leaves the cash banner up. Direct fix: each action clears the other's failure when it starts. Route: patch. |
| blind | `readsAgainAfterGenerate` keeps its name though Paid in cash uses it | low | No caller misled today; the doc comment names both uses; a rename touches the Estimate screen. Rejected. |
| blind | Paid in cash: Cancel/Esc/scrim while paying and the banner's busy Try again untested | low | `ConfirmDialog` ignores cancel while `busy` (its own spec) and `Banner` owns its busy state; the screen guard is a second layer. Banner focus grouped with the gap above. Rejected for the rest. |
| blind | `invoice-page-answers.spec.ts` header still says "Red by design until the build" | low | The build is in the same diff. Route: patch (delete the line). |
| blind | The Customer page's "sends markup as text" test is vacuous | low | The stub answers `customerComment: 'x'` and the page never renders the comment, so `querySelector('img, b')` passes regardless. Route: patch (assert the request carries the markup unchanged). |
| blind | `DONE`/`FAILED`/`commentFieldError` copied in both Customer pages; Approve uses `RejectSendResult` | low | The two parsers check different codes (estimate vs invoice); no named divergence. Rejected. |
| blind | The shared sheet has fixed ids `reject-comment*` | low | One sheet per page, the same ids as before the move; per-instance ids add surface. Rejected. |
| blind | `client.md` Job card wording now misreads; new files not listed | low | Agent-context file. Route: defer. |
| blind | `paidOn` means `YYYY-MM-DD` on the sheet but `MM/DD/YYYY` on the totals | low | Mirrors the existing `approvedOn` pair; no caller passes the wrong format. Rejected. |
| edge | A version check ends the page (404/410) while Reject is in flight; a late 200 shows the Invoice over the card | low | `answered()` calls `store.show` with no state check. Needs the link to die during the send while the reject itself succeeds; the server answers the same cause with 404/410. Guard adds branches. Rejected. |
| edge | Refresh during the send, then 409 → banner over the latest version | false | Refresh is in the banner behind the modal sheet; it can't run while Reject sends. |
| edge | 409 already answered with the banner up and `invoiceAnswer` → banner stays above the answer line | low | Same root as the `invoiceAnswer` version row; Refresh shows the true state. Rejected. |
| edge | `readAgain`'s reload fails (no signal) → sheet closes, still Pending, no message | low | `reload()` keeps what is shown on such a failure. Needs a non-comment 4xx or an answer-less 409 followed by a failed read; **Reject** and the kept comment remain. Fix needs `reload` to report failure. Rejected. |
| edge | Generate link and Paid in cash in flight together; the last answer wins | low | The server's version check lets only one succeed; the other reads again. Needs both taps within one request. Rejected. |

## Design Notes

```ts
export type RejectSendResult =
  | { readonly kind: 'done' }      // the page showed the answer, banner or card: the sheet emits `finished`
  | { readonly kind: 'failed' }    // "Couldn't send…" + Try again
  | { readonly kind: 'invalid'; readonly message: string };
// <app-customer-reject-sheet [send]="sendReject" [(comment)]="comment" (closeRequested)="closeReject()" (finished)="rejecting.set(false)" />
```
A rejected `send` promise counts as `failed`. The page passes an arrow-function field so `this` is bound.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
- `cd src/client && npm run api:generate` -- expected: no change in `src/app/api/generated`.
- `cd src/client && npm audit --audit-level=high` -- expected: no new findings.

**Manual checks (if no CLI):**
- 360 px and 200% text: the screens match `layouts/customer-invoice-reject/`.
