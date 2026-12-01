# Design Note: 4.2-T2. Tests: Item picker: Choose items
**Task:** [4.2-T2 Item picker: Choose items](https://github.com/Reenbit/camp-2026-mmartsinko/issues/361) (Story 4.2: "Line items on an Estimate", GitHub #245)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
**Client only, tests first**, step 2 of 3 of the card (layouts, then failing tests, then the build). The failing Vitest tests for the reworked Item picker of 2.5 in `shared/items/item-picker/`, the Save to My Items card of the shared checkbox and the check icon of the shared toast, written against the approved layouts (`layouts/estimate-line-items/`, `design-note-item-picker-choose-items-layouts.md`, section 4). Stubs only, so every new or rewritten test compiles and fails. Nothing is built.

**This task changes a built component.** The card asks to "update the picker tests (2.5) to the new behaviour", so the 2.5 picker specs are rewritten on purpose; each changed or removed test is listed in section 4.4.

**The layouts win over the mockups** (the BA's answer, 2026-12-01): the title on the left, no grab handle, separate item cards with a square checkbox.

**Base.** `task/item-picker-choose-items-tests-#361` from `task/item-picker-choose-items-layouts-#361`; `origin/feature/4.2-estimate-line-items` had no new commits.

**Not in this task:** building anything (step 3); the Estimate form and its Line item rows, which pass the room left in (4.2-T3); the server limit (4.2-T1).

## 2. Data flow
What the tests describe (the build makes it true):
1. The caller (the Estimate form of 4.2-T3) shows `<app-item-picker [items]="…" [roomLeft]="20 - lineItems" (done)="…">`.
2. The sheet "Choose items" shows the search field (placeholder "Search", named "Search items"), **Add new item**, then My Items A–Z, each row a checkbox; Cancel and Save in the footer, Save inactive.
3. A tap on a row ticks it, another unticks it; the ticks keep the tap order and survive a new search. A tick past `roomLeft` isn't made and "You can add N more items." shows (N = `roomLeft`).
4. **Save** emits `done` with `{ kind: 'added', items }` in the tap order; **Cancel**, ✕, Esc and the scrim emit `{ kind: 'closed' }`. The caller removes the picker.
5. **Add new item** shows the shared Add new item form in place of the sheet, **Save to My Items** ticked on its own card. Its Save emits `added` with the one new item (the server's answer when ticked, as typed when not); when ticked, the picker also shows the toast "Saved to My Items." through `ToastService` (6 s, polite, with a check icon).

## 3. Alternatives

### A. How the picker learns the limit
#### Option A1: an input with the room left (`roomLeft`), worked out by the caller
- **Pros:**
  - The card's build says so ("the picker takes the room left … as an input"); the picker knows nothing about Line items or the 20.
  - One number to test: `roomLeft = 2` gives "You can add 2 more items.".
- **Cons:**
  - The caller must do the subtraction (one line in 4.2-T3).
#### Option A2: an input with the count of Line items, the 20 inside the picker
- **Cons:**
  - The Estimate's limit (a server rule of 4.2-T1) would live in a shared component used by Invoices later too.

### B. What the picker returns
#### Option B1: keep the one `done` output and `ItemPickerResult` (`added` / `closed`) of 2.5
- **Pros:**
  - Save, Cancel and Add new item fit it as they are; nothing new for the caller to wire.
- **Cons:**
  - None found.
#### Option B2: separate outputs (`saved`, `canceled`, `itemAdded`)
- **Cons:**
  - Three handlers in the caller for what is one "close the picker with this" event.

### C. Who shows "Saved to My Items."
#### Option C1: the picker, through the shared `ToastService`, after the form's `saved`
- **Pros:**
  - Only the picker opens the form with Save to My Items; My Items keeps its form with no toast.
  - The toast outlives the picker, as the service is the shell's.
- **Cons:**
  - The picker needs `ToastService` provided (the shell does; the specs provide it).
#### Option C2: the shared form, when `saveChoice` is on
- **Cons:**
  - The form says "No toast" today; the caller can't tell a toast is coming.
#### Option C3: the caller (the Estimate form)
- **Cons:**
  - `added` doesn't say whether the item was saved, so the result type would need a flag.

### D. How the tests find the Save to My Items card
The card is a look: light blue, bold label, kept when unticked. jsdom has no layout or computed design tokens.
#### Option D1: the shared checkbox gets an input `card`; the tests find the card by the class `card` (the one exception, as `empty-row` in 4.1-T2)
- **Pros:**
  - The tests can check that the box, label and hint are on one card, that a tap on the card itself toggles it and that the card stays when unticked.
- **Cons:**
  - The class name is fixed by the tests.
#### Option D2: no test, manual check only
- **Cons:**
  - "A tap anywhere on the card" would not be checked.

## 4. Chosen approach and why
1. **The limit: A1**, `roomLeft = input.required<number>()`. **Reason:** the card; the picker stays free of Estimate rules.
2. **The result: B1**, `done` and `ItemPickerResult` unchanged; Cancel joins ✕, Esc and the scrim as `closed`. **Reason:** nothing new for the caller.
3. **The toast: C1.** **Reason:** the only place that knows the item was saved to My Items from the picker.
4. **The card: D1.** **Reason:** the card's "a tap anywhere on the card" is checked; the colours, bold label and position are for the manual check.
5. **Stubs**, so the tests compile and fail on an assertion:
   - `shared/items/item-picker/item-picker.ts`: `roomLeft = input.required<number>()`, not used yet.
   - `shared/ui/checkbox/checkbox.ts`: `card = input(false)`, not used yet; the form sets it in the build.
   - **The toast's check icon:** no stub needed; the test looks for one decorative `svg` (hidden from screen readers) in the toast, so the build chooses how to draw it.
   - **The picker's toast:** no stub; the specs provide `ToastService` and put `ToastOutlet` in the stub caller.
6. **How the tests look:** as in 2.5, a stub caller, everything found by role, accessible name and visible text; the one class is `card` (D1) next to the existing scrim. The search field is found by its accessible name "Search items" (an `aria-label`, `aria-labelledby` or `<label>`), as it has no visible label now. "Save inactive" is `disabled` or `aria-disabled="true"`, so the build picks one. Sample data as in 2.5 (made up).

### 4.1 The picker (`item-picker/item-picker.spec.ts`, 19)
Layout
- **rewritten:** opens as the dialog "Choose items" with ✕; then, in this order, the search field "Search items" with the placeholder "Search", **Add new item**, the rows in My Items order with badge, price and Tax status, none ticked; Cancel and Save; no "Actions for" menus;
- **helper only:** the focus is in the dialog but not on the search field;
- **rewritten:** Add new item is shown whatever the search (a match, no match) and the ticks.

Ticking
- **rewritten:** a tap ticks, another unticks; a row ticked again goes to the end (Save returns it last);
- **helper only:** several rows ticked;
- **rewritten:** the ticks survive a new search, and Save after a search returns them in tap order.

Save and Cancel
- **new:** Save is inactive with nothing ticked and a tap returns nothing; one tick makes it active; unticking all makes it inactive again;
- **rewritten:** Save returns the ticked items in the tap order and the caller removes the picker;
- **rewritten:** an item added before can be ticked and returned again;
- **new:** Cancel with ticks returns `closed` at once (no "Discard changes?"), and the next open has nothing ticked;
- **rewritten:** ✕ and Esc with ticks return `closed`, and the next open has nothing ticked and Save inactive.

Limit
- **new:** with `roomLeft` 2, two ticks are made, the third isn't, and "You can add 2 more items." shows; Save returns the two;
- **new:** the limit counts ticks across a search, and after an untick the next tick is made again;
- **new:** with more room than items every row ticks and no "You can add" shows.

Empty and form
- **rewritten:** "No items found." with no rows, Add new item still shown, Save inactive;
- **rewritten:** "No items yet" and "Add your first item." with Add new item, which opens the form and returns nothing;
- **helper only:** opened again, the list has no deleted item;
- **helper only:** the focus goes back to the caller's button after Add new item, Cancel and ✕;
- **helper only:** Save and a second submit in one tick return one item (box unticked);
- **helper only:** one result when the form reports two.

### 4.2 Add new item from the picker (`item-picker/item-picker-add-item.spec.ts`, 16 changed + 4 new)
- **new:** Save to My Items sits on its card (class `card`) with its label and hint, ticked;
- **new:** a tap on the card itself unticks it and another ticks it; the card is still there unticked;
- **new:** Save with the box ticked shows "Saved to My Items." once (`ToastService.show`), in the polite live region of the outlet, with a check icon and no button; the 6 s is `TOAST_DURATION_MS`, pinned by `toast.service.spec.ts` ("lasts 6 seconds");
- **new:** Save with the box unticked shows no toast.

### 4.3 Shared parts
- `ui/checkbox/checkbox.spec.ts`, **new:** with `card`, the box, label and hint are inside one element with the class `card`; a tap on the card toggles the box; the card stays when unticked.
- `ui/toast/toast-outlet.spec.ts`, **rewritten:** the toast holds its text and one decorative check icon, and no button, link or role.

### 4.4 Existing tests that change
**`item-picker.spec.ts`.** Every test changes through the helpers: the dialog is found by "Choose items", not "Add item" (the card's title); the search field by its accessible name, not a visible `<label>` (the layouts); the caller passes `roomLeft` (the new required input); `ToastService` is provided (C1). Besides:
- "opens as the dialog "Add item" with ✕, the search field and the rows in My Items order, none checked" → the title, the order of search, Add new item and rows, Cancel and Save (card, 2.).
- "checks a row on a tap and unchecks it on another tap; a row selected again goes to the end" → Save in place of "Add 2 items" (the footer is Cancel and Save).
- "keeps the selection across a search" → Save in place of "Add 3 items".
- "shows only Add new item with nothing selected, whatever the search" → "shows Add new item whatever the search and the ticks" (Add new item is always shown, at the top).
- **removed:** "shows only "Add 1 item" with one row selected and only "Add 3 items" with three" and "shows Add new item again when every row is unselected": there is no worded count button any more; the new Save test covers active and inactive.
- "shows "No items found." and no rows when the search matches nothing" and "shows "No items yet" … for an empty list" → Add new item and an inactive Save in place of the one footer button.
- "returns the selected items in the order they were tapped and goes away on Add 3 items" and "lets an item that was already added be selected and returned again" → Save.
- "returns closed on ✕ and on Esc with items selected, and opens again with nothing checked" → Save inactive in place of "Add new item".
- Changed only through the helpers: "opens with the focus inside the dialog but not on Search items…", "checks several rows", "shows the new list when opened again without an item that was deleted", "gives the focus back to the caller's button on close after Add new item and Cancel", "returns one item when Save and a second submit come in the same tick…", "returns one result even when the form reports two…".

**`item-picker-add-item.spec.ts`.** All 16 tests change only through the helpers (the picker's title "Choose items", the search field by accessible name, `roomLeft`, `ToastService` and the outlet in the caller): "opens on Add new item with nothing selected…", "opens the same form from an empty catalog", "does not carry the search text into Item name", "Save on the empty form sends and returns nothing…", "checked: sends the item once…", "unchecked: sends nothing and returns the typed item…", "checked and no connection…", "after a failed save, unchecking the box…", "a second Save while the first is on its way…", "%s on a changed form asks "Discard changes?"…", "Keep editing after %s…", "the scrim does nothing on a changed form…", "opens an empty form again after a failed save…", "Discard goes back to the picker…", "%s on an unchanged form goes back to the picker at once…", "unchecking Save to My Items alone is no change…".

**`toast-outlet.spec.ts`:** "holds text only: no button, link, icon or role" → "holds its text and one decorative check icon: no button, link or role" (the card's build: the check icon on the shared toast).

No test of My Items, the shared form (`item-form*.spec.ts`), the item row or the toast service changes.

**Pass at once:** none. The picker specs fail on "No dialog named "Choose items"" (and the new ones on their assertions), the checkbox test on the missing `card`, the toast test on the missing icon. Every other test stays green.

### 4.5 The BA's open questions (card, "Open")
- **1. Ticked items with a new one:** every Add new item test opens the form with nothing ticked, so the result is the new item alone under either answer; "ticked + new" is not tested.
- **2. When "You can add N more items." shows, and the text for N = 1:** tested only after a refused tick (true under either answer), never its absence right after the last allowed tick; N = 1 is not tested.
- **3. Add new item with no room:** not tested; the Add new item tests use `roomLeft` 20.

### 4.6 PR size
2.5 tests (12 tests, a stub caller) and 4.1-T2 tests (36 tests, +1,748 in two PRs) are the closest. Here: 10 new tests and rewritten helpers, about +500/−150 with this note, under the 1,000 limit: **one PR**, two commits if it splits naturally (stubs and shared parts; then the picker specs), each compiling.

## 5. Risks and impact
1. **CI red by design** until the build: the PR must not reach a long-lived branch alone.
2. **The tests fix some build choices:** `roomLeft` as a required input, `done` unchanged, the picker showing the toast through `ToastService`, the checkbox's `card` input and class, the accessible name "Search items". The markup inside is free.
3. **The picker now needs `ToastService`:** provided by the shell; any future caller outside the shell would fail with `NullInjectorError` (as the customer form).
4. **The shared toast changes for every screen:** the check icon on "Saved.", "Customer saved." too (the card); DESIGN.md says a dark block with no icon, and the layouts note's BA question (every toast or only the Estimate's) is still open. The build may need a variant if the BA answers "only Estimates".
5. **jsdom has no layout:** the square box, the light blue rows and card, the bold label, the warning box, the toast's white card and its place 16 px above the Estimate form's buttons, and 200% text are for the manual check.
6. **The toast's 6 s** is checked through `TOAST_DURATION_MS` and the service spec, not by waiting in the picker spec (fake timers don't mix with the form's async saves).

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3.

## 7. Questions for the BA/QA intern
The card's three open questions stay open (section 4.5) and the layouts note's question on every toast (section 5.4); no new ones.

## 8. Estimate
45 min, compared with 3.8-T2 tests (25 tests, about 15 min actual) and 2.5-T2b tests (12 tests with the same stub caller, estimated 1 h 15 min): 10 new tests, but two existing specs rewritten and every changed test listed.

- design note – 15 min;
- stubs, checkbox and toast tests – 5 min;
- picker and Add new item specs – 20 min;
- `npm run check`, fixes – 5 min.
