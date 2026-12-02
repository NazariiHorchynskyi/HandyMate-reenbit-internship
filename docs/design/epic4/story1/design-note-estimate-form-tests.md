# Design Note: 4.1-T2. Tests: Estimate form from the Job
**Task:** [4.1-T2 Estimate form from the Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/345) (Story 4.1: "Estimate form from a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
**Client only, tests first**, step 2 of 3 of the card (layouts, then failing tests, then the build). The failing Vitest tests for the Estimate part of the Job screen, the new Estimate form and the saved, read-only Estimate screen, written against the approved layouts (`layouts/estimate-form/`, `design-note-estimate-form-layouts.md`) and Andriy's contract of 4.1-T1 (`design-note-estimate-create-and-read-endpoints.md`, section 2, and his changes during implementation). Stubs only, so every new test compiles and fails: `EstimateService`, the form page, the Estimate screen, the shared Estimate sheet and the Estimate part. Nothing is built.

**Andriy's change wins over the card:** on `409 estimate.already_exists` the form reads the Job again and opens the Estimate the Job now shows, with no error. `job.locked` and `job.completed_locked` come on the field `jobId`.

**Base.** `task/estimate-form-tests-#345` from `task/estimate-form-layouts-#345` (the layouts, in review). The 4.1 feature has neither the Estimate endpoints (`createEstimate`, `getEstimate`, `JobResponse.estimate`) nor the 3.8-T2 shell (`ScreenHeaderService.setBack`, `shared/time/visit-now.ts`) yet, so the tests and stubs are written after the 4.1 feature is merged into the layouts branch and then into this one.

**Not in this task:** building anything (step 3): the routes in `provider-routes.ts`, the screens, the full-screen shell, the header's back on the form; the nine `estimate.item_*` codes and texts (Andriy's item 1, for the build); the picker and Line item rows (4.2), tax (4.3), Generate link (4.4), Choose job.

## 2. Data flow
What the tests describe (the build makes it true):
1. The Job screen reads `GET /api/jobs/{id}`; after Visits the Estimate part shows "No estimate yet." with **Add estimate**, or the row of `estimate` (`number`, `createdOn`, `subtotal`, `status`).
2. **Add estimate** opens `/jobs/{jobId}/estimates/new`, a full screen with no tab bar: "‹ Job", the title "New estimate".
3. The form reads the Job (`EstimateService.job`) and the Company profile (`EstimateService.profile` with the Provider id from `CurrentUserService`) and shows them top to bottom as in the layouts; the Customer block is read-only from the Job.
4. Line items (stubbed in the tests until 4.2) give the Subtotal; Tax is $0.00; Save is active with at least one item.
5. Save sends `POST /api/jobs/{jobId}/estimates` once with the items; the `201` answer opens `/jobs/{jobId}/estimates/{id}` in place of the form (the read-only screen, "‹ Job", the tab bar back), which reads `GET /api/estimates/{id}`.
6. Closing with changes asks "Discard changes?"; a failure keeps what is on the form, or closes it (`job.locked`, `job.completed_locked`) or opens the existing Estimate (`estimate.already_exists`).

## 3. Alternatives

### A. Where the Estimate screens live and how they are routed
#### Option A1: a new feature `features/estimates/` with `ESTIMATES_ROUTES`, plugged into `provider-routes.ts` as `jobs/:jobId/estimates` (before `jobs`, no tab)
- **Pros:**
  - Follows the client rules: a feature per flow, and only `provider-routes.ts` names a feature; More → Estimates and the Customer's page (4.5) reuse it later.
  - The URLs `/jobs/{jobId}/estimates/new` and `/jobs/{jobId}/estimates/{id}` start with `/jobs`, so the Jobs tab stays active on the saved screen, and "‹ Job" knows its Job from the URL.
- **Cons:**
  - One existing test of `provider-routes.spec.ts` lists the router's screens and changes in the build (section 4.2).
  - The form cannot use `JobService` (features don't import each other), so `EstimateService` reads the Job and the profile itself.

#### Option A2: the screens in `features/jobs/`, registered in `JOBS_ROUTES`
- **Pros:**
  - No shell change; `JobService` at hand.
- **Cons:**
  - The jobs feature grows by two screens that belong to Estimates; they move out when More → Estimates comes.

### B. How the tests give the form Line items before 4.2
#### Option B1: the shared Estimate sheet has `items = model<…>([])`, bound two-way by the form page; the test sets it on the sheet found with `By.directive(EstimateSheet)`
- **Pros:**
  - No test-only code in the page; it is the same path the picker of 4.2 will write into.
  - No picker and no rows are built.
- **Cons:**
  - The tests fix the sheet's `items` model as a contract.

#### Option B2: an injection token with the starting items
- **Cons:**
  - Code that exists only for the tests; a form never starts with items in the app.

### C. How "‹ Job" on the form asks "Discard changes?"
The header's worded back of 3.8-T2 navigates by itself.

#### Option C1: `HeaderBack` gets an optional `run`, which the header calls in place of navigating
- **Pros:**
  - The form handles "‹ Job" as Cancel; a small change in the header of 3.8-T2.
- **Cons:**
  - The shell header changes in the build.

#### Option C2: a `canDeactivate` guard on the form route
- **Cons:**
  - Also runs on Back, where the app has no `canceledNavigationResolution: 'computed'`, so a refused Back breaks the history; the app uses `OverlayHistory` for Back instead.

## 4. Chosen approach and why
1. **Routes: A1.** `/jobs/{jobId}/estimates/new` (the form, route `data.fullScreen`, the shell hides the tab bar and the rail) and `/jobs/{jobId}/estimates/{id}` (the Estimate screen, with the tab bar, Jobs active). Registered in `provider-routes.ts` in the build. **Reason:** the client rules; one Estimate per Job, but the API reads it by id.
2. **Stubs**, so the tests compile and fail on an assertion or on the stub's error:
   - `features/estimates/estimate.service.ts`: `EstimateService` (`providedIn: 'root'`, holds `inject(EstimatesClient)`, `JobsClient` and `ProvidersClient`): `create(jobId, items)`, `get(id)`, `job(jobId)`, `profile(providerId)`; each throws `Error('… is not built yet (4.1-T2)')`.
   - `features/estimates/estimates.routes.ts`: `ESTIMATES_ROUTES` with `new` and `:id` lazy-loading the two pages; no title, no data (the build adds them). The specs mount it themselves under `jobs/:jobId/estimates`.
   - `estimate-form-page/estimate-form-page.ts` (`EstimateFormPage`) and `estimate-page/estimate-page.ts` (`EstimatePage`): empty templates.
   - `estimate-sheet/estimate-sheet.ts` (`EstimateSheet`, the printed form the form, the Estimate screen and later the Customer's page share): `items = model<…>([])` of the generated create item type, empty template.
   - `features/jobs/estimate-part/estimate-part.ts` (`EstimatePart`): inputs `estimate: EstimateSummaryResponse | undefined` and `canAdd: boolean`, outputs `add` and `opened`, empty template. The Job page does not use it yet.  
   **Reason:** no route, header or shell change, so no existing test turns red.
3. **Line items: B1.** Changes on the form are the items: set items mean "changed".
4. **"‹ Job": C1**; Back on the form adds one `OverlayHistory` entry while there are changes (as My Items and the Job screen), so Back asks and the URL stays. The tests are mechanism-free: they tap the header's "Job" and call `location.back()`. Save and `estimate.already_exists` open the Estimate screen with `replaceUrl`, so Back from it goes to the Job, not the form.
5. **Add estimate only on an Active Job** (proposal, section 7): a Completed or Canceled Job shows "No estimate yet." with no button, since the server answers `job.completed_locked` and `job.locked`.
6. **How the tests look:** visible text, roles and accessible names (`jobs.testing.ts`), in a host with the real `ScreenHeader` and router (`RouterTestingHarness`, `SpyLocation`), as `job-page.spec.ts`. The two grey rows are decorative, so they are found by the class `empty-row` (the one exception). `EstimateService`, `JobService` and `CurrentUserService` are stubs. Sample data as in the layouts note (made up).

### 4.1 Tests (36)

**`EstimateService` (`features/estimates/estimate.service.spec.ts`, 5)**
- `create` sends `POST /api/jobs/job-1/estimates` with the items and answers with the Estimate;
- `get` sends `GET /api/estimates/e-1`; `job` sends `GET /api/jobs/job-1`; `profile` sends `GET /api/providers/p-1` (three tests);
- the failures come through as they are: `409 estimate.already_exists`, `400` with `job.locked` on `jobId`, status 0 with no code.

**Estimate part (`features/jobs/estimate-part/estimate-part.spec.ts`, 4)**
- no Estimate: the heading "Estimate", "No estimate yet." and **Add estimate**, which emits `add`;
- no Estimate and `canAdd` false: "No estimate yet." and no button;
- an Estimate: one row with "Estimate E-0001", "Created 12/01/2026", "$275.00" and Draft; no "No estimate yet.", no Add estimate;
- the row is one link or button and a tap emits `opened`.

**Job screen (`features/jobs/job-page/job-page-estimate.spec.ts`, 4)**
- the Estimate part comes after Visits;
- no Estimate: Add estimate opens `/jobs/job-1/estimates/new`;
- an Estimate: a tap on its row opens `/jobs/job-1/estimates/e-1`;
- a Completed and a Canceled Job with no Estimate: no Add estimate (a loop).

**Shell (`layout/provider-shell/provider-shell.spec.ts`, 1, added)**
- a screen whose route has `data.fullScreen` shows no tab bar and no rail; the next screen shows the bar again.

**Form (`features/estimates/estimate-form-page/estimate-form-page.spec.ts`, 18)**
- reads the Job and the profile once; header "‹ Job", the title "New estimate", no bell; the browser title "New estimate"; the route is full screen;
- top to bottom: the business name, phones, address, "Number and date after Save", the Job title, "For", the Customer's name, address and phone, "Items", Add item, Subtotal, Tax, Total, then Cancel and Save;
- the company block: the initials with no logo, the logo image from `logoUrl` (a loop), phones as "(555) 014-2290";
- no Line items: two empty rows, Subtotal, Tax and Total $0.00, Save inactive;
- the Customer's name, address and phone are the Job's; no text box, combo box or select anywhere; no Choose customer, Choose job or Change;
- with Line items: Save active, Subtotal and Total $275.00, Tax $0.00, no empty rows;
- Save sends `create('job-1', items)` once; a second tap while it is on its way sends nothing;
- then `/jobs/job-1/estimates/e-1` shows "‹ Job", "Estimate", "Estimate E-0001", Draft and "Created 12/01/2026", with no Cancel, Save or Add item; nothing else is sent (no other service call, no "Sent");
- Back from the saved screen opens the Job, not the form;
- Cancel with no changes: `/jobs/job-1` at once, no dialog;
- Cancel with changes: "Discard changes?" with Keep editing first; Keep editing keeps the form and its items; Discard opens `/jobs/job-1`;
- "‹ Job": with changes the dialog, with none `/jobs/job-1`;
- Back: with changes the dialog and the URL stays; with none the Job;
- no signal: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with Try again, the totals and items stay; Try again sends the same items and opens the saved screen;
- `400` with `job.locked` or `job.completed_locked` on `jobId` (a loop): no banner, `/jobs/job-1` and the Job is read again (`JobService.get`);
- `409 estimate.already_exists`: no banner, the Job is read again (`EstimateService.job` a second time) and `/jobs/job-1/estimates/e-9` opens;
- a failed read of the Job: "Couldn't load. Check your signal and try again." with Try again, no active Save; Try again reads again and shows the form;
- the Customer's phone is left out when the Job has none.

**Estimate screen (`features/estimates/estimate-page/estimate-page.spec.ts`, 4)**
- reads `get('e-1')` once; "‹ Job" and "Estimate"; "‹ Job" opens `/jobs/job-1`; the tab bar is shown (not full screen);
- shows the number, Draft, "Created 12/01/2026", the company block, the Job title, the For card, the item names and the totals from the answer;
- read-only: no Cancel, Save, Add item, no text box, no empty rows;
- a failed read: "Couldn't load." with Try again, which reads again.

**Pass at once:** none. `EstimateService` fails on the stub's error; the rest on assertions (empty templates, no full-screen shell, no part on the Job screen). Every existing test stays green.

### 4.2 Existing tests the new requirements contradict
Not changed in this task: the build (step 3) updates them with the code.
- `layout/provider-shell/provider-routes.spec.ts`: "leaves the Add job button out of the tabs and out of the screens of the router" (the screens gain `jobs/:jobId/estimates`).
- The Job screen specs (`job-page.spec.ts`, `job-page-status.spec.ts`, `job-page-visits.spec.ts`) are checked again after the merge of the 4.1 feature; none is expected to contradict, since the part only adds to the screen.

**PR size and split.** 3.8-T2 tests (25 tests, +1,077 lines with its note) is the closest; 36 tests here is about +1,500, over the 1,000 limit. Two commits, each compiles, as **two stacked PRs**: **1)** this note, the stubs, `EstimateService`, the Estimate part, the Job screen and the shell tests (about +650); **2)** on top of it, the form and the Estimate screen tests (about +850).

## 5. Risks and impact
1. **Waiting for the 4.1 feature:** the stubs need `EstimatesClient`, `EstimateSummaryResponse` and `setBack`. If Andriy's contract changes before it is merged, the tests follow it.
2. **CI red by design** until the build: the PRs must not reach a long-lived branch alone.
3. **The tests fix some build choices:** `EstimateService` with four methods, `EstimateSheet.items`, `EstimatePart`'s inputs and outputs, the URLs, `data.fullScreen`, the class `empty-row`. The markup inside is free.
4. **The header and shell change in the build:** `HeaderBack.run` and the hidden bar touch 3.8-T2 code; its tests must stay green.
5. **jsdom has no layout:** the fixed footer, the sheet's look and 200% text are for the manual check.
6. **Data isolation** is the endpoints' job (4.1-T1); the client only sends the Job id of the URL.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3; Angular `RouterTestingHarness`, `SpyLocation`, `HttpTestingController`.
- NSwag-generated client (`EstimatesClient.createEstimate`, `getEstimate`, `JobResponse.estimate`) – with the endpoints of 4.1-T1.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** Should a Completed or Canceled Job with no Estimate show Add estimate? The server refuses both (`job.completed_locked`, `job.locked`). Proposed: "No estimate yet." with no button.

## 8. Estimate
40 min, compared with 3.8-T2 tests (25 tests, a new feature folder, about 15 min actual); this one has 36 tests, two screens and a merge to wait for.

- design note – 10 min;
- stubs, service, Estimate part, Job screen and shell tests – 10 min;
- form and Estimate screen tests – 15 min;
- `npm run check`, fixes – 5 min.
