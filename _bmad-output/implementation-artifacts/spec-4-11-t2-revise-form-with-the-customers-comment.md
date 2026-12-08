---
title: 'Revise form with the Customer''s comment (4.11-T2)'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: 'cac0b0b8d65a45e9494739efc03214b178e14e43'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story11/design-note-revise-form-with-the-customers-comment.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** **Revise** on a Rejected (Not approved) Estimate is a "Coming soon" stub. The Provider cannot change the price and send the Customer a new link, although the server (`POST /api/estimates/{id}/revise`, 4.11-T1) is done.

**Approach:** Open the Estimate form in a third mode, revise, at `:id/revise`, with the Customer's comment pinned on top, no Delete, Cancel and an always-active Save. Save calls `reviseEstimate` and returns to the Estimate screen, which then reads Pending with a new link date.

## Boundaries & Constraints

**Always:**
- Revise is its own route `:id/revise` (`data.fullScreen`, title "Revise estimate"); edit keeps refusing a non-Draft (`estimate.not_draft`) and never revises.
- Save is active once the form is read and has at least one Line item, even with no changes. `dirty` still decides "Discard changes?", so Cancel, "‹ Job" and Back close at once with no changes.
- The comment reuses `EstimateComment` (first word of the Customer's name, the comment in quotes). There is no status chip and no Delete.
- Save sends `{ items, version }` with the version as read. A taxable item with no tax rate opens "Set up tax rate" first, as today.
- Success, Cancel and Discard leave with `AppHistoryService.backTo(estimateUrl)`, so the history stays Job → Estimate and the screen reads again.
- Failures: no signal gives the save banner and the values stay; `409 resource.changed_elsewhere` gives the conflict banner with Reload; `400 estimate.not_revisable` on `id` closes the form like `estimate.not_draft`. A form opened on an Estimate that is not Not approved goes to its screen in place of the form.
- New and edit behaviour and their specs stay unchanged.

**Never:** Change the server, the Customer's page, the answer or the link code; add a "Revised" timeline entry; add packages; write real people's names in tests or docs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | Rejected Estimate, tap Revise | `/jobs/:jobId/estimates/:id/revise`, saved lines, comment pinned, no Delete | Read fails: "Couldn't load…" with Try again |
| Save, no changes | Form read, 1+ rows | `POST …/revise` with the same rows; Estimate screen shows Pending, same number and date, no comment | none |
| Taxable, no rate | Rate 0 | "Set up tax rate" pop-up, nothing sent | none |
| Close | Cancel, no changes | Closes at once, Estimate stays Rejected | with changes: "Discard changes?" |
| Not revisable | `400 estimate.not_revisable` on `id` | Form closes, screen reloads, no banner | none |
| Stale | `409` | Conflict banner with Reload | Reload reads again, drops typing |
| Wrong status | Draft or Approved opened at `/revise` | Goes to the Estimate screen | none |

</frozen-after-approval>

## Code Map

All under `src/client/src/app/features/estimates/` unless noted.

- `estimates.routes.ts` -- add `:id/revise` before `:id`, same lazy `EstimateFormPage`, `data: { fullScreen: true, revise: true }`.
- `estimate-views.ts:105` -- `estimateEditUrlOf`; add `estimateReviseUrlOf`.
- `estimate.service.ts` -- add `revise(id, version, items)` on `reviseEstimate(id, { items, version })`, like `update`.
- `estimate-page/estimate-page.ts:339` -- `revise()` stub and `COMING_SOON_MESSAGE`: replace with `navigateByUrl(estimateReviseUrlOf(...), { state: returnStateOf(this.origin) })`; drop the toast constant and fix the class doc.
- `estimate-form-page/estimate-form-page.ts` -- `editing` is true for any `id`; add `revising` from `route.snapshot.data['revise']`. Touch: `awayTarget` (required status: Draft for edit, NotApproved for revise), `canDelete` (not revising), `canSave` (ignore `dirty` when revising), `save` (call `revise`), `onSaveFailed` (`isNotRevisable` beside `isNotDraft`), `reloadEstimate` (status check per mode), `view` (expose `comment` and customer name), the doc comment. The draft restore, history and totals code is shared.
- `estimate-form-page/estimate-form-page.html` -- pinned `<app-estimate-comment>` above the sheet in revise mode; Delete already behind `canDelete()`.
- `estimate-comment/estimate-comment.ts` -- reused as is.
- `api/error-messages.ts:161` and `generated/api-client.ts` -- text and `reviseEstimate` already exist; do not edit.
- Tests to change or add: `estimate-page/estimate-page-link.spec.ts:402` (replace the "Coming soon" test), `estimate.service.spec.ts`, new `estimate-form-page/estimate-form-revise.spec.ts` (pattern of `estimate-form-edit.spec.ts`, `estimates.testing.ts` helpers: `savedEstimate` with `status: NotApproved` and `customerComment`), a Customer's-page check in `customer-estimate-page` specs if one exists for the version check.
- `.claude/rules/client.md` and `CLAUDE.md` Project Structure -- add the revise mode and `:id/revise` to the estimates lines.
- `layouts/estimate-revise/` -- reference mockups; do not edit.

## Tasks & Acceptance

**Execution:**
- [x] `estimate-form-revise.spec.ts`, `estimate-page-link.spec.ts`, `estimate.service.spec.ts` -- write the failing tests first for every row of the matrix -- the design note orders tests before the build
- [x] `estimate-views.ts`, `estimates.routes.ts`, `estimate.service.ts` -- add URL helper, route and `revise` -- plumbing
- [x] `estimate-page.ts` -- Revise opens the revise form, remove the stub -- replaces "Coming soon"
- [x] `estimate-form-page.ts`, `.html` -- revise mode as listed in the Code Map -- the feature
- [x] Docs -- update `.claude/rules/client.md` and `CLAUDE.md` -- project flow step 6

**Acceptance Criteria:**
- Given a Rejected Estimate, when the Provider taps Revise, then the revise form opens with the saved lines, "{first name} asked:" and the quoted comment on top, Cancel and Save, and no Delete or chip.
- Given an unchanged revise form, when Save is tapped, then one `reviseEstimate` call is made with the read version and the Estimate screen reads Pending.
- Given a revise form with no changes, when Cancel is tapped, then it closes with no dialog; with changes it asks "Discard changes?".
- Given `estimate.not_revisable`, `409`, no signal or a taxable item with no tax rate, then the form shows the behaviour in the matrix.
- Given the edit and new forms, then their existing specs still pass.

## Implementation Notes

- Built by a subagent; `npm run check` passed (169 files, 3286 tests). The Customer's-page version-check test was not added: it was conditional in the spec and not needed by the matrix. `CLAUDE.md` Project Structure has no estimates-level detail, so only `.claude/rules/client.md` changed.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence |
|---------|---------|----------|
| Revise Save not asserting return-target state | medium, patch (fixed) | Test only checked the URL; now spies `navigateByUrl` and asserts `state.returnTarget`. |
| Revise falls through to `create` with no Estimate | false | `save()` returns early on `editing && !estimate` before the ternary. |
| Double tap on always-active Save | false | `save()` returns on `sending`, set before the request. |
| `not_revisable` accepted in edit, `not_draft` in revise | low, rejected | Server never sends the crossed code; fix adds branching for no reachable harm. |
| Whitespace-only comment shows an empty quote | low, rejected | Same truthiness rule as the Estimate screen; the server stores a trimmed required comment. |
| Post-save Pending state untested | low, rejected | Pending rendering belongs to the Estimate screen specs; the form spec asserts the re-read. |
| Header Back and browser Back untested | low, rejected | Close path is the shared `FormFooter.requestClose`, covered in the edit spec. |
| Comment uses the Job's customer name | false | With an Estimate read, `customer.name` is `estimate.customerName`. |
| Docs task `[x]` while `CLAUDE.md` untouched | false | Fix edits the spec and agent-context files; `CLAUDE.md` has no estimates detail. |
| Customer's-page version-check test skipped | maybe-false, deferred | See deferred-work.md. |
| Draft kept over Settings could leak between modes | maybe-false, rejected | Keyed by Job and a history-entry mark, as in edit; one Estimate per Job. |
| Route flag `data.revise` is untyped | low, rejected | Typo risk only; the revise spec runs the real route. |
| No toast after revise Save | false | Not in the intent; the screen shows Pending with the new link date. |
| Real name and ID labels in tests | false | "Dana Pryor" is the fictional fixture already used in existing specs. |
| Quantity set through the sheet signal | false | Same helper as the edit spec. |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format check, lint, tests and build pass
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: no diff

**Manual checks (if no CLI):**
- Reject an Estimate from its link, tap Revise, Save without changes: the Estimate shows Pending with a new "works until" date and Copy link.
