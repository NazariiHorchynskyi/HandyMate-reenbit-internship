---
title: '4.4-T2 Edit and Delete on the Estimate screen and form (client)'
type: 'feature'
created: '2026-12-04'
status: 'done'
baseline_commit: 'da60f727ffcbda458c53637e6dc02a8946dcd2de'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story4/design-note-edit-and-delete-on-the-estimate-screen-and-form.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Pending (Draft) Estimate can be seen but not changed or removed on the client, although `PUT /api/estimates/{id}` and `DELETE /api/estimates/{id}?version=N` exist (4.4-T1, issue #384).

**Approach:** Follow the approved design note (decisions 1–9). **Edit** on the Estimate screen opens the existing `EstimateFormPage` in an edit mode at `:id/edit`; **Delete** sits above the footer with the shared danger confirm dialog. Layouts in `layouts/estimate-edit/` are already committed and are the visual reference. Tests are written with the build; the status word of `Draft` becomes "Pending" in the client only.

## Boundaries & Constraints

**Always:**
- Edit mode = route has `id`. The sheet is filled from `GET /api/estimates/{id}` and the profile (read together); heading shows the saved number and Created date, saved items get new local row ids. No Delete in the new form.
- Edit only for status `Draft`; the Estimate screen sets it through `ScreenHeaderService.set(null, { label: 'Edit', run })` and clears it on leave. A direct URL `…/edit` of a non-Draft Estimate opens the Estimate screen in place; no form.
- "Changed" = rows differ from the saved ones (name, price, kind, taxable, quantity, order). Save active only when changed and not busy; sends `PUT` once with `version` as read. Taxable item with no tax rate sends nothing and opens "Set up tax rate" as in the new form.
- Leaving after Save, Cancel/Discard and `estimate.not_draft`: `AppHistoryService.backTo(estimateUrl)` (history stays Job → Estimate); the Estimate screen reads again. Cancel with changes asks "Discard changes?"; the Back entry is held while changed or the picker is open.
- Delete: `app-confirm-dialog` `actionVariant="danger"`, heading "Delete this estimate?", no text, `keepLabel` "Keep estimate" (first, focused), action "Delete", `busy` while the `DELETE` is in flight; Keep/Esc/scrim/Back send nothing. `DELETE ?version=N`; on `204` or `404` go to the origin, no toast.
- Origin = `returnTarget` in router state passed by the Job's Estimate row and the Estimate screen (`RETURN_TARGET_KEY`); without it, the Job of the URL. Go two entries back when the recorded history shows the origin there, else open it in place of the form: `AppHistoryService.backTo(url, steps?)` gets an optional step count; existing behaviour and tests unchanged.
- Failures: Save with no signal/unexpected → existing "Couldn't save…" banner + Try again, values stay. Save `409` → amber banner + **Reload**, which reads Estimate and profile again and shows the saved values (typed changes dropped); if no longer Draft, leave as for `not_draft`. `400 estimate.not_draft` on Save or Delete → form closes, Estimate screen reads again (no Edit). Delete no signal → banner "Couldn't delete. Check your signal and try again." + Try again; Delete `409` or `not_draft` → Estimate screen reads again.
- `ESTIMATE_STATUSES[Draft].word` = "Pending" (API and server keep `Draft`); update every test that reads "Draft".
- `EstimateService.update(id, version, items)` and `delete(id, version)` call `updateEstimate` / `deleteEstimate`; no regeneration. Use signals, `firstValueFrom`, design tokens, existing shared components.

**Never:** change server code, `openapi.json` or the generated client; the link/expiry (4.6/4.7), Revise (4.11), Estimates list (4.13), **Generate link**; rename **Choose items** to **Add item**; add packages; write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit visible | Estimate `Draft` | Edit on header right; chip says "Pending" | N/A |
| No Edit | Approved, Not approved, Canceled | No Edit | N/A |
| Save | Changed items | One `PUT` with items + `version`; back to Estimate screen with new values, same number and date | per Failures |
| No change | Items equal saved | Save inactive; Cancel closes at once | N/A |
| Delete | Confirm Delete | `DELETE ?version=N`; `204`/`404` → origin (Job shows "No estimate yet.") | per Failures |
| Direct edit URL | Non-Draft Estimate | Estimate screen opens in place | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates/estimates.routes.ts` -- add `:id/edit` (title "Edit estimate", `data.fullScreen`, `EstimateFormPage`).
- `src/client/src/app/features/estimates/estimate.service.ts` -- add `update`, `delete`.
- `src/client/src/app/features/estimates/estimate-form-page/estimate-form-page.{ts,html,scss}` -- 781-line new-Estimate form (`jobId` from route, `data` = Job + profile via `forkJoin`, `OverlayHistory`, `save`/`reload`/`onSaveFailed`/`leave`/`backToJob`, `FormFooter`, tax pop-up). Add the edit branch here (design A1); reuse `ConfirmDialog`, `Banner`, `estimateTotals` via the sheet.
- `src/client/src/app/features/estimates/estimate-page/estimate-page.ts` -- header Edit for Draft, opens `…/edit` with return target in state.
- `src/client/src/app/features/estimates/estimate-views.ts` -- `EstimateLineItem`, `requestItemsOf`, `estimateUrlOf`, `jobUrlOf`, `newRowId`; add an items-equality helper.
- `src/client/src/app/features/estimates/estimate-sheet/estimate-sheet.ts` -- `heading` input (number, status, createdOn) already supported; `items` model.
- `src/client/src/app/features/jobs/job-page/job-page.ts` (`openEstimate`, ~L642) -- pass `returnTarget { label: 'Job', url }` in state; `features/jobs/estimate-part/` shows the status word.
- `src/client/src/app/shared/history/{app-history.ts,return-target.ts}`, `layout/provider-shell/app-history.service.ts` -- `backTo(url)`; add optional steps; `urls[]` records positions.
- `src/client/src/app/shared/estimates/estimate-statuses.ts` -- word "Pending".
- `src/client/src/app/api/error-messages.ts` -- `Estimate_not_draft` text already present; reuse.
- Existing specs to adjust: `estimate-page.spec.ts:114`, `jobs/estimate-part/estimate-part.spec.ts:106`, status registry/Job screen specs; helpers in `estimates/estimates.testing.ts`.
- Never touch `_bmad/`, `.claude/skills/`, `api/generated/`.

## Tasks & Acceptance

**Execution:**
- [ ] `shared/estimates/estimate-statuses.ts` + the specs reading "Draft" -- word "Pending".
- [ ] `layout/provider-shell/app-history.service.ts`, `shared/history/app-history.ts` (+ specs) -- optional step count for `backTo`.
- [ ] `estimate.service.ts` (+ spec), `estimates.routes.ts` -- `update`, `delete`, `:id/edit`.
- [ ] `estimate-page.ts` (+ spec), `job-page.ts` -- Edit for Draft, return target in router state.
- [ ] `estimate-form-page.*` -- edit mode: load, heading, dirty check against saved items, save, Reload, `not_draft`, Delete button, dialog, delete failures, history after Delete, non-Draft direct URL.
- [ ] `estimate-form-page` edit specs (stubbed `EstimateService`) -- cover the I/O matrix, Back/Cancel/Discard, tax pop-up, every failure; large-text stacking of Delete checked manually.

**Acceptance Criteria:**
- Given a Draft Estimate, when Edit is tapped, then `/jobs/{jobId}/estimates/{id}/edit` opens as a new entry with "‹ Job", "Estimate E-0001", saved items, Delete above Cancel and Save.
- Given Delete confirmed, when the Provider opens the Job's Back history, then the deleted Estimate is not reachable.
- Given all existing specs, when `npm run check` runs in `src/client`, then format, lint, tests and build pass.

## Implementation Notes

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence / route |
|---|---|---|
| Save sends `version ?? 0`; tests use version 0 only (gap, blind, edge) | medium | `save` falls back to 0 and the fixture version is 0, so a hard-coded 0 passes. patch: no fallback, test with version 3 for Save and Delete |
| Return target never tested with a non-Job origin; `JobPage.openEstimate` state unasserted | low | Real gap, cheap. patch: tests only |
| `isNotFound` SwaggerException/`cause` branches, Reload with failed profile read, Delete while dirty untested | low | Branches exist in `estimate-form-page.ts`. patch: tests only |
| `SaveFailure` doc says "A failed Save" but includes `'delete'` | low | patch: one-line doc fix |
| Draft Estimate on a Canceled or Completed Job still gets Edit and Delete | maybe-false (medium) | Server check is only `estimate.not_draft`; unknown whether such a Draft can exist. defer |
| Save/GET `404` shows the generic banner, Try again cannot succeed | low | Estimate deleted on another device, one-user app; fix adds a branch. rejected |
| Delete runs `backTo(origin, 2)` with overlay entries still on the stack | false | `leave()` awaits `history.exit()` first; the dialog and a dirty form share one `OverlayHistory` entry |
| Delete `409`/`not_draft` exits silently | false | Spec Failures: the Estimate screen reads again |
| Delete banner at the top, far from the button | low | Same placement as the Save banners; rejected |
| `backTo` steps `NaN`/0; only caller passes 2 | low | rejected |
| Deep link or reload: Estimate entry stays after Delete | false | Spec and design allow it ("else in place") |
| Empty rows on edit: Save sends `PUT` with none | low | Server refuses, the refused banner shows; the spec says Save is active when changed. rejected |
| `estimate.jobId` differs from the URL | low | Isolation is the server's job. rejected |
| Delete tappable briefly on a non-Draft Estimate | false | `canDelete` needs `state() === 'content'`, which is `loading` while `awayTarget` is set |
| Header `set(null, null)` may clear the header | false | Same call as the Customer page; the page sets no title |
| "Pending" rename unannounced | false | Spec decision 8 |
| Long comment lines may fail format | false | `npm run check` passed |
| `CLAUDE.md` and rules not updated | false | Flow step 6, after review |

## Verification

**Commands:**
- `npm run check` (in `src/client`) -- expected: format check, lint, tests, build all pass.

**Manual checks (if no CLI):**
- 360 px and 200% text: Delete is not cut and scrolls with the form; dialog buttons are not cut.
