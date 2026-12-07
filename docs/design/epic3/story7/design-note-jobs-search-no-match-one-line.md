# Design Note: BUG-012. Jobs search with no match: one line
**Task:** [BUG-012 Jobs search with no match shows a large search icon, curly quotes and "Check the spelling."](https://github.com/Reenbit/camp-2026-mmartsinko/issues/386) (Story 3.7: "Jobs list: tabs, groups and search")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-02

## 1. What this touches
**Client only, the Jobs tab.** When a search finds no Job, `JobsPage` shows a large search icon in a grey circle, "No jobs found for ‘{text}’." with curly quotes, and a second line "Check the spelling.". The rules added on 1 and 2 Dec 2026 (EXPERIENCE.md › Voice and Tone › "Search with no match" and "Quotes"; Story 3.7 in `epics.md`; PRD) ask for one line only: "No jobs found for '{text}'.", in straight quotes, with no icon above it (the search field already has one) and nothing under it. The same screen's empty tabs ("No active jobs yet." and the others) are not part of this and keep their icon and text.

**Code** (`src/client/src/app/features/jobs/jobs-page/`):
- `jobs-page.ts`, the `empty` computed (line 87): for a search, no `icon`, a title in straight quotes, and no `text`. Nothing changes in `jobs-page.html`: `ScreenState` already leaves out the icon, the title or the text when it is empty (`emptyIcon` is optional, `emptyText` is `''` by default).
- `jobs-page.spec.ts`: the two tests that expect "Check the spelling." and the curly quotes (lines 339 to 358), and the test name "…with the text in curly quotes, and a search icon".

**Docs:** `docs/design/epic3/story7/design-note-jobs-screen.md` (data flow step 4 still says "‘{text}’" and "Check the spelling."), and `qa/bugs/epic-3/README.md` and `BUG-012.md` for the status once it is fixed.

**Layout:** `layouts/jobs-list/jobs_no_findings_360.png` still draws the old look (icon, curly quotes, "Check the spelling."). It has no HTML source in the repository. See section 7.

**Not touched:** `ScreenState` and its other users, the empty tabs, `matchJobs` and the search itself, the other searches (Customers, Choose customer, My Items, Choose items and Archived customers already show one line, with no icon and no hint). The Choose job sheet has its own rule (a second line that says why some Jobs are not shown) and is not built yet.

## 2. Data flow
Nothing changes in the data. Only the words and the look of the empty state change.

1. The Provider types a word in **Search** on the Active, Completed or Canceled tab; `?q=` follows 300 ms later.
2. `matchJobs` keeps the Jobs of the open tab that match; `groups` is empty, so `state` becomes `empty`.
3. `empty` returns the title `No jobs found for '{search}'.` (the trimmed text, straight quotes) with no icon and no second line.
4. `ScreenState` draws one bold line, centred, under the search field. Clearing the search shows the rows again, or the tab's own empty text if the tab has no Jobs.

## 3. Alternatives

### How to show one line without the icon

#### Option A: Keep `ScreenState`, pass no icon and no text

- **Pros:**
  - A one-line change in `empty`; the template, `ScreenState` and its other users stay as they are.
  - Same spacing, title style and centring as the empty tabs of the same screen.
  - `ScreenState` already skips an empty icon and an empty text.
- **Cons:**
  - The empty state of `ScreenState` has top padding for the icon case; without the icon the line sits a bit higher than a line placed by the page. It needs a look on the phone.

#### Option B: Draw the line in the page, as My Items does ("No items found.")

- **Pros:**
  - The same markup as the other searches, with its own spacing.
- **Cons:**
  - A new block and styles in `jobs-page.html` and `.scss` for one line, and the `empty` state of `ScreenState` is then used only for the tabs.
  - More code than the bug needs; Customers and My Items draw their line themselves only because they add a button there.

### What to do with the tests

#### Option A: Change the existing tests

- **Pros:**
  - Same cases (search on another tab, no match), now with the new expectations.
  - Nothing is lost: the "no icon" check replaces the "search icon" check.
- **Cons:**
  - None worth noting.

#### Option B: Add new tests and keep the old ones

- **Pros:**
  - None: the old tests check the behaviour that is now a bug.
- **Cons:**
  - Contradicting tests.

## 4. Chosen approach and why
1. **How to show one line: Option A.**  
   **Reason:** The bug is only the content that `JobsPage` passes in. `ScreenState` already supports a title with no icon and no text, so the fix stays in `empty`, with no new markup or styles. If the spacing looks wrong on the phone, a small padding rule can be added then.

2. **Tests: Option A.**  
   **Reason:** The two tests become: "No jobs found for 'disposal'." on the tab that does not have it (the search looks only in the open tab) and, for "  zzz ", `title: "No jobs found for 'zzz'."`, `text: undefined`, no `.empty-icon`, the tab list still shown. The test of the empty tabs keeps its `.empty-icon` check.

3. **Docs:** `design-note-jobs-screen.md` step 4 is updated to the new text, as BUG-010 did with its own text.

## 5. Risks and impact
1. **Spacing:** with no icon, `.empty` has the same top padding, so the line sits higher than the empty tabs' title (the icon circle is 64 px plus its margin). It is a look issue only; checked in the browser at 360 px and with large text.
2. **A search text with a straight quote:** "O'Brien" is shown as "No jobs found for 'O'Brien'." Same as Customers ("No one called 'O'Brien'."), so it is not handled here.
3. **Existing functionality:** only the text and icon of one state change; the search, the tabs, the URL and the focus return after Clear are not touched. The empty tabs ("…yet.") must still show their icon and text: checked by the existing test.
4. **Accessibility:** the title stays an `h2`, as now; removing the icon removes only a decorative element.
5. **Layout out of date:** until `jobs_no_findings_360.png` is redrawn, the layout contradicts the screen (section 7).

## 6. Technologies
- Angular – 22.2.4 (standalone components, signals, `OnPush`).
- TypeScript – 6.0.3.
- Vitest – 5.0.5 with jsdom 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** None. The rule is clear: one line, straight quotes, no icon, no hint (EXPERIENCE.md, 1 and 2 Dec 2026).
- **Layout:** `layouts/jobs-list/jobs_no_findings_360.png` draws the old look and has no source in the repository. Should it be redrawn as part of this bug (a headless Chrome screenshot of a plain HTML artboard, as in the earlier layout tasks, with the source added next to the design note), or left to a later pass of the layouts?
- **Specification file:** `_bmad-output/implementation-artifacts/spec-3-7-t2-jobs-screen-tabs-groups-and-search.md` (line 39) still lists "Check the spelling." in the Search row. It is a record of an earlier task: leave it as it was?
- **Testing:** TC-3.7-06 already expects "No jobs found for 'gutter'." and nothing else. It is worth running on all three tabs, as the bug did.

## 8. Estimate
1 hour.

- Change `empty` in `jobs-page.ts` and the doc comment - 0.1;
- Update the two specs, run the Jobs tests - 0.3;
- Update `design-note-jobs-screen.md` and the BUG-012 status - 0.1;
- Check the look on a 360 px screen and with large text - 0.3;
- `npm run check` and a buffer - 0.2.
