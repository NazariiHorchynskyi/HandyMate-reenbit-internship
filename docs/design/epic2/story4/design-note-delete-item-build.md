# Design Note: 2.4-T6c. Delete an item
**Task:** [2.4-T6c Delete an item](https://github.com/Reenbit/camp-2026-mmartsinko/issues/166) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-23

## 1. What this touches
**Front end only.** Makes the 2.4-T6b tests ([note](design-note-delete-item-tests.md)) pass and matches the 2.4-T6a layouts ([note](design-note-delete-item-layouts.md)): **Delete item** from the item menu and from the Edit item form, through the shared confirm dialog. The endpoint and the generated `deleteCatalogItem` already exist (2.4-T1b); the form exists since 2.4-T5c.

- **`confirm-dialog`:** a label for the keep button and a "danger" variant of the action button.
- **`CatalogItemService.delete(id)`:** the stub calls `deleteCatalogItem`.
- **`MyItemsPage`:** the dialog, the request, removing the item from the list, the failure banner with **Try again**, closing the form after a delete from it.
- **`ItemForm`:** inputs and an output for the failure banner at its top, and a slot (`<ng-content />`) inside its sheet for the dialog.
- **`ItemRow`:** the badge S of a Service is amber (#8A5A00 on #FFF4D6) and M stays blue (a colour change asked for during this task; the mockup is not changed).

**Not in this task:** the Item picker test (2.5-T1b), documents (Line items are copies), the server, the layouts and mockups.

## 2. Data flow
1. **Menu:** ⋮ → **Delete item**; **form:** **Delete item** emits `deleteRequested`. The page sets `deleting` (and remembers that it started in the form) and shows "Delete {Item name}?", "Documents already created keep this line.", **Keep item** (first, focused) and **Delete**. From the form the dialog sits inside the form's sheet.
2. **Keep item**, Esc or the scrim close the dialog; nothing is sent.
3. **Delete** calls `delete(id)` once; the dialog is `busy` (spinner, a second tap and **Keep item** ignored).
4. **Success or 404** (read from `status`): the dialog closes; the item leaves the list with no new `GET`, no toast, no message; a form it started from closes too (with its history entry); the focus goes to the search field.
5. **Other error:** the dialog closes; the item stays; the banner "Couldn't save. Check your signal and try again." with **Try again** shows at the top of the form if it started there (the form stays open), else at the top of the list, and takes the focus. **Try again** sends `delete(id)` for the same item. The text is the one of `item_delete_error_360` (2.4-T6a, decision 6), as a failed restore of a customer has.
6. **The form closes meanwhile** (Back): a dialog open over it goes with it and does not come back in the next form; a failure answered after that shows its banner on the list, not in the next form. A page left while the `DELETE` is on its way does nothing with the answer.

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
  - The buttons are placed in two orders (one `@for` over the order, each button written once), a longer template.

### The failure banner of a delete from the form
#### Option A: `ItemForm` inputs and output, banner in the place of its save-error banner
- **Pros:**
  - Inside the form, as the 2.4-T6b tests require; one banner at a time.
- **Cons:**
  - The form knows about delete failures.
#### Option B: banner on the list behind the form
- **Pros:**
  - The form doesn't change.
- **Cons:**
  - The Provider doesn't see it behind the sheet; the tests reject it.

### Where the dialog is when a delete starts in the form
#### Option A: next to the form, on the page
- **Pros:**
  - The form needs no slot.
- **Cons:**
  - The sheet's focus guard and the dialog's focus return pull the focus back and forth until the call stack overflows (found by the tests).
#### Option B: projected into the form's sheet (`<ng-content />`), as the Archive customer dialog is in the Customer form
- **Pros:**
  - The sheet's focus guard leaves it alone; the page keeps the dialog logic and one dialog template.
- **Cons:**
  - The form has a slot only for this.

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
  - A few lines and a manual check; the search field may open the soft keyboard on a phone.

## 4. Chosen approach and why
1. **Dialog: B.** The danger button uses the `button-danger` mixin. **Reason:** one shared dialog (2.4-T6a) and the DOM order equals the screen order.
2. **Banner in the form: A** (`deleteFailed`, `deleteRetrying`, `deleteRetried`). A failed delete clears a save banner and a save banner hides the delete one. **Reason:** the tests need it inside the form, and the form already owns that place for save errors.
3. **Dialog from the form: B.** **Reason:** A overflows the stack; B is what the Customer form does.
4. **Focus: B.** **Reason:** the Provider may use a keyboard; the tests check only **Keep item**, the rest is checked by hand.
5. **Flow state stays in the page; `status` is read, never `instanceof SwaggerException`; 404 is success.** **Reason:** the decisions of 2.4-T6b (the generated API client throws two error shapes).
6. **Order of work:** the dialog, service and menu flow first; the form part when 2.4-T5c was merged.
7. **Edge cases (a review found them):** `closeForm()` clears a dialog opened over the form unless its `DELETE` is on its way; a failure from a form that is closed by then is shown on the list; the page ignores the answer once it is destroyed; and the form takes the focus again when Try again fails once more. **Reason:** otherwise the dialog or the banner comes back in the next form, belonging to another item, or the failure is not announced.
8. **Buttons stacked (Keep item above Delete), not side by side:** confirmed by the BA. DESIGN.md is still to be updated.

## 5. Risks and impact
1. **Shared dialog:** Archive customer must stay as it is; its tests guard it, and the new inputs have tests in `confirm-dialog.spec.ts`.
2. **There is no layout for the form banner:** it is built like the form's save-error banner; the customer sees it at the sprint review.
3. **404 on Try again** means the first `DELETE` got through; the item is treated as deleted. A delete sends no `version`.
4. **Not testable in jsdom:** button colours, the wrap of a 100-character title, the order of the focus on a real screen. See "Not done" in section 9.
5. **Open BA questions** (section 7): another answer changes the dialog CSS, the text sizes, or the 404 behaviour and the 2.4-T6b tests.
6. **Focus on the search field after a delete** may open the soft keyboard on a phone, which a user of about 60 may find odd. Decide after the manual check; the focus is one line in `remove()`.
7. **`ItemForm` is shared with 2.4-T5c's code:** the changes are additive (new inputs, output and slot); its own tests pass unchanged.

## 6. Technologies
- Angular – 22.2; Vitest – 5.0 with jsdom 30; TypeScript – 6.0; RxJS – 7; NSwag client – 14 (`deleteCatalogItem`).

## 7. Questions for the BA/QA intern
- **Requirements:** 16 px text, not DESIGN.md's 17 px title and 13.5 px text. Confirm?
- **Acceptance criteria:** after a failed delete from the form, it stays open with the banner and **Try again** at its top. Right?
- **Acceptance criteria:** on a `404` the item just disappears. Or show "We can't find that. It may have been deleted."?
- **Future considerations:** should Archive customer get the same dialog look later?

## 8. Estimate
2 Hours.

- `confirm-dialog` inputs, variant and tests – 0.5 h;
- Service and page flow (dialog, removal, banner, retry, focus) – 0.75 h;
- `ItemForm` inputs, output, slot and banner – 0.25 h;
- Manual check, review loop and `npm run check` – 0.5 h.

## 9. Progress
### 2.4-T6c
- **2026-11-23, built in two parts.** First the menu (`confirm-dialog` with `keepLabel` and `actionVariant`, `CatalogItemService.delete`, the page flow), while the form was still a stub. Then, after 2.4-T5c was merged, the Edit form (section 4, points 2 and 3). The amber S badge was added on request in its own commit.
- **Deviation from the first plan:** the dialog from the form is projected into the form's sheet, not placed next to it (section 3).
- **Tests:** new ones in `confirm-dialog.spec.ts` (danger variant: order, classes, focus, Tab; confirmed, cancelled, busy and the keep label), `item-form.spec.ts` (2 for the new inputs), `my-items-page.spec.ts` (the S badge) and `my-items-page-delete.spec.ts` (3 beyond the card: focus after a delete, a dialog over a form that closes, a failure after the form closed). The 26 delete cases of 2.4-T6b (menu and form) pass unchanged. `npm test`, `npm run lint`, `format:check` and `build` pass (the one build warning is the existing budget in `company-profile-form.scss`).
- **Review:** an independent review found the edge cases of point 4.7; they are fixed and the two tests for them fail without the fix. **Not changed:** a list reload racing a delete (a delete cannot start while the list loads, and the case is too rare), and the focus on the search field (see 5.6).
- **Not done:** the manual check at 360 px, at 200% text and with the keyboard (the focus after a delete from the form, and the soft keyboard on a phone).
