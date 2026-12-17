# Design Note: 6.3/6.4/6.5-T1. Expenses fold, the limit of 20, and the Job Profit
**Task:** [6.3/6.4/6.5-T1 Expenses fold, the limit of 20, and the Job Profit](https://github.com/Reenbit/camp-2026-mmartsinko/issues/585) (Story 6.3: "Expenses on the Job screen", #570; Story 6.4: "Job Profit", #571; Story 6.5: "Profit of a canceled Job and after Move to Active", #572)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-15

## 1. What this touches
**Server (small).** The `invoice` of `GET /api/jobs/{id}` gets `subtotal`, the Invoice total without the sales tax, as stored on the Invoice. No migration. The public (Customer) answers don't change.

**Client, the Job screen (`/jobs/:id`):**
- **Expenses part:**
  - with more than 3 expenses only the 3 newest show, then "Show all N expenses ⌄", then the Total of all of them;
  - a tap opens the whole list in place, and the row reads "Show fewer ⌃";
  - at 20 expenses **Add expense** is hidden, with no message.
- **Profit part (new), after Expenses.** It shows one of three things:
  - a Canceled Job: only "Profit isn't counted for a canceled job.";
  - no Invoice: only "The profit shows once this job has an invoice.";
  - an Invoice in any status: "Invoice (before tax)", "Expenses", the result ("Profit $120.00" in green or "Loss −$20.00" in red), then the lock icon and "Only you see the profit.".

No new layouts: the three mockup PDFs of 11 Dec 2026 cover every state.

**Base branch:** `feature/6.3-6.5-expenses-on-the-job-screen-and-job-profit`, made from `feature/6.2-edit-and-delete-an-expense`, so it has the Add expense sheet (6.1-T2), the edit and delete endpoints (6.2-T1) and the Edit expense sheet (6.2-T2). `main` (Epic 5, Stories 5.3 to 5.11) comes into it with a sync PR, which is already merged into this branch. The PRs of this task go into that feature branch.

**Already there, not changed here:** the › on the expense rows, the Edit expense sheet and its Delete (6.2-T2).

**Not in scope:** Profit on Home or in an overview (6.8); deleting or recreating the Invoice, and what Cancel job and Move to Active do to it (Epics 4 and 5).

## 2. Data flow
1. `JobRepository.GetAsync` reads the stored `Invoice.Subtotal` with the other fields of the Invoice summary. It goes through `InvoiceSummary` and `InvoiceSummaryResponse` to the client as `invoice.subtotal`. With no Invoice, `invoice` is `null`.
2. `job-page` passes `expenses`, `expensesTotal` and the fold state to the Expenses part, and the Job to the Profit part.
3. The Expenses part shows all rows, or the last 3 of `expenses` when there are more than 3 and the list is folded. The order stays as the server sent it, the newest at the bottom. The Total is always `expensesTotal`.
4. A tap on "Show all N expenses" or "Show fewer" changes the fold state on the page. No request is sent.
5. The Profit part calls `profitView(job)`, which checks in this order:
   1. the Job is Canceled → `canceled`, whatever the Invoice and the expenses;
   2. no Invoice → `noInvoice`, whatever the Estimate and the expenses;
   3. otherwise → `invoiced`, with the subtotal, the Total of the expenses and the result of `jobProfit`.
6. `jobProfit(invoiceSubtotal, expensesTotal)` subtracts in whole cents. Below zero is a `loss`; zero or more is a `profit`.
7. The Profit follows the Job on screen, so nothing extra is read for it:
   - **Add expense** (6.1-T2), and **Save** and **Delete** on Edit expense (6.2-T2), put the new list and Total into the Job on screen and raise its `version` by 1, with no second read. The Total is worked out in whole cents (`addAmount`, `subtractAmount`);
   - after Reload, a `404` or `expense.too_many` the sheet closes and the Job is read again (`readAgainAfterExpense`);
   - **Cancel job**, **Move to Active** and **Edit job** put the Job the server returned on screen;
   - saving, deleting or paying the Invoice happens on its own screens, and coming back opens the Job screen again, which reads the Job. **Add invoice** after a delete (`from-estimate`, Story 5.8) opens the new Invoice's screen, so it is the same.
8. What Epic 5 does to the Invoice fits `profitView` with no extra case: Cancel job makes the Invoice Canceled, but the Job is Canceled too and is checked first; Move to Active brings the Invoice back as Pending with the same `Subtotal`; a Paid Invoice completes the Job, and the Profit stays; a deleted Invoice gives `invoice: null`.

## 3. Alternatives

### Where the fold state lives
#### Option A: a signal in the Expenses part
- **Pros:**
  - The page doesn't know about the fold.
- **Cons:**
  - The part is reused when the route goes from one Job to another, so the second Job would open unfolded.
  - After a failed read the part is drawn again, and the state is lost.

#### Option B: a `linkedSignal` on the Job screen, keyed by the Job id
- **Pros:**
  - Kept after adding, editing or deleting, and after a read again.
  - Folded again for another Job and each time the screen opens.
  - The page already holds `expenseOpen`, `sheetOpen` and `editOpen` this way.
- **Cons:**
  - One more input and output on the part.

#### Option C: the URL or a service
- **Cons:**
  - The state would outlive the screen, but it must be folded each time the screen opens.

### The Total row
#### Option A: keep it as the last `<li>` of the list
- **Pros:**
  - No change to the markup of 6.1-T2.
- **Cons:**
  - A screen reader counts the Total as one more expense (deferred in 6.1-T2).
  - "Show all" stands between the rows and the Total, so it would have to be a list item too.

#### Option B: move it out of the list, inside the same card
- **Pros:**
  - The list holds only expenses. The card reads: the list, the "Show all" button, the Total.
- **Cons:**
  - The tests of 6.1-T2 and 6.2-T2 read the Total through `li`.

### Where the Profit is worked out
#### Option A: in the Profit component
- **Cons:**
  - Every case of the rules and the cents needs a rendered component to test.

#### Option B: pure functions in their own file
- **Pros:**
  - The order of the cases and the cents are tested without the DOM. The component only draws.
- **Cons:**
  - One more file.

#### Option C: on the server, as a `profit` field
- **Cons:**
  - The card asks for the sum on the client. Adding, editing or deleting an expense changes the Job on screen with no second read, so the client would need the sum anyway.

### Where the number 20 comes from
#### Option A: a constant on the client, `MAX_EXPENSES`
- **Pros:**
  - The same as `MAX_VISITS`.
- **Cons:**
  - The number is written twice, on the server (`ExpenseRules.MaxExpenses`) and on the client.

#### Option B: generated from `openapi.json`, as `ESTIMATE_ITEMS_MAX`
- **Cons:**
  - The contract has no such number: an expense is added one at a time, so no request has a list with a limit.

#### Option C: a flag from the server, such as `canAddExpense`
- **Cons:**
  - A contract change the card doesn't ask for, and adding or deleting an expense changes the Job on screen with no second read, so the flag would be out of date.

## 4. Chosen approach and why
1. **Fold state: Option B, a `linkedSignal` on the Job screen keyed by the Job id.**  
   **Reason:** it gives both rules at once: kept while the Provider is on the Job screen, folded each time it opens. "Show all" is one `<button>` with `aria-expanded`, and its arrow is hidden from screen readers. It stays the same element in both states, so it keeps the focus after a tap.
2. **"Show all" stays open after adding, editing or deleting an expense, until the Job screen is left.** *Accepted; waiting for the BA's confirmation.*  
   **Reason:** the card proposes it. A list that folds by itself after each change would hide the rows the Provider is working with, and after an edit the focus goes back to the row that was tapped (`focusRow`, 6.2-T2), which must still be on screen.
3. **The Total row: Option B, out of the list, now.**  
   **Reason:** "Show all" changes this markup anyway. The tests that read the Total through `li` change:
   - only the `rows()` helper, so that it also reads the Total row: `job-page-expenses.spec.ts`, `job-page-expenses-edit.spec.ts`;
   - the helper and the test that counts the list items (3 expenses and the Total are 4 items today, 3 after): `expenses-part.spec.ts`;
   - how the first test finds the Total row: `expenses-part-rows.spec.ts`.

   A new test checks that the Total is not in the list. This closes the entry on the Total row in `deferred-work.md`.
4. **The Profit: Option B, pure functions in `features/jobs/job-profit.ts`:**
   ```ts
   type JobProfit = { kind: 'profit' | 'loss'; amount: number };
   type ProfitView =
     | { kind: 'canceled' }
     | { kind: 'noInvoice' }
     | { kind: 'invoiced'; invoiced: number; expenses: number; result: JobProfit };
   ```
   `amount` keeps its sign, so `formatCurrency` gives "−$20.00". Exactly $0.00 is a `profit`, in green: Story 6.4 says "Loss" only when the expenses are bigger.  
   **Reason:** the rules are tested without the DOM, and Canceled is checked first, so a Canceled Invoice can never show numbers.
5. **The limit: Option A, `MAX_EXPENSES = 20` in `expense-rules.ts`,** with a comment that names the server's rule.  
   **Reason:** the same pattern as the Visits. The server still has the last word: when the 20th expense was added on another device, `expense.too_many` closes the sheet and reads the Job again (6.1-T2), and **Add expense** is then hidden.
6. **With 20 expenses there is no Add expense, so the focus goes to "Show all 20 expenses"** (or "Show fewer") wherever it goes to **Add expense** today:
   - the 20th expense is saved here: the sheet closes and **Add expense** is no longer there;
   - Edit expense of a Job with 20 expenses closes for a new read (Reload after a `409`, or a `404`): the page calls `focus()`, and **Add expense** is not there;
   - the 20th expense was added on another device: the sheet closes (`expense.too_many`, or a Reload), the Job is read again, and **Add expense** goes away with that read. The focus moves after the read, only if it was lost, as the Visits part does after its Reload.

   After a Delete at 20 expenses **Add expense** is back, so the focus goes to it, as 6.2-T2 does.  
   **Reason:** today `focus()` requires the **Add expense** button and would throw without it, and after the read the focus would be lost. With 20 expenses the "Show all" button is always there. All the new reads go through `readAgainAfterExpense`, so one place covers them.
7. **Both Profit hints are grey text with no card, in the `body` style, as "No expenses yet.", "No estimate yet." and "No invoice yet.".** *Accepted; waiting for the BA's confirmation.*  
   **Reason:** all empty parts of the Job screen then look the same (the BA chose this for "No expenses yet." on 15 Dec 2026). The mockups draw the hints in a card, and DESIGN.md gives the no-Invoice hint the smaller `meta` style.
8. **Icons:** the lock is the app's `lock` icon, as in "Notes · only you see these" on the Customer card, not the mockup's colour emoji. `chevron-down` and `chevron-up` are added to `app-icon` for ⌄ and ⌃.  
   **Reason:** DESIGN.md asks for the same lock pattern, and the app has only the left and right chevrons.
9. **Files:**
   - Server: `InvoiceSummary.cs`, `InvoiceSummaryResponse.cs`, `JobRepository.cs`; then `openapi.json` and the generated client.
   - `features/jobs/job-profit.ts` (new): `jobProfit` and `profitView`.
   - `features/jobs/profit-part/` (new): the Profit part, with the Job as its input.
   - `features/jobs/expenses-part/`: the fold, the limit, the Total out of the list, `focus()`. The rows as buttons, `opened` and `focusRow(id)` stay as 6.2-T2 built them.
   - `features/jobs/expense-rules.ts`: `MAX_EXPENSES`.
   - `features/jobs/job-page/`: the fold state, the focus after the read in `readAgainAfterExpense`, and the Profit part.
   - `shared/ui/icon/icon.ts`: the two chevrons.
   - Docs after the build: the Project Structure in `.claude/rules/client.md` and `server.md`; `deferred-work.md`.

   **Files of this task that other developers also work on.** The new tests of the Job screen go into new files (`job-page-expenses-fold.spec.ts`, `job-page-profit.spec.ts`), so the changes in these files stay small:

   | File | Whose | What changes |
   | --- | --- | --- |
   | `job-page.ts`, `job-page.html` | Andriy Kravchenko (created), Nazarii Horchynskyi (6.2-T2, last change) | the fold state, the focus after a read, the Profit part |
   | `expenses-part.ts`, `.html`, `.scss`, `expenses-part.spec.ts`, `expense-rules.ts` | Roman Melnychuk (6.1-T2), Nazarii Horchynskyi (6.2-T2) | the fold, the limit, the Total row |
   | `expenses-part-rows.spec.ts`, `job-page-expenses-edit.spec.ts` | Nazarii Horchynskyi (6.2-T2) | only how the tests read the Total row |
   | `icon.ts` | shared, created by Nazarii Horchynskyi | two icons added |
   | `JobRepository.cs` | shared: Nazarii Horchynskyi (created), Andriy Kravchenko, Roman Melnychuk | one more column in the Invoice summary |
   | `job-page.spec.ts` | Andriy Kravchenko (created), shared | the Profit heading is now expected |
   | `invoice-part.spec.ts` | Andriy Kravchenko, Nazarii Horchynskyi | `subtotal` in the test data |
   | `job-page-invoice.spec.ts`, `job-page-status.spec.ts` | Roman Melnychuk (created), shared | `subtotal` in the test data |
   | `PublicInvoicesControllerTests.cs`, `PublicEstimatesControllerTests.cs` | Andriy Kravchenko | the Job gets an expense before the answer is checked |
10. **Tests, committed failing first:**
    - Server:
      - `invoice.subtotal` of the Job equals the saved subtotal, also after the Invoice is edited (`PUT /api/invoices/{id}`);
      - no Invoice → `invoice` is null;
      - the public Estimate and Invoice answers have no profit or expense field. These checks exist in `PublicEstimatesControllerTests` and `PublicInvoicesControllerTests`, but their Job has no expense; now it gets one first. `subtotal` itself stays in both answers: it is part of the document the Customer sees.
    - `job-profit.spec.ts`:
      - 180 − 75 → profit 105; 180 − 0 → profit 180; 180 − 200 → loss −20; 75 − 75 → profit 0; cents stay exact;
      - `profitView`: no Invoice (nothing, only expenses, only an Estimate); an Invoice that is Pending, Rejected or Paid; a Canceled Job with and without an Invoice.
    - The Expenses part:
      - 2 or 3 expenses → all rows and no "Show all";
      - 5 → the 3 newest, "Show all 5 expenses" and the Total of all 5; open and close, with `aria-expanded`;
      - 20 → no **Add expense**, the rows can still be tapped (`opened`), and `focus()` goes to "Show all";
      - the Total is not in the list.
    - `profit-part.spec.ts`: both hints with no numbers; the three rows, Profit and Loss, and the lock line.
    - Job screen:
      - a 6th expense added while folded → at the bottom, and "Show all 6 expenses";
      - open, add, still open; open, edit an expense, still open, with the focus on its row; leave and come back → folded; another Job → folded;
      - the 20th expense saved → the focus is on "Show all 20 expenses";
      - 20 expenses: a row opens Edit expense; delete one → **Add expense** is back, with the focus on it;
      - 20 expenses: Edit expense gets a `409`, and Reload → the focus is on "Show all 20 expenses";
      - `expense.too_many`, and the read brings 20 expenses → no **Add expense**, and the focus is on "Show all 20 expenses";
      - a Canceled Job → **Add expense** is shown, and its expenses can be edited and deleted;
      - adding, editing or deleting an expense changes the Profit at once;
      - Cancel job → the canceled hint; Move to Active → the Profit again from the same Invoice and expenses;
      - the Invoice deleted → the no-Invoice hint; a new Invoice (I-0002) → the Profit from its subtotal.
    - Existing tests that change: `job-page.spec.ts` expects no "Profit" heading today; four client test files that build an Invoice summary (`invoice-part.spec.ts`, `job-page-invoice.spec.ts`, `job-page-invoice-again.spec.ts`, `job-page-status.spec.ts`) get `subtotal`, which the generated type requires; the tests that read the Total row change as in decision 3.
11. **The tests of editing and deleting on the Job screen are part of this task,** not a follow-up PR.  
    **Reason:** 6.2-T2 is merged, so the tap on a row and the sheet they need are in the base.
12. **The numbers of the Profit part look as in the mockups (frames 4 and 6 of Story 6.4), not as in DESIGN.md "Profit figure".** *BA decision, 16 Dec 2026.*  
    "Invoice (before tax)" and "Expenses" are in `body`, as the expense rows; the result is in `title`, in green or red. DESIGN.md asks for `amount` and the larger `amount-large`. The lock stays grey, as on the Customer card.  
    At 200% text at 360 px the result stops at 12% of the screen width (43.2 px, not 44 px): at 44 px "−$1,280.00" is 2 px wider than the card allows, and the minus would stand alone on a line.

## 5. Risks and impact
1. **The sync PR is not merged into the feature branch yet.** Its changes are already in this branch. If it is merged with a squash, `main` counts as not merged and the same conflicts come back.
   - **Mitigation:** merge it with a merge commit, before the first PR of this task. If its review changes something, the sync branch is merged into this branch again.
2. **Merged parts of other tasks change:** `job-page` and `expenses-part` hold the add, edit and delete of expenses and the Invoice actions of Epic 5.
   - **Mitigation:** the tests of 6.1-T2, 6.2-T2 and Epic 5 stay green. In them only the test data and the way the Total row is read change (decisions 3 and 10).
3. **A fix to 6.2-T2 or Epic 5 during this task** can touch the same files.
   - **Mitigation:** tell their developers which files this task changes (decision 9).
4. **The BA may answer differently:** decisions 2 and 7 are not confirmed yet.
   - **Mitigation:** both are small to change: when the fold state is reset, and the style of the two hints.
5. **Private data:** Expenses and Profit must never reach a Customer.
   - **Mitigation:** the Profit is never in any API answer. `subtotal` is added only to the Provider's Job answer, which is isolated per Provider. The public tests check for profit and expense fields.
6. **A wrong cent:** a float subtraction can show one.
   - **Mitigation:** whole cents in `jobProfit`, with a test.

## 6. Technologies
- .NET – 10, ASP.NET Core, EF Core – 10.0.16 (one more column in an existing query).
- Angular – 22.2 (signals, `linkedSignal`, `computed`, `OnPush`), TypeScript – 6.0, SCSS with the design tokens.
- NSwag – 14.7.1 for the generated client.
- Tests: xUnit – 2.9.3 with Testcontainers – 4.16.0; Vitest – 5.
- No new packages.

## 7. Questions for the BA/QA intern
Nothing blocks the work. The BA's changes of 16 Dec 2026 (the Save rule of the Estimate and Invoice forms, a Job deleted while its form is open, the same search everywhere) don't change Stories 6.3 to 6.5 or the Expenses and Profit parts. Two decisions are accepted and wait for the BA's confirmation:
- **Acceptance criteria:** does "Show all" stay open after adding, editing or deleting an expense, until the Job screen is left? Accepted: yes (decision 2).
- **Requirements:** are the two Profit hints grey text with no card, as "No expenses yet."? Accepted: yes (decision 7).

## 8. Estimate
3.5 Hours. The sync PR is not included.

- server: `subtotal`, its tests, `openapi.json` and the client – 0.5 h;
- client: failing tests – 1.5 h, with the tests of editing and deleting;
- client: the fold, the limit, the Profit part, the icons – 1 h;
- checks, reviews, 360 px and 200% text – 0.5 h.

Compared with the Job status chips (tests: **actual 50 min**; build: **actual 55 min**) for the client, and 4.12-T1 (tests and a small refactor: **actual 45 min**) for the server, which is smaller here. The 0.5 h for the tests of editing and deleting was planned for a follow-up PR; it is a guess with nothing to compare it with.
