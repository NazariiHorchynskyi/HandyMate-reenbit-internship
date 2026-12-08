# Design Note: 3.8-T2. Build: Home screen, upcoming visits
**Task:** [3.8-T2 Home screen: upcoming visits](https://github.com/Reenbit/camp-2026-mmartsinko/issues/319) (Story 3.8: "Home: upcoming visits")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-30

## 1. What this touches
**Client only**, step 3 of 3 of the card (layouts, failing tests, then the build): the code that makes the 25 failing tests of `design-note-home-screen-tests.md` pass and matches `layouts/home/` (`design-note-home-screen-layouts.md`), on the Home endpoint of 3.8-T1 (`GET /api/home`, `HomeClient`). Branch `task/home-screen-build-#319` from `task/home-screen-tests-#319`; `origin/feature/3.8-home-upcoming-visits` is already in it (the merge was "Already up to date").

**BA decisions of 30 Nov win over the card:** no next-day mark ("10:00 PM–1:00 AM" on one line), and the day label **"Overnight"** for a Visit dated yesterday that is still going on.

**New:** `features/home/` built (`HomePage`, `HomeVisitCard`, `fitCards`, `HomeService`, `home.routes.ts`).  
**Shared code changed, only what Home needs:**
- `layout/provider-shell/provider-routes.ts`: the Home tab (`/home`, order 1), so `firstTabUrl` and the after-sign-in and after-onboarding redirects (both go to `/`) open Home;
- `main-nav/main-nav.scss`: the five bar items sized to their labels;
- `screen-header/`: a worded back ("‹ Home", "‹ Jobs") with a centred title, given by the screen through `ScreenHeaderService`; the default ← Back and the bell are unchanged for every other screen;
- `features/jobs/`: the Job screen's route title "Selected job" → "Job", and the page gives the header its back word; `visit-now.ts` moves to `shared/time/visit-now.ts`;
- `shared/formatting/date.ts`: `formatWeekdayDate` ("Mon, Nov 23"), taken out of `formatVisitDay`; `shared/ui/icon`: a `home` icon.

**Not in this task:** the Paid card (3.8-T3), a calendar, profit; the bar labels breaking at 200% text (a separate `main-nav` bug); the server.

## 2. Data flow
1. After sign-in (or onboarding) the app goes to `/`, which redirects to the first tab, now `/home`. Home is active in the bar: Home, Jobs, Add job, Customers, More.
2. `HomePage` sets the header: the title is today from `VISIT_NOW` as "Mon, Nov 23", no bell. It reads `GET /api/home` (`HomeService.get`) and waits for `CurrentUserService.loaded` (`GET /api/me`, the time zone of `VISIT_NOW`). Until both have answered the page draws nothing; a failed read draws "Couldn't load." with Try again.
3. The Visits that are not over by `VISIT_NOW` are kept; the greeting comes from `hasJobs` and `businessName`. Each Visit is a `HomeVisitCard` with `today = VISIT_NOW().date`.
4. The page draws all the kept cards once, measures the free height and the card heights, calls `FIT_CARDS`, and keeps the first N cards with "N of M". A size change (width, height, text size) measures again.
5. A timer at the next Visit end (or midnight) refreshes "now": an ended Visit leaves, the count is worked out again, the day labels follow the date.
6. When the app comes back to the foreground, Home reads `GET /api/home` again.
7. A card opens `/jobs/{jobId}` with the router state `{ from: 'home' }`, which the router keeps in `history.state`; the Job screen shows "‹ Home" (back through the history, or `/home`) and the title "Job", also after a browser reload. Opened any other way (the Jobs list, a new tab, a bookmark) it shows "‹ Jobs". See all jobs opens `/jobs`.

## 3. Alternatives

### A. How the Job screen knows it was opened from Home
#### Option A1: router state `{ from: 'home' }` on the navigation, read by `JobPage` from the current navigation, else from `history.state` (`Location.getState()`)
- **Pros:**
  - The URL stays `/jobs/{id}`; the router keeps the state in `history.state`, and the browser keeps that on Back/Forward and on a reload, so "‹ Home" survives a reload of the Job screen (developer's requirement, 30 Nov).
- **Cons:**
  - A link copied from the address bar opens with "‹ Jobs" (right: it was not opened from Home).
#### Option A2: a query parameter `?from=home`
- **Pros:**
  - Visible and simple.
- **Cons:**
  - Changes the Job URL and the tests' expected `/jobs/job-2`.

### B. How the header shows "‹ Home" and "‹ Jobs"
#### Option B1: `ScreenHeaderService.setBack({ label, url })`: the screen gives the word and the fallback URL; the header draws chevron + word (accessible name "Back to Home") and centres the title
- **Pros:**
  - The same pattern as `setMenu` and `setBell`; the other screens keep ← Back exactly as now (`screen-header.spec.ts` unchanged).
- **Cons:**
  - A second look of Back in the app (the layouts note already records it).
#### Option B2: the header always shows the tab's word ("‹ Jobs", "‹ More", "‹ Customers")
- **Cons:**
  - Changes every screen below a tab and their tests, beyond this task.

### C. The Home Visit card: a button or a link
#### Option C1: one `<button>` with an `opened` output; the page navigates with the state
- **Pros:**
  - The card spec has no router; the card stays presentational; the page owns the state of A1.
- **Cons:**
  - Not a real link (no "open in new tab"); the Visit card of 3.3 is a button too.
#### Option C2: an `<a routerLink [state]>`
- **Cons:**
  - Needs a router in the card spec, which has none (and the spec must not change).

### D. Fitting the cards
#### Option D1: two passes: draw all kept cards in a card area that takes the free height (`flex: 1 1 0`, `min-height: 0`, hidden until measured), measure, then keep N cards and let the area grow with them
- **Pros:**
  - Real heights of the real cards (fonts, wrapping, 200% text); the free height is the layout's own, from the heading to the bottom, minus See all jobs and its gap.
- **Cons:**
  - One extra render on each measure; the area is hidden for that frame.
#### Option D2: a hidden measuring copy of all cards
- **Cons:**
  - The page tests count every `app-home-visit-card`, so a hidden copy would be counted.

**Measured again on:** a `ResizeObserver` on the greeting and heading block (its size changes with the width and the text size, not with the cards, so there is no loop) and `window` `resize` (height only: rotation, the address bar); a change of the kept Visits. No `ResizeObserver` (jsdom) → only `resize`.

### E. The Provider's "now" (`visit-now.ts`)
#### Option E1: move it to `shared/time/visit-now.ts`, keeping the names `VISIT_NOW`, `VisitNow`, `nowIn`, `provideVisitNow`
- **Pros:**
  - Home and Jobs both use it, and features must not import from each other (`client.md`); only import paths change in the specs (12 files), no expectation.
- **Cons:**
  - `shared/` then injects `CurrentUserService` (`auth/`), allowed by the dependency rule (`shared/` → `auth/`), like the `shared/customers/` services use `api/`.
#### Option E2: rename it to `PROVIDER_NOW` too
- **Cons:**
  - The same move plus renaming in about 40 places, for no behaviour change.

### F. Ended Visits
#### Option F1: one `setTimeout` to the earliest end among the kept Visits (or the next midnight, whichever is first), from `VISIT_NOW`; on fire, "now" is read again and the timer re-armed; cleared on destroy and when the data is read again
- **Pros:**
  - Nothing runs between ends; the midnight stop keeps "Today"/"Tomorrow" right when Home stays open overnight.
- **Cons:**
  - `VISIT_NOW` has minutes only, so a Visit leaves up to a minute after its end (never before).
#### Option F2: a check every minute
- **Cons:**
  - Runs all day for nothing.

## 4. Chosen approach and why
1. **Routing and the tabs.** `PROVIDER_ROUTES` gets `{ path: 'home', title: 'Home', data: { tab: { label: 'Home', icon: 'home', order: 1 } }, loadChildren: HOME_ROUTES }` first (the orders 2–5 of Jobs, Add job, Customers, More stay: they were numbered for Home). `firstTabUrl` then gives `/home`; `AFTER_SIGN_IN_PATH` and `AFTER_ONBOARDING_PATH` are `/`, so both land on Home with no change. **Existing tests updated (section 4.2 of the tests note):** `app.routes.spec.ts` ("opens / as the Home tab… Home, Jobs, Customers, More", title "Home"); `provider-routes.spec.ts` (tabs Home, Jobs, Customers, More with orders 1, 2, 4, 5; items Home, Jobs, Add job, Customers, More; screens `home`, `jobs`, `customers`, `more`; first tab `/home`); `provider-shell.spec.ts` ("sends / to the first existing tab, Home"; "Add job between the Jobs and Customers links" with Home first). **Also updated (developer's OK, 30 Nov):** `provider-shell.spec.ts` "shows the navigation with the Jobs, Customers and More tabs, More active, on /more" gains Home. **Rule:** an existing test that fails **only** because of the new Home tab, the tab order, the redirect to Home, or the Job screen's title and back link is updated and listed in the summary; for any other reason the build stops and asks.  
   **Reason:** the card; the shell already picks the first tab by order.
2. **The header: B1 and A1.** Home: `header.set(date, null)` and `setBell(false)`, cleared when Home is left; the date is `formatWeekdayDate(VISIT_NOW().date)`, shown in every state. Job screen: route title "Job" (browser title too); `JobPage` reads the flag once: from `router.currentNavigation()?.extras.state` (a tap on Home: the browser entry may not be written yet), else from `Location.getState()` (a reload, Back or Forward) and calls `setBack({ label: 'Home', url: '/home' })` or `{ label: 'Jobs', url: '/jobs' }`; the header's back runs `AppHistoryService.back(url)` (history, else the URL). **Job screen tests updated (4.2, `job-page.spec.ts`):** browser title "Job"; "‹ Jobs" (found by its text "Jobs") with the title "Job" returns to the screen it was opened from; opened directly, "‹ Jobs" opens `/jobs`; the loading and error tests expect "‹ Jobs" and "Job". `back()` there finds the control by the visible word instead of the name "Back". **One new test** in `job-page.spec.ts`: a reload is modelled as a direct navigation to the Job whose history entry already holds `{ from: 'home' }` → "‹ Home".  
   **Reason:** keeps the URL and the 3.8 tests; changes only the Job screen's header.
3. **The Provider's "now": E1.** `VISIT_NOW` is read in `HomePage` (its own `provideVisitNow()`), the card gets `today` as an input (the deviation recorded in the tests note).
4. **The Home Visit card: C1.** One button: left the day label (blue) and `formatTimeRange(start, end)` on one line ("10:00 PM–1:00 AM", no mark), a 1 px line, right the purpose (wraps), "customer · address" or the name alone (wraps), the job name (one line, "…"). The label is `formatVisitDay(date, today)`, with "Yesterday" shown as **"Overnight"** (Home keeps only Visits that are not over, so a Visit dated yesterday is one past midnight). No ›. At large text the card stacks (layouts B1) by a container query: below about 300 px of card width the day and time go on top with a horizontal line.
5. **Fitting the cards: D1**, with the gap read from the list's CSS (8 px). `fitCards` (pure): adds the cards from the first while the sum with the gaps is ≤ the free height; at least 1. At 200% text it gives "1 of 5" and the page scrolls, as in `home_large_text`.
6. **Ended Visits: F1**, cleared through `DestroyRef`.
7. **Reload on foreground:** a `visibilitychange` listener (`visible` → `rxResource.reload()`), removed on destroy. A reload keeps the cards on screen until the answer.
8. **The bottom bar:** `main-nav` from five equal columns to items as wide as their words, spread over the bar (`grid-auto-columns: auto`, `justify-content: space-around`), so "Customers" and Add job fit at normal text; the rail from 1024 px is unchanged. The 200% label breaking stays (known `main-nav` bug).
9. **States, as the layouts:** the greeting ("Here's what's next," / "Welcome," + the name, or the first words alone). **The business name wraps to at most 2 lines, then ends with "…"** (BA decision, 30 Nov, after the Story's one line), kept as one rule in one place (the `.business-name` style of the Home page); `home_long_name` still shows one line until the developer updates the layouts. Then "Visits in the next 3 days" with "N of M" only when there is a Visit, the two empty texts, See all jobs only with Jobs, and the error (C1 of the layouts: centred texts and a secondary Try again; only the date in the header).
10. **How to check it by hand:** `docker compose up --build` (staging is down until 1 Dec), web `http://localhost:4200`; you sign in as a Provider with Active Jobs and Visits today, tomorrow and the day after (one 10:00 PM–1:00 AM). In Chrome device mode at 360 × 800 and at 200% text (Chrome font size "Very large" / zoom), compared with the PNGs of `layouts/home/`; then a card → "‹ Home" → Home. Screenshots stay in my scratch folder.
11. **Commits (each compiles, ending "(3.8-T2)"):** (1) the shell: `visit-now` move, the `home` icon, the Home tab and route, the bar, the header back and the Job screen, with the updated tests; (2) the Home page: `fitCards`, `HomeService`, the card and the page.

## 5. Risks and impact
1. **Shared header and Job screen (Andriy's code):** the default ← Back, the bell, `setMenu` stay; only the Job screen gets the worded back. The 3.4 layouts still show ← and "Selected job" (recorded in the layouts note).
2. **First tab changes for every user:** `/` and both redirects go to Home; an old bookmark of `/jobs` still works.
3. **Measuring in a real browser only:** jsdom has no layout, so the two-pass fitting, the stacked card and 200% text are checked by hand; the hidden frame could flicker on a slow phone.
4. **"Now" from the browser until `/api/me` answers:** Home waits for `loaded`, so the labels use the Provider's zone; if `/api/me` fails the browser's zone is used (as on the Job screen).
5. **Timer precision:** a Visit leaves up to a minute after its end; a phone asleep delays the timer, and the foreground reload covers it.
6. **PR size:** this build is about +1,000 lines (below); with the tests branch not yet merged, a PR from this branch to the feature branch would also show the tests' +1,070.

## 6. Technologies
- Angular – 22.2.4 (signals, `rxResource`, `afterNextRender`, `Router.currentNavigation`), TypeScript – 6.0.3, RxJS – 7.8.2.
- SCSS with the design tokens; CSS container queries for the stacked card.
- Browser APIs: `ResizeObserver`, `visibilitychange`, `setTimeout`.
- Vitest – 5.0.5, jsdom – 30.1.3 (the existing tests).
- NSwag-generated `HomeClient.getHome` – the Home endpoint of 3.8-T1.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
Your call; comparison from earlier build tasks: Choose customer build (3.2) about 1 h 10 min actual (est. 2 h), Job status chips build (3.5) about 55 min (est. 1.5 h); this one is bigger (a new screen, a card, shell changes, measuring) → about **2 h** suggested.

- this note – 20 min;
- the shell commit (route, bar, header, Job screen, `visit-now` move, updated tests) – 30 min;
- the Home page commit (`fitCards`, service, card, page, styles) – 40 min;
- checks, reviews, manual check with screenshots – 30 min.

**PR size:** about +1,000 lines: the shell about +300 (with the updated tests and this note), the Home page about +700. Over the 1,000 limit only a little; if it goes over about 1,200, two stacked PRs: (1) the shell commit, (2) the Home page.

## 9. Progress
- **2026-11-30, built** as in section 4, on `task/home-screen-build-#319`, with the `bmad-build` spec `_bmad-output/implementation-artifacts/spec-3-8-t2-home-screen.md`:
  - this note (`e56317e`);
  - the shell: the Home tab, the bar, the header's worded back, the Job screen "Job" with "‹ Home"/"‹ Jobs", `VISIT_NOW` moved to `shared/time/`, the `home` icon and `formatWeekdayDate`, with the updated tests (`4f61c62`);
  - the Home page, the Home Visit card, `fitCards` and `HomeService`, with new tests (`22693b4`).
- **Tests:** 2,539 pass (135 files); all 33 runs of the 25 tests of 3.8-T2 pass with no change to what they expect (only the `visit-now` import path and stale "red by design" comments changed). New: 10 Home page tests, 4 Job screen tests (reload, "‹ Jobs" always to `/jobs`, an imperative navigation, browser Back), 2 header tests. `npm run check` and `npm audit --omit=dev` pass.
- **Existing tests updated** (only because of the Home tab, the order, the redirect or the Job screen header): `app.routes.spec.ts` (Home first, also answers `/api/home`), `provider-routes.spec.ts` (4 tests), `provider-shell.spec.ts` ("sends / to … Home", "Add job between …", "… More active, on /more", "on /customers … the third tab active"), `job-page.spec.ts` (title "Job", "‹ Jobs", the reload test), `icon.spec.ts` (`home` in the list). `visit-now.spec.ts` was split: its two Visit sheet tests moved unchanged to `features/jobs/visit-sheet/visit-sheet-now.spec.ts`, so `shared/` imports no feature.
- **Changed from this note:**
  - The business name wraps to at most 2 lines, then "…" (BA, 30 Nov), in `.business-name`; `home_long_name` is not redrawn here.
  - "‹ Jobs" always opens `/jobs` (developer decision after review, 30 Nov); "‹ Home" goes back through the history, else `/home`.
  - The page reads with `firstValueFrom` and a state signal, not `rxResource`: a pending `rxResource` keeps the app unstable and the "draws nothing until both answered" tests could not settle.
  - The worded back keeps the app unstable (`PendingTasks`) until its navigation ends.
  - The page also reads `/api/home` again at midnight. A failed foreground read keeps the cards. Only a width change of the window re-measures (not the address bar). The timer re-arms at most every 60 minutes (daylight saving). Bar items are at least 48 px.
- **Reviews:** the `bmad-build` review (24 findings) and `bmad-review` (adversarial, edge case, verification gap) were fixed within scope. Deferred in `deferred-work.md`: an older test stub with a person's first name in `app.routes.spec.ts`, and "‹ Home" after a browser Back onto a Job reached from another tab.
- **Manual check:** not done in this session (no browser tools); the developer checks at 360 × 800 and 200% text against `layouts/home/`.
- **PR size:** about +1,700 lines with this note, over 1,200, so two stacked PRs: (1) this note and the shell commit, about +600 / −130 (with +260 of tests); (2) the Home page commit, about +1,080 / −30 (with +220 of tests; the page and card styles are about 270).
- **Actual:** about 1 h 10 min (2026-11-30, about 18:40–19:50), including the three stops and both reviews, without the manual check; the estimate was 2 h.

## 10. BUG-011 (#385)
**The bug** (QA, 2 Dec 2026): Add job is not in the middle of the bottom bar. With decision 8 each item was as wide as its words, spread with `space-around`, so the short Home and Jobs stood closer together than Customers and More, and Add job was 32 px left of the middle at every width (on 390 px: 138 px from the left edge, 170 px from the right). DESIGN.md › Tab bar and Story 3.1 AC1 say Add job is in the middle of the bar. At 200% text the bar also made the page 480 px wide (QA report 4.1-T2, O1): each item kept at least the 48 px tap target in `rem`, 96 px at a 32 px font.

**What changes in decision 8** (`main-nav.scss`, the bar only; the rail from 1024 px is unchanged):
- Five fixed columns: `repeat(2, minmax(0, 1fr)) fit-content(calc(100% - 17rem)) minmax(0, 1.25fr) minmax(0, 0.75fr)`. The left half (Home, Jobs) and the right half (Customers, More) are 2fr each with no minimum, so they are always equal and Add job is always in the middle.
- **Not four equal tab columns:** those would need about 414 px to keep "Customers" (83 px with its padding) whole; it broke mid-word at 320, 360 and 390 px when measured. The developer chose equal halves instead (2 Dec): Home and Jobs equal, Customers 1.25fr and More 0.75fr.
- Add job takes its one-line width until each half would be under 8.5rem (what "Customers" needs at 1.25fr); at 320 px its label wraps between its words ("Add / job"), never inside one. Its `min-width: min(100%, 84px)` is gone: it made the pill 48 px wide at large text and cut its label.
- The bar clips what is wider than it (`overflow-x: clip`), so a large-text icon never widens the page.

**Measured** in Chrome (device emulation, the local stack), on Jobs, Home and More (the same on all three). Left and right gap are from each screen edge to Add job; "page" is the page's scroll width.

| Width × text | Left gap | Right gap | Labels | Page |
| --- | --- | --- | --- | --- |
| 320 × normal | 133 | 133 | one line and whole; "Add / job" on two lines | 320 |
| 360 × normal | 139.1 | 139.1 | one line, whole | 360 |
| 390 × normal | 154.1 | 154.1 | one line, whole | 390 |
| 430 × normal | 174.1 | 174.1 | one line, whole | 430 |
| 320 × 200% | 106 | 106 | tab labels break mid-word (known bug); "Add / job" whole | 320 |
| 360 × 200% | 126 | 126 | the same | 360 |
| 390 × 200% | 141 | 141 | the same | 390 |
| 430 × 200% | 161 | 161 | the same | 430 |
| 1024 × normal and 200% | the rail, unchanged | | | no wider than the window |

Before the fix (Jobs): 390 × normal 138 / 170; 320–430 × 200% the page was 480 px wide. Every tap target at normal text is at least 48 px wide (More 50 px at 320, Add job 54 × 53 px at 320) and 63 px high. At 200% the bar is still too short for its wrapped labels and the More icon is cut by a few pixels at 320 px: the known `main-nav` large-text bug, not this one.

**Tests:** `npm run check` passes (146 files, 2,770 tests) with no test changed; jsdom can't measure layout, so the table above is the check.
