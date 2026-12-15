# Design Note: 6.2-T2. Edit expense sheet with Delete
**Task:** [6.2-T2 Edit expense sheet with Delete](https://github.com/Reenbit/camp-2026-mmartsinko/issues/584) (Story 6.2: "Edit and delete an expense", #259)  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-15

## 1. What this touches
**Client only.** A tap on an expense row of the Job screen opens the **Edit expense** sheet. It is the Add expense sheet of 6.1-T2 in edit mode:
- the title "Edit expense" with ✕;
- **Expense name \*** and **Amount \*** filled in with the saved values, with no grey hints;
- **Delete** under the fields: full width, red outline (the shared `button-danger`, as **Delete visit** and **Delete item**);
- **Cancel** and **Save** side by side.

**Save** sends `PUT /api/jobs/{jobId}/expenses/{expenseId}` with the Expense's `version`. **Delete** asks "Delete this expense?" / "It will be removed from this job." with **Keep expense** (blue, first, in focus) and **Delete** (white, red text and border), then sends `DELETE …/expenses/{expenseId}?version=n`. After either, the sheet closes and the row and the Total change at once, with no message. It works in every Job status: Active, Completed and Canceled.

Each expense row in the Expenses part gets › and becomes one tap target that opens the sheet.

The card has three steps, each in its own commit:
1. **Layouts** in `layouts/edit-expense/` at 360 px, redrawing `Story6.2_Mockups_2026.12.11.pdf` from the HTML of the Add expense layouts (sources in `docs/design/epic6/story2/edit-expense/project/`). They are approved before the tests:
   - `edit_expense`, `edit_expense_discard`, `delete_expense_confirm`;
   - `edit_expense_errors`, `edit_expense_save_error`, `edit_expense_conflict`, `delete_expense_error`;
   - `edit_expense_large_text` (200% text);
   - `job_expense_rows`: the Job screen's expense rows with ›, the Total lined up under the amounts.
2. **Failing tests** with a stubbed `JobService`.
3. **The build.**

**Not in scope:** the 3-row fold and the limit of 20 (6.3); the Profit part (6.4).

## 2. Data flow
**Backend contract** (6.2-T1):
- `PUT /api/jobs/{jobId}/expenses/{expenseId}` with `{ name, amount, version }`:
  - `200` with `{ id, name, amount, version }`; `Expense.version` and the Job's `version` each rise by 1 (an unchanged edit raises nothing);
  - `400 validation.failed` with the same field codes as add;
  - `404 resource.not_found` for a missing Job, another Provider's Job, or an Expense that is gone;
  - `409 resource.changed_elsewhere` for a stale `version` or a save that lost a race.
- `DELETE /api/jobs/{jobId}/expenses/{expenseId}?version=n`:
  - `204`; the Job's `version` rises by 1;
  - `404` when the Expense (or the Job) is gone, so a second delete gets `404`;
  - `409` when the Expense was edited on another device after the read.

**Open:**
1. The Expenses part draws each row as a button: the name on the left, the amount and › on the right. A tap emits `opened` with the Expense.
2. `job-page` opens `<app-expense-sheet>` with the Job's id and the Expense, with the one history entry the sheets share. Nothing opens while the Job is read again or an action is on its way (`busy`).
3. The sheet fills the model from the Expense: the name as saved and the amount. The hints are not shown; an error still shows in their place.

**Save:**
1. The same client rules and errors as Add expense (`expenseNameError`, `expenseAmountError`), shown after the first Save and then live.
2. `dirty` compares with the saved values: the cleaned name (trimmed, NFC) against the saved name, and the amount in whole cents against the saved amount. A cleared Amount is a change.
3. With no change, Save closes the sheet at once and sends nothing (decision E).
4. A valid changed Save sends `{ name: cleaned, amount, version: expense.version }` once through `JobService.updateExpense`.
5. Answers (`toExpenseError`, as Add expense):
   - `200`: the sheet emits `saved` with the answer. `job-page` replaces the Expense in place, sets `expensesTotal` = old total − old amount + new amount (in whole cents) and `version` + 1, and closes the sheet. The focus goes back to the row.
   - No signal: the red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the values stay.
   - Field codes: the texts under the fields.
   - `409`: the amber banner "This was changed on another device. Reload to see the latest." with **Reload** (the sheet closes and the Job is read again).
   - `404`: the sheet closes and the Job is read again.

**Delete:**
1. **Delete** opens "Delete this expense?" inside the sheet, with the focus on **Keep expense**.
2. **Keep expense**, Esc, the scrim or browser Back closes the dialog. Nothing is sent and the sheet stays open with its values.
3. **Delete** sends `DELETE` once through `JobService.deleteExpense(jobId, id, version)`, with the dialog busy (spinner, nothing can be tapped or closed).
4. Answers:
   - `204`: the sheet emits `deleted` with the id. `job-page` removes the row, sets `expensesTotal` = old total − amount (in whole cents), `hasExpenses` = any left, and `version` + 1, then closes the sheet. The focus goes to **Add expense**. The only expense deleted brings back "No expenses yet.".
   - No signal: the dialog closes, and the sheet shows the red banner "Couldn't save. Check your signal and try again." with **Try again**, which sends the same `DELETE` again. The sheet stays open.
   - `404`: treated as done (decision C): the sheet closes and the Job is read again, so the row is gone.
   - `409`: the dialog closes, and the sheet shows the amber banner with **Reload**, as for Save (decision D).
   - Anything else: the red banner with the code's text and no action.

**Close:** with a change, **Cancel**, ✕, Esc or Back asks "Discard changes?" / "Your changes will be lost." (**Keep editing** / **Discard**). With no change, it closes at once. Nothing closes while a request is on its way.

## 3. Alternatives

### A. Edit mode: the same sheet or a new one
#### Option A: the Add expense sheet with an `expense` input (`null` for add)
- **Pros:**
  - What the card asks ("the Add expense sheet of 6.1-T2 in edit mode").
  - One set of fields, rules, errors and banners; edit only adds the title, the filled model, `dirty` against the saved values, the hints off and **Delete**.
  - The same split as the Visit sheet (Add and Edit visit in one component).
- **Cons:**
  - The sheet branches on the mode in a few places (title, hints, the request, Delete).

#### Option B: a separate Edit expense sheet
- **Cons:**
  - The fields, rules, banners and the failure handling twice.

### B. Where the edit and delete requests are sent
#### Option A: in the sheet, through `JobService`, as Add expense (6.1-T2, decision 2); the page only merges the answer
- **Pros:**
  - The saving, Try again and error mapping stay in the sheet beside the add's, and `job-page` (about 900 lines) gets only the merge.
  - The delete failure shows in the sheet that is still open, with no `error` input passed back down.
- **Cons:**
  - Visits send their edit and delete from `job-page`.

#### Option B: from `job-page`, as Visits
- **Cons:**
  - The sheet's add goes one way and its edit and delete another; a second `attempt`, `saving` and `error` set in the page.

### C. Delete answered `404`
#### Option A: remove the row on screen with no new read, without raising `version` (as Delete visit and Delete item)
- **Pros:**
  - No "Loading the latest…".
- **Cons:**
  - A `404` means another device deleted the Expense (raising the Job's `version`) or the Job is gone, so the Job on screen is stale either way: the next Job action gets a false `409`, or a deleted Job stays on screen.

#### Option B: close the sheet and read the Job again
- **Pros:**
  - The row is gone and the Total, the `version` and the Job itself come from the server; a deleted Job shows "This job no longer exists.".
  - The same as `404` on Save and on Add expense.
- **Cons:**
  - A short "Loading the latest…" in a case that needs another device.

### D. Delete answered `409` (the card does not name it)
#### Option A: the amber banner with **Reload** in the sheet, as Save
- **Pros:**
  - The same answer as Save; the Provider sees the Expense's new values before deciding again.
- **Cons:**
  - None worth noting.

#### Option B: close and read the Job again at once
- **Cons:**
  - The Provider tapped Delete and the row is still there, with no words.

### E. Save with no change
#### Option A: close at once, send nothing
- **Pros:**
  - No request and no `409` risk for nothing; the same as Cancel with no change.
- **Cons:**
  - None worth noting; the server would answer `200` with nothing changed anyway.

#### Option B: send the `PUT`
- **Cons:**
  - A request (and a chance of a stale `409`) for nothing.

## 4. Chosen approach and why
1. **A: Option A, one sheet with an `expense` input.**  
   **Reason:** the card's choice and the Visit sheet's pattern; the rules and failures stay in one place.
2. **B: Option A, the sheet sends `updateExpense` and `deleteExpense`.** It emits `saved` (the answer), `deleted` (the id), `closed` and `reloadRequested`.  
   **Reason:** the same split as Add expense (6.1-T2, decision 2), and it keeps `job-page` small.
3. **After Save and Delete: merge into the Job on screen, as Add expense (6.1-T2, decision 1).** Edit replaces the Expense in place; delete removes it. Both work out the Total in whole cents and raise `version` by 1, as the server does (6.2-T1, decisions B and C). No second read, no toast.  
   **Reason:** the row and the Total change at once, as the story asks.
4. **C: Option B, a `404` on delete closes the sheet and reads the Job again.**  
   **Reason:** the issue's "treated as done" (the sheet closes, the row is gone), with a Job on screen that matches the server.
5. **D: Option A, `409` on delete shows the amber banner with Reload.**  
   **Reason:** the same as Save.
6. **E: Option A, Save with no change closes at once.**  
   **Reason:** nothing to save; it matches Cancel.
7. **Delete failure text: "Couldn't save. Check your signal and try again."** with **Try again**, as the card says and as Delete item in My Items does; a new `EXPENSE_DELETE_ERROR_MESSAGE` in `expense-errors.ts`.
8. **Focus:** after Save or Cancel the focus goes back to the row that opened the sheet (as Edit visit returns to its card). After Delete it goes to **Add expense**, as the row is gone.
9. **Files:**
   - `expense-sheet/`:
     - input `expense` (`ExpenseResponse | null`), the mode from it;
     - the title, the hints only in add mode, **Delete** and `<app-confirm-dialog>` "Delete this expense?" in edit mode;
     - `dirty` against the saved values in edit mode;
     - `deleting` (the dialog busy), output `deleted`;
     - the banner action `retryDelete` beside `retry` and `reload`;
     - Back closes the dialog first (as Keep expense), nothing while a request is on its way.
   - `expenses-part/`: each row a `<button>` with ›, at least 48 px, its accessible name "Fuel, $15.00"; output `opened` with the Expense; `focusRow(id)`.
   - `expense-rules.ts`: `subtractAmount` (whole cents) beside `addAmount`; `sameExpense` (cleaned name and cents) for `dirty`.
   - `expense-errors.ts`: `EXPENSE_DELETE_ERROR_MESSAGE`; `toExpenseError` reused for the `PUT` and the `DELETE`.
   - `job.service.ts`: `updateExpense`, `deleteExpense`.
   - `job-page`: `expenseOpen` holds the Expense being edited (or add); `onExpenseSaved` adds or replaces; `onExpenseDeleted`; the focus after closing.
10. **Tests** (step 2, committed failing):
    - `expenses-part.spec.ts`: each row has › and a tap emits `opened` with its Expense.
    - `expense-rules.spec.ts`: `subtractAmount` in cents; `sameExpense` (spaces around the name are no change, $15 and 15.00 are the same).
    - `expense-sheet-edit.spec.ts`:
      - opening: "Edit expense", the values filled in, no hints, **Delete** under the fields;
      - the field rules and errors as Add expense, errors in the hints' place;
      - Save after a change → `PUT` with the `version`, once; Save with no change → nothing sent, `closed`;
      - close with a change → "Discard changes?"; with none → closes at once;
      - Delete → the dialog with its line and the focus on **Keep expense**; Keep expense → nothing sent, the sheet stays;
      - Delete → `DELETE` with the `version`, the dialog busy, `deleted`;
      - Save failures: no signal (banner, values kept, Try again), `409` (Reload), `404` (`reloadRequested`);
      - Delete failures: no signal ("Couldn't save. Check your signal and try again.", Try again sends the `DELETE` again, the sheet stays), `404` (`reloadRequested`), `409` (Reload).
    - `job-page-expenses-edit.spec.ts`:
      - a tap on a row opens Edit expense; in Active, Completed and Canceled;
      - Save changes the row and the Total at once, no toast, `version` + 1;
      - Delete removes the row and changes the Total; the only expense brings back "No expenses yet.";
      - browser Back with a change asks "Discard changes?"; with the dialog open it closes the dialog.
11. **Docs after the build:** `.claude/rules/client.md` Project Structure: the edit mode and Delete of `expense-sheet/`, the rows' `opened`, `JobService.updateExpense` and `deleteExpense`. No Tech Stack change.

## 5. Risks and impact
1. **The Total on the client:** a float sum or difference would show a wrong cent.
   - **Mitigation:** `addAmount` and `subtractAmount` work in whole cents, and tests pin them. On every read the Total comes from the server.
2. **Stale `version` after an edit or delete:** the page raises the Job's `version` by 1, as the server does. If another device changed the Job in between, the next Job action gets a `409` with Reload, as after Add expense today.
3. **Changing a shared sheet:** add mode must stay as 6.1-T2 built it.
   - **Mitigation:** the 6.1-T2 specs (`expense-sheet.spec.ts`, `expense-sheet-focus.spec.ts`, `job-page-expenses*.spec.ts`) stay green unchanged.
4. **The Job screen:** a dialog inside a sheet and a second close path. Back, the one history entry and `busy` must cover the dialog without changing the Visit sheet, Edit job or the Job menu.
   - **Mitigation:** the existing `job-page-*.spec.ts` stay green; Back with the dialog open is tested.
5. **Rows as buttons:** a long name or a large amount at 200% text.
   - **Mitigation:** the row keeps its wrap (the amount and › under the name, on the right), checked in `edit_expense_large_text` and in the browser.
6. **What was typed is lost on `409` Reload and `404`:** the sheet closes, as Add expense and Edit visit.
7. **Security and isolation:** nothing new on the client. Another Provider's Job or Expense returns `404`, which reads the Job again and leads to "This job no longer exists.". No expense is shown on any Customer page.

## 6. Technologies
- Angular – 22.2.4 (standalone components, `OnPush`, signal `input()`, `output()`, `viewChild()`, `@if` and `@for`, Signal Forms), TypeScript – 6.0.3.
- RxJS – 7.8.2 (`firstValueFrom` around the `PUT` and the `DELETE`).
- NSwag – 14.7.1: the generated `JobsClient.updateExpense`, `deleteExpense`, `UpdateExpenseRequest` (from 6.2-T1).
- SCSS with the design tokens (`var(--…)`, `rem()`), the `fields` mixins and `button-danger`.
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Acceptance criteria (`409` on Delete):** the card names no answer for a Delete of an expense that was changed on another device. Proposed: the amber banner "This was changed on another device. Reload to see the latest." with **Reload**, as Save (decision D).
- **Acceptance criteria (Save with no change):** proposed: the sheet closes at once and nothing is sent, as Cancel (decision E).

## 8. Estimate
3.25 Hours.

- layouts (9 screens from the Add expense HTML) – 1 h;
- failing tests (part, rules, sheet in edit mode, Job screen) – 45 min;
- the build (sheet edit mode and Delete, the rows, `JobService`, the Job screen merge) – 1 h 15 min;
- the check at 360 px and 200% text, rules and docs – 15 min.
