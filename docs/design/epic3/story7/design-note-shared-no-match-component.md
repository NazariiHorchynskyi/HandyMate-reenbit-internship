# Design Note: #444. Show the no-match line with one shared component on every search screen
**Task:** [#444 Show the no-match line with one shared component on every search screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/444) (Story 3.7: "Jobs list: tabs, groups and search", follow-up of BUG-012)  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-10

## 1. What this touches
**Client only.** When a search finds nothing, EXPERIENCE.md (› Voice and Tone › "Search with no match") asks for one line, in straight quotes, with no icon, and a hint only when it says why something is missing. Today every screen draws that line with its own markup and its own styles, and they have started to differ. This task adds one component, `shared/ui/no-match/`, and moves every search screen to it.

**Where the line is drawn now** (checked in `origin/main`; the Estimates tab and Choose job were built after the issue was written, so the issue still lists them as "coming next"):

| Screen | How it is drawn | Notes |
| --- | --- | --- |
| Customers | `.no-match` + `h2.no-match-title`, inside the content template | title style `title`, margin under it, the **Add 'Lin' as a new customer** button |
| Archived customers | the same | title style `title`, no button |
| Choose customer (sheet) | `.no-match` + `h3.no-match-title` | title style `body-strong` (the only one), `margin-block: auto` centres it in the sheet, the same button |
| My Items | `h2.no-match`, inside the content template | text only |
| Item picker (sheet) | `h3.no-match` | text only |
| Jobs | `ScreenState` `empty` state with no icon (`.empty-plain`) | fixed in BUG-012 |
| **Estimates tab** (new) | `ScreenState` `empty` state with no icon | same `empty` computed as "No estimates yet." |
| **Choose job** (sheet, new) | `ScreenState` `empty` state with no icon, the hint passed as `emptyText` | hint: "Jobs that already have an estimate or an invoice aren't shown." |

The Invoices list (Epic 5) and its Choose job will use the component when they are built. They are not touched here. The Invoices tab today only shows "No invoices yet.", which is an empty state, not a no-match.

**Code:**
- New `src/client/src/app/shared/ui/no-match/` (`no-match.ts`, `no-match.scss`, `no-match.spec.ts`): inputs `text` (required), `hint` and `headingLevel`; a slot for an action.
- The eight screens above: their markup, their `.no-match*` styles and their specs.
- `shared/ui/screen-state/screen-state.scss`: `.empty-plain` **stays** (see decision 4).
- `.claude/rules/client.md`: the `shared/ui/` list gets `no-match`.

**Not touched:** the empty states with an icon or "yet" ("No jobs yet.", "No customers yet."), the search itself, the Invoices list and its Choose job, and the layouts that still show the old look (see section 7).

## 2. Data flow
Nothing changes in the data. Only who draws the line changes.

1. The Provider types a word in a search field; the page filters its list in the browser (the Choose job and Item picker sheets, My Items, Customers, Jobs and Estimates alike).
2. The page finds that nothing matches and that there is a search text. It shows `<app-no-match [text]="…">`; the text is built by the page, always in straight quotes ("No jobs found for 'gutter'.").
3. `NoMatch` draws the line in the given heading level, centred, with the shared spacing, and the hint under it only when one is given. A screen with an action (Add 'Lin' as a new customer, Add new item) projects it as content under the line.
4. Clearing the search shows the list again.

## 3. Alternatives

### Title style
#### Option A: `title` (22 px bold) for every screen
- **Pros:**
  - Seven of eight screens already use it, and the layouts of Item picker, Estimates and Choose job draw 22 px.
  - It is the style of the other empty states, so a search with no match looks like part of the same family.
- **Cons:**
  - Choose customer is built as `body-strong` (18 px, weight 600), so it would get larger; its layout (`ChooseCustomer-NoFindings-Phone`) draws 20 px bold, a third size.

#### Option B: `body-strong` for sheets, `title` for pages
- **Pros:**
  - Nothing changes visually on any screen today.
- **Cons:**
  - Item picker and Choose job are sheets too and use 22 px, so "sheets use the smaller one" is not even true now. It would need a prop for the style, which is the difference the issue wants to remove.

### Heading level
#### Option A: a `headingLevel` input, 2 or 3, default 2
- **Pros:**
  - A page has `h1` for its title, so the line is `h2`; a sheet has its own `h2` title, so the line is `h3`. The heading outline stays right on every screen, as today.
- **Cons:**
  - One more input; the template needs a `@switch` for `h2` and `h3`.

#### Option B: one level for all
- **Pros:**
  - No input.
- **Cons:**
  - Either the sheets get a second `h2` next to their title, or the pages skip a level. Screen reader users navigate by headings.

### How Jobs, Estimates and Choose job use the component
These three show the line through the `empty` state of `ScreenState`, which has no place for a component. Customers and My Items already draw it inside the content template.

#### Option A: the content template draws it; `empty` is only for "nothing yet"
- **Pros:**
  - The same pattern as Customers, Archived customers and My Items, so all screens end up wired one way.
  - `ScreenState` does not change.
  - The page's `empty` computed shrinks to the "yet" texts only; no more `text: ''` and no `search ? … : …` branches.
- **Cons:**
  - Each of the three pages changes its `state` computed: with a search text and no match it is `content`, not `empty`. The Estimates counter ("0 estimates found") is shown in both states, so it is not affected.

#### Option B: `ScreenState` gets inputs for the no-match case and draws the component itself
- **Pros:**
  - The three pages change very little.
- **Cons:**
  - `ScreenState` learns about search, and a shared component now depends on another one. The inputs (`emptyNoMatch`, `emptyHint`) duplicate the component's own.
  - Customers and My Items would still draw it a different way.

### What to do with `.empty-plain` in `ScreenState`
The issue says to remove it "if nothing else needs it".

#### Option A: keep it, with a new comment
- **Pros:**
  - Three states still use it: "No estimates yet." on the Estimates tab, "No invoices yet." on the Invoices tab and "No jobs without an estimate or an invoice." in Choose job. They have no icon, so without it they would get the 64 px top padding made for the icon.
- **Cons:**
  - The old comment ("a search with no match") must be rewritten.

#### Option B: remove it
- **Pros:**
  - Less CSS.
- **Cons:**
  - The three states above move down by 40 px and no longer match the layouts of 4.13 and 4.14 as built.

### Choose customer's `margin-block: auto`
Today the line is centred vertically in the free space of the sheet.

#### Option A: drop it; the line sits under the search field like everywhere else
- **Pros:**
  - "The line sits at the same height on every screen" (the issue's spacing test). The component has one padding and no per-screen margin.
- **Cons:**
  - The Choose customer layout draws the line centred in the sheet, so it moves up on a tall phone.

#### Option B: keep it with a rule on `app-no-match` in `choose-customer.scss`
- **Pros:**
  - The screen looks as today and as its layout.
- **Cons:**
  - A per-screen exception to the shared spacing, the thing this task removes.

## 4. Chosen approach and why
1. **Title style: Option A, `title` (22 px bold) in the component; Choose customer keeps its `body-strong` look through CSS variables.**  
   **Reason:** one style is the point of the task, and no screen may change its look (developer's decision, 10 Dec). Seven of eight screens already use `title`; Choose customer, which is built as `body-strong` (18 px, 600), sets `--no-match-title-font-size`, `--no-match-title-font-weight` and `--no-match-title-line-height` in `choose-customer.scss`, and the component reads them with the `title` values as the fallback.

2. **Heading level: Option A, a `headingLevel` input (2 or 3, default 2).**  
   **Reason:** keeps the outline right in pages and in sheets, which is what the screens do now.

3. **Jobs, Estimates and Choose job: Option A, the content template draws it.**  
   **Reason:** the same wiring as the screens that already work this way; `ScreenState` stays generic and unchanged.

4. **`.empty-plain`: Option A, keep it and reword its comment** ("an empty state with no icon").  
   **Reason:** three icon-less empty states still need it, so the issue's "if nothing else needs it" does not hold.

5. **Choose customer centring: Option B, keep it.**  
   **Reason:** the screens must look as they do now. `choose-customer.scss` keeps `margin-block: auto` on `app-no-match`. This is the one per-screen exception to the shared spacing.

6. **Spacing:** `padding-block: var(--spacing-6)` on the component, as on the screens now; the title has no margin under it, the hint is `ink-secondary` with `spacing-2` above it, and an action (Customers, Choose customer) has `spacing-4` above it. `overflow-wrap: anywhere` on the title and the hint, so a long word wraps at 360 px and at 200% text. No icon, ever.

7. **Tests first:** the failing Vitest tests are written, and seen failing, before the build, as the issue asks; how they are split into commits is the developer's call. `no-match.spec.ts` checks the heading level (2 by default, 3 on request), the text, the optional hint, the projected action, no icon, the padding and `overflow-wrap`. Each screen spec keeps its existing no-match test and now finds `app-no-match`, with the exact text in straight quotes; Customers and Choose customer also keep their button; Choose job checks its hint.

## 5. Risks and impact
1. **Looks do not change on any screen** (developer's decision, 10 Dec). Eight screens are checked in the browser at 360 px and with 200% text against how they look now. The two Choose customer exceptions (the `body-strong` look, centring) stay in its own SCSS; if the BA later agrees to drop them, the screen joins the shared look by deleting two lines.
2. **Estimates tab and Choose job layouts:** the screens as built already have 24 px above the line (`empty-plain`), while their layouts draw 96 px and 64 px. The component keeps the 24 px, so the screens do not change, and the gap to the layouts stays a known difference (section 7).
3. **State change in three pages:** with a search and no match `state` becomes `content`. The Jobs tab (`screenStateOf` with `isEmpty`), the Estimates tab (`state` computed) and Choose job must still show "No jobs yet." or the tab's own text when the list is empty and no search is typed; the existing tests for these cases stay and must pass unchanged.
4. **Existing tests that find `.no-match`, `.no-match-title` or `.empty-title`:** eight specs change their selector. Missing one would pass silently if it checks for absence (`toBeNull()`), so each "no match" test also checks that the text is there.
5. **Accessibility:** the heading levels stay as they are now; the line is not a live region, as today (the Estimates counter already says "0 estimates found"). The action is still a normal button in the tab order.
6. **A search text with a straight quote:** "O'Brien" is shown as "No jobs found for 'O'Brien'." as today; not handled here.
7. **Other places:** the Invoices list and its Choose job (Epic 5) must use the component and not copy the markup again. The rule is added to `.claude/rules/client.md`.

## 6. Technologies
- Angular – 22 (standalone component, signal inputs, content projection, `OnPush`).
- TypeScript – 6.
- SCSS with the project's design tokens (`typography('title')`, `--spacing-*`).
- Vitest with jsdom.

## 7. Questions for the BA/QA intern
- **Requirements:** Choose customer's line is built centred in the sheet and in 18 px semibold, and its layout draws 20 px bold, unlike the other screens. It stays as built in this task. Should it join the shared look (under the search field, 22 px) later?
- **Layouts:** the layouts of the Estimates tab (`estimates_no_match`, 96 px above the line) and Choose job (`choose_job_no_match`, 64 px) draw more space above the line than the 24 px of the built screens and the issue. Keep 24 px everywhere and leave the layouts as they are, or redraw them in a later pass?
- **Acceptance criteria:** "the same spacing at 360 px and at 200% text": the check is the same distance from the search field (or from the counter, on the Estimates tab) to the line on every screen. Is that the right check?
- **Future considerations:** should a search with no match be announced to a screen reader (`role="status"`) on every screen? It is not today.

## 8. Estimate
5.5 hours.

- Failing tests: `no-match.spec.ts` and the eight screen specs - 1.5;
- The component - 0.5;
- Replace the copies drawn by the five screens that had their own markup (Customers, Archived customers, Choose customer, My Items, Item picker) - 1.0;
- Jobs, Estimates tab and Choose job (the `state` and `empty` computeds, the template) - 1.0;
- `.empty-plain` comment, `.claude/rules/client.md` - 0.2;
- Check the look at 360 px and 200% text on eight screens - 0.8;
- `npm run check` and a buffer - 0.5.
