# Design Note: BUG-059, BUG-060, BUG-061. Empty lists: the Canceled line, no count line, the icons
**Task:** [BUG-059 The empty Canceled tab on Jobs has no line under the title](https://github.com/Reenbit/camp-2026-mmartsinko/issues/727), [BUG-060 Empty Estimates and Invoices tabs show "0 estimates" / "0 invoices" above "No … yet."](https://github.com/Reenbit/camp-2026-mmartsinko/issues/728), [BUG-061 Empty Estimates & Invoices tabs and empty Choose job have no icon](https://github.com/Reenbit/camp-2026-mmartsinko/issues/731) (Story 3.7: "Jobs list"; Story 4.13: "Estimates list"; also Stories 4.14, 5.5, 5.6)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-22

## 1. What this touches
Three empty lists that differ from the rest. Client only.

**The sources agree with the cards** (`origin/main`, 22 Dec 2026; the BA's commits 57e9ea1c, 9aa156df, 004b70fe, ff7e4590):
- `epics.md` Story 3.7, the PRD (Jobs list), `EXPERIENCE.md` (Jobs list): the empty Canceled tab says "No canceled jobs yet." and "Jobs you cancel show up here.".
- `epics.md` Stories 4.13 and 5.5, the PRD (Estimates and Invoices screen), `EXPERIENCE.md` (Estimates & Invoices): an empty tab has "no line of how many there are"; while searching the line stays ("1 estimate found", "0 estimates found"). The search field stays (the bug card BUG-060).
- `DESIGN.md` Empty state: every empty list has its section's icon in a 64 px grey circle; Estimates & Invoices `file-text`, Choose job `jobs`. Story 4.14 and `EXPERIENCE.md` (Estimates & Invoices): the empty Choose job has the `jobs` icon, with no search field and no counter.

**Causes and changes:**
- **BUG-059.** `jobs-page.ts`, `EMPTY_TEXTS.canceled.text` is `''`. It becomes "Jobs you cancel show up here.".
- **BUG-060.** `document-list-tab.ts`, `counter`: with no document at all it returns `counterText(0, …)`, "0 estimates" / "0 invoices". It returns `''` in the `empty` state, as while loading; the row already collapses when the text is empty (`.bar.blank`), and the page's live region gets `''`. The rule follows the whole list (the `empty` state), not the search, as in #724: a search on an empty list still shows "No estimates yet." and now no count line (`EXPERIENCE.md`: "no line when there are no Estimates at all"). A search with no match among existing documents keeps "0 estimates found".
- **BUG-061.** `emptyIcon="file-text"` on `<app-screen-state>` in `document-list-tab.html` (one template for both tabs) and `emptyIcon="jobs"` in `choose-job.html`. Both icons exist. With the icon, `screen-state` drops the `.empty-plain` class and its 32 px padding, so the empty state has the 96 px top padding of every other empty list; no screen uses `.empty-plain` after this, so it is removed from `screen-state.ts` and `screen-state.scss`. `emptyIcon` stays optional; its comment says every empty list sets one.
- **Layouts** (the team's, not the BA's): `layouts/estimates-list/estimates_empty_360.png` and `layouts/invoices-list/invoices_empty_360.png` draw "0 estimates" / "0 invoices" and no icon. Their sources (`docs/design/epic4/story13/estimates-tab/project/estimates_empty.html`, `docs/design/epic5/story5/invoices-tab/project/invoices_empty.html`) lose the count line and get the `file-text` icon in the grey circle, and the PNGs are exported again. `layouts/jobs-list/jobs_empty_canceled_360.png` has no source (section 3, B): a new one draws the screen as the app does now, with the "Search jobs" label and hint and the tab bar of five with Home. There is no layout of an empty Choose job; none is added (the docs describe it, and `choose_customer_empty_360.png` shows the same pattern).

**Not changed:** the server and the API; the no-match lines; the Jobs and Choose job counters; BA/QA documents; dated design notes and specs.

## 2. Data flow
1. A list reads its rows; there are none.
2. Its state becomes `empty`; `screen-state` shows the icon in the grey circle, the title and the line, 96 px below the top of the content.
3. Estimates & Invoices: the counter is `''`, so the counter row takes no space and the page's live region is empty; the search field stays. Choose job: the search field and the counter are already hidden on an empty list.
4. Jobs, Canceled tab: the line "Jobs you cancel show up here." shows under the title.

**Tests that fail before the fix:**
- `jobs-page.spec.ts` "empty tabs": the Canceled row expects "Jobs you cancel show up here." (was `undefined`).
- `estimates-and-invoices-page.spec.ts` "no Estimates" and the empty Invoices test, `document-list-tab.spec.ts` (the Invoices empty test): no count line and the `file-text` icon (were "0 estimates" / "0 invoices" and no icon); "keeps "No estimates yet." for a search…" and a new `document-list-tab.spec.ts` test "shows no count line for a search when there is no Invoice at all": no count line.
- `choose-job.spec.ts`, the empty sheet: the `jobs` icon.

Only by hand: how the line, the icon and the spacing look.

## 3. Alternatives

### A. Where the Estimates & Invoices icon is set

#### Option A1: In `document-list-tab.html`
- **Pros:**
  - One attribute; both tabs have the same icon.
- **Cons:**
  - A tab with its own icon would need a field later.

#### Option A2: An `emptyIcon` field in `DocumentKind`, next to `emptyTitle`
- **Pros:**
  - Everything the empty state says lives in one place.
- **Cons:**
  - Two fields with the same value.

### B. `jobs_empty_canceled_360.png` (Andriy Kravchenko's PNG, no HTML source)
It is already behind: "No canceled jobs." with no "yet" and no line; `jobs_empty_completed_360.png` already has both.

#### Option B1: Leave it
- **Pros:**
  - No new file; the docs and the card say what the screen shows.
- **Cons:**
  - The layout of the screen this bug fixes stays wrong.

#### Option B2: A new source from `jobs_active_360.html` and the PNG exported again
- **Pros:**
  - The layout matches the docs and the app.
- **Cons:**
  - A new source file and a changed PNG that is Andriy's.

## 4. Chosen approach and why
1. **The icon: Option A1.**  
   **Reason:** The same icon on both tabs, as `DESIGN.md` says for the section; one line, like every other list that sets `emptyIcon` in its template.

2. **The Canceled layout: Option B2.**  
   **Reason:** It is the screen of the bug, and both its texts are out of date; the source keeps it renderable next time.

## 5. Risks and impact
1. **Screen readers:** an empty Estimates or Invoices tab no longer announces "0 estimates"; the title "No estimates yet." is on the page, as on every other empty list.
2. **`screen-state` is shared:** removing `.empty-plain` changes only a screen with no icon, and after this there is none; its spec runs with the rest.
3. **The files of others:** `document-list-tab.*` and its spec (Nazarii Horchynskyi), `choose-job.*` and its spec (Andriy Kravchenko, Nazarii Horchynskyi), `screen-state.*` (Nazarii Horchynskyi, Andriy Kravchenko), `jobs-page.ts` and its spec (Andriy Kravchenko, Nazarii Horchynskyi, me), `invoices_empty` (Nazarii Horchynskyi), `jobs_empty_canceled_360.png` (Andriy Kravchenko).

## 6. Technologies
- Angular – 22, TypeScript – 6; Vitest with jsdom.
- Google Chrome headless for the PNG export: 360 × 800 at 1x, as the old PNGs.
- No new package; no server change.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1.2 Hours, done by Claude Code; the developer's review is not included. For comparison, BUG-056 (one rule, three layouts with sources) was estimated at 1.2 h; here there are three one-line fixes and three layouts, one of them with a new source.

- tests and the fixes - 0.3;
- the three layouts: the sources and the export - 0.4;
- review, fixes and `npm run check` - 0.5.
