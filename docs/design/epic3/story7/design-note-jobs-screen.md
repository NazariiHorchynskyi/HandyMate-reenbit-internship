# Design Note: 3.7-T2. Jobs screen: tabs, groups and search
**Task:** [3.7-T2 Jobs screen: tabs, groups and search](https://github.com/Reenbit/camp-2026-mmartsinko/issues/310) (Story 3.7: "Jobs list: tabs, groups and search")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-30

## 1. What this touches
**Client only.** Replaces the placeholder Jobs tab (`/jobs`, the "Welcome" greeting) with the real Jobs screen: the tabs **Active**, **Completed** and **Canceled**, the search, the Active groups with the **Not paid** band, the Job rows, and the loading, empty, no-match and error states. It reads `GET /api/jobs` from 3.7-T1 (`{ today, items }`) and groups, sorts and searches in the browser, as Customers and My Items do.

**Layouts** (done): 12 whole-screen 360 px PNGs in `layouts/jobs-list/` (active, no address, completed, canceled, search, no findings, three empty tabs, loading, error, large text). Drawn decisions: underlined tabs; the bell stays and there is no Estimates & Invoices button (client decision, 24 Nov, OQ-79); Paid and Canceled rows show a green or red status chip with the date; the load error is the centred message (bold title, grey line, outlined **Try again**), not the banner; at 200% text the tabs stack in a column.

**Code** (`src/client/src/app`): `jobs-page/` rewritten; new `job-row/`, `job-tabs/` and `job-groups.ts` (`groupJobs`, pure); `JobService.list()`; new shared `ui/load-error/` plus an input on `ScreenState`; the phone-digit rule of `matchCustomers` moves next to `fold`; `date.ts` exports its day arithmetic; the URL search logic of `CustomersPage` moves to a shared helper.

**Not in scope:** Home (3.8), the Estimates and Invoices screen, **…** on rows (3.6), Estimate and Invoice status on rows, paging.

**Base:** `feature/3.7-jobs-list` after PRs #314–#316 (3.7-T1) and #312 (3.5-T2c) are merged into it.

## 2. Data flow
1. **Jobs** in the bar opens `/jobs`: the Active tab, empty search. ← Back from a Job keeps `?tab=` and `?q=`, so the screen opens as left.
2. `JobsPage` reads `tab` and `q` and calls `JobService.list()` on every visit; `ScreenState` shows the skeleton while it runs.
3. For the open tab only, `searchJobs` (shared with Choose job) keeps the Jobs that match the search: every word typed, in any order, in the description, the Customer's name or the address, never the phone (BA decision, 20 Dec 2026; was `matchJobs`, with the phone); `groupJobs` builds the rows:
   - **Active:** by `nextVisit.date` into Today, Tomorrow, Later this week, Next week, Upcoming (empty groups left out; inside a group by date, then start time, then the server's order). Jobs with no `nextVisit` go under **Not paid** by `lastVisit`, most recent first.
   - **Completed** by `paidOn`, **Canceled** by `canceledOn`, newest first.
4. State: `error` (centred message, **Try again** reloads); `empty` when the tab with the search has no rows ("No jobs found for '{text}'." in one line, with no icon and no hint, or the tab's own text); else `content`.
5. Typing filters at once; 300 ms after the last key `q` goes to the URL (`replaceUrl`). A tab tap changes `tab` the same way and keeps `q`.
6. A row opens `/jobs/{id}`.

**Groups.** `d` = days from the server's `today` to `nextVisit.date`. `d <= 0` Today; `d = 1` Tomorrow; up to the coming Sunday Later this week; the next Monday to Sunday Next week; after that Upcoming. On a Sunday, Tomorrow is a Monday of next week, so Next week starts on Tuesday.

**Row.** Description (bold), Customer, address (omitted when null), calendar icon and date `MM/DD/YYYY`, purpose on one line ending with "…", ›. Completed and Canceled: the chip instead of date and purpose. At least 64 px, highlighted while pressed; only the purpose is cut.

## 3. Alternatives

### A. Where the tab and the search live

#### Option A: URL (`?tab=`, `?q=`), as Customers keeps `?q=`
- **Pros:**
  - ← Back from a Job brings back the tab and the search; **Jobs** in the bar resets to Active.
- **Cons:**
  - More code (debounce, the page's own writes).

#### Option B: Page signals only
- **Pros:**
  - Simple.
- **Cons:**
  - Back from a Job in Completed opens Active with no search.

### B. A Job whose next Visit is before today (it began yesterday, runs past midnight, has not ended)

#### Option A: Group it under Today
- **Pros:**
  - It is happening now; no extra group.
- **Cons:**
  - The row shows yesterday's date under "Today".

#### Option B: A "Yesterday" group
- **Cons:**
  - A group nobody asked for, visible a few hours a day.

### C. The new load-error look

#### Option A: Shared `LoadError` component, `ScreenState` uses it through an input; the default stays the banner
- **Pros:**
  - Reusable alone (Home, later others); no other screen changes now.
- **Cons:**
  - Two looks live side by side for a while.

#### Option B: Change the error of `ScreenState` for every screen
- **Cons:**
  - Changes the tests and layouts of every screen using it.

### D. The URL search logic

#### Option A: Extract it from `CustomersPage` into a shared helper
- **Pros:**
  - The subtle timing code exists once; Customers' tests guard the move.
- **Cons:**
  - Touches a finished screen.

#### Option B: Copy it into `JobsPage`
- **Cons:**
  - Two copies to keep equal.

## 4. Chosen approach and why
1. **A: URL for tab and search.** **Reason:** same as Customers; Back from a Job keeps the Provider's place.
2. **B: Today for a Visit still running from yesterday.** **Reason:** it is the current Visit; no extra group.
3. **C: Shared `LoadError` with a `ScreenState` input.** **Reason:** it must be reusable on its own; other screens move later, one by one.
4. **D: Extract the URL search helper.** **Reason:** one copy of the timing code; `customers-page.spec.ts` must pass unchanged.
5. **Underlined tabs, stacked at 200% text, chips on Completed and Canceled rows, search kept when the tab changes.** **Reason:** the story, the BA and client decisions of 24 Nov and the agreed layouts; the chips use `jobStatusLook(status).family` from 3.5-T2c. The tabs stay in `features/jobs/` until a second screen needs them.
6. **Pure functions that take the server's `today`.** **Reason:** every week edge is a plain unit test; the phone's date is never used.

## 5. Risks and impact
1. **Dependencies:** needs #314–#316 and #312 merged down into `feature/3.7-jobs-list`; until then `listJobs` and the real status chip are missing and 21 older client tests fail. #317, #313 and 3.6 also change `job.service.ts`, `api-client.ts` and `openapi.json`: the second to merge regenerates them.
2. **Greeting goes away:** a new Provider lands on "No active jobs yet. Tap Add job to create one." instead of "Welcome…"; the 1.5-T2 greeting tests are replaced.
3. **Status change and ← Back:** the Job screen stays after **Move to Active** or **Cancel job** (3.5-T2c), so ← Back may reopen a tab where the Job no longer is.
4. **Midnight:** the groups use `today` from the load; a screen left open overnight shows yesterday's groups until reopened.
5. **Performance:** no paging (T1); 1,000 Jobs are about 300 KB and 1,000 DOM rows. Fine for a solo Provider.
6. **Layout:** the tabs stay under the header while the list scrolls and the search scrolls away; this depends on which element the shell scrolls. The stacked tabs use a container query in `em`. Both are checked in the browser.
7. **Existing screens:** `ScreenState` keeps the banner by default; `CustomersPage` changes only through the extracted helper.
8. **Accessibility:** `role="tablist"` and `aria-selected` on the tabs; the chip carries its word, so colour is never the only signal.

## 6. Technologies
- Angular – 22.2.4.
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (`rxResource`).
- NSwag-generated client – 14.7.1 (`JobsClient.listJobs`, from 3.7-T1).
- SCSS and design tokens.
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:**
  - A Visit that began yesterday and is still running shows under **Today** with yesterday's date. Is that right?
  - The story says a Job moved to Active "returns to the Active tab". Does the Provider go to the Jobs list after **Move to Active** or **Cancel job**, or stay on the Job screen and use ← Back?
  - A new Provider with no Jobs sees "No active jobs…" instead of the greeting, until Home (3.8). Is that fine?
- **Acceptance criteria:**
  - Does the search text stay when switching tabs? Proposed: yes.
- **Testing:**
  - Search by every word in any order across the description, Customer and address; the phone is not searched (BA decision, 20 Dec 2026; was a phone-digit search as for Customers).
- **Future considerations:**
  - Estimate and Invoice status on rows (Release 2), the Estimates and Invoices screen (OQ-79), paging at a few thousand Jobs, moving the other screens to the new load error.

## 8. Estimate
3 Hours.

## 9. BUG-015 (#404)
**The bug** (QA, 2 Dec 2026, Minor): the search fields did not have the same clear cross. Customers, Archived customers, Choose customer (Add job › Customer) and My Items had none; Jobs had a white ✕ on a dark grey disc, bigger than the magnifier. The rule, added on 2 Dec after these screens were built (BA decision; DESIGN.md › "Search field" was cited, but `DESIGN.md` has no such section yet): a plain cross on the right as soon as the field has text, no circle or fill, the same size, colour and line width as the magnifier, a tap target of at least 48 px; a tap empties the field and shows the full list.

**BA answers** (2 Dec 2026): the cross is the same size as the magnifier, and the magnifier stays 24 px as before, so both icons are 24 px (the bug's mockup showed 20 px); after Clear the focus stays in the field, so the phone's keyboard may open, as Jobs already did.

**What changed** (the search field only; nothing else on the screens):
- **One look in one place:** the new `styles/_search-field.scss` has the field, the magnifier and the `.clear` button. `_list-page.scss` uses it (Customers, Archived customers, Jobs), and Choose customer and My Items use it in place of their own copies of the search rules. Both icons are 24 px, set with `width` and `height` on their `app-icon` elements, as the icon component's doc says; the `--spacing-icon` token is not overridden (code review), and the input's left padding has its own value from the same size (16 px inset + 24 px icon + 12 px gap). They are in `--color-ink-secondary` with the icon's 2 px line; the button has no background or border, is 48 px wide and as high as the field, and the input keeps 48 px on the right, so the text never runs under it. The browser's own cancel button stays hidden on every field.
- **Jobs:** the disc and its own `.input` and `.clear` rules are gone from `jobs-page.scss`; the template, label and hint are unchanged.
- **The same behaviour on the four other screens:** `@if (text())` shows the button, named "Clear search"; `clearSearch()` empties the text and focuses the field. Customers uses `UrlSearch.type('')`, as Jobs does, so `?q=` leaves the URL after the usual 300 ms; `UrlSearch` needed no `clear()`. The others keep the text in a signal.
- **Not changed:** the Item picker (`shared/items/item-picker/`), which is used by no screen on `main`; it gets the cross on `feature/4.2`.

**Tests** (written first, failing): one each for Customers, Archived customers, Choose customer and My Items (no button with no text, the button with text, a tap empties the field, shows every row and focuses the field), and one for Customers' `?q=`. The Jobs tests pass unchanged.

**Checked** in Chrome (local stack, 360 px, normal text and 200%), on all five fields: no cross without text; with text the cross is the size of the magnifier in the same grey with the same line, on the white field; the button is 48 × 56 px (96 × 112 at 200%), the input's right padding the same; a tap empties the field, shows the full list (Customers 1 → 3, Jobs 1 → 4, My Items 0 → 4, Choose customer 1 → 3) and puts the focus in the field; the page stays 360 px wide. After the BA answers, both icons were measured again at 360 px on Customers: 24 × 24 px each, the input's left padding 52 px, a tap still empties the field, shows the full list and focuses the field. iOS Safari was not checked.

**Files:** `styles/_search-field.scss` (new), `styles/_list-page.scss`; `jobs-page.scss`; `customers-page.html`, `.ts`; `archived-customers-page.html`, `.ts`; `choose-customer.html`, `.ts`, `.scss`; `my-items-page.html`, `.ts`, `.scss`; the four screens' specs (in the tests commit before this one).
