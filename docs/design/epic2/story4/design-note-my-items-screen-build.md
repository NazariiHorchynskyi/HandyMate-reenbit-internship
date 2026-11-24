# Design Note: 2.4-T4c. Build the My Items screen
**Task:** [2.4-T4c Build the My Items screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/160) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-20

## 1. What this touches
**Client only.** 2.4-T4c fills the stubs of 2.4-T4b so that its 16 tests pass unchanged and the screen matches the 2.4-T4a layouts (`layouts/my-items/`). Names, DOM and branches are fixed in the [2.4-T4b note](design-note-my-items-screen.md); this note covers only what it left open.

- **Screen:** the page, the shared `ItemRow` and `ItemMenu`, and the "My Items" row in More → Settings.
- **Generated client:** `catalog-item.ts` re-exports the generated types, and `CatalogItemService.list()` calls `CatalogItemsClient` (both in the base since 2.4-T1b).
- **Shared `Sheet`:** an opt-in `compact` mode for the item menu.
- **Icons:** `more-vertical` (⋮) and `tag` (the empty state) are added to `Icon`, which had neither.

`Sheet` and `Icon` are the only changes outside My Items and the shared row.

**Not in this task:** the Add and Edit form (2.4-T5), delete (2.4-T6), the Item picker (2.5-T1), the server, the money input (2.4-T3b).

## 2. Data flow
1. The Provider taps **My Items** on More and `/more/my-items` opens.
2. The page reads `CatalogItemService.list()` with a plain subscription into signals (loading, error, empty or content; section 9 says why not `rxResource`).
3. Rows are `searchItems([...items].sort(compareItemNames), text)`, filtered on every key.
4. Each `<app-item-row>` shows the badge, name, price (`formatCurrency`) and tax status; ⋮ sits in the row's end slot.
5. A tap on a row sets `editing`; ⋮ opens `<app-item-menu>`, whose **Edit** and **Delete item** set `editing` or `deleting`.
6. The menu closes on the scrim, Esc, ✕ or a swipe down on its handle.

## 3. Alternatives

### Swipe down to close the item menu
The epics ask for it; the shared `Sheet` has no gesture and `customer-form` also uses it.

#### Option A: opt-in `compact` input on `Sheet`, off by default
- **Pros:**
  - The gesture sits next to the dialog it moves; other sheets are unchanged.
- **Cons:**
  - A shared file changes.

#### Option B: the gesture inside `ItemMenu`
- **Pros:**
  - `Sheet` is untouched.
- **Cons:**
  - `ItemMenu` would reach into `Sheet`'s DOM; a markup change there breaks the swipe silently.

### The look of the menu
The layout is a sheet as high as its content, with a grab handle; `Sheet` is 90% high.

#### Option A: `compact` also sets content height, the handle and a centred title
- **Pros:**
  - Matches the approved layout; the drawn handle works.
- **Cons:**
  - One input mixes height, handle and swipe.

#### Option B: `Sheet` as it is
- **Pros:**
  - No change to `Sheet`.
- **Cons:**
  - Two buttons in a screen-high sheet, against T4a.

## 4. Chosen approach and why
1. **Swipe and look: Option A for both (`compact` on `Sheet`).**  
   **Reason:** the developer decided on 2026-11-20 to keep the swipe, as the epics say, for the item menu only. A default of off leaves every other sheet as it is. ✕ stays (2.4-T4b, decision 2).
2. **The gesture:** touch and pen only, from the handle and title bar only (so buttons and scrolling are untouched). The sheet follows the finger down; it closes past a third of its height or on a fast flick by emitting `closeRequested`, else it slides back. After a close it is not moved back until the next render, so it does not flicker; a parent that keeps it open gets the slide back then. A new touch ends a swipe whose end never came. From 1024 px there is no handle and no swipe.
3. **Tests:** swipe tests go into `sheet.spec.ts` in this task (an exception to "tests first"); the 16 tests of 2.4-T4b stay as they are.

## 5. Risks and impact
1. **`Sheet` is shared:** `customer-form` must behave as before; `sheet.spec.ts` and the Customers tests pass unchanged.
2. **jsdom has no real touch:** tests use synthetic pointer events; a phone or device-mode check is manual, together with long names and `$999,999.99` at 360 px and 200% text.
3. **Swipe is never the only way:** the scrim, Esc and ✕ stay (UX-DR46).
4. **Layout differences:** ✕ in the menu is not in the layout; the client sees it at the sprint review.
5. **Shared row:** the Item picker (2.5) reuses it, so its DOM and end slot are a contract.
6. **Branch contents:** after the rebase onto the tip of the 2.4-T4b branch (`task/my-items-screen-tests-#159`), the branch holds only this task's commits on top of it (the other tasks' commits it carried before were already in the base). The PR goes into that branch. It is over 1,000 lines (section 9), so the `Sheet` change goes first in its own PR if the reviewer asks.
7. **No `rxResource`:** the page reads the list with a plain subscription (section 9). A change back to `rxResource` needs a change in the More test that opens My Items.
8. **Controls without a result yet:** a row tap, Edit and Delete item only set `editing` and `deleting`, and **Add new item** has no handler, until 2.4-T5c and 2.4-T6c. More → My Items is reachable before then, so this PR should not reach production without them.

## 6. Technologies
- Angular – 22.2.
- Vitest – 5.0 with jsdom 30.
- TypeScript – 6.0.
- NSwag-generated client – `CatalogItemsClient`, `CatalogItemResponse`.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** is a swipe on the handle and title bar enough, or must it work from anywhere on the sheet?
- **Future considerations:** should other bottom sheets get the handle and swipe later?

## 8. Estimate
2 hours.

- Page with states, search and rows, shared row and item menu – 0.75 h;
- `Sheet` compact mode and swipe with tests – 0.5 h;
- More row, route, generated client swap – 0.15 h;
- Manual browser check – 0.25 h;
- Review, `npm run check`, docs – 0.35 h.

## 9. Progress
### 2.4-T4c
- **2026-11-20, built** as in sections 3 and 4: the `compact` `Sheet` (handle, content height, centred title, swipe down), the shared `ItemRow`, `ItemMenu`, `MyItemsPage`, the My Items row in More, the generated client swap and the icons `more-vertical` and `tag`.
- **Deviation from section 2, step 2:** the page reads the list with a plain subscription into signals, not `rxResource`. With a resource the More test "opens My Items when its row is tapped" times out: the unanswered request keeps the app unstable for `whenStable` (tried both). The list is still loaded once per visit and **Try again** loads it again. The 16 tests of 2.4-T4b are unchanged.
- **Tests:** 14 new in `sheet.spec.ts` (`compact`: swipe past a third, title bar, slide back, flick and its minimum distance, tap, swipe up, mouse, buttons and body, cancel, destroy mid-swipe, a new swipe after a lost end, slide back when the parent keeps it open, desktop) and one in `my-items-page.spec.ts` (the Taxable chip). `npm test`: 1,731 of 1,731 pass.
- **Review:** three independent passes (blind, edge cases, verification gaps); the findings are triaged in the BMAD spec. Fixed: stale stub comments, three missing tests, a lost swipe end blocking the next swipe, the flicker on close.
- **Checks:** `npm run lint`, `format:check` and `build` pass (the one build warning is the existing budget in `company-profile-form.scss`). `npm audit --audit-level=high` passes: no high or critical findings; 9 moderate ones in the existing lockfile, which this task does not change.
- **By hand** (at 360 px, a throwaway mock API): the list, the menu, empty, error and loading look like the layouts; a 100-character name and `$999,999.99` wrap with no overflow, also at 32 px root font; the swipe with synthetic touch events. **Not done:** real touch on a phone, and keyboard focus on the row and ⋮.
- **Size:** 22 files, +1,188/−69 against the base (about 1,022 lines of code and tests; the `Sheet` part is +422/−6).
- **Actual:** to be filled in.
