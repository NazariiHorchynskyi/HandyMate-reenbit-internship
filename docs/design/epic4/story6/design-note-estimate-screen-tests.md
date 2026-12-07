# Design Note: 4.6-T2. Tests: the Estimate screen with Generate link and Copy link
**Task:** [4.6-T2 Estimate screen with Generate link and Copy link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/409) (Story 4.6: "Estimate screen and the link", #249)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-05

## 1. What this touches
**Client only, tests first**, step 2 of 3 of the card (layouts, then failing tests, then the build). The failing Vitest tests for the card's step 2 "Tests", with the BA's decisions of 4 Dec, written against the layouts (`layouts/estimate-screen/`, `design-note-estimate-screen-layouts.md`, section 4), and the stubs they need. Nothing is built.

**Base.** `task/estimate-screen-tests-#409` from `task/estimate-screen-layouts-#409`, which is stacked on `task/merge-feature-4.4-into-4.6` (`7a71b0b0`): it has 4.6-T1 (the link API, `generateEstimateLink` in the generated client) and 4.4-T2 (Edit in the header for Pending, the read-only rows, "Pending" in `shared/estimates/estimate-statuses.ts`, the return target in `shared/history/return-target.ts`). The screen under test is 4.4-T2's `features/estimates/estimate-page`, `estimate-sheet`, `estimate-line`.

**The BA's decisions of 4 Dec** (they win over the card's words): the chip says "Pending" and "Rejected" (the API names `Draft` and `NotApproved` stay); Canceled is red; when the clipboard is refused, the hint "Press and hold the link to copy it." and the link in a read-only field show **only after a failed copy**, and Copy link stays; the comment starts with the Customer's first name, "Dana asked:"; an expired link (`link` null) looks exactly like no link.

**Not in this task:** building anything (step 3); the Customer's page (4.7); Approve and Reject (4.8, 4.9), so `approvedOn` and `customerComment` are set only by the test data; Revise itself (4.11); the Estimates list (4.13).

## 2. Data flow
What the tests describe (the build makes it true):
1. The screen reads `GET /api/estimates/{id}` once. Under the header: the status chip, then on a Rejected Estimate the quoted comment, then the shared sheet (no chip inside it), then the footer in the sticky action bar.
2. The header: "‹ Job" (or "‹ Estimates" when the router state's return target says so), "Estimate E-0001" as the title, Edit for a Pending Estimate only.
3. The footer by status and link:
   - Pending, `link` null (never made, or expired) → **Generate link**. A tap → `POST /api/estimates/{id}/link` once; the button is inactive while it runs; the answer (the whole Estimate) replaces the screen's copy → the next state.
   - Pending, `link` set → "The link works until MM/DD/YYYY." (`linkExpiresAt` in the Provider's time zone) and **Copy link**.
   - Rejected → **Revise** ("Coming soon" until 4.11). Approved, Canceled → no footer.
4. **Copy link** → the clipboard wrapper writes `link` → `true`: the shared toast "Link copied." (green check) for 6 s; `false` (refused): no toast, the hint and the read-only field with the link, which stay; Copy link stays. No HTTP call either way.
5. Failures of Generate link: no signal → the danger banner "Couldn't save. Check your signal and try again." with **Try again**, which sends it again; `400 estimate.not_draft` (and `409`, 4.6-T1's "the client reads again") → the Estimate is read again, no banner.

## 3. Alternatives

### A. Where the new screen tests go
#### Option A1: a new `estimate-page/estimate-page-link.spec.ts`, with its own host (the header, the outlet and the toast outlet)
- **Pros:**
  - The toast is shown by the real `ToastOutlet`, as the shell does, so "Link copied." is read from the screen; 4.4-T2's spec and the shared `EstimatesHost` stay as they are.
  - The same split as 4.3-T2's `estimate-form-tax.spec.ts`.
- **Cons:**
  - A second set-up for the same page (about 60 lines).
#### Option A2: add them to `estimate-page.spec.ts` and put the toast outlet into `EstimatesHost`
- **Cons:**
  - Changes Andriy's spec and the host every Estimate spec uses, for tests that are not theirs; the spec doubles.

### B. How the tests reach the clipboard
#### Option B1: a small root service `ClipboardService.copy(text): Promise<boolean>` in `shared/clipboard/`; the page tests stub it, its own spec stubs `navigator.clipboard.writeText`
- **Pros:**
  - The page tests say "copied" or "refused" in one line; the browser API, its missing case (no `navigator.clipboard` outside a secure context) and the rejected promise are tested once, where they are handled.
  - No business logic: it fits `shared/`, and 4.7 or Invoices can reuse it.
- **Cons:**
  - One more file for a few lines.
#### Option B2: the page calls `navigator.clipboard.writeText` itself; the tests replace `navigator.clipboard`
- **Cons:**
  - Each page test patches a global of jsdom and must restore it; the page holds the browser details.

### C. Revise before 4.11
#### Option C1: the toast "Coming soon" (no check), the screen stays, nothing is sent
- **Pros:**
  - The app's own pattern for a control whose screen comes later (the bell's "Coming soon", 3.x); the Provider sees the tap worked.
- **Cons:**
  - A text 4.11 will remove.
#### Option C2: the tap does nothing
- **Cons:**
  - Looks broken to the Provider; a test could only pin "nothing happens".

## 4. Chosen approach and why
1. **Screen tests: A1.** **Reason:** the toast must be seen on the screen, and Andriy's files change only where the card requires (section 4.5).
2. **Clipboard: B1.** **Reason:** the browser API is handled and tested in one place; the page tests stay readable.
3. **Revise: C1.** **Reason:** the card says "a stub until then"; the test pins only that the tap keeps the screen, sends nothing and shows "Coming soon", so 4.11 changes one test.
4. **Stubs** (each compiles and does nothing yet, so every new test fails on an assertion, never on a compile error):
   - `shared/clipboard/clipboard.service.ts`: `ClipboardService` (root) with `copy(text): Promise<boolean>`; the stub rejects with "Not built yet", so its own spec fails on each case.
   - `EstimateService.generateLink(id): Observable<EstimateResponse>` (`POST /api/estimates/{id}/link` through `EstimatesClient.generateEstimateLink`); the stub returns `EMPTY`.
   - `features/estimates/estimate-footer/estimate-footer.ts`: `EstimateFooter`, the footer by status and link (inputs `status`, `link`, `worksUntil`, `generating`, `copyFailed`; outputs `generateRequested`, `copyRequested`, `reviseRequested`), inside the shared `StickyActionBar`; the stub template is empty and the page doesn't use it yet. No test reads its inputs: the page tests go through the screen, so the build may reshape them.
   - `features/estimates/estimate-comment/estimate-comment.ts`: `EstimateComment`, the quoted comment (inputs `customerName`, `comment`); the stub template is empty.
   - `EstimateSheet`: a new input `approvedOn` (`YYYY-MM-DD` or `null`), not used yet: the "Approved on" row under Total is inside the sheet's totals block (layout `estimate_approved`), and the Customer's page will show it too.
   - **The sheet stays one shared component without the status chip:** 4.7 reuses it. The page adds the chip above it, the comment between them and the footer below. No stub: the build moves the chip out; the tests check it is outside `app-estimate-sheet`.
5. **"The link works until" (the card's date).** `linkExpiresAt` is a moment; it is shown as `MM/DD/YYYY` with `formatDate(new Date(linkExpiresAt), timeZoneId)` in the **Provider's time zone** (`CurrentUserService.timeZoneId`, as `VISIT_NOW`). "Created" is a `YYYY-MM-DD` the server already gives in that zone, so both dates follow the same rule. It matters near midnight: one test has `2026-11-28T03:30:00Z`, which is 11/27/2026 21:30 in America/Chicago, so the screen must say 11/27/2026 (UTC would say 11/28).
6. **The active tab by origin** (layouts: More active when opened from the Estimates list). The shell decides the active tab from the URL only (`routerLinkActive` in `main-nav.ts`), and the Estimate's URL is under `/jobs`, so More from the list needs a shell change that reads the router state. The list doesn't exist yet: **left for 4.13**, not tested here; from the Job, Jobs is active as now.
7. **The order on the sheet.** The card lists the Job title before "Created"; the approved layouts and the built sheet have "Estimate E-0001", "Created 11/20/2026", then the Job title. The tests follow the layouts (4.4-T2's order test already checks it).
8. **Differences from the layouts, with the choice:**
   - **More active from the Estimates list** (layout `estimate_from_list`): the layouts draw More active, but it waits for 4.13. The shell picks the active tab by the URL only, and the Estimate's URL is under `/jobs`, so the build of this task won't do it: from the list Jobs stays active until 4.13 builds the list and the shell change (decision 6).
   - **The order on the sheet** (decision 7): the layouts' order, not the card's.
9. **How the tests look:** as 4.3-T2 and 4.4-T2: found by role, accessible name and visible text; `inOrder` for the order; the server stubbed at `EstimateService` (`get`, `generateLink`), the clipboard at `ClipboardService`, `CurrentUserService` with America/Chicago. The made-up data of the layouts: the Customer "Dana Pryor" (a person, so the first name is clear), the link `https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA`, "works until" 11/27/2026, Approved on 11/21/2026, the comment "Can you do $250?". The 6 s use Vitest fake timers after the screen has opened.

### 4.1 The screen (`estimate-page/estimate-page-link.spec.ts`, 15 new, 16 runs)
- **Page:** the chip "Pending" first, then the sheet (company block, "Estimate E-0001", "Created", the Job title, For, the rows with S/M and the tax chip, Subtotal, tax, Total); the chip is not inside `app-estimate-sheet` and comes before it; no "Preview" anywhere.
- **Header from the list:** opened with the return target `{ label: 'Estimates', url: '/estimates' }` → "‹ Estimates" (no "‹ Job"), the title "Estimate E-0001", and "‹ Estimates" opens `/estimates`. ("‹ Job" from the Job and Edit only for Pending are already 4.4-T2's tests; their title changes, section 4.5.)
- **Pending, no link:** Generate link in the footer (inside `app-sticky-action-bar`); no Copy link, no "works until".
- **Expired** (`link` null, `linkExpiresAt` in the past): the same as no link; no "works until", no "expired" text.
- **Generate link:** a tap sends `generateLink('e-1')` once; while it runs the button is inactive and a second tap sends nothing; the answer with the link → "The link works until 11/27/2026." and Copy link, no Generate link; `get` was not called again.
- **Pending with a working link:** "The link works until 11/27/2026." and Copy link; no Generate link.
- **Near midnight:** `linkExpiresAt` `2026-11-28T03:30:00Z` → "The link works until 11/27/2026."
- **Copy link:** the clipboard gets the full link; "Link copied." with the green check shows, still there at 5,999 ms, gone at 6,000 ms; no `generateLink`, `get` once (nothing is sent to the Customer); the footer is in the sticky action bar, which the toast sits above.
- **Clipboard refused:** before any copy there is no hint and no field; after a refused copy: no "Link copied.", the hint "Press and hold the link to copy it." and then a read-only field whose value is the full link; Copy link still there.
- **Approved:** the chip "Approved"; "Approved on" and "11/21/2026" after Total; no Generate link, Copy link or Revise; no Edit.
- **Rejected:** the chip "Rejected" (warning look), not "Not approved"; "Dana asked:" and "“Can you do $250?”" after the chip and before the sheet; Revise at the bottom; no Edit, no Generate link.
- **Revise:** a tap shows "Coming soon", the URL stays, nothing is sent.
- **Canceled:** the chip "Canceled" in the danger (red) look; no footer button; no Edit.
- **No signal on Generate link:** the banner "Couldn't save. Check your signal and try again." with Try again; Try again sends `generateLink` again and the link shows.
- **The Estimate changed elsewhere** (table: `400 validation.failed` with `estimate.not_draft` on `id`; `409 resource.changed_elsewhere`; 2 runs): `get` is called again and the screen shows the new state (Approved), with no banner.

### 4.2 The small specs (5 new, 7 runs)
- `shared/clipboard/clipboard.service.spec.ts` (3): `writeText` resolved → `true` with the text; rejected → `false`; no `navigator.clipboard` → `false`.
- `estimate.service.spec.ts` (1): `generateLink('e-1')` sends `POST /api/estimates/e-1/link` and gives the answer.
- `estimate-comment/estimate-comment.spec.ts` (1, table, 3 runs): "Dana Pryor", "  Dana   Pryor ", "Dana" → "Dana asked:"; the comment shows as plain text in quotes.

### 4.3 Red and green
All 20 new tests (23 runs) fail until the build: on a missing control or text, on the `EMPTY` or rejecting stub, never on a compile error. Some check a part that already works (the read, Edit absent on Approved), so they fail only on their new part.

### 4.4 What waits for the BA
The comment's name for a **business** Customer ("Maple Grove Townhomes" → "Maple asked:" or the whole name) is open (layouts note, section 7). The tests use a person's name only; `savedEstimate()` keeps "Maple Grove Townhomes" and no test reads a comment with it.

### 4.5 Existing tests that change (Andriy's files, 4.4-T2)
- `estimate-page.spec.ts`, "reads the Estimate once, shows "‹ Job" and "Estimate"…": the header title "Estimate" → "Estimate E-0001" (the card's header; the layouts), the name with it. The browser tab title stays "Estimate".
- `estimate-page.spec.ts`, "shows the number, Pending, …": only the comment "the status chip is the first thing on the sheet" → "above the sheet"; the expectations stay (green).
- `estimate-form-page.spec.ts`, "after Save opens the read-only Estimate with "‹ Job", …" (line 400): the header title "Estimate" → "Estimate E-0001". It is the only check there of the Estimate screen's title (after Save); the form's own titles stay as they are ("New estimate" in `estimate-form-page.spec.ts`, "Estimate E-0001" of the edit form in `estimate-form-edit.spec.ts`).

"Not approved" → "Rejected" in the registry: no existing test reads that word, so none changes; the new Rejected test pins it. No other test changes. Both changed title tests fail until the build.

### 4.6 PR size
4.3-T2 tests (18 new, 6 changed, one new harness: +722/−29 in two commits, estimated 45 min) and 4.1-T2 tests (36 tests, about +1,500, two stacked PRs) are the closest. Here: 20 new and 3 changed tests, one new harness: the screen spec about 480, the small specs about 110, stubs about 80, changed lines about 6, this note about 160: **about +840, one PR**, under the 1,000 limit. If it goes over: **1)** the note, the stubs, the small specs and the changed tests; **2)** on top, `estimate-page-link.spec.ts`; each compiles.

## 5. Risks and impact
1. **CI red by design** until the build: the PR must not reach a long-lived branch alone.
2. **The tests fix some build choices:** `ClipboardService.copy` returning `true`/`false`; `EstimateService.generateLink`; the footer inside `app-sticky-action-bar`; the time zone from `CurrentUserService`; "Coming soon" for Revise; the banner's words. The markup inside is free.
3. **`CurrentUserService` in the page:** 4.4-T2's specs don't provide it; if the build injects it, those specs must stub it too (a build change, not a test change here).
4. **Fake timers with the router harness:** the 6 s test switches to fake timers only after the screen is open; if `whenStable` waits on a timer the build must keep it out of the copy path.
5. **4.7 reuses the sheet:** the chip leaves it, `approvedOn` joins it; the Customer's page must not get Provider-only parts (the footer, the chip, the comment stay on the page).
6. **jsdom has no layout:** the two-row header from the list, the toast's place above the footer, More active from the list and 200% text are for the manual check and 4.13.
7. **Data isolation:** nothing new; the screen reads only the signed-in Provider's Estimate.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5 (fake timers), jsdom – 30.1.3; Angular `RouterTestingHarness`, `HttpTestingController`.
- NSwag-generated client with 4.6-T1's `EstimatesClient.generateEstimateLink` and `EstimateResponse.link`, `linkExpiresAt`, `approvedOn`, `customerComment`.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements (open, asked on 4 Dec):** the name in "… asked:" for a business Customer (section 4.4).

## 8. Estimate
50 min, compared with 4.3-T2 tests (18 new and 6 changed tests, one harness, estimated 45 min) and 4.1-T2 tests (36 tests, estimated 40 min): 20 new tests, a new harness with the toast and fake timers, 4 stubs, 3 changed tests.

- design note – 15 min;
- stubs, the small specs, the changed tests – 10 min;
- the screen spec – 20 min;
- `npm run check`, fixes – 5 min.

## 9. Progress
### 4.6-T2, step 2 (failing tests)
- **2026-12-05, done** as in section 4, on `task/estimate-screen-tests-#409` (from `task/estimate-screen-layouts-#409`), in one commit with this note.
- **Changed at the note's review:** in `estimate-form-page.spec.ts` only the check of the Estimate screen after Save (line 400) changes; the form's own titles stay. The Differences list says that More active from the list waits for 4.13.
- **Stubs:** `shared/clipboard/clipboard.service.ts` (`copy` rejects), `EstimateService.generateLink` (`EMPTY`), `estimate-footer/estimate-footer.ts` (outputs `generateRequested`, `copyRequested`, `reviseRequested`: `copy` is a DOM event name, which lint refuses), `estimate-comment/estimate-comment.ts`, the sheet's `approvedOn` input; each shows or sends nothing.
- **Tests:** 20 new (23 runs): the screen 15 (16 runs), the clipboard 3, the service 1, the comment 1 (3 runs). **Changed while writing:** the Canceled test also checks that the chip is above the sheet, because its first form (the red chip, no buttons, no Edit) already passed on 4.4-T2's screen.
- **Red and green** (`npm run check`: format, lint and build pass): 25 runs fail, the 23 new and the 2 changed title checks, each on an assertion or a stub ("Not built yet", no `POST`, a missing control or text, "Not approved", the chip inside the sheet), none on a compile error; the other 3,070 pass. The third changed test (the comment in the order test) stays green.
- **Not checked until the build:** the 6 s test's fake timers with the router harness (section 5, risk 4).
- **PR size** against `task/estimate-screen-layouts-#409`: 12 files, +814 / −5 before this section, one PR.
- **Actual:** step 3 took about 5 min by the clock (15:49–15:54); the reading and this note came before it, and their start wasn't recorded. The estimate was 50 min for everything.
