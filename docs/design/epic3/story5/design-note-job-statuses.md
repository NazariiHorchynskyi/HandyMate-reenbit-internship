# Design Note: 3.5-T1b. Job statuses, Cancel Job and Move to Active
**Task:** [3.5-T1b Add Job statuses, Cancel Job and Move to Active](https://github.com/Reenbit/camp-2026-mmartsinko/issues/237) (Story 3.5: "Job statuses: Active, Completed, Canceled")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-26

## 1. What this touches
**Server and the generated client; no screens.** The code half of 3.5-T1a ([#236](https://github.com/Reenbit/camp-2026-mmartsinko/issues/236), Design Note `design-note-job-statuses-tests.md`). Its tests and section 4.1 are the contract and are not changed. This task writes the bodies of `Job.Cancel`, `Job.MoveToActive`, `Job.Complete`, the `job.locked` check in the three Visit methods, the two handlers, the `AddJobStatuses` migration with the first `CHECK` in the project, the two `POST` actions, `openapi.json`, the regenerated client and the texts of the four new codes in `error-messages.ts`.

The branch `task/job-statuses-#237` starts from `task/job-statuses-api-and-infrastructure-tests` (3.5-T1a part 2, PR #289); its last commit `302667b` is also in `feature/3.5-job-statuses`, where #289 is already merged.

**Not in this task:** Estimate and Invoice following the Job (Epics 4, 5), the payment that calls `Job.Complete` (Epic 8), the screens (3.5-T2c), the Jobs tabs (3.7).

## 2. Data flow
1. The client sends `POST /api/jobs/{id}/cancel` or `/move-to-active` with `{ version }`; a body without `version` or with it as text is `400 validation.failed` without field errors (model binding, as `PUT` Visit).
2. Cancel only: the handler reads the signed-in Provider and works out today in its saved time zone (`JobRules.TodayIn`, as 3.1-T1b and 3.3-T1b).
3. The handler loads the Job tracked through the isolation filter: missing or another Provider's → `NotFound` (`404`); `version` ≠ `Job.Version` → `ChangedElsewhere` (`409`).
4. The Job applies `Cancel(today)` or `MoveToActive()`. A refused change throws `JobStatusRuleException`; the handler maps its rule to a `JobError` on `id` → `Invalid` (`400`), nothing saved.
5. One save. The raised `Job.Version` is the concurrency token, so a lost race → `ChangedElsewhere` (`409`). The Job is read back with `GetAsync` → `Changed` → `200` with the whole `JobResponse` and `Cache-Control: no-store`. Nothing is sent to the Customer.
6. Visit endpoints: the handlers keep their order (validation, not found, stale `PUT` version); the Domain methods throw `VisitRule.JobLocked` before any other rule, and `VisitRuleErrors` maps it to `job.locked` on `jobId`.
7. Epic 8 later calls `Job.Complete(paidOn)` directly.

## 3. Alternatives

### A. Where `job.locked` is checked
#### Option A1: first line of `AddVisit`, `UpdateVisit`, `RemoveVisit` in the Domain
- **Pros:**
  - The handlers' order (validation, not found, stale version) stays as it is; only `VisitRuleErrors` gets one case.
  - A locked Job is protected wherever the methods are called.
- **Cons:**
  - None found.
#### Option A2: a status check in each Visit handler
- **Cons:**
  - Three copies; the Domain tests (`JobLockedVisitTests`) need the Domain to throw anyway.

### B. How the status `CHECK` is declared
#### Option B1: `ToTable("Jobs", table => table.HasCheckConstraint("CK_Jobs_Status", ...))` with the SQL built from `Enum.GetNames<JobStatus>()`
- **Pros:**
  - EF Core keeps it in the model snapshot, so the migration and `HasPendingModelChanges` see it.
  - A new `JobStatus` value changes the model, so the pending-changes test fails until a migration updates the `CHECK` (design note 3.5-T1a, risk 6).
- **Cons:**
  - The SQL text depends on the enum order; reordering the enum also needs a migration.
#### Option B2: the same with a literal `"[Status] IN (N'Active', N'Completed', N'Canceled')"`
- **Pros:**
  - The SQL is plain to read.
- **Cons:**
  - A new status can be added to the enum without anything failing, until a save hits the `CHECK` at run time.
#### Option B3: `migrationBuilder.Sql(...)` only in the migration
- **Cons:**
  - The snapshot doesn't know it; a later model rebuild can drop it silently.

### C. Where the field names `id` and `jobId` live
#### Option C1: constants beside the mappings: `JobStatusRuleErrors` (new, internal, like `VisitRuleErrors`) with `IdField = "id"`, and `VisitValidator.JobIdField = "jobId"` next to `VisitIdField`
- **Pros:**
  - Same pattern as 3.3; one place each.
- **Cons:**
  - One new small file.
#### Option C2: literals in the handlers
- **Cons:**
  - Repeated strings across two handlers.

### D. Guard on `Cancel(default)`
#### Option D1: `ArgumentException`, as `Complete(default)`
- **Pros:**
  - Same rule for both dates; a bug can't store `0001-01-01`.
- **Cons:**
  - Not pinned by a test (3.5-T1a left it open).
#### Option D2: no guard
- **Cons:**
  - The two status methods behave differently.

In both `Cancel` and `Complete` the date guard runs before the status rule (an argument check first, as everywhere in `Job`).

### E. Read back after the save returns null
#### Option E1: `InvalidOperationException`, as `CreateJobCommandHandler`
- **Pros:**
  - Same as the precedent; it can only be a bug.
#### Option E2: `NotFound`
- **Cons:**
  - Hides a bug as a normal answer after a successful save.

## 4. Chosen approach and why

1. **Domain bodies.** `Cancel(today)`: date guard (D1); Completed → `CompletedLocked`, Canceled → `AlreadyCanceled`; else `Status = Canceled`, `CanceledOn = today`, `Version++`. `MoveToActive()`: not Canceled → `NotCanceled`; else `Status = Active`, `CanceledOn = null`, `Version++`. `Complete(paidOn)`: `default` → `ArgumentException`; not Active → `NotActive`; else `Status = Completed`, `PaidOn = paidOn`, `Version++`. Visits untouched.  
   **Reason:** design note 3.5-T1a, sections 4.1 and 4.2, and its tests.
2. **A1, `job.locked` first in the Domain.**  
   **Reason:** no change to the handlers' order, which already matches 3.5-T1a data flow point 6.
3. **Handlers.** Cancel: provider and today, load, version, rule, save, read back. Move to Active: load, version, rule, save, read back (no clock, as its constructor in the contract). `JobStatusRule.NotActive` has no code and throws `InvalidOperationException` in the mapping (no endpoint reaches it).  
   **Reason:** the order of `UpdateVisitCommandHandler`; the constructors are fixed by the contract.
4. **B1 for the `CHECK`.** The migration `AddJobStatuses` is generated by `dotnet ef migrations add`: two nullable `date` columns and `CK_Jobs_Status`; `Down` drops the `CHECK` and both columns. Existing rows stay Active (columns nullable, every stored status is Active). The two `Ignore` lines and the `null, null` in `JobRepository.GetAsync` are replaced by the real mapping.  
   **Reason:** the snapshot keeps the `CHECK`, and a new status can't slip past it.
5. **C1, D1, E1.**  
   **Reason:** follow the 3.3 patterns; a small guard for a bad date.
6. **Actions:** `no-store`, then `Changed` → `200 JobResponse`, `Invalid` → `400 validation.failed`, `NotFound` → `404`, `ChangedElsewhere` → `409`, as the Visit actions.  
   **Reason:** same mapping as 3.3-T1b.
7. **Wire format: `Canceled`, `Completed`** (the enum names, as `Active` today).  
   **Reason:** the 3.5-T1a tests expect them (its risk 8).
8. **Client:** `openapi.json` rewritten by the build, `npm run api:generate`, and the four texts the card #237 proposes in `error-messages.ts` (see section 7):
   - `job.completed_locked`: "This job is completed and can't be changed."
   - `job.already_canceled`: "This job is already canceled."
   - `job.not_canceled`: "This job isn't canceled."
   - `job.locked`: "This job can't be changed now."  
   **Reason:** the map is a `Record<ApiProblemDetailsCode, string>`, so all four are required to compile; the card's texts are a fallback, because the screen reloads on these codes.
9. **Two commits, two stacked PRs.** Measured on 3.3-T1b, the migration Designer is about 640 lines on its own; the whole task is about 1,200 lines, over the 1,000 limit. PR 1, into `feature/3.5-job-statuses` (#289 is already merged there): this note, Domain and Application (about 300 lines). PR 2, stacked on PR 1: Infrastructure, Api, `openapi.json`, the client and the texts (about 950 lines, most of it the generated Designer and client).  
   **Reason:** each commit stands on its own and each PR stays under the limit; PR 1 alone keeps the database and API tests red, as 3.5-T1a did.

## 5. Risks and impact
1. **A Visit `PUT` racing a cancel** (3.5-T1a triage row 22): `UpdateVisit` doesn't raise `Job.Version`, so an edit loaded before a cancel can still save on a Canceled Job. Out of scope (changes the 3.3 contract); recorded in `deferred-work.md`.
2. **The `CHECK` on existing data:** if any row had another status, the migration would fail on deploy. Only `Active` was ever written; low.
3. **Epic 8** must catch `JobStatusRuleException(NotActive)` (a Job canceled just before the payment).
4. **Old open screens** get `409` after a status change on another device (`Job.Version` + 1), by design.
5. **Time zone:** today is the Provider's saved zone; around midnight the server's day is the final one (as 3.1-T1b).
6. **Known Windows failures** not from this task: the `Europe/Kyiv` theory and `ProvidersControllerTests.Each_Provider_reads_its_own_profile` (3.5-T1a spec); left as they are.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14, SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0.
- NSwag 14, Angular 22, TypeScript 6.

## 7. Questions for the BA/QA intern
- **Requirements:** the four error texts in section 4, decision 8, are the ones the card #237 proposes; to confirm with the BA.
- **Acceptance criteria:** `job.not_canceled` covers both an Active and a Completed Job with one text; is one text enough, or does a Completed Job need its own?
- **Future considerations:** sources are the card #237, the 3.5-T1a note and its spec; #237 should mention `Version` + 1, the `CHECK` and `job.locked` first.

## 8. Estimate
4 hours, compared with 3.3-T1b (Visit endpoints, the same kind of task: Domain bodies, handlers, a migration, endpoints, client texts), estimated at 4 h.

- design note – 0.5 h;
- Domain bodies and `job.locked` – 0.5 h;
- two handlers and the mappings – 0.5 h;
- migration with the `CHECK`, mapping – 0.5 h;
- two actions, `openapi.json`, client and texts – 0.5 h;
- checks, code review and review, fixes – 1.5 h.

## 9. Progress
- **2026-11-26, done** as in section 4, on `task/job-statuses-#237` (from `task/job-statuses-api-and-infrastructure-tests`, whose last commit is in `feature/3.5-job-statuses`):
  - this note (`052e53d`): before the commit the card #237 was compared with it (no new scope, no conflict with the 3.5-T1a contract) and its four texts replaced mine;
  - Domain and Application (`f2647ad`): the bodies of `Cancel`, `MoveToActive`, `Complete`, `job.locked` first in the three Visit methods, the two handlers, `JobStatusRuleErrors`, `JobStatusChange`;
  - Infrastructure, Api and client (`c0fbebc`): the `AddJobStatuses` migration with `CK_Jobs_Status`, the real mapping of `CanceledOn` and `PaidOn`, the two actions, `job.locked` in the remarks of the three Visit actions, `openapi.json`, the regenerated client and the four texts.
- **Tests:** all the 3.5-T1a tests pass, none changed; server Domain 399, Application 656, Infrastructure 328 (1 skipped), Api 549 (9 skipped), Architecture 18, 0 failed. Client 2098 passed; the same 29 `new-job-page` and `provider-shell` tests fail on a clean checkout of `052e53d` too, not from this task.
- **Changed during review:** `job.locked` added to the Visit action remarks (the OpenAPI text said `visit.past_locked` came first); two comments made true (`error-messages.ts`, the `CHECK` on a renamed status).
- **Deferred** (`deferred-work.md`): the Visit `PUT` racing a cancel (risk 1, with a fix that keeps the 3.3 contract); a `Cancel(default)` test and the stale "until 3.5-T1b" summaries in the 3.5-T1a tests, for their author.
- **PR size:** PR 1 into `feature/3.5-job-statuses`: this note and Domain and Application, about +340 lines; PR 2 stacked on PR 1: Infrastructure, Api and client, about +950 lines (the migration Designer about 640, the client about 210).
- **Actual:** about 30 min (2026-11-26, 19:29–19:58), including both reviews and the two stops; the estimate was 4 h.
