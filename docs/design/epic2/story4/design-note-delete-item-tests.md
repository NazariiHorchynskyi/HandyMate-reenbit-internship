# Design Note: 2.4-T6b. Tests: delete an item
**Task:** [2.4-T6b Tests: delete an item](https://github.com/Reenbit/camp-2026-mmartsinko/issues/165) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-20

## 1. What this touches
**Client only, tests first.** Failing Vitest component tests for 2.4-T6c ([#166](https://github.com/Reenbit/camp-2026-mmartsinko/issues/166)): deleting a catalog item from the item menu and from the Edit item form, through the shared confirm dialog. Texts and states come from the 2.4-T6a layouts and [design note](design-note-delete-item-layouts.md) (PR #184, merged into `feature/2.4-my-items`).

- **Stub:** `CatalogItemService.delete(id)`, which never answers (`NEVER`), like the stubs of 2.4-T5b next to it.
- **Tests:**
  - `features/my-items/my-items-page/my-items-page-delete.spec.ts` (new): page tests with the service stubbed by `useValue`, as in 2.4-T4b.
  - `features/my-items/catalog-item.service.spec.ts` (new): the real `delete` with `CatalogItemsClient` stubbed, so it can't stay a stub unnoticed.

**Not in this task:** the dialog, the page wiring and the shared `confirm-dialog` changes (2.4-T6c); the Edit form (2.4-T5c); the Item picker test (goes to 2.5-T1b, #169); any server change.

## 2. Data flow
1. **From the menu:** ⋮ → **Delete item**; the page sets `deleting` and shows the dialog "Delete {Item name}?", "Documents already created keep this line.", **Keep item**, **Delete**.
2. **From the form:** **Delete item** in `<app-item-form>` emits `deleteRequested`; the page shows the same dialog over the open form.
3. **Keep item** (or Esc, scrim) closes the dialog; nothing is sent; the item and the form stay.
4. **Delete** calls `delete(id)`. While it is on its way the dialog shows a spinner on **Delete** and ignores a second tap and **Keep item**.
   - **Success or 404:** the dialog and the form close; the item leaves the list with no new `GET`, no toast, no message.
   - **Network or server error:** the dialog closes; the item stays; the banner "Couldn't save. Check your signal and try again." with **Try again** shows, **in the form** if it was open (the form stays open), else on the list; **Try again** sends `DELETE` again.

## 3. Alternatives

### How the form-case tests start the delete
#### Option A: page tests in a new file; emit `deleteRequested` on the `ItemForm` the page shows
- **Pros:**
  - The page owns the flow; no conflict with 2.4-T5b's page tests in `my-items-page.spec.ts`.
  - Typed (the stub `ItemForm` is in the base since PR #186) and independent of the form's template.
- **Cons:**
  - A rename of the output in 2.4-T5c changes the tests.
#### Option B: click **Delete item** in the form
- **Pros:**
  - Closest to the Provider's action.
- **Cons:**
  - Needs the finished form template (2.4-T5c); that button is tested by 2.4-T5b.

### The banner after a failed delete from the form
#### Option A: require only the banner and **Try again** somewhere on screen
- **Pros:**
  - Doesn't touch the form's contract.
- **Cons:**
  - A banner on the list behind the form's sheet would pass, and the Provider wouldn't see it (the sheet doesn't make the page `inert`, so this can't be checked another way).
#### Option B: in the form case, require the banner and **Try again** inside `app-item-form`
- **Pros:**
  - Matches the layout note ("top of the form"); catches a hidden banner.
- **Cons:**
  - 2.4-T6c must give the form a way to show it (a new input); the form exists by then (2.4-T5c).

### The errors the tests throw
#### Option A: `SwaggerException` only
- **Cons:**
  - The generated client throws the plain `ApiProblemDetails` when the server sends a body, so an `instanceof SwaggerException` implementation would pass and fail on a real `404`.
#### Option B: both shapes for `404` and `500`, and a `SwaggerException` with status 0 for no connection
- **Pros:**
  - The page must read `status`, which both shapes have.

## 4. Chosen approach and why
1. **A, a new `my-items-page-delete.spec.ts`.** **Reason:** the page owns the flow and the file avoids a conflict.
2. **B, banner inside the form in the form case.** **Reason:** it is the only way to see in jsdom that the Provider can see it; the form's new input is 2.4-T6c's work. In the menu case the banner is on the page.
3. **B, both error shapes.** **Reason:** the real client throws both; the stub's doc comment says so.
4. **Long name:** the title shows all 100 characters and is not `nowrap` or `text-overflow: ellipsis`. **Reason:** all jsdom can show; the wrap is checked by hand.
5. **No Item picker test here.** **Reason:** the picker doesn't exist and the card says "covered again in 2.5-T1b". Passed to #169: the picker reads `list()` on every open with no cache. Decided with the developer on 2026-11-20.
6. **Beyond the card, agreed with the developer:** the in-flight test (one `DELETE`, spinner, second tap and Keep item ignored) and a service test for `delete`. **Not written:** deleting the last item and deleting under a search (the list state follows from the item being removed), other statuses (401, 403, 429; the card says only network, server and 404), a second tap on **Try again** and the page being destroyed during a request.

**Tests** (each case runs twice, from the menu and from the form):
1. The dialog opens with the title, text and both buttons; nothing is sent. **Keep item** is the first button and has the focus (a stray Enter keeps the item); both layouts put it first.
2. **Keep item** closes it; `delete` is not called; the list (and the form) stay.
3. **Delete** calls `delete` once with the id; the dialog (and the form) close; the item is gone and the rest are in My Items order with no reload and no toast. Run on the first row (AC repair) and on the last (Paint touch-up).
4. While the answer is pending: a spinner on **Delete**, one call, a second **Delete** and **Keep item** do nothing; then the answer closes everything.
5. A 100-character name in the title (see 4).
6. **404** with an empty body and with a problem body: the same as 3, no banner.
7. **No connection**, **500** with an empty body, **500** with a problem body, on the last row (Paint touch-up, so a retry of the first row would fail): the banner and **Try again** (in the form in the form case), the item stays; **Try again** sends `delete` for the same id and then the item is gone.
8. **404 on Try again** after a failure: the item is treated as deleted (the first `DELETE` may have got through and only its answer was lost).

`catalog-item.service.spec.ts`: `delete(id)` calls `deleteCatalogItem(id)` and completes; a failure (an exception or a problem object) comes out unchanged.

The dialog is found by `role="alertdialog"` and its buttons by text; "no toast" is `ToastService.toast()` being `null` (the service is added to the spec's providers, as in the other specs). **Every test fails now:** the page shows no dialog or form, `delete` never answers, and the helpers throw when an element is missing; existing tests keep passing.

## 5. Risks and impact
1. **CI is red on this branch by design** until 2.4-T6c is in; it must not be merged alone.
2. **`catalog-item.service.spec.ts` is new:** 2.4-T5c may add tests for `create`, `update` and `get` to the same file; a trivial conflict.
3. **The banner must be in the form** (decision 2): 2.4-T6c adds an input to `ItemForm`, which also changes 2.4-T5c's component.
4. **Not testable in jsdom:** wrapping and the colours of the buttons (blue Keep item, red Delete); checked by hand in 2.4-T6c.
5. **Shared dialog:** Archive customer must stay as it is; its existing tests are the guard.
6. **The 2.4-T6a layouts still have open BA questions;** a changed text changes the tests.

## 6. Technologies
- Angular – 22.2; Vitest – 5.0 with jsdom 30; TypeScript – 6.0; RxJS – 7.

## 7. Questions for the BA/QA intern
- **Requirements:** buttons stacked (Keep item above Delete) or side by side (open in the 2.4-T6a note).
- **Acceptance criteria:** after a failed delete from the form, it stays open with the banner at its top (open in the 2.4-T6a note). Should a `404` show "We can't find that. It may have been deleted."?

## 8. Estimate
2 Hours (2.4-T4b, a similar task, was 1.5 h estimated, about 35 min actual; this one has two spec files and more cases).

- Stub and helpers – 0.25 h;
- Cases 1–3 – 0.5 h;
- In-flight, long name, 404, errors – 0.5 h;
- Service spec – 0.25 h;
- Review loop and checks (`lint`, `format:check`, `build`, `test`) – 0.5 h.
