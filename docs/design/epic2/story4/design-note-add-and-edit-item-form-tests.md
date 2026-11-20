# Design Note: 2.4-T5b. Tests: Add new item and Edit item form
**Task:** [2.4-T5b Tests: Add new item and Edit item form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/162) (Story 2.4: "My Items")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-20

## 1. What this touches
**Client only, tests first.** This task writes the failing Vitest component tests for 2.4-T5c ([#163](https://github.com/Reenbit/camp-2026-mmartsinko/issues/163)): one form for adding and editing a catalog item, in the shared bottom sheet with Cancel / Save. The look and texts come from the approved 2.4-T5a layouts ([design note](design-note-add-and-edit-item-form-layouts.md)); the rules come from the approved story (`My Items_Stories_2026.11.19.md`, sections 3, 4, 6 and 7).

The My Items screen (2.4-T4b tests, 2.4-T4c build) is already in `feature/2.4-my-items`, the base of this branch: the page, the shared row, the item menu, `CatalogItemService.list()` on `CatalogItemsClient`, and `catalog-item.ts` re-exporting the generated types. The page sets `editing` on a row tap and on **Edit** in the item menu, but shows nothing from it yet, and **Add new item** has no handler; 2.4-T5c adds both.

- **Stubs** (paths under `src/client/src/app/features/my-items/`):
  - `item-form/item-form.ts` (new): the `ItemForm` component (`app-item-form`) with its input, its outputs and an empty template (section 4.1).
  - `catalog-item.service.ts`: three new methods, `create`, `update` and `get`, that never answer (`list()` stays as it is).
  - `catalog-item.ts`: also re-exports the generated `CreateCatalogItemRequest` and `UpdateCatalogItemRequest`, so the tests import item types from this file only (the 2.4-T4b rule).
- **Tests:**
  - `item-form/item-form.spec.ts` (new): the form on its own, with a stubbed `CatalogItemService`.
  - `my-items-page/my-items-page.spec.ts`: new tests for what only the page can show: the form opens and closes, and the list shows the saved item in its sorted place. The 15 existing tests stay as they are.

**Not in this task:** the form itself (2.4-T5c), Delete item behind its button (2.4-T6), the Item picker's "Save to My Items" (2.5-T2), any server change.

## 2. Data flow
The tests drive the form the way the Provider does: type into a field, tap a radio or a button, press Esc, then read the screen and the calls the stubbed service got.

1. **Open.** The page shows `<app-item-form>` without an item for Add, or with the item for Edit. Add starts empty with no Type and no Tax status chosen; Edit starts with the item's values (Unit price as "1,234.50").
2. **Save on the client.** Save is always enabled. The name is trimmed. An empty or invalid field stops the save: nothing is sent, an error shows under each invalid field, and the first one gets the focus.
3. **Send.** Add calls `create({ name, unitPrice, type, taxStatus })`; Edit calls `update(id, { ...fields, version })` with the item's `version`.
4. **Answer.**
   - **Saved:** the form emits `saved` with the server's item and no toast is shown. The page closes the form and puts the item into the list in its sorted place, without loading the list again.
   - **Network error:** the red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; everything typed stays. Try again sends the same request again.
   - **409:** the amber banner "This was changed on another device. Reload to see the latest." with **Reload**. Reload calls `get(id)` and fills the form with the latest values and version.
   - **404 on Edit:** the form emits `gone`; the page closes it and loads the list again.
5. **Close.** Cancel, ✕, Esc and Back close an unchanged form at once (`closed`). On a changed form they show "Discard changes?" in the footer: **Keep editing** returns to the form with the values, **Discard** closes it.

## 3. Alternatives

### Where the list outcomes are tested
"The new item is in its sorted position", "the list refreshes" and Back are things the page does, not the form.

#### Option A: page tests in `my-items-page.spec.ts`, next to the form tests
- **Pros:**
  - Every point of the issue gets a test, including the list order after Save and the refresh after a `404`.
  - The page tests reuse the 2.4-T4b helpers and fixture; 2.4-T5c shows the Edit form from `editing`, as 2.4-T4b expects.
- **Cons:**
  - Two spec files to keep in step.

#### Option B: the form alone, with the list outcomes left to its outputs
- **Pros:**
  - One spec file.
- **Cons:**
  - The list order, the refresh and Back stay untested; `saved` and `gone` would be emitted with nobody checking what the page does with them.

### What the stubbed service looks like
#### Option A: Observables, like `list()` in 2.4-T4b, that fail with what the generated client throws
`create(body)`, `update(id, body)` and `get(id)` return `Observable<CatalogItem>`. The tests answer with `of(item)`, a `SwaggerException` with status 0 (network) or a problem with `resource.changed_elsewhere` / `resource.not_found`, as the Customer form tests do. The form (2.4-T5c) maps the errors.
- **Pros:**
  - The same shape as the 2.4-T4b service; the tests stay the same when 2.4-T5c puts `CatalogItemsClient` behind it.
- **Cons:**
  - The error mapping is in the form, not in the service.

#### Option B: Promises of a result union (`{ kind: 'saved' | 'failed' | 'busy' }`), like `CustomerService`
- **Pros:**
  - The form only reads `kind`.
- **Cons:**
  - Two styles in one service; the tests would fix the mapping before 2.4-T5c chooses where it goes.

### How the form knows Add from Edit
#### Option A: one optional input `item`; none means Add (as `CustomerForm`)
- **Pros:**
  - Mode and item can't disagree; the same pattern as the Customer form.
- **Cons:**
  - The issue's words ("add or edit, the item") read like two inputs.

#### Option B: `mode: 'add' | 'edit'` and `item`
- **Cons:**
  - "Edit without an item" becomes a state to handle.

### How Back is tested
The sheet has no Back of its own; Back is the phone's or browser's Back, which moves the router.

#### Option A: a page test with `Location.back()` from `/more/my-items`
The form being open, Back must not leave My Items: it acts like ✕ (unchanged: the form closes; changed: "Discard changes?"). 2.4-T5c decides how (a `canDeactivate` guard on the route, or a history entry pushed when the form opens).
- **Pros:**
  - Tests what the Provider sees and leaves the mechanism to 2.4-T5c.
- **Cons:**
  - The router's handling of a cancelled Back in jsdom needs care (timers, `canceledNavigationResolution`).

#### Option B: leave Back out of the tests
- **Cons:**
  - One of the four ways to close the form untested; the Customer form has no Back handling to copy either.

### Tests beyond the issue's list
#### Option A: add five small tests
- the heading is "Add new item" or "Edit item"; Add has no Delete item;
- a second Save while the first is on its way sends nothing (a double tap must never make two items);
- the errors are tied to their fields (`aria-invalid`, `aria-describedby`), so a screen reader reads them;
- after a Reload, the next Save sends the new `version`;
- a server `400` shows its texts under the fields (the server checks the same rules);
- the other failures behave as in the Customer form: a `5xx` or a `502` with no body like no connection, a `429` or a `400` without a usable field error as a banner with the code's text, a failed Reload as "Couldn't load" with Try again, and a `404` on Reload like a `404` on Save.
- **Pros:**
  - Cheap now; each one is a bug the Customer form had to guard against.
- **Cons:**
  - Slightly beyond the issue's list.

#### Option B: only the issue's list
- **Pros:**
  - Exactly the agreed scope.

## 4. Chosen approach and why
1. **List outcomes: Option A, page tests next to the form tests.**  
   **Reason:** only the page can show them, and it is already built. Branches as in 2.4-T4b: this branch `task/add-and-new-item-form-tests-#162` is made from `feature/2.4-my-items`; its PR into `feature/2.4-my-items` is a **Draft**, 2.4-T5c branches from it, and it is merged only when green.
2. **Service: Option A, Observables failing with the generated client's errors.**  
   **Reason:** the same style as `list()`, and the tests don't change when 2.4-T5c calls `CatalogItemsClient` behind the methods.
3. **Request bodies:** the generated `CreateCatalogItemRequest` and `UpdateCatalogItemRequest`, re-exported from `catalog-item.ts`. Since 2.4-T4c the item types are the generated ones, so no type of our own is needed.
4. **Add or Edit: Option A, one optional `item` input.**  
   **Reason:** the Customer form pattern; nothing to disagree.
5. **Back: Option A, a page test with `Location.back()`.**  
   **Reason:** it is in the issue, and it tests behaviour, not a mechanism.
6. **Extra tests: Option A.**  
   **Reason:** 2.4-T5c needs them; they cost little now.
7. **Texts:** the error texts come from `ERROR_MESSAGES` (the `catalog_item.*` codes added in 2.4-T1b), and the banners from `SAVE_NETWORK_ERROR_MESSAGE` and `resource.changed_elsewhere`, so a text the BA changes is changed in one place. The helper, hint, headings and dialog texts, and "Couldn't load. Check your signal and try again." (as on the My Items list), are written in the tests as in the 2.4-T5a layouts.
8. **101 characters:** the Item name input has `maxlength="100"`, so a phone keyboard can't type more. jsdom doesn't apply `maxlength` to a value set by a script, so the test also sets 101 characters and expects Save to refuse them with "Use 100 characters or fewer." and send nothing.

### 4.1 The contract the stubs fix
Every name below is the contract 2.4-T5c keeps. Paths are under `src/client/src/app/features/my-items/`.

- **`catalog-item.ts`:** adds `export type { CreateCatalogItemRequest, UpdateCatalogItemRequest } from '../../api/generated/api-client'`.
- **`catalog-item.service.ts`:** adds `create(body: CreateCatalogItemRequest): Observable<CatalogItem>`, `update(id: string, body: UpdateCatalogItemRequest): Observable<CatalogItem>` (the body carries `version`), `get(id: string): Observable<CatalogItem>`. Stub: `NEVER`; 2.4-T5c calls `createCatalogItem`, `updateCatalogItem` and `getCatalogItem` of `CatalogItemsClient`. The tests provide `{ provide: CatalogItemService, useValue: { list, create, update, get } }`, so the form must not list the service in its own `providers`.
- **`item-form/item-form.ts`:** `ItemForm`, `app-item-form`, `template: ''` in the stub.
  - `item = input<CatalogItem>()`: none is Add.
  - Outputs: `saved: CatalogItem` (the server's answer), `closed: void` (Cancel, ✕, Esc or Back with nothing to lose, or Discard), `gone: void` (`404` on Edit), `deleteRequested: void` (Delete item, wired in 2.4-T6).
  - **2.4-T5c DOM:** `<app-sheet>` with the heading "Add new item" or "Edit item"; `input#item-name` (`type="text"`, `maxlength="100"`) with `#item-name-helper` (Add only); `<app-money-field inputId="item-price">` with `#item-price-helper` (Add) or `#item-price-hint` (Edit); two `<fieldset>`s with a `<legend>` "Type" and "Tax status" and radios `name="item-type"` (`Service`, `Material`) and `name="item-tax-status"` (`Taxable`, `NotTaxable`), each radio with a label ("Service", "Material", "Taxable", "Not taxable"), and, while a group's error shows, the `<fieldset>`'s `aria-describedby` listing it and each of its radios `aria-invalid`; errors in `#item-name-error`, `#item-price-error`, `#item-type-error`, `#item-tax-status-error`; the banner at the top of the body; **Delete item** at the bottom of the body (Edit only); Cancel and Save in the footer, replaced by "Discard changes?" with **Discard** and **Keep editing**.
- **`my-items-page`:** no new public names and no change in this task. 2.4-T5c gives **Add new item** its handler, shows `<app-item-form>` for Add and from `editing` for Edit (2.4-T4b), clears `editing` when the form closes, and puts a saved item into the loaded list.

### 4.2 Test list
`item-form.spec.ts`, fields and texts:
1. Add: the fields in the order Item name, Unit price, Type, Tax status; both fields empty and no radio checked; heading "Add new item"; no Delete item.
2. Add: "The name of your service or material." under Item name and "The price your customer pays." under Unit price, each in the field's `aria-describedby`.
3. Edit: heading "Edit item"; the item's name, "1,234.50", its Type and Tax status checked; the hint "Changes in My Items are not transferred to estimates and invoices already created." under Unit price and no helper; no helper under Item name; Delete item after the fields, and tapping it emits `deleteRequested` and nothing else.
4. Item name is a single-line `<input>` with `maxlength` 100; on a filled form, Enter in it is blocked (`defaultPrevented`) and sends nothing. jsdom never submits a form on a scripted Enter, so blocking the key is what the test can see.

Save:

5. Save is enabled on an empty form.
6. Save on an empty form: nothing sent; "Add an item name.", "Enter a price.", "Choose Service or Material.", "Choose Taxable or Not taxable." under the four fields, each field `aria-invalid` (the Type and Tax status radios too); the focus is on Item name. The tests move the focus to Save before tapping it, as a finger does, so no focus check passes only because the sheet focused Item name when it opened.
7. Only the name filled: errors under the other three; the focus is on Unit price.
8. A spaces-only name: "Add an item name.", nothing sent.
9. 101 characters: "Use 100 characters or fewer.", nothing sent.
10. Valid Add: `create` once with the trimmed name, the price as a number, Type and Tax status; `saved` emits the answer; no toast.
11. Valid Edit: `update` with the item's id, the new values and its `version`; `saved` emits the answer; no toast.
12. A second Save while the first is on its way sends nothing.

Unsaved changes:

13. Cancel, ✕ and Esc on a changed form show "Discard changes?" with Discard and Keep editing, and emit nothing (3 cases). Cancel asks too after only a new name or price on Edit, or only a radio picked (4 cases).
14. Keep editing returns to the form with the typed values; Discard emits `closed`.
15. Cancel, ✕, Esc and the scrim on an unchanged form emit `closed` at once (4 cases; Add and Edit). The scrim on a changed form does nothing. While a save is on its way, Cancel, ✕, Esc and the scrim neither close nor ask.

Save errors:

16. Network error: the "Couldn't save…" banner with Try again; the typed values stay; Try again sends the same request again; on Edit, the same `update` with the same id and `version`.
17. `409`: the "This was changed on another device…" banner with Reload; Reload calls `get` and fills in the latest values; the next Save sends the new `version`.
18. `404` on Edit: `gone` emits, no banner.
19. A `400` with field codes shows their texts under the fields and focuses the first.
20. A `500`, or a `502` with no body, shows the same "Couldn't save…" banner with Try again.
21. A `429`, and a `400` with no field errors or only an unknown field, show the code's text from `ERROR_MESSAGES` as a banner; the typed values stay.
22. Reload with no connection: "Couldn't load. Check your signal and try again." with Try again, which reads again; the typed values stay.
23. Reload that gets a `404`: `gone` emits.

`my-items-page.spec.ts`:

24. **Add new item** opens the Add form; a row opens the Edit form with its values. Cancel on an unchanged Edit form closes it and clears `editing`.
25. A valid Add closes the form and shows the new item in its sorted place; the list was loaded once; no toast.
26. A valid Edit that renames an item closes the form and shows the new values in the new sorted place.
27. A `404` on Edit closes the form and loads the list again.
28. Back on a changed form shows "Discard changes?" and stays on `/more/my-items` (the router URL and `Location.path()`); Discard closes the form and stays on My Items; one more Back reaches `/more`.
29. Back on an unchanged Add or Edit form closes the form (on Edit, `editing` is cleared) and stays on My Items; one more Back reaches `/more`.

**Every new test fails against the stubs:** the form's template is empty, and the built page never shows the form (**Add new item** has no handler, `editing` shows nothing). The helpers throw when an element is missing, so each test fails on its first look at the screen and none passes by chance. Every existing test, the 15 of `my-items-page.spec.ts` included, keeps passing.

## 5. Risks and impact
1. **CI is red on this branch by design** until 2.4-T5c is merged into it. Merge it into `feature/2.4-my-items` only together with 2.4-T5c.
2. **My Items is reachable but incomplete:** since 2.4-T4c, More → My Items opens a list whose **Add new item** and row taps do nothing visible (2.4-T4c note, risk 8). `feature/2.4-my-items` must not reach `main` before 2.4-T5c.
3. **Back in jsdom:** Angular's router reacts to `popstate` in a timer, and a cancelled Back can leave the history one step short (`canceledNavigationResolution: 'replace'` is the default). Tests 28 and 29 check the router URL, `Location.path()` and that one more Back reaches More, so a Back that uses up two history steps fails; 2.4-T5c still needs a manual check on a phone (Android Back, iOS swipe).
4. **Texts not approved yet:** the four empty-field texts are the proposals of 2.4-T1b and 2.4-T5a. Taken from `ERROR_MESSAGES`, a change touches one file and no test.
5. **The Item picker (2.5-T2)** reuses this form from another feature (Estimates); features don't import each other, so `ItemForm` and `CatalogItemService` may move to `shared/items/` then. The tests move with them.
6. **Existing functionality:** `catalog-item.ts` gets two type re-exports and the built `CatalogItemService` three stub methods next to the working `list()`; the page spec gets new tests, and its shared setup adds the three methods to the stubbed service and provides `ToastService`. No existing test's expectations or page code change.
7. **The shared `Sheet` changed in 2.4-T4c** (`compact`, swipe down). The form uses the default sheet, as the Customer form does, so the swipe is not part of these tests.

## 6. Technologies
- Angular – 22.2.4 (Signal Forms, signals, `RouterTestingHarness`, `Location`).
- Vitest – 5.0.5, jsdom – 30.1.3.
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (`of`, `throwError`, `Subject` and `NEVER` in the stubs).

## 7. Questions for the BA/QA intern
- **Requirements:** the tests expect Enter in Item name to do nothing, so the keyboard's Go key can't save by accident. Please confirm, or say if Enter should work as Save (what a browser form does by default).
- **Requirements:** Back on an unchanged form: close only the form and stay on My Items (as the tests assume), or also leave My Items?
- **Acceptance criteria:** a `404` on Edit (on Save or on Reload) closes the form without any message. Should the Provider see "We can't find that. It may have been deleted." (a toast or a banner on the list)?
- **Requirements:** please approve the four empty-field texts (open since 2.4-T1b).

## 8. Estimate
2.75 hours. Compared with 2.4-T3a (one component, 3.5 h estimated) and 2.4-T4b (16 tests, 1.5 h estimated, about 35 min actual): about 25 tests over two files, plus the Back case, which is new in this app.

- Stubs (service methods, type re-exports, form) – 0.25 h;
- Form spec helpers and the field and text tests – 0.5 h;
- Save and validation tests – 0.5 h;
- Unsaved changes and save error tests – 0.75 h;
- Page tests, Back included – 0.75 h;
- Run against the stubs, `lint`, `format:check`, `build` – 0.25 h.
