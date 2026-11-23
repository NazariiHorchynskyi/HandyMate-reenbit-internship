# Design Note: 2.4-T5c. Build the Add new item and Edit item form
**Task:** [2.4-T5c Build the Add new item and Edit item form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/163) (Story 2.4: "My Items")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-23

**Progress:** built on 2026-11-23: `CatalogItemService` `create`, `update`, `get` (+ tests); `item-validators.ts` and `item-errors.ts` (+ tests); `ItemForm`; `shared/ui/form-footer/` (+ tests; a request starting takes "Discard changes?" away), used by the Customer form and the Item form; the page wiring with Back, the reload check and stepping over a form entry left behind in the direction of travel. Tests: the existing Customer form tests and the 2.4-T5b expectations are unchanged. Added: Customer form tests for the question cleared by Reload, by Try again on a failed save and by Archive customer; item form tests for the focus after a `400`, the question cleared by Try again and by Reload, spaces alone being no change, the errors replacing the helper texts on Add, and a `404` on Add; page tests for the reload check, Forward onto a closed form's entry, Back during a save, a second Back on the question, a history move to `/more` with the form open, Forward over a left entry with the shell's history positions, an Add saved before the list arrives, and a saved item the search would hide; `provideLocationMocks()` in the two page specs. `npm run check` steps: format and lint pass, build passes (the only budget warning is the Company profile form's, as before), tests: 1,849 passed, 29 failed, all 2.4-T6b delete tests (`my-items-page-delete.spec.ts` and the `delete` tests of `catalog-item.service.spec.ts`), red until 2.4-T6c. Not done yet: the manual check at 360 px and 1024 px against the six layouts, and Back, reload and Forward with the form open on a phone and a desktop browser.

## 1. What this touches
**Client only.** Builds `ItemForm` (the stub of 2.4-T5b) so the 2.4-T5b tests pass and the form matches the 2.4-T5a layouts (`layouts/my-items/add_item_360.png`, `add_item_errors_360.png`, `edit_item_360.png`, `item_discard_360.png`, `item_save_error_360.png`, `item_conflict_360.png`). One form for Add and Edit in the shared bottom sheet, wired into My Items.

- `features/my-items/catalog-item.service.ts`: `create`, `update` and `get` call `createCatalogItem`, `updateCatalogItem` and `getCatalogItem` of `CatalogItemsClient` (the stubs return `NEVER` now). Tests for them go into `catalog-item.service.spec.ts`, next to the `delete` test of 2.4-T6b.
- `features/my-items/item-form/`: `item-form.ts`, `.html`, `.scss`; new `item-validators.ts` (the form schema and its texts) and `item-errors.ts` (maps what the client throws to what the form shows), as the Customer form has.
- `features/my-items/my-items-page/`: **Add new item** opens the Add form, `editing` opens the Edit form; a saved item goes into the loaded list; a `404` loads the list again; browser Back with the form open, and a check of the history after a reload.
- `shared/ui/form-footer/` (new): the sheet footer of a form, Cancel and Save or "Discard changes?" with **Discard** and **Keep editing**, with the close rules (busy, changed, unchanged). The Customer form moves to it; the Item form uses it.
- **Test setup only:** `provideLocationMocks()` is added to the providers of `my-items-page.spec.ts` and `my-items-page-delete.spec.ts`, so no page test writes real jsdom history; no expectation changes. One new page test for the reload check.

**Not in this task:** the delete dialog and the banner of a failed delete inside the form (2.4-T6c; the 2.4-T6b tests stay red), the Item picker (Story 2.5), any server change.

## 2. Data flow
1. **Open.** **Add new item** opens the empty form; a row tap or **Edit** in the ⋮ menu sets `editing` and opens the form filled with the item. The page adds a history entry for the open form.
2. **Type.** Item name (one line, up to 100), Unit price (`app-money-field`, a number or `null`), Type and Tax status (radio rows). The form compares the values with the ones it opened with (`dirty`).
3. **Save.** Always enabled. The name is trimmed, then the schema checks the four fields. Invalid: nothing is sent, the texts of `ERROR_MESSAGES` show under the fields (replacing the helper text), the first invalid field takes the focus. Valid: Add sends `create({ name, unitPrice, type, taxStatus })`, Edit sends `update(id, { …, version })`. While it is on its way, Save shows a spinner, the fields are read-only, and Cancel, ✕, Esc, the scrim and Back do nothing.
4. **Answer.**
   - **Saved:** the form emits `saved` with the server's item; the page closes the form, puts the item into the list (replaced by id on Edit, added on Add; My Items order comes from the sort), with no new `GET` and no toast.
   - **`400` with known fields** (`name`, `unitPrice`, `type`, `taxStatus`): the texts under the fields, the focus on the first. **`400` without them, `429`:** the code's text in a red banner.
   - **No connection, `5xx`, `502` with no body:** the red banner "Couldn't save…" with **Try again**, which sends the same request.
   - **`409` on Add** (not expected: the server never answers a create with `409`): the red banner "Something went wrong. Please try again." with **Try again**, as Add has no version to reload.
   - **`409` on Edit:** the amber banner with **Reload**: `get(id)` fills the form with the latest values and `version`. A failed Reload: "Couldn't load. Check your signal and try again." with **Try again**; a `404` on Reload is handled as below.
   - **`404` on Edit:** the form emits `gone`; the page closes it and loads the list again.
5. **Close.** Cancel, ✕, Esc, Back (and the scrim) close an unchanged form at once (`closed`) and the Provider stays on My Items. On a changed form they show "Discard changes?" in the footer with **Discard** and **Keep editing**; the scrim does nothing. When the form closes, the page clears `editing` and removes the form's history entry.
6. **Reload with the form open.** The form is gone after a reload, but its history entry is still there (marked in `history.state`). When the page starts, or the browser arrives on a marked entry with no form open (Forward), the page steps back over it (same URL, nothing visible), so the next Back reaches More.

## 3. Alternatives

### Browser Back with the form open
#### Option A: the page adds a history entry when the form opens
The page pushes an entry with the same URL (`Location.go`, keeping the router's `history.state` and adding a marker). Back pops it, and the page asks the form to close, as Esc does (`requestClose()`). If the form stays open (changed or busy), the page pushes the entry again. When the form closes another way, the page goes back over its own entry and ignores that `popstate`. **History check after a reload:** a marked entry with no form open (after a reload, a restored tab or Forward) is stepped over with one `Location.back()`.
- **Pros:**
  - Back closes only the form, and the history stays exact: one more Back reaches More (the 2.4-T5b test).
  - The router sees a `popstate` to the same URL and does nothing, so the page and its list are not built again.
  - The form stays free of routing; its tests need no `Location`.
- **Cons:**
  - New in this app; the reload check adds a little code and one test.
  - The other page tests need `provideLocationMocks()` in their setup, else they write real jsdom history (see option C).

#### Option B: a `canDeactivate` guard on My Items
- **Pros:**
  - The usual Angular way; no history entries of our own.
- **Cons:**
  - A cancelled Back with the default `canceledNavigationResolution: 'replace'` writes My Items over the More entry, so the next Back skips More; the 2.4-T5b test fails. `'computed'` would need a change of the app's router config, which the test doesn't use.

#### Option C: Option A inside `ItemForm`, with `provideLocationMocks()` in the specs
- **Pros:**
  - The Item picker (Story 2.5) would get Back for free.
  - The mocks solve the test problem: `SpyLocation` keeps the history in memory for each `TestBed` and emits `popstate` at once, so no late `popstate` from one test reaches the next. Only the setup of `item-form.spec.ts` and the two page specs changes, no expectation.
- **Cons:**
  - The reload check can't live in the form, which doesn't exist after a reload; it stays on the page, so the history logic is split in two places.
  - The form, which the Item picker will reuse inside another sheet, depends on routing.

### Radio rows for Type and Tax status
#### Option A: native radios styled as 48 px rows in the form's SCSS
- **Pros:**
  - Small; the only user is this form (the Item picker reuses the whole form).
- **Cons:**
  - A second form with rows would copy the styles or extract them then.

#### Option B: a shared `radio-rows` component in `shared/ui/`
- **Pros:**
  - Ready for reuse.
- **Cons:**
  - A Signal Forms custom control with no second user yet; more code and tests now.

### "Discard changes?" and the busy state
#### Option A: the Customer form's pattern, written again in `ItemForm`
- **Pros:**
  - No change to the Customer form, whose tests guard it.
- **Cons:**
  - About 20 lines of template and logic exist twice.

#### Option B: extract a shared form footer from the Customer form
- **Pros:**
  - One place for the prompt and the close rules; the Item picker form and later forms get them too.
- **Cons:**
  - Touches a finished screen in a task about My Items; its tests are the guard.

## 4. Chosen approach and why
1. **Back: Option A, a history entry owned by the page, with the reload check.** **Reason:** it keeps the history exact under the 2.4-T5b tests, and all of the history logic, the reload check included, is in one place; `ItemForm` stays free of routing. Option C works with the mocks, but splits that logic between the form and the page. `ItemForm` gets one public method, `requestClose()` (what Esc does), for the page to call on Back; the Item picker wires Back the same way in Story 2.5. The page specs get `provideLocationMocks()` (setup only).
2. **Radios: Option A.** **Reason:** one user; extract when a second appears. Each radio has its label, the `<fieldset>` its `<legend>`; while a group's error shows, its radios are `aria-invalid` and the `<fieldset>`'s `aria-describedby` lists the error (2.4-T5b contract).
3. **Discard and busy: Option B, `FormFooter` in `shared/ui/form-footer/`.** It shows Cancel and Save (`type="submit"`, a spinner and `aria-busy` while saving, both disabled while busy) or "Discard changes?" (`role="alert"`) with **Discard** and **Keep editing**, and owns the close rules: busy, nothing; the prompt showing, Esc is Keep editing; changed, ask; else emit `closed`. The focus goes to Keep editing when the prompt shows and back to Cancel after it. Inputs `dirty`, `busy`, `saving`; method `requestClose()` for the sheet's Esc, ✕ and scrim. It keeps the class names the Customer form tests read (`.discard`, `button.danger`). **Reason:** your choice; one place for the behaviour, and the Customer form tests guard the move.
4. **Service:** the methods return the client's Observables, failing with what it throws (decision 2 of 2.4-T5b). The form awaits them with `firstValueFrom` and maps the error with `toItemError` in `item-errors.ts`, which reads `status` and `code` (the client throws a `SwaggerException` or a plain `ApiProblemDetails`), like `toCustomerError`.
5. **Form:** Signal Forms (`form()` with `itemSchema`), `submit()` for Save, as the Customer form. The texts come from `ERROR_MESSAGES` (`catalog_item.*`; the four empty-field texts are approved), the banners from `SAVE_NETWORK_ERROR_MESSAGE` and `resource.changed_elsewhere`. "Couldn't load. Check your signal and try again." becomes one constant in `my-items`, used by the list and the form.
6. **Enter:** in Item name, Unit price and on the Type and Tax status radios, Enter is blocked (`preventDefault`), so the keyboard's Go key never saves by accident (approved). Enter on a button still presses it.
7. **Page:** `<app-item-form>` shows while `adding` or `editing` is set, with `[item]="editing()"`. `saved` replaces or adds the item in the loaded items; `gone` closes the form and calls `load()`; `closed` clears both signals. `deleteRequested` is left for 2.4-T6c.

## 5. Risks and impact
1. **CI stays red on `feature/2.4-my-items`:** this task makes the 2.4-T5b tests pass, but the 2.4-T6b delete tests (merged) fail until 2.4-T6c. The branch must not reach `main` before that.
2. **Back is new in this app:** checked by the page tests in jsdom only. Needs a manual check on a phone (Android Back, iOS swipe) and in a desktop browser, including a reload and Forward with the form open. Leaving My Items another way with the form open (the tab rail on a wide screen) leaves its entry behind; the reload check steps over it on the next visit.
3. **The 2.4-T5b and 2.4-T6b page specs change their setup** (`provideLocationMocks()`), not their expectations.
4. **2.4-T6c changes this form:** it adds an input for the delete banner and wires `deleteRequested`; a small conflict if both run at once.
5. **The Item picker (Story 2.5)** reuses `ItemForm`; it may move to `shared/items/` then, and the picker needs its own Back wiring (decision 1).
6. **The Customer form changes:** its footer moves to `FormFooter`; its existing tests must pass unchanged.
7. **Still open with the BA:** no message on a `404`; one handler to change.
8. **Data integrity:** a lost race is caught by `version` (`409`); a double Save sends one request (busy). Nothing is cached: the list is updated from the server's answer only.

## 6. Technologies
- Angular – 22.2.4 (Signal Forms, signals, `Location`).
- TypeScript – 6.0.3; RxJS – 7.8.2 (`firstValueFrom`).
- NSwag client – 14.7.1 (`CatalogItemsClient`).
- Vitest – 5.0.5, jsdom – 30.1.3.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** a `404` on Edit closes the form without a message. Should the Provider see "We can't find that. It may have been deleted."?

## 8. Estimate
4 Hours.

- Service methods and their tests – 0.5 h;
- `item-validators.ts` and `item-errors.ts` – 0.5 h;
- Form template and styles (fields, radio rows, helper and hint, banners) – 1 h;
- Save, errors, Reload – 0.5 h;
- `FormFooter` from the Customer form, used by both forms – 0.25 h;
- Page wiring, Back, the reload check and its test – 0.75 h;
- Manual check on 360 px, review loop and checks (`npm run check`) – 0.5 h.
