# Design Note: 3.4-T1b. Tests: Job screen
**Task:** [3.4-T1b Tests: Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/230) (Story 3.4: "The Job screen")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-27

**Changed 27 Nov (3.4-T1c, BA decision, variant В):** the header tests now expect **←** named "Back" (the history, or the Jobs tab when opened directly), the title "Selected job" and no bell on any state; `ScreenHeaderService` has no `back` but a `bell` value. "‹ Jobs" and "Job" below are the history of 3.4-T1b. See `design-note-job-screen-build.md`.

## 1. What this touches
**Client only, tests first.** The failing Vitest component tests for 3.4-T1c ([#232](https://github.com/Reenbit/camp-2026-mmartsinko/issues/232)), written against the approved 3.4-T1a layouts (`layouts/job/`, `design-note-job-screen-layouts.md`): the `/jobs/:id` route and page, the screen header of the Job screen, the loading, error and not found states, the Job card, the Customer part and the Visits part with the Job's Visits. Every new test compiles and fails; no behaviour is built.

**Base.** `task/the-job-screen-tests`, cut from `feature/3.4-the-job-screen` (tip `e07efb2`), which was rebased on `feature/3.5-job-statuses` on 27 Nov, so it has 3.1, 3.3, 3.5 (the server, the generated client and the Job statuses) and the layouts of 3.4-T1a and 3.5-T2a. The PR targets `feature/3.4-the-job-screen`.

**Stubs (`src/client/src/app/features/jobs/`),** empty templates, doc comment "Stub for 3.4-T1b; 3.4-T1c builds it":
- `job-page/`: `JobPage`, the routed screen; the route `:id` with the title "Job" in `jobs.routes.ts`.
- `job-card/`: `JobCard`, inputs `description`, `createdOn`, `status`.
- `job-customer-part/`: `JobCustomerPart`, inputs `customer` (`JobCustomerResponse`) and `address` (the Job's own).
- `job.service.ts`: `get(id)`, which throws "not built" (the tests give the page a stubbed service).
- `screen-header.service.ts`: the new `back` and `menu` values and their setters (decision A); `ScreenHeader` does not draw them yet.

**Not in this task:** Estimate, Invoice, Expenses and Profit (Stories 4.2, 5.2, 6.1, 6.2); the content of the **…** menu and the status chip's colours (3.5-T2c, 3.6); saving Visits on the Job screen and opening the Visit sheets from it (3.3-T3); the Visits part and the Visit card themselves (3.3-T2c, tested by 3.3-T2b); the Jobs list (3.7); the two-column desktop layout.

## 2. Data flow
1. The Provider saves the New Job form (it gives the shell `/jobs/{id}`) or, later, taps a Job in the list; the router opens `/jobs/:id`.
2. `JobPage` reads `id` from the route and calls `JobService.get(id)`; while it is on its way the screen is busy, and after 300 ms a skeleton shows.
3. Header: from the first moment "‹ Jobs" (to `/jobs`) and the title "Job" show; **…** (named "More actions") is given to the header only when the Job is loaded and not Completed.
4. Loaded: the page shows, from top to bottom, the Job card (description, "Created MM/DD/YYYY" from `createdOn`, the status word), Customer (name, the first phone, email, the Job's address) and Visits (the Job's Visits by date and start time, **Add visit**).
5. Completed or Canceled: the Visits part is read only (no **Add visit**). Canceled shows no banner, only the chip.
6. Failure: no signal or a server error shows "Couldn't load. Check your signal and try again." with **Try again**, which reads again; a `404` (a missing, another Provider's or a malformed id) shows "This job no longer exists." with "Back to jobs".
7. On leaving, the page clears what it gave the header.

## 3. Alternatives

### A. How the Job screen gets "‹ Jobs" and **…** in the header
The shell header today shows only the title, a ← Back icon button (below a tab) and the bell or one text action (`ScreenHeaderService`).

#### Option A1: extend `ScreenHeaderService` with `back` (`{ label, url }`) and `menu` (`{ label, run }`)
- **Pros:**
  - Same way as the Customer card gives its name and Edit; routes keep their `title`.
  - The default header of every other screen is unchanged.
- **Cons:**
  - The shell service gets two more values, which 3.5-T2c and 3.6 use.

#### Option A2: the Job page draws its own header row
- **Pros:**
  - No change in the shell.
- **Cons:**
  - Two headers (the shell's and the page's); the title is no longer the only `<h1>`.

#### Option A3: route `data` tells the header which variant to draw
- **Pros:**
  - The header decides by itself.
- **Cons:**
  - **…** depends on the loaded Job's status, which only the page knows.

### B. How the tests get `Completed` and `Canceled`
Before the rebase of 27 Nov, `JobStatus` had only `Active` and `JobResponse` had no `canceledOn` or `paidOn`; `feature/3.5-job-statuses` adds them, and 3.5-T1b changed `openapi.json` too.

#### Option B1: first merge `feature/3.5-job-statuses` into `feature/3.4-the-job-screen` as its own step, then write the tests
- **Pros:**
  - The tests use `JobStatus.Completed` and `JobStatus.Canceled` as they are; `npm run api:generate` stays equal to `openapi.json`.
  - No code to remove later.
- **Cons:**
  - The merge is a separate change before this PR; the two `JobResponse` builders in `job.service.spec.ts` and `new-job-page.spec.ts` need `canceledOn: undefined` and `paidOn: undefined`.

#### Option B2: cast the status in the tests (`'Completed' as JobStatus`)
- **Pros:**
  - Nothing to merge.
- **Cons:**
  - The casts must be removed after 3.5 lands, and the tests do not prove the real contract.

#### Option B3: copy only the generated client from 3.5
- **Pros:**
  - Small.
- **Cons:**
  - `openapi.json` and the generated client differ, so the CI check on `api:generate` fails.

### C. Real or stubbed children in the page tests
#### Option C1: the page spec uses the real parts (as `new-job-page-real-children.spec.ts`), and the Job card and the Customer part also have their own specs
- **Pros:**
  - The page is tested as the Provider sees it: the order, the texts, the Visits.
  - Each part's rules are tested without the page.
- **Cons:**
  - The Visits tests fail until 3.3-T2c as well as until 3.4-T1c.

#### Option C2: the page spec uses stubs of the parts, and only checks that they are there
- **Pros:**
  - The page tests do not depend on 3.3-T2c.
- **Cons:**
  - Nothing shows that the Visits are sorted or hidden at 5 on this screen.

### D. How the status chip is found
#### Option D1: by its word only ("Active", "Completed", "Canceled"), after "Created …" in the card
- **Pros:**
  - Works for the plain word and for the shared chip of 3.5-T2c.
- **Cons:**
  - The colour is not tested (jsdom).

#### Option D2: by a chip component
- **Cons:**
  - The component does not exist until 3.5-T2c.

## 4. Chosen approach and why

1. **A1.**  
   **Reason:** the Customer card already works this way; 3.5-T2c and 3.6 need the same **…** with its menu.
2. **B1 (done on 27 Nov).** `feature/3.4-the-job-screen` was rebased on `feature/3.5-job-statuses`; the two `JobResponse` builders in `job.service.spec.ts` and `new-job-page.spec.ts` got `canceledOn: undefined` and `paidOn: undefined`.  
   **Reason:** the issue says a stubbed status until 3.5; the real contract exists and the rebase keeps `openapi.json` and the client equal.
3. **C1, D1.**  
   **Reason:** the issue asks for the real Visits part; the word is the only thing a person reads in a chip.
4. **Added to the issue's list (agreed):** **…** for Active and Canceled and none while loading, in error or not found (decision D1 of 3.4-T1a); "‹ Jobs" always opens `/jobs`, also when the Job was opened from another screen (EXPERIENCE.md).
5. **Added to the issue's list (proposed):** **Add visit** is hidden for a Completed and a Canceled Job and at 5 Visits; **Add visit** is there for an Active Job with fewer than 5 (Story 3.3).
6. **Data.** Invented, no real names; "now" is Wed, 11/25/2026, 9:00 AM through `VISIT_NOW`, as in 3.3-T2b. The status word is read from the chip, never from colour.

### 4.1 Tests (21)
The first plan had about 40 tests. The developer trimmed it on 27 Nov: similar cases are one test with a loop, and four tests that were not worth their lines were dropped (the absent Estimate–Profit parts, which 3.4-T2b replaces; no banner for Canceled; and **Add visit** below the list and hidden at 5 Visits, which `visits-part.spec.ts` of 3.3-T2b already covers).

**Job screen (`job-page/job-page.spec.ts`, 11)**
- **Opening:** the URL the New Job form gives, `/jobs/{id}`, opens the Job screen of that id, reads the Job once, and the browser title is "Job" (the form's own `navigated` is tested in `new-job-page.spec.ts`).
- **Header:**
  - "‹ Jobs" and the title "Job" show, and "‹ Jobs" opens `/jobs`, also when the Job was opened from another screen;
  - **…** (named "More actions") shows for an Active and for a Canceled Job (one test, a loop);
  - a Completed Job has no **…**;
  - what the page gave the header is cleared when it is left, also when it is left while loading.
- **Loading:** busy, no skeleton for the first 300 ms and a skeleton after (as the Customer card); "‹ Jobs", the title, no **…** and no part.
- **Error:** on no connection and on a `500` (a loop): "Couldn't load. Check your signal and try again." with **Try again**, which reads again and then shows the Job; no part and no **…** meanwhile.
- **Not found:** a `404` with the problem body and a `404` with an empty body (a malformed id), as a loop: "This job no longer exists." and "Back to jobs", which opens `/jobs`; no part and no **…**.
- **Order:** the Job card, Customer, Visits from top to bottom, with the headings "Customer" and "Visits", the Job's own address under Customer, and **Add visit** below Visits for an Active Job.
- **Visits:** the Job's Visits come out of order and show by date, then start time (found by their Purpose, so the tests hold for either Visit card, see risk 3).
- **Completed and Canceled:** **Add visit** is hidden (a loop); their Visits still show.

**Job card (`job-card/job-card.spec.ts`, 3)**
- the whole description shows (100 characters, with the end of it);
- "Created 11/18/2026" is from `createdOn` (not today), and a date like `2026-01-05` shows as "01/05/2026";
- the status word is right of "Created …", for Active, Completed and Canceled (a loop); only one chip.

A CSS line clamp or ellipsis is not tested: jsdom does not show it, so it is for the manual check of 3.4-T1c.

**Customer part (`job-customer-part/job-customer-part.spec.ts`, 3)**
- name, email and the Job's address show;
- the phone is `(555) 234-5678` and a link to `tel:+15552345678`; nothing else is a link or a button;
- no phone and no address: no phone line, no `tel:` link, no address line.

**Screen header (`screen-header.spec.ts`, 4, added to the existing spec)**
- with `back`, "‹ Jobs" shows in place of ← Back and opens its URL; with `menu`, **…** (named "More actions") shows in place of the bell, and a tap runs it; clearing them brings back ← Back and the bell; without them the header is as before.

Already passing: nothing is expected to pass except the header test "without them the header is as before" (1 of 21; the other 20 fail).

## 5. Risks and impact
1. **CI red by design** until 3.4-T1c and 3.3-T2c: the Visits tests need the real Visit card and `VisitsPart`; the PR must not reach a long-lived branch alone.
2. **Later changes to the generated client:** `JobResponse` now needs `canceledOn` and `paidOn`, so every new `JobResponse` builder in a spec must set them.
3. **Two Visit cards in the documents:** after the change of 27 Nov the Job screen layouts (and the 3.5-T2a layouts) show the card of 24 Nov (date and time window in bold, the Purpose in grey below, as Story 3.3 on GitHub), while `epics.md`, `DESIGN.md` and the 3.3-T2b card tests describe the card of 25 Nov (day, start and end on the left). These tests do not check the card's look (Visits are found by Purpose), but the build (3.3-T2c, 3.4-T1c) must use one card on all screens.
4. **The header service is shared:** A1 changes a shell service used by every screen; the default header must not change (one test).
5. **jsdom:** colours, a CSS line clamp or ellipsis, the 200% text and the look of the chip are not tested; they are for the manual check of 3.4-T1c.
6. **Tests of "no Estimate, Invoice, Expenses or Profit part"** are replaced when 3.4-T2b adds the empty states.
7. **`job_five_visits` PNG** is scrolled (no Job card or "Customer" heading), so the tests use it only for the 5 Visits.
8. **Back after Save:** the shell opens the Job screen in place of the sheet's history entry, so the system Back returns to where Add job was tapped; "‹ Jobs" always opens `/jobs`. Not tested here.
9. **Malformed id:** the route `{id:guid}` answers an unmatched id with an empty `404` (not a problem body); both are tested.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3; Angular `RouterTestingHarness` for the routes.
- NSwag-generated client (`JobsClient`, `JobResponse`, `JobStatus`) – with the Job statuses of 3.5 (decision B1).

## 7. Questions for the BA/QA intern
- **Requirements:** which Visit card is final: the date and time window in bold with the Purpose in grey below ("11/23/2026, 8:00 AM–12:00 PM"; stories #207, #225, the task #227 and the Job screen layouts), or the day, start and end on the left (`epics.md`, `DESIGN.md` of 25 Nov, the 3.3-T2b card tests)? The documents, the layouts and the tests must match. Please also update #208, which says "the phone" where `epics.md` says "the first phone".
- **Requirements:** the tasks for the empty states of Estimate, Invoice, Expenses and Profit (#234, #235) are closed, and the layouts do not draw them. Were they dropped or moved to Epics 4–6? Story 3.4 says (BA decision, 25 Nov) that they are built with Epic 3.
- **Acceptance criteria:** the Job screen shows neither the payment date (Completed) nor the cancel date (Canceled), although the API has both; confirm that is intended.

## 8. Estimate
3.5 Hours.

- design note – 0.5 h;
- stubs and the header contract – 0.5 h;
- Job screen tests – 1 h;
- Job card and Customer part tests – 0.75 h;
- header tests – 0.25 h;
- checks and review, fixes – 0.5 h.
