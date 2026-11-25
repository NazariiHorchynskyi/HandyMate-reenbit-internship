# Design Note: 2.4-T4b and 2.4-T4c. My Items screen: tests and build
**Task:** [2.4-T4b Tests: My Items screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/159) and [2.4-T4c Build the My Items screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/160) (Story 2.4: "My Items")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-19

## 1. What this touches
**Client only.** 2.4-T4b writes the failing Vitest component tests and the stubs of the My Items screen (More → My Items); 2.4-T4c builds the screen that makes them pass. The look follows the approved layouts of 2.4-T4a: `layouts/my-items/` and Andriy's [design note](design-note-my-items-screen-layouts.md) (the row, long names that wrap in full, **Add new item** in the sticky action bar). The patterns are copied from the Customers tab (2.3-T4): `rxResource` + `screenStateOf` + `<app-screen-state>` + `<app-sticky-action-bar>`, tests that stub the data source with `useValue`.

- **Stubs (2.4-T4b):** the route, the page, the shared item row, the item menu sheet, the catalog item service and the item type (section 4.1). Empty templates, methods that do nothing.
- **Tests (2.4-T4b):** `features/my-items/my-items-page/my-items-page.spec.ts` (new) and one changed plus one new test in `features/more/more-page/more-page.spec.ts`.
- **Build (2.4-T4c):** the templates, styles and logic behind the stubs, the "My Items" row in `MORE_SECTIONS`, and the swap to the generated client once 2.4-T1b is in.

**Not in this task:** the Add and Edit form (2.4-T5), deleting an item (2.4-T6), the Item picker (2.5-T1), any server change. The server contract is section 4.1 of the [catalog item design note](design-note-catalog-item-model-and-endpoints.md) (on `task/catalog-item-tests-#151`, not yet in `feature/2.4-my-items`).

## 2. Data flow
1. The Provider taps **My Items** on More; the router lazy-loads `MY_ITEMS_ROUTES` at `/more/my-items` (title "My Items", ← Back in the shell header).
2. `MyItemsPage` loads the list through `CatalogItemService.list()` (`GET /api/catalog-items` after 2.4-T1b) and turns it into loading, error, empty or content (built in 2.4-T4c with a plain subscription, not `rxResource`; see the [2.4-T4c note](design-note-my-items-screen-build.md), section 9). Nothing is cached; every visit loads again.
3. The rows are `searchItems([...items].sort(compareItemNames), text)` (2.4-T2): sorted in the browser, filtered on every key, with no delay and no `?q=` in the URL.
4. Each row is an `<app-item-row>`: badge S/M, Item name, Unit price (`formatCurrency`), "Taxable"/"Not taxable", and the page's ⋮ button in its end slot.
5. A tap on the row sets `editing` to that item (2.4-T5c shows the Edit form from it). A tap on ⋮ opens `<app-item-menu>`; **Edit** closes it and sets `editing`, **Delete item** closes it and sets `deleting` (2.4-T6c shows the confirm dialog from it); the scrim, Esc or ✕ close it with no change.

## 3. Alternatives

### A. The item type before the generated client exists
#### Option A1: a local `catalog-item.ts` that copies what NSwag will generate (two string enums and an interface)
- **Pros:**
  - The tests compile now; after 2.4-T1b the file becomes a re-export of the generated types and no test changes.
- **Cons:**
  - A hand copy of the contract until 2.4-T1b; a wrong name shows up only at the swap.
#### Option A2: string literal unions (`'Service' | 'Material'`)
- **Pros:**
  - Shorter fixtures.
- **Cons:**
  - A literal is not assignable to the generated string enum (checked with `tsc`), so every fixture would have to change at the swap.

### B. What the tests stub
#### Option B1: a feature service, `CatalogItemService`, as the card says ("a stubbed catalog service")
- **Pros:**
  - The swap from the stub to `CatalogItemsClient` happens inside the service; the tests never see the API client.
- **Cons:**
  - One more file than Customers, whose list page injects the generated client directly.
#### Option B2: a port for the client, as in 2.1-T3 Phase A (`CustomersApi`)
- **Pros:**
  - A pattern this project has used.
- **Cons:**
  - The tests would provide the port, so their providers would change when the port is replaced by the generated client.

### C. How the tests see the Edit form (2.4-T5) and the delete flow (2.4-T6), which don't exist yet
#### Option C1: two read-only signals on the page, `editing` and `deleting` (the item, or `null`)
- **Pros:**
  - No extra file; 2.4-T5c and 2.4-T6c only add `@if (editing(); as item)` and `@if (deleting(); as item)` to the template, and these tests stay as they are.
- **Cons:**
  - The tests read the component's state, not the screen; the form and the dialog are tested by 2.4-T5b and 2.4-T6b.
#### Option C2: a separate "item flows" service the tests spy on
- **Pros:**
  - The tests check a call, not a field.
- **Cons:**
  - A service that only exists to be spied on; 2.4-T5c would still need state to show the form.
#### Option C3: wait and test only what is on the screen
- **Cons:**
  - The card's "opens the Edit item form" and "starts the delete flow" could not be tested in this task.

### D. Where the shared item row lives
#### Option D1: `shared/items/item-row/`, next to `item-search.ts`
- **Pros:**
  - `shared/items/` is already the place for catalog item code used by My Items and the Item picker (`client.md`).
- **Cons:**
  - It is a component outside `shared/ui/`.
#### Option D2: `shared/ui/item-row/`
- **Cons:**
  - `shared/ui/` holds generic components; this row knows about Type and Tax status.

### E. The search text in the URL (`?q=`), as on Customers
#### Option E1: no, the text lives only in the page
- **Pros:**
  - Much less code; the card asks only for filtering at once and clearing. The Edit form is a sheet over the list, so the page (and its text) stays while the Provider edits.
- **Cons:**
  - ← Back from another screen comes back with an empty search.
#### Option E2: yes, as on Customers
- **Cons:**
  - About 60 lines of timers and URL handling for a case that does not happen here (rows don't open another page).

## 4. Chosen approach and why
1. **Item type: A1. Service: B1. Seam: C1. Row: D1. Search: E1.**  
   **Reason:** the tests are written once and stay unchanged through 2.4-T4c, 2.4-T5c and 2.4-T6c; the swap to the generated client touches two small files only.
2. **The item menu keeps the shared sheet's ✕.** Andriy's layout has no ✕, but every sheet in the app has one (`Sheet` always draws it). The "no other buttons" test counts the action buttons only (Edit, Delete item) and leaves out ✕ (`.close`). Decided with the developer on 2026-11-19.
3. **The changed More test:** `more-page.spec.ts` expects four rows: Company profile, My Items, Tax and time zone, Account (the order of `layouts/more_options_360.png`). Changing this existing test was agreed with the developer on 2026-11-19.

### 4.1 The contract the stubs fix
Every name below is the contract 2.4-T4c keeps. Paths are under `src/client/src/app/`.

- **`features/my-items/catalog-item.ts`:** `enum CatalogItemType { Service = 'Service', Material = 'Material' }`, `enum TaxStatus { Taxable = 'Taxable', NotTaxable = 'NotTaxable' }`, `interface CatalogItem { id: string; name: string; unitPrice: number; type: CatalogItemType; taxStatus: TaxStatus; version: number }`. The names and values are what NSwag generates from the server contract (section 4.1 of the catalog item note). **2.4-T4c swap:** the file becomes `export { CatalogItemType, TaxStatus } from '../../api/generated/api-client'` plus `export type CatalogItem = CatalogItemResponse`. The tests import only from this file.
- **`features/my-items/catalog-item.service.ts`:** `@Injectable({ providedIn: 'root' }) class CatalogItemService` with `list(): Observable<CatalogItem[]>`. Stub: returns `NEVER`. **2.4-T4c:** `inject(CatalogItemsClient).listCatalogItems().pipe(map((r) => r.items))`. 2.4-T5c adds create and update, 2.4-T6c adds delete. It is provided in root and never in the page's `providers`, so the tests' `{ provide: CatalogItemService, useValue: { list } }` is the one the page gets.
- **`shared/items/item-row/item-row.ts`:** `ItemRow`, `app-item-row`. `item = input.required<ItemRowData>()`, where `ItemRowData` (in `shared/items/`) is `{ name: string; unitPrice: number; type: 'Service' | 'Material'; taxStatus: 'Taxable' | 'NotTaxable' }` (a string enum value fits a literal, checked with `tsc`, so `shared/` never imports a feature or the generated client). `pressed = output<void>()`. End slot `<ng-content select="[appItemRowEnd]" />` for the page's ⋮ (the Item picker puts its selection mark there). **2.4-T4c DOM:** `button.main` (the one tap target, min 64 px, highlighted while pressed) holding `.badge` (`role="img"`, `aria-label` "Service" or "Material", text "S" or "M"), `.name`, `.price`, `.tax` ("Taxable" or "Not taxable"); the end slot follows the button, never inside it (a button can't hold a button).
- **`features/my-items/item-menu/item-menu.ts`:** `ItemMenu`, `app-item-menu`. `item = input.required<CatalogItem>()`; outputs `editRequested`, `deleteRequested`, `closed`. **2.4-T4c DOM:** `<app-sheet [heading]="item().name">` with **Edit** (`.primary`) and **Delete item** (white, red text and border); the sheet's `closeRequested` (scrim, Esc, ✕) emits `closed`.
- **`features/my-items/my-items-page/`:** `MyItemsPage`, `app-my-items-page` (`.ts`, `.html`, `.scss`, `.spec.ts`). Public `editing: Signal<CatalogItem | null>` and `deleting: Signal<CatalogItem | null>` (private writable signals behind `.asReadonly()`); both `null` in the stub. **2.4-T4c DOM:** `<label for="item-search">Search items</label>`, `input#item-search` (`type="search"`, placeholder "Item name"); `ul.rows > li > app-item-row`; in each row's end slot `button.actions` with `aria-label` "Actions for {Item name}"; `<app-screen-state>` with `emptyTitle` "No items yet", `emptyText` "Add your first item." and `errorText` "Couldn't load. Check your signal and try again."; six `.skeleton-row` in its skeleton; `.no-match` "No items found." when the search matches nothing; **Add new item** in `<app-sticky-action-bar>` in every state (it opens the Add form in 2.4-T5c).
- **`features/my-items/my-items.routes.ts`:** `MY_ITEMS_ROUTES = [{ path: '', component: MyItemsPage }]`; the title is set on the `my-items` route in `more.routes.ts`, as for Company profile and Account.
- **`features/more/more.routes.ts`:** a new entry `my-items`, title "My Items", lazy `loadChildren` (2.4-T4b). The "My Items" row in `MORE_SECTIONS` is 2.4-T4c.

### 4.2 Which tests fail now and which already pass
- **Every new test fails** against the stubs: the templates are empty, so there are no rows, field, buttons or sheet, and `MORE_SECTIONS` has no My Items row. The check "nothing for the first 300 ms" passes alone against an empty page, so it sits inside the skeleton test (as on Customers) instead of its own test.
- **Still red after 2.4-T4c until PR #178 (2.4-T2b) is in the base:** the sort and search tests, because `searchItems` and `compareItemNames` are stubs in `feature/2.4-my-items` today. The fixture is not in My Items order and has names that don't match, so the stubs can't pass them by chance.
- **Every existing test** keeps passing, except the changed More test (red until 2.4-T4c) and the 12 tests of 2.4-T2a (red until PR #178).

### 4.3 Test list
`more-page.spec.ts` (navigation):
1. Changed: Settings shows Company profile, My Items, Tax and time zone, Account, each a link (`/more/my-items` for My Items).
2. New: tapping My Items opens `/more/my-items` with the title "My Items", ← Back and the page.

`my-items-page.spec.ts`, list and rows:
3. Loads the list once; "Search items" with the placeholder "Item name"; rows in My Items order (letters A–Z, then symbols, then digits).
4. Each row shows the badge S or M (named Service or Material), the Item name, the Unit price as `$1,234.56` (up to `$999,999.99`) and "Taxable" or "Not taxable".
5. A tap on a row sets `editing` to that item and opens no menu.
6. A tap on ⋮ opens the item menu for that item and leaves `editing` empty.
7. Each ⋮ is named "Actions for {Item name}".

States:
8. Nothing for 300 ms, then six skeleton rows, then the rows.
9. A failed load shows "Couldn't load. Check your signal and try again." with Try again, which loads again and shows the rows.
10. An empty catalog shows "No items yet", "Add your first item." and **Add new item** in the sticky action bar.

Search:
11. One character filters the rows at once (no timers advanced).
12. No match shows "No items found." with no rows, **Add new item** still in the sticky action bar; clearing the field shows every item again without a new load.

Item menu:
13. Its title is the item name; its action buttons are exactly Edit and Delete item (✕ not counted).
14. Edit closes the menu and sets `editing` to the item.
15. Delete item closes the menu and sets `deleting` to the item.
16. A tap on the scrim closes the menu; `editing` and `deleting` stay empty, the rows are unchanged and nothing is loaded again.

### 4.4 PR size
About 800 lines against the mentor's limit of 1,000: stubs about 150, `my-items-page.spec.ts` about 350, `more-page.spec.ts` about 20, this note about 170, the BMAD spec about 110. If it goes over, the BMAD spec and this note go in a PR of their own before the code.

### 4.5 Branches and how 2.4-T4c continues
1. This task is `task/my-items-screen-tests-#159`, made from `feature/2.4-my-items`. Its PR into `feature/2.4-my-items` is opened as a **Draft** and stays one until the branch is green.
2. Before 2.4-T4c starts, PR #178 (2.4-T2b) and 2.4-T1b (generated client) are merged into `feature/2.4-my-items`, and the feature branch is merged into this branch (a merge, not a rebase).
3. The builder of 2.4-T4c branches `task/my-items-screen-#160` from this branch and makes the tests pass **without changing what they expect**. If a test looks wrong, they tell Roman instead of changing it.
4. Their PR goes into `task/my-items-screen-tests-#159`; Roman reviews it.
5. When this branch is green (`npm run check`), the Draft is marked ready and goes into `feature/2.4-my-items`.

## 5. Risks and impact
1. **CI is red on this branch by design** until 2.4-T4c is merged into it. It must not be merged into `feature/2.4-my-items` alone.
2. **Dependencies of 2.4-T4c:** without PR #178 the sort and search tests stay red; without 2.4-T1b the service can't call the server. Both are in step 2 of section 4.5.
3. **The hand-copied type:** if the generated names differ from `catalog-item.ts` (for example the enum names), the swap fails to compile. Only that file and the service change; the tests don't.
4. **The seam reads the page's state:** 2.4-T5c and 2.4-T6c must show the form and the dialog from `editing` and `deleting`, not from new state, or these tests stop describing the screen.
5. **The menu ✕ differs from the layout** (section 4, decision 2); the client sees it at the sprint review.
6. **Not testable in jsdom:** the pressed highlight, long names that wrap (100 characters) and the chip beside `$999,999.99` at 360 px and 200% text. 2.4-T4c checks them by hand in the browser.
7. **Existing functionality:** one existing test changes (`more-page.spec.ts`); `more.routes.ts` gets a new entry, so `/more/my-items` opens an empty page until 2.4-T4c (no row leads there yet). The shared row is reused by the Item picker, so later changes to it affect both screens.
8. **The Item picker (2.5)** will need the item list from another feature; `CatalogItemService` and `catalog-item.ts` may then move to `shared/items/`.

## 6. Technologies
- Angular – 22.2 (signals, `rxResource`, standalone components, `@angular/build` unit-test builder).
- Vitest – 5.0 with jsdom 30.
- TypeScript – 6.0.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1.5 hours (2.4-T4b). Compared with 2.4-T1a (server tests and stubs, about 1 h 10 min): a similar number of tests, plus more stubs and the seam.

- Stubs that compile (route, page, row, menu, service, type) – 0.25 h;
- Navigation, list and row tests – 0.5 h;
- States and search tests – 0.25 h;
- Item menu tests – 0.25 h;
- Review loop, `npm run lint`, `format:check`, `build`, `test` – 0.25 h.

## 9. Progress
### 2.4-T4b
- **2026-11-19, done** as in sections 4.1–4.5. Branch `task/my-items-screen-tests-#159`, 854 lines: stubs 142, tests 422, this note 167, the BMAD spec 123.
- **Commits:**
  - the stubs (`cb8ae03`);
  - the navigation, list and row tests (`77a25b9`);
  - the states and search tests (`4f99c5c`);
  - the item menu tests (`2db7e7e`);
  - the review fixes (`48526ff`). They add subscription counting, **Add new item** in every state, a `$0.00` price and a search for `'A'`, and the route title is set only in `more.routes.ts`.
- **16 new tests, all fail** against the stubs: 2 in `more-page.spec.ts`, 14 in `my-items-page.spec.ts`. Only tests 3, 11 and 12 depend on PR #178; test 16 counts the rows instead.
- **Checks:**
  - `npm run lint`, `format:check` and `build` pass. The build shows one warning, the existing budget overrun in `company-profile-form.scss`.
  - `npm test`: 27 fail, 1,566 pass. The 27 are the 16 new tests and 11 of the 12 tests of 2.4-T2a, because PR #178 is not in the base. Their empty-text test passes against the stub.
- **Actual:** about 35 min (2026-11-19), including this note, against the estimate of 1.5 h.

### 2.4-T4c
- Built on 2026-11-20; see the [2.4-T4c design note](design-note-my-items-screen-build.md), sections 3, 4 and 9. The swipe down to close was added there as an opt-in `compact` mode of the shared `Sheet`. Actual time: to be filled in.
