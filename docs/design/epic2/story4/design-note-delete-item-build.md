# Design Note: 2.4-T6c. Delete an item
**Task:** [2.4-T6c Delete an item](https://github.com/Reenbit/camp-2026-mmartsinko/issues/166) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-23

## 1. What this touches
**Client only.** Makes the 2.4-T6b tests ([note](design-note-delete-item-tests.md)) pass and matches the 2.4-T6a layouts ([note](design-note-delete-item-layouts.md)): **Delete item** from the item menu and from the Edit item form, through the shared confirm dialog. The endpoint and the generated `deleteCatalogItem` already exist (2.4-T1b).

- **`confirm-dialog`:** a label for the keep button and a "danger" variant of the action button.
- **`CatalogItemService.delete(id)`:** the stub calls `deleteCatalogItem`.
- **`MyItemsPage`:** the dialog, the request, removing the item from the list, the failure banner with **Try again**.
- **`ItemForm` (2.4-T5c):** an input and an output for the same banner at the top of the form.

**Not in this task:** the form itself (2.4-T5c), the Item picker test (2.5-T1b), documents (Line items are copies), the server.

## 2. Data flow
1. **Menu:** ⋮ → **Delete item**; **form:** **Delete item** emits `deleteRequested`. The page sets `deleting` and shows "Delete {Item name}?", "Documents already created keep this line.", **Keep item** (first, focused) and **Delete**.
2. **Keep item**, Esc or the scrim close the dialog; nothing is sent.
3. **Delete** calls `delete(id)` once; the dialog is `busy` (spinner, a second tap and **Keep item** ignored).
4. **Success or 404** (read from `status`): the dialog and the form close; the item leaves the list with no new `GET`, no toast, no message.
5. **Other error:** the dialog closes; the item stays; the banner "Couldn't save. Check your signal and try again." with **Try again** shows in the form if it was open, else on the list. **Try again** sends `delete(id)` for the same item.

## 3. Alternatives

### The danger variant and Keep item on top of the shared dialog
#### Option A: CSS only (`order`, red class)
- **Pros:**
  - The template doesn't change.
- **Cons:**
  - The DOM order differs from the screen order (Tab, screen reader); the 2.4-T6b test on the DOM order fails.
#### Option B: inputs `keepLabel` and `actionVariant`; "danger" puts Keep item first in the DOM
- **Pros:**
  - Archive is unchanged by the defaults; the focus trap needs no change.
- **Cons:**
  - The buttons are placed in two orders (`ngTemplateOutlet`), a bit more template.

### The failure banner of a delete from the form
#### Option A: `ItemForm` input and output, banner in the place of its save-error banner
- **Pros:**
  - Inside the form, as the 2.4-T6b tests require; one banner at a time.
- **Cons:**
  - The form knows about delete failures.
#### Option B: banner on the list behind the form
- **Pros:**
  - The form doesn't change.
- **Cons:**
  - The Provider doesn't see it behind the sheet; the tests reject it.

### Focus after the dialog closes
The item's row (or the form's button) no longer exists, so the dialog has nothing to return the focus to.
#### Option A: leave it on `<body>`
- **Pros:**
  - No code.
- **Cons:**
  - Keyboard and screen-reader users start from the top; a failure is not announced.
#### Option B: search field after success, banner after failure
- **Pros:**
  - An element that always exists; the failure is read at once.
- **Cons:**
  - A few lines and a manual check.

## 4. Chosen approach and why
1. **Dialog: B.** The danger button uses the `button-danger` mixin. **Reason:** one shared dialog (2.4-T6a) and the DOM order equals the screen order.
2. **Banner in the form: A.** **Reason:** the tests need it inside the form, and the form already owns that place for save errors.
3. **Focus: B.** **Reason:** the Provider may use a keyboard; the tests check only **Keep item**, the rest is checked by hand.
4. **Flow state stays in the page; `status` is read, never `instanceof SwaggerException`; 404 is success.** **Reason:** the decisions of 2.4-T6b (the client throws two error shapes).
5. **Order of work:** the dialog, service and menu flow first; the form part when 2.4-T5c is in.

## 5. Risks and impact
1. **2.4-T5c (#163) is not done:** `ItemForm` is an empty stub, so the form cases and the form banner can't pass. The task can start but not be merged before it.
2. **Shared dialog:** Archive customer must stay as it is; its tests guard it, and the new inputs get tests in `confirm-dialog.spec.ts`.
3. **The form banner is not drawn:** it is built as the form's save-error banner; a save error and a delete error never show together.
4. **404 on Try again** means the first `DELETE` got through; the item is treated as deleted. A delete sends no `version`.
5. **Not testable in jsdom:** button colours, the wrap of a 100-character title, focus order; checked by hand at 360 px, 200% text and with the keyboard.
6. **Open BA questions** change the dialog CSS, the text sizes or the 404 behaviour and the 2.4-T6b tests.
7. **Docs:** update `CLAUDE.md` and `.claude/rules/client.md` when done.

## 6. Technologies
- Angular – 22.2; Vitest – 5.0 with jsdom 30; TypeScript – 6.0; RxJS – 7; NSwag client – 14 (`deleteCatalogItem`).

## 7. Questions for the BA/QA intern
- **Requirements:** stacked buttons (Keep item above Delete), not side by side as in DESIGN.md "Destructive actions". Acceptable, and will DESIGN.md be updated?
- **Requirements:** 16 px text, not DESIGN.md's 17 px title and 13.5 px text. Confirm?
- **Acceptance criteria:** after a failed delete from the form, it stays open with the banner and **Try again** at its top. Right?
- **Acceptance criteria:** on a `404` the item just disappears. Or show "We can't find that. It may have been deleted."?
- **Future considerations:** should Archive customer get the same dialog look later?

## 8. Estimate
2 Hours.

- `confirm-dialog` inputs, variant and tests – 0.5 h;
- Service and page flow (dialog, removal, banner, retry, focus) – 0.75 h;
- `ItemForm` input, output and banner (after 2.4-T5c) – 0.25 h;
- Manual check, review loop and `npm run check` – 0.5 h.

## 9. Progress
### 2.4-T6c
- **2026-11-23, built** as in sections 3 and 4, for the item menu: `confirm-dialog` (`keepLabel`, `actionVariant`, the buttons in one `@for` so the DOM order follows the variant), `CatalogItemService.delete`, and the page (dialog, busy, removal without a new `GET`, 404 as success, failure banner with Try again, focus on the search field or the banner).
- **Deviation from sections 1 and 4.2:** nothing for the Edit form here (developer's decision, `ItemForm` is still the 2.4-T5b stub). The form's banner input and output, **Delete item** and showing `<app-item-form>` on the page go to 2.4-T5c. The `Edit form` cases of 2.4-T6b stay red until then.
