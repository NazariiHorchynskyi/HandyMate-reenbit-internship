# Design Note: BUG-034. Jobs tab, Active: the "Not paid" band should say "Visits done" and look like a card
**Task:** [BUG-034 Jobs tab, Active: the band of Jobs with all Visits over says "Not paid" and runs edge to edge; it should say "Visits done" and look like a card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/680) (Story 3.7: "Jobs list: tabs, groups and search"; also Story 3.5)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-18

## 1. What this touches
On the Jobs tab, Active, the Jobs whose Visits have all passed sit at the bottom under a band. The band says "Not paid" and is a warning-tint strip that runs to the edges of the column, with square corners. "Not paid" isn't true for a Job with no Invoice, so the BA renamed it **Visits done** on 18 Dec 2026 and gave it the look of a Job card.

**Cause.** Story 3.7 was built when the band was named "Not paid" and its look was open (OQ-62). The name is the `title` of the last Active group in `job-groups.ts`; the look is the `.not-paid` rule in `jobs-page.scss`, which pulls the band out by the page's side padding (`--page-gutter`).

**The sources agree with the issue** (`origin/main`, 18 Dec 2026):
- `epics.md` Story 3.7: the Jobs with all Visits past are "under a **Visits done** band", most recent last Visit first; Story 3.5: after **Move to Active** a Job "returns to the Active tab, in the group of its next Visit, or under **Visits done** if all its Visits have passed".
- `DESIGN.md`, Job group headings: the **Visits done** band is as wide as the Job cards (inside the page's side padding), with the cards' rounded corners, `{colors.warning-tint}` fill, 12 px padding above and below, and "Visits done" in bold.
- `EXPERIENCE.md` P-03 and Job group headings: the **Visits done** band at the bottom, most recent first.
- Customer history_Mockups_2026.12.18.pdf, screen 3: the "Visits done" band between the Active Jobs, as wide as the cards, with round corners.

**What changes** (client only):
- `job-groups.ts`: the title "Visits done", and the key `not-paid` → `visits-done`; `jobs-page.html` sets the class `visits-done`.
- `jobs-page.scss`: the band keeps the heading's typography (the `label` role, 16 px, weight 600, as every group heading) and the warning tint; it loses the negative side margin and `--page-gutter`, and gets `border-radius: var(--rounded-lg)` (16 px, as the Job row) and `padding: var(--spacing-3)` (12 px on every side).
- Comments that name the band: `job-groups.ts`, `jobs-page.ts`, `jobs-page.scss`, `job-row.ts`.
- Tests: `job-groups.spec.ts` and `jobs-page.spec.ts` (section 2).
- Layout: `layouts/jobs-list/jobs_active_360.png` draws the old band. It has no HTML source; one is written, `docs/design/epic3/story7/jobs-list/project/jobs_active_360.html`, and the PNG is exported from it. The other Jobs layouts don't show the band.

**Not changed:**
- The other "Not paid" in the product: the amount on the Customer's Jobs block and Customer history (not built yet), the groups of Estimates & Invoices and the Invoice status. None of them is in the code as "Not paid" today.
- Dated records that name the band as it was: the 3.7-T1 and 3.7-T2 design notes, their specs, and `epic-3-context.md` in `_bmad-output/implementation-artifacts/`.
- BA/QA documents: the QA test cases of 3.7 (`qa/test-cases/epic-3/3.7-jobs-list/README.md`, AC5) still say **Not paid**; a note for QA goes to the developer.
- The server, the API and the database: a Job moved back to Active has no `nextVisit` when its Visits are all past, and the client already puts such a Job in this band.
- No screen-reader text names the band apart from its heading.

## 2. Data flow
Only the band's name and look change.

1. The Provider opens Jobs, Active; the client reads `GET /api/jobs`.
2. `groupJobs` puts each Active Job with a `nextVisit` into its date group, and each Active Job with none under **Visits done**, by `lastVisit`, most recent first. A Job moved back to Active (Story 3.5) has status Active and no `nextVisit` once its Visits are past, so it goes there too.
3. The page shows the band's heading `<h2 class="group-title visits-done">Visits done</h2>` inside the page's side padding, as a rounded warning-tint card, then the rows.

**Tests that fail before the fix:**
- `job-groups.spec.ts`: the Jobs with no next Visit are under "Visits done" (the existing test, new title); a Job moved back to Active, with an Estimate and an Invoice and every Visit past, is under "Visits done" on Active and in no other tab.
- `jobs-page.spec.ts`: the heading is `h2.visits-done` with the text "Visits done"; the band's own rule declares `border-radius: var(--rounded-lg)` and `padding: var(--spacing-3)` and no negative side margin; the heading uses the `label` weight (600, bold). jsdom draws nothing and doesn't resolve `var(…)`, so these checks read the component's declarations, as `no-match.spec.ts` does. The real width, corners and padding on a phone are checked by hand.

## 3. Alternatives

### The group's key and class

#### Option A1: Keep `not-paid`, change only the title (the issue: "the key can stay")
- **Pros:**
  - One line less.
- **Cons:**
  - The code keeps calling the band "not paid", the word the BA dropped, next to the Customer history amount "Not paid", which means something else.

#### Option A2: Rename them to `visits-done`
- **Pros:**
  - The code says what the screen says.
- **Cons:**
  - Four more lines in two files.

### The layout

#### Option B1: Write an HTML source that draws the old PNG, fix the band in it and export
- **Pros:**
  - The fix can be reviewed and repeated; BUG-031 did the same for its email PNG.
- **Cons:**
  - The screen is drawn again by hand, so a line can wrap one word apart from the old PNG.

#### Option B2: Paint the new band over the PNG
- **Pros:**
  - The rest of the PNG stays to the pixel.
- **Cons:**
  - It can't be reviewed or repeated (the BUG-031 review finding).

#### Option B3: Leave the layout
- **Pros:**
  - No image work.
- **Cons:**
  - The layout keeps showing the look this bug is about.

## 4. Chosen approach and why
1. **The key and class: Option A2.**  
   **Reason:** The issue allows either, and the old word would read wrong once Customer history brings its own "Not paid".

2. **The layout: Option B1.**  
   **Reason:** As in BUG-031: a source can be reviewed, and the next change to the Jobs list can start from it.

## 5. Risks and impact
1. **Large text and 200% zoom:** the band's text wraps inside the card as before (`overflow-wrap: anywhere`); with 12 px side padding instead of 16 px there is a little more room for it.
2. **The height of the band:** 12 px above and below, as before, so the rows below don't move.
3. **Other work:** Nazarii's BUG-032 and BUG-033 change the Job screen (`job-page`); this task touches only the Jobs list, so the two don't share files.
4. **The files of others:** `job-groups.ts`, `jobs-page.*`, `job-row.ts` and `layouts/jobs-list/jobs_active_360.png` were written by Andriy Kravchenko (Story 3.7).
5. **QA:** the 3.7 test cases still name the band **Not paid** until QA updates them.

## 6. Technologies
- Angular – 22, TypeScript – 6; Vitest with jsdom.
- Google Chrome headless for the PNG export: 360 px wide at 1x, at the old PNG's height (3067 px).
- No new package; no server change.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour, done by Claude Code; the developer's review is not included. For comparison, BUG-031 (two quote fixes, four layouts and a package upgrade) was estimated at 1.5 h.

- tests and the fix - 0.2;
- the layout: its HTML source and the export - 0.4;
- review, fixes and `npm run check` - 0.4.
