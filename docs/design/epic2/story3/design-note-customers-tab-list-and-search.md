# Design Note: 2.3-T4. Build the Customers tab, list and search
**Task:** [2.3-T4 Build the Customers tab, list and search](https://github.com/Reenbit/camp-2026-mmartsinko/issues/121) (Story 2.3: "Delete a Customer", which becomes Archive and Restore; the task was 2.2-T3 of Story 2.2 "Customer list and search")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-17  
**Progress:** built, with one open finding. Built: the search rules (`customer-search.ts`), the page with the list A–Z, the counter, the rows, the loading, empty and error states with **Try again** and **Refresh**, `?q=` written 300 ms after the last key and before a row tap, the tab link clearing the search, no match with **Add 'Greg'** and `initialName` in the form, the `search`, `refresh` and `plus` icons. Two files outside the list in section 1, with Roman's OK: `provider-shell.spec.ts` (the shell tests answer the list request; the routing test at 360 and 1024 px) and the comment in `customers.routes.ts`. Checks on 2026-11-18: `npm run check` (format, lint, tests, build; the only budget warning is the old one of `company-profile-form.scss`). Manual check by Roman on the local Docker stack at 360 and 1024 px: passed for the empty state, the list A–Z, the counter, a row to the card and Back, search by name and by the second phone, no match with Add and Cancel without Discard, `?q=` kept after Back, the tab link clearing it, the error state with **Try again** and **Refresh**.  
**Open finding:** at 360 × 740 px, for a new Provider with the "Confirm your email to send documents." banner (the Provider who sees the empty state), "Add your first customer." is under the sticky **New customer** bar and needs a scroll. Most of the space is the 96 px above the icon in the shared `screen-state.scss` (`.empty`, `calc(var(--spacing-7) * 2)`); the Customers page can give back at most about 32 px. Proposed fix, to agree with the team because Jobs uses the same empty state: 96 → 48 px (`var(--spacing-7)`) in the shared component. Not changed in this task.

## 1. What this touches
**Client only.** The temporary Customers page of 2.1-T3 (only **New customer**) becomes the real Customers tab: the list of the Provider's Customers from `GET /api/customers` (PR #136), the search in the browser, the counter, a row that opens the card, the sticky **New customer** bar, the no-match state with **Add 'Greg' as a new customer**, and the empty, loading and error states. The look is Nazarii's agreed design (2.2-T1, `layouts/customers/` on `feature/2.2-customer-list`).

- **Customers page** (`features/customers/customers-page/`): rewritten from the placeholder. It keeps what the placeholder does (**New customer** opens the form sheet, a saved Customer opens its card) and adds the list.
- **Search rules** (`features/customers/customer-search.ts`, new): pure functions for matching, the meta line and the counter text.
- **Customer form** (`customer-form.ts`): one new input, `initialName`, for the no-match button.
- **Icons** (`shared/ui/icon/`): `search`, `plus` and `refresh` are added.
- **The tab itself** (Customers in the tab bar and the nav rail, route `/customers`, Jobs stays first) already exists from 1.6-T1 and 2.1-T3. This task only tests it.

**Not in this task:** the **Archived (N)** link and everything archived (it needs `archivedCount` from 2.3-T5 and the Archived screen from 2.3-T3). The link goes on the right of the counter row, as in `customers_list_360.png`; this task leaves that place empty. No paging, no Customer picker, no server change.

## 2. Data flow
1. **Opening the tab.** The page reads `q` from the URL (`/customers?q=Greg`; none from the tab bar) into the `query` signal and loads `GET /api/customers` with `rxResource`, as the card does. The answer is `{ items: [{ id, name, phones[], firstAddress }] }`, already A–Z. Every visit loads the list again; nothing is cached between visits.
2. **States** (the shared `app-screen-state`, `screenStateOf`):
   - **Loading:** nothing for 300 ms, then the search field stays and skeleton rows show under it (`customers_list_loading_360.png`).
   - **Error:** the counter row shows **Refresh** (with the `refresh` icon), and under it the danger banner "Couldn't load. Check your signal and try again." with **Try again** (`customers_list_error_360.png`, the text is the existing `CUSTOMER_LOAD_ERROR_MESSAGE`). Both reload the list.
   - **Empty** (no Customers at all, whatever is typed): the `customers` icon, **"No customers yet"** and "Add your first customer." (`customers_list_emty_360.png`), the counter "0 customers".
   - **Content:** the counter and the rows.
3. **Search, as the Provider types** (no request to the server):
   - The text is trimmed. Empty text shows every row.
   - **Name:** the name contains the text, ignoring case and accents (both sides go through `normalize('NFD')` without the combining marks, then lower case).
   - **Phone:** only when the text has a digit and no letter. Its digits (spaces, dashes and brackets dropped) are found anywhere in any phone. So "22" and "(555) 010-22" search phones, "Lin" searches names only.
   - A row matches when its name or one of its phones matches. The order stays A–Z.
4. **The row** (`customers_list_360.png`, at least 64 px, a link to `/customers/{id}` with a chevron): the name in body-strong, and the meta line:
   - the first phone that matched the search, formatted with `formatPhone`;
   - else the first phone;
   - else `firstAddress`;
   - else no meta line.
5. **The counter** (left of the counter row, `role="status"` so a screen reader hears it): with no search "9 customers" / "1 customer" / "0 customers"; while searching "2 customers found" / "1 customer found" / "0 customers found".
6. **The URL.** The filter follows each key at once. The text goes into the URL as `?q=` (`replaceUrl`, so no history entry per letter) 300 ms after the last key; an empty search removes `q`. Tapping a row first writes a pending `q`, so ← Back from the card (history back) returns to `/customers?q=Greg`. The page is built again, loads the list again and shows the same filtered rows. The Customers tab in the tab bar opens `/customers` with no search.
7. **No match** (`customers_list_no_findings_360.png`): **"No one called 'Greg'."** and the secondary button **+ Add 'Greg' as a new customer**, with the text as typed (trimmed). The button opens the New customer sheet with `initialName` = "Greg". The pre-filled form counts as unchanged, so Cancel closes it without the Discard question. Save opens the new card, as **New customer** does.
8. **New customer** in the sticky action bar opens the empty sheet, in every state.

## 3. Alternatives

### Keeping the search after ← Back from the card

#### Option A: don't keep it
- **Pros:**
  - Nothing to build.
- **Cons:**
  - Against the agreed design ("Back from the card keeps the search and the scroll"). The Provider who searched "Greg", opened the wrong Greg and went back must type again.

#### Option B: the text in the URL, `?q=`
- **Pros:**
  - ← Back is history back, so the URL brings the text back with no state to keep. It survives a reload and is cleared by the tab bar link.
  - About 0.5 h with its tests.
- **Cons:**
  - The search text is in the browser history. It is a name or a part of a phone, on the Provider's own device.

#### Option C: a root service that remembers the last text
- **Cons:**
  - The tab bar would also bring back an old search, and a reload would lose it.

### Keeping the scroll after ← Back

#### Option A: keep it
- **Cons:**
  - The router has no scroll restoration today. The page is built again on Back and its rows arrive after an async load, so turning on Angular's `withInMemoryScrolling` alone restores the position before the rows exist. It needs the rows cached between page instances and restoration turned on for the whole app, which changes how every other screen opens. About 1.5–2 h with tests and a check of the other screens.

#### Option B: cut it from the MVP
- **Pros:**
  - With the search kept, the Provider usually comes back to a short filtered list, where the scroll hardly matters.
- **Cons:**
  - Without a search, Back from a card far down the list starts at the top.

### When the search runs and when the URL is written

#### Option A: filter and write the URL on every key
- **Cons:**
  - A router navigation per letter: the title and header code run on each one.

#### Option B: filter on every key, write the URL 300 ms after the last key
- **Pros:**
  - The list answers at once; the URL is written once per pause. This is the debounce the issue asks to test.
- **Cons:**
  - A tap within 300 ms of the last key must write the pending text first (step 6).

### When a search looks for phones

#### Option A: the digits of any text
- **Cons:**
  - "Apt 2" would match every phone with a 2.

#### Option B: only text with a digit and no letter
- **Pros:**
  - A name search never matches phones by accident, and a phone typed in any format ("555-01", "(555) 010") works.

### Where the list is loaded

#### Option A: `rxResource` in the page, as the Customer card
- **Pros:**
  - One request, its states come from `screenStateOf`, and **Try again** is `reload()`. Nothing else uses the list yet.

#### Option B: a list service in the feature
- **Cons:**
  - No second user of it yet; the Customer picker of Epic 3 can move the load into a service when it needs it.

## 4. Chosen approach and why
1. **Keep the search: Option B, `?q=`.**  
   **Reason:** agreed with the developer; it keeps the design's behaviour at a small cost.
2. **Scroll after Back: Option B, cut from the MVP.**  
   **Reason:** agreed with the developer. It saves about 1.5–2 h and an app-wide router change; with the search kept, the loss is small. It can come back with the list cache when lists grow.
3. **Filter on every key, URL after 300 ms: Option B.**
4. **Phones only for text with a digit and no letter: Option B.**
5. **`rxResource` in the page: Option A.**

**Where the issue and Nazarii's agreed design differ.** The build follows the design:

| Topic | Issue #121 (and the AC of Story 2.2) | Agreed design, built |
| --- | --- | --- |
| No match | One sentence: "No one called 'Lin'. Add 'Lin' as a new customer?" | The heading "No one called 'Greg'." and the button "+ Add 'Greg' as a new customer" (a clear 48 px target) |
| Empty state | "No customers yet. Add your first customer." | The `customers` icon, the title "No customers yet" and the text "Add your first customer." |
| Refresh control | "A visible refresh control" | **Refresh** in the counter row in the error state, next to the banner's **Try again**; none on a loaded list (question in section 7) |
| Back from the card | Not mentioned | The design keeps the search and the scroll; the search is kept, the scroll is cut (decision 2) |
| Phone label in a row | Not mentioned | The search layout shows "Work (555) 010-2234", but phones have no label in the data. The row shows the phone without a label |
| Clear button in the search field | Not mentioned | The layout has none. The browser's own × of a search field is kept: on the phone it clears the search with one tap, and the list shows every row again |
| Debounce | Tests for debounce | Search makes no request, so nothing to debounce there. The 300 ms is on the URL write (decision 3), and the tests cover it |

## 5. Risks and impact
1. **The base branch.** The code needs `GET /api/customers` (PR #136), which is in `feature/2.2-customer-list`. This branch starts at `d0a33fc`, the merge of #136 there. `feature/2.3-archive-customer` has been rebuilt on top of `feature/2.2-customer-list`, so it contains #136 and `d0a33fc`. The PR goes into `feature/2.3-archive-customer` (Story 2.3); no merge of branches is needed.
2. **The list response changes in PR #138** (2.3-T5, not merged yet). It adds `?archived=` and a required `archivedCount` to the list response and the generated client. When it lands, the test fixtures `{ items: [] }` (`customers-page.spec.ts`, `provider-shell.spec.ts`) need `archivedCount: 0`. Nothing is changed for it now.
3. **Archived Customers in the list.** Archive and Restore (PR #135) are on `feature/2.3-archive-customer`, but the list query filters nothing until 2.3-T5 adds `archived`. Until then an archived Customer shows in the list. The client needs no change when T5 lands.
4. **The existing page.** The placeholder's tests (New customer, the sheet, the saved Customer's card) must keep passing. The form gets one optional input; with no `initialName` it works as before.
5. **Stale list.** A Customer added on another device shows only after reopening the tab, Back from a card, or a reload; on a loaded list there is no Refresh (section 7).
6. **Large lists.** Filtering in the browser is fine for hundreds of Customers; above about 2,000 the list needs paging or a server search (the list design note).
7. **Personal data.** The search text goes into the URL and the browser history of the Provider's own device. Nothing typed or listed is logged.
8. **Size.** About 450 lines of code and 500 of tests; under the 1000-line limit. Built: about 430 lines of code and 380 of tests (`git diff --stat d0a33fc`, part 3 included).

**Tests** (happy path plus one or two edge cases per behaviour):
- **Search rules:** name in any case and with accents; no match; digits anywhere in a second phone, shown in the meta line; text with letters and digits does not search phones; the meta line falls back to the first phone, the Address, nothing; the counter text, singular and plural, with and without search.
- **Page:** rows in the server's order, each a link to `/customers/{id}`; typing filters at once and writes `?q=` once after 300 ms (fake timers); `?q=` in the URL on open filters the rows; a tap within 300 ms writes `q` first; no match shows the heading and the button, which opens the form with Name filled in and closes without Discard; the empty state; the skeleton after 300 ms; the error with **Try again** and **Refresh**, both reloading; New customer opens the empty form.
- **Routing and widths:** `/customers` in the shell has the Customers tab active, the sticky bar above the tab bar at 360 px and the nav rail at 1024 px.

## 6. Technologies
Nothing new. The task uses what the project already has: Angular 22.2.4 (signals, `rxResource`, the router, signal forms in the existing form), TypeScript 6.0.3, the NSwag 14.7.1 client with `listCustomers` from PR #136, the shared `screen-state`, `skeleton`, `banner`, `sticky-action-bar` and `icon` components, `formatPhone`; Vitest 5.0.5 and jsdom 30.1.3 for tests.

## 7. Questions for the BA/QA intern
- **Requirements:** the AC asks for "a visible refresh control", and EXPERIENCE.md says every list has one. The agreed layout shows **Refresh** only in the error state, next to **Try again**. Is that enough, or should a loaded list show **Refresh** too (it would share the counter row with the Archived link)? This is also question 4 of the list design note.
- **Acceptance criteria:** the no-match state and the empty state follow Nazarii's layouts, not the one-sentence texts of the AC (the table in section 4). Please confirm, and update the Customers list section of EXPERIENCE.md if so.
- **Acceptance criteria:** a search of digits only, for example "555", with no match shows "No one called '555'." and the button fills Name with "555". Should it fill the Phone instead, or hide the button?
- **Testing:** the issue asks for debounce tests. The search runs in the browser with no request, so the tests check the 300 ms URL write instead. Is that acceptable for QA?

## 8. Estimate
Proposed: **about 4 hours**, without deciding and merging the base branch (risk 1). Roman sets the final estimate.

- search rules and their tests: 0.5 h;
- page: load, states, counter, rows, skeleton, icons and styles: 1.25 h;
- `?q=` with the 300 ms write and the tap before it: 0.5 h;
- no match and `initialName` in the form: 0.5 h;
- page, routing and width tests: 0.75 h;
- checks and the manual check at 360 and 1024 px: 0.5 h.

| Task | Estimate | Actual | Similar to this task in |
| --- | --- | --- | --- |
| 1.8-T3 Tax and time zone screen | 2.5 h | about 1 h 50 min | A client-only page with states, a draft and about 60 tests |
| 1.5-T2 Onboarding screen | 3 h | about 3 h | A new page with its service, route and about 30 tests, plus a server field |
| 2.1-T4 Customer card view | 3 h | not recorded | The same feature: `rxResource`, screen states and skeleton, `formatPhone` |

This task is about one and a half times 1.8-T3: a page with the same states, plus the search rules and the URL, but no form of its own. If it slips, it will be the URL write around Back and the tab bar link, about +0.5 h.

Actual: **about 1 h 35 min** (2026-11-17 22:35 – 2026-11-18 00:10): the code, the tests, the manual check and this note's progress; the Design Note itself, written before, is not counted.
