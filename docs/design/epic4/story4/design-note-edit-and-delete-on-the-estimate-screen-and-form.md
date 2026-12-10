# Design Note: 4.4-T2. Edit and Delete on the Estimate screen and form
**Task:** [4.4-T2 Edit and Delete on the Estimate screen and form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/384) (Story 4.4: "Edit and delete a Pending Estimate")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-04

## 1. What this touches
**Client only**, on the endpoints of 4.4-T1 (`PUT /api/estimates/{id}`, `DELETE /api/estimates/{id}?version=N`, already in the generated client as `updateEstimate` and `deleteEstimate`). The card has three steps, in this order, and each waits for the one before: (1) the layouts in `layouts/estimate-edit/` redrawn from `Story4.4_Mockups_2026.12.01.pdf` at 360 px, approved before any test; (2) the failing Vitest tests with a stubbed `EstimateService`, committed failing first; (3) the build that makes them pass.

**Changed:**
- `features/estimates/estimate-page/`: **Edit** on the right of the header for a Draft only (`HeaderAction`).
- `features/estimates/estimate-form-page/`: an edit mode of the 4.1 form for a saved Estimate: the number and the saved items, **Delete** above the footer, the dirty check against the saved items, the save and delete failures.
- `features/estimates/estimate.service.ts`: `update` and `delete`.
- `features/estimates/estimates.routes.ts`: `:id/edit` (`data.fullScreen`).
- `shared/estimates/estimate-statuses.ts`: the word of `Draft` becomes **Pending** (BA decision), so the Job screen and the Estimate screens show it the same way. The API and the server keep `Draft`.
- `features/estimates/estimate-sheet/` and `estimate-line/`: on a saved Estimate the status chip moves to the top of the sheet, above the company block (as in the BA mockup), and the read-only rows show the quantity as "$65.00 × 1", with the Taxable chip on the right of the price line and the S and M badges (blue at the time of this note; S is amber since BUG-017, see DESIGN.md › Type badge), as in the mockup and the 4.1 layout. The editable rows of the form keep the 4.2 look (chip under the price). 4.2 gave both modes the 4.2 look, so the read-only row in the code is changed back to the mockup. Until now a saved row showed only the unit price, so a quantity of 2 did not add up to the Subtotal. No line total is added (4.2, decision 9).
- The Job screen's Estimate part and the Estimate screen pass the return target in the router state when they open the Estimate (`shared/history/return-target.ts`, already there).

**Not in this task:** the link and "This link has expired." (4.6/4.7), Revise (4.11), the Estimates list (4.13), **Generate link** at the bottom of the Estimate screen in the mockup (4.6). **Depends on:** 4.4-T1, 4.1-T2, 4.2-T3, 4.3-T2, 2.4-T7 (see section 5, risk 1).

## 2. Data flow
1. The Estimate screen (`/jobs/{jobId}/estimates/{id}`) reads `GET /api/estimates/{id}`. Only for a Draft it puts **Edit** on the right of the header; Approved, Not approved and Canceled get none. The status chip says "Pending" for a Draft.
2. **Edit** opens `/jobs/{jobId}/estimates/{id}/edit` as a new history entry, passing on the return target it was opened with. The route is full screen (no tab bar). The form reads the Estimate and the Company profile together (the current tax settings, 4.3), and shows the sheet with the saved number, the Created date, the saved items (each with its own local id), the quantities and the totals worked out live. The header says "‹ Job" and "Estimate E-0001". **Delete** sits above Cancel and Save. A new Estimate's form has no Delete.
3. The Provider changes a quantity, adds or removes an item. "Changed" means the items differ from the saved ones (name, price, kind, tax status, quantity, order). Save is active only when changed and not busy.
4. **Save** sends `PUT /api/estimates/{id}` once with the items and the `version` as read. A Taxable item with no tax rate set up sends nothing and opens "Set up tax rate" (4.3-T2). On `200` the form gives its history entry back and returns to the Estimate screen, which reads the Estimate again and shows the new values, the same number and the same Created date.
5. **Cancel**, "‹ Job" or Back: with changes, "Discard changes?"; without, the form closes at once and the Estimate screen shows.
6. **Delete** opens "Delete this estimate?" (shared confirm dialog, danger variant): **Keep estimate** first and in focus, **Delete** second. **Keep estimate** sends nothing. **Delete** sends `DELETE /api/estimates/{id}?version=N`; on `204`, or on `404` (already gone), the Provider returns to where the Estimate was opened from. That is the Job now (it reads itself again and shows "No estimate yet." with **Add estimate**), and the Estimates list later (4.13). No toast.
7. Failures:
   - Save, no signal or an unexpected error: the "Couldn't save…" banner with **Try again**, the values stay.
   - Save, `409`: the amber conflict banner with **Reload**, which reads the Estimate and the profile again and shows the latest saved values (section 4, decision 5).
   - Save or Delete, `400 estimate.not_draft` (the Customer answered meanwhile): the form closes, the Estimate screen reads again, and it now has no Edit.
   - Delete, no signal: the delete failure banner with **Try again**.
   - Delete, `409` or `400 estimate.not_draft`: the Estimate screen reads again.

## 3. Alternatives

### A. How the edit form is built
#### Option A1: the same `EstimateFormPage`, a second route `:id/edit`; edit mode when the route has an `id`
- **Pros:**
  - One form, one sheet, one set of failure, tax and picker code, as the card says ("edit mode for the 4.1 form").
  - The header, the footer, "Discard changes?" and the tax pop-up work unchanged.
- **Cons:**
  - The page grows (about 780 lines now) and has two sources for the sheet (the Job when new, the Estimate when edited).
#### Option A2: a separate `EstimateEditPage`
- **Pros:**
  - Each page stays small.
- **Cons:**
  - The save, conflict, tax and discard code is copied or has to be pulled out first; a second place to fix every bug.

### B. How the form leaves after Save, Cancel and `not_draft`
#### Option B1: back to the Estimate entry (`AppHistoryService.backTo(estimateUrl)`)
- **Pros:**
  - The history stays Job → Estimate; the Estimate screen is built again and reads the new values.
  - The helper already opens the Estimate in place when the form was opened directly.
#### Option B2: always open the Estimate with `replaceUrl`
- **Cons:**
  - Leaves a second entry of the Estimate behind the form's slot after Edit, so Back shows the old form's place twice.

### C. How Delete returns to where the Estimate was opened from
The history is Job → Estimate → form, so the origin is two entries back.
#### Option C1: go two entries back when the recorded history shows the origin there; else open the origin in place of the form
- **Pros:**
  - The deleted Estimate is no longer in the history, so Back from the Job never shows it.
  - The origin comes from the router state, so the Estimates list (4.13) needs no change.
- **Cons:**
  - A small extension of `AppHistoryService` (a step count for `backTo`), which the app's own positions make possible.
#### Option C2: open the origin with `replaceUrl`
- **Cons:**
  - The Estimate entry stays behind the Job; Back reaches a deleted Estimate and its "Couldn't load" screen.

### D. What the Reload of the conflict banner does in edit mode
#### Option D1: read the Estimate again and show the latest saved values (the typed changes are dropped)
- **Pros:**
  - The banner says "Reload to see the latest"; what the Provider sees is what is saved, so a later Save cannot overwrite a change made elsewhere without being seen.
  - If the Estimate is no longer a Draft, the form leaves as for `estimate.not_draft`.
- **Cons:**
  - The typed changes are lost.
#### Option D2: keep the typed items and only take the new `version`
- **Pros:**
  - Nothing typed is lost; one tap to save again.
- **Cons:**
  - The next Save silently overwrites the change made elsewhere.

### E. The status word "Pending"
#### Option E1: change the word of `Draft` in the shared status registry
- **Pros:**
  - The Job's Estimate row and the Estimate screens say the same; one line and its tests.
#### Option E2: only on the Estimate screen
- **Cons:**
  - The same status has two words in one app.

## 4. Chosen approach and why
1. **Form: A1.** `ESTIMATES_ROUTES` gets `:id/edit` (title "Edit estimate", `data.fullScreen`) next to `new`, both using `EstimateFormPage`. The page reads `id`: with it, the sheet is filled from `GET /api/estimates/{id}` and the profile; without it, from the Job and the profile as now. The sheet's heading shows the number and the Created date (no chip, as in the mockup). **Reason:** the card asks for edit mode of the same form, and every rule already in it (save, discard, tax, failures) applies.
2. **Edit on the Estimate screen.** `ScreenHeaderService.set(null, { label: 'Edit', run })` only when the Estimate's status is `Draft`, cleared when the screen is left, as the Customer card does for its Edit. **Reason:** the "text action slot" of the header already exists.
3. **Leaving: B1** for Save, Cancel, Discard and `not_draft`. **Delete: C1.** The Estimate screen passes its return target (`{ label, url }`, the Job here) on to the form in the router state, and after Delete the form gives its history entry back and goes to that origin through `backTo`, two steps when the recorded entries show it, else in place. With no return target in the state the origin is the Job of the URL. **Reason:** Back never reaches a deleted Estimate, and 4.13 only sets its own target.
4. **Delete button and dialog.** A full-width button with a red outline above the footer, only in edit mode. The dialog is `app-confirm-dialog` with `actionVariant="danger"`: heading "Delete this estimate?", no text, `keepLabel` "Keep estimate", action "Delete", `busy` while the `DELETE` is on its way. **Keep estimate**, Esc, the scrim and Back send nothing. The order and words follow the other delete dialogs (Keep job, Keep visit, Keep item); the BA agreed to use the shared dialog, so the layout `estimate_delete_confirm` is redrawn with Keep estimate first.
5. **Conflict: D1.** **Reason:** the banner's own words, and no silent overwrite. The 4.1 create form keeps its D1 behaviour (nothing there to lose).
6. **Dirty check.** The form keeps the saved items and compares the rows with them (the sheet's `items` model), instead of "has items". The edit form's Back entry is held while changed or the picker is open, as now.
7. **Messages.** `estimate.not_draft` shows "This estimate can't be changed any more." for both Edit and Delete (the BA approved the text). The save and delete failure banners reuse the existing texts; the delete one is "Couldn't delete. Check your signal and try again." with **Try again**. The Job and My Items use "Couldn't save…" for their delete failures; this banner says what failed.
8. **Status word: E1.** `ESTIMATE_STATUSES[Draft].word` becomes "Pending". The accessible name of the Job's row and the tests that read "Draft" change with it.
9. **Order of work.** Layouts first (six PNGs in `layouts/estimate-edit/`, 360 px: `estimate_draft_screen`, `estimate_edit_form`, `estimate_delete_confirm`, `job_after_delete`, `estimate_approved_screen`, `estimate_edit_large_text`); the mockup's **Choose items** is drawn **Add item** (4.2-T3) and the Profit text follows Story 3.4. Then the tests, failing, then the build.

10. **Saved Estimate sheet (BA mockup page 1).** `estimate_draft_screen` and `estimate_approved_screen` draw the chip ("Pending", "Approved") on top of the sheet, above the company block, and the read-only rows as the mockup and 4.1 draw them (the badges, blue at the time of this note and S amber since BUG-017, see DESIGN.md › Type badge; the Taxable chip on the right of the price line) with the quantity added: "$90.00 × 1". **Reason:** the mockup shows both. This reverses 4.2's rule that a row looks the same before and after Save: the form's rows keep the 4.2 look, the saved rows follow the mockup. The Estimate screen's heading row then holds only the number and "Created …".

## 5. Risks and impact
1. **Dependencies are not all in this branch.** 4.3-T2 (the tax line, the totals and "Set up tax rate") is not merged here, and 4.2-T3's rename to **Add item** is not done (the sheet still says "Choose items"). The tests for the tax line, the pop-up and the **Add item** button cannot run until they are. The build waits for them, or this branch is rebased onto them.
2. **Existing tests change with the word "Pending", the chip position and the quantity:** the status registry spec, the Estimate part, the Job screen, the Estimate screen and the Estimate sheet and line tests that read "Draft", find the chip in the heading row, expect a row with no quantity or expect the chip under the price in a saved row. The sheet is shared with the Customer's page (4.5), which gets the same chip position and quantity.
3. **Back and the history** (the riskiest part, as in 4.1): the form's Back entry, the two-step back after Delete, a direct open of the edit URL. A wrong order leaves the form or a deleted Estimate in the history. The Back tests of the form run first.
4. **A direct URL to `…/edit` of a non-Draft Estimate** must not show a form: it opens the Estimate screen in place, as the new form does for a Job that takes no Estimate.
5. **Data consistency:** every Save and Delete sends the `version` as read, so a change made elsewhere is a `409`, never an overwrite; the status is checked on the server (`estimate.not_draft`) because the client's Edit is only a hint from the last read.
6. **Security:** the client sends only the id of the URL and the items; isolation per Provider is the endpoints' job (4.4-T1). No names or addresses are logged.
7. **Shared code:** `AppHistoryService.backTo` gets an optional step count and `shared/estimates/estimate-statuses.ts` one word; both are used by other screens, so their existing tests must stay green except the word.
8. **Large text (200%):** the form already stacks Cancel and Save; the new full-width Delete and the dialog's two buttons must not be cut. The `estimate_edit_large_text` layout and a manual check cover it.
9. **The conflict Reload drops typed changes** (decision 5); a Provider who made many changes loses them. Rare, and the banner's words say what happens.

## 6. Technologies
- Angular – 22.2.4 (signals, `rxResource`, the router), TypeScript – 6.0.3, RxJS – 7.8.2, SCSS with the design tokens.
- Vitest – 5.0.5, jsdom – 30.1.3; `RouterTestingHarness`, `SpyLocation`.
- NSwag-generated client (`EstimatesClient.updateEstimate`, `deleteEstimate`) – 14.7.1; no regeneration.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** When the Provider taps **Reload** on the conflict banner, the typed changes are dropped and the latest saved Estimate shows (decision 5). Is that fine?
- **Testing:** In the mockup the red **Delete** button is cut by the footer because the form is scrolled. Is it right that it scrolls with the form and is not fixed above Cancel and Save?
- **Future considerations:** The Estimates list (4.13) will open the Estimate with its own return target, so Delete returns there; nothing else is expected to change.

## 8. Estimate
3 Hours, compared with 4.1-T2 (the layouts, 36 tests and a 2 h build, all in one form).

- layouts, six PNGs at 360 px and 200% text, and the approval – 0.5 h;
- failing tests (the Estimate screen, the edit form, saving, closing, save failures, deleting, delete failures) – 1 h;
- build (route and edit mode, Edit, Delete and dialog, history after Delete, the "Pending" word, existing tests) – 1 h;
- checks, reviews and the manual check – 0.5 h.
