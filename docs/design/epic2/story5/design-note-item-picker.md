# Design Note: 2.5-T1b and 2.5-T1c. Item picker sheet: tests and build
**Task:** [2.5-T1b Tests: Item picker sheet with multiple selection](https://github.com/Reenbit/camp-2026-mmartsinko/issues/169) and [2.5-T1c Build the Item picker sheet with multiple selection](https://github.com/Reenbit/camp-2026-mmartsinko/issues/170) (Story 2.5: "Item Picker")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-20

## 1. What this touches
**Client only.** 2.5-T1b writes the failing Vitest component tests and the stubs of the Item picker; 2.5-T1c builds the picker that makes them pass. The picker is a sheet that lets the Provider choose one or several items from My Items and returns them to the caller (the Estimate editor in Epic 4, the Invoice editor in Epic 5).

**The 2.5-T1a layouts don't exist yet.** The card describes the behaviour fully, so the tests follow the card and find everything **by role, accessible name and text** (`role="dialog"` named "Add item", the field labelled "Search items", `role="checkbox"` with `aria-checked`, the button named "Add 2 items"), never by CSS classes, colours or sizes. Whatever 2.5-T1a draws, it can't break them. The BA's mock-ups `p1.png`–`p4.png` (`_bmad-output/planning-artifacts/stories/My Items_Mockups_2026.11.19/`) show the picker; the title "Add item" comes from them.

- **Stubs (2.5-T1b):** the picker component and its types (section 4.1). An empty template; nothing is emitted.
- **Tests (2.5-T1b):** `shared/items/item-picker/item-picker.spec.ts` (new), with a stub caller inside the spec.
- **Build (2.5-T1c):** the picker's template, styles and logic, and the `selected` input of the shared item row (section 4.2).

**Not in this task:** Add new item from the picker (2.5-T2: the button is shown, but in 2.5-T1c it does nothing), editing items, the Estimate and Invoice editors, any server change. No existing file changes in 2.5-T1b.

## 2. Data flow
1. The caller loads the Provider's items (`GET /api/catalog-items`, through whatever service it can reach) and shows `<app-item-picker [items]="items">` when the Provider taps Add item.
2. The picker sorts them with `compareItemNames` and filters them with `searchItems` on every key (Story 2.4, 2.4-T2b). The selection is a list of item ids in the order they were tapped, kept across searches.
3. A tap on a row adds its id to the selection or removes it; the button reads **Add new item** with nothing selected, **Add 1 item** / **Add N items** otherwise.
4. **Add N items** emits `done` with `{ kind: 'added', items }`: the selected items in selection order, each with name, unit price, type and tax status only. ✕ (and Esc, the scrim) emits `{ kind: 'closed' }`.
5. On either result the caller removes the picker; the selection goes with it, so the next open starts empty.

## 3. Alternatives

### A. Where the picker lives and how it gets the items
`shared/` must not import a feature, features must not import each other, and `CatalogItemService` is in `features/my-items/`.
#### Option A1: the caller passes the items in; the picker is in `shared/items/item-picker/`
- **Pros:**
  - No rule is broken and no code moves; `shared/items/` is already the place for code used by My Items and the picker (`client.md`).
  - The picker is presentational: inputs and outputs only, easy to test.
- **Cons:**
  - The caller (Epic 4) needs the item list, and it can't import `CatalogItemService` from `features/my-items/` either. The move is only postponed.
  - Loading and error while the list loads are the caller's.
#### Option A2: move `CatalogItemService` and `catalog-item.ts` to a shared place, the picker loads by itself
- **Pros:**
  - Every caller gets loading, error and the list for free.
- **Cons:**
  - `shared/` would call the API, against "shared/ holds generic code with no business logic"; a new app-level folder (like `auth/`) needs a rule change.
  - Moves other developers' code before it is needed.
#### Option A3: the picker in `features/my-items/item-picker/`
- **Cons:**
  - Estimates and Invoices would import the My Items feature, which the rules forbid.

### B. Where the selection is announced
The card asks for `aria-checked="true"`; the shared row has one tap target, `button.main`, and an end slot outside it.
#### Option B1: an optional `selected` input on `ItemRow`; when it is set, `button.main` gets `role="checkbox"` and `aria-checked`; the mark in the end slot is only decoration (`aria-hidden`)
- **Pros:**
  - One tap target and one control per row, as on My Items; a screen reader hears "checkbox, checked".
- **Cons:**
  - Changes the shared row (built by Andriy in 2.4-T4c); My Items must stay as it is (input not set → no role).
#### Option B2: a separate checkbox button in the end slot
- **Cons:**
  - Two controls for one choice in every row; a tap on the row and a tap on the mark must do the same.

### C. How the result reaches the caller
#### Option C1: one output, `done`, with a union `ItemPickerResult` (`kind: 'added' | 'closed'`)
- **Pros:**
  - Follows the naming rule ("a result type is a union with a `kind` field"); 2.5-T2 returns its new item through the same `added`.
#### Option C2: two outputs, `added` and `closed`
- **Cons:**
  - Two places for the caller to close the picker.

## 4. Chosen approach and why
1. **A1: the caller passes the items in.**  
   **Reason:** keeps the rules and touches no one's code now. Epic 4 decides where `CatalogItemService` moves (section 5, risk 2).
2. **B1: `selected` on `ItemRow`, done in 2.5-T1c** (agreed with the developer on 2026-11-20; he tells Andriy). 2.5-T1b doesn't touch the row: the tests only see the DOM.
3. **C1: one `done` output with `ItemPickerResult`.**
4. **The card's "stubbed catalog service"** becomes the stub caller's item list: with A1 the picker never calls a service, and a spec in `shared/` must not import a feature. The "deleted item" test therefore checks what the picker owns: opened again with a new list (the deleted item gone), it shows that list, not a copy it kept.

### 4.1 The contract the stubs fix
Paths are under `src/client/src/app/shared/items/item-picker/`.

- **`item-picker-result.ts`:** `type PickerItem = ItemRowData & NamedItem` (id, name, unitPrice, type, taxStatus; a `CatalogItem` fits it), and `type ItemPickerResult = { kind: 'added'; items: ItemRowData[] } | { kind: 'closed' }`. The `items` hold exactly name, unitPrice, type and taxStatus: no id, no version.
- **`item-picker.ts`:** `ItemPicker`, `app-item-picker`. `items = input.required<readonly PickerItem[]>()`, `done = output<ItemPickerResult>()`. Stub: empty template, nothing emitted.
- **Stub caller (in the spec):** a test component that shows `<app-item-picker>` under `@if (open())`, records every `done` result and closes on it, and can be opened again with another list. It stands in for the Estimate editor.
- **2.5-T1c DOM**, as the tests read it:
  - an `<app-sheet>` with the heading **"Add item"** (so `role="dialog"` named "Add item" and ✕ named "Close");
  - a search field whose label is **"Search items"**;
  - one `<app-item-row>` per item; its `button.main` is `role="checkbox"` with `aria-checked="true"` or `"false"`, and its accessible text holds the badge (`role="img"` named "Service" or "Material", text S or M), the Item name, the price as `$1,234.56` and "Taxable" / "Not taxable"; no "Actions for…" button;
  - one footer button: **Add new item**, **Add 1 item** or **Add N items**;
  - **"No items found."** for no match; **"No items yet"** and **"Add your first item."** for an empty list (one line or two, either passes).

### 4.2 What 2.5-T1c adds to the shared row
`ItemRow` gets `selected = input<boolean | undefined>(undefined)`. Set: `button.main` has `role="checkbox"` and `aria-checked`, and the card is light blue with a blue border (2.5-T1a). Not set: nothing changes, and the My Items tests keep passing. A tap on the selection mark in the end slot must toggle too (the mark is outside the button).

### 4.3 Which tests fail and which already pass
- **Every new test fails** against the stub: the template is empty, so there is no dialog, field, row or button, and `done` is never emitted. Each test starts by finding the dialog or a row, and fails there with a clear message. No test checks only an absence (for example "no ⋮"): such checks sit inside tests that also expect something present, so none can pass against an empty page.
- **Every existing test keeps passing:** no existing file changes.

### 4.4 Test list
`item-picker.spec.ts`, mapped to the card:

Layout:
1. Opens as a dialog "Add item" with ✕, the field "Search items" and the rows in My Items order; each row shows the badge (Service or Material), name, price and tax status; none is checked; no "Actions for…" button.

Selection:
2. A tap checks a row (`aria-checked="true"`); another tap unchecks it.
3. Several rows can be checked.
4. Select 2, search for a third and select it → "Add 3 items"; clearing the search shows all 3 checked.

Button:
5. Nothing selected → only **Add new item**, with an empty search, a search with results and a search with no results.
6. 1 selected → only "Add 1 item"; 3 selected → only "Add 3 items".
7. Unselect all → **Add new item** again.

Search and empty texts:
8. No match → "No items found." and no rows.
9. Empty list → "No items yet" and "Add your first item.", with **Add new item**.
10. Opened again with a list without a deleted item → that item is not shown, the others are.

Result:
11. Select C, A, B, tap **Add 3 items** → the caller gets `added` with C, A, B (name, unit price, type, tax status only) and the picker is gone.
12. An item already added can be selected and returned again: add A, open again, A is unchecked; select and add A → the caller gets A a second time.
13. ✕ with items selected → the caller gets `closed`; opening again shows nothing checked and **Add new item**.

### 4.5 PR size
About 700 lines against the mentor's limit of 1,000: stubs about 40, the spec about 380, this note about 170, the BMAD spec about 110. If it goes over, the note and the BMAD spec go in a PR of their own before the code.

### 4.6 Branches and how 2.5-T1c continues
1. This task is `task/item-picker-tests-#169`, made from `feature/2.4-my-items`. Its PR into `feature/2.4-my-items` is opened as a **Draft** and stays one until the branch is green.
2. The builder of 2.5-T1c branches `task/item-picker-#170` from this branch, adds `selected` to `ItemRow` (section 4.2) and builds the picker, making the tests pass **without changing what they expect**. If a test looks wrong, they tell Roman instead of changing it.
3. Their PR goes into `task/item-picker-tests-#169`; Roman reviews it.
4. When this branch is green (`npm run check`), the Draft is marked ready and goes into `feature/2.4-my-items`.

## 5. Risks and impact
1. **CI is red on this branch by design** until 2.5-T1c is merged into it. It must not be merged into `feature/2.4-my-items` alone.
2. **The item list for Epic 4:** the Estimate editor can't import `CatalogItemService` from `features/my-items/`. Epic 4 must move it (and `catalog-item.ts`) to a place features may import, which may need a rule change in `client.md`. Loading and error while the list loads are the caller's too.
3. **The shared row changes in 2.5-T1c:** My Items uses it too. With `selected` not set, its DOM must stay the same; the My Items tests guard it.
4. **The layouts may differ from the tests' words:** if 2.5-T1a names the title, the field label or the texts differently, the tests change with the developer's OK. Colours, sizes, the mark and the sheet height (90% or `compact` with a handle, as the mock-ups draw) are not tested and follow the layouts.
5. **Not testable in jsdom:** the selected colours and contrast, the button not jumping between its two looks, long names and `$999,999.99` at 360 px, the tap on the mark. 2.5-T1c checks them by hand.
6. **Add new item does nothing until 2.5-T2c.** A Provider with an empty catalog sees a button with no effect only in a build that has no caller yet, so no user sees it.

## 6. Technologies
- Angular – 22.2 (signals, standalone components, `@angular/build` unit-test builder).
- Vitest – 5.0 with jsdom 30.
- TypeScript – 6.0.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
40 min (2.5-T1b). Compared with 2.4-T4b (16 tests and the stubs of a page, a row, a menu and a service, about 35 min): 13 tests and smaller stubs, but a stub caller and new helpers that find things by role.

- Stubs and the stub caller – 0.1 h;
- Layout and selection tests – 0.15 h;
- Button, search and empty-state tests – 0.1 h;
- Result tests – 0.1 h;
- Review loop, `npm run lint`, `format:check`, `build`, `test` – 0.2 h.

## 9. Progress
### 2.5-T1b
- **2026-11-20, done** as in sections 4.1–4.6. Branch `task/item-picker-tests-#169`, about 800 lines: stubs 47, tests 481, this note about 165, the BMAD spec 103, the deferred-work entry 4.
- **Commits:**
  - the stubs (`fde8cfc`);
  - the layout and selection tests (`4783415`);
  - the button, search and empty-list tests (`d362813`);
  - the result tests (`5934b38`);
  - the review fixes and the BMAD spec (`86a18cb`).
- **Review fixes** (three review layers, 9 patches): a search with several matches checks My Items order; **Add N items** while a search hides selected rows returns them all; a row selected again goes to the end of the order (A, B, A, A → B, A; agreed with the developer on 2026-11-20); Esc returns `closed`; a tap on **Add new item** returns nothing and keeps the picker open; the two empty texts never show together; results are compared with `toStrictEqual`.
- **Deferred:** the scrim must return `closed` with rows selected (no `dirty`). It is found only by its `.scrim` class, so it is checked in the 2.5-T1c review or by hand (`_bmad-output/implementation-artifacts/deferred-work.md`).
- **13 new tests, all fail** against the stub. All 13 pass against a temporary real picker (`Sheet` plus checkbox rows), which is not committed.
- **Checks:**
  - `npm run lint`, `format:check` and `build` pass. The build shows one warning, the existing budget overrun in `company-profile-form.scss`.
  - `npm test`: 61 fail, 1,731 pass. The 61 are the 13 new tests and the 48 red tests of 2.4-T5b (40 in `item-form.spec.ts`, 8 in `my-items-page.spec.ts`, from `881fa4b`), red until 2.4-T5c is merged. No existing file changed.
- **For 2.5-T1c:** add `selected` to `ItemRow` (section 4.2), link the "Search items" label to its input (the tests read `label.control`), keep the badge's `role="img"` inside the checkbox row, and don't set `dirty` on the sheet.
- **Actual:** about 50 min (2026-11-20), including this note, against the estimate of 40 min.
