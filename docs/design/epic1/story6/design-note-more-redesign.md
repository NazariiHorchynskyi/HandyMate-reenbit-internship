# Design Note: 1.6-T2. More redesign
**Task:** [1.6-T2 More redesign](https://github.com/Reenbit/camp-2026-mmartsinko/issues/379) (Story 1.6: "App shell: navigation, header and More menu")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-02

## 1. What this touches
**Client only.** The More screen (`/more`, `features/more/more-page/`) gets the look of the Story 1.6 mockups (#28, mockup 1); `layouts/more_options_360.png` is out of date.

- **More screen:** two groups in this order, **Work** (My Items) and **Settings** (Company profile, Tax & Time zone, Account). My Items moves from Settings to Work. Each row is a blue line icon, the name and › on the right, with no hint under the name. The row "Tax and time zone" becomes "Tax & Time zone", and so do the title of its screen and the browser tab (route `title`), so the row and the screen have one name.
- **Estimates & Invoices** is not shown: its screen comes with Story 4.13. Adding it later is one line in `MORE_SECTIONS` plus its route.
- **Shared code changed:** `shared/ui/icon` (new line icons for the rows).

**The header of the four screens opened from More stays as it is today** (developer decision, 2 Dec 2026): ← on the left, the title, the Notifications bell on the right. The "‹ More" worded back of the issue and mockup 3 is not built.

**Not in this task:** the "‹ More" worded back, the Estimates & Invoices screen and its row (Story 4.13), the bottom bar (BUG-007, done), the header of the main screens (Story 3.8), and everything inside the four screens other than the Tax & Time zone title. The screen header and the server are not changed.

## 2. Data flow
1. The Provider taps More in the bar (or the side bar at 1024 px). `MorePage` draws `MORE_SECTIONS`: the Work card, then the Settings card; each row is a link with its icon (hidden from screen readers), its name and ›.
2. A tap on a row opens its route below `/more` (`/more/my-items`, `/more/company-profile`, `/more/tax-and-time-zone`, `/more/account`). The More tab stays active.
3. The screen opens with today's header: ←, its title and the bell. ← goes back to More through the history, or opens `/more` when there is no in-app screen before it, as today.

## 3. Alternatives

### A. The row icons
#### Option A1: new names in the shared `Icon` (`IconName`), and an `icon` field on `MoreRow`
- **Pros:**
  - Same 24 px line style, stroke and `aria-hidden` as every other icon; reusable (Estimates & Invoices later).
- **Cons:**
  - Grows the shared icon set.
#### Option A2: inline SVGs in `more-page.html`
- **Pros:**
  - Local to More.
- **Cons:**
  - Duplicates the icon rules; the template gets long.

### B. Estimates & Invoices until Story 4.13
#### Option B1: left out of `MORE_SECTIONS`, with a comment where its line goes
- **Pros:**
  - The issue's "one line plus its route"; no dead flag.
- **Cons:**
  - Work shows a single row until then.
#### Option B2: the row in the list with a `delivered: false` flag that hides it
- **Pros:**
  - The final order is visible in code.
- **Cons:**
  - A flag and a filter for one row, and a link to a route that doesn't exist.

## 4. Chosen approach and why
1. **Decision A: Option A1, shared icons.**  
   **Reason:** the icons follow the app's one icon style and stay hidden from screen readers by design.
2. **Decision B: Option B1, the row left out.**  
   **Reason:** matches the Story rule "a screen that isn't delivered yet … its row on More isn't shown" and the issue's one-line addition.

## 5. Risks and impact
1. **Differs from the issue and mockup 3:** the four screens keep ← and the bell instead of "‹ More"; the "Done when" item about mockup 3 and the issue's tests for "‹ More" are dropped. The issue should be updated so QA doesn't check for it.
2. **Existing tests:** `more-page.spec.ts` looks for "Tax and time zone" and for one Settings group; they change to the two groups and the new label "Tax & Time zone". The Tax & Time zone screen's spec checks the new title too. The checks for `button[aria-label="Back"]` on Company profile and My Items stay.
3. **Row layout:** icon, name and › on one row at 360 px and 200% text; a long name must wrap, not push › out.
4. **Accessibility:** icons stay `aria-hidden`; the row's name stays the link's accessible name; the blue icon colour is decorative.

## 6. Technologies
- Angular – 22.2.4 (signals, standalone components).
- TypeScript – 6.0.3.
- SCSS with the design tokens (`styles/_tokens.scss`).
- Vitest – 5.0.5, jsdom – 30.1.3, `RouterTestingHarness`.

## 7. Questions for the BA/QA intern
- **Requirements:** which icon is on each row (My Items, Company profile, Tax & Time zone, Account) in mockup 1? The mockup PDF of #28 is the source; please confirm the shapes.
- **Acceptance criteria:** the four screens keep ← and the bell (developer decision); please confirm with the BA that "‹ More" (mockup 3) is dropped or moved to a later task.

## 8. Estimate
3 hours.

- Tests first: `more-page.spec.ts` (groups, order, icons hidden from screen readers, no hint, no Estimates & Invoices, the new label) – 1 h;
- `MORE_SECTIONS` with Work and Settings, the row icon and styles at 360 px and 1024 px – 1 h;
- New icons in `shared/ui/icon` – 0.5 h;
- `npm run check`, visual check against mockup 1 – 0.5 h.
