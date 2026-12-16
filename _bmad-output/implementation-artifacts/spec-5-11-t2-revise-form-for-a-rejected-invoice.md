---
title: 'Revise form for a Rejected Invoice, with the Customer''s comment (5.11-T2)'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: '2dec22f565f80b023086e2a7555cfcba30f608f9'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story11/design-note-revise-form-for-a-rejected-invoice.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The server can revise a Rejected Invoice (`POST /api/invoices/{id}/revise`, 5.10/5.11-T1, `reviseInvoice` is generated), but the client has no form for it. The Provider cannot change the Line items and start a new link.

**Approach:** As the approved design note: a new `FormMode` `reviseInvoice` in the shared document form, at the route `/jobs/:jobId/invoices/:id/revise`, with the Customer's comment pinned on top, no Delete, Cancel and an always-active Save. Save calls `reviseInvoice` through `DocumentFormService` and returns to the Invoice screen. Tests first, as failing Vitest specs.

## Boundaries & Constraints

**Always:**
- One new entry in `MODES`: kind `invoice`, reads `saved`, required status Rejected, `originDefault` and `back` `job`, closes to and saves to `saved`, `canDelete` false, `pinsComment` true, `savesUnchanged` true. Every `switch` over the mode (`saveRequest`, `modeRefusalOf`) handles it.
- Save is active once the form is read with at least one Line item, even with no changes; `dirty` still decides "Discard changes?". The comment reuses `DocumentComment` ("{first name} asked:", quoted; spaces only shows nothing). No status chip, no Delete.
- Save sends `{ items, version }` with the version as read. A Taxable item with no tax rate opens "Set up tax rate" first. Success, Cancel and Discard leave with `backTo(savedUrl())`; the Invoice screen reads again.
- Failures: no signal gives the save banner and the values stay; `409` gives the conflict banner with **Reload**; `400 invoice.not_revisable` on `id` closes the form to the Invoice screen with no banner; `404` as in `editInvoice`. An Invoice that is not Rejected opens its screen in place of the form, also after Reload.
- The Estimate's `revise`, the new, edit and Edit invoice modes and their specs pass unchanged.

**Never:** Change the server, `openapi.json`, the generated client, the Customer's page code or the Reject flow; build the **Revise** button or the Rejected Invoice screen (they wait for 5.10-T2); add packages; write real people's names in tests or docs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | Rejected Invoice at `/jobs/:jobId/invoices/:id/revise` | Saved lines, "{name} asked:" and the quoted comment on top, Cancel and Save, no Delete, no chip | Read fails: "Couldn't load…" with Try again |
| Save, no changes | Form read, 1+ rows | One `POST …/revise` with the same rows and the version; Invoice screen reads again | none |
| Taxable, no rate | Rate 0 | "Set up tax rate" pop-up, nothing sent | none |
| Close | Cancel, "‹ Job" or Back | No changes: closes at once, Invoice stays Rejected; with changes: "Discard changes?" | none |
| Not revisable | `400 invoice.not_revisable` on `id` | Form closes, Invoice screen reloads, no banner | none |
| Stale | `409` | Conflict banner with Reload | Reload reads again, drops typing |
| Wrong status | Pending, Paid or Canceled Invoice opened at `/revise` | Goes to the Invoice screen | none |
| Edit unaffected | Rejected Invoice at `:id/edit` | Goes to the Invoice screen (Pending required) | none |

</frozen-after-approval>

## Code Map

All under `src/client/src/app/` unless noted.

- `shared/documents/document-form-page/document-form-page.ts` -- `FormMode` (line ~190) and `MODES` (~227): add `reviseInvoice`. `formModeOf` (~322): the `kind` invoice branch returns `reviseInvoice` when `route.data[REVISE_DATA_KEY] === true`, else edit. `saveRequest` (~1166), `modeRefusalOf` (~1370, beside `editInvoice`: add a `reviseInvoice` case closing with `backToSaved()` on `isInvoiceNotRevisable`, `404` as `leaveGone`), `view` comment (~702: cast to `EstimateResponse` is wrong for an Invoice; both responses have `customerComment`, type it as `SavedDocument`), `dirty` (~724, `taxChanged` stays edit-only), the class doc (~388). The status check, `reloadSaved` (~1298), `awayTarget` (~627), Delete, history and totals are shared and need no change. Add `isInvoiceNotRevisable` next to `isInvoiceNotPending` (~1822), using `ApiFieldErrorCode.Invoice_not_revisable`.
- `shared/documents/document-form.service.ts` -- add `reviseInvoice(id, version, items)` on `invoices.reviseInvoice(id, { items, version })`, like `updateInvoice`. Not in `features/invoices/invoice.service.ts`: `shared/` never imports a feature (as 5.7/5.8-T2).
- `features/invoices/invoices.routes.ts` -- add `:id/revise` before `:id`, title "Revise invoice", `data: { fullScreen: true, ...kindData('invoice'), [REVISE_DATA_KEY]: true }`, the same lazy `DocumentFormPage`.
- `shared/documents/document-views.ts` -- `invoiceUrlOf`, `REVISE_DATA_KEY` already exist; reuse.
- `api/error-messages.ts` and `api/generated/` -- `invoice.not_revisable` text and `reviseInvoice` already exist; do not edit. Run `npm run api:generate` and expect no diff.
- Pattern for the new specs: `features/estimates/estimate-form-page/estimate-form-revise.spec.ts` (every row of its matrix) and `features/invoices/invoice-edit-form.spec.ts` (`INVOICES_ROUTES` host, `InvoicesHost`, real Invoice and Job screens, `savedInvoice` with `status: Rejected`, `rejectedOn` and `customerComment`).
- `layouts/invoice-revise/` -- reference mockups; do not edit.
- `.claude/rules/client.md` and `CLAUDE.md` Project Structure -- add the Revise invoice mode and `:id/revise` to the invoices and documents lines; a Tech Stack row only if a version changed (none expected).

## Tasks & Acceptance

**Execution:**
- [x] `features/invoices/invoice-revise-form.spec.ts` -- write the failing tests first, one for each row of the matrix plus "Edit on a Rejected Invoice goes to its screen", "a comment of only spaces shows no quote", and "a trip to Settings and back keeps the changes" -- the note orders tests before the build
- [x] `shared/documents/document-form.service.spec.ts` -- failing test: `reviseInvoice` sends `POST /api/invoices/{id}/revise` with `{ items, version }`
- [x] `features/invoices/customer-invoice-page/customer-invoice-page.spec.ts` -- one test: open on a Rejected Invoice, a higher version appears, Refresh reads a Pending one, "This invoice was just updated." goes, Reject and Pay return (no code change expected)
- [x] `document-form.service.ts`, `invoices.routes.ts` -- add `reviseInvoice` and the `:id/revise` route -- plumbing
- [x] `document-form-page.ts` -- the `reviseInvoice` mode as listed in the Code Map -- the feature
- [x] Docs -- `.claude/rules/client.md`, `CLAUDE.md` -- project flow step 6

**Acceptance Criteria:**
- Given a Rejected Invoice, when `…/invoices/:id/revise` opens, then the form shows the saved lines, "{first name} asked:" with the quoted comment, Cancel and Save, and no Delete or chip.
- Given an unchanged revise form, when Save is tapped, then one `reviseInvoice` call is made with the read version and the Invoice screen reads again.
- Given the Estimate's revise, new, edit and Edit invoice forms, then their existing specs pass unchanged.
- Given the matrix failures, then the form shows the behaviour in the matrix, with no banner for `invoice.not_revisable`.

## Implementation Notes

- Built by a subagent; `npm run check` passed (211 files, 4172 tests; 4173 after the review fixes); `api:generate` gave no diff. `invoice-revise-form.spec.ts` has 21 tests (every matrix row, `it.each` for the wrong statuses). `CLAUDE.md` has no per-folder detail to change; only `.claude/rules/client.md` changed. `client.md` fails Prettier, which is outside the client's `format:check`.
- Part 2 (developer, 15 Dec 2026): 5.10-T2 is now in the branch, so the **Revise** button is built too: `invoice-page.ts` `revise()` opens `…/revise` as a new entry with the return target, replacing the "Coming soon" stub; its tests are in `invoice-page-answers.spec.ts` (two tests, red first, then green). `client.md` line for the Invoice screen updated. The "Never" line about the button above was true at approval and no longer applies. Acceptance for the button: given a Rejected Invoice on screen, when **Revise** is tapped, then the Revise invoice form opens once, as a new history entry, with the screen's return target; nothing opens while the Invoice is read again or Paid in cash is sending.
- Part 3 (second review, 15 Dec 2026): `invoiceReviseUrlOf` (in `document-views.ts`) replaces the concatenated URL; `revise()` ignores a second tap and a tap while the Invoice loads or Paid in cash sends; the shared `case` of `editInvoice` and `reviseInvoice` in `modeRefusalOf` is split, and one `hasFieldCode` helper replaces the copied predicates; new specs: Reload after a second Reject pins the newest comment, a direct URL with no return target, three 400 bodies that are not `invoice.not_revisable`, every revise route has `:id`, the double tap, the header "Invoice I-0001" with "‹ Job", and a Revise opened from the Invoices list (the form says "‹ Job"; Save and Cancel return to the Invoice screen, which keeps "‹ Invoices", as the Edit invoice form).
## Spec Change Log

- 15 Dec 2026, developer: the Revise button on the Rejected Invoice screen is added to this task (5.10-T2 is available locally). The frozen "Never" clause naming the button is lifted by this instruction; nothing else in the frozen block changes.
- 15 Dec 2026, developer: the empty `tel:` link of `layouts/invoice-revise/source/customer_page_after_revise.html` is given the number it shows (`tel:5550102000`); the "do not edit" mark of that folder is lifted for this one fix.

## Review Triage Log

Layers: blind-hunter, edge-case-hunter, verification-gap (none skipped).

| # | Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- | --- |
| 1 | No test that a Settings tax change leaves Cancel with no dialog in revise (verification-gap) | medium | patch (fixed) | Only `edit` counts `taxChanged`; test added with profile rate 9 against the saved 8.25. |
| 2 | Doc comments for `kind` and `savedId` omit `reviseInvoice` (edge, verification-gap) | low | patch (fixed) | Comments updated. |
| 3 | Double tap on Save untested for revise (blind, edge) | low | reject | `save()` returns on `sending` (shared by every mode); same finding rejected in 4.11-T2. |
| 4 | Refused 400 and `tax_rate_required` untested for revise (blind, edge) | low | reject | `modeRefusalOf` returns `null` for them and the shared banner path is covered by the other mode specs; the tax pop-up is tested here. |
| 5 | `isInvoiceNotRevisable` should ignore the field (edge) | false | reject | Server sends `invoice.not_revisable` on `id` (`InvoicesController` remarks); same rule as `isInvoiceNotPending`. |
| 6 | Form stays open if the return navigation fails after a good Save (edge) | false | reject | Shared by every mode and unchanged by this task; `backTo` resolves in place when the entry before is not the screen. |
| 7 | Ternary on `this.mode` in the merged `editInvoice` and `reviseInvoice` case; duplicated predicate (blind) | low | reject | Two modes, one line each; a `ModeSpec` field or a split case adds more than it saves. |
| 8 | Revise button contract (`returnTarget`) undocumented (blind) | false | reject | The form reads the return target as the edit form does (`originOf`); the button is 5.10-T2. |
| 9 | No toast or label after a Revise Save (blind) | false | reject | Design note: the screen shows Pending with Copy link; nothing is sent to the Customer. |
| 10 | Customer's-page test has no matching source change (blind) | false | reject | The design note says "No code; only tests", and the spec lists it as a test-only task. |
| 11 | Fragile test details, "no chip" by page text, the Edit-on-Rejected test in the revise spec (blind) | low | reject | Same helpers and style as `invoice-edit-form.spec.ts`; a rewrite is no direct fix. |
| 12 | `client.md` lines grow; `CLAUDE.md` untouched (blind) | false | reject | `CLAUDE.md` has no per-folder detail; the edit is the pattern of earlier tasks. |
| 13 | Comment cast dropped; `estimate` name (blind) | false | reject | `SavedDocument` carries `customerComment` for both; the build and lint pass. |

## Design Notes

The note names "invoices.service.revise"; the call goes to `DocumentFormService.reviseInvoice` instead, because the form's calls live there and `shared/` cannot import `features/invoices/invoice.service.ts`. The design note's Option A (`DocumentFormService` picks the service by kind) is met by `saveRequest` choosing `reviseInvoice` by mode.

## Verification

**Commands:**
- `cd src/client && npx ng test --watch=false --include src/app/features/invoices` -- expected: the new specs fail before the build and pass after it
- `cd src/client && npm run check` -- expected: format check, lint, tests and build pass
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: no diff

**Manual checks (if no CLI):**
- On a Rejected Invoice tap **Revise**: the form opens with the comment on top and Save active; Save shows the Invoice screen as Pending. The same form opens by the URL `/jobs/{jobId}/invoices/{id}/revise`.
