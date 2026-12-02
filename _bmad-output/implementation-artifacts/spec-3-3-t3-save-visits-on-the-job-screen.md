---
title: '3.3-T3 Save Visits on the Job screen'
type: 'feature'
created: '2026-11-27'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '8def12378e782e51c070e7f9b63f9e0a53518345'
context:
  - '{project-root}/docs/design/epic3/story3/design-note-save-visits-on-the-job-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** On the Job screen (`/jobs/:id`) the Visits part and the Visit sheet are not connected: a tap on a card or **Add visit** does nothing, and nothing is sent to the 3.3-T1b endpoints.

**Approach:** Client only. `JobPage` opens the Visit sheet, sends add, update or delete through `JobService`, and applies the answer to the Job it shows. The sheet stays shared with the New Job form: it only gets a busy state and a failure to show. Tests first.

## Boundaries & Constraints

**Always:**
- Decisions (developer, design note of 27 Nov): A1 (the page sends, the sheet gets `saving` and `error`), B1 (apply the answer to the Job: append, replace or remove, then sort; no second request; no toast), C1 (`400 job.visits_required`, `visit.past_locked`, `job.too_many_visits` show the amber banner with **Reload**, as a `409`).
- Failure texts: no signal, status 0, 5xx or `server.unexpected` → danger banner `SAVE_NETWORK_ERROR_MESSAGE` with **Try again** (a failed Add or Edit runs Save again with the values on screen; a failed Delete sends the same delete again; developer decision, 30 Nov); `409` or the three `400` codes → amber banner `ERROR_MESSAGES[resource.changed_elsewhere]` with **Reload** (reads the Job, closes the sheet; a failed read keeps the sheet with "Couldn't load. Check your signal and try again." and **Try again**; changed later in Design Note 3.7-T3, section 9: the sheet closes at once and a failed read is the screen's centred load error); `400 validation.failed` with `date`, `startTime`, `endTime`, `purpose` → the text under that field; `404` on add or edit → close the sheet and reload the Job at once; on delete, `404` is done; any other code → danger banner with the code's text, no action.
- Values typed stay on every failure. A new banner takes the focus. Request in flight: footer busy, nothing closes (✕, Cancel, Esc, Back); Delete closes its dialog, then the sheet shows busy. A result after the page is left is ignored.
- The page provides `provideVisitNow()`, passes `canDelete` (more than one Visit) and `locked` (not Active), leaves `unsaved` off. Back with the sheet open acts as ✕ (one history entry, as My Items and the New Job sheet). `toVisitError(error)` in `visit-errors.ts` reads `code` and `status` without `instanceof`, as `toJobError` does.
- `features/` never import each other; the New Job form's tests stay green with the new sheet inputs unset.

**Never:** the overlap warning (3.3-T4), the **…** menu and statuses (3.5), Visits on the New Job form, Home, a change to `VisitsPart`, the card, `visit-rules.ts` or the sheet's fields and Discard, a toast, an idempotency key, a server change.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected |
|---|---|---|
| Add | Save valid, `201` | sheet closes, Visit in the list sorted, **Add visit** hidden at 5 |
| Edit | Save, `200` | card shows the change, list re-sorted; `PUT` carries the Visit's `version` |
| Delete | Delete confirmed, `204` or `404` | Visit gone, **Add visit** back below 5 |
| Only Visit | Job with one Visit | no **Delete visit** |
| Past Visit / Completed or Canceled Job | card tapped | view only |
| No signal | status 0 | danger banner, values stay, **Try again** sends again |
| Conflict | `409`, or `400` of the three codes | amber banner; **Reload** reads the Job, closes the sheet |
| Field codes | `400` `visit.date_in_past`, `visit.end_not_after_start`, … | text under the field |
| Gone | `404` on add or edit | sheet closes, Job reloaded; "This job no longer exists." if it is gone |
| Discard | typed, then ✕ | "Discard changes?" as on the New Job form |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/job.service.ts` (+ `.spec.ts`) -- add `addVisit(jobId, body)`, `updateVisit(jobId, visitId, body)`, `deleteVisit(jobId, visitId)` on the generated `JobsClient` (already generated); the file doc says failures are the problem body or a `SwaggerException`.
- `.../jobs/visit-errors.ts` (new, + spec) -- `toVisitError`: `fields` (map `date`, `startTime`→start, `endTime`→end, `purpose`), `network`, `conflict`, `gone`, `banner`; model on `new-job-page/job-errors.ts` and `shared/items/item-errors.ts` (`conflict`, `notFound`).
- `.../jobs/job-page/job-page.ts`, `.html`, `.scss` -- add `child` state, edited index, attempt, `saving`, `error`; `rxResource` `job` stays the source (use `job.set` or a local override to apply the answer; `job.reload()` for Reload); `visitsReadOnly` exists; `isNotFound`, `JOB_LOAD_ERROR_MESSAGE` exist; header **…** untouched. *(Later: `JOB_LOAD_ERROR_MESSAGE` was removed and a failed Reload is the screen's centred load error; Design Note 3.7-T3, section 9.)*
- `.../jobs/visit-sheet/visit-sheet.ts`, `.html`, `.scss` -- add inputs for busy/saving and the failure, outputs `retried`, `reloaded`; reuse `Banner` (`variant` `danger` / `warning`, `actionLabel`, `busy`, `action`), `FormFooter` (`busy`, `saving`), `afterNextRender` focus pattern; server field texts under fields. `save()` already emits `saved` and resets the footer on refusals; today it never stays busy.
- `.../jobs/new-job-page/new-job-page.ts`, `.html` -- the pattern for hosting the sheet (`Child`, `onVisitSaved`, `requestClose()`); do not change it.
- `.../shared/items/item-form/item-form.ts` -- the pattern for the amber Reload and danger Try again banners, `reload()` and `rebuild()`.
- `.../api/error-messages.ts` -- `SAVE_NETWORK_ERROR_MESSAGE`, `ERROR_MESSAGES` for `resource.changed_elsewhere` and the `visit.*` codes.
- `.../shared/history/overlay-history.ts`, `features/my-items/my-items-page/my-items-page.ts` -- one history entry for Back.
- `.../jobs/job-page/job-page.spec.ts` -- harness to copy (`RouterTestingHarness`, `JobService` stub, `NOW` 11/25/2026 9:00 AM, `VISIT_NOW`); `visit-sheet.spec.ts` -- extend.
- `layouts/visits/` -- `job_visits_360`, `visit_save_error_360`, `visit_conflict_360` (red today; the amber one is a design asset).

## Tasks & Acceptance

**Execution (tests first, then code):**
- [x] `job.service.spec.ts`, `visit-errors.spec.ts`, `visit-sheet.spec.ts` (busy, banners, field texts, Try again, Reload, focus) -- write failing tests
- [x] `job-page/job-page-visits.spec.ts` (new) -- the flows of the matrix and issue 228 on the real page, header and Visits part; server stubbed at `JobService`
- [x] `job.service.ts` -- three Visit methods
- [x] `visit-errors.ts` -- `toVisitError`
- [x] `visit-sheet/` -- the new inputs and outputs; the New Job form's specs stay green
- [x] `job-page/` -- open, send, apply, retry, reload, Back, close rules

**Acceptance Criteria:**
- Given the branch, when `npm run check` runs in `src/client`, then format, lint, all tests and the build pass.
- Given a Job with 5 Visits, when one is deleted, then **Add visit** shows and the request was a single `DELETE`.
- Given a failed Save then **Try again**, when the second call succeeds, then the sheet closes and the Visit appears once.
- Given the sheet open on a Job, when the Job is left while a request is on its way, then the answer changes nothing and nothing throws.

## Implementation Notes

## Spec Change Log

- 30 Nov, developer decision after an outside review (the human renegotiated the frozen block): **Try again** of a failed Add or Edit runs Save again with the values on screen (re-validated, "now" re-read, the Visit's current `version`); a failed Delete still sends the same delete. Known-bad state avoided: the Provider fixes a field after a failed Save, taps Try again, and the old values are saved. KEEP: the banner stays busy until the answer; `retry` and `retried` stay for Delete only. Also: the "no toast" tests spy on `ToastService.show` (the old selector never matched), tests for Reload in flight and for a field-level `400` on Edit, and `epic-3-context.md` left out of this change.

## Review Triage Log

| Finding | Claim | Verdict | Evidence / route |
|---|---|---|---|
| VG1 | `isCurrent` id check untested (route moves to another Job while a request is on its way) | low | patch: pre-verified; test with a pending `Subject` and `/jobs/job-2`. |
| VG2 | Focus after the sheet closes never asserted | low | patch: pre-verified; `activeElement` assertions after Edit (re-sorted card) and Add/Delete (Add visit). |
| VG3 | Fields read-only while busy not pinned | low | patch: pre-verified; assert the four inputs ignore typing while `saving`. |
| VG4 | Delete failure branches and Try again for delete untested | low | patch (tests only): delete with no signal then Try again; delete with a field-level `validation.failed` gives a plain danger banner. |
| B1 + E1 + E10 + VG other | Try again after a lost answer can add the Visit twice | low | rejected: accepted risk in the design note (section 5.3); the spec forbids an idempotency key; an edit gets `409`, a delete `404`. |
| B2 + VG other | the Job's own `version` is stale after a Visit change | low | patched later (30 Nov, reviewer on the PR): `apply` raises the Job `version` by one after an add and a delete, as the server does; Cancel job and Move to Active of 3.5 send it. Tests in `job-page-visits.spec.ts`. |
| B3 + E3 | `apply` skips an add at 5 Visits (stale list) or an update with no answer and still closes | low | rejected: needs the server to have created a 6th-slot Visit while the screen shows 5 (a Visit deleted on another device); the next load shows it; the fix adds a branch and a reload. |
| B4 + E11 | a `404` on add or edit closes the sheet with no word; a `404` on delete is applied without a read | low | rejected: the decided behaviour (design note §2.7, as the item form); Job-gone-on-delete is rare and the screen is right on the next load. |
| B5 + E6 | `job.locked` (and other non-field codes) shows a plain danger banner with no Reload | low | rejected: risk 6 of the design note (until 3.5-T2c); `fromValidation` ignoring a non-field code beside field codes is the `toJobError` rule. |
| B6 | `visit.past_locked` amber text says "another device" | low | rejected: decision C1 (developer, 27 Nov) and risk 4 of the design note. |
| B7 | 401 and 403 not handled | false | `auth.interceptor.ts` refreshes once on `401` and the auth service signs out; 403 is not an API answer here. |
| B8 + E5 + E7 | edited Visit tracked by index; an edit with no Visit at the index does nothing; `apply` or `closeSheet` throwing becomes a failure banner | false | the Job on screen only changes through `apply`, which closes the sheet first, or `reload`, which closes it after `job.set`; the case needs a bug elsewhere. |
| B9 + E9 | the page keeps `editedIndex`, `error`, history entry when the `id` changes with the sheet open; `gone` stays set | low | rejected: a param-only route change with the sheet open cannot be reached (the page is inert, Back closes the sheet first); `linkedSignal` resets `gone` and `sheetOpen`. |
| B10 | Back after ✕, double tap, `apply` at the limit, `reload` while saving untested | low | patch only for the double tap (`sending`); the rest reject: `OverlayHistory` is tested in `shared/history`. |
| B11 | `deleteVisit` typed `Observable<void>` but the client emits `null` | low | rejected: `apply` uses `answer ?? undefined`; test name is cosmetic. |
| B12a | `destroyRef` field added, `inject(DestroyRef)` still in the constructor | low | patch: use the field. |
| B12b | `onBannerAction` treats a missing action as reload | false | a banner with no action has no button, so `onBannerAction` cannot be called. |
| B12c | new comment lines over 120 characters | low | patch: rewrap the lines this change added. |
| B12d | confusing first `open()` in a test; implausible `200` + `server.unexpected` case | low | rejected: harmless test style. |
| B13 | fixture name "Lena Park" | false | an invented name already used by `job-page.spec.ts` since the Job screen tests, not a real person. |
| E2 | Save or Delete while Reload is in flight | false | the sheet is busy (footer and fields), so neither can be emitted. |
| E8 | Reload answer not sorted | false | the API returns the Visits sorted and `VisitsPart` sorts its own display. |
| VG other | `job.service.spec.ts` diff reads oddly | false | a diff artifact; the file's tests pass. |

## Verification

**Commands:**
- `cd src/client && npm run api:generate && npm run check` -- expected: no change in `api/generated`; format, lint, tests and build pass.
- `cd src/client && npm audit --audit-level=high` -- expected: nothing high.

**Manual checks (jsdom cannot test colours or phone focus):**
- Add, edit and delete a Visit on `/jobs/:id` against the running stack; stop the API and Save: red banner, then Try again works; open the same Visit on two tabs and Save in both: the second shows the amber banner, **Reload** closes the sheet.
- The `visit_conflict` layout PNG is redrawn with the amber banner (design asset, not code).
