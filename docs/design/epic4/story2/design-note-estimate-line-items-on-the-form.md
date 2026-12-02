# Design Note: 4.2-T3. Line items on the Estimate form
**Task:** [4.2-T3 Line items on the Estimate form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/362) (Story 4.2: "Line items on an Estimate")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-02

## 1. What this touches
**Client only**, in three steps as the card says: the layouts in `layouts/estimate-line-items/` (`form_items_added`, `form_quantity`, `form_item_removed`, `form_saved_toast`, `form_20_items`, `form_quantity_max`, and the 200% text), then the failing tests, then the build. The server limits (4.2-T1) and the Item picker (4.2-T2) are already in the branch, so nothing is built against a stub.

- **`features/estimates/estimate-line/`:** the row becomes editable. It keeps the look of the My Items row, with the Taxable chip under the price, and gets the − / + stepper and the ✕ in the top-right corner. Its read-only form, used on the saved Estimate, gets the same look, so a row does not change after Save.
- **`features/estimates/estimate-sheet/`:** the Line items get a local id; the sheet changes the quantity and removes rows through its `items` model, shows **Choose items** inactive with "An estimate can have up to 20 items." at 20 rows, and tells the page when **Choose items** is tapped.
- **`features/estimates/estimate-form-page/`:** reads My Items on each tap of **Choose items**, opens the Item picker with the room left, turns what it returns into rows, shows the banner of a failed read or of a refused Save, and holds one history entry for the form and the picker together.
- **`shared/items/item-picker/`:** one small addition, `requestClose()`, so Back can close the picker or ask "Discard changes?" in its Add new item form.
- **Not in this task:** the picker itself (4.2-T2), the server limits (4.2-T1), tax and totals (4.3), **Generate link** (4.4), and showing the quantity on the saved Estimate screen.

## 2. Data flow
1. The Provider taps **Choose items**. The page reads My Items (`CatalogItemService.list()`); while it is on the way the button shows it is busy and a second tap is ignored.
2. A failed read shows a banner above the button, "Couldn't load. Check your signal and try again.", with **Try again**, which reads again. A good read opens the Item picker as a bottom sheet with `roomLeft` = 20 minus the rows. The form's history entry is held while the picker is open.
3. The Provider ticks items and taps **Save**. An item that is already a row on the form stays in the picker, grey, read as "Already added", and cannot be ticked (BA decision of 2 Dec 2026, overriding the story line "the same item can be added again"); the page finds it by name, unit price, type and tax status, and `✕` on the row makes it tickable again. The picker returns the items in the order they were tapped, each with name, unit price, type and tax status. Each becomes a new row at the end: its own local id, quantity 1, `taxable` from the tax status. **Cancel**, ✕, Esc and the scrim add nothing.
4. **+** and **−** change the quantity of that row by 1 and Subtotal is counted again at once. **−** is inactive at 1. **+** is inactive at 999 and "You can add up to 999 of one item." shows under the row until the quantity goes down. **✕** removes the row, with no confirmation, and Subtotal is counted again. Name, price and tax status are not edited, and My Items is never changed from a row.
5. At 20 rows **Choose items** is inactive and "An estimate can have up to 20 items." shows under it; the picker gets the room left, so it is 0 only when the button is inactive.
6. The form counts as changed while it has rows (it always starts empty, so adding, removing and the quantity are all covered). With no rows the two grey rows come back and Save is inactive. Cancel, "‹ Job" and Back ask "Discard changes?" when there are rows.
7. **Save** sends `POST /api/jobs/{jobId}/estimates` with `items` in the order of the rows, each as `{name, unitPrice, type, taxable, quantity}` (the local id is not sent). A `201` opens the Estimate. A `400` with an `estimate.*` code shows its text in the banner. Other failures behave as in 4.1.

## 3. Alternatives

### A. What a row on the form is
#### Option A: add a local `id` to the request type (`CreateEstimateItemRequest & { id }`)
- **Pros:**
  - Smallest change; the sheet's `items` model keeps its meaning.
- **Cons:**
  - The generated request type is an open object (`[key: string]: any`), so an extra field would be sent to the server by mistake and the compiler would not notice.

#### Option B: a type of its own, `EstimateLineItem` (`id`, `name`, `unitPrice`, `type`, `taxable`, `quantity`)
- **Pros:**
  - The id is a client-only field and is dropped when the request is built.
  - A saved Estimate's item (`EstimateItemResponse`) already has this shape and its own id, so the read-only screen passes its items to the sheet as they are.
  - Rows can be tracked by id, so the focus and the stepper stay on the right row after a change.
- **Cons:**
  - One conversion from the picker's result and one to the request.

### B. Where the row changes happen
#### Option A: the page owns the list and the sheet only draws it and emits events
- **Pros:**
  - One owner of the state.
- **Cons:**
  - Every sheet user, including the read-only screen, gets inputs and outputs it does not need; the page repeats code that is about drawing rows.

#### Option B: the sheet changes the quantity and removes rows through its `items` model; the page only adds rows and opens the picker
- **Pros:**
  - The sheet already has a two-way `items` model and already counts Subtotal and the 20-row state, so the rules are in one place.
  - The page keeps what needs the network and the history: the picker, the read of My Items, Save.
- **Cons:**
  - The list is changed in two places (the sheet and the page).

### C. When My Items is read for the picker
#### Option A: once, on the first tap, and kept while the form is open
- **Pros:**
  - One short wait.
- **Cons:**
  - An item saved with **Save to My Items** in the picker would be missing the next time the picker opens, though it is in My Items.

#### Option B: on every tap of **Choose items**
- **Pros:**
  - The list is always the latest, nothing saved is lost, and there is no cache to keep right.
- **Cons:**
  - A short wait on each open.

### D. Browser Back while the picker is open
#### Option A: the form's own history entry covers the picker too (`isOpen = has rows || picker open`)
- **Pros:**
  - The same pattern as the Job screen, which holds one entry for its Visit and Edit job sheets.
  - Back closes what is on top and leaves the page as it was.
- **Cons:**
  - A small change to the shared picker (`requestClose()`).

#### Option B: the picker holds an entry of its own
- **Pros:**
  - Pages need no history code for it.
- **Cons:**
  - Two entries stacked, a case no screen has today, and harder to test.

#### Option C: no entry for the picker
- **Pros:**
  - No change.
- **Cons:**
  - Back on the phone leaves the form with the picker open over it, so the person loses the screen under it.

### E. One row component or two
#### Option A: one `EstimateLine` with an `editable` input
- **Pros:**
  - The form row and the saved row look the same, so nothing jumps after Save, and one set of styles.
- **Cons:**
  - The component has two modes.

#### Option B: a new editable row next to the read-only one
- **Pros:**
  - Each component is simple.
- **Cons:**
  - Two layouts to keep equal, and the Taxable chip would stay on the price line in one and under it in the other.

### F. A refused Save (`400` with `estimate.too_many_items` or an `estimate.item_*` code)
#### Option A: the red banner with the code's text and **Try again**
- **Pros:**
  - The same banner as every other failed Save.
- **Cons:**
  - Sending the same rows again gives the same error, so **Try again** is misleading.

#### Option B: the red banner with the code's text and no action; it closes when the rows change or on the next Save
- **Pros:**
  - Honest: the Provider must change something first.
- **Cons:**
  - A banner variant with no action to test.

### G. **Choose items** at 20 rows
#### Option A: the `disabled` attribute
- **Pros:**
  - Native.
- **Cons:**
  - A screen reader skips it, so the reason under it may never be read.

#### Option B: `aria-disabled` with the text linked by `aria-describedby`; a tap does nothing
- **Pros:**
  - The button can be reached and its reason is read. The picker's inactive buttons already work this way.
- **Cons:**
  - The inactive look and the ignored tap are written by hand.

## 4. Chosen approach and why
1. **A. Row type: Option B.**  
   **Reason:** the local id must never reach the server, and the saved Estimate's item already has this shape, so the sheet takes both without conversion.
2. **B. Where changes happen: Option B.**  
   **Reason:** the sheet already owns the model, Subtotal and the row limit; the page keeps only what needs the network and the history.
3. **C. Reading My Items: Option B** (the developer's decision).  
   **Reason:** an item saved from the picker must show next time, and there is no cache to keep right. The wait while the button is busy is short, and a failed read has its own banner with **Try again**.
4. **D. Back: Option A** (the developer's decision).  
   **Reason:** it is the pattern the Job screen already uses. With rows on the form the entry stays when the picker closes; with none it is given back.
5. **E. Row component: Option A** (the developer's decision, with the BA's yes to aligning the saved row).  
   **Reason:** the Taxable chip goes under the price in both modes, so a row is the same before and after Save.
6. **F. Refused Save: Option B.**  
   **Reason:** it avoids a **Try again** that cannot work. The text comes from `errorMessageFor(code)`, so the ten texts of 4.2-T1 are used and no new message is written in a component.
7. **G. Choose items at 20: Option B.**  
   **Reason:** the reason for the inactive button is read by a screen reader, as the picker's own inactive buttons do.
8. **Texts.** "An estimate can have up to 20 items." is already in `ERROR_MESSAGES` (4.2-T1) and is reused. "You can add up to 999 of one item." is new: a client-only text kept in `estimate-views.ts` beside the load text, built from `ESTIMATE_ITEM_QUANTITY_MAX`. Both limits come from `api-limits.ts`, never typed again.
9. **Row look (the developer's choices).** One white card for each row (as `estimate_new_with_items`); no line total next to the quantity; no scroll to the new row; a tap on **+** and **−** changes the quantity by 1, with no repeat on a long press; the message at 999 stays while the quantity is 999. The S and M badges and the Taxable chips use the colors of the Item picker (Service yellow, Material blue), so the form row, the picker row and the saved row match.
10. **Button name.** **Choose items** on the form, as the mockups of Story 4.2 and #245 say (the developer's decision; the card said "Add item", the layouts of this task are drawn with **Choose items**). The picker's own title is also "Choose items".
11. **Focus after ✕.** It moves to the next row's ✕, or to the previous row's, or to **Choose items** when no row is left. Each button has a name with the item in it ("Remove Kitchen faucet", "Decrease quantity of Kitchen faucet") and the quantity is announced politely.

## 5. Risks and impact
1. **The saved Estimate row changes look:** the Taxable chip moves under the price. `estimate-page`, `estimate-sheet` and Job-screen specs and the 4.1 layouts (`estimate_new_with_items`, `estimate_saved`, `estimate_large_text`) need to be redrawn or rechecked.
2. **Back with two things open:** the entry is shared by the form and the picker. Three cases need tests: a form with no rows and the picker closed without adding (entry given back), a form with rows and the picker closed (entry kept), and Back inside the Add new item form (asks "Discard changes?" only when something is typed).
3. **Shared picker changed:** `requestClose()` is the only change. The picker has no other caller yet, so the risk is small, but its own specs must stay green.
4. **Stale My Items:** Line items are copies, so a change or delete in My Items after the picker closed does not touch a row. The server is sent no catalog id, so nothing can go missing there.
5. **A read that ends after the Provider left:** a late answer must not open the picker over another screen; the page checks that it is still alive, and ignores a second tap while one read is on the way.
6. **Totals at the limits:** the largest Subtotal is 20 × 999 × $999,999.99, about $19.98 billion. It must be shown whole in the totals panel at 360 px and at 200% text; the panel is checked on the layouts.
7. **Narrow rows:** the badge, the name, the stepper and the ✕ must fit at 360 px with 48 px tap targets. At 200% the row keeps its narrow layout (the stepper and ✕ under the text). The layouts decide this before the tests.
8. **Refused Save texts:** the `400` codes arrive as field errors; the banner shows the first `estimate.*` one. A code with no text would not compile (`ERROR_MESSAGES` is a `Record`), and the existing test that every code has a text covers it.
9. **Order of work:** the failing tests are committed first, so CI is red until the build commit lands; the pull request is not merged before it.
10. **Totals and tax:** Tax stays $0.00 and Total equals Subtotal until 4.3. The "Sales tax (8.25%)" in the mockups is only a guide for 4.3.

## 6. Technologies
- Angular – 22.2.4 (standalone components, signals, `OnPush`).
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (`firstValueFrom` for the My Items read).
- NSwag-generated client – 14.7.1 (no regeneration needed here).
- Vitest – 5.0.5 with jsdom 30.1.3.
- SCSS with the design tokens; no new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** The card says the form button stays **Add item**, but the mockups and #245 say **Choose items**, and the layouts use **Choose items**. Is **Choose items** final? The tests and layouts follow it.
- **Requirements:** Is "Couldn't load. Check your signal and try again." with **Try again** the right text when My Items cannot be read?
- **Acceptance criteria:** Is "You can add up to 999 of one item." the right text when **+** stops at 999? It is not in #245 and shows under the row, in red with an error icon.
- **Testing:** When Save is refused with an `estimate.*` code, the banner has no **Try again**, because the same rows would be refused again. Is that right?
- **Future considerations:** The saved Estimate and the Customer's page show only the unit price, with no quantity or line total, so with a quantity of 2 the Subtotal does not add up on screen. Should they show the quantity and the line total in a later story?

## 8. Estimate
10 Hours.

- layouts at 360 px and 200% text, with approval – 2 h;
- failing tests (row, stepper, limits, picker wiring, history, banners) – 3 h;
- editable row, stepper and ✕ – 2 h;
- sheet, page, picker wiring, history and My Items read – 2 h;
- `requestClose()` of the picker, banners and texts – 0.5 h;
- full checks and docs – 0.5 h.

## 9. Change after review (2 Dec 2026)
The BA decided that an item already on the Estimate is not offered again: it stays in the Item picker, grey and not tickable (`ItemPicker.unavailableIds`, `ItemRow.disabled`), so the story line "the same item can be added again as one more Line item" no longer applies. The page passes the ids of My Items that match a row by name, unit price, type and tax status (`isRowOf`). Not covered: an item typed in **Add new item** with the same fields as a row is still added.

**Decision: match by value, not by catalog id.** A row keeps a copy of the item's fields and no catalog id, so the picker greys an item when some row has the same name, unit price, type and tax status. This was chosen on purpose: all four fields matching means it is the same item for the Provider. The two known side effects are harmless: two My Items entries with identical fields both turn grey (a duplicate in My Items), and an item whose price was changed in My Items after it was added is offered again, so it can be added once more at the new price. Carrying a catalog id on each row would make the match exact, but an item typed in **Add new item** without saving has no id, so it would not remove the exception above. Revisit if the BA or testing finds a real case where this gets in the way.
