# Design Note: Estimate and Invoice forms: handle changes made meanwhile on another device or by the Customer
**Task:** [#634 Estimate and Invoice forms: handle changes made meanwhile on another device or by the Customer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/634) (Story 4.4: "Edit and delete a Pending Estimate", Story 4.5: "One Estimate per Job", Story 5.2: "Add an invoice in a Job without an Estimate", Story 5.7: "Edit a Pending Invoice, choose and add items")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-16

## 1. What this touches
A client-only fix in the shared document form (`shared/documents/document-form-page/document-form-page.ts`) for six cases where the Job or the document changes while the form is open. Cases 1–5 are the BA decisions of 16 Dec 2026 in Stories 4.4, 4.5, 5.2 and 5.7; case 6 and the extra toasts of case 4 are the developer's answers to this note's questions:
1. The new Estimate form, when the Job got an Estimate meanwhile, opens that Estimate with no message. It should go back to the Job with the toast "This job already has an estimate.", as the Invoice form does.
2. The new Estimate form, when the Job was deleted meanwhile, keeps "Couldn't save…" with a Try again that can never work.
3. The new Estimate and new Invoice forms hang on Reload when the Job was deleted (the banner stays).
4. Edit estimate and Edit invoice, when the Customer answered or the document was paid in cash or canceled, go to the document screen with no message. They should show "This estimate can't be changed any more." or "This invoice can't be changed any more." (both texts are already in `api/error-messages.ts`). By the developer's answers to this note's questions (17 Dec 2026), the same toasts also show when Edit estimate or its Delete is refused because the Job got an Invoice meanwhile (`estimate.invoiced`), when Delete is refused because the document is no longer Pending, and in the Revise forms: "This estimate can't be revised any more." or "This invoice can't be revised any more." on Save or Reload.
5. Save in Edit invoice stays inactive after a tax rate change in Settings (BUG-021 for the Invoice).
6. The new Estimate and new Invoice forms that open on a deleted Job (for example on return from Tax & Time zone) show "Couldn't load…" with a Try again that can never work. By the developer's answer (17 Dec 2026), they go back to the Job, as on Reload.

- **Client:** `document-form-page.ts` (the gate `awayTargetOf`, the load, `modeRefusalOf`, `onDeleteFailed`, `reload()`, `reloadSaved()`, `dirty`, `ModeSpec` and `MODES`, the JSDoc of the form) and the Vitest specs of the six forms from a Job (`estimate-form-page.spec.ts`, `estimate-form-edit.spec.ts`, `estimate-form-revise.spec.ts`, `invoice-form.spec.ts`, `invoice-edit-form.spec.ts`, `invoice-revise-form.spec.ts`).
- **Existing specs of the old behaviour (in scope):** rewritten to the new behaviour, not deleted, so the coverage stays:
  - `estimate-form-page.spec.ts`: `estimate.already_exists` reads the Job again and opens its Estimate; its "Couldn't save…" fallback when that read fails (becomes: no toast while the way back to the Job does not happen); the conflict banner's Reload that opens the Estimate the Job now has (two specs); opening on a Job that already has an Estimate.
  - `estimate-form-edit.spec.ts`: `estimate.not_draft` and `estimate.invoiced` on Save (three specs), Reload of an Estimate that is not a Draft any more, and Delete refused with `estimate.not_draft` or `estimate.invoiced`; each now also expects the toast.
  - `estimate-form-revise.spec.ts`: `estimate.not_revisable` and `estimate.invoiced` on Save; `invoice-edit-form.spec.ts`: `invoice.not_pending` on Save; `invoice-revise-form.spec.ts`: `invoice.not_revisable` on Save; each now also expects the toast.
- **Also, from the manual checks (17 Dec 2026):** the Job screen's "This job no longer exists." loses its second back, "Back to jobs", under the header's "‹ Jobs" (issue #644, link it in the PR); and Try again of the failed load of the edit and revise forms, when the saved document was deleted and the way back did not happen, tries the way back again, as for a deleted Job.
- **Server, layouts, new texts:** none. The server already sends every code used here and copies the current tax again on each Invoice edit.
- **Depends on:** 4.4, 4.5, 5.2 and 5.7, all in `main`.

## 2. Data flow
**New Estimate from a Job; the Job got an Estimate meanwhile (case 1):**
1. Save is refused with `409 estimate.already_exists`, Reload reads the Job with an Estimate, or a stale or direct URL opens the form on such a Job.
2. Nothing is saved. The form gives back its Back entry and goes back to the Job's own entry (or the Job in place of the form).
3. Once the form has left, the toast "This job already has an estimate." shows with no icon. The Job reads itself and shows its Estimate row.
4. With an Invoice and no Estimate it works as today: "This job already has an invoice.". By the developer's decision after the review (17 Dec 2026), the new Invoice form shows the same toast when its Save is refused with `job.invoiced`, as it already does when it opens or reloads on a Job with an Invoice.

**New Estimate or new Invoice from a Job; the Job was deleted meanwhile (cases 2, 3 and 6):**
1. Save is refused with `404 resource.not_found`, or Reload's read of the Job, or the Job read of the form's own load when it opens, answers `404 resource.not_found`. Only that code on the Job read counts: a bare `404` with no body (routing or a proxy) stays a failed Save with Try again, keeps the Reload banner and the typed items, or is a failed load with Try again; a failed profile read is never a deleted Job.
2. Nothing is saved. The form goes back to the Job with no banner and no toast.
3. The Job screen reads the Job, gets `404` and shows its own "This job no longer exists." with Back to jobs.
4. When that way back does not happen on open, the failed load says "This job no longer exists." instead of "Couldn't load…", and Try again reads the Job again and tries the way back again.

**Edit and Revise forms of an Estimate or an Invoice; the document left the status the form needs (case 4):**
1. Save is refused with `409 resource.changed_elsewhere`: every answer of the Customer, Paid in cash and a cancel raise the version, and the server checks the version before the status, so this is how such a Save is refused in practice. The form reads the document again; when it left the status the form needs, it goes on as below; when that read answers `404` (deleted meanwhile), the form goes where it was opened from, as after a Delete; else the conflict banner shows (found in the manual checks, 17 Dec 2026). Save is also refused with `estimate.not_draft`, `estimate.not_revisable`, `invoice.not_pending` or `invoice.not_revisable` on `id`, or with `estimate.invoiced` (the Job got an Invoice); **Delete** is refused with `estimate.not_draft`, `estimate.invoiced` or `invoice.not_pending`; or Reload reads the document in another status.
2. Nothing is saved or deleted. The form goes back to the document screen's own entry, which reads it again with its new status.
3. Once the form has left, the mode's toast shows with no icon: "This estimate can't be changed any more." (Edit estimate and its Delete), "This invoice can't be changed any more." (Edit invoice and its Delete), "This estimate can't be revised any more." or "This invoice can't be revised any more." (the Revise forms). When the navigation does not happen, there is no toast and the form works again, as for every toast of this form.
4. A Delete refused with a plain `409` (the document was only changed elsewhere, still Pending) goes back to the screen as today, with no toast. Opening a form on a document already in another status (a stale or direct URL) also stays as today: its screen in place of the form, with no toast.

**Edit invoice; the tax rate changed in Settings (case 5):**
1. The form reads the Invoice and the profile. The Invoice has a Taxable Line item and the profile's rate or name differs from the saved one.
2. `dirty` is true, so Save is active with no change of the Line items, and Cancel asks "Discard changes?", as in Edit estimate.
3. Save sends `PUT /api/invoices/{id}`. The server copies the current tax, and the Invoice screen shows the new totals.

## 3. Alternatives
### A. How the new Estimate form treats a Job that got an Estimate
#### Option A1: Change the gate `awayTargetOf` itself: an Active Job with an Estimate returns `{ kind: 'job', toast }`
- **Pros:** one rule for opening, Reload and a stale screen, as the Invoice form's gate already works. The `'estimate'` away target and `openExisting()` (an extra read of the Job after the refusal) are removed.
- **Cons:** a stale or direct URL of a Job with an Estimate now lands on the Job, one tap further from the Estimate.

#### Option A2: Keep the gate and change only Save's refusal and Reload
- **Pros:** opening by URL is unchanged.
- **Cons:** two rules for the same situation in one form. Reload uses the gate, so it would need its own exception.

### B. Where the Save refusals of the new forms from a Job live
#### Option B1: One `case 'new': case 'newInvoice':` in `modeRefusalOf`, with a per-kind toast helper
- **Pros:** both forms leave the same way for a locked Job, a Job taken meanwhile and a deleted Job. Only the toast differs by kind (the Estimate's `estimate.already_exists` and `job.invoiced`, the Invoice's `invoiceTakenOf`). The two forms can't drift apart again, which is how cases 1 and 2 came about.
- **Cons:** touches the Invoice's branch, which works today. Its specs must stay green unchanged.

#### Option B2: Add the two missing branches to `case 'new'`
- **Pros:** the smallest diff. The Invoice's branch is untouched.
- **Cons:** the same leaving code written twice more in the `switch`.

### C. How Reload and the form's load know the Job was deleted
#### Option C1: Any `404` of the Job read (`isNotFound`)
- **Pros:** the same test as `reloadSaved()` and the edit form's open (`gone`). A `GET /api/jobs/{id}` `404` can only mean the Job is gone. At worst, a stray `404` sends the Provider to the Job, which reads itself again.
- **Cons:** differs from Save, which tests the code.

#### Option C2: Only `404 resource.not_found` by its code
- **Pros:** the same test as Save.
- **Cons:** a read `404` with no body keeps the banner for ever, the hang this case fixes.

### D. Where the per-mode differences of cases 4 and 5 live
#### Option D1: Two new `ModeSpec` fields in `MODES`: the toast of a document that left its status (`leftStatusToast`), and whether a Settings tax change counts as a change (`countsTaxChange`)
- **Pros:** the pattern the form already uses: "a new mode must give every field, so no branch silently falls into an Estimate one". Case 5 is exactly such a slip (`mode === 'edit'` left out `editInvoice`).
- **Cons:** each of the eight modes gets two more lines.

#### Option D2: Mode tests in place (`mode === 'edit' || mode === 'editInvoice'`)
- **Pros:** fewer lines.
- **Cons:** the next mode can slip again, as `editInvoice` did.

## 4. Chosen approach and why
1. **Gate: Option A1.**  
   **Reason:** the AC of Story 4.5 asks for the same result on Save and Reload as the Invoice form, and the issue includes the stale screen. One gate for both kinds is simpler than two rules. `openEstimate()` stays, since a successful Save still opens the new Estimate in place of the form.
2. **New-form refusals: Option B1.**  
   **Reason:** Stories 4.5 and 5.2 now describe the two forms "as" each other. The Invoice form's specs (`invoice-form.spec.ts`) guard its unchanged behaviour.
3. **Deleted Job on Reload and on open: Option C2** (the developer's decision after the review, 17 Dec 2026; the first draft chose C1).  
   **Reason:** with C1, a bare `404` from a proxy or a deploy on Reload sent the Provider back to the Job and threw away the typed items, while Save kept them for the same answer. C2 tests the same code as Save, so the three paths agree; the cost is that a bare `404` keeps the banner or the failed load, where Try again or Reload can be tapped again. It goes back to the Job with no toast, through `leaveFor({ kind: 'job' })`. On open, the Job read is marked (`JobReadFailure`), so a `jobGone` signal fires only for the Job read's `404 resource.not_found`, never for the profile read; it runs the way back as `goAway`, and when that navigation does not happen the failed load says "This job no longer exists.", with a Try again that reads again and tries the way back again.
4. **Mode differences: Option D1.**  
   **Reason:** `leftStatusToast` is `ERROR_MESSAGES[Estimate_not_draft]` for `edit`, `ERROR_MESSAGES[Estimate_not_revisable]` for `revise`, `ERROR_MESSAGES[Invoice_not_pending]` for `editInvoice`, `ERROR_MESSAGES[Invoice_not_revisable]` for `reviseInvoice`, and `null` for the new forms. Each refusal that leaves for the document screen because of its status (Save, Delete, Reload) shows it through one helper, `showLeftStatusToast()`; `estimate.invoiced` uses the mode's text too, not its own longer one, so the four texts are the only ones. `countsTaxChange` is true only for `edit` and `editInvoice`; the revise modes save with no changes anyway (5.11-T2 note, risk 6). The toast shows only once the form has left (`this.leaving` after `leave`), as the existing toasts do.
5. **Tests: failing first,** one or more specs for each case and form, Save, Delete, Reload and open paths included. The specs that assert the old behaviour are rewritten, not deleted, as listed in section 1. Every other spec stays green unchanged.

## 5. Risks and impact
1. **Changed behaviour of the new Estimate form:** a stale or direct URL of a Job with an Estimate no longer opens that Estimate but the Job with a toast. This was decided by the BA (Story 4.5). The existing specs of the old behaviour are rewritten as part of this task (section 1), so a missed one fails `npm run check` instead of passing silently.
2. **The Invoice form's branch is merged with the Estimate's (B1):** a slip would change a working form. Mitigated by the unchanged existing specs of `invoice-form.spec.ts`. The per-kind toasts stay as they are today, except that the Invoice now also says "This job already has an invoice." on `job.invoiced`, as on open and Reload (developer's decision after the review); `job.locked` and `job.completed_locked` still show no toast on either form.
3. **A toast over a form that stays:** if the navigation back fails, a toast must not show. The form uses the existing `leaving` check after `leave`, and a spec covers it for case 4.
4. **A `404` on open that is not the Job's (case 6):** the load reads the Job and the profile together. The Job read is marked, so a `404` of the profile, or a bare `404` of the Job read, is a failed load with Try again and never sends the form back to the Job (resolved after the review, 17 Dec 2026).
5. **More toasts than the issue lists:** the Revise forms, Delete and `estimate.invoiced` show a toast by the developer's decision (17 Dec 2026), which the stories don't describe yet. The BA should add it to Stories 4.4, 4.11, 5.7, 5.8 and 5.11, or the QA test cases will not expect it.
6. **Edit invoice after a tax change (case 5):** Cancel with no item change now asks "Discard changes?" and holds the Back entry, as Edit estimate already does. The rate 0 case stays excluded by `taxChanged` (Save would only open "Set up tax rate").
7. **Large file:** `document-form-page.ts` is about 1,900 lines and every mode runs through `modeRefusalOf`. The changes are local to the functions listed in section 1, and the JSDoc that describes the old behaviour (the class comment, `AwayTarget`, `awayTargetOf`, `reload`, `reloadSaved`, `onDeleteFailed`, `dirty`) is updated with them.
8. **Another open task in the same file:** BUG-030 (#660) changes the back of the Edit and Revise forms to "‹ Estimate" or "‹ Invoice" in `document-form-page.ts` and probably in the same edit-form specs. The behaviours don't overlap, but whichever branch merges second may need to resolve conflicts.
9. **Security, data and performance:** no change. Nothing new is sent or stored. Case 1 drops one extra read of the Job (`openExisting`).

## 6. Technologies
- Angular 22, TypeScript 6, RxJS 7; Vitest 5 with jsdom.
- No new packages, no API changes, no `npm run api:generate`.

## 7. Questions for the BA/QA intern
None. The three questions of the first draft were answered by the developer on 17 Dec 2026 and are built in this task.

## 8. Estimate
**5 hours.**

- the failing Vitest specs for the six cases in six spec files and the rewritten specs - 2.5 h;
- build (gate, merged refusals, Reload and open `404`, the two `ModeSpec` fields with the toast helper on Save, Delete and Reload, `dirty`, JSDoc) - 2 h;
- `npm run check`, docs - 0.5 h.
