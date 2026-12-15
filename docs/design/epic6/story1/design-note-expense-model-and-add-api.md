# Design Note: 6.1-T1. Expense model and the add expense API (server)
**Task:** [6.1-T1 Expense model and the add expense API (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/581) (Story 6.1: "Add an expense to a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-14

## 1. What this touches
**Server only, tests first.** A new endpoint, `POST /api/jobs/{jobId}/expenses` with `{ name, amount }`, adds an Expense to a Job of the signed-in Provider and answers `201` with `{ id, name, amount }`. `GET /api/jobs/{id}` gets `expenses` (in the order they were added) and `expensesTotal`, and `hasExpenses` stops being a constant `false`. An Expense can be added to an Active, a Completed and a Canceled Job, up to 20 per Job.

- **Domain** (`Domain/Jobs/`):
  - `Expense` (`Id`, `JobId`, `Name`, `Amount`, `Position`): an owned row of `Job`, as a `Visit` is, with its own id and no Provider of its own.
  - `ExpenseRules`: the name up to 100 characters, the amount more than 0 and up to 999,999.99 with 2 decimals (`IsValidAmount`), `MaxExpenses` = 20. The name is cleaned and checked with the Job's text rules (`JobRules.CleanText`, `JobRules.IsSingleLine`).
  - `ExpenseRule { TooManyExpenses }` and `ExpenseRuleException`, as `VisitRule` and `VisitRuleException`.
  - `Job.Expenses` and `Job.AddExpense(name, amount, utcNow)`: checks the values (`ArgumentException`), then the limit (`ExpenseRuleException`), adds the Expense at `Position` = the highest + 1 and raises `Job.Version` by 1. It does not call `JobRules.IsLocked`.
- **Application** (`Application/Jobs/`):
  - `AddExpense/` (command and handler); `ExpenseInput` (nullable fields), `ExpenseValidator` (fields `name` and `amount`), `ExpenseErrorCodes`, `ExpenseDetails`, `ExpenseChangeResult` and `ExpenseChangeStatus` (`Saved`, `Invalid`, `NotFound`, `ChangedElsewhere`). Errors are `JobError`; its doc comment gets the new fields.
  - No new port: the handler uses `IJobRepository.FindAsync` and `SaveChangesAsync`.
  - `JobDetails` gets `Expenses` and `ExpensesTotal` as `init` properties, not new positional parameters, so the existing constructions of `JobDetails` don't change.
- **Infrastructure:**
  - `JobConfiguration` maps `Job.Expenses` with `OwnsMany` to a new table `Expenses`: `Id` (key), `JobId` (FK to `Jobs`, cascade), `Name nvarchar(100)`, `Amount decimal(9,2)` (as the catalog item's Unit price), `Position int`, and the CHECK `CK_Expenses_Amount` (more than 0 and up to 999999.99). One migration, `AddExpenses`.
  - `JobRepository.ReadJobAsync` reads the Expenses by `Position`, their total and `HasExpenses`. The `TODO(Epic 6)` comment goes, and so does the entry about `hasExpenses` in `deferred-work.md` (its Draft documents half was closed by Story 5.1).
- **Api:**
  - A new `ExpensesController` (route `api/jobs/{jobId}/expenses`, `POST` named `AddExpense`), so `JobsController` doesn't grow; `AddExpenseRequest(name, amount)` with `amount` a strict JSON number; `ExpenseResponse(id, name, amount)`.
  - `JobResponse` adds `expenses` and `expensesTotal`; the five codes in `ErrorCodes`; `openapi.json`.
- **Client:** only the regenerated client and the five texts in `error-messages.ts`. The sheet and the Expenses part are 6.1-T2.
- **Not in this task:** the Add expense sheet and the Expenses part (6.1-T2), edit and delete (6.2), hiding Add expense at 20 (6.3), Profit (6.4).

**Tests** (committed failing first, on stubs that fix the contract above; every stub body throws `NotImplementedException` and the controller action returns `501`):
- **Domain** `JobExpenseTests`: the name is trimmed and the order kept; 100 characters valid, 101 refused; empty or spaces only refused; a line break refused; $0.01 and $999,999.99 valid, $0.00, −$1.00, $1,000,000.00 and $1.005 refused; the 21st refused with `TooManyExpenses`; `Job.Version` raised by 1; a Completed and a Canceled Job accept an Expense.
- **Application** `ExpenseValidatorTests`: each code on its field, a missing amount, every error at once. `AddExpenseCommandHandlerTests`: saved, invalid without loading the Job, not found, too many, a lost save is changed elsewhere, a Completed and a Canceled Job.
- **Infrastructure** `AddExpensesMigrationTests`: the columns, the foreign key with cascade, the CHECK. `JobRepositoryTests`: the read lists the Expenses in order with the total and `hasExpenses`; deleting a Job deletes its Expenses.
- **Api** `JobsControllerTests.Expenses`: `201` with the Expense and `Location`; `400` with each code; the 21st → `expense.too_many`; two adds at 19 → one `201`, one `409`, 20 Expenses; a Completed and a Canceled Job; an unknown and another Provider's Job → `404`; no token → `401`; the read in order with `expensesTotal` (0 when none) and `hasExpenses`; the public Estimate and the Invoice answers have no expense field. The existing test that lists every property of the Job gets `expenses` and `expensesTotal`. `ErrorCodesTests`: the five codes are published.

## 2. Data flow
**Add** (`POST /api/jobs/{jobId}/expenses`, body `{ name, amount }`):
1. The Provider comes only from the access token.
2. `ExpenseValidator` checks the body before anything is loaded and returns every field error at once (`400 validation.failed`):
   - `name`: `expense.name_required` (missing, empty or spaces only), then `expense.name_one_line` (a line break), then `expense.name_too_long` (over 100 after trimming);
   - `amount`: `expense.amount_out_of_range` for a missing amount, 0, a negative amount, more than 999,999.99 or more than 2 decimals.
3. The Job is loaded, tracked, through the isolation filter, with its Visits and Expenses. A missing Job and another Provider's Job are both `404 resource.not_found`.
4. `Job.AddExpense` repeats the value checks (the Domain guards by throwing). The status is not checked. A Job that already has 20 Expenses → `400 validation.failed` with `expense.too_many` on `expenses`. Otherwise the Expense gets a version 7 id, `Position` = the highest + 1, and `Job.Version` rises by 1.
5. **One save:** `INSERT` of the Expense and `UPDATE Jobs SET Version = v + 1 WHERE Id = @id AND Version = v`. If another save changed the Job after it was loaded, nothing is saved and the answer is `409 resource.changed_elsewhere`.
6. The answer is `201` with `{ id, name, amount }`, `Cache-Control: no-store` and `Location` of `GET /api/jobs/{jobId}` (an Expense has no address of its own, as a Visit).

**Two adds at 19 Expenses** (two devices or a double tap): both load the Job at version `v` with 19 Expenses, both add the 20th. The first save raises the version to `v + 1`; the second `UPDATE` finds no row at version `v`, so it saves nothing and answers `409`. The client reads the Job again and sees 20 (Story 6.3 then hides Add expense).

**Read** (`GET /api/jobs/{id}`): `expenses` is `[{ id, name, amount }]` by `Position`; `expensesTotal` is their sum, `0` when there are none; `hasExpenses` is whether there is at least one. `version` includes the raises from added Expenses.

**Delete job:** unchanged. The Expenses go with the Job by the cascade, and the delete dialog of Story 3.6 now learns about them from `hasExpenses`. `JobRules.CanBeDeleted` doesn't change: Expenses never stop a delete (FR25).

## 3. Alternatives
### A. Expense: an owned collection of Job, or an entity of its own

#### Option A: An owned collection of `Job`, as the Visits
- **Pros:**
  - The pattern the team already knows: the limit in the Domain (as `JobRules.MaxVisits`), the save through `IJobRepository`, the isolation through the Job's filter.
  - The race at 19 is held by the Job's existing concurrency token (`Version`); no new locking code.
  - 6.2 follows `UpdateVisit` and `RemoveVisit`; the read is one more projection in `ReadJobAsync`; the Expenses go with their Job by the cascade.
- **Cons:**
  - Every added Expense raises `Job.Version`, so Edit job, Cancel and Move to Active opened on another device before the add get `409` (as after Add visit today).
  - The loser of the race at 19 gets `409 resource.changed_elsewhere`, not `expense.too_many`.
  - Changes the files of the Job (`Job.cs`, `JobConfiguration.cs`, `JobRepository.cs`, `JobDetails.cs`, `JobResponse.cs`), and every `FindAsync` of a Job also loads its Expenses (up to 20 rows).

#### Option B: An entity of its own (`Expense : IProviderOwned`, its own table and repository)
- **Pros:**
  - `Job.Version` doesn't change, so no `409` on the Job's forms.
  - With a row lock on the Job (`UPDLOCK`) in one transaction, the loser of the race counts 20 and gets `expense.too_many`.
- **Cons:**
  - `IJobRepository.GuardVersion` alone doesn't stop the race: both saves write the same version, the second waits for the first and then still matches, so a 21st Expense is saved. A new mechanism is needed: an explicit transaction with a lock hint (new for the Job repositories) or a counter column on `Jobs`.
  - More new code: the isolation entity, a `DbSet`, a repository, the foreign keys (no second cascade path from `Providers`, which SQL Server refuses).

### B. `hasExpenses` in the Job read

#### Option A: Made real in this task
- **Pros:**
  - One line in the reader. Without it, from this task on, Delete job removes Expenses without the dialog saying so (the dialog of Story 3.6 already has the texts).
  - Closes the `TODO(Epic 6)` and its deferred-work entry.
- **Cons:**
  - Not in the card.

#### Option B: Left `false` for a later task
- **Pros:**
  - The card's scope only.
- **Cons:**
  - A known gap stays open while Expenses already exist.

## 4. Chosen approach and why
1. **Decision A: Option A, an owned collection of `Job`.**  
   **Reason:** it follows the Visits, so the limit, the race and 6.2 use patterns that already work and are tested; the race needs no new locking code. The cost is accepted: an Expense added on one device makes an Edit job, Cancel or Move to Active opened before it on another device answer `409`, and the client reads the Job again, as after Add visit today. Add visit and the Estimate and Invoice creates get `409` only when they save at the same moment. On the same device the client reads the Job again after the add anyway (the Total changes).
2. **Decision B: Option A, `hasExpenses` real in this task.**  
   **Reason:** a delete must not remove Expenses silently. `JobRules.CanBeDeleted` stays as it is (FR25).
3. **Decision C: the order of the checks** is the fields, then not found, then the limit. The Job's status is not checked.  
   **Reason:** the same order as Add visit; the story allows Expenses on Active, Completed and Canceled Jobs.
4. **Decision D: the codes and texts**, one code for each rule:

   | Field | Code | Text in `error-messages.ts` |
   |---|---|---|
   | `name` | `expense.name_required` | "Add an expense name." |
   | `name` | `expense.name_too_long` | "This is too long. Please shorten it." |
   | `name` | `expense.name_one_line` | "Keep the expense name on one line." |
   | `amount` | `expense.amount_out_of_range` | "Enter an amount more than $0." |
   | `expenses` | `expense.too_many` | "A job can have up to 20 expenses." (confirmed by the BA, 14 Dec 2026) |

5. **Decision E: "no expenses in public answers"** is tested on the Customer's Estimate (`GET /api/public/estimates/{token}`) and on the Invoice (`GET /api/invoices/{id}`).  
   **Reason:** there is no public Invoice in `main` yet. The test for it comes with the task that adds the Customer's Invoice page.
6. **Decision F: tests first, on stubs.** The stubs (one commit) fix the contract of section 1; the failing tests come in the next commit, and the branch `task/expense-model-and-add-api-tests-#581` points at it. The tests compile and fail on their checks. The code, the migration, `openapi.json`, the client and the texts come after, without changing what the tests expect.  
   **Reason:** the card asks for the tests to be committed failing first; the stub pattern is the one of 2.4-T1a and 3.1-T1a.

## 5. Risks and impact
1. **`409` on the Job's forms (decision A):** an Expense added on one device makes Edit job, Cancel and Move to Active opened before it on another device answer `409 resource.changed_elsewhere`; the client reads the Job again and nothing is lost. 6.1-T2 must read the Job again after an add, or the next Edit job on the same screen gets `409`.
2. **The loser of the race at 19** gets `409`, not `expense.too_many`. The sheet shows its save error; after the client reads the Job again, Add expense is hidden (6.3). A test fixes the timing (the other add runs just before the first one's save) and expects one `201`, one `409` and 20 Expenses.
3. **Isolation:** `Expenses` has no `ProviderId`; a query on it without its Job sees every Provider's rows. As with Visits, Expenses are only reached through the Job (an owned type can't be queried on its own). Another Provider's Job is `404`; a test checks `404` and `401`.
4. **Customer pages:** the public Estimate reader has its own projection and the Invoice reader doesn't read the Job's rows, so nothing leaks today; the tests keep it that way.
5. **Existing functionality and other people's code:** the Job files listed in section 3, one existing API test (the list of the Job's properties) and the `JobError` doc comment. `GET /api/jobs/{id}` only adds fields, so it stays backward compatible.
6. **Performance:** each `FindAsync` of a Job also loads its Expenses (at most 20 small rows) for every Job command; the read adds one projection.
7. **6.2 (edit):** this task adds no `Version` to an Expense, because the read shape has none. 6.2 decides how an edit spots a conflict (a `Version` of its own, as a Visit has since 3.3, with its own migration).
8. **CI red by design** on the tests branch until the code is written; it must not reach `feature/6.1-add-an-expense-to-a-job` alone. `openapi.json` is rewritten by every build with the stubs and is not staged until the code commit.
9. **Money:** `decimal(9,2)` holds one Expense; the total of 20 (at most 19,999,999.80) is summed as `decimal`. The CHECK refuses a bad amount written around the Domain.

## 6. Technologies
- .NET SDK – 10.0.403 (`net10.0`), ASP.NET Core Web API – 10.0 (controllers).
- Entity Framework Core + SQL Server provider – 10.0.14 (owned collection, migration, CHECK constraint); SQL Server 2022.
- Microsoft.AspNetCore.OpenApi – 10.0.14 and NSwag – 14 (the regenerated Angular client).
- xUnit – 2.9.3, NSubstitute – 6.2.0, Testcontainers.MsSql – 4.16.0, Microsoft.AspNetCore.Mvc.Testing – 10.0.14.
- Angular 22 / TypeScript 6: only `error-messages.ts` and the generated client.

## 7. Questions for the BA/QA intern
- **Requirements:** the text of `expense.too_many` (the card's open question). Confirmed by the BA, 14 Dec 2026: "A job can have up to 20 expenses." The screen hides Add expense at 20 (Story 6.3), so only a stale screen or a race sees it.
- **Acceptance criteria:** two devices add an Expense to a Job with 19 at the same moment: one is saved, the other gets the sheet's save error ("Couldn't save…") and, after the Job is read again, Add expense is hidden. Is that enough, or should it say "A job can have up to 20 expenses."?

## 8. Estimate
About 1.5 hours suggested, for the developer to confirm:
- Compared with 4.6-T1 (estimated 3 h, **actual 1 h 35 min**: one endpoint, two columns, a migration, a race), 4.8-T1 (estimated 2–2.5 h, **actual 1 h 20 min**: two endpoints, a migration, a race) and 5.1-T1 (estimated 1 h 45 min, **actual 1 h 15 min**: two tables, one read endpoint, a Job summary). This task has one endpoint, one owned table with a migration, a Job read change and a race held by an existing token.
- stubs and failing tests: 45 min;
- code, migration, client regeneration and checks: 45 min.
