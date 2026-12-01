# Design Note: 3.6-T2. Edit job and Delete job on the Job screen
**Task:** [3.6-T2 Edit job and Delete job on the Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/308) (Story 3.6: "Edit or delete a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-30

## 1. What this touches
**Client only, in three steps:** layouts first, then failing tests, then the build. The server side is done in 3.6-T1 (`PUT` and `DELETE /api/jobs/{id}`, `canBeDeleted`, `hasDraftDocuments`, `hasExpenses` in `JobResponse`, the text of `job.cannot_be_deleted`), and the generated client already has `updateJob` and `deleteJob`.

- **Layouts:** 13 whole-screen 360 px states in `layouts/job-edit/` (`job_menu_full`, `job_menu_no_delete`, `edit_job`, `edit_job_keyboard`, `edit_job_errors`, `edit_job_errors_too_long`, `edit_job_discard`, `edit_job_save_error`, `edit_job_conflict`, `job_edited`, `delete_job_confirm`, `delete_job_error`, `job_deleted`). The HTML sources go in `docs/design/epic3/story6/job-edit/project/` and are exported to PNG with headless Edge (Chromium; Chrome isn't installed here), as Chrome was used in 3.5-T2a. They are drawn from the Job screen (3.4), the menu of 3.5, the item form sheet (2.4-T5) and the confirm dialog (2.4-T7). The card's `edit_job_errors` is split in two, because an empty description and a 101-character one can't show on the same field.
- **`features/jobs/job-menu/`:** a new input `canBeDeleted`, and new outputs `editRequested` and `deleteRequested`. **Edit** (blue) and **Delete job** (danger, only when `canBeDeleted`) go above **Cancel job** and **Back to job**.
- **`features/jobs/new-job-page/` → `features/jobs/job-form/`:** the New job sheet is renamed to `JobForm` (decision F) and gets an edit mode, as `CustomerForm` (New and Edit customer) and `VisitSheet` (Add and Edit visit) have. A new `job` input turns it into "Edit job": the Address and Job description fields are filled from the Job, and the Customer and Visits parts are hidden. Save sends `JobService.update`. It gets a new output `saved` (the returned Job) and `reloadRequested`. `job-errors.ts` gets two new kinds for the edit: `conflict` (`409`) and `reload` (`job.locked`, `job.completed_locked` on `id`, `404`).
- **`features/jobs/job-delete-text.ts` (new):** a pure function that picks the dialog text from `hasDraftDocuments` and `hasExpenses`.
- **`features/jobs/job.service.ts`:** `update(id, body)` → `updateJob`, `delete(id)` → `deleteJob`.
- **`features/jobs/job-page/`:** opens the menu actions, shows the sheet in edit mode, sends the delete, shows the failures, and opens the Jobs list after a delete.
- **`layout/provider-shell/app-history.service.ts`:** remembers the URL of each history position it records, and gets `backTo(url)`: back to the previous entry when it is `url`, else `url` in place of the current entry; it resolves whether the screen opened (decision E). Its double-tap guard is cleared only by the navigation the tap started.
- **`shared/history/app-history.ts` (new):** the `APP_HISTORY` token (`backTo`), which the shell provides with its `AppHistoryService`, so the Job page doesn't import `layout/`.
- **`shared/history/overlay-history.ts`, `layout/provider-shell/provider-sheet.service.ts`:** `release()` returns the options of the navigation that replaces a sheet's history entry (`replaceUrl` and the `OVERLAY_REPLACED_KEY` mark), so the shell's history counts the new screen as a new entry; the Add job sheet navigates with them.
- **`shared/ui/confirm-dialog/`:** `text` becomes optional, because "Delete this job?" has no second sentence (decision D).

**Base.** The branch `task/delete-edit-job-client-#308` (`2dce313`) has the four 3.6-T1 commits on top of `main` (`93b6c46`). `main` already has the Job screen (3.4, PR #332), Job statuses with the built Job menu, the status banners and the cancel dialog (3.5, PR #334), and the Visits with the overlap warning (3.3, PR #331). So the menu, the banners and `JobService.cancel` and `moveToActive` are there to extend.

**Not in this task:** changing the Customer, editing Visits (3.3) or Expenses (6.1), the Jobs list and its rows (3.7), and the document and Expense checks of the guard (Epics 4–6).

## 2. Data flow
**Menu**
1. **…** on an Active Job opens the menu: the description, then **Edit**, **Delete job** (only when `canBeDeleted`), **Cancel job** and **Back to job**. On a Canceled Job it shows only **Move to Active** and **Back to job**. A Completed Job has no **…**.
2. **Back to job**, the scrim or a swipe down close the menu, and nothing is sent.

**Edit**
1. **Edit** closes the menu and opens the New job sheet in edit mode (`<app-job-form [job]>`, loaded with `@defer` only then) over the Job screen, with one history entry (`OverlayHistory`, as the Visit sheet). The title is "Edit job". **Address** and **Job description *** are filled in from the Job shown, in the order of the New job form. There is no Customer and no Visits part.
2. On **Save** the client checks the fields with the New job rules: empty or spaces only gives "Add a job description.", and over 100 characters gives "This is too long. Please shorten it." The focus goes to the first field with an error, and typing is never cut off. Enter adds no line break and doesn't save.
3. Valid, unchanged values close the sheet and send nothing. Changed values make the sheet send `PUT /api/jobs/{id}` with `{ description: cleanOneLine(…), address: cleanAddress(…) or null, version }`, using the `version` of the Job it was given.
4. `200`: the sheet emits `saved` with the returned `JobResponse`, and the page sets it into its resource, so the card, the address and the next `version` follow it. The sheet closes, and there is no toast.
5. Failures keep the sheet open with what was typed:
   - no signal or a `500`: the danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which saves again with the current values;
   - `409`: the warning banner "This was changed on another device. Reload to see the latest." with **Reload**, which emits `reloadRequested`: the page reads the Job and closes the sheet;
   - `400` field codes on `description` or `address`: shown under the field;
   - `400` `job.locked` or `job.completed_locked` on `id`: `reloadRequested`, so the sheet closes and the Job is read again, with no banner;
   - `404`: `reloadRequested` as well; the read then shows "This job no longer exists.".
6. ✕, **Cancel**, Esc and Back close an unchanged sheet at once. With changes they ask "Discard changes?" with **Keep editing** and **Discard** (`FormFooter`).

**Delete**
1. **Delete job** closes the menu and opens the confirm dialog (danger variant, **Keep job** first and focused). The title is "Delete this job?" and the text comes from `jobDeleteText(job)`:
   - neither flag: no text;
   - drafts only: "Its draft documents will be deleted too.";
   - expenses only: "Its expenses will be deleted too.";
   - both: "Its draft documents and expenses will be deleted too.".
2. **Keep job**, Esc and the scrim close the dialog, and nothing is sent.
3. **Delete job** sends `DELETE /api/jobs/{id}` once, with the dialog busy. A `204` or a `404` (already gone) opens the Jobs list with `backTo('/jobs')` of the `APP_HISTORY` token (the menu and the dialog hold no history entry), and there is no toast:
   - the entry before the Job is the Jobs list: `location.back()`, so the Provider returns to it and there is no second Jobs entry;
   - anything else (Home, a Customer card, a link, a reload): `/jobs` replaces the Job's entry, so Back never returns to the deleted Job;
   - the Jobs list did not open (`backTo` resolves `false`: its code couldn't load with no signal, the navigation was cancelled, or a Back was already on its way): the screen shows "This job no longer exists." with **Back to jobs** and is no longer busy.
4. Failures close the dialog:
   - no signal or a `500`: the danger banner "Couldn't save. Check your signal and try again." with **Try again** at the top of the Job screen, the same slot as the status banners. **Try again** sends the same `DELETE` without asking again.
   - `409` (also with no body): the amber banner "This was changed on another device. Reload to see the latest." with **Reload**, which reads the Job again, as for Cancel job;
   - `400` `job.cannot_be_deleted`, `job.locked` or `job.completed_locked` on `id`: the Job is read again, so the menu shows what is allowed now, and an amber banner with no action says why, with the text of the code (for example "This job can't be deleted anymore.").

## 3. Alternatives

### A. Where the Edit job form lives
The app's rule so far: one component for creating and editing a record. `CustomerForm` is New and Edit customer (the `customer` input), `VisitSheet` is Add and Edit visit (the `visit` input), and `ItemForm` is Add and Edit item.
#### Option A1: an edit mode of the New job sheet (today `NewJobPage`), set by a `job` input
- **Pros:**
  - Follows the one-component rule: one copy of the fields, their markup, the rules, the error mapping, the banner and the footer.
  - A later change to a Job field (a new rule, a new text) is made once.
- **Cons:**
  - The New job sheet also owns the Customer, the Visits and the create flow. In edit mode those parts are hidden and Save calls `update`, so the component gets a few "edit mode" branches.
  - The New job specs must keep passing unchanged.
#### Option A2: a separate `EditJobSheet` that reuses `newJobSchema` and the one-line helpers
- **Pros:**
  - The built New job form is not touched.
- **Cons:**
  - Breaks the one-component rule. The field markup, the banners and the error mapping are written a second time.
#### Option A3: take the two fields out into a shared `JobTextFields` component used by two sheets
- **Cons:**
  - Still two sheets, and the New job form changes anyway.

### B. Who sends the `PUT`
#### Option B1: the sheet itself calls `JobService.update`, as it calls `create` today and as `CustomerForm` does for both
- **Pros:**
  - One contract for both modes: the sheet sends its own Save, shows its own failures and keeps what was typed.
- **Cons:**
  - Reload and "close and read the Job again" must go back to the page, which owns the Job (`reloadRequested`).
#### Option B2: the page sends it, as for `VisitSheet` on the Job screen
- **Cons:**
  - The sheet would send its own Save in New mode and hand it out in Edit mode: two contracts in one component.

### C. Where a failed delete shows
#### Option C1: extend the page's status failure banner. `StatusAction` becomes `'cancel' | 'moveToActive' | 'delete'`, and **Try again** repeats the last action.
- **Pros:**
  - One banner slot and one Try again or Reload flow for every Job action. It matches the My Items pattern (the dialog closes and the banner shows on the screen).
- **Cons:**
  - The type name says "status". It is renamed to `JobAction`.
#### Option C2: a separate delete failure signal and banner
- **Cons:**
  - Two banners could show at once, and the busy rules would be copied.

### D. How the dialog text is built
#### Option D1: the title is always "Delete this job?" and `jobDeleteText` returns the second sentence or `null`; `ConfirmDialog.text` becomes optional (no `<p>` and no `aria-describedby` when it is empty)
- **Pros:**
  - It looks like "Cancel this job?" (a title and one sentence). The four story texts read the same as title plus text.
- **Cons:**
  - A small change in `shared/ui/confirm-dialog`, with one more spec.
#### Option D2: the whole story text as the title, and an empty text
- **Cons:**
  - A two-sentence title, and an empty description in every case.

### E. Where the Provider lands after a delete
#### Option E1: always `router.navigate(['/jobs'], { replaceUrl: true })`
- **Pros:**
  - Back never returns to a Job that is gone. No new code.
- **Cons:**
  - Coming from the Jobs list, the history has the list twice, so Back needs one extra tap.
#### Option E2: `AppHistoryService.backTo('/jobs')`: back when the entry before is the Jobs list, else E1
- **Pros:**
  - No second Jobs entry in the usual case, and every other case is E1. The logic sits in the one service that owns history, next to `back()`.
- **Cons:**
  - About 20 lines and their tests in the service. After a reload the URLs of earlier entries are unknown, so it falls back to E1.
#### Option E3: always what ← Back does (`appHistory.back('/jobs')`)
- **Cons:**
  - Lands wherever the Provider came from (Home, a Customer card), not always the Jobs list the story asks for.

### F. The name of the component
#### Option F1: keep `NewJobPage` (`new-job-page/`, `app-new-job-page`); its doc comment says it is New job and Edit job
- **Pros:**
  - No renames: the shell's `loadSheet`, the specs and `client.md` stay as they are.
- **Cons:**
  - The name says "new" while it also edits.
#### Option F2: rename it to `JobForm` (`job-form/`), like `CustomerForm` and `ItemForm`
- **Pros:**
  - The name fits both modes.
- **Cons:**
  - Renames 8 files and touches the shell and `client.md`. That adds about 100 lines to the diff with no change in behaviour.

## 4. Chosen approach and why
1. **A1** (developer's decision, 30 Nov 2026). `JobForm` gets `job = input<JobResponse>()`. With it set:
   - the title is "Edit job";
   - the Customer and Visits parts are hidden;
   - the fields are filled from the Job, in the New job order (**Address**, then **Job description ***);
   - `dirty` compares with the Job's values, not with empty fields;
   - Save sends `update`.
   
   New outputs: `saved` (the Job) and `reloadRequested`. `navigated` stays for New job only. The Job page renders the sheet itself with its own history entry, not through the shell's `ProviderSheetService`.  
   **Reason:** the one-component rule of the app (Customer, Visit, Item), and one copy of every Job field rule.
2. **B1.** `toJobError` gets the kinds `conflict` (the warning banner with **Reload**) and `reload` (no banner, `reloadRequested` at once). A `create` never gets them.  
   **Reason:** one Save contract for both modes, as `CustomerForm`.
3. **C1**, with the rename to `JobAction`. **Reason:** one banner and one set of busy rules for every Job action.
4. **D1.** **Reason:** the same look as the Cancel dialog. The three longer texts are written next to `delete_job_confirm`.
5. **E2** (developer's decision, 30 Nov 2026). `AppHistoryService` keeps a list of URLs by position, filled in `record` (a replaced entry overwrites its position, a new one cuts the list after it; a navigation that replaces a sheet's entry with the `OVERLAY_REPLACED_KEY` mark counts as a new entry). `backTo(url)` compares the path of the entry at `position - 1` with `url`; on a match it goes back as `back()` does (with its double-tap guard), else it calls `navigateByUrl(url, { replaceUrl: true })`. It resolves `true` when that navigation ends and `false` when none happened, and the page then shows the not-found state instead of staying busy. The page reaches it through the `APP_HISTORY` token in `shared/history/`. The menu and the delete dialog hold no history entry, so `backTo` runs straight after the `DELETE`.  
   **Reason:** the story's "the Jobs list opens" in every case, and no extra Back tap in the usual one.
6. **F2** (developer's decision, 30 Nov 2026). Renamed with `git mv`, in a commit of its own before the tests, with no change in behaviour:
   - the folder `new-job-page/` → `job-form/`; `new-job-page.ts`, `.html`, `.scss` → `job-form.*`; the three specs → `job-form.spec.ts`, `job-form-visits.spec.ts`, `job-form-real-children.spec.ts`; `new-job-validators.ts` → `job-form-validators.ts`; `job-errors.ts` and its spec move as they are;
   - `NewJobPage` → `JobForm`, `app-new-job-page` → `app-job-form`; `newJobSchema`, `NewJobModel`, `NEW_JOB_MESSAGES` and `NEW_JOB_ERROR` → `jobFormSchema`, `JobFormModel`, `JOB_FORM_MESSAGES` and `JOB_FORM_ERROR`;
   - the importers: `choose-customer.ts` and its spec, `provider-routes.ts` (the lazy `loadSheet` of Add job) and its spec, `provider-shell.spec.ts`; the Project Structure in `.claude/rules/client.md`.
   
   **Reason:** the name fits both modes, like `CustomerForm` and `ItemForm`. A commit of its own keeps the behaviour changes readable.
7. **Save without changes** closes the sheet and sends nothing.  
   **Reason:** an unchanged edit would still raise `version` on the server (3.6-T1, accepted), and a needless `409` on another device helps no one.
8. **Busy rules:** while an edit, a delete, a status change, a Visit request or a read is on its way, **…**, the menu actions, **Try again** and **Reload** do nothing. A double tap on **Save** or **Delete job** sends once, and an answer that comes after the page is left changes nothing (as in 3.5-T2c).
9. **Commits:** the design note; the layouts (after their approval); the rename (decision 6); the failing tests with the stubs (the `job`, `saved` and `reloadRequested` members of `JobForm` doing nothing, `jobDeleteText` returning `null`, `JobService.update` and `delete` throwing "not built", the new menu inputs and outputs); the build. If the tests and the build together go over about 1,000 lines, they go in two stacked PRs.


## 5. Risks and impact
1. **`canBeDeleted` is always `true` for an Active Job until Epic 4**, so `job_menu_no_delete` and the "hidden" test use a hand-made fixture. No real Job reaches it yet.
2. **`hasDraftDocuments` and `hasExpenses` are always `false`** until Epics 4–6, so the dialog shows only "Delete this job?" in the app. The function's tests cover the other three texts.
3. **Delete is permanent and takes no version:** a Job changed on another device after the screen loaded is deleted with a dialog that may not mention it (3.6-T1, risk 8). The dialog and the guard are the only protection.
4. **History after a delete:** after a reload of the Job screen the service doesn't know the earlier URLs, so `backTo` replaces the entry and the Jobs list can be in the history twice (one extra Back tap). The deleted Job stays one entry ahead, so the browser's Forward shows "This job no longer exists.". When the Jobs list can't open (no signal for its code), the screen shows the same not-found state with **Back to jobs**.
5. **The Edit sheet loads on demand:** the Job form is in its own chunk (`@defer`), loaded when **Edit** is tapped. With no signal and no cached copy of the app's files it can't open, as the New job sheet.
6. **Many overlays on one page:** the menu, the Edit sheet, the Visit sheet, two confirm dialogs and the banner. Only one may be open at a time, and Back must close the one on top. The page specs check Back with the Edit sheet open.
7. **The New job sheet changes:** the rename and the edit mode touch a built and tested form, the shell's Add job and Choose customer. The rename commit must pass every spec before the edit mode starts, and the New job specs keep their cases, so a broken New job flow shows at once. Open branches that touch `new-job-page/` (for example the Jobs list and Home work of 3.7 and 3.8) will need to follow the rename when they merge.
8. **The `ConfirmDialog` change** reaches every dialog in the app, but only when `text` is empty, which no current caller passes. Its spec pins it.
9. **Accessibility:** a 100-character description wraps in the menu title and in the sheet field. The build checks 200% text size and 48 px targets.

## 6. Technologies
- Angular 22.2.4 (signals, Signal Forms, `rxResource`), TypeScript 6.0.3, RxJS 7.8.2.
- Vitest 5.0.5, jsdom 30.1.3.
- NSwag 14.7.1 generated client (no change; `updateJob` and `deleteJob` are already there).
- Plain HTML artboards at 360 px and headless Microsoft Edge (Chromium) for the PNG export (`--force-device-scale-factor=1`).

## 7. Questions for the BA/QA intern
- **Requirements:** the sheet title is "Edit job" (the card's proposal, like "Edit item") or "Edit" (the story)?
- **Requirements:** the sheet has ✕, **Cancel** and **Save** (the story and the BA decision of 25 Nov 2026), while the card says ✕ and **Save**. The card should be updated.
- **Acceptance criteria:** `DELETE` takes no `?version=N` (3.6-T1, decision D2). The card #308 should drop it.
- **Acceptance criteria:** **Save** with nothing changed closes the sheet and sends nothing (decision 6). Is that right?
- **Acceptance criteria:** a `404` on **Save** (the Job was deleted on another device) closes the sheet and shows "This job no longer exists.". The card doesn't say.
- **Acceptance criteria:** the card says a delete refused with `409` or `job.cannot_be_deleted` only reloads the Job. Now a `409` shows the conflict banner with **Reload**, and a rule refusal reloads and shows an amber banner with the reason (developer's decision, 1 Dec 2026, after `bmad-review`). The card should say so.
- **Testing:** `canBeDeleted` false, drafts and expenses can't be produced with real data before Epics 4–6. Are the fixture tests enough for now?

## 8. Estimate
5.5 hours.

- 13 layouts and the PNG export – 0.5 h;
- failing tests and stubs – 1.5 h;
- rename of the New job sheet to `JobForm` – 0.5 h;
- build: menu, the edit mode of `JobForm`, delete flow, page wiring, dialog text – 2 h;
- `AppHistoryService.backTo` and its tests – 0.5 h;
- checks, code review and review, fixes – 1 h.


## 9. Update: merged with Story 4.1 (2026-12-01)
Risks 1 and 2 are no longer always true: a Job with a Draft Estimate now comes with `hasDraftDocuments: true` (the dialog then names the Draft documents with the text of `job-delete-text.ts`), and a Job with an Approved or Not approved Estimate comes with `canBeDeleted: false` (**Delete job** is hidden, as in `job_menu_no_delete`). The client code and the fixtures did not change; the specs of the Job screen, the form and Home got `estimate: undefined` in their `JobResponse` fixtures. Check the dialog text with a real Draft Estimate in the manual check. See the server note, section 10, for the rule.
