---
title: '4.3-T2 Tax line, totals and "Set up tax rate" on the Estimate form (build)'
type: 'feature'
created: '2026-12-02'
status: 'done'
baseline_commit: '96a90b682110748bb2e86efa3ff6c8ca4aa3e3a4'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story3/design-note-estimate-tax-build.md'
  - '{project-root}/docs/design/epic4/story3/design-note-estimate-tax-tests.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Estimate form shows a "Tax $0.00" placeholder; the failing 4.3-T2 specs on this branch describe live totals with the tax line, the "Set up tax rate" pop-up, the Settings round trip with the draft kept, and the stored totals on the Estimate screen.

**Approach:** As the approved Design Note (decisions 1–7): `estimateTotals` in exact cents; the block shows the tax line; the sheet works totals out live or shows `stored` ones; `ConfirmDialog.closable`; `EstimateDraftService` in the shell plus a draft mark on the form's history entry; the return target in router state, "‹ Estimate" stacked on Tax & Time zone.

## Boundaries & Constraints

**Always:** every 4.3-T2 test passes and every other test stays green with no expectation changed; the only test-file edits are (developer's decision) removing the `[tax]` binding from the `estimate-totals.spec.ts` host and, if needed, adding `EstimateDraftService` to `EstimatesHost` providers in `estimates.testing.ts`; tokens and `rem()`, signals, OnPush, control flow; the look matches `layouts/estimate-tax/` at 360 px and 200% text; dialogs without `closable` and screens without `stacked` render exactly as before.

**Never:** touch the server; build the stepper or row removal, rename Add item (4.2-T3); rename the Settings title (#382); Edit/Delete (4.4); the Customer's page; add "from Settings"; recompute stored totals on the Estimate screen; import one feature from another.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Tax | Taxable item, rate 8.25 | "Sales tax (8.25%)" + amount between Subtotal and Total | N/A |
| No tax | no Taxable item, or rate 0 | no tax line, Total = Subtotal | N/A |
| No name | rate 8.25, no name | "Tax (8.25%)" | N/A |
| Save, rate 0 | Taxable item | nothing sent; pop-up, focus on Go to Settings | N/A |
| Server 400 | `estimate.tax_rate_required` on `items` | same pop-up, no banner | other errors as 4.1-T2 |
| Close pop-up | ✕ / Esc / scrim | pop-up gone, form unchanged, nothing sent | N/A |
| Go to Settings | pop-up open, items | `/more/tax-and-time-zone`, "‹ Estimate" stacked, no "Discard changes?" | N/A |
| Back | "‹ Estimate" | form entry, same items in order, profile read again | no draft → empty form |
| New Estimate | a kept draft, entry without matching mark | draft dropped, form empty | N/A |
| From More | imperative nav, no state | ← Back | N/A |

</frozen-after-approval>

## Code Map

- `features/estimates/estimate-money.ts` -- stub `estimateTotals`; implement (BigInt, rate thousandths, half-up).
- `features/estimates/estimate-totals/estimate-totals.{ts,scss}` -- drop `tax` input and "Tax" row; render `taxLine`; large-text wrap.
- `features/estimates/estimate-sheet/estimate-sheet.{ts,html}` -- `taxSettings` stub; add `stored` input; replace `subtotalAmount`/`tax`/`total` with `estimateTotals`.
- `features/estimates/estimate-form-page/estimate-form-page.{ts,html}` -- `save()`, `onSaveFailed`, `leave()`, `history` (OverlayHistory), `view`; pass `taxSettings`; pop-up; Go to Settings.
- `features/estimates/estimate-page/estimate-page.ts` -- pass `stored` from `EstimateResponse` (`subtotal`, `taxName`, `taxRate`, `tax`, `total`).
- `shared/ui/confirm-dialog/confirm-dialog.{ts,scss,spec.ts}` -- `closable` stub; `keepButton` viewChild drives first focus and focus-back.
- `shared/history/return-target.ts` -- implement `returnTargetOf`.
- `layout/provider-shell/screen-header/screen-header.{service.ts,ts,scss}` -- `HeaderBack` gains `stacked`; reuse the `@container (width < 20rem)` rule as a class.
- `layout/provider-shell/provider-shell.ts` -- provider list (like `TaxAndTimeZoneService`).
- `features/tax-and-time-zone/tax-and-time-zone-page/tax-and-time-zone-page.ts` -- read return target as `JobPage.openedFromHome` does (`router.currentNavigation()`, then `Location.getState()`); `setBack`/`clear`.
- `shared/history/history-position.ts`, `layout/provider-shell/app-history.service.ts` -- state keys to keep when replacing state.
- Contract specs (read only): `estimate-money.spec.ts`, `estimate-totals.spec.ts`, `estimate-form-page/estimate-form-tax.spec.ts`, `estimate-form-page.spec.ts`, `estimate-page.spec.ts`, `estimate-sheet.spec.ts`, `jobs/estimate-part/estimate-part.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `features/estimates/estimate-money.ts` -- implement `estimateTotals`; add a `formatRate` helper (`String(rate)`).
- [x] `features/estimates/estimate-totals/*` + its spec host -- tax line, no `tax` input.
- [x] `features/estimates/estimate-sheet/*` -- live totals from `items` + `taxSettings`, or `stored`.
- [x] `features/estimates/estimate-page/estimate-page.ts` -- `stored`.
- [x] `shared/ui/confirm-dialog/*` -- `closable`: ✕ "Close" on the title row, no keep button, focus on the action; tests for `closable` in its spec.
- [x] `features/estimates/estimate-draft.service.ts` -- `{ id, jobId, items }`: `keep`, `take(jobId, id)`, `drop`; provided in `ProviderShell` (+ `EstimatesHost` if needed).
- [x] `features/estimates/estimate-form-page/*` -- pop-up state; client check before POST; 400 → pop-up; Go to Settings: `history.exit()`, keep draft, `Location.replaceState` with merged state + mark, navigate with return target; restore on open; drop on Save success, close.
- [x] `shared/history/return-target.ts` -- `returnTargetOf`.
- [x] `layout/provider-shell/screen-header/*` -- `stacked`.
- [x] `features/tax-and-time-zone/tax-and-time-zone-page/*` -- "‹ Estimate".
- [x] `_bmad-output/implementation-artifacts/deferred-work.md` -- anything left out.

**Acceptance Criteria:**
- Given the branch, when `npm run check` runs, then all tests pass and format, lint, build are clean.
- Given a dialog without `closable` (Discard changes?, Delete item), when it opens, then markup, focus and buttons are unchanged.
- Given any screen other than Tax & Time zone from the Estimate, when the header renders, then it is unchanged.

## Design Notes

Tax: `n = taxableCents * rateMilli` (BigInt); `tax = (2n + 100000n) / 200000n`. Matches `EstimateRules.CalculateTax` (`decimal`, `AwayFromZero`). Draft mark key `estimateDraft` = draft id; restore only when mark === kept id and jobId matches.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests, build pass.
- `cd src/client && npm audit --omit=dev` -- expected: no high vulnerabilities.

**Manual checks (if no CLI):**
- Docker stack, 360 px and 200% text: the six layout states.

## Implementation Notes

- `EstimatesHost` needed `EstimateDraftService` (all 32 tests of `estimate-form-page.spec.ts` failed without it); the `[tax]` binding left the `estimate-totals.spec.ts` host. No expectation changed.
- The draft mark and the return target are read as `JobPage.openedFromHome` reads its state (`currentNavigation()`, then `Location.getState()`); `history-position.ts` and `app-history.service.ts` already merge state, so they are unchanged.
- The restored items go through `onItemsChange` after the opening navigation ends, so the Back entry is pushed after the router's.
- Matrix audit: the "New Estimate" row had no test; a new `estimate-draft.service.spec.ts` (3 tests) covers it. `closable` got 4 tests in `confirm-dialog.spec.ts`.
- The large-text screen-header rule became the `stacked-bar` mixin, used by `.centred.stacked` and the 20rem container query.
- Subagent's `npm run check`: 155 files, 2,942 tests pass; format, lint, build clean. `npm audit --omit=dev`: 0.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | verification | Estimate screen: stored-vs-recomputed and a no-tax saved Estimate untested | medium | patch | `savedEstimate()` stored values equal `estimateTotals(ITEMS, 8.25)`; dropping `[stored]` or loosening the guard would pass every test |
| 2 | verification | restored draft holding the Back entry ("Discard changes?") untested | medium | patch | round-trip test never presses Back after "‹ Estimate"; reducing `restoreDraft` to `items.set` passes it |
| 3 | blind, edge | `goToSettings`: a rejected navigation skips `drafts.drop()` | low | patch | `leave()` catches the rejection as `false`, but the callback's `drop()` runs only on a resolved `false`; direct fix |
| 4 | blind | `returnTargetOf` accepts `//host` | false | reject | the url is only a fallback for `router.navigateByUrl`, which treats it as an in-app path; state is written by the app |
| 5 | blind | navigation-state read copied in three places | low | reject | duplication with no named divergence yet; fix is a new shared helper, more than a direct correction |
| 6 | blind | `returnTargetOf`, `formatRate`, `stacked` lack unit tests | low | reject | `formatRate` covered by the block's rate table, `returnTargetOf` by the From More / Go to Settings tests; `stacked` is layout, for the manual check |
| 7 | blind | `formatRate` = `String(rate)` may print float noise | false | reject | rates come from `decimal(6,3)` JSON (at most 3 decimals, ≥ 0.001), so `String` prints them as typed |
| 8 | blind | BigInt throws on a fractional quantity | low | reject | quantities are whole (picker, server rule 1–999); a guard adds a branch for an unreachable state |
| 9 | blind, edge | Save pre-check uses the rate read on open | low | reject | the card requires "Save sends nothing" with the rate 0; going to Settings and back reads it again |
| 10 | blind | reload on Settings loses the draft but keeps "‹ Estimate" | low | reject | accepted in the build note (risk 2): the items were never saved |
| 11 | blind | Settings URL literal in the form and the spec | low | reject | one route, no rename planned; a constant export adds cross-feature coupling |
| 12 | blind | draft service spec bundles rules in one `it` | low | patch | this build's own new test; splitting is a direct change |
| 13 | blind | `isObject` duplicated | low | reject | cosmetic; no harm named |
| 14 | blind | `1lh` needs Safari 16.4+ | low | reject | iOS 16.4 is from 2023; the declaration only drops the title's 12 px alignment |
| 15 | blind | busy Esc/scrim on a closable dialog untested | false | reject | Esc and scrim go through the same `cancel()` busy guard the existing busy tests cover |
| 16 | edge | stored `tax` with `taxRate` 0/missing hides the line | false | reject | the server stores `tax` only with a Taxable item and a rate > 0 (`estimate.tax_rate_required`); old rows were backfilled with tax null |
