# Design Note: 2.4-T6b. Tests: delete an item
**Task:** [2.4-T6b Tests: delete an item](https://github.com/Reenbit/camp-2026-mmartsinko/issues/165) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-20

## 1. What this touches
**Client only, tests first.** Failing Vitest component tests for 2.4-T6c ([#166](https://github.com/Reenbit/camp-2026-mmartsinko/issues/166)): deleting a catalog item from the item menu and from the Edit item form, through the shared confirm dialog. Texts and states come from the 2.4-T6a layouts and [design note](https://github.com/Reenbit/camp-2026-mmartsinko/pull/184) (PR #184, not merged; read from `task/delete-item-design-#164`).

- **Stub:** `CatalogItemService.delete(id)`, which never answers (`NEVER`), like the stubs of 2.4-T5b.
- **Tests:** `features/my-items/my-items-page/my-items-page-delete.spec.ts` (new), page tests with the service stubbed by `useValue`, as in 2.4-T4b.

**Not in this task:** the dialog, the page wiring and the shared `confirm-dialog` changes (2.4-T6c); the Edit form (2.4-T5); the Item picker test (goes to 2.5-T1b, #169); any server change.

## 2. Data flow
1. **From the menu:** ⋮ → **Delete item**; the page sets `deleting` and shows the dialog "Delete {Item name}?", "Documents already created keep this line.", **Keep item**, **Delete**.
2. **From the form:** **Delete item** in `<app-item-form>` emits `deleteRequested`; the page shows the same dialog over the open form.
3. **Keep item** (or Esc, scrim) closes the dialog; nothing is sent; the item and the form stay.
4. **Delete** calls `delete(id)`.
   - **Success or 404:** the dialog and the form close; the item leaves the list with no new `GET`, no toast, no message.
   - **Network or server error:** the dialog closes; the item stays; the banner "Couldn't save. Check your signal and try again." with **Try again** shows (the form stays open); **Try again** sends `DELETE` again.

## 3. Alternatives

### Where the form-case tests live, and how they start it
#### Option A: page tests in a new file; emit `deleteRequested` on the `app-item-form` found in the page
- **Pros:**
  - The page owns the flow; no conflict with 2.4-T5b's page tests in `my-items-page.spec.ts`.
  - Compiles without `ItemForm` (it is only in 2.4-T5b's branch, commit `7efda0a`).
- **Cons:**
  - Uses an output name from another branch; a rename in 2.4-T5c changes the tests.
#### Option B: same spec file, click **Delete item** in the form
- **Pros:**
  - Closest to the Provider's action.
- **Cons:**
  - Needs the finished form template (2.4-T5c); same file as 2.4-T5b, so a merge conflict.

### The banner after a failed delete from the form
#### Option A: require only the banner and **Try again** on screen, form still open
- **Pros:**
  - The 2.4-T5b form has no input for an outside error; its contract stays untouched.
- **Cons:**
  - A banner hidden under the scrim would pass.
#### Option B: require it inside `app-item-form`
- **Pros:**
  - Matches the layout note ("top of the form").
- **Cons:**
  - Forces a new form input without its author.

## 4. Chosen approach and why
1. **A, a new `my-items-page-delete.spec.ts`.** **Reason:** the page owns the flow and the file avoids a conflict.
2. **A, banner anywhere on screen.** **Reason:** where it goes is for 2.4-T6c.
3. **Long name:** the title shows all 100 characters and is not `nowrap` or `text-overflow: ellipsis`. **Reason:** all jsdom can show; the wrap is checked by hand.
4. **No Item picker test here.** **Reason:** the picker doesn't exist and the card says "covered again in 2.5-T1b". Passed to #169: the picker reads `list()` on every open with no cache. Decided with the developer on 2026-11-20.
5. **Only what the card lists,** and both network (status 0) and server (500) errors, as the 2.4-T6a note says. No tests for the spinner or a second tap.

**Test list** (each case runs twice, from the menu and from the form):
1. The dialog opens with the title, text and both buttons; nothing is sent.
2. **Keep item** closes it; `delete` is not called; the item (and the form) stay.
3. **Delete** calls `delete` once with the id; the dialog (and the form) close; the item is gone with no reload and no toast.
4. A 100-character name in the title (see 3).
5. **404:** the same as 3, no banner.
6. **Network and server errors:** the banner and **Try again**, the item stays, the form stays open; **Try again** sends `delete` again and then the item is gone.

Tests find the dialog by `role="alertdialog"` and the buttons by text, errors are `new SwaggerException('x', status, '', {}, null)`, "no toast" is `ToastService.toast()` being `undefined`. **Every test fails now:** the page shows no dialog, the helpers throw when an element is missing, and `delete` never answers; existing tests keep passing.

## 5. Risks and impact
1. **CI is red on this branch by design** until 2.4-T6c is in; it must not be merged alone.
2. **Conflict in `catalog-item.service.ts`:** 2.4-T5b adds `create`, `update`, `get` there; trivial, resolved by whoever merges second.
3. **A banner under the scrim passes the test;** 2.4-T6c must put it at the top of the form, as the layout note says.
4. **Not testable in jsdom:** wrapping, button order and colours, focus on **Keep item**; checked by hand in 2.4-T6c.
5. **Shared dialog:** Archive customer must stay as it is; its existing tests are the guard.
6. **PR #184 is not merged** and has open BA questions; a changed text changes the tests.

## 6. Technologies
- Angular – 22.2; Vitest – 5.0 with jsdom 30; TypeScript – 6.0; RxJS – 7.

## 7. Questions for the BA/QA intern
- **Requirements:** buttons stacked (Keep item above Delete) or side by side (open in the 2.4-T6a note).
- **Acceptance criteria:** after a failed delete from the form, it stays open with the banner at its top (open in the 2.4-T6a note). Should a `404` show "We can't find that. It may have been deleted."?

## 8. Estimate
1.5 Hours (2.4-T4b, a similar task, was 1.5 h estimated, about 35 min actual).

- Stub and helpers – 0.25 h;
- Cases 1–3 – 0.5 h;
- Long name, 404, errors – 0.5 h;
- Review loop and checks (`lint`, `format:check`, `build`, `test`) – 0.25 h.
