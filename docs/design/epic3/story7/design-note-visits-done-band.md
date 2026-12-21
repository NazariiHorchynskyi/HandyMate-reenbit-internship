# Design Note: BUG-034. Jobs tab, Active: the "Not paid" band should say "Visits done" and look like a card
**Task:** [BUG-034 Jobs tab, Active: the band of Jobs with all Visits over says "Not paid" and runs edge to edge; it should say "Visits done" and look like a card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/680) (Story 3.7: "Jobs list: tabs, groups and search"; also Story 3.5)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-18

## 1. What this touches
On the Jobs tab, Active, the Jobs whose Visits have all passed sit at the bottom under a band. The band says "Not paid" and is a warning-tint strip that runs to the edges of the column, with square corners. "Not paid" isn't true for a Job with no Invoice, so the BA renamed it **Visits done** on 18 Dec 2026 and gave it the look of a Job card.

**Cause.** The Jobs list was built when the band was named "Not paid" and the look of the group headings was an open question. The name is the `title` of the last Active group in `job-groups.ts`; the look is the `.not-paid` rule in `jobs-page.scss`, which pulls the band out by the page's side padding (`--page-gutter`).

**The sources agree with the issue** (`origin/main`, 18 Dec 2026):
- `epics.md` Story 3.7: the Jobs with all Visits past are "under a **Visits done** band", most recent last Visit first; Story 3.5: after **Move to Active** a Job "returns to the Active tab, in the group of its next Visit, or under **Visits done** if all its Visits have passed".
- `DESIGN.md`, Job group headings: the **Visits done** band is as wide as the Job cards (inside the page's side padding), with the cards' rounded corners, `{colors.warning-tint}` fill, 12 px padding above and below, and "Visits done" in bold.
- `EXPERIENCE.md`, the Jobs list screen and Job group headings: the **Visits done** band at the bottom, most recent first.
- Customer history_Mockups_2026.12.18.pdf, screen 3: the "Visits done" band between the Active Jobs, as wide as the cards, with round corners, and its text in line with the text of the cards.

**What changes** (client only):
- `job-groups.ts`: the title "Visits done", and the key `not-paid` → `visits-done`; `jobs-page.html` sets the class `visits-done`.
- `jobs-page.scss`: the band keeps the heading's typography (the `label` role, 16 px, weight 600, as every group heading) and the warning tint; it loses the negative side margin, `--page-gutter` and the unused `breakpoints` import, and gets `border-radius: var(--rounded-lg)` (16 px, as the Job row) and `padding: var(--spacing-3) var(--spacing-4)`: 12 px above and below, as `DESIGN.md` asks, and 16 px at the sides, so "Visits done" starts where the text of the rows starts, as in the mockup. The issue's hint, `padding: var(--spacing-3)`, would set it 4 px to the left of the row text.
- Comments that name the band: `job-groups.ts`, `jobs-page.ts`, `jobs-page.scss`, `job-row.ts`.
- Tests: `job-groups.spec.ts` and `jobs-page.spec.ts` (section 2).
- Layouts: `layouts/jobs-list/jobs_active_360.png` and `jobs_search_360.png` draw the old band. They had no HTML source; each gets one in `docs/design/epic3/story7/jobs-list/project/` (`jobs_active_360.html`, `jobs_search_360.html`), and the PNGs are exported from them. The other Jobs layouts don't show the band.

**Not changed:**
- The other "Not paid" in the product: the amount on the Customer's Jobs block and Customer history (not built yet), the groups of Estimates & Invoices and the Invoice status. None of them is in the code as "Not paid" today.
- Dated records that name the band as it was: the design notes and specs of the Jobs list endpoint and the Jobs screen.
- `_bmad-output/implementation-artifacts/epic-3-context.md` still says **Not paid**. It is the Epic 3 context that later specs read, kept by another developer; the developer decides whether to update it.
- BA/QA documents: the QA test cases of the Jobs list (`qa/test-cases/epic-3/3.7-jobs-list/README.md`) and `qa/templates/test-plan-simple.md` still say **Not paid**; the note for QA goes to the developer.
- The server, the API and the database: a Job moved back to Active has no `nextVisit` when its Visits are all past, and the client already puts such a Job in this band.
- No screen-reader text names the band apart from its heading.

## 2. Data flow
Only the band's name and look change.

1. The Provider opens Jobs, Active; the client reads `GET /api/jobs`.
2. `groupJobs` puts each Active Job with a `nextVisit` into its date group, and each Active Job with none under **Visits done**, by `lastVisit`, most recent first. A Job moved back to Active (Story 3.5) has status Active and no `nextVisit` once its Visits are past, so it goes there too.
3. The page shows the band's heading `<h2 class="group-title visits-done">Visits done</h2>` inside the page's side padding, as a rounded warning-tint card, then the rows.

**Tests that fail before the fix:**
- `job-groups.spec.ts`: the Jobs with no next Visit are under "Visits done" (the existing test, new title); a Job moved back to Active, as the client gets it from the server (Active, no cancel date, no next Visit, with its Estimate and Invoice), is under "Visits done" on Active and in no other tab. That the server sends it so after Move to Active is not tested here; the server doesn't change.
- `jobs-page.spec.ts`: the heading is `h2.group-title.visits-done` with the text "Visits done"; the `.group-title` rule uses the `label` weight (600, bold); the band's rules declare `border-radius: var(--rounded-lg)`, `padding: var(--spacing-3) var(--spacing-4)` and the warning tint; no rule of a group heading has a negative margin, also inside a media query. jsdom draws nothing and doesn't resolve `var(…)`, so these checks read the component's declarations, as `no-match.spec.ts` does. The real width, corners and padding are checked by hand, on a phone and at 1024 px.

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

### The layouts

#### Option B1: Write HTML sources that draw the old PNGs, fix the band in them and export
- **Pros:**
  - The fix can be reviewed and repeated; BUG-031 did the same for its email PNG.
- **Cons:**
  - The screens are drawn again by hand, so they differ a little from the old PNGs: the group headings are weight 600, as in the app (the old PNGs drew them at 700); the calendar icon is 16 px; some rows are 1 to 3 px taller; the Active PNG is 3094 px high instead of 3067 px (the band is taller, 46 px instead of 38 px, and the rows add the rest). The texts, the order and the wrapping of the lines are the same.

#### Option B2: Paint the new band over the PNGs
- **Pros:**
  - The rest of each PNG stays to the pixel.
- **Cons:**
  - It can't be reviewed or repeated (the BUG-031 review finding).

#### Option B3: Leave the layouts
- **Pros:**
  - No image work.
- **Cons:**
  - The layouts keep showing the look this bug is about.

## 4. Chosen approach and why
1. **The key and class: Option A2.**  
   **Reason:** The issue allows either, and the old word would read wrong once Customer history brings its own "Not paid".

2. **The layouts: Option B1.**  
   **Reason:** As in BUG-031: a source can be reviewed, and the next change to the Jobs list can start from it.

## 5. Risks and impact
1. **Large text and 200% zoom:** the band's text has 32 px less width than before (the old band's padding sat in the page's side padding, the new one sits inside the column), so "Visits done" wraps sooner. It still wraps inside the card (`overflow-wrap: anywhere`); checked by hand at 200% text.
2. **The height of the band:** 12 px above and below, as before, so the rows below don't move.
3. **Desktop:** the old band had its own desktop width (32 px side padding); the new one needs none, as it sits inside the column like the rows. Checked by hand at 1024 px.
4. **Other work:** Nazarii's BUG-032 and BUG-033 change the Job screen (`job-page`); this task touches only the Jobs list, so the two don't share files.
5. **The files of others:** `job-groups.ts`, `jobs-page.*`, `job-row.ts` and the two PNGs in `layouts/jobs-list/` were written by Andriy Kravchenko (Story 3.7).
6. **QA:** the Jobs list test cases still name the band **Not paid** until QA updates them.

## 6. Technologies
- Angular – 22, TypeScript – 6; Vitest with jsdom.
- Google Chrome headless for the PNG export, 360 px wide at 1x: the Active PNG at the page's own height (3094 px, measured as `document.documentElement.scrollHeight`), the search PNG at 360 x 800 as before.
- No new package; no server change.

## 7. Questions for the BA/QA intern
- **Requirements:** `DESIGN.md` asks for "Visits done" in bold. It has the weight of every group heading, 600 (semibold), as in the app since the Jobs list was built. Is that bold enough, or should the band alone be 700?

## 8. Estimate
1 Hour, done by Claude Code; the developer's review is not included. For comparison, BUG-031 (two quote fixes, four layouts and a package upgrade) was estimated at 1.5 h.

- tests and the fix - 0.2;
- the layouts: two HTML sources and the export - 0.4;
- review, fixes and `npm run check` - 0.4.
