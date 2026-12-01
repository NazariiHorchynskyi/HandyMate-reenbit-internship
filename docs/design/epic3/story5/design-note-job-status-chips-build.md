# Design Note: 3.5-T2c. Build: Job status chips, Cancel Job and Move to Active
**Task:** [3.5-T2c Build Job status chips, Cancel Job and Move to Active](https://github.com/Reenbit/camp-2026-mmartsinko/issues/240) (Story 3.5: "Job statuses: Active, Completed, Canceled")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-27

## 1. What this touches
**Client only, the code half of 3.5-T2b.** The 21 tests of 3.5-T2b (`design-note-job-status-chips-tests.md`) are the contract: this task fills in the stubs so they pass without changing what they expect, and matches the 3.5-T2a layouts (`layouts/job-status/`). It builds the status registry (`shared/jobs/job-statuses.ts`), the shared status chip (`shared/ui/status-chip/`), the Job menu sheet (`features/jobs/job-menu/`), `JobService.cancel` and `moveToActive`, and the Cancel job and Move to Active flow with its banners on the Job screen of 3.4-T1c (`job-page/`). The Job card swaps its plain status word for the chip.

**Where the card and the tests differ, the tests and their note win** (agreed in 3.5-T2b): the registry is `shared/jobs/job-statuses.ts`, not `features/jobs/job-status.ts`; the no-signal banner says "Couldn't save. Check your signal and try again." without "Nothing you typed is lost."; after a `400` with `job.completed_locked`, `job.already_canceled` or `job.not_canceled` the Job is reloaded with no banner.

**Not in this task:** the server; Edit and Delete job in the menu (3.6); the Jobs tabs and their dates (3.7); opening the Visit sheets from the Job screen (3.3-T3); the Estimate and Invoice chips (Epics 4, 5).

## 2. Data flow
1. The page reads the Job (`rxResource`, 3.4-T1c). The Job card shows `<app-status-chip>` right of "Created MM/DD/YYYY" with the word and family from `jobStatusLook(status)`.
2. For an Active or Canceled Job the page gives the header **…** ("More actions"); its `run` opens the Job menu (a compact sheet titled with the description).
3. Active: **Cancel job** closes the menu and shows "Cancel this job?" (`ConfirmDialog`, `danger`, **Keep job** first). **Keep job**, Esc or the scrim close it, nothing sent. **Cancel job** calls `JobService.cancel(id, version)` with the version of the Job shown; the dialog is busy until the answer, then closes.
4. Canceled: **Move to Active** closes the menu and calls `JobService.moveToActive(id, version)` at once.
5. **Back to job**, the scrim, Esc, ✕ and a swipe down close the menu, nothing sent.
6. Success: the returned Job is put into the resource (`job.set(answer)`, no new read); the chip, **Add visit** (the Visits part's `readOnly`), **…** and the next version follow from it. No toast, no banner; the Provider stays on `/jobs/{id}`.
7. Failure, the Job keeps what it showed:
   - no signal (`SwaggerException` status 0): danger banner "Couldn't save. Check your signal and try again." with **Try again**, which sends the same action with the same version, no dialog;
   - `409 resource.changed_elsewhere`: warning banner "This was changed on another device. Reload to see the latest." with **Reload**, which reloads the resource (`JobService.get(id)`);
   - `400 validation.failed` with one of the three status codes on `id`: the resource is reloaded at once, no banner;
   - `404` (the Job is gone): the resource is reloaded, so the page shows "This job no longer exists." of 3.4-T1c;
   - a `500` or anything else: the "Couldn't save…" banner with **Try again**, as with no signal.

## 3. Alternatives

### A. How the page shows the Job a status action returned
#### Option A1: `job.set(answer)` on the `rxResource`
- **Pros:**
  - No second read, as the tests pin (`get` called once); the resource stays the one source for the card, the Visits, **…** and the version.
  - `reload()` still works later (Reload, the `400` codes).
- **Cons:**
  - The resource's status becomes `local`; `screenStateOf` already shows it as content.

#### Option A2: a separate `shown` signal that overrides the resource value
- **Cons:**
  - Two sources for the same Job; Reload must clear the override.

### B. A second tap while a status change is on its way (deferred in 3.5-T2b)
#### Option B1: one `saving` flag: the dialog is `busy`, the banner's button is `busy`, **…** does nothing
- **Pros:**
  - Uses the `busy` inputs `ConfirmDialog` and `Banner` already have, as Delete item on My Items; a few lines.
  - A second tap can't send a stale version.
- **Cons:**
  - One more test (a request that never answers), added to `job-page-status.spec.ts` without changing its other tests.

#### Option B2: leave it, as deferred
- **Cons:**
  - On a slow signal an older Provider taps twice and gets a `409` banner for a change that went through.

### C. Errors the story does not name (`404`, `500`, another `400`)
#### Option C1: the "Couldn't save…" banner with **Try again** for every other failure
- **Pros:**
  - The proposal in `deferred-work.md` and in 3.5-T2b section 7; the screen never stays silent.
- **Cons:**
  - A `404` (the Job deleted elsewhere) gets Try again, which fails again; 3.6 (Delete job) is the first that can make it happen.

#### Option C2: a `404` reloads the Job (the page shows "This job no longer exists."); the banner with **Try again** for a `500` and anything else
- **Pros:**
  - A Job that is gone is shown as gone, with "Back to jobs", instead of a Try again that can only fail; the same reload as for the three `400` codes.
- **Cons:**
  - A second read for a `404` (it answers `404` too, which the page already shows).

#### Option C3: no handling
- **Cons:**
  - The dialog closes and nothing tells the Provider it failed.

## 4. Chosen approach and why
1. **Registry and chip.** `JOB_STATUSES`: Active `{ 'Active', 'info' }`, Completed `{ 'Completed', 'success' }`, Canceled `{ 'Canceled', 'danger' }`; `jobStatusLook` checks `Object.hasOwn(JOB_STATUSES, status)` and throws `Unknown job status: <value>`. `StatusChip`: the host gets `chip-<family>` (a host class binding), its text is the word; its SCSS is DESIGN.md "Status chip": `typography('label')` (16/600), `rounded-full`, padding `spacing-1 spacing-3`, the family's text colour on its tint (`--color-primary` / `--color-primary-tint`, `success`, `warning`, `danger`, `neutral-chip` / `neutral-tint`). `JobCard` draws `<app-status-chip [word] [family]>` in place of the `span`, drops `statusClass` and the three `.status-*` rules; the word is still right of "Created …", so Andriy's card tests hold.  
   **Reason:** the shape 3.5-T2b fixed; the colours are the tokens Andriy's plain word already used.
2. **The Job menu** as `ItemMenu`: `<app-sheet [compact]="true" [heading]="description()">`, `closeRequested` → `closed`. Active: **Cancel job** (`button-danger`: white, red text and border), **Back to job** (`button-secondary`: outlined blue). Canceled: **Move to Active** (`button-primary`: filled blue), **Back to job**. 12 px apart, as `job_active_menu_360` and `job_canceled_menu_360`.  
   **Reason:** the compact sheet already gives the swipe, the scrim, Esc and ✕; the layouts are drawn on it.
3. **The page:** signals `menuOpen`, `confirming`, `saving` and `failure` (`{ kind: 'offline' | 'conflict', action: 'cancel' | 'move' }`). The header's `run` sets `menuOpen` (ignored while `saving`). The dialog: `heading` "Cancel this job?", `text` "Its estimate and invoice will be canceled too.", `actionLabel` "Cancel job", `keepLabel` "Keep job", `actionVariant="danger"`, `[busy]="saving()"`. One `run(action)` method sends the call with `job.value().version`, and on success calls `job.set(answer)`. **A1.**  
   **Reason:** no second read, as the tests pin; the resource stays the one source.
4. **Errors:** the banner sits at the top of the content, above the Job card (as `job_status_save_error_360`), `announce="alert"`, focused when it appears (as the Customer form). New constant `JOB_STATUS_SAVE_ERROR_MESSAGE` next to `SAVE_NETWORK_ERROR_MESSAGE` in `api/error-messages.ts`; the conflict text is `errorMessageFor(Resource_changed_elsewhere)`. **Try again** clears nothing until the answer and sends `run(failure.action)`; **Reload** clears the banner and calls `job.reload()`. The three `400` codes (read from `errors[].code` on `id`) and a `404` (a `resource.not_found` body or a bare `404`, as `isNotFound`) call `job.reload()`. **B1** for the second tap; **C2** for the other failures (agreed with the developer on 2026-11-27).  
   **Reason:** the shared banners, as on the Customer form and My Items; B1 and C2 close the two items 3.5-T2b deferred with little code, and a Job that is gone is shown as gone.
5. **Visits:** `visitsReadOnly` (3.4-T1c) already follows `job.value().status`, so **Add visit** goes and comes back with `job.set`.

## 5. Risks and impact
1. **Andriy's 3.4 tests:** the card test reads the word right of "Created …"; the chip keeps it there. The page's `setMenu` effect stays; only `run` changes.
2. **`job.set` and `reload`:** after `set`, the resource is `local`; `reload()` still re-runs the stream with the same id (pinned by the `409` and `400` tests).
3. **Back gesture with the menu open:** the page has no history entry for the menu (unlike My Items), so Back leaves the Job screen; the sheet is destroyed with the page. Not in the story or the tests; left as is.
4. **`404` after a delete on another device (3.6):** the reload shows "This job no longer exists." with "Back to jobs"; the menu and banner are gone with the content.
5. **Look in jsdom:** the chip's pill and colours, the button styles and 200% text are checked by hand (section 4 of the build summary).
6. **PR size:** about +500 lines with this note, under the 1,000 limit: one PR into `feature/3.4-the-job-screen`.

**How to check it by hand** (step 5 of the flow): `docker compose up`, sign in, create a Job; at 360 px compare with `layouts/job-status/`: the Active chip, **…** › the menu, **Cancel job** › the dialog, **Cancel job** › the Canceled chip with no **Add visit**, **…** › **Move to Active** › Active again; a Job set to Completed in the database shows the green chip and no **…**.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2 (`rxResource`, signals).
- Vitest – 5.0.5, jsdom – 30.1.3.
- NSwag-generated client (`JobsClient.cancelJob`, `moveToActive`, `JobResponse`, `ApiFieldErrorCode`).

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** on Cancel job or Move to Active, built here: a `404` reloads the Job and shows "This job no longer exists."; a `500` or another `400` shows the "Couldn't save…" banner with **Try again** (C2). To confirm with the BA.
- **Acceptance criteria:** should Back (the phone's gesture) close the Job menu instead of leaving the Job screen, as on My Items?

## 8. Estimate
1.5 Hours, compared with 3.4-T1c (the Job screen build, estimated at 1 h, +727 / −130 lines): this task is smaller in lines (about +500) but has more flow logic (the dialog, three kinds of failure) and runs both reviews before committing.

- design note – 20 min;
- registry, chip, menu and card – 15 min;
- service, page flow, banners and the second-tap and `404` tests – 25 min;
- checks, `bmad-code-review`, `bmad-review`, fixes, manual check – 30 min.

## 9. Progress
- **2026-11-27, done** as in section 4, on `task/job-status-chips-#240` from `origin/feature/3.4-the-job-screen` (`4d05d58`):
  - this note (`1440b9a`);
  - the registry, the status chip, the Job menu and the chip on the Job card (`5f557f8`);
  - `JobService.cancel` and `moveToActive`, the page flow, the banners and `JOB_STATUS_SAVE_ERROR_MESSAGE` (`3b43c75`).
- **Tests:** the 21 tests of 3.5-T2b pass with no change to what they expect; 5 tests added to `job-page-status.spec.ts`: a second tap while a change is on its way, a `404` that shows "This job no longer exists.", another `400` (and a rule code on another field) with the banner taking the focus, **…** and Reload doing nothing while the Job is read again, and an answer after the screen is left. 2420 tests pass (127 files), Andriy's 3.4 tests included; `npm run check` and `npm audit --omit=dev` (0 vulnerabilities) pass.
- **Changed during review** (`bmad-code-review`, `bmad-review`): `busy` covers a read of the Job on its way too (**…**, Try again and Reload wait), Reload is busy while a change is sent, an answer after the page is left changes nothing (it threw `NG0911` before), the focus banner is found by a template reference, `STATUS_RULE_CODES` is typed. The names differ from decision 3: the failure kind is `'save'` (no signal, a `500` or anything else), the actions are `'cancel' | 'moveToActive'` and the method is `send(action)`.
- **Deferred** (`deferred-work.md`): the phone's Back with the menu open (risk 3); no busy sign on the screen while Move to Active is on its way. The two 3.5-T2b entries (the second tap; the `404`, other `400` and `500`) are marked resolved.
- **Manual check** at 360 px on the local stack, against `layouts/job-status/`: the Active chip, the Active menu, "Cancel this job?", the Canceled Job and its menu, Move to Active back to Active, and a Completed Job (set in the database, then set back) with the green chip and no **…** match the layouts. Differences: the menu sheet has the shared sheet's ✕ (as My Items; the 3.5-T2b tests expect it); the **…** in the header is ink, not blue (the header of 3.4-T1c, not this task).
- **PR size and base:** about +580 / −60 lines with this note, one PR into `feature/3.4-the-job-screen`.
- **Actual:** about 55 min (2026-11-27, about 20:28–21:22), including the stop for the note and the manual check; the estimate was 1.5 h.
