---
title: 'Estimate and Invoice forms: handle changes made meanwhile on another device or by the Customer (#634)'
type: 'bugfix'
created: '2026-12-17'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'a0089b97cc9b22dc319c06a6a84c77b3da752db6'
context:
  - '{project-root}/docs/design/epic4/story5/design-note-forms-changed-meanwhile-on-another-device-or-by-the-customer.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** When the Job or the document changes while the shared document form is open (another device, or the Customer answering), the forms open the wrong screen with no message, hang on Reload, or offer a Try again that can never work. Edit invoice also misses a Settings tax change.

**Approach:** Client-only fix in `DocumentFormPage`, following the approved design note: one gate for "the Job got an Estimate" (decision A1), one Save-refusal branch for both new forms from a Job (B1), only the Job read's `404 resource.not_found` on Reload or open goes back to the Job (C2; renegotiated by the developer after the review, 17 Dec 2026, was C1: any `404`), and two new `ModeSpec` fields, `leftStatusToast` and `countsTaxChange` (D1). Failing tests first, then the build.

## Boundaries & Constraints

**Always:** Toasts show with `{ icon: false }` and only once the form has left (`this.leaving` still true after `leave`). Texts come from `ERROR_MESSAGES`; the one new constant is "This job no longer exists.", the Job screen's own words. The new forms' 404 on Save, Reload and open is tested by its code (`resource.not_found`) on the Job's answer; a bare 404 stays a failed Save, a kept banner or a failed load, each with Try again, and a failed profile read is never a deleted Job. Existing specs of the old behaviour are rewritten to the new behaviour, not deleted.

**Never:** Server, API client or `openapi.json` changes; changes to the forms from the Estimates or Invoices list (`fromList`, `invoiceFromList`); a toast when a form opens on a document already in another status (stale URL), or on a Delete refused with a plain `409`; a toast for the Invoice form on `job.locked`, `job.completed_locked` or `job.invoiced` (unchanged; the server never answers a new Invoice with `job.invoiced`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| New Estimate, Job got an Estimate | Save → `409 estimate.already_exists`; or Reload / open reads an Active Job with an Estimate | Back to the Job, toast "This job already has an estimate." | No read of the Job after the refusal; no toast if the way back does not happen |
| New Estimate, Job deleted | Save → `404 resource.not_found` | Back to the Job, no banner, no toast | Bare 404 → "Couldn't save…" with Try again |
| New Estimate or Invoice, Job deleted | Reload, or the Job read of the form's load on open, answers `404 resource.not_found` | Back to the Job, no toast (Job screen shows "This job no longer exists.") | Open: when the way back fails, "This job no longer exists." with Try again, which tries again. A bare 404 keeps the Reload banner and the items, or is "Couldn't load…"; a profile 404 is "Couldn't load…" |
| Edit estimate | Save → `estimate.not_draft` or `estimate.invoiced`; Delete → the same; Reload reads non-Draft; Save or Delete → plain `409` and the re-read shows another status | Estimate screen, toast "This estimate can't be changed any more." | Delete or Save `409` and the re-read: still a Draft → screen with no toast (Delete) or the banner (Save); `404 resource.not_found` → the origin; a bare 404 → as still a Draft |
| Edit invoice | Save or Delete → `invoice.not_pending`; Reload reads non-Pending | Invoice screen, toast "This invoice can't be changed any more." | — |
| Revise estimate | Save → `estimate.not_revisable` or `estimate.invoiced`; Reload reads non-Not approved | Estimate screen, toast "This estimate can't be revised any more." | — |
| Revise invoice | Save → `invoice.not_revisable`; Reload reads non-Rejected | Invoice screen, toast "This invoice can't be revised any more." | — |
| Edit invoice, tax changed | Taxable Line item, Settings rate or name differs from the saved one, no item change | Save active; Cancel asks "Discard changes?" | Rate 0 → not a change (`taxChanged`) |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/documents/document-form-page/document-form-page.ts` -- the only production file.
  - `ModeSpec` / `MODES` (~205–345): add `leftStatusToast: string | null` (edit `Estimate_not_draft`, revise `Estimate_not_revisable`, editInvoice `Invoice_not_pending`, reviseInvoice `Invoice_not_revisable`, others `null`) and `countsTaxChange: boolean` (true for edit, editInvoice).
  - `AwayTarget` (~180): drop the `'estimate'` member. `awayTargetOf` (~1747): an Active Job with an Estimate returns `{ kind: 'job', toast: ERROR_MESSAGES[Estimate_already_exists] }`. `leaveFor` (~1614): drop the `'estimate'` branch. Remove `openExisting` (~1577); keep `openEstimate` (used by Save).
  - `dirty` (~749): replace `this.mode === 'edit'` with `this.spec.countsTaxChange`.
  - `gone` (~687) / constructor effects (~813): add a `jobGone` computed (`spec.reads === 'job'`, data error, `isNotFound`) whose effect runs `goAway({ kind: 'job' })`; `state` shows loading while it is true.
  - `reload()` (~1238): in the catch, an `isNotFound` failure leaves with `leaveFor({ kind: 'job' })`.
  - `reloadSaved()` (~1329) and `modeRefusalOf` cases `edit`/`revise` and `editInvoice`/`reviseInvoice` (~1400–1450): after `leave(backToSaved)` call a new private `showLeftStatusToast()`, for the status codes only (not the 404 branches).
  - `modeRefusalOf` `new` + `newInvoice` (~1379, ~1474): merge into one case using a new module function `jobTakenToastOf(kind, problem)` (estimate: `Estimate_already_exists`, `job.invoiced` on `jobId`; invoice: `invoiceTakenOf`).
  - `onDeleteFailed` (~1556): show the toast for `isNotDraft`, `isInvoiced`, `isInvoiceNotPending`; not for `409`/`resource.changed_elsewhere`.
  - Class JSDoc (~370–475) and the JSDoc of every function above: update to the new behaviour.
- Specs (reuse each file's `toast()`, `tap`, `settle`, `url()` helpers; a failed way back is a spy on `AppHistoryService.back` or `backTo` that navigates to the same URL, as in `estimate-form-page.spec.ts` "on job.invoiced shows no toast while the way back…"):
  - `features/estimates/estimate-form-page/estimate-form-page.spec.ts` -- rewrite the `estimate.already_exists` specs (~584, ~610), the Reload specs that open the Job's Estimate (~636, ~924) and "opened on a Job that already has an Estimate" (~968); add the Save 404 by code, bare 404, Reload 404 and open 404 specs.
  - `features/estimates/estimate-form-page/estimate-form-edit.spec.ts` -- toast on `not_draft`/`invoiced` Save (~494, ~507, ~520), Reload non-Draft (~479), Delete (~759, ~772); no toast when the way back fails; Delete `409` no toast.
  - `features/estimates/estimate-form-page/estimate-form-revise.spec.ts` -- toast on Save (~364, ~377) and on Reload of a non-Not approved Estimate.
  - `features/invoices/invoice-form.spec.ts` -- add Reload 404 and open 404; existing specs stay unchanged.
  - `features/invoices/invoice-edit-form.spec.ts` -- toast on `not_pending` Save (~705), Reload, Delete; Save active after a tax change only, Cancel asks "Discard changes?".
  - `features/invoices/invoice-revise-form.spec.ts` -- toast on `not_revisable` Save (~491) and Reload.
- Do not change: `api/error-messages.ts`, `document-views.ts` (`taxChanged` stays as is), `features/jobs/job-page/` (already shows "This job no longer exists." on 404).

## Tasks & Acceptance

**Execution:**
- [x] the six spec files above -- write the new specs and rewrite the old-behaviour specs per the I/O matrix; run them and confirm they fail for the right reason -- failing tests first (repo order)
- [x] `document-form-page.ts` -- the changes in the Code Map -- make the specs pass
- [x] `document-form-page.ts` -- update the JSDoc to the new behaviour -- the class comment is the form's documentation
- [x] `.claude/rules/client.md` / `CLAUDE.md` -- compare Tech Stack and Project Structure; change only if the task changed them -- flow step 6

**Acceptance Criteria:**
- Given any toast of this task, when the navigation away does not happen, then no toast shows and the form works again.
- Given the Invoice form from a Job, when any existing `invoice-form.spec.ts` spec runs, then it passes unchanged.
- Given the forms from the Estimates or Invoices list, when their specs run, then they pass unchanged.

## Spec Change Log

- 17 Dec 2026, after `bmad-review` of the branch (developer's decisions on its findings). Not a loopback: the code was patched in place.
  - Trigger: a bare `404` on Reload threw away the typed items (decision C1); a profile `404` on open counted as a deleted Job; the Invoice form gave no toast on a Save refused with `job.invoiced` but one on open and Reload; a deleted Job with a failed way back said "Couldn't load… Check your signal".
  - Amended: the frozen Approach (C1 → C2), Always (the 404 rule, the one new text), Never (the Invoice `job.invoiced` toast) and two matrix rows.
  - Known-bad state avoided: lost items on a stray `404`; a form that bounces on every open; Save and Reload disagreeing; a "check your signal" text for a deleted Job. Also found while writing its spec: Try again never retried the way back, because `jobGone` stays `true` across the re-read; its effect now also reads `awayFailed`.
  - KEEP: decisions A1, B1 and D1, the four status toasts, the `leaving` check after `leave`, and every spec of the first pass.
- 17 Dec 2026, after the developer's manual checks. Not a loopback.
  - Trigger: Save in the edit and revise forms after the Customer answered showed the conflict banner, not the toast (the server checks the version first, and the answer raised it); the Job screen still showed "Back to jobs" under "This job no longer exists." (issue #644); Try again after a deleted saved document whose way back failed did nothing (the same pattern as `jobGone`).
  - Amended in code: a Save refused with `409 resource.changed_elsewhere` in the edit and revise forms reads the document again and leaves with the mode's toast when it left the status, else the banner; the `gone` effect also reads `awayFailed`; the Job screen's link is removed. Matrix rows unchanged: they already say Save leaves with the toast.
- 18 Dec 2026, after the code review of #665 (developer's decisions on its comments). Not a loopback.
  - Trigger: the re-read after a `409` took any `404` as a deleted document (a bare proxy `404` dropped the typed changes); Delete after a Customer's answer gets a plain `409`, so its toast almost never showed; the Invoice form's toast on `job.invoiced` can't happen (the server never sends it); "This job no longer exists." was defined twice.
  - Amended: the re-read tests `resource.not_found` by its code; a Delete refused with a plain `409` reads the document again as Save does; the Invoice form's `job.invoiced` toast and its spec are removed (frozen Never rule and matrix restored); the text lives once in `shared/jobs/job-messages.ts`.
- 17 Dec 2026, after a light `bmad-review` of the fixes. Not a loopback: after a Save `409`, a re-read that answers `404` leaves for the origin as a direct `404` does (it showed the banner); specs pin that and the banner on any other failed re-read.

## Review Triage Log

Review pass 1 (blind hunter BH, edge-case hunter ECH, verification gap VG):

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | ECH | Profile `404` on open sends the form back to the Job, on every attempt | low | Real: `jobGone` tests the `forkJoin` error of Job + profile. The profile is the signed-in Provider's own (its id comes from `/api/me`), so not met in everyday use; accepted as risk 4 in the design note; the fix adds an error-wrapping guard | reject |
| 2 | ECH | C1 says "the Job read", `jobGone` counts either read | low | Same root cause and reasoning as row 1 | reject |
| 3 | ECH | Open with a failed way back shows "Couldn't load…", not a working form | false | The frozen matrix row "Job deleted" says "Open: when the way back fails, 'Couldn't load…'"; the form never showed, and Try again works | reject |
| 4 | VG | No test that a Canceled or Completed Job with an Estimate gets no toast | low | Gap verified by the layer: every `JOB_WITH_ESTIMATE` spec is Active; the status guard in `awayTargetOf` is unpinned | patch |
| 5 | VG | No Estimate revise test that a Settings tax change is no change | low | Gap verified: only the Invoice revise has it (`invoice-revise-form.spec.ts:397`); `MODES.revise.countsTaxChange` is unpinned | patch |
| 6 | VG | No test for closing the Delete dialog after a plain `409` whose way back fails | low | Gap verified: the only stalled Delete spec uses `estimate.not_draft`; the new cleanup in `onDeleteFailed` covers `409` too | patch |
| 7 | VG | Profile `404` on open counts as a deleted Job | low | Same as row 1 | reject |
| 8 | BH | A bare `404` on Reload or open goes back to the Job, unlike Save | false | The frozen intent (C1) says any `404` of the Job read on Reload or open goes back to the Job; Save tests the code by the same intent | reject |
| 9 | BH | `jobGone` can't tell which read answered `404` | low | Same as row 1 | reject |
| 10 | BH | No stalled-way-back test for Reload (edit and revise forms, new form's Reload `404`) | low | Real: the Reload paths are covered only with a way back that succeeds | patch |
| 11 | BH | `onDeleteFailed` stall covered only for `estimate.not_draft` | low | Real: no stall for `invoice.not_pending` Delete or a plain `409`; same branch as row 6 | patch |
| 12 | BH | Invoice edit: no test that only Non-taxable rows make a rate change no change | low | `taxChanged` is unchanged shared code, covered by `estimate-form-edit.spec.ts:394`; only the flag changed, which the Invoice specs pin; needs a new fixture | reject |
| 13 | BH | Tax-name spec checks only Save, not Cancel | low | `dirty` takes the name and the rate through the same `taxChanged` call; the rate Cancel spec covers the path | reject |
| 14 | BH | No test that the revise forms ignore a Settings change | low | Same as row 5 (the Invoice revise is already pinned) | patch |
| 15 | BH | JSDoc of `awayFailed`, `awayTarget`, `data` still describes the Estimate only | low | Verified at `document-form-page.ts:677, 682, ~705`: the change made them stale (`jobGone` now sets `awayFailed`) | patch |
| 16 | BH | Class JSDoc says the new Estimate form has "the same answers as the new Invoice form" | low | Verified: the Estimate shows a toast on `job.invoiced`, the Invoice does not | patch |
| 17 | BH | Comments and test titles use "case 4", "decision A1", "BUG-021" | false | The CLAUDE.md rule on identifiers is for design notes; the code already cites design-note decisions this way ("Design Note 4.1-T2 build, decision 4") | reject |
| 18 | BH | Stall helpers duplicated, two mechanisms, `toast()` types differ | low | Each spec file keeps its own helpers (the `toast()` difference predates this change); `back` and `backTo` are the two methods the two kinds of form call; a shared utility is a refactor | reject |
| 19 | BH | "opened on a Job that was deleted (404), when the way back does not happen" uses a bare `404` | low | Verified in `estimate-form-page.spec.ts` and `invoice-form.spec.ts`: the title hides that it tests a `404` with no body | patch |
| 20 | BH | `expect(url()).toBe('/')` ties the test to the harness's first entry | low | Verified; the title promises "Back does not return to the form" | patch |
| 21 | BH | `reload()` catch comment "Only the Job read can fail here" is wrong | low | Verified: the same `catch` covers the profile-only branch; the `reads === 'job'` guard is what makes it right | patch |
| 22 | BH | New JSDoc lines run past 120 characters | low | Verified: added lines of 130 and 128 characters and some of 121; the ragged "Choose another job.". The" line | patch |
| 23 | BH | Spec: empty change and triage logs | false | Both are filled at this step; the change log stays empty with no loopback | reject |
| 24 | BH | Spec: stale Code Map line numbers | low | The fix edits this build's spec | reject |
| 25 | BH | Spec: the local `#` path note | low | The fix edits this build's spec | reject |
| 26 | BH | `estimate.invoiced` shows the generic toast, not "This job already has an invoice." | false | The developer's decision, recorded in the design note (section 4, decision 4) | reject |
| 27 | BH | Missing stall test for the Estimate revise `estimate.invoiced` Save | low | Same branch and helper as the `not_revisable` stall spec, which pins it | reject |

Row 6 was filed by its layer as `defer`; it routes to patch because this change caused it and the fix is one spec. Patch groups sent to the implementation subagent: rows 4; 5 and 14; 6 and 11; 10; 15, 16, 21 and 22; 19; 20.

## Implementation Notes

- Red first: 32 specs failed on the old behaviour before the build; after it the 17 form spec files pass (528 tests) and `npm run check` passes.
- Beyond the Code Map: when the way back after a refused Delete fails, `onDeleteFailed` also closes the Delete dialog (as the 404-on-Delete path does), so "the form works again" holds for Delete too. The status toasts go through `leaveLeftStatus()` (`openSaved()` then `showLeftStatusToast()`).
- Tech Stack and Project Structure: no packages, versions, folders or key files changed, so `CLAUDE.md` and `.claude/rules/client.md` stay as they are.
- Local runs: the `#` in this worktree's folder name breaks Vite module resolution, so tests ran through a temporary `subst` drive (removed after each run).

## Verification

**Commands:**
- `cd src/client && npx ng test --watch=false --include src/app/features/estimates/estimate-form-page --include src/app/features/invoices` -- expected: all pass
- `cd src/client && npm run check` -- expected: format check, lint, tests and build pass
