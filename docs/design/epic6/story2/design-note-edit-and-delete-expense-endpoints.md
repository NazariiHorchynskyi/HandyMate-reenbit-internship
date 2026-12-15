# Design Note: 6.2-T1. Edit and delete expense endpoints
**Task:** [6.2-T1 Edit and delete expense endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/583) (Story 6.2: "Edit and delete an expense")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-15

## 1. What this touches
**Server only, tests first.** Two endpoints next to Add expense (6.1-T1), and a version on each Expense:
- **Edit:** `PUT /api/jobs/{jobId}/expenses/{expenseId}` with `{ name, amount, version }`. It has the same rules and codes as add, works on an Active, Completed or Canceled Job, and answers `200` with `{ id, name, amount, version }`. A stale `version` gives `409 resource.changed_elsewhere`.
- **Delete:** `DELETE /api/jobs/{jobId}/expenses/{expenseId}?version=n` (the Expense's version, required; second review, 15 Dec 2026) answers `204`, in every Job status, including for the only Expense. An Expense already deleted gives `404`.
- **Read:** each Expense in `GET /api/jobs/{id}` gets its `version`. `expensesTotal` follows edits and deletes.

The layers:
- **Domain** (`Domain/Jobs/`):
  - `Expense.Version` (0 when added), with `Expense.Update(name, amount)` raising it by 1.
  - `Job.UpdateExpense(expenseId, name, amount)` checks the values with `ExpenseRules`, as `AddExpense` does, and raises `Job.Version` by 1 (decision B).
  - `Job.RemoveExpense(expenseId)` raises `Job.Version` by 1 too, as `RemoveVisit` does (decision C).
  - Neither checks the Job's status.
- **Application** (`Application/Jobs/`):
  - `UpdateExpense/` and `DeleteExpense/` (command and handler), the twins of `UpdateVisit/` and `DeleteVisit/`. `ExpenseDeleteResult` and `ExpenseDeleteStatus` (`Deleted`, `NotFound`, `ChangedElsewhere`) mirror the visit ones.
  - `ExpenseDetails` gets `Version`. `ExpenseValidator` is reused for the edit's name and amount.
- **Infrastructure:**
  - `JobConfiguration` maps `Expense.Version` as a concurrency token (`IsConcurrencyToken`, default 0), as `Visit.Version`.
  - One migration, `AddExpenseVersion`, adds `Version int NOT NULL DEFAULT 0` to `Expenses`, so existing rows get 0.
  - `JobRepository.ReadJobAsync` reads the version.
- **Api:** `ExpensesController` gets `PUT {expenseId:guid}` (`UpdateExpense`) and `DELETE {expenseId:guid}` (`DeleteExpense`). `UpdateExpenseRequest(name, amount, version)` takes `amount` and `version` as strict JSON numbers, and `ExpenseResponse` adds `version`. Then `openapi.json` and the generated client.

**Not in scope:** the edit sheet and the delete dialog (6.2-T2), the fold and the limit (6.3), Profit (6.4).

## 2. Data flow
**Edit** (`PUT …/expenses/{expenseId}`, body `{ name, amount, version }`):
1. The Provider comes only from the access token.
2. `ExpenseValidator` checks the name and the amount before anything is loaded, returning every field error at once (`400 validation.failed`): `expense.name_required`, `expense.name_one_line`, `expense.name_too_long` and `expense.amount_out_of_range`. A missing `version` is a `400` from the strict number binding.
3. The Job is loaded through the isolation filter, with its Expenses. A missing Job, another Provider's Job, an Expense id that is not this Job's (another Job's, or deleted) → `404 resource.not_found`.
4. The stored `Expense.Version` differs from the sent `version` → `409 resource.changed_elsewhere`, before anything changes.
5. `Job.UpdateExpense` trims the name and stores the values; `Expense.Version` and `Job.Version` each rise by 1. One save: `UPDATE Expenses … WHERE Id = @id AND Version = @read` and `UPDATE Jobs … WHERE Id = @jobId AND Version = @read`. Any save of the Job or of that Expense that got in between the load and this save → `409`.
6. `200` with `{ id, name, amount, version }`. The position, and so the order in the list, doesn't change.

**Delete** (`DELETE …/expenses/{expenseId}`):
1. The Job is loaded through the isolation filter. A missing Job, another Provider's, or an Expense id that is not among this Job's Expenses → `404`. So a second delete of the same Expense → `404`.
2. `Job.RemoveExpense` removes it. The other Expenses keep their positions; the gap doesn't matter, as the read orders by position.
3. `Job.Version` rises by 1. One save: `DELETE FROM Expenses WHERE Id = @id AND Version = @read` and `UPDATE Jobs … WHERE Id = @jobId AND Version = @read`. Any save of the Job or of that Expense on another device after the load → `409`.
4. `204`.

**Read:** `expenses` is `[{ id, name, amount, version }]` by position; `expensesTotal` and `hasExpenses` are recomputed on every read, so they follow edits and deletes.

## 3. Alternatives

### A. How an edit spots a conflict

#### Option A: A version on each Expense, as Visits have since 3.3
- **Pros:**
  - What the issue asks: "`GET /api/jobs/{id}` returns each expense's `version`".
  - Edits of two different Expenses, or of an Expense and the Job, never clash.
  - The same pattern as `UpdateVisit` (handler order, concurrency token, `409`).
- **Cons:**
  - A migration on a table that already has rows (they get 0).

#### Option B: The Job's version, sent by the client
- **Pros:**
  - No migration.
- **Cons:**
  - Any change to the Job (another Expense, a Visit, Edit job) makes the edit stale. Not what the issue's read shape says.

#### Option C: No check (last write wins)
- **Cons:**
  - An edit on one device silently overwrites another's. Story 6.2 and the issue ask for `409`.

### B. Does an edit raise `Job.Version`?

#### Option A: No; only `Expense.Version`, as `UpdateVisit`
- **Pros:**
  - Editing an amount doesn't make Edit job, Cancel or Move to Active `409` on another device.
- **Cons:**
  - An edit changes the Job's Total and, with 6.4, its Profit, yet the Job's `version` would say nothing changed.
  - The client must know which Expense changes move the Job's version and which don't.

#### Option B: Yes, by 1, as add does
- **Pros:**
  - One rule for every Expense change (add, edit, delete): each raises `Job.Version` by 1, so the Job's version always tells that its Expenses, Total or Profit changed.
  - A client that keeps the Job on screen (6.1-T2 merges an add as +1) applies the same +1 after an edit and a delete, with no special cases.
- **Cons:**
  - An Edit job, Cancel or Move to Active opened on another device before the edit gets `409` and reads the Job again (nothing lost), as after Add visit or Add expense today.
  - Differs from `UpdateVisit`, which raises only the Visit's version.

### C. Does a delete raise `Job.Version`?

#### Option A: No; the Expense row's version guards the delete
- **Pros:**
  - Fewer `409`s on the Job's forms; no invariant of the limit needs it (a delete lowers the count).
- **Cons:**
  - Differs from add and from `RemoveVisit`; the Job's version would not show that the Total and the Profit changed.

#### Option B: Yes, by 1, as `RemoveVisit` and add
- **Pros:**
  - The same rule as `RemoveVisit` and as add: every Expense change raises the Job's version by 1.
  - The Job's concurrency token also orders a delete against an add on another device.
- **Cons:**
  - A `409` on an Edit job, Cancel or Move to Active opened on another device before the delete; the client reads the Job again (nothing lost).

## 4. Chosen approach and why
1. **A: Option A, a version on each Expense** (`Expense.Version`, concurrency token, migration `AddExpenseVersion`).  
   **Reason:** the issue's read shape, and the Visit pattern the team knows.
2. **B: Option B, an edit raises `Job.Version` by 1** as well as `Expense.Version`; the stale check still uses the Expense's own version.  
   **Reason:** an Expense is part of the Job's money (the Total, then the Profit), so every Expense change is a change of the Job, with one rule for add, edit and delete. The extra `409` on the Job's forms is the same one an add already causes, and the client reads the Job again.
3. **C: Option B, a delete raises `Job.Version` by 1**, as `RemoveVisit` and add do.  
   **Reason:** the same rule. The rule "every Expense change raises the Job's version by 1" is written in the doc comments of `Job.AddExpense`, `UpdateExpense` and `RemoveExpense` and in `.claude/rules/server.md`, so 6.2-T2 applies the same +1 after an edit and a delete.
4. **Check order:**
   - edit: fields, then not found (Job or Expense), then stale version, then save;
   - delete: not found, then the stale version (`409`), then save.

   The Job's status is never checked.  
   **Reason:** the same order as `UpdateVisit` and `DeleteVisit`. Story 6.2 allows changes in every status.
5. **Second review (15 Dec 2026), changes chosen by the developer:**
   - **Delete carries the version** (`?version=n`, required): a delete of an Expense edited on another device after the client's read gets `409`, as an edit does. A missing, text or negative `version` is `400 validation.failed` with no field errors, on the delete and on the edit.
   - **An unchanged edit saves nothing:** the same trimmed name and amount as stored → `200` with the current Expense, no version raised, no `UPDATE`. The stale-version check still runs first.
   - **A narrower load for edit and delete:** `IJobRepository.FindWithExpensesAsync` loads the Job with its Expenses only (no Visits, Estimate or Invoice). Add keeps `FindAsync`.
   - **OpenAPI:** `name` and `amount` of the add and edit bodies stay `required` and nullable, like every other request body of the API (`date` of `AddVisitRequest`, `name` of `CreateCustomerRequest`): the generated client asks for the key and a missing or null value is a handler field error, so 6.2-T2 sends both fields. (A schema transformer that removed them from `required` was tried in the second review and taken out again after the PR review.)
6. **Codes:** the four field codes of 6.1-T1, reused; no new code. `expense.too_many` doesn't apply to an edit or a delete.
7. **Tests first, on stubs:** the stubs fix the contract (new members throw `NotImplementedException`, the new actions return `501`), then the failing tests, then the code, the migration, `openapi.json` and the client. The tests:

## 5. Risks and impact
1. **A migration on `Expenses`:** it adds a non-null column with a default, so existing rows get 0 and stay valid. The migration test checks `Up`, `Down` and that no model changes are pending.
2. **The concurrency token on delete:** EF Core adds `AND Version = @read` to the `DELETE` of a row with a token. A delete after another device's edit therefore gives `409`, not a silent delete of changed data. The client reads the Job again.
3. **Every Expense change raises the Job's version** (decisions B and C): an Edit job, Cancel or Move to Active opened on another device before an Expense edit or delete gets `409` and reads the Job again, as after an add today. An Expense edit also fails with `409` if the Job itself changed between its load and its save (milliseconds). The rule is written in the domain docs and the server rules for 6.2-T2.
4. **Backward compatibility:** `GET /api/jobs/{id}` and `POST …/expenses` only gain `version`. The 6.1-T1 tests that list the Expense's properties get `version`.
5. **Isolation:** Expenses are reached only through their Job (owned rows), so an Expense id is looked up among that Job's Expenses only. Another Provider's Job, and another Job's Expense, are `404`, which tests check.
6. **Size:** the PR limit is 1,000 lines; split as 6.1-T1: the note with the stubs and failing tests, then the code; generated files don't count.

## 6. Technologies
- .NET SDK – 10.0.403 (`net10.0`), ASP.NET Core Web API – 10.0 (controllers), EF Core – 10 (one migration), SQL Server 2022 / Azure SQL.
- xUnit, NSubstitute, Testcontainers.MsSql, Mvc.Testing.
- NSwag – 14 (`openapi.json` and the generated Angular client; `npm run api:generate`).
- No new packages.

## 7. Questions for the BA/QA intern
None. 

## 8. Estimate
3 Hours.

- stubs and failing tests (Domain, Application, Infrastructure, Api) – 1.25 h;
- the code, the migration, `openapi.json` and the client – 1.25 h;
- checks, reviews, fixes – 0.5 h.
