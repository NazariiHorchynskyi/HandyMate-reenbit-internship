# Design Note: 3.5-T1a. Tests: Job statuses, Cancel Job and Move to Active
**Task:** [3.5-T1a Tests: Job statuses, Cancel Job and Move to Active](https://github.com/Reenbit/camp-2026-mmartsinko/issues/236) (Story 3.5: "Job statuses: Active, Completed, Canceled")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-26

## 1. What this touches
**Server only, tests first.** The stubs and failing tests for 3.5-T1b ([#237](https://github.com/Reenbit/camp-2026-mmartsinko/issues/237)): `JobStatus` (Active, Completed, Canceled), `CanceledOn` and `PaidOn` on `Job`, `Job.Cancel`, `Job.MoveToActive`, `Job.Complete`, the cancel and move-to-active commands and handlers, `POST /api/jobs/{id}/cancel` and `/move-to-active`, and the `job.locked` rule on the Visit endpoints. New methods throw `NotImplementedException`, new actions return `501`; 3.5-T1b writes the bodies, the migration, `openapi.json`, the client and the texts.

The branch starts from `feature/3.3-visits-on-a-job`, which holds both dependencies: 3.1-T1b ([#212](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212)) and 3.3-T1b ([#224](https://github.com/Reenbit/camp-2026-mmartsinko/issues/224)).

**Not in this task:** Estimate and Invoice following the Job (Epics 4, 5, 8; Epic 8 also calls `Job.Complete`), Delete and Edit (3.6), the Jobs tabs (3.7), the screens (3.5-T2).

## 2. Data flow
1. The client sends `POST .../cancel` or `.../move-to-active` with `{ version }`; the Provider comes from the token.
2. For cancel, the handler works out today in the Provider's time zone.
3. The handler loads the Job (tracked, isolated by Provider): missing or another Provider's → `404`; `version` ≠ `Job.Version` → `409`.
4. The Job applies `Cancel(today)` (`CanceledOn` = today) or `MoveToActive()` (`CanceledOn` cleared). A refused change throws `JobStatusRuleException` → `400` with its code. `Job.Version` + 1; Visits are untouched.
5. One save; a lost race → `409`. The answer is `200` with the Job (`status`, `canceledOn`, `paidOn`, `version`); nothing is sent to the Customer.
6. On the Visit endpoints the order is: validation, not found, stale `PUT` version, then the Job rules with `job.locked` first (`400`).
7. Epic 8 calls `Job.Complete(paidOn)` directly: Active → Completed, `PaidOn` recorded, `Job.Version` + 1.

## 3. Alternatives

### A. Order of `job.locked`
- **A1: first**, before `visit.past_locked`, `job.too_many_visits`, `job.visits_required`. Pro: a Canceled Job is the more serious state. Con: smaller problems are not reported.
- **A2: after the other rules.** Con: the answer depends on the Visits.

### B. How the Domain reports the new rules
- **B1: `JobStatusRuleException` + `JobStatusRule` for status changes, `VisitRule.JobLocked` for Visit methods.** Pro: follows `VisitRuleException`; Visit handlers only get one more case. Con: one new type.
- **B2: one `JobStatusRuleException` for all.** Con: Visit handlers must catch two exceptions.
- **B3: `InvalidOperationException`.** Con: rules can't be told apart; Customer and catalog rules sit in validators, which does not fit a status change.

### C. What `Complete(paidOn)` refuses
- **C1: one `JobStatusRule.NotActive` for Canceled and Completed; `paidOn` = `default` is an `ArgumentException`.** Pro: no endpoint, so no public code; Epic 8 knows the date's source. Con: a future date is accepted.
- **C2: `CompletedLocked` and a new `CanceledLocked`.** Con: two values no screen reaches.

### D. Stale version or Job state first
- **D1: stale `version` first (409).** Pro: as `UpdateVisit`; after a payment `Job.Version` is higher, so an old screen gets 409, reloads, and sees the Completed Job.
- **D2: Job rule first.** Con: differs from the Visit handlers.

### E. `field` of the new `job.*` errors
- **E1: the route parameter name** (`id` on status actions, `jobId` on Visit actions). Pro: neutral, there is no form field.
- **E2: no field.** Con: `JobError.Field` is not nullable.

### F. Test of "today in the Provider's time zone" for `Cancel`
- **F1: handler test with a fixed `TimeProvider` and a zone whose date differs from UTC.** Pro: `Cancel` gets a ready date, only the handler can get it wrong.
- **F2: through the API.** Con: slower, less precise.

### G. Test that nothing sets Completed by hand
- **G1: architecture test: no request DTO or command has a `JobStatus` member.** Pro: no upkeep, like `NoCustomerDeleteTests`. Con: misses a route such as `.../complete`.
- **G2: no test.** Con: unguarded.

### H. EF mapping in the stubs
- **H1: `JobConfiguration` ignores `CanceledOn` and `PaidOn` until 3.5-T1b.** Pro: existing Job tests stay green.
- **H2: no change.** Con: columns are missing, so every database Job test fails.

## 4. Chosen approach and why

1. **`Job.Version` + 1 on `Cancel`, `MoveToActive`, `Complete`.** **Reason:** both endpoints take a `version`, and a payment makes an open screen stale.
2. **A1.** **Reason:** a Canceled Job is the more serious state (developer's decision).
3. **`CHECK` on `Jobs.Status` (Active, Completed, Canceled) and a migration test that the database refuses any other value.** **Reason:** a guarantee of the database; the first `CHECK` in the project.
4. **`CanceledOn` cleared on `MoveToActive`.** **Reason:** `epic-3-context.md` says so; the date shows only on a Canceled row (3.7).
5. **API test: cancel on a Canceled Job → `400 job.already_canceled`; "no email" via the existing `RecordingEmailSender` (`Sent` empty).** **Reason:** the rule is otherwise only in the Domain.

Proposed, to be agreed:

6. **B1, C1, D1, E1, F1, G1, H1.** **Reason:** B1 follows the one precedent; C1 leaves date rules to Epic 8; D1 follows `UpdateVisit`; E1 is neutral; F1 tests where the error can occur; G1 needs no upkeep; H1 keeps existing tests green.
7. **One PR** (about 900 lines) from a branch cut from `feature/3.3-visits-on-a-job`; the target branch is for the developer to confirm.

### 4.1 Contract (3.5-T1b keeps it)
- **Domain:** `JobStatus`; `Job.CanceledOn`, `Job.PaidOn` (`DateOnly?`); `Cancel(DateOnly today)`, `MoveToActive()`, `Complete(DateOnly paidOn)`; `JobStatusRuleException`, `JobStatusRule { CompletedLocked, AlreadyCanceled, NotCanceled, NotActive }`; `VisitRule.JobLocked` thrown first by `AddVisit`, `UpdateVisit`, `RemoveVisit`.
- **Application:** `CancelJob/`, `MoveToActive/` commands (`JobId`, `Version`) and handlers; `JobStatusChangeResult` (Changed, Invalid, NotFound, ChangedElsewhere); `JobDetails.CanceledOn`, `PaidOn`; codes `job.completed_locked`, `job.already_canceled`, `job.not_canceled`, `job.locked`.
- **Infrastructure:** the `Ignore` lines (H1). **Api:** two `501` actions, their requests (`version`), `JobResponse.CanceledOn`, `PaidOn`, the four codes in `ErrorCodes`.

### 4.2 Error codes
| Case | Answer |
|---|---|
| cancel a Completed Job / a Canceled Job | `400 job.completed_locked` / `job.already_canceled` on `id` |
| move an Active or Completed Job to Active | `400 job.not_canceled` on `id` |
| add, edit, delete a Visit of a Completed or Canceled Job | `400 job.locked` on `jobId` |
| unknown or other Provider's Job | `404 resource.not_found` |
| stale `version`; a lost save | `409 resource.changed_elsewhere` |

### 4.3 Tests
- **Domain:** a new Job is Active with no dates; `Cancel` (date set, `Version` + 1; Completed and Canceled refused); `MoveToActive` (date cleared, `Version` + 1; Active and Completed refused); `Complete` (`PaidOn`, `Version` + 1; Canceled and Completed refused; `default` date refused); Visits unchanged; Visit add, edit, remove throw `JobLocked`, also for the only Visit, a Visit that is over, or 5 Visits.
- **Handlers:** load once, save once; stale version, lost save, unknown or another Provider's Job; refused rule saves nothing; `CanceledOn` in the Provider's zone; Visit handlers answer `job.locked` ahead of the other rules.
- **Migration and repository:** `CanceledOn`, `PaidOn` nullable `date`; `Status` accepts the three values, refuses any other; existing rows stay Active; round trip.
- **Api:** cancel `200` (`Canceled`, `canceledOn`, `version` + 1); move-to-active `200` (`Active`, `canceledOn` null); `409` on both; the three `400`s; `GET` returns the three fields; Visit `POST`, `PUT`, `DELETE` on Completed and Canceled → `job.locked`; no email; Provider B `404`; no token `401`. A Completed Job is made through the factory's database and `Job.Complete`.
- **Architecture:** G1; the existing ones still pass.

Already passing: the 401 theory, the new-Job-is-Active test, the architecture tests. The rest fails.

## 5. Risks and impact
1. **CI red by design** until 3.5-T1b; the branch must not reach a long-lived branch alone.
2. **H1 forgotten:** every database Job test fails on a missing column. 3.5-T1b removes the lines.
3. **Contract drift** breaks the tests; section 4.1 is the contract.
4. **Completed Job in API tests** depends on `Job.Complete`, so those tests fail until it is written.
5. **`Job.Version` on status changes** is in neither #236 nor #237; a Job edit open elsewhere gets `409`, which is intended.
6. **The `CHECK`:** a status added in a later epic needs a new migration.
7. **Epic 8 calls `Complete` directly** and must handle `JobStatusRuleException` (canceled a moment before the payment).
8. **Wire format:** shipped tests use `Active`; new tests expect `Canceled`, `Completed`; #236 writes lower case.
9. **Time zone test:** the instant is fixed, away from a daylight saving change.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14, SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0.

## 7. Questions for the BA/QA intern
- **Requirements:** what do the Customer's old Estimate and Invoice links show after Move to Active (Epics 4–5)? Not needed here.
- **Acceptance criteria:** cancel on a Canceled Job is `400 job.already_canceled`, not a quiet success. Confirm.
- **Acceptance criteria:** may a payment date be in the future or long ago (a cash payment recorded late)? Epic 8 decides; this task accepts any real date.
- **Testing:** is the lower case `canceled` in #236 only shorthand for `Canceled`?
- **Future considerations:** #236 and #237 should mention `Version` + 1, the `CHECK` and `job.locked` first; #236's text says T1b and should say T1a.

## 8. Estimate
4 hours: design note 0.5 h; stubs 0.75 h; Domain tests 0.5 h; handler tests 0.75 h; migration and repository tests 0.5 h; API and architecture tests 0.75 h; checks 0.25 h.
