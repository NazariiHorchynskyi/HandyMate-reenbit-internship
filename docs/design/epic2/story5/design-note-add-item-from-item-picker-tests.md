# Design Note: 2.5-T2b. Tests: add a new item from the Item picker
**Task:** [2.5-T2b Tests: add a new item from the Item picker](https://github.com/Reenbit/camp-2026-mmartsinko/issues/172) (Story 2.5: "Item Picker")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-23

## 1. What this touches
**Client only, tests first.** This task writes the failing Vitest component tests for 2.5-T2c ([#173](https://github.com/Reenbit/camp-2026-mmartsinko/issues/173)). In the Item picker, with nothing selected, **Add new item** opens the My Items Add form (2.4-T5c) with a **Save to My Items** checkbox. Save returns one item to the caller, and also saves it to My Items when the box is checked. The look and texts come from the 2.5-T2a layouts ([design note](design-note-add-item-from-item-picker-layouts.md), `layouts/item-picker/item_picker_add_item*_360.png`).

What the tests build on, all in `feature/2.5-item-picker`, the base of this branch:
- **The picker** (2.5-T1b tests, 2.5-T1c build; [design note](design-note-item-picker.md)): `shared/items/item-picker/` with `items` in and one `done` output with `ItemPickerResult` (`added` with name, unit price, type and tax status, or `closed`). It is built; only **Add new item** does nothing yet (`addNew()`, "Filled in 2.5-T2c").
- **The form** (2.4-T5b tests, 2.4-T5c build, synced from `feature/2.4-my-items` in PR #201): `features/my-items/item-form/`, which saves through `CatalogItemService.create`.

- **Tests:**
  - `shared/items/item-picker/item-picker-add-item.spec.ts` (new), with its own stub caller (as in 2.5-T1b) and a stubbed `CatalogItemService`.
  - `item-picker.spec.ts`: one 2.5-T1b test changes, as the 2.5-T2a note asks (its risk 2). "No items yet … for an empty list" ends with a tap on **Add new item** and expects the dialog "Add item" to stay. From 2.5-T2c the form replaces that dialog, so the last check becomes "the caller has got nothing and still shows the picker" (`pickerShown()`). The form itself is checked in the new file (test 2). The test keeps passing and also checks that `create` is never called. The spec's setup gets the same stubbed `CatalogItemService`, so the form that 2.5-T2c mounts there finds its service.
- **Stubs:** none. The tests only need what is already there: the built picker, `ItemPickerResult`, `CatalogItemService` and the error texts.

**Not in this task:** the form inside the picker, the checkbox component and moving the item form (all 2.5-T2c), the centred "Discard changes?" dialog (2.4-T7, PR #203), the Estimate editor (Epic 4), any server change.

## 2. Data flow
The tests drive the picker the way the Provider does, through the stub caller, then read the screen, the calls the stubbed service got and the results the caller got.

1. **Open.** The caller shows the picker with a list (or an empty one). With nothing selected, a tap on **Add new item** replaces the "Add item" sheet with the "Add new item" form: empty fields, no Type and no Tax status chosen, the two helper texts, **Save to My Items** checked.
2. **Check.** Save on an invalid form sends nothing and returns nothing: the error texts show and the focus goes to the first invalid field.
3. **Save, checked.** `create({ name, unitPrice, type, taxStatus })` is sent once. On success the caller gets `{ kind: 'added', items: [item] }` with the saved item's name, unit price, type and tax status, and removes the picker. On failure: "Couldn't save…" with **Try again**, the typed values stay, and the caller gets nothing until a save succeeds.
4. **Save, unchecked.** Nothing is sent; the caller gets the typed item the same way.
5. **Close the form.** Cancel, ✕ or Esc on an unchanged form go back to the picker at once; on a changed form they ask "Discard changes?" first. Back in the picker, the search text is as it was. The caller gets nothing.

## 3. Alternatives

### A. Who shows the form and calls the service
#### Option A1: the picker, as one flow
The picker swaps its own sheet for the form and back, and returns the new item through the same `added` result (as the updated 2.5-T2a note decided). The form is reached from `shared/`, so 2.5-T2c moves it (with `CatalogItemService`, its types, validators and errors) out of `features/my-items/`, as the 2.4-T5b note expected (its risk 5).
- **Pros:**
  - Every caller (Estimate, Invoice) gets Add new item for free; it only handles `done`.
  - The search text lives in the picker, which stays mounted, so Cancel brings the picker back as it was.
- **Cons:**
  - The picker is no longer only presentational, and 2.5-T2c moves code that My Items uses, with a rule change in `client.md`.
#### Option A2: the picker emits "add new", the caller opens the form
- **Pros:**
  - The picker stays presentational; no code moves yet.
- **Cons:**
  - Each caller repeats the form, the checkbox, the swap of sheets and the search text.
  - The tests would check the stub caller, not the app's code.

### B. When the form and the service move
#### Option B1: in this task, as a first commit (`git mv` and imports only)
- **Pros:**
  - The tests import from the final paths.
- **Cons:**
  - Collides with PR #203 (2.4-T7, the "Discard changes?" dialog), still open, which changes `item-form.ts`, `item-form.html` and their specs.
  - The form imports `errorMessages` from `features/auth/shared/`, so the move needs more than `git mv`: it is a build decision.
#### Option B2: in 2.5-T2c
Both specs (`item-picker-add-item.spec.ts` and `item-picker.spec.ts`) import `CatalogItemService` (and the new one the item types) from `features/my-items/` for now; 2.5-T2c moves them and changes only those import lines.
- **Pros:**
  - The move is decided where it is built, after PR #203 has landed.
- **Cons:**
  - Until 2.5-T2c, two specs in `shared/` import a feature (ESLint doesn't check it, `client.md` forbids it).

### C. How much of the 2.4-T5b field rules is repeated
#### Option C1: one test, the empty form (four errors, focus on Item name)
- **Pros:**
  - Exactly what the issue asks; the picker shows the same `ItemForm`, whose tests already cover every rule.
- **Cons:**
  - If 2.5-T2c builds a second form instead of reusing `ItemForm`, the other rules are untested in the picker.
#### Option C2: repeat every rule (spaces-only name, 101 characters, partial forms, server `400`)
- **Cons:**
  - About 8 more tests that only check `ItemForm` again.

### D. Where Cancel, ✕ and Esc on the form lead
#### Option D1: all three go back to the picker
- **Pros:**
  - 2.5-T2a decided this for Cancel; `ItemForm` has one `closed` output for all three, so the picker can't tell them apart.
- **Cons:**
  - ✕ usually means "close everything"; the Provider needs a second ✕ to leave the picker.
#### Option D2: Cancel goes back, ✕ and Esc close the picker (the caller gets `closed`)
- **Cons:**
  - `ItemForm` would have to pass on what closed it; PR #203 adds such a reason to the sheet's `closeRequested`, but not to the form's `closed`.

### E. Where the tests go
#### Option E1: a new file, `item-picker-add-item.spec.ts`, with its own stub caller
- **Pros:**
  - One file per flow; `item-picker.spec.ts` (489 lines) stays about selection.
- **Cons:**
  - About 30 lines of the stub caller are repeated.
#### Option E2: a new `describe` in `item-picker.spec.ts`
- **Cons:**
  - The file grows to about 850 lines.

### F. Tests beyond the issue's list
#### Option F1: add five small tests
- The search text is not carried into Item name (the open point of 2.5-T2c: "keep it empty unless agreed").
- Cancel brings the picker back with the search text it had (2.5-T2a).
- After a failed save, unchecking the box and Save returns the item without sending anything.
- A second Save while the first is on its way sends nothing and returns one item.
- Unchecking the box alone is no change: Cancel closes at once.
- **Pros:**
  - Each one is a decision of 2.5-T2a or a bug that would make duplicates; cheap now.
#### Option F2: only the issue's list
- **Pros:**
  - Exactly the agreed scope.

## 4. Chosen approach and why
1. **A1: the picker shows the form and calls the service.**  
   **Reason:** one place for the flow, as the 2.5-T2a note now says; callers only handle `done`.
2. **B2: the move happens in 2.5-T2c.**  
   **Reason:** it needs build decisions (the `errorMessages` import, the rule text) and would collide with PR #203. 2.5-T2c changes only the import lines of this spec, never what it expects.
3. **C1: one validation test.**  
   **Reason:** the issue's wording; the form is the same component.
4. **D1: Cancel, ✕ and Esc go back to the picker.**  
   **Reason:** 2.5-T2a's decision for Cancel, and one `closed` output; confirmed by the BA (section 7).
5. **E1: a new spec file.**  
   **Reason:** keeps each file about one flow.
6. **F1: the five extra tests.**  
   **Reason:** they pin the 2.5-T2a decisions and guard against a duplicate item in My Items.
7. **Texts:** "Uncheck for a one-time item", not the layouts' "Untick": US English for the US market (decided by the developer, which answers the 2.5-T2a question), with "checked" and "unchecked" for the box. The error texts from `ERROR_MESSAGES` and the banner from `SAVE_NETWORK_ERROR_MESSAGE`, so a text the BA changes is changed in one place. The heading "Add new item", the helpers, "Save to My Items" and the "Discard changes?" texts are written in the spec as in the layouts, and the hint as "Uncheck for a one-time item".


### 4.1 Test list
`item-picker-add-item.spec.ts`:

Form:
1. With items and nothing selected, **Add new item** opens the form: the dialog "Add new item" (no "Add item"), Item name and Unit price empty, no radio checked, both helpers, **Save to My Items** checked with its hint, Cancel and Save, no Delete item. The caller has got nothing.
2. The same form opens from an empty catalog ("No items yet").
3. A search with no match, then **Add new item**: Item name is empty.
4. Save on the empty form: nothing sent; "Add an item name.", "Enter a price.", "Choose Service or Material.", "Choose Taxable or Not taxable."; the focus is on Item name (the test moves the focus to Save first, as a finger does); the form stays and the caller has got nothing.

Save:

5. Checked: `create` once with the trimmed name, the price as a number, Type and Tax status. While the answer is on its way, the form stays and the caller has got nothing; after it, the picker is gone and the caller has got exactly `{ kind: 'added', items: [name, unitPrice, type, taxStatus of the answer] }` (`toStrictEqual`, no id or version). The answer's name and price differ from what was typed, so returning the typed item fails.
6. Unchecked, with Material, Not taxable and a price with cents: nothing sent; the picker is gone and the caller has got the typed item the same way.
7. Checked and no connection: "Couldn't save…" with **Try again**; the name, price and radios stay; the picker stays and the caller has got nothing. **Try again** sends the same body again; on success the caller gets the item once.
8. After the failed save, uncheck and Save: no second request; the caller gets the typed item.
9. A second Save while the first is on its way, both a tap on the disabled Save and a submit of the form that ignores it (the keyboard's Go key): one request, one item.

Unsaved changes:

10. On a changed form, Cancel, ✕ and Esc each show "Discard changes?" with Discard and Keep editing; the caller gets nothing (3 cases). Esc is sent to the focused field, as a keyboard does.
11. **Keep editing** after Cancel, ✕ or Esc returns to the form with the typed values; the focus goes back to Item name after Esc and to Cancel otherwise (2.4-T7) (3 cases).
12. **Discard** goes back to the dialog "Add item" with the search text it had; the caller has got nothing.
13. On an unchanged form, Cancel, ✕ and Esc go back to the picker at once, with no question and the search text kept (3 cases); unchecking the box alone is no change.
14. The scrim does nothing on a changed form and goes back to the picker on an unchanged one. The scrim has no role or name, so it is the one element the tests find by its class (`.scrim`).
15. After a failed save, an unchecked box and Discard, **Add new item** opens an empty form again: no values, the box checked, no banner.

Back in the picker (tests 12–15), the focus is inside the dialog "Add item". Tests 1, 2 and 15 check the empty form with one helper. The **Save to My Items** checkbox is found by its accessible name, either a native checkbox with its `<label>` or a `role="checkbox"` element named by `aria-label`, `aria-labelledby` or its own text.


## 5. Risks and impact
1. **CI is red on this branch by design** until 2.5-T2c is merged into it. It must not reach `feature/2.5-item-picker` alone.
2. **PR #203 (the "Discard changes?" confirm dialog) is in this branch as copies of its commits** (`c8ba998`, `927b868`, `5f8443e`, the same files as the PR head `5f8fb01`), while the PR itself is still open into `feature/2.4-my-items`. When it is merged and synced into `feature/2.5-item-picker`, the same content comes in again, so Git should see it as already applied; any change made to the PR after the copy needs a check. The tests find the question by its text and button names, not by `form-footer.testing.ts`.
3. **A spec in `shared/` imports a feature** until 2.5-T2c moves the form and the service (B2). Nothing checks it automatically, so the 2.5-T2c review must.
4. **The move touches My Items** (2.5-T2c): the page, the form and their specs change imports, and the item form's `errorMessages` import from `features/auth/` must find a shared home. The My Items tests guard it.
5. **The picker stops being presentational** (A1), against the 2.5-T1b decision that it never calls a service. In `item-picker.spec.ts` only one test changes and the setup gets a stubbed service (section 1); the service is never called while selecting.
6. **The layouts say "Untick":** the 2.5-T2a artboard and `item_picker_add_item*_360.png` show "Untick for a one-time item"; the tests expect "Uncheck for a one-time item". 2.5-T2c builds "Uncheck" and updates the artboard and the PNG so they match. The texts are in the spec's constants, one line each.
7. **Not testable in jsdom:** the sheet swap, the scroll to the banner, the checkbox's 48 px row and the scrolled form on a short phone. 2.5-T2c checks them by hand.

## 6. Technologies
- Angular – 22.2.4 (signals, standalone components, `@angular/build` unit-test builder).
- Vitest – 5.0.5, jsdom – 30.1.3.
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (`of`, `Subject` and `throwError` in the stubbed service).

## 7. Questions for the BA/QA intern
None. 

## 8. Estimate
1.25 hours. Compared with 2.5-T1b (13 tests and a stub caller, about 50 min actual): 12 tests with the same stub caller, but each fills a form and some wait for a held answer.

- Stub caller, stubbed service and helpers – 0.2 h;
- Form and validation tests, and the changed 2.5-T1b test – 0.25 h;
- Save tests – 0.35 h;
- Unsaved changes tests – 0.2 h;
- Run against the current picker, `lint`, `format:check`, `build` – 0.25 h.
