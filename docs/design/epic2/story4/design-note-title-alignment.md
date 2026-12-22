# Design Note: BUG-036. The item menu, the Job … menu and Choose customer follow the one title rule
**Task:** [BUG-036 Titles don't follow one alignment rule: the item menu and the Job … menu are centred and not bold; Choose customer is on the left under "‹ New job"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/694) (Story 2.4: "My Items"; also Stories 3.5–3.6, the Job … menu, and 3.2, Choose customer)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-21

## 1. What this touches
On 21 Dec 2026 the BA set one rule for every title: on the left everywhere (tab screens, every bottom sheet, dialogs, sign-in screens), centred only where "‹ <previous screen>" is on the left, and bold at the size that kind of screen already uses. Three places don't follow it: the My Items row menu and the Job **…** menu show their title centred at 18 px, weight 600; Choose customer shows "Choose customer" on the left under "‹ New job".

**Cause.**
- Both menus use the compact sheet of `shared/ui/sheet/`. Since Design Note 2.4-T4c its compact title is centred, in the `body-strong` role (18 px, 600). The `titleAtStart` option, added for the Reject sheet (Design Note 4.8-T2), puts the title on the left but also makes it 22 px (`title`).
- Choose customer has its own header, `shared/ui/back-header/`, which puts the title under the back with `align-items: flex-start`. It was built from the Choose customer layouts of 3.2-T2a, which drew it on the left.

**The sources agree with the issue** (`origin/main`, 21 Dec 2026):
- `DESIGN.md`, Components › Feedback › **Title alignment** (BA decision, 21 Dec 2026): the rule above; "On a sheet a long title stays on one line before ✕"; it names the old look of the two menus and of Choose customer as "was". **Row menu (three-dot button)**: "the item name as a bold 18 px title".
- `EXPERIENCE.md`, Header: the screen title on the left; one level down, "‹ <previous screen>" on the left, and on the Job screen the title in the center. The Customer picker row: "‹ New job" on the left and the title "Choose customer"; it doesn't say where the title sits.
- `qa/bugs/epic-2/2.4-my-items/bug-2.4-title-alignment-mockups.pdf` (19 pages; the card names pages up to 11): pages 6–8 (item menu, three names) and 10 (Job … menu): the title on the left, bold, the same size; page 11: "Choose customer" centred on its own row under "‹ New job", which stays two rows. Pages 2–5, 9 and 12–19 are marked "no change".

**Which sheets change.** Only three sheets in the app are compact: the My Items row menu (`item-menu`), the Job … menu (`job-menu`) and the Reject sheet "What would you like changed?" (`customer-reject-sheet`, with `titleAtStart`). The first two change; the Reject sheet keeps its look. No other sheet uses the compact title.

**What changes** (client only):
- `sheet.scss`: the compact header puts the title at the start (`justify-content: flex-start`, padding 16 px at the start and 56 px at the end: all of ✕'s 48 px target and its 8 px from the edge; the old 48 px left the last 8 px of a long title under the ✕ button), and the compact title is `body-strong` with `font-weight: 700` (18 px bold, as the app already does on the Estimate sheet and the Customer's end cards) and `text-align: start`. `title-at-start` keeps only what is its own: the 22 px `title` role. Its alignment rules go, as the compact default now does the same.
- `back-header.scss`: the title fills its row and is centred (`align-self: stretch`, `text-align: center`), as the shell's header centres a title on its own row under the back (`two-row-bar` in `screen-header.scss`). The back stays at the start and the two rows stay. `BackHeader` is used only by Choose customer.
- Comments that say the compact title is centred: `sheet.ts` (the class comment and the `titleAtStart` input), `sheet.scss`; and `back-header.ts`, which says "the title under it".
- Tests: `sheet.spec.ts` and `back-header.spec.ts` (section 2).
- `.claude/rules/client.md`: the line about the sheet, which says `titleAtStart` left-aligns the compact title.
- Layouts (ours, not the BA's): every source re-renders to its current PNG to the pixel (Chrome headless, 360 px, 1x), except the My Items menu:
  - the four Job menu sources (`job_menu_full`, `job_menu_no_delete` in `docs/design/epic3/story6/job-edit/project/`, `job_active_menu`, `job_canceled_menu` in `docs/design/epic3/story5/job-status/project/`): the title goes to the left; it is already 18 px bold there. Exported again to `layouts/job-edit/` and `layouts/job-status/`.
  - `MyItems-Menu-Phone.dc.html` (`docs/design/epic2/story4/my-items/project/`): the title goes to the left. Its header still draws the icon-only back that BUG-019 replaced in the PNG by hand, so the source gets the header the PNG shows ("‹ More", "My Items" centred, the bell); it then matches the old PNG everywhere outside the title but for 31 pixels of anti-aliasing. Exported again to `layouts/my-items/my_items_menu_360.png`.
  - the eleven Choose customer sources (`docs/design/epic3/story2/choose-customer/project/ChooseCustomer-*-Phone.dc.html`): the title is centred. Exported again to `layouts/choose-customer/` (`choose_customer_new_duplicate_360.png` at its own 360 × 860).

**Not changed:**
- The Reject sheet: still on the left at 22 px (`titleAtStart`), as page 5 of the mockups shows.
- How a long title wraps (section 3).
- The other sheets (forms, pickers), confirm dialogs, sign-in screens and the shell's header: they already follow the rule (mockup pages 2–5, 9, 12–19).
- `layouts/delete-customer/choose_customer_gone_360.png`: its source draws the app's own built components (`components.js`), which can't be edited by hand; it keeps the old title until that bundle is built again.
- The menu layouts keep their other old details (the grab handle, no ✕): they predate the BA decision of 10 Dec 2026, and this bug is only about the title.
- BA/QA documents. The server, the API and the database.

## 2. Data flow
Only the look of three titles changes; no data moves differently.

1. The Provider taps ⋮ on a My Items row or **…** on the Job screen; the page renders `<app-sheet [compact]="true" [heading]="…">`.
2. The compact sheet draws the title at the start of its header, 18 px bold, with ✕ at the end.
3. The Provider taps the Customer row of New job; Choose customer renders `<app-back-header backLabel="New job" heading="Choose customer">`, with the title centred on its row under "‹ New job".

**Tests that fail before the fix:**
- `sheet.spec.ts`: a compact sheet's title is `start`, weight 700, in the `body-strong` size (18 px), and its header is `flex-start` with room for ✕ at the end; the `titleAtStart` test and the compact test stop saying "centred title".
- `back-header.spec.ts`: the title's `text-align` is `center` and it stretches across its row.

Added after the review, passing already before the fix: with `titleAtStart` (the Reject sheet) the title is `start` in the `title` size (22 px); the back header keeps the back at the start.

jsdom reads the components' declared styles (as `no-match.spec.ts` and `document-totals.spec.ts` do) and keeps `var(…)` as written, but draws nothing, so these checks read the declared alignment, weight and size. Where the title really sits, how bold it looks and how a long title wraps beside ✕ are checked by hand at 360 px and at 200% text.

## 3. Alternatives

### How the compact sheet gets the menus' title

#### Option A1: Change the compact default (left, 18 px bold); `titleAtStart` keeps only the 22 px
- **Pros:**
  - The rule is "on the left everywhere", so a centred compact title has no user left; the two menus need no change.
  - The Reject sheet keeps its look with no change to its code.
- **Cons:**
  - `titleAtStart` no longer says what it does (the size, not the side); renaming it would touch the Reject sheet and its tests, so it stays and its comment says so.

#### Option A2: A new option (for example `menuTitle`) set by the two menus
- **Pros:**
  - The default compact look doesn't change.
- **Cons:**
  - It keeps a centred title nobody may use, and every new compact sheet would have to remember the option.

### Choose customer

#### Option B1: Centre the title in `BackHeader`
- **Pros:**
  - One rule in the one component that draws a title under a worded back; Choose customer is its only user.
- **Cons:**
  - None for today's screens.

#### Option B2: Move Choose customer to the shell's header
- **Pros:**
  - One header for every screen with a back.
- **Cons:**
  - Choose customer is a panel with no route over the New job sheet, not a screen of the shell; it would need a new route or header handling. Far bigger than this bug.

### A long title on a menu

#### Option C1: Keep it wrapping, as now
- **Pros:**
  - A name or Job description of up to 100 characters stays readable in full on a phone at 200% text; our menu layouts already draw the long Job description wrapped.
  - Moving the title to the start gives it 24 px more width (72 px of padding instead of 96 px), so every name that fits on one line today still does (mockup page 8).
- **Cons:**
  - A title too long for one line wraps instead of "staying on one line before ✕".

#### Option C2: One line, cut with "…"
- **Pros:**
  - Matches the words "stays on one line" literally.
- **Cons:**
  - The Provider can no longer read the whole name of the item or Job the menu acts on, the opposite of how the delete dialog shows a long name in full.

## 4. Chosen approach and why
1. **The compact sheet: Option A1.**  
   **Reason:** The rule leaves no place for a centred sheet title, so the default should follow it; the Reject sheet already has what it needs.

2. **Choose customer: Option B1.**  
   **Reason:** The same centring the shell uses for a title on its own row, in the one place that draws it, with no new header.

3. **A long title: Option C1.**  
   **Reason:** The prompt asks to keep today's behaviour; every title of the mockups fits on one line with it, and a longer one stays readable. The question is in section 7.

## 5. Risks and impact
1. **Large text and 200% zoom:** the title keeps `overflow-wrap: anywhere` and room for all of ✕'s target at the end (in `rem`, so it grows with the text), so it wraps before ✕ and never runs under it; checked by hand.
2. **The Reject sheet:** its header loses its own alignment rules, now the compact default; its look must not change (22 px, on the left). `sheet.spec.ts` checks its declared alignment and size; how it looks is checked by hand.
3. **Desktop and tablet:** the compact sheet is a centred dialog from 1024 px; the title now sits at its start, like every other sheet. Choose customer keeps its two rows at every width and centres the title in the page column; the shell's header puts a short title beside the back when it fits. The mockup shows only 360 px, so the two rows at wider widths stay as they are, as before this bug.
4. **The files of others:** `sheet.ts`, `sheet.scss`, `sheet.spec.ts` (Andriy Kravchenko); `item-menu` and the Job status menu layouts (Andriy Kravchenko); `job-menu` and the Job edit layouts (Nazarii Horchynskyi); `customer-reject-sheet` (Nazarii Horchynskyi, not edited); `choose-customer` and its layouts (Roman Melnychuk, Andriy Kravchenko, Nazarii Horchynskyi). `back-header` is Roman Melnychuk's.
5. **QA:** no test case in `qa/test-cases/` says where the menu title or the Choose customer title sits, so none needs an update.

## 6. Technologies
- Angular – 22, TypeScript – 6, SCSS; Vitest with jsdom.
- Google Chrome headless for the PNG export, 360 px wide at 1x, at each PNG's own height (800 px, 860 px for the duplicate warning).
- No new package; no server change.

## 7. Questions for the BA/QA intern
- **Requirements:** `DESIGN.md` and the issue say "on a sheet a long title stays on one line before ✕". Today a title too long for one line wraps to the next line, still before ✕ (our menu layouts draw a long Job description on three lines). Does "stays on one line" mean "doesn't run under ✕" (as now), or should a longer title be cut with "…"?

## 8. Estimate
1 Hour, done by Claude Code; the developer's review is not included. For comparison, BUG-034 (one band, its tests and two layouts drawn again) was estimated at 1 h.

- tests and the fix - 0.2;
- the layouts: 16 sources and the export - 0.4;
- review, fixes and `npm run check` - 0.4.
