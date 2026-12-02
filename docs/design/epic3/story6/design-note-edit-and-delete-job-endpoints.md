# Design Note: 3.6-T1. Endpoints to edit and delete a Job
**Task:** [3.6-T1 Endpoints to edit and delete a Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/307) (Story 3.6: "Edit or delete a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-30

## 1. What this touches
**Server, the generated client and one error text; no screens.** Two new endpoints and three new fields on the Job answer, written tests first: the failing tests with stubs in one commit, the code that makes them pass in the next.

- **Domain:** `Job.Update(description, address)`, `Job.CanBeDeleted` and `Job.GuardDelete()`; a new `JobRule` enum (`Locked`, `CompletedLocked`, `CannotBeDeleted`) with `JobRuleException`; `JobRules.CanBeDeleted(status)`, the one delete guard.
- **Application:** `UpdateJob/` and `DeleteJob/` (command and handler each), `JobValidator.ValidateEdit`, `JobRuleErrors` (a `JobRule` to its code on `id`), `JobDeleteResult`/`JobDeleteStatus`; `JobStatusChange`, `JobStatusChangeResult` and `JobStatusChangeStatus` renamed to `JobChange`, `JobChangeResult` and `JobChangeStatus` (decision F); `JobErrorCodes.CannotBeDeleted`, `JobDetails` with `CanBeDeleted`, `HasDraftDocuments`, `HasExpenses`, `IJobRepository.Remove`.
- **Infrastructure:** `JobRepository.Remove` and the three fields in `GetAsync`. **No migration:** no column changes, and the Job → Customer key already takes no action (`NoAction`, the "restrict" of the card).
- **Api:** `PUT /api/jobs/{id}`, `DELETE /api/jobs/{id}` (no version), `UpdateJobRequest`, the three fields in `JobResponse`, `ErrorCodes.JobCannotBeDeleted`; `openapi.json`.
- **Client:** `api-client.ts` regenerated; the text of `job.cannot_be_deleted` in `error-messages.ts`.

**Builds on** 3.5-T1b (statuses, `job.locked`, `job.completed_locked`, `JobStatusChange`) and 3.3-T1b (Visits, `FindAsync`). Branch `task/delete-edit-api-#307` from `feature/3.6-delete-edit-job` (both at `373af8d`).

**The "Customer guard of Story 2.3"** the card refers to doesn't exist in code: Customers are archived, never deleted. The Job guard is a new single check that Epics 4–5 extend.

**Not in this task:** the menu, the Edit job sheet and the delete dialog (3.6-T2); Estimates, Invoices and Expenses and their cascade (Epics 4–6); the Jobs list (3.7).

## 2. Data flow
**Edit** (`PUT /api/jobs/{id}` with `{ description, address, version }`):
1. The handler checks the two fields first (`JobValidator.ValidateEdit`, the 3.1-T1b rules); every error at once → `400 validation.failed`, nothing loaded.
2. `FindAsync` loads the Job tracked through the isolation filter: missing, deleted or another Provider's → `404`; `version` ≠ `Job.Version` → `409`.
3. `Job.Update` throws `JobRuleException`: Canceled → `job.locked`, Completed → `job.completed_locked` (on `id`, `400`); else the trimmed description and the cleaned address are set and `Version` + 1. The Customer, Visits, Status and CreatedOn are not touched.
4. `JobChange.SaveAndReadBackAsync`: one save (`UPDATE Jobs ... WHERE Version = @read`, a lost race → `409`), then the Job is read back → `200` with the whole `JobResponse`, `Cache-Control: no-store`.

**Delete** (`DELETE /api/jobs/{id}`, no body and no version):
1. `FindAsync` as above: missing, already deleted or another Provider's → `404`.
2. `Job.GuardDelete()`: Canceled → `job.locked`, Completed → `job.completed_locked`, then `!CanBeDeleted` → `job.cannot_be_deleted` (all on `id`, `400`).
3. `repository.Remove(job)`; one save deletes the Visits and the Job in one transaction. The `DELETE` still carries the `Version` token of the load (`WHERE Id = @id AND Version = @loaded`), so only a change saved between the load and this save → `409`. The Customer is not touched → `204`.

**Read:** `GET /api/jobs/{id}` (and every answer that returns `JobResponse`) adds `canBeDeleted` from `JobRules.CanBeDeleted(status)`, and `hasDraftDocuments` and `hasExpenses`, both `false` until Epics 4–6.

## 3. Alternatives

### A. Where the edit and delete rules are thrown
#### Option A1: two new values in `JobStatusRule` (`Locked`, `CannotBeDeleted`), thrown as `JobStatusRuleException` and mapped by `JobStatusRuleErrors` on `id`
- **Pros:**
  - `CompletedLocked` and the `id` field are already there; one exception and one mapping for every rule of a Job action.
- **Cons:**
  - The name says "status"; its summary becomes "the rules a Job action (status change, edit, delete) can break".
#### Option A2: a new `JobRule` enum, `JobRuleException` and `JobRuleErrors`
- **Pros:**
  - The names fit exactly.
- **Cons:**
  - Three new files, and `job.completed_locked` mapped in two places.

### B. How the edit fields are validated
#### Option B1: `JobValidator.ValidateEdit(description, address)`, sharing the private address and description checks of `Validate`
- **Pros:**
  - One copy of each rule (the card: "the same rules as on create"); errors in the order of the edit body: `description`, `address`.
- **Cons:**
  - None found.
#### Option B2: a separate `UpdateJobValidator` class
- **Cons:**
  - The checks have to be made internal and shared across files anyway; a file for one method.

### C. Where `canBeDeleted` is worked out for the read
#### Option C1: `JobRules.CanBeDeleted(status)`, used by `Job.CanBeDeleted` and by `GetAsync` after the query
- **Pros:**
  - One check for the guard and the flag, as the card asks; Epics 4–5 add the document facts to its parameters in one place.
- **Cons:**
  - `GetAsync` maps the status twice (status and flag); trivial.
#### Option C2: `job.Status == JobStatus.Active` written inline in the SQL projection
- **Cons:**
  - A second copy of the rule that Epic 4 must remember to change.

### D. Does DELETE check the version (card, Open 1)
#### Option D1: yes, a required `version` query parameter; missing or not a number → `400 validation.failed` (model binding, as a missing `version` in a body)
- **Pros:**
  - A Job changed on another device (later: a new Draft or Expense that the dialog didn't mention) isn't deleted; the same `409` and reload as the other Job actions.
- **Cons:**
  - Unlike My Items and Visits, whose delete takes no version.
#### Option D2: no version
- **Cons:**
  - The dialog text can be out of date when the delete is made.

### E. How the Job is deleted
#### Option E1: load tracked, guard in the Domain, `Remove`, one `SaveChangesAsync`
- **Pros:**
  - EF Core deletes the owned Visits and the Job in one transaction, checks the `Version` token on the `DELETE`, and the isolation save interceptor still guards it.
- **Cons:**
  - One extra read before the delete; negligible.
#### Option E2: `ExecuteDeleteAsync`
- **Cons:**
  - Skips the Domain guard, the concurrency token and the save interceptor.

### F. Result type of the edit
#### Option F1: reuse `JobStatusChangeResult` and `JobStatusChange.SaveAndReadBackAsync`
- **Pros:**
  - The same four outcomes (Changed, Invalid, NotFound, ChangedElsewhere), the same read back and the same controller mapping.
- **Cons:**
  - "Status" in the name; the summaries are widened.
#### Option F2: new `JobChangeResult`/`JobChangeStatus`
- **Cons:**
  - A copy of the existing type and of its mapping.

## 4. Chosen approach and why
1. **A2** (developer's decision, 30 Nov 2026). `JobRule`: `Locked` → `job.locked`, `CompletedLocked` → `job.completed_locked`, `CannotBeDeleted` → `job.cannot_be_deleted`, mapped by `JobRuleErrors` on `id` (the same field name as `JobStatusRuleErrors.IdField`). `JobStatusRule` and its mapping stay as they are.  
   **Reason:** each enum names what it is about; the status actions are not touched.
2. **B1.** **Reason:** one copy of the 3.1-T1b rules.
3. **C1.** **Reason:** the card's "one delete guard" is literally one function.
4. **D2** (developer's decision, 30 Nov 2026): `DELETE` takes no version, as My Items and the Visit delete. The card's tests "delete with a stale Version → conflict" and "DELETE stale version → 409" are not written; only a lost race between load and save gives `409` (data flow, delete step 3).  
   **Reason:** a simpler call for the client, the same as every other delete in the app.
5. **E1.** **Reason:** the only way that keeps the guard, the token and isolation.
6. **F1, with the types renamed** (developer's decision, 30 Nov 2026): `JobStatusChange` → `JobChange`, `JobStatusChangeResult` → `JobChangeResult`, and with them `JobStatusChangeStatus` → `JobChangeStatus`, so the three names match. Used by Cancel, Move to Active and Edit; the files move and the summaries are widened, with no change in behaviour. Delete gets its own `JobDeleteResult`/`JobDeleteStatus` (Deleted, Invalid, NotFound, ChangedElsewhere), as `VisitDeleteResult`.  
   **Reason:** no copied types, and the names fit every Job action.
7. **Order of checks**, as `UpdateVisit` and `CancelJob`: edit: field validation, not found, stale version, Domain rule, save; delete, as `DeleteVisit`: not found, Domain rule, save. The status lock comes before `job.cannot_be_deleted`, so today that code is never reached (every Active Job can be deleted).
8. **Error text:** `job.cannot_be_deleted` → "This job can't be deleted anymore." (the card's text with the US spelling "anymore"); the client reloads on it (3.6-T2).

## 5. Risks and impact
1. **`job.cannot_be_deleted` can't be reached today:** the card's Domain and API test for "a Job the guard refuses" has no Job to use until Epic 4. Covered only by the mapping test (`JobStatusRuleErrors`) and a `JobRules.CanBeDeleted` test; the real test comes with Epic 4.
2. **New required fields in `JobResponse`:** the generated client type gets three booleans, so client specs that build a `JobResponse` by hand stop compiling until their fixtures get the fields. Part of this task (only fixtures, no behaviour).
3. **Edit racing Visit changes:** adding or deleting a Visit raises `Job.Version`, so an Edit sheet opened before gets `409` and reloads; by design. A Visit `PUT` doesn't raise it, and the edit doesn't touch Visits, so they don't conflict.
4. **Delete is permanent:** no undo or soft delete. The guard, the version check and the dialog (3.6-T2) are the only protection.
5. **Cascade later:** Draft documents and Expenses (Epics 4–6) must join the same save, or have a cascading foreign key; otherwise the delete fails on a foreign key. Their tasks must extend `JobRules.CanBeDeleted`, `hasDraftDocuments` and `hasExpenses`.
6. **Customer kept:** the Job → Customer key stays `NoAction`; a test checks the Customer is still read after the delete, also one made on the New job form.
7. **Isolation:** both handlers load through the isolation filter; another Provider's Job is `404`, tested with Provider B.
8. **Delete without a version (D2):** a Job changed on another device after the screen was loaded (from Epic 4, for example a new Draft or Expense) is deleted with a dialog that didn't mention it; only a change saved between the server's load and its save gives `409`. Accepted, as for My Items and Visits.
9. **The rename (F1):** `CancelJobCommandHandler`, `MoveToActiveCommandHandler`, `JobsController` and their tests change their type names only; a missed reference fails the build, and the 3.5 tests must pass unchanged in behaviour.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (owned collections, concurrency tokens), SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0.
- NSwag 14, Angular 22, TypeScript 6 (generated client and `error-messages.ts` only).

## 7. Questions for the BA/QA intern
- **Requirements:** the text of `job.cannot_be_deleted`: "This job can't be deleted anymore." (the card has "any more"); to confirm.
- **Acceptance criteria:** DELETE takes no version (card, Open 1; decision D2); the card #307 should drop its stale-version delete tests and `?version=N`.
- **Testing:** `job.cannot_be_deleted` can't be produced by any Job until Epic 4 (risk 1); is the mapping test enough for now?
- **Future considerations:** OQ-50 (does a Draft whose link was generated still allow deleting) only matters from Epic 4.

## 8. Estimate
3.5 hours.

- failing tests and stubs (Domain, validator, handlers, Infrastructure, API) – 1 h;
- Domain and Application, with `JobRule` and the rename to `JobChange` – 1 h;
- repository, actions, DTOs, `openapi.json`, client, text and client fixtures – 0.5 h;
- checks, code review and review, fixes – 1 h.

## 9. Progress
- **2026-11-30, done** as in section 4, in two stacked PRs instead of three commits in one (decision 9):
  - PR 1 (`task/delete-edit-api-#307`, into `feature/3.6-delete-edit-job`): this note (`4828c33`); the Domain, the shared Application parts and the persistence (`834608c`): `Job.Update`, `GuardDelete`, `JobRule`, `JobRules.IsLocked` and `CanBeDeleted`, `ValidateEdit`, `JobRuleErrors`, the `JobChange` rename, `JobRepository.Remove` and the three read flags, the text of `job.cannot_be_deleted`. About +1,190 / −125 lines.
  - PR 2 (`task/delete-edit-api-endpoints-#307`, on PR 1): the `UpdateJob` and `DeleteJob` handlers, `PUT` and `DELETE /api/jobs/{id}`, the three fields in `JobResponse`, `openapi.json`, the client and its spec fixtures, `.claude/rules/server.md` and this section. About +1,100 / −20 lines, plus about 420 generated.
  - Built with `bmad-build` (spec `_bmad-output/implementation-artifacts/spec-3-6-t1-edit-and-delete-job-endpoints.md`), tests first: with the stubs only the new tests failed, then all passed.
- **Choices this note left open, made in the build:** `JobRuleErrors` is public, so the mapping of `CannotBeDeleted` (no Job reaches it before Epic 4) is tested; the three new fields come after `Version`; `Job.Update` checks its values before the status, as `Cancel`.
- **Changed after review** (build review and `bmad-review`):
  - **One lock rule:** `JobRules.IsLocked(status)` (every status but Active) is the only place that decides a Job is locked; the Visit guards, `Update` and `GuardDelete` use it, and `CanBeDeleted` is `!IsLocked` until Epics 4–5. Each guard keeps its code. `JobLockTests` checks every `JobStatus` against every guard. `Cancel` keeps its own check (Canceled there is "already canceled").
  - **Read back:** a Job deleted on another device right after a save is not found (`404`), not an `InvalidOperationException` (`500`); this changes 3.5-T1b decision E1 for cancel and move to Active too.
  - **Errors on `id`:** `JobChangeStatus.Invalid` and the `PUT` remarks say an error on `id` is the Job's state (the client reloads), not a field to fix.
  - **The two "has" flags:** a TODO in `JobRepository.GetAsync` and a `deferred-work.md` entry for Epics 4–6.
  - **New tests:** races through a wrapped repository (a Visit added before an edit's save → `409`; a Visit added or edited before a delete's save → `409`; a delete right after an edit's save → `404`), a `PUT` with a `null` body → `400`, a `PUT` without `address` clears it.
  - Two `ErrorCodes` summaries name the edit and the delete.
- **Accepted, not changed:** two deletes, or an edit and a delete, racing on one Job answer `409`, not `404` (Reload then shows not found); an edit that changes nothing still raises `version` (the Edit sheet sends nothing without changes); a delete takes no version (decision D2, risk 8).
- **Tests:** server Domain 437, Application 693, Infrastructure 336 (1 skipped), Api 579 (9 skipped), Architecture 18, 0 failed. Client format, lint and build pass; `npm test` has 21 failures from commit `43d381b` (the 3.5-T2b stubs with their failing tests) on the base branch, none from this task; merging `feature/3.4-the-job-screen` (PR #312) fixes them.
- **Actual:** about 2 h 15 min (2026-11-30, 10:28–12:41), including both reviews and the PR split; the estimate was 3.5 h.


## 10. Update: merged with Story 4.1 (2026-12-01)
The delete guard now knows the Estimate. This changes risks 1 and 5, section 7 (Testing) and decision C1:
- **`JobRules.CanBeDeleted(status, estimateStatus)`** (the Estimate status is a required argument, `null` when the Job has none): an Active Job can be deleted when it has no Estimate or its Estimate is a Draft. An Approved, a Not approved or a Canceled Estimate keeps the Job: `canBeDeleted` is `false` and `DELETE` answers `400 job.cannot_be_deleted` on `id`. `Job.CanBeDeleted` and `GuardDelete` use it.
- **`hasDraftDocuments`** is `true` when the Job has a Draft Estimate; it comes from the Estimate query of `JobRepository.GetAsync`. `hasExpenses` stays `false` until Epic 6, and the Invoice joins `hasDraftDocuments` in Epic 5.
- **The delete removes the Draft Estimate** with its Line items in the same save: `JobRepository.Remove` removes the loaded Estimate on purpose, because its foreign key to the Job stays `Restrict` (a raw `DELETE` of a Job with an Estimate is still refused by the database). The Provider's last Estimate number is not lowered, so the number is not used again.
- **Risk 1 is closed:** `job.cannot_be_deleted` now has a real case, tested in the repository (an Estimate set to Approved or Not approved through SQL, because nothing in the Domain sets them before Story 4.6) and through the API.
- **Open for Story 4.6:** an Estimate answered between the load and the save of a delete. Check that its `Version` is a concurrency token of the delete, and add a Domain test of `GuardDelete` with an Approved Estimate once the Domain can set it. Whether an Approved Estimate should block the delete is a BA question (see the 4.1-T1 note, section 7).
