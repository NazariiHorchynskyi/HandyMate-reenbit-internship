# Design Note: 4.13-T2. Estimates & Invoices screen: the Estimates tab
**Task:** [4.13-T2 Estimates & Invoices screen: the Estimates tab](https://github.com/Reenbit/camp-2026-mmartsinko/issues/419) (Story 4.13: "Estimates list in Estimates & Invoices", #356)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-07

## 1. What this touches
The whole task, in three steps, each its own branch and PR: **(A)** this note, the artboards and the PNGs; **(B)** the stubs and the failing Vitest tests; **(C)** the build. Client only; the data comes from Andriy's `GET /api/estimates` (4.13-T1, PR #455), merged in step B.

- **More** (`features/more`, Story 1.6): two groups, **Work** (Estimates & Invoices, My Items) and **Settings** (Company profile, Tax and time zone, Account). Only `MORE_SECTIONS` changes: My Items moves, one row is added; the row style stays.
- **A new feature `features/estimates-and-invoices/`** at `/more/estimates-and-invoices`, lazy-loaded from `more.routes.ts`: the page with the tabs Estimates and Invoices, the Estimates tab, the card component, `groupEstimates` and `searchEstimates` (pure), and a service over `EstimatesClient.listEstimates`. The Invoices tab is a placeholder until Epic 5.
- **The Estimate screen** (4.6-T2, `features/estimates/estimate-page`): already shows "‹ Estimates" on its own row when it gets the return target `{ label: 'Estimates', url: '/more/estimates-and-invoices' }`. New here: the tab bar shows **More** active when it was opened from the list (left for 4.13 by 4.6-T2's build note, decision 6).
- **Shared:** `counterText` of `shared/customers/customer-search.ts` learns the noun of a search too ("estimates found"); the screen header service gets the active-tab override.

Sources read: the card, the BA's mockups `Story4.13_Mockups_2026.12.01.pdf` (3 pages), Story 4.13, Story 1.6 and UX-DR8 in `epics.md` (7 Dec), 4.13-T1's note and contract, the Jobs list (3.7) and its tabs, the Customers list, My Items, the Estimate screen (4.6-T2), the More page, `screen-state`, `load-error`, the status chip, DESIGN.md and EXPERIENCE.md on `origin/main`, `CLAUDE.md`, `.claude/rules/client.md`.

**Not in scope:** Add estimate from the list (4.14: a stub here), the Invoices tab (Epic 5), the More redesign with an icon per row (Story 1.6).

## 2. Data flow
1. More → **Estimates & Invoices** opens `/more/estimates-and-invoices`: the header "‹ More" and the title "Estimates & Invoices", no bell, the More tab active (the URL is under `/more`). The Estimates tab is open; `?tab=invoices` opens Invoices.
2. The page reads `GET /api/estimates` on every visit: `items` newest first, each with `id`, `number`, `status`, `createdOn` (`yyyy-MM-dd` in the Provider's zone), `total`, `jobId`, `jobTitle`, `customerName`, `address` (null when none).
3. In the browser, with nothing sent: `searchEstimates(items, text)` keeps the Estimates whose Job title and Customer's name together contain every word typed (any order, case and accents ignored, the number not searched); `groupEstimates(found, today)` makes the groups. `today` is `VISIT_NOW().date` (the Provider's zone through `provideVisitNow()`).
4. The search text lives in the URL as `?q=` (`injectUrlSearch`, as Customers and Jobs), so Back from an Estimate brings the list back as it was.
5. A tap on a card opens `/jobs/{jobId}/estimates/{id}` with the return target `{ label: 'Estimates', url: <the list's URL with its ?q=> }`: the Estimate screen shows "‹ Estimates" (stacked row, as `estimate_from_list_360`), the same actions as from the Job, and tells the shell to show More active. "‹ Estimates" goes back to the list.
6. **Add estimate** (pinned, every state): "Coming soon" toast until 4.14.

## 3. Alternatives

### A. The card's URL: the card says `/estimates/{id}`
#### Option A: the existing `/jobs/{jobId}/estimates/{id}` with the return target
- **Pros:**
  - The screen of 4.6-T2 as it is; its Edit, Delete and Save already carry the return target; `jobId` is in the row.
- **Cons:**
  - The URL is under `/jobs`, so the tab bar needs to be told that More is active.
#### Option B: a new `/estimates/{id}` route
- **Cons:**
  - The Estimate screen and the form read `jobId` from the route (Job back, Edit, Save, the history's `backTo`); all of it would change for one URL.
#### Option C: a route under `/more/estimates-and-invoices/…` that loads the same screen
- **Cons:**
  - After Edit → Save the form returns with `backTo(/jobs/…/estimates/{id})`, which no longer matches the entry before, so it opens the `/jobs` URL in its place and loses "‹ Estimates".

### B. More active from the list (layout `estimate_from_list_360`)
#### Option A: the screen header service carries an active-tab override; the Estimate screen sets it to More when its return target is under `/more`; the nav marks that tab instead of the URL's
- **Pros:**
  - The service is already how a screen talks to the shell (title, back, bell); cleared when the screen leaves. About 30 lines and their tests.
- **Cons:**
  - Touches the shell's nav (Story 1.6 code).
#### Option B: leave Jobs active from the list
- **Cons:**
  - Differs from the approved layout, and from the developer's 4 Dec decision.

### C. Search words
#### Option A: every word must be found in "Job title + Customer's name"
- **Pros:**
  - "faucet linda" finds "Kitchen faucet…" for "Linda …" (the card); the shared `fold`.
- **Cons:**
  - A word may match across the two fields ("cleaning ana" in "…cleaning" + "Ana…"): it is still the right card.
#### Option B: the whole text in one field (as Customers and Jobs)
- **Cons:**
  - Fails the card's "both words, any order".

## 4. Chosen approach and why

### 4.1 The layouts (step A)
Whole 360 px screens, 360×800 at scale 1 (taller only when the content is), Chrome headless as 4.6-T2. New artboards in `docs/design/epic4/story13/estimates-tab/project/`, copied from 4.6-T2's `estimate_from_list.html` (header, tab bar with More active, the sticky footer, the chip) and drawn to the built Jobs tabs, Customers search label and counter, and `load-error`; those files stay. Made-up data (US, Austin TX, as the mockups' places, with names of our own). PNGs into `layouts/estimates-list/`:

| PNG | What it shows |
| --- | --- |
| `more_work_360` | More: "Work" (Estimates & Invoices, My Items) and "Settings" (Company profile, Tax and time zone, Account), the built row style, no icons. |
| `estimates_tab_360` | "‹ More" on its own row, "Estimates & Invoices" under it; Estimates (underlined) and Invoices; "Search estimates", the field with the magnifier and "Customer or job"; "6 estimates"; "Today", "Yesterday", "Wed, Nov 25" with their cards; Add estimate pinned above the tab bar. |
| `estimates_search_360` | "duct" → "1 estimate found", one card, ✕ in the field. |
| `estimates_no_match_360` | "gazebo" → "0 estimates found" and "No estimates found for 'gazebo'." |
| `estimates_empty_360` | "0 estimates", "No estimates yet." and "Tap Add estimate to create one." |
| `estimates_loading_360` | the shared skeleton: a counter line and three card shapes. |
| `estimates_error_360` | the shared centred `load-error`: "Couldn't load." / "Check your signal and try again." / Try again. |
| `estimates_large_text_360` | `estimates_tab` at 200% text, the tabs stacked (the 3.7 rule), cards wrapping, taller PNG. |
| `invoices_placeholder_360` | the Invoices tab: "No invoices yet." only, no button, no search, no Add estimate. |

**The card** (mockup 2, Story 4.13): white, radius 16, 1 px border, 16 px padding, 48 px+ tap target, the whole card one link. Line 1: the Job title in bold (wraps) and the total on the right (bold, tabular). Then the Customer's name; the address (hidden when null); "E-0047 · 11/30/2026" (grey) with the status chip on the right of that line; › centred on the right. At 200% text the total moves under the title.

### 4.2 The tests (step B)
Stubs with the final signatures, returning empty or `[]`, so every new test fails on an assertion, never on compile. A stubbed `EstimatesListService` (a `Subject` per read) and `VISIT_NOW` fixed at `2026-11-30 10:00`.

| File | Tests (card §2) |
| --- | --- |
| `estimate-groups.spec.ts` | `groupEstimates`: Today and Yesterday; older → "Wed, Nov 25"; another year keeps the year ("Thu, Dec 31, 2025", from `formatVisitDay`); groups and cards newest first; same day keeps the server's order (number desc). |
| `estimate-groups.spec.ts` | `searchEstimates`: "faucet dana" (both words, any order); "DANA" (case); "Pena" for "Peña" (accents); "E-0047" finds nothing; "" and spaces keep all. |
| `estimate-card.spec.ts` | every part; no address line when null; the status from the shared chip (word and family, all four); the link and its return target. |
| `estimates-page.spec.ts` | the title and "‹ More"; Estimates selected, Invoices shown and its placeholder; the count line ("6 estimates", "1 estimate", "1 estimate found", "3 estimates found", "0 estimates found", no "$" in it); no match; no Estimates; clearing shows all; a tap → `/jobs/{jobId}/estimates/{id}` with "Estimates"; Add estimate in every state and its stub; loading and error with Try again re-reading. |
| `more-page.spec.ts` | (changed) Work then Settings, the rows and their order. |
| `estimate-page.spec.ts` | (added) More active when opened from the list, the Jobs tab when from the Job. |
| `customer-search.spec.ts` | (added) the counter with an estimates noun. |

Stubs: `features/estimates-and-invoices/` (`estimates-and-invoices-page/`, `estimate-card/`, `estimate-groups.ts`, `estimates-list.service.ts`, `estimates-and-invoices.routes.ts`) and the route in `more.routes.ts`.

### 4.3 The build (step C)
1. **Route:** `more.routes.ts` → `estimates-and-invoices`, title "Estimates & Invoices", `loadChildren` of `ESTIMATES_AND_INVOICES_ROUTES` (as My Items).
2. **The page** `EstimatesAndInvoicesPage`: sets "‹ More" to `/more` (worded back with `stacked`, `ScreenHeaderService`), no bell. The tabs: **a small `DocumentTabs` component in the feature** with the look and keyboard rules of the Jobs tabs (3.7), two tabs; `?tab=invoices` in the URL, replacing the entry. The Estimates tab: the label "Search estimates", the field (hint "Customer or job", ✕ to clear), the counter line (`role="status"`), then `app-screen-state` with the groups. Add estimate in `app-sticky-action-bar`.
3. **`EstimateCard`**: inputs `estimate` and `returnUrl`; a `routerLink` with the return target in `state`; `formatCurrency`, `formatDate`, `estimateStatusLook` and `app-status-chip`; `(opened)` writes the pending search, as Jobs.
4. **`groupEstimates(items, today)`** → `{ key: createdOn, title: formatVisitDay(createdOn, today), estimates }[]`, the server's order kept (Map by day; no re-sort, but a stable sort by `createdOn` desc in case). **`searchEstimates(items, text)`**: words of `fold(text)`, each in `fold(jobTitle + ' ' + customerName)`.
5. **The counter:** `counterText(count, searching, ESTIMATE_NOUN, ESTIMATE_NOUN)`: a fourth parameter, the noun of a search (default the Customers' one, so Customers and Archived stay as they are).
6. **More:** `MORE_SECTIONS` = Work (Estimates & Invoices, My Items), Settings (Company profile, Tax and time zone, Account).
7. **More active (B: A),** small and tested. `ScreenHeaderService.setActiveTab(path | null)`, reset by `clear()`; `MainNav` gets an optional `activeTab` input and, while it is set, marks that tab instead of the URL's; the shell passes the service's value in. `EstimatePage` sets `'more'` when its origin URL starts with `/more/`. **Shell files it changes (Story 1.6 code):** `layout/provider-shell/screen-header/screen-header.service.ts`, `layout/provider-shell/main-nav/main-nav.ts` (and `main-nav.spec.ts`), `layout/provider-shell/provider-shell.ts` (the binding). Tests: the nav marks the override and only it; no override → the URL's tab as now; `clear()` resets it; the Estimate screen sets More from the list and nothing from the Job.
8. **Reused:** `fold`, `formatVisitDay`, `formatDate`, `formatCurrency`, `counterText`, `injectUrlSearch`, `VISIT_NOW`/`provideVisitNow`, `screen-state` (centred error, skeleton), `sticky-action-bar`, `status-chip` and `estimate-statuses.ts`, the return target, the toast, the `_list-page.scss` search styles, the Jobs tab and card styles.

### 4.4 Decisions (the prompt of 7 Dec, written here as decided)
1. **Group headings: shown,** "Today", "Yesterday", then "Wed, Nov 25" (Story 4.13 of 7 Dec; the Invoices tab copies them).
2. **More: two groups,** Work (Estimates & Invoices, My Items) and Settings (Company profile, Tax and time zone, Account), UX-DR8; the built row style.
3. **Labels: "Pending" and "Rejected"** from `estimate-statuses.ts` and the shared chip (the BA, 4 Dec).
4. **Quotes: straight,** "No estimates found for 'gazebo'." (the BA, 2 Dec).
5. **The Invoices tab:** "No invoices yet." centred, no icon, no button, no search, no Add estimate (Epic 5 builds it).
6. **The URL: A (Option A)**; **More active: B (Option A)**; **search: C (Option A).**

### 4.5 Differences, with the choice
- **Group headings (mockup 2 none):** shown (decision 1).
- **More icons per row and upper-case "WORK"/"SETTINGS" (mockup 1, UX-DR8 "blue line icon"):** not built; the built row and heading style (Story 1.6's redesign).
- **More title (mockup 1: large left "More"):** the shell header as built.
- **Quotes (card: ‘gazebo’, mockup 5 curly):** straight (decision 4).
- **Labels (card's Open 3):** Pending, Rejected (decision 3).
- **Card URL (card: `/estimates/{id}`):** `/jobs/{jobId}/estimates/{id}` with the return target "Estimates" (A; the developer, 7 Dec). Reason: the Estimate screen and its edit form read `jobId` from the route for the Job back, Edit, Save and the history's `backTo`; a new URL would change all of them, and a route under `/more` would lose "‹ Estimates" after Edit → Save.
- **"‹ Estimates" header (mockup 3: one row with the title):** two rows, as the approved `estimate_from_list_360` (4.6-T2).
- **The list's header (mockups 2, 4–6: "‹ More" and a smaller title on one row):** "‹ More" on its own row and "Estimates & Invoices" (22 px bold) under it, the shell's `stacked` back: centred between two equal sides the 22 px title (about 205 px) leaves "‹ More" about 53 px, so it would be cut (the 4.1-T2 and 4.6-T2 rule).
- **200% text (`estimates_large_text`):** the card's text column is about 150 px wide, so a word longer than that ("replacement") breaks inside, as on the built Jobs cards; the number and the date wrap at " · "; the shared tab bar breaks its labels as in the approved `home_large_text` (3.8-T2). The PNG shows the first three cards.
- **Mockup 3, no tab bar:** the tab bar with More active, as `estimate_from_list_360`.
- **Empty and no-match (mockups 5, 6: text only):** the shared empty state's look, centred, but **no icon** and no "Check the spelling." (EXPERIENCE.md "Search with no match", BA decisions of 1 and 2 Dec 2026: no icon above the line, no hint under it; mockups 5 and 6 agree). The built Jobs tab's no-match still has both; not changed here.
- **Search field (mockup: label "Search estimates" visible):** visible, as Customers (Jobs hides its label).
- **The year:** a card older than this year has the year in its heading ("Thu, Dec 31, 2025", `formatVisitDay`); the story's example has none for this year.
- **Names (card: "Linda Brown", "García"; mockups: several):** our own made-up names in the layouts and tests ("Dana Pryor", "Rosa Peña" and others); the card's examples become the same checks.
- **Invoices tab (Story 1.6: an undelivered screen isn't shown):** shown, with "No invoices yet." and nothing else: Story 4.13's acceptance criteria and the card ask for two tabs, which wins over Story 1.6's general rule (the developer, 7 Dec).

## 5. Risks and impact
1. **Other people's code:** More (`MORE_SECTIONS` and its spec only), the shell nav, the shell and the header service (one optional override; files in 4.3 item 7), `counterText` (one optional parameter, defaults keep Customers and Archived as they are), the Estimate screen (one line). Every current test must stay green.
2. **The endpoint merge:** step B merges `feature/4.13` (or `task/estimates-list-endpoint`); a conflict stops the task.
3. **Dates:** `createdOn` is the Provider's day from the server and `today` comes from the Provider's zone; until `GET /api/me` answers the browser's zone is used, so "Today" can be off by one at midnight for a moment.
4. **Size of the answer:** no paging (4.13-T1); search and grouping in the browser, as Customers and Jobs.
5. **Personal data:** names and addresses are only shown, never logged; the list is the signed-in Provider's only (4.13-T1's isolation).
6. **Large text:** the tabs stack at 125% or more (the 3.7 rule); the card's total wraps under the title.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2, SCSS.
- Vitest – 5.0.5, jsdom – 30.1.3.
- NSwag – 14.7.1 (the client from 4.13-T1, merged as is).
- Google Chrome headless for the PNGs.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
About 2.5 h (the developer, 7 Dec, from 4.6-T2's actual times below).

- layouts – about 35 min;
- failing tests – about 30 min;
- build – about 45 min;
- checks, screenshots and reviews – about 40 min.

Comparison with 4.6-T2, the closest task (same three steps), and the PR sizes (limit 1,000 lines a PR):

| Step | 4.6-T2 actual | 4.6-T2 PR | This task (lines, my guess) |
| --- | --- | --- | --- |
| A. Note, layouts | about 35 min (9 screens) | +81 (artboards one line each) and the note +150 | 9 screens, note about 180: **about +300** |
| B. Failing tests | 5 min writing, after the reading | +825/−5 | 3 new spec files and 4 changed: **about +650** |
| C. Build | about 35 min, then QA about 30 min | +994/−81 | page 250, card 120, functions 60, tabs 80, service and routes 40, shell 40, More 10, styles about 200, spec and progress 150: **about +950** |

Step C is the one at risk of the 1,000-line limit; if it goes over, the styles of the tabs reuse `job-tabs.scss` through a shared partial instead of a copy.

## 9. Progress
### 4.13-T2, steps A and B (layouts, failing tests)
- **2026-12-07, done.** A: this note, 9 artboards and 9 PNGs in `layouts/estimates-list/` (`1934f5d0`, about 16:10–16:26 with both stops). B: stubs and 43 failing tests, 3,212 passing (`154a099d`, 16:26–16:33), on top of the merged 4.13-T1 endpoint (`0a2b66a9`).

### 4.13-T2, step C (build)
- **2026-12-07, done** as in section 4, on `task/estimates-tab-build-#419` (from `154a099d`), with `bmad-build` (spec `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`), then `bmad-review`.
- **Tests:** the tests of `154a099d` pass with no change to what they expect; 2 new `it`s from the review (✕ "Clear search"; the tab panel tied to the tabs). `npm run check` passes: 172 files, **3,269 tests** (the three style budget warnings were there before). Server: `dotnet build -c Release` 0 warnings, `dotnet test` 2,638 passed, 11 skipped as before; `openapi.json` had only line-ending changes and was restored.
- **Built differently from section 4.3:**
  - item 7: `MainNav` reads `ScreenHeaderService.activeTab` itself; `provider-shell.ts` is unchanged (the frozen `main-nav.spec.ts` sets the service on a bare `MainNav`). The nav keeps two link branches with one shared body, because the frozen "follows the navigation" test needs `routerLinkActive`.
  - The page reads the Estimates with a plain subscription, not `rxResource`: a loading resource keeps the app unstable, and the More test that opens this screen waits for stability (as My Items).
  - The Estimate screen marks More only for a return target under `/more/estimates-and-invoices` (review).
- **Deferred** (`deferred-work.md`): the copied tabs and list styles; a modified click on a card; the two writers of `active` in the nav; a read on every visit; the smaller list points from the review.
- **Manual check** on the local stack (`api` and `web` rebuilt), one throwaway account with made-up data, 360 px, normal and 200% text: the tab with cards, search "duct", no match "gazebo", empty, Invoices, More, and the Estimate opened from the list ("‹ Estimates", More marked). They match the PNGs, apart from the Differences of 4.5 (the shared stacked header's spacing) and one more: at 200% text the Estimate screen's worded back reads "‹ Estim…" (the shared back header truncates; 4.6-T2's screen, not this task).
- **PR size** against `task/estimates-tab-tests-#419`: 21 files, +1,132 / −42 with this section; code and tests +971 / −36, the spec, this note, `deferred-work.md` and the rules file the rest. Over the 1,000 limit (see the summary to the developer).
- **Actual:** about 1 h 5 min by the clock (16:10–17:15) for all three steps; the estimate was 2.5 h. Step C took about 40 min, 15 of them lost on the screenshot script (the reset-mail limit on the throwaway account).
