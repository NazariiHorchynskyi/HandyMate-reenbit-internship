---
title: '6.3/6.4/6.5-T1 Expenses fold, the limit of 20, and the Job Profit'
type: 'feature'
created: '2026-12-16'
status: 'done'
baseline_commit: '9fac0f555097de49e0b9b65b0e2991a19b50a68e'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story3/design-note-expenses-fold-and-job-profit.md'
  - '{project-root}/.claude/rules/client.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A long list of expenses makes the Job screen long, a Job with 20 expenses still offers Add expense, and nothing shows what the Job made.

**Approach:** Fold the Expenses part to the 3 newest rows with "Show all N expenses", hide **Add expense** at 20, and add the Profit part after it, worked out on the client from the new `invoice.subtotal` of `GET /api/jobs/{id}`. Per the approved design note (decisions 1–11).

## Boundaries & Constraints

**Always:**
- One spec for the fold and the Profit (developer decision, 2026-12-16: keep the full spec).
- Failing tests are committed before the code they test; every commit builds on the server and the client.
- Money in whole cents. Canceled is checked before the Invoice. $0.00 is a Profit.
- "Show all" stays open after an add, edit or delete, and folds on another Job and each time the screen opens.
- Both Profit hints: grey `body` text, no card.
- New Job screen tests go into new files; in other developers' specs only the test data, the Profit heading and how the Total is read change.

**Never:** a profit or expense field in a public answer; a `profit` field from the server; a migration; an "Expected" label; a toast; changes to the expense sheet, or to Cancel job, Move to Active and the Invoice actions; edits to BA documents; push.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Short list | 1–3 expenses | all rows, Total, no "Show all" | N/A |
| Folded | 5 expenses | last 3 in order, "Show all 5 expenses ⌄" (`aria-expanded="false"`), Total of all 5 | N/A |
| Open | tap "Show all" | all rows, "Show fewer ⌃" (`true`), the focus stays on it; tap → folded | N/A |
| Limit | 20 expenses | no **Add expense**, no message, rows still open Edit; delete one → it is back, with the focus | N/A |
| Focus at 20 | 20th saved here, or Edit closes for a new read | focus on "Show all 20 expenses" / "Show fewer" | `409` Reload, `404` |
| 20th from another device | `expense.too_many`, the read brings 20 | focus on "Show all" after the read, only if it was lost | failed read: the load error, as today |
| Canceled Job | any Invoice and expenses | only "Profit isn't counted for a canceled job."; expenses can be added, edited, deleted | N/A |
| No Invoice | nothing, an Estimate or expenses | only "The profit shows once this job has an invoice." | N/A |
| Profit | 180 and 75; 180 and 0; 75 and 75 | Profit $105.00; $180.00; $0.00, in green | N/A |
| Loss | 180 and 200 | "Loss −$20.00" in red | N/A |

</frozen-after-approval>

## Code Map

Server (`src/server/`):
- `ServiceProvider.Application/Invoices/InvoiceSummary.cs`, `ServiceProvider.Api/Dto/InvoiceSummaryResponse.cs` -- add `decimal Subtotal` before `Total` (strict number, as `Total`; XML doc).
- `ServiceProvider.Infrastructure/Persistence/JobRepository.cs:75` -- the only `new InvoiceSummary(...)`: add `each.Subtotal`.
- `tests/ServiceProvider.Api.Tests/Controllers/` -- `JobsControllerTests.Invoices.cs:41` already checks a null `invoice`; `JobsControllerTests.InvoiceEditDelete.cs:33` is the edit (subtotal 206.00). `PublicInvoicesControllerTests.cs:55`, `PublicEstimatesControllerTests.cs:46` check the forbidden words.

Client (`src/client/src/app/`):
- `features/jobs/expenses-part/` -- `rows`, `addButton` (`viewChild.required`, must become optional), `focus()`, `focusRow(id)`; the Total is the last `<li class="item total">`.
- `features/jobs/job-page/job-page.ts` -- `expenseOpen` (the `linkedSignal` pattern), `focusAfterRead` with its effect and `refocusVisits()` (Visits only today), `closeExpense()`, `readAgainAfterExpense()` (every new read of the expense sheet).
- `features/jobs/expense-rules.ts` -- `addAmount`, `subtractAmount`: reuse in `jobProfit`.
- `features/jobs/invoice-part/` -- the heading and the empty text to copy. `features/customers/customer-page/` `.lock` -- the 16 px lock.
- `shared/formatting/formatting.ts` `formatCurrency` -- gives "−$20.00". `styles/_fields.scss` `text-action`.
- `InvoiceSummaryResponse` test data: `invoice-part.spec.ts`, `job-page-invoice.spec.ts`, `job-page-invoice-again.spec.ts`, `job-page-status.spec.ts`.

## Tasks & Acceptance

**Execution** (each a commit):
- [x] Specs of the Total row -- read it with `li, .total`, and count expense rows as `li:not(.total)`, so they pass before and after the Total leaves the list: `expenses-part.spec.ts`, `expenses-part-rows.spec.ts`, `job-page-expenses.spec.ts`, `job-page-expenses-edit.spec.ts`.
- [x] Server tests, failing -- `invoice.subtotal` equals the Invoice's own `subtotal` after create and after edit; the two public tests add an expense to the Job first (these pass from the start: they guard privacy).
- [x] Server -- `Subtotal` in the summary; regenerate `openapi.json` and the client; `subtotal` in the four client test files, in the same commit so the client builds.
- [x] Client stubs that compile -- `job-profit.ts`, `profit-part/`, `MAX_EXPENSES`, the inputs and outputs of `expenses-part/`.
- [x] Client tests, failing -- new `job-profit.spec.ts`, `profit-part/profit-part.spec.ts`, `expenses-part/expenses-part-fold.spec.ts`, `job-page/job-page-expenses-fold.spec.ts`, `job-page/job-page-profit.spec.ts`; `job-page.spec.ts` expects the Profit heading after Expenses. Cover the matrix and the criteria below.
- [x] `shared/ui/icon/icon.ts` -- `chevron-down`, `chevron-up`.
- [x] `expenses-part/`, `expense-rules.ts` -- input `expanded`, output `toggled`; "Show all" inside the card, between the list and the Total; Add expense hidden at `MAX_EXPENSES`; `focus()` falls back to "Show all".
- [x] `job-profit.ts`, `profit-part/` -- the types of design note decision 4; one card, rows in `body`, the result in `title` (`success` / `danger`), the lock line in `meta`.
- [x] `job-page/` -- `expensesExpanded` (`linkedSignal` by id), `focusAfterRead` also for the Expenses part, `<app-profit-part>` after Expenses.
- [x] `.claude/rules/client.md`, `server.md`, `deferred-work.md` -- the new files and `subtotal`; close the entry on the Total row.

**Acceptance Criteria:**
- Given a folded list of 5, when a 6th expense is saved, then it is the bottom row and the button reads "Show all 6 expenses".
- Given the list is open, when an expense is edited, then it stays open with the focus on that row; when the screen is left and opened again, or another Job opens, then it is folded.
- Given a Job with an Invoice, when an expense is added, edited or deleted, then the Profit changes at once with no second read.
- Given Cancel job, then Move to Active, then the canceled hint, and then the Profit from the same Invoice and expenses.
- Given the Invoice was deleted, then the no-Invoice hint; given a new I-0002, then the Profit from its subtotal.
- Given a screen reader, then the list holds only expenses, and ⌄, ⌃ and the lock are hidden.
- Given 360 px and 200% text, then the parts match the mockups of 11 Dec 2026, except the two hints (no card) and the lock (the app's icon).

## Implementation Notes

- Commit locally, one commit per task in the order of the list, each message in the repository's style ending with the story, e.g. "Add failing tests for the Expenses fold and the Profit part (6.3/6.4/6.5-T1)", plus the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Before each commit the server (when touched) and the client (app and spec types) must compile. Split a task into smaller commits when it holds separate changes.
- Stage exact paths only. Never commit `.claude/settings.local.json`. Don't tick the tasks or change this spec's status: the orchestrator does that after checking the diff.
- Never push, reset, rebase, amend, stash, force, switch or delete branches, or make a worktree. Don't use `gh`. If a permission check blocks a command, stop and report it; don't retry it in another form.
- Don't touch the running Docker stack or make accounts in the running app. The server tests start their own database.
- While building run only the touched specs (`npx ng test --watch=false --include <path>`); run the full Verification once at the end. Check the real exit codes, not those of a pipe.
- A committed failing test is not changed later to fit the code. If one is wrong, fix it in its own commit and say so in the report.
- Built: `subtotal` in the test data of eight client test files, not four; the Code Map missed `estimate-form-page.spec.ts`, `invoice-form.spec.ts`, `invoice-edit-form.spec.ts` and `invoice-revise-form.spec.ts`.
- Built: the Profit figure stops growing at 12% of the screen width (43.2 px instead of 44 px at 360 px and 200% text), so "−$1,280.00" stays on one line; nothing changes at the normal text size.
- Built: `job-page/job-page-expenses.testing.ts`, shared by the two new Job screen specs.

## Spec Change Log

- 2026-12-16, agreed with the developer after the review: one comment in `expense-sheet.ts` is corrected. It called the close with no banner temporary until this task. The behaviour of the expense sheet is unchanged.
- 2026-12-16, accepted by the developer: at 200% text the Profit figure stops at 12% of the screen width (43 px at 360 px), so "−$1,280.00" stays on one line in its card. It is one more exception to the last acceptance criterion.
- 2026-12-16, after `bmad-review`: "Show all" and "Show fewer" take the whole row, so a tap anywhere on it works.
- 2026-12-16, BA decision: the Profit part follows the mockups of Story 6.4 (frames 4 and 6), not DESIGN.md "Profit figure". The rows are in `body`, not `amount`, and the result in `title`, not `amount-large` (design note decision 12). The limit of 12% of the screen width was measured again and stays: without it the minus of "−$1,280.00" goes to a line of its own.

## Review Triage Log

| Layer | Finding | Verdict | Route | Evidence |
|-------|---------|---------|-------|----------|
| verification-gap | No test checks the direction of the toggle's arrow | low | patch | Filed evidence: the tests only see an `app-icon`, so swapped or fixed arrows pass. The arrow's path is now checked in both states. |
| edge-case | `focusAfterRead` survives a change of Job during the read | low | reject | Real, but it needs a history jump from one Job straight to another inside one read; the Visits part has worked this way since 3.7-T3. |
| edge-case | A tap on blank space during the read: the focus still goes to Add expense | low | reject | Real: `<body>` has the focus in both cases. It needs a tap within one read, and the fix needs new state; the Visits part does the same. |
| edge-case | "Show all" or a row has the focus during another reload, and the answer removes it | low | reject | Real, but it needs expenses deleted on another device during the read; the fix adds focus tracking to every reload. |
| edge-case | An Invoice with no `subtotal` breaks the Job screen | false | reject | The contract makes `subtotal` required and the API always sends it, as `total`; no supported client and API pair gives an Invoice without it. |
| edge-case | The spec says four client test files, eight were changed | low | reject | The fix edits this spec; the "Built" note already says eight. |
| blind | "Show all" / "Show fewer" can move the Provider's place on the page | low | reject | Opening inserts the older rows where the list starts. After folding, the page ends less than a phone screen below the button, so it stays in view; only at about 200% text can it end just above the screen. |
| blind | No pointer to the new rows after "Show all" | low | reject | The focus stays on the button by decision 1 of the approved note. |
| blind | The toggle gives its state in its name and in `aria-expanded` | low | reject | Both are in the approved matrix. |
| blind | The "temporary" comment on `tooMany` in `expense-sheet.ts` is out of date | low | defer | Real: this task is the one it waits for. The approved intent forbids changes to the expense sheet. Closing with no banner is decision 5. |
| blind | The lock does not grow with the text | low | patch | Real: a fixed 16px beside text at 200%. Now `rem(16px)`. |
| blind | The Profit figure stops growing at 12vw | low | reject | Real, and on purpose: at 64px "−$1,280.00" is wider than the card at 360 px and would break inside the number. Reported to the developer. |
| blind | No test changes the expenses on a Paid Invoice | low | patch | Real: a criterion of Story 6.4 with only a read tested. An add and a delete were added. |
| blind | The tests of the focus after a new read prove less than their names say | false | reject | The `expense.too_many` test fails without the new code. A flag left on after a failed read would give exactly "Show all 20 expenses", which the Try again test forbids. |
| blind | The focus when the read takes "Show all" away is untested | low | patch | Real gap; the code is right. A test with 20 expenses and a read that brings 3 was added. |
| blind | `subtotal` is not tested on Cancel job, Move to Active and Revise | low | reject | The summary is built in one place (`JobRepository`) and mapped in one (`InvoiceSummaryResponse.From`); create and edit already pin both. |
| blind | The two decisions waiting for the BA are only in the design note | false | reject | The design note is where this project keeps them, and the developer passes them to the BA. |
| blind | The XML doc of `Total` still says "copied from the approved Estimate" | low | defer | Real, but from before this change: wrong since an Invoice can be made without an Estimate and edited. |
| blind | The part styles are copied once more | low | reject | The values come from shared tokens and the `typography` mixin; a shared part mixin would touch four other parts. |
| blind | Test data is written out more than once | low | reject | Small builders in separate specs, as elsewhere in the client. |

## Design Notes

The server half is tested and built first: the generated type makes `subtotal` required, so the client tests can't compile without it.

"Show all" only changes what is drawn, so it also works while the Job is read again. The fold state stays when the list drops to 3 or fewer.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (`ChangePasswordTests.Logs_contain_no_email_or_password` is a known flaky test).
- `dotnet ef migrations has-pending-model-changes` -- expected: no changes.
- `cd src/client && npm run api:generate && npm run check` -- expected: pass, no new generated changes.

**Manual checks:**
- The Job screen at 360 px and 200% text: 0, 2, 5 and 20 expenses; no Invoice, Profit, Loss, Canceled.

**Manual results (2026-12-16, by the developer in the running app, 360 px):**
1. No Invoice: the Profit hint is grey, with no card. Passed.
2. 5 expenses: the 3 newest, "Show all 5 expenses", Total $150.00. Passed.
3. A tap on the right side of the "Show all" row opens the list; the button reads "Show fewer". Passed.
4. After an edit the list stays open (Total $155.00); after leaving the Job and coming back it is folded. Passed.
5. Invoice total $132.72 with 6% tax on one item: "Invoice (before tax)" $132.00. Passed.
6. Loss −$23.00 in red; after an expense is deleted, at once Profit $27.00 in green. Passed.
7. Cancel job: only "Profit isn't counted for a canceled job.", the expenses and Add expense stay, the Invoice is Canceled. Move to Active: the Invoice is Pending and Profit $27.00 is back. Passed.
8. 20 expenses: Add expense is gone with no message (Total $121.00, Profit $11.00); after one is deleted it is back. Passed.
9. The Customer's Invoice page shows no expenses and no Profit. Passed.
10. 200% text: the Profit amounts go under the words, on the right; the lock stands in the middle of its two lines (accepted); after "Show fewer" the "Show all 19 expenses" row stays on screen. Passed. In the Expenses part the amounts end before the room of ›, also in the Total row, so they stand further left than in the Profit part. Measured: the same positions as on `feature/6.2-edit-and-delete-an-expense`, where the Total lines up under the amounts by design (6.2-T2, layout `job_expense_rows`). Not changed by this task.

Seen at 200% text and the same on `main`, not part of this task: the status chip covers "Created …" in the Job card, and the labels of the bottom menu break inside a word.
