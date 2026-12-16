---
title: '6.3/6.4/6.5-T1 Expenses fold, the limit of 20, and the Job Profit'
type: 'feature'
created: '2026-12-16'
status: 'in-progress'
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
- [ ] Specs of the Total row -- read it with `li, .total`, and count expense rows as `li:not(.total)`, so they pass before and after the Total leaves the list: `expenses-part.spec.ts`, `expenses-part-rows.spec.ts`, `job-page-expenses.spec.ts`, `job-page-expenses-edit.spec.ts`.
- [ ] Server tests, failing -- `invoice.subtotal` equals the Invoice's own `subtotal` after create and after edit; the two public tests add an expense to the Job first (these pass from the start: they guard privacy).
- [ ] Server -- `Subtotal` in the summary; regenerate `openapi.json` and the client; `subtotal` in the four client test files, in the same commit so the client builds.
- [ ] Client stubs that compile -- `job-profit.ts`, `profit-part/`, `MAX_EXPENSES`, the inputs and outputs of `expenses-part/`.
- [ ] Client tests, failing -- new `job-profit.spec.ts`, `profit-part/profit-part.spec.ts`, `expenses-part/expenses-part-fold.spec.ts`, `job-page/job-page-expenses-fold.spec.ts`, `job-page/job-page-profit.spec.ts`; `job-page.spec.ts` expects the Profit heading after Expenses. Cover the matrix and the criteria below.
- [ ] `shared/ui/icon/icon.ts` -- `chevron-down`, `chevron-up`.
- [ ] `expenses-part/`, `expense-rules.ts` -- input `expanded`, output `toggled`; "Show all" inside the card, between the list and the Total; Add expense hidden at `MAX_EXPENSES`; `focus()` falls back to "Show all".
- [ ] `job-profit.ts`, `profit-part/` -- the types of design note decision 4; one card, rows in `amount`, the result in `amount-large` (`success` / `danger`), the lock line in `meta`.
- [ ] `job-page/` -- `expensesExpanded` (`linkedSignal` by id), `focusAfterRead` also for the Expenses part, `<app-profit-part>` after Expenses.
- [ ] `.claude/rules/client.md`, `server.md`, `deferred-work.md` -- the new files and `subtotal`; close the entry on the Total row.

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

## Spec Change Log

## Review Triage Log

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
