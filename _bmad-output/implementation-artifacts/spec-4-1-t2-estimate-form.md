---
title: '4.1-T2 Build the Estimate form from the Job'
type: 'feature'
created: '2026-12-01'
status: 'done'
baseline_commit: '96647187e62921430e5e020e846a138359357196'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story1/design-note-estimate-form-build.md'
  - '{project-root}/docs/design/epic4/story1/design-note-estimate-form-tests.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Job screen has no Estimate part, and the Estimate form and the read-only Estimate screen are stubs, so the 36 failing 4.1-T2 tests are red and a Provider cannot start an Estimate from a Job.

**Approach:** Build the approved Design Note `design-note-estimate-form-build.md`: the Estimate part on the Job screen, a full-screen form at `/jobs/:jobId/estimates/new` and the read-only screen at `/jobs/:jobId/estimates/:id`, both drawing one shared `EstimateSheet`, matching `layouts/estimate-form/` at 360 px and 200% text.

## Boundaries & Constraints

**Always:**
- The 36 tests are the contract: never change what they expect. The only existing test to update is `provider-routes.spec.ts` "leaves the Add job button out of the tabs and out of the screens of the router" → screens `['home', 'jobs/:jobId/estimates', 'jobs', 'customers', 'more']`. Any other test that cannot pass as written: stop and ask.
- Add one test to `estimate-form-page.spec.ts` for `409 resource.changed_elsewhere` (developer decision): the amber banner "This was changed on another device. Reload to see the latest." (`ERROR_MESSAGES[Resource_changed_elsewhere]`) with **Reload**, items kept, no navigation; Reload reads the Job again (`EstimateService.job`): with an `estimate` its screen opens (`replaceUrl`), else the banner closes, the items stay, and a second Save opens the saved Estimate.
- Shared changes are opt-in only: `fullScreen` route data, `HeaderBack.run`, `FormFooter.canSave` (default `true`), `OverlayHistory.exit()`; `initialsOf` moves to `shared/formatting/initials.ts` with a re-export from `logo-image.ts`. New `shared/estimates/estimate-statuses.ts` (no API calls).
- Client rules: signals, `input()/output()/model()`, OnPush, built-in control flow, `firstValueFrom`, generated clients only, `shared/formatting` helpers, design tokens and `rem()`; features never import each other.
- Riskiest tests first: the form's Back tests and the shell full-screen test.
- Commits: two stacked parts, one or two commits each, every commit compiles, message ends "(4.1-T2)". Part 1: service, statuses, Estimate part + Job screen, routes, shell, header, updated route test. Part 2: initials move, `canSave`, `exit()`, sheet, Estimate screen, form + new test, `deferred-work.md`. Stage only `src/client`, `docs`, this spec and `deferred-work.md`.

**Never:** server changes; the picker or editable Line item rows (4.2); tax controls (4.3); Generate link (4.4); Edit; Choose job; the nine `estimate.item_*` codes (deferred to 4.2, an item error shows the general save banner); storing `logoUrl`; logging names, addresses, tokens or links; push, reset, rebase, stash.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Save | ≥1 item, Save tapped (twice) | one `create(jobId, items)`; `exit()`, then `/jobs/:jobId/estimates/:id` with `replaceUrl` | Save inactive while sending |
| No signal / 500 / other 400 | create fails | danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." + Try again; items kept | Try again sends the same items |
| Locked | 400 with `job.locked`/`job.completed_locked` on `jobId` | no banner; back to the Job, which reads itself | — |
| Already exists | 409 `estimate.already_exists` | `EstimateService.job` again, open its `estimate` (`replaceUrl`) | read fails or no estimate → save banner |
| Changed elsewhere | 409 `resource.changed_elsewhere` | amber banner + Reload (above) | Reload read fails → the amber banner stays, Reload can be tapped again |
| Close | Cancel / "‹ Job" / Back | no items: to the Job at once; items: "Discard changes?" (Keep editing first), URL stays | Discard → back to the Job |
| Load fails | Job or profile read fails | banner "Couldn't load. Check your signal and try again." + Try again; no active Save | Try again reads both again |

</frozen-after-approval>

## Code Map

- `features/estimates/estimate.service.ts` -- stub → `create` (`EstimatesClient.createEstimate(jobId, { items })`), `get` (`getEstimate`), `job` (`JobsClient.getJob`), `profile` (`ProvidersClient.getProvider`).
- `features/estimates/estimates.routes.ts` -- add `title: 'New estimate'`, `data: { fullScreen: true }` on `new`; `title: 'Estimate'` on `:id`.
- `features/estimates/estimate-sheet/estimate-sheet.ts` -- stub with `items = model<readonly CreateEstimateItemRequest[]>([])`; keep that model. Look and blocks: layouts note §4.2–4.4; initials/logo as `features/company-profile/document-preview/document-preview.ts`; row look as `shared/items/item-row/item-row.ts|scss` (not a button here).
- `features/estimates/estimate-form-page/`, `estimate-page/` -- stubs → pages. Pattern for resource, states, header, `OverlayHistory`, failure handling: `features/jobs/job-page/job-page.ts`. Load error: `ScreenState` banner look with the Job screen text (`JOB_LOAD_ERROR_MESSAGE` wording).
- `features/estimates/estimates.testing.ts` -- test data and helpers (read-only for the build).
- `features/jobs/estimate-part/estimate-part.ts` -- stub inputs/outputs stay; `features/jobs/job-page/job-page.html|ts` -- place after Visits, `canAdd` = Active, navigate `estimates/new` / `estimates/{id}` relative to the Job.
- `layout/provider-shell/provider-routes.ts` -- route before `jobs`, no `data.tab`; `provider-shell.ts|scss` -- hide `<app-main-nav>` when the deepest route has `data.fullScreen` (read on `NavigationEnd`), sticky offset 0.
- `layout/provider-shell/screen-header/screen-header.service.ts|ts` -- `HeaderBack.run?`; `backTo` calls it and returns.
- `shared/ui/form-footer/form-footer.ts` -- `canSave` input; Save `[disabled]="busy() || !canSave()"`.
- `shared/history/overlay-history.ts` -- `exit(): Promise<void>`: when it holds an entry, step back over it and resolve after the router has handled that popstate (`NavigationSkipped`/`End`/`Cancel`/`Error`); else resolve at once.
- `layout/provider-shell/app-history.service.ts` -- `back(fallbackUrl)` for closing to the Job; don't change.
- `shared/jobs/job-statuses.ts` -- pattern for `shared/estimates/estimate-statuses.ts` (Draft neutral, Approved success, NotApproved "Not approved" warning, Canceled danger).
- `api/error-messages.ts` -- `SAVE_NETWORK_ERROR_MESSAGE`, `ERROR_MESSAGES[Resource_changed_elsewhere]`; no new texts.

## Tasks & Acceptance

**Execution:**
- [x] `estimate.service.ts`, `shared/estimates/estimate-statuses.ts`, `estimate-part.ts|html|scss`, `job-page.ts|html` -- service and Estimate part on the Job screen.
- [x] `provider-routes.ts`, `provider-routes.spec.ts` (the one test), `provider-shell.ts|scss`, `screen-header.service.ts`, `screen-header.ts`, `estimates.routes.ts` -- routes, full screen, `run`. Commit part 1.
- [x] `shared/formatting/initials.ts` (+ spec moved or kept via re-export), `logo-image.ts`, `form-footer.ts`, `overlay-history.ts` -- shared additions.
- [x] `estimate-sheet.ts|html|scss`, `estimate-page.ts|html|scss` -- sheet and read-only screen.
- [x] `estimate-form-page.ts|html|scss`, `estimate-form-page.spec.ts` (+1 test) -- the form, saving, closing, failures.
- [x] `_bmad-output/implementation-artifacts/deferred-work.md` -- the nine `estimate.item_*` codes for 4.2. Commit part 2.

**Acceptance Criteria:**
- Given the branch, when `npm run check` runs in `src/client`, then format, lint, all tests and the build pass: the 36 + 1 new tests green, only the one named existing test changed.
- Given an Active Job with no Estimate at 360 px, when the Provider taps Add estimate, then the form shows as `estimate_new_empty` with no tab bar, and at 200% text nothing is cut and the footer stays fixed.
- Given a Job with an Estimate made in Swagger, when its row is tapped, then the read-only screen matches `estimate_saved`, with the tab bar and Jobs active.

## Design Notes

History is the hard part: the form's entry is a real route entry, plus one `OverlayHistory` entry only while there are items. Every exit path first calls `exit()` (removes the extra entry and waits for the router), then either `AppHistoryService.back('/jobs/:jobId')` (close) or `navigateByUrl(estimateUrl, { replaceUrl: true })` (saved / existing), so the history ends as Job → Estimate and Back never reopens the form.

## Verification

**Commands:**
- `npx ng test --watch=false --include src/app/features/estimates/estimate-form-page --include src/app/layout/provider-shell` -- expected: Back tests and the shell test green first.
- `npm run check` (in `src/client`) -- expected: all green.
- `npm audit --omit=dev` -- expected: no high findings.

**Manual checks:**
- Local stack, 360 px and 200% text, screenshots next to the PNGs in the scratch folder (Design Note §4.7).
