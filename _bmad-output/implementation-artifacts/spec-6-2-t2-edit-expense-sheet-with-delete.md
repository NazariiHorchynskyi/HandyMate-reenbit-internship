---
title: '6.2-T2 Edit expense sheet with Delete'
type: 'feature'
created: '2026-12-15'
status: 'done'
baseline_commit: '579dace9804411a3a6d248b4ed8896ae75c0262d'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story2/design-note-edit-expense-sheet-with-delete.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider can add an expense to a Job (6.1-T2) but can't fix or remove one, so a typo or a wrong amount stays in the Job's cost.

**Approach:** Each expense row of the Job screen gets › and opens the Add expense sheet in edit mode: "Edit expense", the saved values, no hints, a full-width red-outline **Delete**. Save sends `PUT` and Delete (after "Delete this expense?") sends `DELETE`, both with the Expense's `version`; the Job on screen is updated at once with no second read and no toast. Client only, per the approved design note (decisions A–E).

## Boundaries & Constraints

**Always:**
- Tests first: commit stubs, then the failing tests, then the build (as 6.1-T2).
- Add mode stays as 6.1-T2 built it; its specs stay green unchanged, with one decided exception (developer decision, 2026-12-15): the test "has no button on a row: edit and delete come with Story 6.2" in `expenses-part.spec.ts` is rewritten in place to expect a button on each row (and the one Add expense button besides), in its own commit right after the stubs.
- One spec for the whole task (developer decision: keep the full spec, not split Edit from Delete).
- Totals in whole cents; Job `version` + 1 after a successful edit or delete (6.2-T1 rule).
- Edit and delete in Active, Completed and Canceled Jobs.
- Delete dialog: the shared `app-confirm-dialog`, `actionVariant="danger"`, "Delete this expense?" / "It will be removed from this job.", **Keep expense** / **Delete**, `busy` while the `DELETE` is on its way.
- Save with no change (cleaned name and cents equal to the saved values) closes at once, sending nothing.

**Never:** the 3-row fold, the limit of 20 (6.3), the Profit part (6.4); server changes; a toast; changes to shared `ui/` components.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit saved | changed name or amount, Save | `PUT` once with `{ name: cleaned, amount, version }`; row replaced in place, Total − old + new, Job `version` + 1, sheet closes, focus to the row | N/A |
| Save failure | no signal / `409` / `404` / field codes | values kept | red banner + Try again / amber banner + Reload (close + read Job) / close + read Job / texts under fields |
| Delete confirmed | Delete → Delete | `DELETE` with `version`, dialog busy; row removed, Total − amount, `hasExpenses` = any left, `version` + 1, sheet closes, focus to Add expense; last one → "No expenses yet." | N/A |
| Delete kept | Delete → Keep expense / Esc / Back | dialog closes, nothing sent, sheet open with its values | N/A |
| Delete failure | no signal / `404` / `409` / other | dialog closes | red "Couldn't save. Check your signal and try again." + Try again (same `DELETE`) / close + read Job / amber + Reload / red banner with the code's text |
| Close | Cancel, ✕, Esc, Back | changed → "Discard changes?"; unchanged → closes at once; nothing closes while a request is on its way | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/expense-sheet/expense-sheet.ts`, `.html`, `.scss` -- the 6.1-T2 sheet. Add input `expense: ExpenseResponse | null` (null = add): model from it, title, hints only in add mode, `dirty` vs saved values in edit mode, `send()` calls `updateExpense` in edit mode, **Delete** (`.delete-button { @include button-danger; }` as `visit-sheet.scss`) + `app-confirm-dialog` inside the sheet as `visit-sheet.html:132-150`, `deleting` signal, output `deleted: string`, banner action `retryDelete`. `requestClose()` closes the dialog first (as Keep expense), nothing while deleting.
- `src/client/src/app/features/jobs/expense-rules.ts` -- add `subtractAmount` (whole cents, as `addAmount`) and `sameExpense(name, amount, saved)`.
- `src/client/src/app/features/jobs/expense-errors.ts` -- add `EXPENSE_DELETE_ERROR_MESSAGE = "Couldn't save. Check your signal and try again."`; reuse `toExpenseError` for both calls.
- `src/client/src/app/features/jobs/job.service.ts` -- `updateExpense(jobId, expenseId, body)`, `deleteExpense(jobId, expenseId, version)` through the generated `ExpensesClient` (as `addExpense`, line 89).
- `src/client/src/app/features/jobs/expenses-part/` -- each row a `<button>` inside its `<li>` with a › icon (`app-icon`, as `visit-card`), min 48 px, wraps at large text; output `opened: ExpenseResponse`; `focusRow(id)`. Total row unchanged, amount lined up with the rows' amounts (`layouts/edit-expense/job_expense_rows_360.png`).
- `src/client/src/app/features/jobs/job-page/job-page.ts`, `.html` -- `expenseOpen` becomes the edited Expense or add (keep the `linkedSignal` reset by id); `openExpense(expense)` with the `busy` guard and `history.enter()`; `onExpenseSaved` adds or replaces; new `onExpenseDeleted(id)`; `closeExpense` focuses the row after an edit, Add expense after add or delete. `onBack`, `history` and `onExpenseReload` stay as they are.
- Specs to copy from: `expense-sheet/expense-sheet.spec.ts` (stub `JobService`, `problem`, `NO_SIGNAL`), `job-page/job-page-expenses.spec.ts` (host, fixtures `MULCH`, `FUEL`, `DUMPSTER`), `shared/ui/form-footer/form-footer.testing.ts` (`discardDialog`), `jobs.testing.ts` (`findDialogIn`).

## Tasks & Acceptance

**Execution:**
- [x] `expenses-part/expenses-part.spec.ts` -- rewrite the test at line 120 in place to expect a button per row (one per expense, not on the Total row) plus the Add expense button -- own commit "Expect a button on each Expenses row in the Expenses part test (6.2-T2)", right after the stubs; recorded in the Spec Change Log.
- [x] stubs -- `expense` input, `deleted` and `opened` outputs, `focusRow`, `updateExpense`, `deleteExpense`, `subtractAmount`, `sameExpense`, `EXPENSE_DELETE_ERROR_MESSAGE` that compile and do nothing (or throw) -- commit "Add stubs for the edit expense sheet with Delete (6.2-T2)".
- [x] failing tests, new spec files only (`expense-rules-edit`, `expenses-part-rows`, `expense-sheet/expense-sheet-edit`, `job-page/job-page-expenses-edit`, `job.service-expenses`) -- cover the matrix and the ACs -- commit "Add failing tests for the edit expense sheet with Delete (6.2-T2)".
- [x] `expense-rules.ts`, `expense-errors.ts`, `job.service.ts` -- the helpers and calls.
- [x] `expenses-part/` -- rows with › and `opened`.
- [x] `expense-sheet/` -- edit mode, Delete and its dialog, failures.
- [x] `job-page/` -- open, merge, delete, focus.
- [x] `.claude/rules/client.md` -- Project Structure: edit mode and Delete of `expense-sheet/`, rows' `opened`, `updateExpense`, `deleteExpense`.

**Acceptance Criteria:**
- Given the Job screen in Active, Completed or Canceled, when a row is tapped, then "Edit expense" opens with its name and amount, no hints, and **Delete** under the fields.
- Given Edit expense, then the field rules and errors are those of Add expense, shown in the hints' place.
- Given "Delete this expense?" opens, then the focus is on **Keep expense**.
- Given the committed tests, when `npm test` runs after the build, then all pass, and no spec file that existed before the failing-tests commit changed, except the one rewritten test of `expenses-part.spec.ts`.
- Given the screens, when compared with `layouts/edit-expense/` at 360 px and 200% text, then they match.

## Design Notes

Merge after edit and delete, in `job-page` (`current` = the Job on screen, `old` = the Expense before):

```ts
// edit
expenses: current.expenses.map((e) => (e.id === saved.id ? saved : e)),
expensesTotal: addAmount(subtractAmount(current.expensesTotal, old.amount), saved.amount),
version: current.version + 1,
// delete
expenses: left, expensesTotal: subtractAmount(current.expensesTotal, old.amount),
hasExpenses: left.length > 0, version: current.version + 1,
```

A `404` on delete is "done" by reading the Job again (`reloadRequested`), not by a local removal: the Job on screen is stale either way (design note decision C).

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build pass.
- `git diff --name-status <failing-tests commit> -- 'src/client/**/*.spec.ts'` -- expected: the only `M` is `expenses-part.spec.ts`, and only its test at line 120.

**Manual checks:**
- `npm start`, a Job with expenses at 360 px and at 200% text: matches `layouts/edit-expense/`.

## Implementation Notes

- Review patches (one pass): a test that Back during an in-flight Delete changes nothing; the two Try again labels merged; the `onExpenseReload` doc comment names the Edit sheet.

- Commit locally, no push: after the stubs, after the test rewrite, and after the failing tests (each with the message in its task, plus the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), staging exact paths. The build tasks are left uncommitted: the orchestrator reviews them and commits them.
- Run only the touched specs while building (`npx ng test --watch=false --include <path>`); `npm run check` once at the end. Work in this worktree (`design-note-584`) only.

- `bmad-review` fixes (developer-chosen, 2026-12-16): a Save or Delete whose row is no longer in the Job on screen closes the sheet and reads the Job again instead of merging; tests for Esc and the scrim during an in-flight Delete, and for a row tap while the Job is read again; the stale deferred entry about the rules file was removed.

## Spec Change Log

- **Deliberate exception to "no change to an existing spec" (developer decision, 2026-12-15).** Trigger: planning. `expenses-part.spec.ts:120` asserts no button on a row and exactly one button in the part; this task makes every row a button. Amended: that test is rewritten in place to expect a button on each expense row. Known-bad state avoided: a red `npm run check` and CI. Placement: its own commit, right after the stubs, before the failing tests.

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | blind, edge | `onExpenseSaved` (edit) with the row missing from the Job still changes the Total and `version` | low | The sheet opens only on a row of the Job on screen, and every path that re-reads the Job (Reload, 404) closes the sheet first; no path was shown that removes the row while the sheet is open. The fix adds a branch | reject |
| 2 | blind, edge | `onExpenseDeleted` with the id missing still raises `version` | low | Same: the id is the open sheet's own row; no reachable path. The fix adds a branch | reject |
| 3 | blind, edge | Delete `tooMany` branch treats a rate limit as gone | false | `toExpenseError` maps a `429` to a `banner` (`expense-errors.ts:66`); `tooMany` only comes from `validation.failed` with `expense.too_many`, which a delete never returns. The shared branch is the exhaustive switch | reject |
| 4 | edge | `errors[0]` on an empty `fields` list throws | false | `fromValidation` returns `fields` only when `errors.length > 0` | reject |
| 5 | blind, edge | `retrying` stays set when `sendDelete` returns early | false | `retryDelete` exists only after `sendDelete` ran with a non-null Expense, and `runBannerAction` returns first while `busy()` | reject |
| 6 | blind | "Couldn't save…" wording on a failed Delete | false | The issue and the Story give exactly this text (design note decision 7), as Delete item | reject |
| 7 | blind | `retry` and `retryDelete` labels duplicate | low | Cosmetic; direct fix | patch (merged the two cases) |
| 8 | blind, edge | `subtractAmount` can go negative | low | Only on inconsistent data; a clamp would hide it. The next read corrects the Total | reject |
| 9 | blind, edge | `expense` input changed while open overwrites the typed values | false | The page passes the row captured at the tap and closes the sheet on every change; nothing replaces it while open | reject |
| 10 | blind | Delete 409 leaves the dirty form; ✕ then asks "Discard changes?" | low | Reload (the only action) closes the sheet; ✕ asking is the normal Cancel rule | reject |
| 11 | blind, edge | Save with no change hides a 404 or 409 elsewhere | low | Design note decision E, approved | reject |
| 12 | blind | Row button has no focus style; label replaces the visible text | false | `styles/_focus.scss` has a global `:focus-visible`; the label is the visible "name, amount" | reject |
| 13 | blind | Dirty state or Esc of the sheet reaches the discard flow with the dialog open | false | `ConfirmDialog` stops its own Esc inside a sheet; "Esc and Back close the dialog first" passes | reject |
| 14 | blind | `.total` padding duplicates the row layout | low | Matches `job_expense_rows_360`; nothing is shown to diverge | reject |
| 15 | blind | Rules file and some doc comments still say Add expense only | low | The rules file is an agent-context file; the `onExpenseReload` doc comment was a direct fix | patch (comment) / defer (rules file) |
| 16 | blind | Missing tests for a row missing from the Job and focus after reload | low | Covers the unreachable paths of 1 and 2 | reject |
| 17 | verification-gap | Back while the DELETE is in flight is not tested | medium | Pre-verified: removing the `deleting()` guard in `requestClose` keeps every test green | patch (one test in `expense-sheet-edit.spec.ts`) |
| 18 | verification-gap | Delete `tooMany` has no test | low | Branch unreachable for a delete (see 3) | reject |
| 19 | edge | Spec claim "onBack, history and onExpenseReload stay as they are" | low | Fix edits the spec; the three changed only to read `expenseOpen() !== null` | reject |
