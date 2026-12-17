---
title: '6.1-T1 Expense model and the add expense API (server)'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: '3e5f56f8d12219f6e955bb10a1af0d17ab7c1871'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story1/design-note-expense-model-and-add-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot record what a Job cost. Story 6.1 (issue #581) needs `POST /api/jobs/{jobId}/expenses` with `{ name, amount }` and the Expenses with their total in `GET /api/jobs/{id}`; the failing tests and stubs of this contract are committed (`f4cc34dc`, `3e5f56f8`).

**Approach:** Follow the approved design note: Expense is an owned collection of Job, as Visits; `Job.AddExpense` raises `Job.Version`, so the Job's concurrency token holds the limit of 20. Replace every stub body, map the Expenses with a migration `AddExpenses`, regenerate `openapi.json` and the client, add the texts. Make the committed tests pass without changing them.

## Boundaries & Constraints

**Always:**
- Decisions as approved: (A) owned collection; a lost save is `409 resource.changed_elsewhere`, accepted cost: Edit job, Cancel and Move to Active opened before an add on another device answer `409`; (B) `hasExpenses` real (any Expense), `JobRules.CanBeDeleted` unchanged; (C) check order: fields (before loading), not found, the limit; the Job's status is never checked; (D) codes and fields: `expense.name_required` / `expense.name_one_line` / `expense.name_too_long` on `name` (in that order, after `JobRules.CleanText`), `expense.amount_out_of_range` on `amount` (missing, ≤ 0, > 999,999.99, > 2 decimals), `expense.too_many` on `expenses`; (E) no expense field in any public answer.
- `AddExpense`: values first (`ArgumentException`), then the limit (`ExpenseRuleException(TooManyExpenses)`); id `Guid.CreateVersion7(utcNow)`; `Position` = highest + 1 (0 for the first); `Version++`.
- `201` with `{ id, name, amount }`, `Cache-Control: no-store`, `Location` = `GET /api/jobs/{jobId}`; `400 validation.failed`, `404 resource.not_found`, `409 resource.changed_elsewhere` as the Visit endpoints answer them.
- Read: `expenses` by `Position`, `expensesTotal` (0 when none), `hasExpenses`; `JobDetails.Expenses`/`ExpensesTotal` stay `init` properties.
- Schema: table `Expenses` (`Id` key, `JobId` FK to `Jobs` cascade, `Name nvarchar(100)`, `Amount decimal(9,2)`, `Position int`, all not null), CHECK `CK_Expenses_Amount` (`Amount > 0 AND Amount <= 999999.99`).
- Texts in `error-messages.ts`: "Add an expense name.", "This is too long. Please shorten it.", "Keep the expense name on one line.", "Enter an amount more than $0.", "A job can have up to 20 expenses."

**Never:**
- No change to the committed tests. No Edit or Delete of an Expense, no `Version` on an Expense, no Profit, no client screen. No `IgnoreQueryFilters`, no `ProviderId` on Expenses. No change to `JobRules.CanBeDeleted`, the Estimate or Invoice readers, or any published code.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Add | Job with 0–19 Expenses, any status | `201`, Expense last, `Job.Version` + 1 | N/A |
| Bad fields | blank name, line break, 101 chars, amount 0/−1/1,000,000/1.005/missing | `400`, every field error at once, Job not loaded | nothing saved |
| 21st | 20 Expenses | `400 expense.too_many` on `expenses` | nothing saved |
| Race at 19 | two adds load version v | one `201`, the other `409` | 20 Expenses |
| Isolation | unknown or another Provider's Job / no token | `404` (same body) / `401` | nothing saved |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Jobs/Job.cs` -- stub `AddExpense`; mirror `AddVisit` (l. 170) and `GuardOneLineText`; no `GuardNotLocked`.
- `src/server/ServiceProvider.Domain/Jobs/Expense.cs`, `ExpenseRules.cs` -- add `internal static Create(id, jobId, position, name, amount)`; `IsValidAmount` as `CatalogItemRules.IsValidUnitPrice` but `> 0`.
- `src/server/ServiceProvider.Application/Jobs/ExpenseValidator.cs` -- reuse `OneLineTextValidator.Error` (required, one line, too long).
- `src/server/ServiceProvider.Application/Jobs/AddExpense/AddExpenseCommandHandler.cs` -- mirror `AddVisit/AddVisitCommandHandler.cs` without the Provider and time zone; `ExpenseDetails.From(Expense)` internal.
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/JobConfiguration.cs` -- replace the stub `Ignore` with `OwnsMany(Expenses)` like Visits (l. 66–81), `HasField("_expenses")`.
- `src/server/ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- `ReadJobAsync`: `HasExpenses` from `job.Expenses.Any()` (drop the `TODO(Epic 6)`); Expenses and total set on `details` with `with` in `GetAsync`.
- `src/server/ServiceProvider.Api/Controllers/ExpensesController.cs`, `Dto/ExpenseResponse.cs`, `Dto/JobResponse.cs`, `Errors/ErrorCodes.cs` -- call the handler; map statuses as `JobsController.ToActionResult(VisitChangeResult)`; `CreatedAtRoute("GetJob", new { id = jobId }, ...)`; one-line `<remarks>`; publish the five codes.
- `src/client/src/app/api/error-messages.ts` -- five entries after the Job codes.
- `_bmad-output/implementation-artifacts/deferred-work.md` -- add a `closed:` line to the 3.6-T1 entry about `hasDraftDocuments`/`hasExpenses`.

## Tasks & Acceptance

**Execution:**
- [x] Domain -- `Expense.Create`, `ExpenseRules.IsValidAmount`, `Job.AddExpense` -- Domain tests green.
- [x] Application -- `ExpenseValidator`, `AddExpenseCommandHandler`, `ExpenseDetails.From` -- Application tests green.
- [x] Infrastructure -- mapping, `dotnet-ef migrations add AddExpenses` (review the generated files), reader -- migration and repository tests green.
- [x] Api -- controller, DTOs, `JobResponse`, `ErrorCodes`; build rewrites `openapi.json` -- API tests green.
- [x] Client -- `npm run api:generate`, `error-messages.ts` -- `npm run check` green.
- [x] Docs -- `deferred-work.md` closed line; `.claude/rules/server.md` structure lines for the new files, committed last by exact path.

**Acceptance Criteria:**
- Given the committed tests, when the server suite runs, then all pass with no test file changed since `3e5f56f8`.
- Given the model, when `dotnet ef migrations has-pending-model-changes` runs, then it reports none.

## Implementation Notes

- `ExpenseResponse.Amount` and `JobResponse.ExpensesTotal` carry `JsonNumberHandling.Strict`, as the other decimals of the answers do: without it NSwag types them `number | string` and the client does not build.
- The 12 client test fixtures of `JobResponse` gained `expenses: [], expensesTotal: 0` (TS2739 otherwise); the stale "hasExpenses stays false until Epic 6" comments in `job-delete-text.ts` and its spec are updated, no logic changed.
- The migration snapshot and Designer carry `ProductVersion` 10.0.16 (EF Core in `Directory.Packages.props` since 530c59de); the local `dotnet-ef` tool is still 10.0.14 and warns. Left for a separate change.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | edge-case | An add after another device deleted the Job is a 500 | medium | A probe repository test threw `DbUpdateException` on `FK_Expenses_Jobs_JobId`: EF sends the Expenses INSERT before the Jobs UPDATE (table order); a Visit add in the same case returns false. | patch: `SaveChangesAsync` treats that FK violation as a lost save; test in `JobRepositoryTests.ExpenseRaces.cs` |
| 2 | blind, edge-case | `hasExpenses` and `expenses` come from two queries | low | `ReadJobAsync` ran `job.Expenses.Any()`, `GetAsync` read the list later; an add between them disagrees. | patch: `HasExpenses = expenses.Count > 0` in `GetAsync` |
| 3 | blind | The `FindAsync` comment half-updated (long line, Visits only) | low | The comment named only the Visits' insert and tokens. | patch: re-wrapped, the Expenses and the Job's Version named |
| 4 | blind | `CK_Expenses_Amount` is a literal that can drift from `ExpenseRules.AmountMax`; its comment overclaims | low | `StatusCheckSql` beside it is built from the enum; `decimal(9,2)` rounds, the name is unchecked. | patch: built from `AmountMax` (same SQL), comment reworded |
| 5 | blind | `"GetJob"` copied in `ExpensesController` | low | A rename in `JobsController` breaks `CreatedAtRoute` after the save committed. | patch: `JobsController.GetJobRoute` internal and reused |
| 6 | blind | `AddExpense` message uses the current culture and says "with 2 decimals" | low | `$"{ExpenseRules.AmountMax}"` formats by culture. | patch |
| 7 | edge-case | `80.250` echoed by the 201, `80.25` on reads | low | The rule accepts it by value; the answer kept scale 3. | patch: the Domain stores `decimal.Round(amount, 2)` |
| 8 | blind | `.claude/rules/server.md` JobRepository entry omits the Expenses in find and remove | low | Only the read sentence was extended. | patch in the rules commit |
| 9 | verification-gap | The upper bound of `CK_Expenses_Amount` has no test | low | `AddExpensesMigrationTests` refuses only 0 and -1. The fix adds `1000000.00` to a committed test, which this task forbids. | defer: the developer decides |
| 10 | blind | The local `dotnet-ef` 10.0.14 vs EF Core 10.0.16 | low | Pre-existing since 530c59de; the snapshot now carries 10.0.16. | defer |
| 11 | blind | One more query per Job read | low | Same shape as the Estimate and Invoice summary queries; one small indexed query. | reject |
| 12 | blind, edge-case | "Enter an amount more than $0." for 1,000,000 and 1.005 | medium | Real, but the text is frozen in this spec (design note decision D). | reject: note for the BA |
| 13 | blind | The `expense.too_many` text is not tracked for the BA | false | The design note, section 7, asks the BA. | reject |
| 14 | blind | The 201 forces a Job re-read | low | The contract is frozen (decision D); 6.3 reads the Job anyway. | reject: edits the spec |
| 15 | blind | The Code Map cites line numbers | low | A spec edit. | reject |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: success, `openapi.json` rewritten.
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes.
- `cd src/server && dotnet test ServiceProvider.slnx` -- expected: all pass (Docker running).
- `cd src/server && dotnet tool run dotnet-ef migrations has-pending-model-changes --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure` -- expected: no pending changes.
- `cd src/client && npm run api:generate && npm run check` -- expected: success.
- `git diff 3e5f56f8 --stat -- src/server/tests` -- expected: empty.
