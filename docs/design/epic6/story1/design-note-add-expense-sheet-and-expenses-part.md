# Design Note: 6.1-T2. Add expense sheet and a basic Expenses part on the Job screen (client)
**Task:** [6.1-T2 Add expense sheet and a basic Expenses part on the Job screen (client)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/582) (Story 6.1: "Add an expense to a Job", #258)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-14

## 1. What this touches
**Client only.** The Job screen (`/jobs/:id`) gets an **Expenses** part after the Invoice part, in every Job status:
- no expenses: "No expenses yet." as grey text with no card, as "No estimate yet." and "No invoice yet.", and **Add expense** under it, a text link on the left, as **Add visit**;
- with expenses: one card with a row per expense (name on the left, amount on the right, in the order added), the **Total** row last, then **Add expense**.

**Add expense** opens the **Add expense** sheet. It has two required fields, **Expense name \*** (hint "What you paid for, like mulch or fuel.") and **Amount \*** (hint "The amount you paid, including tax."), with **Cancel** and **Save** side by side. Save sends `POST /api/jobs/{jobId}/expenses`. The sheet then closes, the new row is added at the bottom, and the Total changes at once. No message is shown.

The card has three steps, each in its own commit: **1)** the layouts in `layouts/add-expense/` at 360 px (done, commit `3d2d2fb8`); **2)** the failing tests; **3)** the build. This note covers steps 2 and 3.

**Built on:** 6.1-T1 (PRs #594 tests and #595 code, not merged yet). This branch starts from its code branch, `task/expense-model-and-add-api-#581`: it has the generated `JobsClient.addExpense`, `AddExpenseRequest`, `ExpenseResponse`, the Job's `expenses`, `expensesTotal` and `hasExpenses`, the expense error texts in `error-messages.ts`, and Job fixtures that already carry `expenses: []` and `expensesTotal: 0`. If the review of 6.1-T1 changes that branch, it is merged into this one (no rebase).

**Reused as they are:** the shared `app-sheet` (as the Add visit sheet), `app-money-field`, `app-field-error`, `app-form-footer` (Cancel, Save and "Discard changes?"), `app-banner`, `formatCurrency`, `OverlayHistory` (one history entry for Back).

**Not in scope:** edit and delete of an expense (6.2); the 3-row fold, the › on the rows, and hiding **Add expense** at 20 (6.3); the Profit part (6.4).

## 2. Data flow
**Backend contract** (6.1-T1):
- `POST /api/jobs/{jobId}/expenses` with `{ name, amount }`:
  - `201` with `{ id, name, amount }`; the add raises the Job's `version` by 1;
  - `400 validation.failed` with field errors: on `name`, `expense.name_required`, `expense.name_one_line` or `expense.name_too_long`; on `amount`, `expense.amount_out_of_range`; and `expense.too_many` on `expenses`;
  - `404 resource.not_found` for a missing Job or another Provider's Job;
  - `409 resource.changed_elsewhere` when the save loses a race (two adds at once, or the Job changed or was deleted during the add).
- The amount is a JSON number in dollars, as in `GET /api/jobs/{id}`: `expenses` (in the order added) and `expensesTotal` (0 when none).

**Sequence:**
1. `job-page` passes `j.expenses` and `j.expensesTotal` to `<app-expenses-part>`, after `<app-invoice-part>`. The part shows either the grey "No expenses yet." or the rows and Total. Amounts go through `formatCurrency` ("$1,240.00").
2. **Add expense** (`add`) opens `<app-expense-sheet>` over the screen with the Job's id, and enters one history entry, as the Visit sheet does. It does nothing while the Job is read again or an action is on its way (`busy`).
3. The Provider types. Amount is the shared money field: "$", the decimal keypad, and no letter, minus sign, third decimal or value above 999,999.99 can be typed. It does take $0.00.
4. **Save** checks both fields on the client (rules below). If a field is wrong, its error shows under it in place of the hint, the field gets a red border, and nothing is sent. From then on the errors update while the Provider types and go away once the field is right. Save stays active.
5. A valid Save sends `{ name: trimmed and NFC-normalised, amount }` through `JobService.addExpense`. It can't be sent twice: Save shows the footer's busy state, and a second tap does nothing.
6. Answers:
   - `201`: the sheet emits `saved` with the answer. `job-page` puts it into the Job on screen: the expense goes at the end of `expenses`, `expensesTotal` = old total + amount (added in whole cents), `hasExpenses` = true, `version` + 1. Then the sheet closes and the focus goes to **Add expense**.
   - No signal (status 0, 5xx, `server.unexpected`): the red banner at the top of the sheet: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again** inside it, which sends Save again. The values stay.
   - `400` with field codes: the texts under the fields.
   - `400 expense.too_many`: the sheet closes and the Job is read again, with no banner.
   - `409`: the amber banner "This was changed on another device. Reload to see the latest." with **Reload**, which closes the sheet and reads the Job again.
   - `404`: the sheet closes and the Job is read again. The read gets `404` too, so the screen says "This job no longer exists.".
7. Close: with something typed, **Cancel**, ✕, Esc or browser Back asks "Discard changes?" / "Your changes will be lost." (**Keep editing** keeps the values, **Discard** closes). With nothing typed, the sheet closes at once. Nothing closes while a request is on its way.

**Name rules (client, the server's order, one error at a time):** the name is trimmed and NFC-normalised first, as the server's `JobRules.CleanText` does, then:
1. empty or spaces only: "Add an expense name.";
2. has a line break (`\r`, `\n`, U+0085, U+2028, U+2029, as `JobRules.IsSingleLine`): "Keep the expense name on one line.";
3. over 100 characters: "This is too long. Please shorten it.".

The input has no `maxlength`, so typing and pasting are never cut off. Enter does not add a line break. A pasted one stays in the field and shows rule 2 on Save.

**Amount rule:** empty or 0: "Enter an amount more than $0.". The money field itself blocks everything else.

## 3. Alternatives

### A. After a successful Save
#### Option A: put the server's answer into the Job on screen, as Add visit does
- **Pros:**
  - The row and the Total change at once, with no second request and no "Loading the latest…".
  - The same pattern as Add visit (`apply`: push, `version` + 1).
  - The card allows it: "the Job reloads (or the answer is merged in)".
- **Cons:**
  - The Total is added on the client. It must be done in whole cents, so `0.1 + 0.2` never shows "$0.30000000000000004".
  - An expense added on another device at the same time is not seen until the next read. A Job action sent with the raised `version` would then get a false 409 (the same as Add visit today).

#### Option B: read the Job again (`GET`) after the `201`
- **Pros:**
  - `expensesTotal` and `version` always come from the server.
- **Cons:**
  - A delay under "Loading the latest…" after every add.
  - If the read fails, the expense is saved but the screen shows the old Job or the load error. The Provider may add it again.

### B. Where the save request is sent
#### Option A: the sheet sends it through `JobService`, as the Item, Edit job and Customer forms send theirs; the page only merges the answer
- **Pros:**
  - `job-page.ts` (about 900 lines) gets only the open and close state, the merge and the reload. The saving state, the Try again attempt and the error mapping live in the sheet, where they are tested.
  - The banners and field errors are the sheet's own, with no `error` input passed back down.
- **Cons:**
  - A different split from the Visit sheet, whose requests `job-page` sends.

#### Option B: `job-page` sends it, as for Visits (`saving`, `error`, `attempt`, `onFailed`)
- **Pros:**
  - The same split as the Visit sheet.
- **Cons:**
  - A second set of `saving`, `error`, `sending` and `attempt` beside the Visits' set in an already large page, or the Visits' set shared by two sheets.

### C. `400 expense.too_many`
#### Option A: as the card says: the sheet closes and the Job is read again, with no banner
- **Pros:**
  - The card's behaviour. 6.3 hides **Add expense** at 20, and then only a stale screen or a race can get this answer.
- **Cons:**
  - Until 6.3, **Add expense** stays visible at 20 expenses. The Provider can open the sheet again and get the same answer, with no words saying why.

#### Option B: the amber banner with Reload, as `job.too_many_visits` in Add visit
- **Cons:**
  - It says "changed on another device", which does not explain a limit, and it differs from the card.

#### Option C: a banner with "A job can have up to 20 expenses." in the sheet
- **Pros:**
  - The Provider sees why.
- **Cons:**
  - Differs from the card, and 6.3 makes it rare.

### D. The empty state
#### Option A: a white card with "No expenses yet.", as the card and the BA's mockup show
- **Pros:**
  - The card and the mockup.
- **Cons:**
  - The Estimate and Invoice parts show "No estimate yet." and "No invoice yet." as grey text with no card.

#### Option B: grey text, as the Estimate and Invoice parts
- **Pros:**
  - The three parts of the Job screen show their empty state the same way.
- **Cons:**
  - Differs from the card and the mockup.

### E. The line under the sheet title
#### Option A: the shared `app-sheet` as it is, as Add visit: no grab bar, but a 1 px line under the title and over the footer
- **Pros:**
  - The same sheet as Add visit and every other form sheet, and no change to a shared component.
- **Cons:**
  - The story's criterion says "no line under the title, as the Add visit sheet", but the Add visit sheet has the line.

#### Option B: remove the line
- **Cons:**
  - It changes `app-sheet` for every sheet in the app (My Items, Customers, Edit job, Visits) in a task about expenses.

## 4. Chosen approach and why
1. **After Save: Option A, merge the answer** (developer decision). The new expense goes at the end of `expenses`, `expensesTotal` is added in whole cents (`(round(total × 100) + round(amount × 100)) / 100`), `hasExpenses` becomes true and `version` goes up by 1.  
   **Reason:** the row and Total change at once, as the story asks, with no failed read after a saved expense. The server raises `version` by exactly 1 for an add, so the Job on screen matches it. The pattern is Add visit's. On the next read the Total comes from the server's `expensesTotal`.
2. **The request: Option A, the sheet sends it through `JobService.addExpense`** (developer decision).  
   **Reason:** it keeps the saving and failure logic out of the large `job-page`, and the Item, Edit job and Customer forms already send their own requests this way. The sheet emits `saved` (the answer), `closed`, and `reloadRequested` (for Reload of the 409 banner, `404` and `expense.too_many`). The page does the merge and the read.
3. **`409` and `404`: as Add visit** (our decision; the card does not name them).
   - `409 resource.changed_elsewhere`: the amber banner "This was changed on another device. Reload to see the latest." with **Reload**: the sheet closes and the Job is read again (what was typed is lost, as in Add visit).
   - `404`: the sheet closes and the Job is read again.
   **Reason:** the Provider gets the same answer on both sheets of the Job screen, and the texts and the read already exist.
4. **`400 expense.too_many`: Option A, as the card says.** The sheet closes and the Job is read again, with no banner. **Temporary until 6.3:** **Add expense** stays visible at 20 expenses, so the Provider can open the sheet again; 6.3 hides it.  
   **Reason:** the card's behaviour. The case needs a 20th expense added on another device or a stale screen.
5. **Empty state: Option B, "No expenses yet." as grey text with no card** (BA decision, 15 Dec 2026; it replaces Option A, the card, chosen first).  
   **Reason:** the empty Expenses part looks like the empty Estimate and Invoice parts. `layouts/add-expense/job_no_expenses_360` was redrawn to match.
6. **The sheet: Option A, the shared `app-sheet` with its line** (developer decision).  
   **Reason:** it is a shared component, and this task doesn't change it. The sheet looks exactly like Add visit.
7. **Name errors: the server's order, one at a time, no `maxlength`** (developer decision): empty → line break → over 100 characters.  
   **Reason:** the client shows what the server would answer. The order follows the server's `OneLineTextValidator`. The story asks that typing and pasting are never cut off, which a `maxlength` would do. The shared item validators are not reused: their too-long text is different ("Use 100 characters or fewer.") and their schema sets the maximum length.
8. **Files:**
   - `features/jobs/expenses-part/` (`.ts`, `.html`, `.scss`, `.spec.ts`):
     - inputs `expenses` and `total`, output `add`, and `focus()` for **Add expense**;
     - the heading "Expenses" as the other parts' grey label;
     - one card with a list of rows and the Total row in bold;
     - a row wraps (`flex-wrap`), so at large text the amount goes under the name, on the right (`job_with_expenses_large_text_360`).
   - `features/jobs/expense-sheet/` (`.ts`, `.html`, `.scss`, `.spec.ts`):
     - input `jobId`; outputs `saved`, `closed`, `reloadRequested`; and `requestClose()` for browser Back;
     - a Signal Forms form with `name` and `amount`; the errors show only after the first Save;
     - the banner at the top of the body.
   - `features/jobs/expense-rules.ts`: `EXPENSE_NAME_MAX_LENGTH` (100), `cleanExpenseName`, `expenseNameError`, `expenseAmountError`, `addAmount` (the sum in whole cents).
   - `features/jobs/expense-errors.ts`: `toExpenseError(failure)` → `network`, `conflict`, `gone`, `tooMany`, `fields` or `banner`, in the order of `visit-errors.ts`. Any other code gives a danger banner with its text.
   - `features/jobs/job.service.ts`: `addExpense(jobId, body)`.
   - `job-page` (`.ts`, `.html`):
     - `expenseOpen` and the part's wiring;
     - the history entry's `isOpen` and `onBack` take the expense sheet too;
     - `onExpenseSaved` (the merge);
     - `onExpenseReload` (close, then `job.reload()`).
9. **Tests** (step 2, committed failing, with a stubbed `JobService`; the stubs are the Expenses part and the Add expense sheet):
   - `expenses-part.spec.ts`:
     - no expenses → "No expenses yet." and **Add expense**;
     - expenses → the rows in the order given, amounts as "$1,240.00", and the Total row;
     - **Add expense** emits `add`.
   - `expense-rules.spec.ts`:
     - each name rule and its order: empty, spaces only, a line break, 101 characters, exactly 100 characters;
     - amount empty or 0;
     - `addAmount` in cents (`0.1 + 0.2` gives `0.3`).
   - `expense-sheet.spec.ts`:
     - opening: the title, ✕, the two fields with their hints, Cancel and Save;
     - Amount: "$", `inputmode="decimal"`, and a letter, a minus, a third decimal and 1,000,000.00 can't be typed;
     - errors on Save, with a red border and nothing sent:
       - empty, spaces only → "Add an expense name.";
       - 101 characters typed or pasted, never cut off → "This is too long. Please shorten it.";
       - a pasted line break → "Keep the expense name on one line.";
       - empty or $0.00 → "Enter an amount more than $0.";
     - live errors update while typing and go away; Save stays active;
     - a valid Save sends the trimmed name and the amount once, even on a double tap, and emits `saved`;
     - close: with something typed, Cancel or ✕ → "Discard changes?" (Keep editing keeps the values, Discard closes); with nothing typed → closes at once;
     - failures:
       - no signal → the red banner, values kept, Try again sends again;
       - field codes → the texts under the fields;
       - `expense.too_many` and `404` → `reloadRequested`, no banner;
       - `409` → the amber banner, and Reload → `reloadRequested`.
   - `job-page-expenses.spec.ts`:
     - the part comes after the Invoice part, in Active, Completed and Canceled;
     - a valid Save closes the sheet, puts the new row at the bottom and changes the Total at once, with no toast and no second read;
     - the Job's `version` goes up by 1 (the next Edit job sends it);
     - browser Back with something typed asks "Discard changes?";
     - `expense.too_many` and `404` close the sheet and read the Job again.
   - Checked in the browser at 360 px and 200% text against the layouts.
10. **Docs after the build:** `.claude/rules/client.md`: the Project Structure gets `expenses-part/`, `expense-sheet/`, `expense-rules.ts`, `expense-errors.ts` and `JobService.addExpense`. The Tech Stack is unchanged. `CLAUDE.md` is unchanged (no top-level folder moves).

## 5. Risks and impact
1. **Base branch not merged:** the generated client and the fixtures come from 6.1-T1's code branch. If its review changes the contract (a code, a field), that branch is merged into this one, and `npm run api:generate` must give no diff before the PR.
2. **The Total on the client:** a float sum would show a wrong cent.
   - **Mitigation:** `addAmount` works in whole cents, and a test pins it. On every read the Total comes from the server.
3. **A stale `version`:** if another device changes the Job between the read and the add, the Job on screen gets `version` + 1 but still misses that change. The next Job action (Edit job, Cancel, Move to Active) then gets a 409 with Reload. The API's description says "the client reads the Job again"; we merge instead, as Add visit does.
   - **Mitigation:** the same risk Add visit already has; the 409 banner with Reload recovers it.
4. **`expense.too_many` before 6.3:** at 20 expenses **Add expense** still shows. A Provider who opens the sheet and saves sees it close with no words, and the Job is read again with no new row.
   - **Mitigation:** temporary, and 6.3 hides the link at 20. The server never saves a 21st.
5. **What was typed is lost on `409` Reload, `404` and `expense.too_many`:** the sheet closes. This is the same as Add visit, and only a change made elsewhere causes it.
6. **The Job screen:** `job-page` gets a second sheet. Back, the one history entry and `busy` must cover it, without changing the Visit sheet, Edit job or the Job menu.
   - **Mitigation:** the existing `job-page-*.spec.ts` files stay green. Back with the expense sheet open is tested.
7. **Large text:** a long name or a large amount could push the row past 360 px.
   - **Mitigation:** `overflow-wrap: anywhere` on the name and a wrapping row, checked in the 200% layouts and in the browser.
8. **A look difference on the Job screen:** the sheet has a line under the title although the story's criterion says "no line". This is deliberate (decision 6). The story's criterion and the BA's mockup still show the empty Expenses part as a card; the grey text follows the BA's later decision (decision 5).
9. **Security and isolation:** nothing new on the client. Another Provider's Job returns `404`, which closes the sheet and leads to "This job no longer exists.". No expense data is shown on any Customer page.
10. **A duplicate Expense after a lost answer:** `POST /expenses` carries no id from the client. If the server saves the Expense but its answer is lost, **Try again** (which the card requires) adds the same Expense a second time. Add visit has the same gap today. Reading the Job again before **Try again** does not help, because two equal expenses are allowed, so a match cannot tell a lost save from a real second expense.
    - **Mitigation:** Save is busy while the request is on its way, so a double tap sends one request. The real fix is an id from the client (an idempotency key) for every create, which is a separate task.

## 6. Technologies
- Angular – 22.2.4 (standalone components, `OnPush`, signal `input()`, `output()`, `viewChild()`, `@if` and `@for`, Signal Forms), TypeScript – 6.0.3.
- RxJS – 7.8.2 (`firstValueFrom` around the one POST).
- NSwag – 14.7.1: the generated `JobsClient.addExpense`, `AddExpenseRequest`, `ExpenseResponse` (from 6.1-T1).
- SCSS with the design tokens (`var(--…)`, `rem()`) and the `fields` mixins.
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements (the card's open question):** this task shows the expense rows and the Total, which are really Story 6.3, so that 6.1 can be checked on its own. Is that fine? Proposed: yes; 6.3 adds the fold, the › and the limit of 20.

## 8. Estimate
About 2 hours suggested for steps 2 and 3, for the developer to confirm:
- Compared with the Choose customer task (tests: estimated 2.75 h, **actual 45 min**; build: estimated 2 h, **actual 1 h 10 min**: a new panel with search and a form opened from it) and the Job status chips (tests: estimated 3 h, **actual 50 min**; build: estimated 1.5 h, **actual 55 min**). This task has one part, one sheet with two fields and five failure paths, and the merge into the Job screen.
- failing tests (part, rules, sheet, Job screen): 45 min;
- the part, the sheet, the rules and errors, `JobService`, the Job screen wiring: 1 h;
- the check at 360 px and 200% text, rules and docs: 15 min.
