# Design Note: 3.8-T2. Tests: Home screen, upcoming visits
**Task:** [3.8-T2 Home screen: upcoming visits](https://github.com/Reenbit/camp-2026-mmartsinko/issues/319) (Story 3.8: "Home: upcoming visits")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-30

## 1. What this touches
**Client only, tests first**, step 2 of 3 of the card (layouts, then failing tests, then the build). The failing Vitest tests for the Home screen, written against the approved layouts (`layouts/home/`, `design-note-home-screen-layouts.md`) and the Home endpoint contract of 3.8-T1 (`design-note-home-endpoint.md`, section 2; the generated `HomeClient.getHome()`, `HomeResponse`, `HomeVisitResponse`). Stubs only, so every new test compiles and fails: the Home page, the Home Visit card, `fitCards` and `HomeService`. Nothing is built.

**BA decisions of 30 Nov win over the card:** no next-day mark anywhere, so the card's "10:00 PM", then "–1:00 AM next day" becomes "10:00 PM–1:00 AM" as one text; a Visit dated yesterday that is still going on gets the day label **"Overnight"**.

**Base.** `task/home-screen-tests-#319` from `task/home-screen-layouts-#319` (the layouts, in review), with `origin/task/home-endpoint-api` merged (3.8-T1, PRs #327 and #329, approved but not merged into `feature/3.8-home-upcoming-visits` yet): it brings `HomeClient`.

**Not in this task:** building anything (step 3): the `/home` route and tab, moving `visit-now.ts` to `shared/`, the header variant, the card, measuring, the timer, the "‹ Home" back link. The Paid card (3.8-T3).

## 2. Data flow
What the tests describe (the build makes it true):
1. After sign-in `/` opens `/home`; Home is the first tab and is active in the bar (Home, Jobs, Add job, Customers, More).
2. Home waits for both `GET /api/me` (`CurrentUserService.loaded`, for the time zone) and `HomeService.get()` (`GET /api/home`); until both have answered, nothing is drawn in the page.
3. The header title is today from `VISIT_NOW` as "Mon, Nov 23", with no bell (also in the error state).
4. The greeting comes from `hasJobs` and `businessName`; the heading "Visits in the next 3 days"; `FIT_CARDS` (the `fitCards` function) says how many whole cards fit, and "N of M" shows with at least one Visit.
5. Each card shows the day label (from the Visit date against `VISIT_NOW`'s date: "Overnight", "Today", "Tomorrow", "Wed, Nov 25"), the window, the purpose, "customer · address" and the job name.
6. When the earliest shown Visit ends by `VISIT_NOW`, it leaves the list and the count changes; on a size change the count is worked out again; when the app comes back to the foreground Home reads again.
7. A tap on a card opens `/jobs/{jobId}` with "‹ Home"; See all jobs opens `/jobs` (the Active tab); a failed read shows "Couldn't load." with Try again.

## 3. Alternatives

### A. How the page test stubs `fitCards`
The card asks for a "stubbed `fitCards`" in the page tests; jsdom has no layout, so every measured height is 0.

#### Option A1: an injection token `FIT_CARDS` next to `fitCards`, with `fitCards` as its root factory
- **Pros:**
  - The page test gives `{ provide: FIT_CARDS, useValue: vi.fn(() => 3) }`, as the other services are stubbed.
  - The size change test can return another number and see the count follow.
- **Cons:**
  - One more name for the build to inject.

#### Option A2: `vi.mock` of the `fit-cards` module
- **Pros:**
  - The page imports the plain function.
- **Cons:**
  - Module mocking is not used anywhere in this project and is fragile under the Angular unit-test builder.

### B. How a fixed "now" reaches the page
Home must wait for `GET /api/me` (the time zone), so the tests provide a stub `CurrentUserService`; but `provideVisitNow()` reads the clock in that zone as soon as `CurrentUserService` is there, so a root `VISIT_NOW` from the test would be ignored.

#### Option B1: `TestBed.overrideComponent(HomePage, { add: { providers: [{ provide: VISIT_NOW, useValue: () => now }] } })`
- **Pros:**
  - Added after the page's own `provideVisitNow()`, so it wins in the page's injector; the test owns the clock as in the 3.3 tests (`{ date, time }`), and changing `now` moves it.
- **Cons:**
  - The page must be where `VISIT_NOW` is read (the card gets `today` as an input).
  - When the build renames the token (for example `PROVIDER_NOW` in `shared/`), the import in these specs changes with it.
  - (`TestBed.overrideProvider(VISIT_NOW, …)`, the first idea, does not reach a standalone component's own `providers`: checked with a throwaway spec, it read the real clock.)

#### Option B2: fake system time and a real time zone
- **Pros:**
  - Goes through `nowIn` as in production.
- **Cons:**
  - Not the fixed `VISIT_NOW` the card asks for; depends on the zone data of the test machine.

### C. Where the "opens on Home after sign-in" test lives
#### Option C1: a new `features/home/home-opening.spec.ts` with the app's real `routes`, as `app.routes.spec.ts`
- **Pros:**
  - The existing route and shell specs stay as they are (they still expect Jobs first and are changed by the build).
- **Cons:**
  - About 60 lines of setup copied from `app.routes.spec.ts`.

#### Option C2: add it to `app.routes.spec.ts`
- **Cons:**
  - The file would hold two tests that contradict each other until the build.

## 4. Chosen approach and why

1. **Stubs, in a new `features/home/`** (Home is its own tab and feature):
   - `fit-cards.ts`: `fitCards(availableHeight: number, cardHeights: readonly number[], gap: number): number` throws `Error('fitCards is not built yet (3.8-T2)')`; `FIT_CARDS = new InjectionToken<typeof fitCards>('FIT_CARDS', { providedIn: 'root', factory: () => fitCards })` (**A1**).
   - `home.service.ts`: `HomeService` (`providedIn: 'root'`) with `get(): Observable<HomeResponse>`, which throws "not built" like the `JobService` stubs of 3.5-T2b; it holds `inject(HomeClient)`.
   - `home-page/home-page.ts`: `HomePage`, `app-home-page`, an empty template.
   - `home-visit-card/home-visit-card.ts`: `HomeVisitCard`, `app-home-visit-card`, inputs `visit: HomeVisitResponse` and `today: string` (`yyyy-MM-dd`, the page gives `VISIT_NOW().date`), an empty template.  
   **Reason:** the tests compile and fail on an assertion or on the stub's error, never on a missing name; no route, tab or header change, so no existing test turns red.
2. **Time: B1.** `VISIT_NOW` is fixed at Mon, 11/23/2026, 9:00 AM through `TestBed.overrideComponent(HomePage, { add })`, imported from `features/jobs/visit-now` where it is now (the build moves it and changes the import). `GET /api/home` answers `today: '2026-11-23'`, the same day. "A Visit ends while Home is open": `vi.useFakeTimers()` before Home opens, the first Visit 8:00–10:00 AM (going on), then `now` is set to 10:00 AM and the timers are advanced by 60 minutes; the Visit leaves and "3 of 4" becomes "3 of 3". This holds for a timer at the Visit's end and for a minute check alike.
3. **Opening: C1.**
4. **What the tests look at:** visible text, roles and accessible names, as the 3.3 and 3.5 specs (`jobs.testing.ts`). The card's parts are read as the texts of its leaf elements in order (day, time, purpose, "customer · address", job name), so the build is free in its markup. The page tests run in a host with the real `ScreenHeader` and a router (`/home`, and `/jobs` with the real `JOBS_ROUTES` and a stub `JobService.get`), as `job-page-status.spec.ts`. `CurrentUserService` is a stub with `user`, `loaded` and `timeZoneId` signals, as `jobs-page.spec.ts`. The size change uses a fake `ResizeObserver` (as `sticky-action-bar.spec.ts`) and a window `resize` event, both fired.
5. **Two tests beyond the card's list**, as both are build items of the card: the Job screen opened another way shows "‹ Jobs" (so "‹ Home" is not always shown), and Home reads again when the app comes back to the foreground.

### 4.1 Tests (25)

**`fitCards` (`features/home/fit-cards.spec.ts`, 3)**
- all cards fit (also exactly to the pixel: 3 cards of 100 with gap 8 in 316) → all;
- the next card fits only partly (the same cards in 300) → 2, it isn't counted;
- the first card alone is taller than the space (120 in 50) → 1.

**`HomeService` (`features/home/home.service.spec.ts`, 1)**
- `get()` sends `GET /api/home` and answers with the body.

**Home Visit card (`features/home/home-visit-card/home-visit-card.spec.ts`, 6)**, today Mon, 11/23/2026
- the day label: 11/23 "Today", 11/24 "Tomorrow", 11/25 "Wed, Nov 25" (a loop);
- a Visit dated 11/22, 10:00 PM–1:00 AM, still shown: "Overnight" (BA, 30 Nov);
- the window "8:00 AM–12:00 PM" as one text, and a Visit past midnight "10:00 PM–1:00 AM" as one text with no "next day" anywhere (BA);
- the purpose, "customer name · address" and the job name, in that order after the day and window;
- no address: only the customer name, no "·";
- no › (no chevron icon, no "›"); the whole card is one link or button.

**Home page (`features/home/home-page/home-page.spec.ts`, 14)**
- the header title is "Mon, Nov 23" from `VISIT_NOW`, and the header has no bell;
- nothing is drawn while only `/api/me` or only `/api/home` has answered (a loop over the two orders); then the greeting shows;
- greetings (a loop): name and Jobs → "Here's what's next," and the name; no name → "Here's what's next" alone; no Jobs → "Welcome," and the name; neither → "Welcome" alone;
- "Visits in the next 3 days" with `FIT_CARDS` stubbed to 3: 5 Visits → 3 cards in the server's order with their day labels and "3 of 5"; 3 Visits → "3 of 3" (a loop);
- no Visits, with Jobs: the heading with no count, no card, "No visits in the next 3 days." and "Tap Add job below to plan one.", See all jobs;
- no Jobs: "No jobs yet." and "Tap Add job below to create your first one.", no count, no See all jobs;
- a Visit that ends while Home is open leaves the list and "3 of 4" becomes "3 of 3";
- a tap on a card opens `/jobs/{jobId}`; the Job screen header shows "‹ Home" and the title "Job"; "‹ Home" returns to `/home`;
- the Job screen opened directly (not from Home) shows "‹ Jobs";
- See all jobs opens `/jobs` with no `tab` (the Active tab);
- error (no connection): the header date, "Couldn't load.", "Check your signal and try again." and Try again; no greeting, no heading; Try again reads again and shows Home;
- the count is worked out again on a size change: `FIT_CARDS` now returns 2 → 2 cards and "2 of 5";
- no button or link that creates a Job ("Add job", "New job", "Create") inside Home;
- Home reads again when the app comes back to the foreground (`visibilitychange` to visible).

**Opening (`features/home/home-opening.spec.ts`, 1)**
- signed in, `/` opens `/home`; the bar shows Home, Jobs, Add job, Customers, More, and Home is the current page.

**Pass at once:** none. The `fitCards` and `HomeService` tests fail on the stubs' error; the card and page tests on assertions (empty templates); the opening test on the URL (`/jobs`). Every existing test stays green.

### 4.2 Existing tests the new requirements contradict
Not changed in this task: the requirement changed, so the build (step 3) updates them together with the code.
- `app.routes.spec.ts`: "opens / as the Jobs tab, titled "Jobs", with the tabs Jobs, Customers, then More" (Home first; the tabs become Home, Jobs, Customers, More).
- `layout/provider-shell/provider-routes.spec.ts`: "has the Jobs, Customers and More tabs for now, because Home does not exist and Calendar has left"; "has the Add job button, with no icon, between Jobs and Customers (order 3)" (the orders gain 1); "leaves the Add job button out of the tabs and out of the screens of the router" (the screens gain `home`); "opens the first existing tab: Jobs".
- `layout/provider-shell/provider-shell.spec.ts`: "sends / to the first existing tab, Jobs"; "shows the button Add job between the Jobs and Customers links" (Home comes first).
- `features/jobs/job-page/job-page.spec.ts` (the title "Selected job" becomes "Job", ← "Back" becomes "‹ Jobs"): "reads the Job of the URL once, and the browser title is "Selected job""; "shows ← named "Back" and the title "Selected job", and ← returns to the screen the Job was opened from"; "opened directly, ← opens the Jobs tab"; "while it loads is busy, shows no skeleton for the first 300 ms and a skeleton after, with ←, the title and no **…** or part"; "on no connection and on a 500 says "Couldn't load" with Try again and no part or **…**, and Try again reads again and shows the Job".
- `sign-in-page.spec.ts` uses `firstTabUrl(PROVIDER_ROUTES)` and follows the change without an edit.

**PR size and split.** Measured on 3.5-T2b (21 tests, about +1,070 lines in two PRs), this task is about +1,100 lines, over the 1,000 limit. Two commits, each compiles: **1)** the stubs, `fitCards`, `HomeService` and the card tests (about +400, after this note's commit); **2)** the page and opening tests (about +600). **One PR** for both (developer's decision, 30 Nov): it is only a little over the limit, mostly because of this note, and the description says so; it is split into two stacked PRs only if it goes over about 1,200 lines. It goes up after the layouts PR is approved.

## 5. Risks and impact
1. **CI red by design** until the build: the PRs must not reach a long-lived branch alone.
2. **Based on unmerged branches:** the layouts PR and 3.8-T1 (#327, #329). If the Home contract changes before it is merged, these tests follow.
3. **The page's `VISIT_NOW` override and the token's move:** the build moves `VISIT_NOW` to `shared/`; the specs' import changes with it, what they expect does not.
4. **jsdom has no layout:** real heights, "1 of 5" at 200% text and the vertical card are not testable; `fitCards` is tested pure and stubbed in the page. The look is for the manual check of the build.
5. **The page tests fix some build choices:** `FIT_CARDS`, `HomeService.get`, `HomeVisitCard`'s `visit` and `today` inputs, the "‹ Home" control in the shell header found by its text. The markup inside is free.
6. **Fake timers in one test:** the router and the stubs must settle with `vi.advanceTimersByTimeAsync`; the other tests use real timers.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5 (fake timers), jsdom – 30.1.3; Angular `RouterTestingHarness`, `HttpTestingController`, `TestBed.overrideComponent`.
- NSwag-generated client (`HomeClient.getHome`, `HomeResponse`, `HomeVisitResponse`) – with the Home endpoint of 3.8-T1.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour 15 min, compared with 3.5-T2b (21 tests, stubs and failing tests, about 50 min actual); this task has 25 tests and a new feature folder.

- design note – 15 min;
- stubs, `fitCards`, `HomeService` and card tests – 20 min;
- page and opening tests – 30 min;
- `npm run check`, fixes – 10 min.

## 9. Progress
- **2026-11-30, done** as in section 4, on `task/home-screen-tests-#319` (from `task/home-screen-layouts-#319`, with `origin/task/home-endpoint-api` merged for `HomeClient`, `66a8107`):
  - this note (`bd548d4`);
  - the stubs (`fit-cards.ts` with `FIT_CARDS`, `home.service.ts`, `home-page/`, `home-visit-card/`) and the `fitCards`, `HomeService` and card tests (`f3c1bda`);
  - the page and opening tests, with the change to decision B below (`0fc2501`).
- **Tests: 25 new (33 runs with the `it.each` cases), all red by design.** `fitCards` (4 runs) and `HomeService` (1) fail on the stubs' "not built" error; the card (8), the page (19) and the opening (1) fail on assertions. No compile error; none passes at once. The other 2,491 tests pass; format check, lint and the build pass.
- **Checked that they can pass:** a throwaway card, `fitCards`, `HomeService` and a minimal page made the first commit's 13 runs pass and 17 of the 19 page runs, the timer and the size change included; the other two ("‹ Home" with the title "Job", and "‹ Jobs") wait for the Job screen header of the build. The throwaway code was removed.
- **Changed from the approved note:** `TestBed.overrideProvider(VISIT_NOW, …)` does not reach a standalone component's own `providers` (a throwaway spec read the real clock in Chicago), so the fixed "now" is added to the page with `TestBed.overrideComponent(HomePage, { add: { providers } })` (sections 3 B and 4, item 2). For the build: `VISIT_NOW` is read in `HomePage`, and the card gets `today` as an input.
- **Left for the build (3.8-T2, step 3):** the existing tests of section 4.2, changed with the code.
- **PR size:** about +1,070 lines in one PR (developer's decision), under the 1,200 split line; it goes up after the layouts PR is approved.
- **Actual:** about 15 min (2026-11-30, 18:23–18:36, without the wait for the note's approval); the estimate was 1 h 15 min.
