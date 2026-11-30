---
title: '3.6-T2 Edit job and Delete job on the Job screen'
type: 'feature'
created: '2026-11-30'
status: 'done'
route: 'dispatch'
baseline_commit: '23d3723342d78effc2dfd015ad0eb17206c71beb'
review_loop_iteration: 1
context:
  - '{project-root}/docs/design/epic3/story6/design-note-edit-and-delete-job-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Job screen's **…** menu can only cancel or reactivate a Job. Story 3.6 needs **Edit** (description and address) and **Delete job** on the client; the server endpoints exist since 3.6-T1.

**Approach:** As in the approved design note: the New job sheet is renamed `JobForm` and gets an edit mode (`job` input) that sends `JobService.update` itself; the menu gets **Edit** and **Delete job** (when `canBeDeleted`); the page deletes through a danger confirm dialog whose text comes from a pure function, and then opens the Jobs list through `AppHistoryService.backTo('/jobs')`. Built in three commits: the rename (no behaviour change), stubs with failing tests, the implementation.

## Boundaries & Constraints

**Always:** Layouts in `layouts/job-edit/` are the look. No toasts. One request at a time (double taps send once; answers after leaving the page change nothing). Edit sends `{ description: cleanOneLine, address: cleanAddress || undefined, version }` (the generated type has no `null`; empty means none). Edit-mode Save with values equal to the Job's sends nothing and emits `closed`. `DELETE` takes no version (3.6-T1 D2). Existing specs keep their cases (the rename only edits names and paths).

**Never:** change the generated client by hand; change the create flow, the `ProviderSheet` contract or `navigated`; let `toJobError` return the new kinds for create answers that never carry them; add a history entry for the menu or the delete dialog (they have none today); change the Customer, Visits or Expenses from the edit; touch the Jobs list (3.7).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Menu, Active | `canBeDeleted` true / false | description, Edit, Delete job, Cancel job, Back to job / same without Delete job | Canceled: Move to Active, Back to job only |
| Edit open | **Edit** | sheet "Edit job": Address then Job description filled, ✕ Cancel Save, no Customer, no Visits; one history entry | Back acts as ✕ |
| Edit invalid | empty, spaces, 101 chars | "Add a job description." / "This is too long. Please shorten it.", focus on field, nothing sent | typing never cut off |
| Edit save | changed values | `PUT` once; sheet closes; screen shows returned Job; no toast | unchanged values: close, no request |
| Edit no signal / 5xx | status 0, 500 | danger banner `SAVE_NETWORK_ERROR_MESSAGE` + Try again (saves again), values kept | — |
| Edit 409 | changed elsewhere | warning banner conflict text + Reload → `reloadRequested` | page closes sheet, `job.reload()` |
| Edit locked / gone | 400 `job.locked`/`job.completed_locked` on `id`, 404 | `reloadRequested` at once, no banner | 404 then shows "This job no longer exists." |
| Delete dialog | flags none / drafts / expenses / both | "Delete this job?" + no text / "Its draft documents will be deleted too." / "Its expenses will be deleted too." / "Its draft documents and expenses will be deleted too."; Keep job first and focused | Keep job, Esc, scrim: nothing sent |
| Delete ok | `DELETE` 204 or 404 | `APP_HISTORY.backTo('/jobs')`; no toast | `backTo` resolves `false` (Jobs list didn't open): "This job no longer exists." with Back to jobs, page not busy |
| Delete no signal / 5xx | status 0, 500 | dialog closes; danger banner `JOB_STATUS_SAVE_ERROR_MESSAGE` + Try again (same DELETE, no dialog) | — |
| Delete conflict | 409 (with or without body) | dialog closes; warning banner conflict text + Reload → `job.reload()` | — |
| Delete refused | 400 `job.cannot_be_deleted`/`job.locked`/`job.completed_locked` on `id` | dialog closes, `job.reload()`, warning banner with the code's text, no action | — |
| backTo | entry before is `/jobs` / anything else, position 0, after reload | `location.back()` / `navigateByUrl(url, {replaceUrl:true})`; resolves `true` when it ends | cancelled, failed or skipped → `false`; called while a Back is on its way → `false` at once; only the navigation the tap started clears the double-tap guard |

</frozen-after-approval>

## Code Map

Paths under `src/client/src/app/`.

- `features/jobs/new-job-page/` → `features/jobs/job-form/` -- `git mv` all 9 files: `new-job-page.{ts,html,scss}` → `job-form.*`, specs → `job-form.spec.ts`, `job-form-visits.spec.ts`, `job-form-real-children.spec.ts`, `new-job-validators.ts` → `job-form-validators.ts`; `job-errors.ts`/spec keep names. Rename `NewJobPage`→`JobForm`, `app-new-job-page`→`app-job-form`, `newJobSchema`/`NewJobModel`/`NEW_JOB_MESSAGES`/`NEW_JOB_ERROR` → `jobFormSchema`/`JobFormModel`/`JOB_FORM_MESSAGES`/`JOB_FORM_ERROR` (only used in those two files). Importers: `layout/provider-shell/provider-routes.ts:70`, `provider-routes.spec.ts:1,65`, `provider-shell.spec.ts:172`; comments in `choose-customer.ts:43`, `choose-customer.spec.ts:24`, `job.service.ts:21`.
- `job-form.ts` -- edit mode: `job = input<JobResponse>()`; `heading` computed ("New job"/"Edit job", template `heading="New job"`); `model` filled from the Job (precedent `customer-form.ts` `startModel` + effect, 354-366); `dirty` compares with the Job's cleaned values; `send()` (402-431) skips Customer/Visits checks and calls `service.update`; `focusFirstError` (389) skips Customer/Visits; `failure` grows `variant` and `action: 'retry' | 'reload' | null` (banner html 26-35). New outputs `saved: JobResponse`, `reloadRequested`. Hide Customer (37-48) and Visits (87-100) parts.
- `job-form/job-errors.ts` -- add `{kind:'conflict'}` (`resource.changed_elsewhere` or 409) and `{kind:'reload'}` (404, or `validation.failed` with `job.locked`/`job.completed_locked` on `id`); today an `id` error falls to the banner branch (69-70).
- `features/jobs/job.service.ts` -- `update(id, body: UpdateJobRequest)` → `updateJob` (api-client 1643), `delete(id)` → `deleteJob` (1731); copy `cancel` (74). Spec pattern: `job.service.spec.ts` cancel (146) and deleteVisit (251).
- `features/jobs/job-menu/job-menu.ts`, `.scss`, spec -- input `canBeDeleted = input(false)`; outputs `editRequested`, `deleteRequested`; Active order Edit (`button-primary`), Delete job (`button-danger`), Cancel job, Back to job. Spec: `MenuOutput` (16), order asserts (79, 87).
- `features/jobs/job-delete-text.ts` (new) -- `jobDeleteText({hasDraftDocuments, hasExpenses}): string | null`.
- `shared/ui/confirm-dialog/confirm-dialog.ts` -- `text = input<string>()` optional (89); `@if` around `<p>` and `aria-describedby` null when empty (46-50). Spec Host (7-51).
- `layout/provider-shell/app-history.service.ts` -- URLs by position kept in `record` (86-107); `backTo(url)` next to `back` (74) sharing `goingBack`; compare the path (no query/fragment) of position-1. Spec `app-history.service.spec.ts` (routes 44-54, `settle`, `urlChanges`, reload 158-179).
- `features/jobs/job-page/job-page.ts`, `.html` -- `StatusAction` (64) → `JobAction` with `'delete'`; `StatusFailure` → `JobFailure`; delete reuses `failure`/`retry()`/`busy`; refusal codes for delete add `job.cannot_be_deleted`, `job.locked`; `editOpen` signal, `<app-job-form [job]>` rendered by the page; `OverlayHistory` (225-230) `isOpen: sheetOpen() || editOpen()`, `onBack` → `jobForm().requestClose()` when editing; inject `AppHistoryService` (provided by the shell; specs' Host provides it). Menu and dialogs at html 99-121; banners 34-58. `isNotFound` 619.
- `shared/history/history-position.ts`, `layout/provider-shell/provider-sheet.service.ts` (`navigate`, ~86-90), `app-history.service.ts` `record` -- a sheet's entry is pushed by `OverlayHistory` (`location.go`) with no router navigation, so a `replaceUrl` navigation over it (New job's `navigated`) is really a new entry: export a marker key (e.g. `OVERLAY_REPLACED_KEY`) from `history-position.ts`; `ProviderSheetService.navigate` passes `state: { [OVERLAY_REPLACED_KEY]: true }` with `replaceUrl`; `record` treats a navigation whose `extras.state` has it as a new entry (position `previous + 1`, `urls` cut after it). Test in `app-history.service.spec.ts` (Jobs → Customers → sheet entry → replace with the marker → `backTo('/jobs')` replaces, does not go back) and keep `provider-sheet.service` specs passing.
- Post-review (`bmad-review`, 1 Dec 2026): `shared/history/app-history.ts` (new, `APP_HISTORY` token: `backTo(url): Promise<boolean>`), provided by `provider-shell.ts` with `useExisting: AppHistoryService`; `job-page.ts` injects it (no `layout/` import); the job page specs' hosts provide the alias. `OverlayHistory.release()` returns `{ replaceUrl: true, state: { [OVERLAY_REPLACED_KEY]: true } }`, used by `ProviderSheetService.navigate`. `job-page.html` wraps `<app-job-form #jobForm>` in `@defer (on immediate)` inside `@if (editOpen())`; `jobForm` is `viewChild<JobForm>('jobForm')`.
- `api/error-messages.ts:162-166` -- widen the doc of `JOB_STATUS_SAVE_ERROR_MESSAGE` to Delete.
- Specs to copy from: `job-page-status.spec.ts` (setup 150-173, fixtures `activeJob` with flags at 54, helpers 200-280), `job-form-visits.spec.ts` direct `TestBed.createComponent` (47-80) for edit-mode specs.
- `.claude/rules/client.md` -- jobs entry (86-91: `job-form/`, `job-form-validators.ts`, menu outputs, service update/delete, `job-delete-text.ts`), `app-history.service.ts` (120: `backTo`), confirm-dialog (144: optional `text`).

## Tasks & Acceptance

**Execution:**
- [x] Commit 1 `features/jobs/job-form/` and importers, `client.md` -- the rename only -- every existing spec passes unchanged in behaviour.
- [x] Commit 2 stubs -- `JobForm` `job`/`saved`/`reloadRequested` declared and ignored; `jobDeleteText` returns `null`; `JobService.update`/`delete` throw "not built"; menu input/outputs declared, no buttons; `backTo` throws; `ConfirmDialog.text` optional with no template change; `toJobError` new kinds typed but not returned.
- [x] Commit 2 tests -- `job-menu.spec.ts`, `job-delete-text.spec.ts`, `job-form-edit.spec.ts`, `job-errors.spec.ts`, `job-page-edit.spec.ts`, `job-page-delete.spec.ts`, `app-history.service.spec.ts`, `job.service.spec.ts`, `confirm-dialog.spec.ts` -- cover every matrix row -- only new tests fail.
- [x] Commit 3 implementation of every Code Map item -- all tests pass.

**Acceptance Criteria:**
- Given commit 1, when `npm test` runs, then the result equals the base's.
- Given commit 2, when `npm test` runs, then only the new tests fail and `npm run build` passes.
- Given commit 3, when the Verification commands run, then all pass.

## Implementation Notes

- Commits: `1bc72de` rename (tests equal the base: 130 files, 2,536 passed), `01f3a04` stubs and failing tests (72 new tests fail, build passes; lint fails on unused stub parameters, which the spec does not require), `7d1cea0` implementation (`npm run check`: 134 files, 2,610 passed; lint, format, build pass; `npm audit` clean).
- Loop 1 re-applied them as `b5c1239` (rename, unchanged), `5c19c59` (stubs and tests, plus the `OVERLAY_REPLACED_KEY` stub constant and the tests of the amendment and patch rows 3–6: 79 tests fail, all of them new or amended; build passes) and `d5a0b62` (implementation: `npm run check` 134 files, 2,621 passed; lint, format, build pass; `npm audit --audit-level=high` exits 0, 9 moderate findings from ESLint's minimatch, not new).
- The New job test of row 4 passes at the stubs commit too (the stubbed `toJobError` never returns the new kinds); it failed on `7d1cea0`.
- `toJobError` maps `resource.changed_elsewhere`/409 to `conflict` and `resource.not_found`/404 or `job.locked`/`job.completed_locked` on `id` to `reload` for any caller; create never receives them.
- `AppHistoryService` also clears `goingBack` on `NavigationSkipped`, so a skipped navigation can't leave Back stuck.
- After the Edit sheet closes, the focus is not moved back to the screen (the menu button that opened it is gone); Cancel job has the same gap.
- `ConfirmDialog`: with no text, `.title + .buttons` keeps the space above the buttons.
- Review round 2: patch rows 20–22 folded in; final commits `b5c1239` (rename), `d4d8a20` (stubs and tests), `5e7b703` (implementation). `npm run check`: 134 files, 2,621 passed; lint, format, build pass. Rows 24–26 deferred to `deferred-work.md`.
- Post-review fixes (uncommitted, 1 Dec 2026): `npm run check` 135 files, 2,629 passed; lint, format and build pass; the build has a separate `job-form` chunk (about 37 kB). New tests: delete conflict banner, refusal reason banner, the not-found fallback, `backTo` outcomes, the guard against an earlier navigation, `release()` (`overlay-history.spec.ts`).

## Spec Change Log

- **Loop 1 (review of `7d1cea0`).** Trigger: triage rows 1–2: a Job created from the Add job sheet gets a history position one too low (the sheet's own entry is never counted), so `backTo('/jobs')` can go back to the screen Add job was opened on. Amended: Code Map (the overlay-replaced marker in `history-position.ts`, `ProviderSheetService.navigate`, `AppHistoryService.record`, a spec case) and Design Notes (patch rows 3–4). Known-bad state avoided: Delete job landing on Customers (or another tab) instead of the Jobs list. KEEP: everything else in `1bc72de`, `01f3a04`, `7d1cea0` (saved as `commit1-rename.patch`, `commit2-stubs-and-tests.patch`, `commit3-implementation.patch` in `C:/Users/gorch/AppData/Local/Temp/claude/9e951b9fff36c653/06ea0c61-1a1e-4f85-8db4-35fdb2ed3ea1/scratchpad/`): the rename, the stubs and every test, `JobForm` edit mode, the menu, `jobDeleteText`, the optional dialog text, `backTo` and its URL list, the page flows; re-apply them and change only what the amendment and patch rows 3–6 need (tests in commit 2, code in commit 3).
- **Post-review change (developer's request, 1 Dec 2026, after `bmad-review` adversarial findings 1, 2, 8, 9, 14, 15).** The frozen matrix was changed by the developer: a delete `409` shows the conflict banner with Reload, a rule refusal shows the reason; `backTo` resolves its outcome and the page falls back to the not-found state; the double-tap guard follows only the navigation it started; `release()` returns the marked extras; features reach `AppHistoryService` through `APP_HISTORY`; the Edit sheet is loaded with `@defer`. KEEP: everything else of `b5c1239`, `d4d8a20`, `5e7b703`.

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | edge-case | `backTo` reads `urls[position-1]` but a Job created from the Add job sheet has a position one too low, so Delete can go back to the screen Add job was opened on | medium | `OverlayHistory.push` copies the page state (with its position) into the sheet's entry; `ProviderSheetService.navigate` replaces that entry with `replaceUrl`, and `record` keeps `previous` for a replace, so Jobs → Customers → Add job → Save gives the Job Customers' position and `urls[p-1] = '/jobs'`; `location.back()` then lands on Customers | bad_spec |
| 2 | edge-case | (same as 1, stated as a claim against the intent) | medium | same root cause as 1 | bad_spec (with 1) |
| 3 | blind, edge-case | the page's `isConflict` misses a bare 409 (`SwaggerException` status 409) that `toJobError` treats as conflict | low | `job-page.ts` `isConflict` checks `code` only; a bodiless 409 on delete shows "Couldn't save" with Try again; one-line correction | patch |
| 4 | edge-case | New job create maps a bare 409/404 to `conflict`/`reload`; `reloadRequested` has no listener in the shell, so Save fails silently | low | `toJobError` returns the new kinds for any caller; `JobForm.onFailed` emits `reloadRequested` in New mode; a direct guard in `onFailed` fixes it | patch |
| 5 | verification-gap | no test for clearing `goingBack` on `NavigationSkipped` | low | filed evidence: no spec produces a skipped navigation | patch |
| 6 | verification-gap, blind | no test that a successful edit (or its Reload) clears an earlier status failure banner | low | filed evidence: every edit test starts without a banner | patch |
| 7 | blind | `id` field compared case-insensitively in `toJobError` but exactly in the page | low | the server always sends `id` lower case (`JobRuleErrors.IdField`); unlikely, fix adds a shared helper | rejected |
| 8 | blind | `askToDelete` opens the dialog while busy, and its Delete then does nothing | low | the menu opens only when not busy (`openMenu`), so busy can't start between menu and dialog in everyday use; the cancel dialog has the same pattern | rejected |
| 9 | blind | Reload or a locked Job closes the sheet and drops typed values without asking | false | the frozen matrix asks for exactly this (Edit 409, Edit locked/gone) | rejected |
| 10 | blind | focus falls to `body` after the Edit sheet or delete dialog closes | low | real for keyboard and screen-reader use, not for touch; Cancel job has the same gap; a fix needs a focus target API in the header (new surface) | rejected |
| 11 | blind | no screen-reader confirmation after edit or delete | false | the story says no success notification; the screen change itself is the result | rejected |
| 12 | blind | `JobForm` stays busy after `saved` if the host doesn't close it | false | the only host (`JobPage.onEdited`) always closes it; the sheet is destroyed | rejected |
| 13 | blind | `OVERLAY_ENTRY_KEY` value `'jobVisitSheet'` now also marks the Edit entry | low | cosmetic, the value is only a marker | rejected |
| 14 | blind | `JobForm` becomes a mode-flag component | false | decision A1 and F2 of the approved note | rejected |
| 15 | blind | `jobDeleteText` returns `null` but the dialog wants `undefined` | low | cosmetic | rejected |
| 16 | blind | the delete failure banner says "Couldn't save" | false | the card and the layout `delete_job_error` use this text | rejected |
| 17 | blind | missing tests: Edit `banner` kind (429), Delete while busy, `job` input changing while editing | low | the `job` input can't change while the sheet covers the screen; the other two are unlikely paths | rejected |
| 18 | edge-case | `backTo` no-op or cancelled navigation leaves the page busy on a deleted Job | low | `goingBack` is only true while a Back is already leaving the page; a cancelled navigation needs a guard refusal (sign-in expiry redirects anyway) | rejected |
| 19 | edge-case | the route id changes while a DELETE is in flight | low | needs browser Back/Forward between two Job entries during the request; unlikely | rejected |
| 20 | verification-gap (round 2) | the Edit job conflict banner's amber variant is not asserted | low | filed evidence: `job-form-edit.spec.ts` checks text and Reload only; flipping `variant` to danger passes every test | patch |
| 21 | verification-gap (round 2) | Cancel job / Move to Active now treat a bare 409 as conflict, untested | low | filed evidence: `job-page-status.spec.ts` only has a 409 with a code | patch |
| 22 | blind (round 2) | doc comments still describe only New job / `create` (`toJobError`, `JOB_FIELDS`, `JOB_FORM_MESSAGES`, `Child`, `JobService.update` "as create does: 409") | low | read at those lines; direct doc correction | patch |
| 23 | blind, edge-case (round 2) | New job now shows "Something went wrong…" instead of the code's own text for a 404/409 | low | a create never gets these (server); unlikely, and the fix needs the code carried through the new kinds | rejected |
| 24 | blind (round 2) | `.claude/rules/client.md` `shared/history/` entry doesn't list the Job page as an `OverlayHistory` user | low | read at that line; agent-context file | defer |
| 25 | blind (round 2) | `job-page.ts` injects `AppHistoryService` from `layout/`, which the dependency rule doesn't list | low | the page already injects `ScreenHeaderService` from the same folder (pre-existing); the rule text in `client.md` needs the exception | defer |
| 26 | blind (round 2) | Customer archive still uses `navigateByUrl('/customers', { replaceUrl: true })` and leaves a second Customers entry | low | pre-existing in `customer-page.ts` `onArchived`; not caused by this story | defer |
| 27 | blind (round 2) | no test for Back while Edit job Save is on its way | low | `FormFooter.requestClose` does nothing while busy (its own spec pins it); unlikely path | rejected |
| 28 | blind (round 2) | `JobForm` in edit mode still provides `provideVisitNow()` and imports New job children | low | negligible cost (one root service read); decision A1 keeps one component | rejected |
| 29 | edge-case (round 2) | a delete refused with another 400 or a 429 shows "Couldn't save" with Try again | low | the server's DELETE only refuses with the codes in `DELETE_RULE_CODES` (3.6-T1); a 429 does clear on retry | rejected |
| 30 | edge-case (round 2) | after `location.back()`, Forward reopens the deleted Job ("This job no longer exists.") | low | accepted in design note risk 4 | rejected |
| — | carried | focus after Edit/delete dialog (row 10), stuck busy if `backTo`'s navigation fails (row 18), busy after `saved` (row 12), `id` case and duplicate checks (row 7), Reload drops typing (row 9), `OVERLAY_ENTRY_KEY` name (row 13), guards differ (row 8), `deleteText` (row 15) | carried | the code there still reads as those rows describe | as logged |

## Design Notes

- The delete dialog and the menu hold no history entry, so `backTo` runs straight after a successful `DELETE`; the Edit sheet's entry exists only while it is open. Calling `OverlayHistory.leave()` and `backTo` together would step back twice.
- `JobForm.onFailed` in New mode (no `job`) shows `conflict` and `reload` as a danger banner with the fallback text and no action: a create never gets them, and nothing listens to `reloadRequested` there.
- The page's `isConflict` also counts a bare 409 (`status === 409`, as `toJobError`).
- `JobForm` keeps `provideVisitNow()`; in edit mode Visits are hidden but the provider stays.

## Verification

**Commands:** (from `src/client`)
- `npm run check` -- expected: format, lint, tests and build pass.
- `npm audit --audit-level=high` -- expected: no new findings.
