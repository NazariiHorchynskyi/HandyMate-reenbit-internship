---
title: '6.2-T1 Edit and delete expense endpoints (server)'
type: 'feature'
created: '2026-12-15'
status: 'done'
baseline_commit: '9f9710e386bcc1ee3e06a5c0799cfc9655d81232'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story2/design-note-edit-and-delete-expense-endpoints.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider can add an Expense (6.1-T1) but not correct or remove it. Story 6.2 (issue #583) needs `PUT /api/jobs/{jobId}/expenses/{expenseId}` and `DELETE …/expenses/{expenseId}`, and each Expense's `version` in `GET /api/jobs/{id}`.

**Approach:** Follow the approved design note. Each Expense gets its own `Version` (a concurrency token, migration `AddExpenseVersion`) for the edit's conflict check. An edit and a delete both raise `Job.Version` by 1, as add does. Mirror `UpdateVisit` and `DeleteVisit`. Tests first, on stubs: the stubs, then the failing tests, then the code.

## Boundaries & Constraints

**Always:**
- **Decisions as approved:**
  - (A) `Expense.Version` (0 when added) is a concurrency token, as `Visit.Version` is. The migration `AddExpenseVersion` adds `Version int NOT NULL DEFAULT 0` to `Expenses`.
  - (B) An edit raises `Expense.Version` and `Job.Version` by 1. Staleness is judged by `Expense.Version` only.
  - (C) A delete raises `Job.Version` by 1.
  - (D) Check order. Edit: the fields (before loading), then not found (the Job, or an Expense id not among its Expenses), then a stale `version`, then the save. Delete: not found, then the save. The Job's status is never checked.
  - (E) The four field codes of 6.1-T1 are reused. No new code.
- **Edit body:** `name` and `amount` are nullable, as in `AddExpenseRequest`, so a missing value becomes a field error. `version` is `JsonRequired` with strict number handling, as in `UpdateVisitRequest`; a missing or text version is `400 validation.failed` with no field errors.
- **Answers:**
  - edit: `200 { id, name, amount, version }`;
  - delete: `204`;
  - `Cache-Control: no-store` on both;
  - `404 resource.not_found` (the same body for a missing Job, another Provider's Job, and another Job's or a deleted Expense), `409 resource.changed_elsewhere`, `401` with no token.
  - `GET /api/jobs/{id}` lists `{ id, name, amount, version }` by `Position`. `expensesTotal` and `hasExpenses` follow edits and deletes.
- **The edit keeps the Expense's `Position`.** The name is trimmed with the add rules, and the amount is rounded to 2 decimals as add does.
- **The rule "every Expense change (add, edit, delete) raises `Job.Version` by 1"** is written in the doc comments of `Job.AddExpense`, `UpdateExpense` and `RemoveExpense`, and in `.claude/rules/server.md`.

**Never:**
- After the failing-tests commit, no change to the committed tests.
- No client screen, no Profit, and no change to Visits.
- No change to `JobRules.CanBeDeleted`.
- No `IgnoreQueryFilters`, and no `ProviderId` on Expenses.
- No new error code.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit | valid name, amount, current version; any Job status | `200`, values saved (name trimmed), `Expense.Version` + 1, `Job.Version` + 1, order unchanged | N/A |
| Edit bad fields | blank, line break, 101 chars; amount 0, −1, 1,000,000, 1.005, missing | `400`, every field error at once, Job not loaded | nothing saved |
| Edit version | missing or text `version` | `400 validation.failed`, no field errors | nothing saved |
| Edit stale | `version` ≠ stored | `409` | nothing saved |
| Edit race | another save of the Job or the Expense between load and save | `409` | nothing saved |
| Delete | an Expense of the Job (also the only one); any status | `204`; gone from the read, `expensesTotal` drops, `Job.Version` + 1; `hasExpenses` false after the last | N/A |
| Delete again | already deleted | `404` | N/A |
| Isolation | another Provider's Job; an Expense id of Job X under Job Y; unknown ids / no token | `404` (same body) / `401` | nothing changes |
| Delete Job | a Job with Expenses | the Job and its Expenses are gone | N/A |

</frozen-after-approval>

## Code Map

Paths under `src/server/` unless noted.
- `ServiceProvider.Domain/Jobs/Expense.cs` -- add `int Version` and `internal void Update(string name, decimal amount)` (`Version++`), as `Visit.cs:44,68-75`.
- `ServiceProvider.Domain/Jobs/Job.cs` -- add `UpdateExpense(Guid expenseId, string name, decimal amount)` and `RemoveExpense(Guid expenseId)`, next to `AddExpense` (:274-303).
  - Reuse its name check (`GuardOneLineText(name, ExpenseRules.NameMaxLength, …) ?? throw`), its amount check (`ExpenseRules.IsValidAmount`, invariant-culture message) and `decimal.Round(amount, AmountDecimals)`.
  - Add a `FindExpense` like `FindVisit` (:483-485), which throws `ArgumentException`.
  - Both end with `Version++`; no `GuardNotLocked`.
- `ServiceProvider.Application/Jobs/`:
  - new `UpdateExpense/UpdateExpenseCommand(Guid JobId, Guid ExpenseId, ExpenseInput Expense, int Version)` and its handler, a mirror of `UpdateVisit/UpdateVisitCommandHandler.cs` without the Provider and time zone;
  - new `DeleteExpense/DeleteExpenseCommand(Guid JobId, Guid ExpenseId)` and its handler, a mirror of `DeleteVisitCommandHandler`;
  - `ExpenseDeleteResult` and `ExpenseDeleteStatus` (`Deleted, NotFound, ChangedElsewhere`) like `VisitDeleteResult`;
  - `ExpenseDetails` + `int Version`;
  - register both handlers in `DependencyInjection.cs` (:104-107);
  - reuse `ExpenseValidator.Validate` and `IJobRepository.FindAsync` / `SaveChangesAsync` (false is a lost save).
- `ServiceProvider.Infrastructure/Persistence/Configurations/JobConfiguration.cs` -- in the Expenses `OwnsMany` (:98-109), add `expenses.Property(e => e.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever()` (as :91), and drop the "No Version of their own yet." comment (:95-97).
- Migration: `dotnet tool run dotnet-ef migrations add AddExpenseVersion --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations`. Check the generated files against `20261125181211_AddVisitVersion.cs`.
- `ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- the expense projection in `GetAsync` (:86-92) adds `e.Version`. Update the `FindAsync` comment (:143-148, "an Expense has no Version"). `SaveChangesAsync` (:175-196) already maps a concurrency failure and `FK_Expenses_Jobs_JobId` to false.
- `ServiceProvider.Api/Controllers/ExpensesController.cs`:
  - add `PutAsync` (`[HttpPut("{expenseId:guid}", Name = "UpdateExpense")]`, 200/400/401/404/409/500);
  - add `DeleteAsync` (`[HttpDelete("{expenseId:guid}", Name = "DeleteExpense")]`, 204/401/404/409/500);
  - both use the no-store header first and the status switch of `PostAsync` (:29-49), as `JobsController.PutVisitAsync` / `DeleteVisitAsync` (:182-233);
  - the `<remarks>` stay on one line.
- `ServiceProvider.Api/Dto/` -- new `UpdateExpenseRequest(string? Name, [Strict] decimal? Amount, [JsonRequired, Strict] int Version)`; `ExpenseResponse` + `[Strict] int Version`.
- Tests to extend (`tests/`):
  - Domain `JobExpenseTests.cs`, mirroring `JobVisitTests.cs:121,165,187`;
  - Application `Jobs/UpdateExpense/`, `Jobs/DeleteExpense/` handler tests, mirroring the Visit ones;
  - Infrastructure `JobRepositoryTests.Expenses.cs` and a new `Migrations/AddExpenseVersionMigrationTests.cs`, like `AddVisitVersionMigrationTests` (`ColumnRow("Version","int","NO","((0))")`) and the up/down of `AddCustomerArchivedAtMigrationTests.cs:34-41`;
  - Api `JobsControllerTests.Expenses.cs`, mirroring `JobsControllerTests.Visits.cs:178,247,264,371,432,466`; helpers `SignUpAsync`, `SendAsync`, `AssertValidationFailedAsync`, `AssertNotFoundProblemAsync`, `AssertChangedElsewhereAsync`, `LockJobAsync`, `RacingFactoryAsync` / `JobRaces.BeforeSave`, `AddExpenseAsync`, `ExpensesOf`.
  - `JobsControllerTests.Expenses.cs:39,69` list the Expense's properties: these become `["amount", "id", "name", "version"]` in the failing-tests commit.
- Client: `npm run api:generate`. If TypeScript asks for it, add `version` to the client's `ExpenseResponse` test fixtures (6.1-T1 note), with no logic change.
- `.claude/rules/server.md` -- the lines on Job.cs (:95), Expense.cs (:97), the use-case folders (:167), the Expense types (:182), JobRepository (:203-206) and ExpensesController (:235).

## Tasks & Acceptance

**Execution:**
- [x] Stubs -- Domain members throw `NotImplementedException`; handlers `_ = (...); throw new NotImplementedException();`; the two actions return `501` (sync, as the 6.1-T1 stub); DTOs, `ExpenseDetails.Version`, results, DI and the `Expense.Version` mapping are final, so everything compiles -- commit "Add stubs for the edit and delete expense endpoints".
- [x] Failing tests -- every matrix row and the note's test table, in the four test projects; they compile and fail on their checks -- commit "Add failing tests for the edit and delete expense endpoints".
- [x] Domain, Application -- the bodies -- Domain and Application tests green.
- [x] Infrastructure -- the migration and the projection -- migration and repository tests green.
- [x] Api -- the actions; the build rewrites `openapi.json` -- Api tests green.
- [x] Client -- `npm run api:generate`, fixtures if needed -- `npm run check` green.
- [x] Docs -- the doc comments (decision B/C rule) and `.claude/rules/server.md` lines.

**Acceptance Criteria:**
- Given the committed failing tests, when the server suite runs after the code, then all pass, with no test file changed since the failing-tests commit.
- Given the model, when `dotnet-ef migrations has-pending-model-changes` runs, then it reports none.
- Given an Expense edited or deleted, when the Job is read, then its `version` is one higher than before the change.

## Implementation Notes

- **The migration and the projection went into the stubs commit**, not the Infrastructure step. With `Expense.Version` mapped (final, as the stubs task asks) and no migration, `MigrateAsync` of the test database throws on the pending model change, so every database test, old and new, would have failed on setup rather than on its checks. The `ExpenseDetails` projection had to pass the version to compile. The new tests still failed on their checks through the stubbed Domain, handlers and actions.
- **The stubs commit also changed one existing test line** (`AddExpenseCommandHandlerTests`: `ExpenseDetails` takes the version) so the solution compiled; the failing-tests commit updated `AddExpensesMigrationTests` (the `Version` column in the table's column list) and the 6.1-T1 property lists to `["amount", "id", "name", "version"]`.
- **The edit reuses `ExpenseChangeResult` / `ExpenseChangeStatus`** of the add (Saved, Invalid, NotFound, ChangedElsewhere); only the delete has its own result.
- `Job.AddExpense` and `UpdateExpense` share one private `GuardExpense` (name and amount checks, rounding to 2 decimals).
- The client needed no fixture change: `npm run check` passed after `npm run api:generate`.

## Spec Change Log

## Review Triage Log

| Source | Finding | Verdict | Evidence / route |
|---|---|---|---|
| verification-gap | `ExpenseResponse`'s two-line `<summary>` puts `\r\n` into `openapi.json`; CI (Linux) rebuilds and diffs it | high | `openapi.json:6373` holds the file's only `\r\n`; `ExpensesController` warns about exactly this; the CI step `git diff --exit-code -- openapi.json` fails. Route: patch (one-line summary, rebuild, regenerate the client). |
| edge-case | Same `\r\n` in `openapi.json` | high | Same root cause as the row above. Route: patch (grouped). |
| blind | Same `\r\n` in `openapi.json` | high | Same root cause. Route: patch (grouped). |
| blind | `DeleteExpenseCommand` says the versions "guard the save", but a delete with no version removes an Expense edited elsewhere after the client's read | low | The guard only covers the load-to-save window; `DeleteVisitCommand` words it plainly. Direct doc correction. Route: patch. |
| blind | An edit with unchanged values still raises both versions | low | Real but intended: `Visit.Update` does the same, and the issue asks that "the version goes up"; skipping a no-op edit adds a branch. Rejected. |
| blind | The PUT `200` gives no Job version, and its remarks don't say the client reads the Job again | low | Real for the remarks: POST and DELETE say it, PUT doesn't. The answer shape is the issue's contract. Route: patch (remarks wording). |
| blind | "an older version" in the docs, but the handler refuses any different version | low | `!=` and `A_newer_version_than_the_stored_one_is_changed_elsewhere_too`; the remarks, `UpdateExpenseRequest.Version` and `ExpenseChangeStatus.ChangedElsewhere` say "older". Direct correction. Route: patch. |
| blind | Decision letters mix notes 6.1-T1 and 6.2-T1 in comments | low | Developer-only; most references name their note; the 6.1 ones are pre-existing. Rejected. |
| blind | `UpdateExpense` looks up the id before the values; `AddExpense` checks values first | low | No caller depends on the order (the handler validates first and finds the Expense before calling). Rejected. |
| blind | No test for an edit or a delete that loses the race to a Job delete | medium | Untested: the cascade removes the row, the UPDATE/DELETE affects 0 rows, and `SaveChangesAsync` should map the `DbUpdateConcurrencyException` to a lost save (`409`), not a `500`. Route: patch (repository and API race tests in new files; fix the code if they fail). |
| blind | "fields before version" has no API-level test | low | `Invalid_input_is_a_field_error_even_with_an_older_version_and_an_unknown_Job` pins the order in the handler; the API only maps it. Rejected. |
| blind | `BrokenEdits` builds JSON by cutting strings | low | Every `BrokenExpenses` row starts with `{ `; a future row breaking it fails loudly in the parse. Rejected. |
| blind | `AddExpensesMigrationTests` also asserts the new `Version` column | false | That test lists the table's full column set after every migration, so it must include the new column. |
| blind | Some new doc lines run past ~120 columns | low | Cosmetic; `dotnet format` passes. Rejected. |
| blind | No test for a `null` body or an out-of-range `version` | low | Standard model binding (`JsonRequired`, strict int) answers `validation.failed`; the text-version test covers the binding path. Rejected. |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: success, `openapi.json` rewritten.
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes.
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker running).
- `cd src/server && dotnet tool run dotnet-ef migrations has-pending-model-changes --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure` -- expected: none.
- `cd src/client && npm run api:generate && npm run check` -- expected: success.
- `git diff <failing-tests commit> --stat -- src/server/tests` -- expected: empty after the code.
