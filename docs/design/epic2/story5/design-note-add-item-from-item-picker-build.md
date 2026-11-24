# Design Note: 2.5-T2c. Add a new item from the Item picker
**Task:** [2.5-T2c Add a new item from the Item picker](https://github.com/Reenbit/camp-2026-mmartsinko/issues/173) (Story 2.5: "Item Picker")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-24

## 1. What this touches
**Client only.** This task builds **Add new item** in the Item picker and makes the 2.5-T2b tests pass without changing what they expect ([tests design note](design-note-add-item-from-item-picker-tests.md); `shared/items/item-picker/item-picker-add-item.spec.ts` and the changed test in `item-picker.spec.ts`). With nothing selected, the picker replaces its sheet with the My Items Add form (2.4-T5c) plus a **Save to My Items** checkbox. Save returns one item to the caller through the existing `added` result, and also creates it in My Items when the box is checked. The look comes from the 2.5-T2a layouts ([layouts design note](design-note-add-item-from-item-picker-layouts.md), `layouts/item-picker/item_picker_add_item*_360.png`).

What changes:
- **The move** (agreed with the team on 24.11): the item form, `CatalogItemService`, the item types, validators and errors go from `features/my-items/` to `shared/items/`, and `errorMessages` goes from `features/auth/shared/` to `shared/validation/`. Only the place and the imports change.
- **A new shared checkbox** (`shared/ui/checkbox/`): the project has none.
- **`ItemForm`:** one input and one output for **Save to My Items** (section 4.2). My Items doesn't set the input, so it doesn't change.
- **The picker:** shows the form in place of its sheet and maps the form's result to `added`.
- **The 2.5-T2a artboards and PNGs:** "Untick" becomes "Uncheck" (agreed with Andriy).

**Not in this task:** the Estimate and Invoice editors (Epic 4 and 5), browser Back while the picker is open (the caller's), any server change, the BA's mock-ups, `epics.md`, `EXPERIENCE.md`, `DESIGN.md`.

## 2. Data flow
1. **Open.** With nothing selected, a tap on **Add new item** sets the picker's `adding` signal. The picker's sheet goes away and `ItemForm` opens in its own sheet: empty, no Type or Tax status, **Save to My Items** checked. The picker stays mounted, so its search text and its list stay.
2. **Check.** Save on an invalid form sends nothing: the errors show and the focus goes to the first invalid field (as on My Items).
3. **Save, checked.** `ItemForm` sends `create` once; Save is disabled and the fields, the radios and the box are read-only while it is on its way. On success it emits `saved` with the server's answer; the picker emits `done` with `{ kind: 'added', items: [{ name, unitPrice, type, taxStatus }] }` of that answer, and the caller removes the picker. On failure: "Couldn't save…" with **Try again**, the focus on the banner, the typed values kept, nothing emitted.
4. **Save, unchecked.** Nothing is sent. `ItemForm` emits `entered` with the trimmed name, the price and the two choices; the picker emits the same `added` result.
5. **Close the form.** Cancel, ✕, Esc and the scrim go through `FormFooter`: an unchanged form emits `closed` at once, and a changed one asks "Discard changes?" first (the scrim does nothing on a changed form). On `closed` the picker sets `adding` back to false, and its sheet shows again with the search text as it was. The caller gets nothing.

## 3. Alternatives

### A. Where `errorMessages` goes and who changes
It is a pure helper (the words of each Signal Forms error) imported by 10 files in 7 features: `my-items/item-form`, `customers/customer-form`, `company-profile/company-profile-form`, `account/change-password-form`, `account/change-password-validators`, `auth/sign-in`, `auth/sign-up`, `auth/reset-password`, `onboarding/onboarding-page`, `tax-and-time-zone/tax-and-time-zone-page`.
#### Option A1: `shared/validation/validation-messages.ts`; every importer changes its import line
- **Pros:**
  - One place. It also fixes an existing break of the rule (the other features import from `features/auth/shared/`).
  - `shared/validation/` already holds code that several features apply the same way.
- **Cons:**
  - Touches import lines in 9 other files (other people's features). The My Items, Customer form, auth and account tests guard them.
#### Option A2: the same new file, plus a re-export from `auth-validators.ts`
- **Pros:**
  - Only `ItemForm` changes its import.
- **Cons:**
  - Two paths for one function, and the existing feature-to-feature imports stay.
#### Option A3: next to `FieldError` in `shared/ui/field-error/`
- **Cons:**
  - `shared/ui/` holds components; this is a validation helper.

### B. How `ItemForm` learns Save to My Items
#### Option B1: the form shows the checkbox and decides (`saveChoice` input, `entered` output)
`saveChoice = input(false)`. When it is true, the form shows the checkbox under Tax status, keeps its `checked` state in its own signal (not in the model, so it is no change), and in `send()` either calls `create` (checked) or emits `entered` with the typed item (unchecked).
- **Pros:**
  - The form already knows `busy`, so the box is read-only during a save like every other field; the banner, the focus and the double-Save guard stay in one place.
  - The picker only maps two outputs to `added`.
- **Cons:**
  - About 25 more lines in someone else's form; My Items must not set the input.
#### Option B2: the picker projects the checkbox into a slot, and a `persist` input switches `create` off
- **Pros:**
  - The form doesn't know about the checkbox.
- **Cons:**
  - The picker can't see `busy`, so the box stays clickable during a save; the checkbox state and the form's send logic sit in two components.
#### Option B3: a second form in the picker
- **Cons:**
  - Copies the fields, rules, banner and the "Discard changes?" flow; the tests were written against the same form (2.5-T2b, C1).

### C. Where the focus goes when the picker closes after the form
`Sheet` gives the focus back to the element that had it when the sheet was created. After picker → form → picker, the picker's new sheet was created while the focus was on a removed form button, so it remembers nothing, and when the picker closes the focus falls to `<body>` instead of the caller's **Add item** button.
#### Option C1: the picker remembers the caller's opener and gives the focus back on destroy when nothing has it
- **Pros:**
  - A few lines in the picker (2.5-T1c, my code); `Sheet` doesn't change.
- **Cons:**
  - Two places return the focus (the sheet and the picker), so the picker only acts when the focus is on `<body>` or on a removed element.
#### Option C2: an `opener` input on the shared `Sheet`
- **Cons:**
  - Changes a shared component that every form uses, for one caller.
#### Option C3: leave it
- **Cons:**
  - Keyboard and screen reader users lose their place on the Estimate after every Add new item.

### D. How the PNGs get "Uncheck"
#### Option D1: change the text in the artboards and re-export the three PNGs with headless Chrome, as 2.5-T2a did
- **Pros:**
  - The artboard and the PNG stay the same source. First the current artboards are rendered and compared with the committed PNGs, so the renderer is proven to give the same picture before the text changes.
- **Cons:**
  - The canvas's `support.js` isn't in the repo; if the plain render differs from the committed PNGs, I stop and ask Andriy to export them.
#### Option D2: change only the artboards; Andriy exports
- **Cons:**
  - The PNGs and the app disagree until he finds time.

## 4. Chosen approach and why
1. **The move: `git mv`, imports only, its own first commit with every existing test passing.**  
   **Reason:** agreed with the team; reviewers can check it as a rename. The paths keep their depth (`features/my-items/` and `shared/items/` are both two levels under `app/`), so most relative imports don't change. See 4.1.
2. **A1: `errorMessages` in `shared/validation/validation-messages.ts`, every importer updated.**  
   **Reason:** one place and no feature-to-feature imports left; the import-only changes are covered by the existing tests.
3. **B1: `saveChoice` input and `entered` output on `ItemForm`.**  
   **Reason:** the smallest change that keeps every save rule (busy, banner, focus, one request at a time) in one place. See 4.2.
4. **The form in the picker: one sheet at a time.** `@if (adding())` shows `<app-item-form [saveChoice]="true">`, `@else` the "Add item" sheet. The picker stays mounted, so `text` (the search) is kept, and the form always opens empty (the search text is not carried in, 2.5-T2b test 3). **Reason:** the shared `Sheet` can't be stacked (its focus trap; 2.5-T2a), and 2.5-T2b tests 1, 12 and 13 expect exactly one of the two dialogs.
5. **The checkbox: a new `shared/ui/checkbox/`.** See 4.3.
6. **Closing (D1 of 2.5-T2b):** Cancel, ✕, Esc and the scrim of the form all go back to the picker through the form's one `closed` output; "Discard changes?" comes from `FormFooter` (the sheet's `closeRequested` reason is already passed to `requestClose($event)`). Unchecking the box alone is no change, because the box is not in the form's model.
7. **Saving:** the banner shows only when the box is checked (unchecked sends nothing, so nothing can fail) and takes the focus as every failure banner does, so it scrolls into view. A second Save while the first is on its way sends nothing (`busy` and the disabled Save, as on My Items). After a result, the picker ignores any further one (a `finished` signal), so a fast double Go with the box unchecked can't return the item twice.
8. **The focus:**
   - the form opens with the focus on Item name (`data-sheet-initial-focus`, as on My Items);
   - back in the picker, the focus goes to the picker's body, as on open (E2 of 2.5-T1b): no keyboard, the rows in view;
   - **C1:** when the picker closes, the focus goes back to the caller's opener.
9. **D1: the PNGs are re-exported** after the renderer is proven on the current artboards. See 4.4.

### 4.1 The move
Paths under `src/client/src/app/`. `git mv`, then imports only.

| From `features/my-items/` | To `shared/items/` |
| --- | --- |
| `item-form/item-form.ts`, `.html`, `.scss`, `.spec.ts` | `item-form/` (same names) |
| `catalog-item.service.ts`, `.spec.ts` | `catalog-item.service.ts`, `.spec.ts` |
| `catalog-item.ts` | `catalog-item.ts` |
| `item-validators.ts`, `.spec.ts` | `item-validators.ts`, `.spec.ts` |
| `item-errors.ts`, `.spec.ts` | `item-errors.ts`, `.spec.ts` |

- **Stays in `features/my-items/`:** `my-items-page/`, `item-menu/`, `my-items.routes.ts`. Their imports point to `shared/items/`.
- **`errorMessages`:** from `features/auth/shared/auth-validators.ts` to `shared/validation/validation-messages.ts`, with its two tests from `auth-validators.spec.ts` to `validation-messages.spec.ts`. The email rules stay in `auth-validators.ts`. The 10 importers listed in 3.A change one import line each.
- **2.5-T2b specs:** only their import lines and the "Until 2.5-T2c moves…" comments change (decision B2 of 2.5-T2b).
- **New `client.md` text** for the `shared/` exceptions (replaces the `shared/items/` part of "There are two exceptions…"):
  > `shared/items/` is the catalog item code shared by My Items and the Item picker (and through the picker by Estimates and Invoices): the search and sort order, the item row, the item types (`catalog-item.ts`), `CatalogItemService`, the item validators and errors, the Add and Edit item form and the picker. It is the only place in `shared/` that calls the API, through `CatalogItemService` and the generated client; `shared/ui/` never does.

  The Project Structure in `client.md` and `CLAUDE.md` changes with it (last commit).

### 4.2 The `ItemForm` change
- `saveChoice = input(false)`: shows **Save to My Items** under Tax status (before Delete item, which Add never has).
- `private readonly saveToMyItems = signal(true)`, bound to the checkbox, disabled while `busy()`. A new form starts checked, because the picker creates a new `ItemForm` each time.
- `entered = output<NewCatalogItem>()`, where `NewCatalogItem` is `Required<CreateCatalogItemRequest>` (in `catalog-item.ts`).
- In `send()`, after `prepare()`: if `saveChoice()` and the box is unchecked, emit `entered(request)` and return. Nothing is sent, and no `saving` is set.
- Nothing else changes. My Items never sets `saveChoice`, so its DOM and behaviour stay the same, and `item-form.spec.ts` and the My Items specs guard that.

### 4.3 The checkbox
`shared/ui/checkbox/checkbox.ts`, `app-checkbox`: `label = input.required<string>()`, `hint = input<string>()`, `checked = model(false)`, `disabled = input(false)`.
- A native `<input type="checkbox">` inside a `<label>` row, so a tap anywhere on the row toggles it. The row is at least 48 px high, with the 2.5-T2a spacing. The input has `aria-labelledby` set to the label text and `aria-describedby` set to the hint, so its name is "Save to My Items" and the hint is read after it.
- The look follows the artboard: a 24 px box with 6 px radius; unchecked, a 2 px `ink-secondary` border; checked, a `primary` fill with a white check. The focus ring comes from the focus tokens. In forced colours it is the browser's own checkbox. Tokens and `rem()` only.
- A small `checkbox.spec.ts`: its name and hint, a click toggles `checked`, and `disabled`.

### 4.4 The layouts
Andriy's files, the text only (agreed):
- `docs/design/epic2/story5/item-picker/project/ItemPicker-AddItem-Empty-Phone.dc.html`, `-Errors-Phone.dc.html`, `-SaveError-Phone.dc.html`: "Untick for a one-time item" becomes "Uncheck for a one-time item".
- `canvas.json`: the same hint in the decisions text, and "ticked" becomes "checked" in the state titles and in the text.
- Re-exported: `layouts/item-picker/item_picker_add_item_360.png` (360×910), `_errors_360.png` (360×980), `_save_error_360.png` (360×1120).
- His design note `design-note-add-item-from-item-picker-layouts.md` stays as written: its question 7 records how "Uncheck" was decided.

### 4.5 How to check it by hand
A temporary harness page, **not committed**: a route outside the guards with the placeholder "New estimate" screen and the 2.5-T2a sample items, plus a stub `CatalogItemService` (success or "no connection", set by a query parameter). It opens the picker and, after rendering, opens the form in the state the URL names. Screenshots at 360×800, scale 1, through the DevTools protocol (headless Chrome on Windows keeps a minimum window width, as in 2.5-T1c), next to `item_picker_add_item_360`, `_errors_360`, `_save_error_360` and `_added_360`. The form states are scrolled to show the checkbox, because the PNGs are taller than the phone. Also checked by hand: the sheet swap, the scroll to the banner, the 48 px checkbox row, the scrim, the focus back on the caller's button, and 200% text. The harness is removed after.

### 4.6 PR size
About 700 lines against the mentor's limit of 1,000. Moved files count only their changed lines.
- Move and `errorMessages`: about 60.
- Checkbox with its spec: about 170.
- `ItemForm`: about 40. Picker, with one test for the focus on close in `item-picker.spec.ts`: about 90.
- Artboards: about 8. `client.md` and `CLAUDE.md`: about 10.
- This note: about 200. BMAD spec: about 130.

## 5. Risks and impact
1. **The move touches My Items and 9 other files' imports.** A missed path breaks the build, not behaviour; the move is its own commit with every existing test passing before anything else changes.
2. **Open PRs touching the moved files** would conflict. The team agreed nobody changes them meanwhile; PR #203's content is already in this branch (2.5-T2b risk 2), so a later sync must be checked for `item-form.*` changes.
3. **`ItemForm` gains a mode.** If `saveChoice` leaked into My Items, an item could be "saved" without a request. It defaults to false, and the My Items tests and `item-form.spec.ts` must stay green unchanged.
4. **A duplicate in My Items:** two `create` calls for one item. Guarded by `busy`, the disabled Save, and 2.5-T2b test 9; the picker ignores a second result.
5. **The picker calls the API now** (through the form), against its 2.5-T1b "presentational" decision; `client.md` records the new `shared/items/` rule.
6. **The PNG re-export may not match Andriy's renderer** (no `support.js` in the repo): checked on the current artboards first; on a mismatch I stop and ask.
7. **Not testable in jsdom:** the sheet swap animation, the scroll to the banner, the 48 px row, the focus back on the caller's button with a real opener. They are checked by hand (4.5); the focus on close also gets one component test.
8. **Browser Back while the form is open** belongs to the caller (Epic 4), like Back while the picker is open; `ItemForm.requestClose()` is there for it.

## 6. Technologies
- Angular – 22.2.4 (signals, Signal Forms, standalone components, `model()`).
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (`firstValueFrom` in the form, as before).
- Vitest – 5.0.5, jsdom – 30.1.3.
- Google Chrome headless through the DevTools protocol, for the PNG re-export and the screenshots (not committed).

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
2.5 hours. Compared with 2.5-T1c (estimated 2.25 h, about 1 h 45 min actual): the same parts (note and spec, logic made green by fixed tests, styles from layouts, harness and screenshots, review), plus the move, a new component and the PNG re-export, but less logic, because the form already exists.

- This note and the BMAD spec – 0.4 h;
- (a) the move and `errorMessages`, all tests green – 0.25 h;
- (b) the checkbox with its spec – 0.3 h;
- (c) `ItemForm` and the picker, the 2.5-T2b tests green – 0.35 h;
- (d) the styles – 0.2 h;
- (e) the artboards and the PNG re-export – 0.15 h;
- The harness, screenshots, checks by hand – 0.35 h;
- Review loop, `bmad-review`, `npm run check`, `npm audit` – 0.5 h.

## 9. Progress
- **2026-11-24, done** as in sections 4.1–4.5, with the changes below. Branch `task/add-item-from-picker-#173` from `feature/2.5-item-picker`.
- **Commits:**
  - this note (`12cfb54`);
  - (a) the move and `errorMessages` (`25d7dc5`);
  - (b) the checkbox (`da69e74`);
  - (c) `ItemForm` and the picker (`4a196cc`);
  - (d) the styles (`d341456`);
  - (e) "Uncheck" in the artboards and PNGs (`ede4e6c`);
  - review fixes and the BMAD spec (`42e17f2`, `fa84999`, `2bf0a36`).
- **Changed from this note:**
  - **3.C dropped:** the picker's own focus return was built, then deleted in review. `@if` destroys the old sheet before it creates the new one, so each `Sheet` already returns the focus to the caller's button. The test from 4.6 stays; it fails when `Sheet`'s focus return is disabled.
  - **(a)** also deletes an identical copy of `errorMessages` in `features/account/change-password-validators.ts`.
  - **(e)** is not a full re-export: a plain render differs from the committed PNGs in anti-aliasing. The old and new artboards were rendered with the same renderer, the old render was checked identical to the committed PNG inside the changed area (the hint line), and only that area was pasted in.
  - `item-form.scss` needed no change.
- **Review** (bmad-build: three layers, 22 findings; then `bmad-review`: three lenses, 19 findings): 9 patched, the rest rejected. New tests, each shown to fail without what it guards: no checkbox in My Items Add and Edit, Enter on the checkbox blocked, the box read-only while saving, one result from the picker.
- **Deferred** (`_bmad-output/implementation-artifacts/deferred-work.md`): duplicates in My Items when a create's answer is lost (needs an idempotency key); the list's scroll position after the form closes; a flaky `company-profile-draft.service.spec.ts` test (failed once in five runs; unrelated to this change).
- **Checks:**
  - `npm run check` passes; 1,955 tests pass (the 22 of 2.5-T2b, all of 2.5-T1b, 12 new). The build shows only the existing `company-profile-form.scss` budget warning.
  - `npm audit --omit=dev`: 0; `npm audit --audit-level=high`: 0 high (9 moderate in dev dependencies, unchanged).
  - Screenshots at 360×800 through the DevTools protocol match `item_picker_add_item_360`, `_errors_360` and `_save_error_360`; the added state shows the `added` result (there is no Estimate screen yet). The harness is not committed.
- **PR size:** split into two PRs with no history rewrite. PR 1: this note and (a), up to `25d7dc5`, 290 lines. PR 2: the rest, based on PR 1's branch, about 905 lines.
- **Actual:** about 1 h (2026-11-24, 12:53–13:55), including this note, the review and the checks, against the estimate of 2.5 h.
