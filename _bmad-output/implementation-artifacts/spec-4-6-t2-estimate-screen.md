---
title: '4.6-T2 Estimate screen with Generate link and Copy link (client build)'
type: 'feature'
created: '2026-12-05'
status: 'done'
baseline_commit: '956e1b10ce881bc9a6f13af960d74f4a9f8947cb'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story6/design-note-estimate-screen-build.md'
  - '{project-root}/docs/design/epic4/story6/design-note-estimate-screen-tests.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Estimate screen can't share a Pending Estimate: 4.6-T1's `POST /api/estimates/{id}/link` has no client, and the failing 4.6-T2 tests (`956e1b10`) pin a screen that doesn't exist yet (chip above the sheet, footer by status and link, Copy link, comment, "Approved on").

**Approach:** Build the approved Design Note (decisions 1–9) on 4.4-T2's `EstimatePage`: chip, comment, shared sheet, `EstimateFooter` in the sticky bar; fill the stubs `ClipboardService`, `EstimateService.generateLink`, `EstimateFooter`, `EstimateComment`, `EstimateSheet.approvedOn`. Layouts `layouts/estimate-screen/` are the visual reference.

## Boundaries & Constraints

**Always:**
- The 4.6-T2 tests pass **without any change to what they expect**; every other test stays green. If a test can't pass as written, stop and report.
- Page order: optional failure banner, chip (`app-status-chip`, `estimateStatusLook`), `EstimateComment` (NotApproved with a comment), `app-estimate-sheet` (no chip inside: drop `EstimateSheetHeading.status` and the `.status` style), `EstimateFooter` as the last child so the sticky bar sits above the tab bar.
- Registry: `NotApproved` word "Rejected" (family warning). API names unchanged.
- Header: `ScreenHeaderService.set('Estimate ' + number, Draft ? Edit : null)` once read; route title stays "Estimate". Back from `originOf(...)`: label/url of the return target; `stacked: true` when the origin isn't the Job.
- "Works until": `formatDate(new Date(linkExpiresAt), zone)`; zone = `inject(CurrentUserService, { optional: true })?.timeZoneId()`, falling back to the browser zone (also when the zone is unknown).
- Generate link: one request; `generating` → button `aria-disabled="true"` + `aria-busy`, taps ignored; answer → `estimate.set(answer)`, no new `GET`. `400 validation.failed` with `estimate.not_draft`, `409`, `404` → `estimate.reload()`, no banner. Anything else → danger banner `"Couldn't save. Check your signal and try again."`, `announce="alert"`, focused, **Try again** re-sends; the banner goes on success.
- Copy link: `ClipboardService.copy(link)`; `true` → `ToastService.show('Link copied.')`; `false` → `copyFailed` true until the screen is left: hint "Press and hold the link to copy it." then a read-only `textarea` with the full link, above the "works until" line; Copy link stays. No HTTP call.
- Revise → `ToastService.show('Coming soon', { icon: false })`; nothing else.
- `EstimateComment`: "{first word of trimmed name} asked:" then `"{comment}"` as text (straight quotes since BUG-030; was curly) (interpolation, never `innerHTML`).
- Approved: `approvedOn` row in `EstimateTotals` under Total ("Approved on" / `MM/DD/YYYY`, success colour, date bold), passed through the sheet.
- New shared `Icon` names `link` and `copy`. Signals, `firstValueFrom`, OnPush, tokens and `rem()`, existing shared components.

**Never:** change server code, `openapi.json` or `api/generated/`; build 4.7, 4.8, 4.9, 4.11, 4.13 or More active from the list; add packages; log the link; commit anything; write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Pending, no link | Draft, `link` null (also expired) | Generate link; no "works until", no "expired" text | N/A |
| Generate | tap | one POST, inactive while running → "works until" + Copy link | no signal/5xx → banner + Try again; not_draft/409/404 → reload |
| Pending, link | Draft, `link` set | "The link works until MM/DD/YYYY." (Provider zone) + Copy link | N/A |
| Copy | `copy` → true / false | toast 6 s / hint + read-only field, Copy link stays | never throws |
| Approved | `approvedOn` | "Approved on MM/DD/YYYY" under Total; no footer, no Edit | N/A |
| Rejected | NotApproved + comment | "Rejected" chip, "Dana asked:", quoted comment, Revise → "Coming soon" | N/A |
| Canceled | Canceled | red chip, no footer, no Edit | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates/estimate-page/estimate-page.{ts,scss}` -- 4.4-T2 screen: `rxResource` `estimate`, `view` computed, header effect, `origin`; add chip, comment, footer, banner, generate/copy/revise, title, back.
- `.../estimates/estimate-footer/estimate-footer.ts` -- stub; build template inside `app-sticky-action-bar` (may reshape inputs).
- `.../estimates/estimate-comment/estimate-comment.ts` -- stub; build.
- `.../estimates/estimate-sheet/estimate-sheet.{ts,html,scss}` -- remove chip/`status`; pass `approvedOn` (formatted) to totals.
- `.../estimates/estimate-totals/estimate-totals.{ts,scss}` -- add optional `approvedOn` row.
- `.../estimates/estimate.service.ts` -- `generateLink` → `EstimatesClient.generateEstimateLink(id)`.
- `src/client/src/app/shared/clipboard/clipboard.service.ts` -- stub; build.
- `src/client/src/app/shared/estimates/estimate-statuses.ts` -- "Rejected" and its doc comment.
- `src/client/src/app/shared/ui/icon/icon.ts` -- add `link`, `copy` paths.
- Reuse: `Banner` (as `job-page.html` L57–65), `ToastService`, `StickyActionBar`, `StatusChip`, `formatDate`, `originOf`, `returnStateOf`, `JOB_STATUS_SAVE_ERROR_MESSAGE` wording, `ApiProblemDetailsCode`/`ApiFieldErrorCode`, `field-input` mixin for the textarea, `button-primary` mixin.
- Specs (read only, expectations frozen): `estimate-page-link.spec.ts`, `estimate-page.spec.ts`, `estimate-form-page.spec.ts`, `estimate-comment.spec.ts`, `clipboard.service.spec.ts`, `estimate.service.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `shared/clipboard/clipboard.service.ts`, `estimate.service.ts` -- build the stubs.
- [x] `shared/estimates/estimate-statuses.ts`, `shared/ui/icon/icon.ts` -- word "Rejected"; icons.
- [x] `estimate-totals.*`, `estimate-sheet.*` -- `approvedOn` row; chip out of the sheet.
- [x] `estimate-comment/estimate-comment.ts` (+ `.scss`) -- quoted comment (DESIGN.md "Quoted comment").
- [x] `estimate-footer/estimate-footer.*` -- the four footer forms in the sticky bar.
- [x] `estimate-page.*` -- page, header, Generate, Copy, Revise, failures.
- [x] New tests only (no changed expectation): `404` on Generate reads again; a later successful copy keeps the field; `estimate-totals.spec.ts` for the `approvedOn` row.

**Acceptance Criteria:**
- Given the 4.6-T2 tests of `956e1b10`, when `npm run check` runs in `src/client`, then they pass unchanged and format, lint, all tests and build pass.
- Given the contract, when the build is done, then `openapi.json` and `api/generated/` have no diff.

## Review Triage Log

| Finding | Verdict | Evidence / route |
|---|---|---|
| Header `stacked` rule for a non-Job origin untested (verification-gap) | low | No spec checks `.bar.stacked` on this screen. patch: new tests in `estimate-page.spec.ts` |
| Generate failure banner focus untested (verification-gap) | low | No `activeElement` check. patch: new test in `estimate-page.spec.ts` |
| Unknown time zone fallback untested (verification-gap) | low | The zone is a server-validated setting; a new stub for one defensive branch. rejected |
| Generate in flight while the route is reused for another id (edge) | false | No screen navigates from one Estimate straight to another (one Estimate per Job) |
| `failed`/`copyFailed` not reset when `paramMap` gives a new id (edge) | false | Same: the component is never reused for another Estimate |
| Banner stays when a reload shows a non-Draft (edge) | false | `failed` is set only on a no-signal failure; every reload path (`readsAgain`) clears it first |
| Empty or blank Customer name gives " asked:" (edge, blind) | low | The Customer's Name is required by the server; rejected |
| Blank comment gives empty quotes (edge) | low | Comments come from 4.9, which requires text; rejected |
| Link expires while the screen is open (edge) | low | Known risk 4 of the Design Note. defer |
| Generate tappable again while the re-read runs (blind) | low | `finally` clears `generating` before `reload()` answers; the footer keeps the old view. patch |
| Deleted Estimate ends on "Couldn't load…" (blind) | low | The Design Note's choice B1 (the screen's own load error); rejected |
| Link field fixed at two rows hides part of the link at 200% (blind) | medium | `rows="2"` with `resize: none`. patch: `field-sizing: content`; Safari defer |
| `select()` unreliable on iOS (blind) | low | patch: `setSelectionRange` |
| Banner reuses `JOB_STATUS_SAVE_ERROR_MESSAGE` (blind) | low | Same wording on purpose; a shared change is wanted. rejected |
| Copy link has no in-flight guard (blind) | low | A double tap shows the same toast again; rare. rejected |
| `SwaggerException` 400 not parsed in `readsAgain` (blind) | false | The generated client throws the parsed `ApiProblemDetails` for 400 (`api-client.ts` `result400`) |
| Over-long re-edited doc comment lines (blind) | low | patch: re-wrap |
| Totals test regex anchored with `$` (blind) | low | patch: drop `$` |

## Verification

**Commands:**
- `npm run check` (in `src/client`) -- expected: all pass.
- `npm audit --omit=dev` (in `src/client`) -- expected: no high findings.
- `git diff 956e1b10 -- src/client/src/app/features/estimates/estimate-page/estimate-page-link.spec.ts src/client/src/app/shared/clipboard/clipboard.service.spec.ts src/client/src/app/features/estimates/estimate-comment/estimate-comment.spec.ts` -- expected: empty.

**Manual checks:**
- 360 px and 200% text against `layouts/estimate-screen/`: footer forms, toast above the footer, refused copy field, header two rows at 200%.
