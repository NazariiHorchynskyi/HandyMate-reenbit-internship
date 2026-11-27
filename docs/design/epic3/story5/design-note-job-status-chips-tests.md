# Design Note: 3.5-T2b. Tests: Job status chips, Cancel Job and Move to Active
**Task:** [3.5-T2b Tests: Job status chips, Cancel Job and Move to Active](https://github.com/Reenbit/camp-2026-mmartsinko/issues/239) (Story 3.5: "Job statuses: Active, Completed, Canceled")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-27

## 1. What this touches
**Client only, tests first.** The failing Vitest tests for 3.5-T2c, written against the approved 3.5-T2a layouts (`layouts/job-status/`, `design-note-job-status-layouts.md`) and the server contract of 3.5-T1b (`design-note-job-statuses.md`). Stubs with empty templates: the status registry, the status chip and the Job menu sheet; two new `JobService` methods. Every new test compiles and fails; nothing is built.

**Base.** Andriy's 3.4-T1b tests (`task/the-job-screen-tests`, #230, PR #304 in review): this task plugs into its stubs (`JobPage`, `JobCard` with `status`, `JobService.get`, the header's `back` and `menu`). Its tests are not changed; they stay red for their own reasons. The generated client already has `cancelJob`, `moveToActive`, `canceledOn`, `paidOn` and the four `job.*` texts.

**Correction to the card (agreed with the developer, who built 3.5-T1b):** the card says "400 `job.completed_locked` or `job.locked` → the Job is reloaded". `job.locked` never comes from cancel or move to Active: it is the answer of the Visit endpoints on a Completed or Canceled Job (3.5-T1b, data flow 6). The three `400` codes of the status actions are `job.completed_locked` (cancel a Completed Job), `job.already_canceled` (cancel a Canceled Job) and `job.not_canceled` (move a Job that isn't Canceled), each on the field `id` of a `validation.failed` body (3.5-T1b, data flow 4, `JobStatusRuleErrors`). After any of them the Job is reloaded.

**Not in this task:** building anything (3.5-T2c); Edit job and Delete job in the menu (3.6); the Jobs list tabs and its "Paid" and "Canceled" lines (3.7); opening the Visit sheets from the Job screen (3.3-T3); the Estimate and Invoice chips (Epics 4, 5).

## 2. Data flow
1. The Job screen shows the Job card with the status chip right of "Created MM/DD/YYYY": the word and its family from the registry (Active info, Completed success, Canceled danger).
2. An Active or Canceled Job has **…** in the header (3.4-T1b); a tap opens the Job menu, a compact sheet titled with the Job description.
3. Active: **Cancel job** closes the menu and opens "Cancel this job?" / "Its estimate and invoice will be canceled too." with **Keep job** (first, blue) and **Cancel job** (danger). **Keep job** closes it, nothing sent. **Cancel job** calls `JobService.cancel(id, version)`.
4. Canceled: **Move to Active** closes the menu and calls `JobService.moveToActive(id, version)` at once, no dialog.
5. **Back to job**, a tap outside and a swipe down close the menu, nothing sent.
6. Success: the page shows the returned Job (its chip, **Add visit** or none, its new `version`); no toast, no banner; the Provider stays on `/jobs/{id}`.
7. Failure, the Job keeps its old status: no signal (`SwaggerException` status 0) → danger banner "Couldn't save. Check your signal and try again." with **Try again**, which sends the same action again with no dialog; `409 resource.changed_elsewhere` → warning banner "This was changed on another device. Reload to see the latest." with **Reload**, which calls `JobService.get(id)` again; `400` with one of the three status codes → the Job is reloaded with `get`, no banner.

## 3. Alternatives

### A. Where the status registry lives
The Job screen and the Jobs list (3.7) are in `features/jobs/`; Home (3.8) will be its own tab and likely its own feature; `client.md` says features don't import each other and `shared/` never imports from `features/`.

#### Option A1: `shared/jobs/job-statuses.ts`
- **Pros:**
  - One place for the whole app, as EXPERIENCE.md asks ("the statuses and their colours are defined in one place"); Home can use it without moving files.
  - Same kind of exception as `shared/items/` and `shared/customers/`.
- **Cons:**
  - A new folder in `shared/` that knows a business type (`JobStatus`); `client.md` must list it.

#### Option A2: `features/jobs/job-statuses.ts`
- **Pros:**
  - Next to its only users today.
- **Cons:**
  - A move (and changed imports) as soon as Home or another feature needs it.

### B. What the status chip takes
#### Option B1: a generic `app-status-chip` in `shared/ui/` with `word` and `family`
- **Pros:**
  - The Estimate and Invoice chips (DESIGN.md, five families) reuse it; `shared/ui/` stays free of business types.
- **Cons:**
  - The caller looks the status up in the registry (one line in `JobCard`).

#### Option B2: an `app-job-status-chip` with `status: JobStatus`
- **Pros:**
  - The caller passes the status only.
- **Cons:**
  - A second chip for Estimates and one for Invoices later.

### C. Where the page flow tests go
#### Option C1: a new `job-page/job-page-status.spec.ts` with its own setup, as `my-items-page-delete.spec.ts`
- **Pros:**
  - Andriy's `job-page.spec.ts` (in review) is not touched; no merge conflict with his fixes.
- **Cons:**
  - The harness setup (about 80 lines) is copied.

#### Option C2: add them to `job-page.spec.ts`
- **Cons:**
  - Edits a file still in review in another PR; its `JobService` stub must grow.

### D. How the swipe down is tested
#### Option D1: in the menu spec, a touch swipe on the sheet's title (as `sheet.spec.ts`), plus the scrim and **Back to job**
- **Pros:**
  - Proves the menu uses the compact sheet with the swipe, not only that a `closed` exists.
- **Cons:**
  - Uses the sheet's `.scrim` class and pointer events.

#### Option D2: only **Back to job**
- **Cons:**
  - The card's "a tap outside or a swipe down" would not be pinned.

## 4. Chosen approach and why

1. **A1: `shared/jobs/job-statuses.ts`.** Shape: `JOB_STATUSES: Readonly<Record<JobStatus, JobStatusLook>>` with `JobStatusLook = { word, family }` and `jobStatusLook(status: string): JobStatusLook`, which throws `Unknown job status: <value>` for any other value (a newer server, a bad cast).  
   **Reason:** one place for every screen; the `Record` makes the compiler ask for a fourth status if the API adds one.
2. **B1: `app-status-chip`** (`shared/ui/status-chip/`), inputs `word` (required) and `family: StatusFamily` (`'neutral' | 'info' | 'success' | 'warning' | 'danger'`, the five DESIGN.md families); the host gets the class `chip-<family>`; the word is its text, so the accessible name contains it (no `aria-label`, not `aria-hidden`). `JobCard` keeps its inputs and draws `<app-status-chip>` from `jobStatusLook(status())` after "Created …"; Andriy's card test finds the word after "Created …" and still holds.  
   **Reason:** DESIGN.md's chip is one component for Jobs, Estimates and Invoices; the colour is never the only signal.
3. **The Job menu: `features/jobs/job-menu/`**, `app-job-menu`, as `ItemMenu`: a compact `Sheet` titled with the description. Inputs `description`, `status: JobStatus`; outputs `cancelRequested`, `moveToActiveRequested`, `closed`. Active: **Cancel job**, **Back to job**; Canceled: **Move to Active**, **Back to job**. **Back to job**, the scrim, Esc, ✕ and a swipe emit `closed`. Completed has no **…** (3.4-T1b pins it), so the page never opens the menu for it. **D1** for the swipe.  
   **Reason:** the shared compact sheet already closes on a tap outside and a swipe; the item menu is the precedent.
4. **Page flow: C1**, `job-page-status.spec.ts`. The page tests the change only (the Job before and after an action), not what 3.4-T1b pins for a Job loaded Completed or Canceled. "Visits dated today or later can be edited again" is the Visit sheet's own date rule (3.3), and the sheets open from the Job screen in 3.3-T3; here it shows as **Add visit** back (the Visits part's `readOnly` off).
5. **`JobService` stubs:** `cancel(id, version)` → `JobsClient.cancelJob(id, { version })`, `moveToActive(id, version)` → `JobsClient.moveToActive(id, { version })`; both throw "not built" like `get`. The page specs stub the service with `{ provide: JobService, useValue: { get, cancel, moveToActive } }` (`vi.fn`), as 3.4-T1b.
6. **The banner text** is "Couldn't save. Check your signal and try again." without "Nothing you typed is lost." (Story 3.5, EXPERIENCE.md "Job detail", the layout `job_status_save_error`); nothing is typed here. A `500` is not in the story or the card and is not tested.
7. **Errors:** the Job keeps its old chip and **Add visit** until a success; the version sent is always the one of the Job shown last (after a cancel, Move to Active sends the returned `version`).

### 4.1 Tests (20)

**Status registry (`shared/jobs/job-statuses.spec.ts`, 2)**
- exactly Active, Completed and Canceled, with the words "Active", "Completed", "Canceled" and the families info, success, danger;
- an unknown value (`'Done'`) throws "Unknown job status: Done".

**Status chip (`shared/ui/status-chip/status-chip.spec.ts`, 2)**
- shows the word with its family class `chip-<family>` and no other family class, for each of the five families (a loop);
- the accessible name contains the word (not hidden, no label that replaces it).

**Job card (`job-card/job-card.spec.ts`, 1 added)**
- the word right of "Created …" is a chip with the family class of its status: Active `chip-info`, Completed `chip-success`, Canceled `chip-danger` (a loop).

**Job menu (`job-menu/job-menu.spec.ts`, 4)**
- Active: the sheet is named by the whole description, its buttons are **Cancel job** then **Back to job** (✕ aside), no **Move to Active**;
- Canceled: only **Move to Active** then **Back to job**;
- **Cancel job** emits `cancelRequested` and **Move to Active** emits `moveToActiveRequested`, once and nothing else (a loop);
- **Back to job**, a tap on the scrim and a touch swipe down on the title each emit `closed` only (a loop).

**`JobService` (`job.service.spec.ts`, 2 added)**
- `cancel` sends `POST /api/jobs/{id}/cancel` with `{ version }` and answers with the Job;
- `moveToActive` sends `POST /api/jobs/{id}/move-to-active` with `{ version }` and answers with the Job.

**Job screen, status changes (`job-page/job-page-status.spec.ts`, 9)**
- **…** opens the Job menu named by the description; **Back to job** closes it, nothing sent, the chip stays;
- **Cancel job** in the menu closes the menu and opens "Cancel this job?" with "Its estimate and invoice will be canceled too.", **Keep job** first and **Cancel job**; nothing sent yet;
- **Keep job** closes the dialog: nothing sent, the chip is still Active, **Add visit** still there;
- **Cancel job** in the dialog sends `cancel(id, version)` once; after it: the chip is Canceled, **Add visit** gone, the Visits still shown, **…** still there, no toast, no banner, still on `/jobs/{id}`, no new read;
- **Move to Active** on a Canceled Job sends `moveToActive(id, version)` at once with no dialog; after it: the chip is Active, **Add visit** back, no toast, no banner, still on `/jobs/{id}`;
- after a cancel, Move to Active sends the version the cancel returned;
- no signal on Cancel job and on Move to Active (a loop): the "Couldn't save…" banner with **Try again**, the old chip and **Add visit** as before; **Try again** sends the same action with the same version and no dialog, and on success the new chip shows and the banner goes;
- `409` on both (a loop): the "changed on another device" banner with **Reload**, the old chip; **Reload** reads the Job again and shows it, and the banner goes;
- `400` with `job.completed_locked`, `job.already_canceled` (cancel) and `job.not_canceled` (move) (a loop): the Job is read again and shown (for example Completed, with no **…**), no banner.

**Pass at once:** none. Every test needs a stub filled in: the registry's words and families are empty, the chip, menu and page templates are empty, and the two service methods throw. Andriy's 21 tests and the 55 of 3.3-T2b stay red for their own reasons; every other test stays green.

**PR size and split.** Measured on 3.4-T1b (21 tests, about +1,090 lines), this task is about +1,100 lines, over the 1,000 limit. **PR 1:** this note, the registry, the chip, the menu sheet and their tests, the card test (about +600). **PR 2, stacked on PR 1:** the `JobService` stubs and tests and the page flow tests (about +500).

**PR base:** stacked on `task/the-job-screen-tests` until #304 is merged, then retargeted to `feature/3.4-the-job-screen`.

## 5. Risks and impact
1. **CI red by design** until 3.5-T2c (and 3.4-T1c, 3.3-T2c for the page): the PRs must not reach a long-lived branch alone.
2. **Stacked on a PR in review:** if #304 changes `JobPage`, `JobCard`, `JobService.get` or the header contract, these tests follow; the copied harness in `job-page-status.spec.ts` keeps them apart from his spec file.
3. **A new `shared/jobs/` folder** is a third business exception in `shared/` (after items and customers); `client.md` gets its line.
4. **Copy of the error text:** the status banner drops "Nothing you typed is lost." while the other save banners keep it (`SAVE_NETWORK_ERROR_MESSAGE`); 3.5-T2c needs its own constant.
5. **jsdom:** colours, the chip's pill shape, the sheet's slide and 200% text are not testable; the family class is what the tests pin, the look is for the manual check of 3.5-T2c.
6. **Move to Active by mistake** (3.5-T2a, risk 2): one tap returns the Estimate and Invoice to Draft; the test pins that no dialog shows, as the story asks.
7. **The card says `job.locked`:** the issue text and this note differ; the note records why (section 1).

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3; Angular `RouterTestingHarness`, `HttpTestingController`.
- NSwag-generated client (`JobsClient.cancelJob`, `moveToActive`, `JobResponse`, `JobStatus`, `ApiFieldErrorCode`) – with the Job statuses of 3.5-T1b.

## 7. Questions for the BA/QA intern
- **Requirements:** the card #239 should name the three `400` codes of the status actions (`job.completed_locked`, `job.already_canceled`, `job.not_canceled`) instead of `job.locked` (section 1).
- **Acceptance criteria:** a `500` on Cancel job or Move to Active is not in the story; proposed: the same "Couldn't save…" banner with **Try again**.

## 8. Estimate
3 Hours, compared with 3.4-T1b (21 tests on the same Job screen, the same kind of task: stubs and failing tests), estimated at 3.5 h; this task has one fewer test and reuses its harness.

- design note – 0.5 h;
- registry, chip and menu stubs and their tests – 0.75 h;
- `JobService` stubs and the page flow tests – 1 h;
- checks, code review and review, fixes – 0.75 h.

## 9. Progress
- **2026-11-27, done** as in section 4, on `task/job-status-chips-tests-#239`, rebased on 2026-11-27 onto `origin/feature/3.4-the-job-screen` (`14dd47b`, with the 3.4-T1b tests and the latest 3.3 and 3.5):
  - this note (`9dcfcdb`);
  - the registry, the chip and the Job menu with their tests and the card test (`43d381b`);
  - the `JobService` stubs and tests and the page flow tests (`aac1cc8`).
- **Tests: 21 new, all red by design** (one more than section 4.1: a `JobService` test that the `409`, the `400` and no connection come out of `cancel` and `moveToActive` as they are, added in review). 18 fail on assertions; the 3 `JobService` tests fail on the stubs' "not built" error, as `get` of 3.4-T1b. None passes at once. A throwaway registry, chip and menu made their 8 tests pass; it was removed. After the rebase the other 2369 tests pass, as on `14dd47b` without this task, and none that was green turned red; Andriy's 20 of 3.4-T1b stay red for their own reasons (the 3.3-T2b tests are green on the new base). Type check of the specs, lint and `format:check` pass.
- **Changed during review** (`bmad-code-review`, `bmad-review`): the failure tests check that the dialog and the menu are closed and that the old status was shown before; after **Reload** the next action sends the reloaded version; after a `409`, the reload of a Job completed elsewhere; Move to Active makes no second read; the menu also closes on Esc and ✕, and its swipe has a sheet height as in `sheet.spec.ts`; the registry is checked in `JOB_STATUSES` itself (and `toString`, `active` throw); the chip has no `aria-label` or `aria-labelledby`; the card counts the five family classes exactly; invented Customer data.
- **Deferred** (`deferred-work.md`), for 3.5-T2c and the BA/QA intern: a double tap while a status change is on its way; the screen after a `404`, another `400`, a failed reload or a second failed **Try again** (with the `500` of section 7).
- **PR size and base:** PR 1 (this note and `43d381b`) about +470 lines, into `feature/3.4-the-job-screen`; PR 2 (`aac1cc8` and the last commit with this section and the `client.md` lines) about +600 lines, into PR 1's branch.
- **Actual:** about 50 min (2026-11-27, about 15:35–16:25), including the stop for the note; the estimate was 3 h.
