# Design Note: 3.3-T1a. Tests: endpoints to add, edit and delete a Visit on a Job
**Task:** [3.3-T1a Tests: endpoints to add, edit and delete a Visit on a Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/223) (Story 3.3: "Visits on a Job")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-25

## 1. What this touches
**Server only, tests first.** The stubs and failing tests for 3.3-T1b ([#224](https://github.com/Reenbit/camp-2026-mmartsinko/issues/224)): `POST /api/jobs/{jobId}/visits`, `PUT` and `DELETE .../visits/{visitId}`, and a `Version` on each Visit. Every new method throws `NotImplementedException`, every new action returns `501`; 3.3-T1b writes the bodies, the EF mapping, the migration, `openapi.json` and the client.

The branch starts from `feature/3.1-add-job-and-new-job-form` and needs only the 3.1-T1a stubs, not the implementation of 3.1-T1b ([#212](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212)). Issue #223 was updated on 25 Nov 2026 (only today or a later date; a past Visit is view only); #224 and #207 still say a past date is allowed. This note follows #223 and Story 3.3 in `epics.md`.

**Not in this task:** the Visits screens (3.3-T2, T3), the overlap warning (client), locking Visits of a Completed or Canceled Job (3.5-T1b), the day (overlap) query (see section 7).

## 2. Data flow
1. The client sends `POST` with `{ date, startTime, endTime, purpose }`, `PUT` with the same fields and the `version` it read, or `DELETE` with no body. The Provider comes only from the token.
2. The handler reads the Provider's time zone and works out today's date there.
3. For add and update, `VisitValidator` returns every field error at once (`400 validation.failed`), including a date before today, before the Job is loaded.
4. The handler loads the Job with its Visits (tracked, isolated by Provider). A missing Job, another Provider's Job, or a Visit that is not this Job's is `404 resource.not_found`. A stale `version` on update is `409 resource.changed_elsewhere`.
5. The Job applies the change given today's date: `AddVisit` (a 6th Visit refused), `UpdateVisit` and `RemoveVisit` (a Visit dated before today refused; the only Visit can't be removed). A refused rule is `400`. Add and remove raise `Job.Version`; update raises only the Visit's `Version`.
6. One `SaveChangesAsync`; if another save won the race, `409 resource.changed_elsewhere`.
7. Answers: `201` with the Visit, `200` with the Visit, `204` for delete. `GET /api/jobs/{id}` returns each Visit with its `version`, sorted by date, start time, id. Times are Provider-local, no time zone: `08:00` is returned as `08:00:00`.

## 3. Alternatives

### A. Where the Visit field rules live
#### Option A1: a new `VisitValidator`, reused by `JobValidator` for each Visit
- **Pros:**
  - One implementation for create, add and update, as #223 asks.
- **Cons:**
  - `JobValidator` needs `today` to reuse it; that change is blocked now (see decision 2), so it comes with the implementation.
#### Option A2: call `JobValidator` with a one-Visit Job
- **Cons:**
  - Needs a fake Customer and description; a Job error could leak into a Visit answer.

### B. Where the past-date rules are checked
#### Option B1: validator checks a new date, Domain checks an existing Visit, both given `today`
- **Pros:**
  - Matches how #223 lists them; Domain tests need no clock.
- **Cons:**
  - `today` is passed to the Domain methods and the validator.
#### Option B2: only in the handler
- **Cons:**
  - The Domain would not guard it; not what #223 lists.

### C. The 5-Visit limit with two devices
#### Option C1: add and remove raise `Job.Version`
- **Pros:**
  - The Job row changes in the insert's transaction, so a second device gets `409`, not a 6th Visit.
- **Cons:**
  - A Job edit open on another device gets `409` after an add or delete.
#### Option C2: only `Visit.Version` changes
- **Cons:**
  - Two concurrent adds can reach 6 Visits.

### D. How the Domain reports a broken rule
#### Option D1: a new `VisitRuleException` with a `VisitRule` (`TooManyVisits`, `VisitsRequired`, `PastLocked`)
- **Pros:**
  - Tests tell the three rules apart; codes stay in Application.
- **Cons:**
  - One new Domain type.
#### Option D2: `InvalidOperationException` for all
- **Cons:**
  - Tests can't tell which rule broke.

## 4. Chosen approach and why
1. **A1, B1, D1.** **Reason:** as #223 lists the rules (date rule under Validator, lock under Domain, shared with create).
2. **Past dates:** a new date before today is `400 visit.date_in_past` on add and update; changing or deleting a Visit dated before today is `400 visit.past_locked`. The date is compared as a day, so a Visit dated today stays editable after its time (agreed with the developer on 25 Nov 2026). #223 also wants the same rule on `POST /api/jobs` with one test; that needs `today` in `JobValidator` and in `CreateJobCommandHandler` (3.1 stubs and tests), which are blocked now, so the rule and its test are added in the implementation task (3.3-T1b).
3. **C1:** add and remove raise `Job.Version`, update only the Visit's. **Reason:** stops two devices adding a 6th Visit (agreed with the developer). The client reads the Job again after an add or delete.
4. **Answers as in #223**, with no Job version in them. Delete takes no version; an already deleted Visit is `404`; overlapping Visits are saved (Story 3.3: warning only).
5. **Order of checks:** validation, not found, stale `version`, then the Job rules.
6. **One migration test** in the style of `AddCustomersMigrationTests` (reads the migrated database, names no migration).
7. **Two PRs** (about 1,750 lines in all), as in 3.1-T1a. **PR 1** `task/visit-model-tests-#223` → `feature/3.1-add-job-and-new-job-form`: this note, Domain and Application stubs and tests (about 950 lines). **PR 2** `task/visit-api-tests-#223` → PR 1's branch: the Infrastructure and Api stubs, `AddVisitVersionMigrationTests`, `JobsControllerTests` and `ErrorCodesTests` (about 800 lines). **Reason:** Api and Infrastructure use the Application types, so they can't come first. 3.3-T1b branches from PR 2's branch.

### 4.1 Contract (3.3-T1b keeps it)
- **Domain:** `Visit.Version` (`int`, 0 for new); `VisitRuleException`, `VisitRule`; `Job.AddVisit(VisitInput)` returns the `Visit`; `Job.UpdateVisit(visitId, VisitInput, DateOnly today)`; `Job.RemoveVisit(visitId, DateOnly today)`; an unknown id throws `ArgumentException`.
- **Application:** `VisitValidator.Validate(VisitCardInput, DateOnly today)`; `AddVisit/`, `UpdateVisit/`, `DeleteVisit/` commands and handlers; `VisitChangeResult` (Saved, Invalid, NotFound, ChangedElsewhere) and `VisitDeleteResult`; `VisitDetails.Version`; `IJobRepository.FindAsync(jobId)` (tracked, with Visits); codes `visit.date_in_past`, `visit.past_locked`.
- **Infrastructure:** `JobRepository.FindAsync` stub.
- **Api:** three actions answering `501`; `AddVisitRequest`, `UpdateVisitRequest` (adds `version`); `VisitResponse.Version`; the two codes in `ErrorCodes`.

### 4.2 Error codes
| Case | Answer |
|---|---|
| empty Date, Start time, End time, Purpose | `400`: `visit.date_required`, `visit.start_time_required`, `visit.end_time_required`, `visit.purpose_required` |
| End not after start | `400`: `visit.end_not_after_start` on `endTime` |
| Purpose over 100, a line break; spaces only | `400`: `visit.purpose_too_long`, `visit.purpose_invalid`; `visit.purpose_required` |
| Date before today (today is valid) | `400`: `visit.date_in_past` on `date` |
| a 6th Visit; deleting the only Visit | `400`: `job.too_many_visits`, `job.visits_required` on `visits` |
| change or delete of a Visit dated before today | `400`: `visit.past_locked` on `visitId` |
| unknown or other Provider's Job; other Job's or deleted Visit | `404 resource.not_found` |
| stale `version`; a lost save | `409 resource.changed_elsewhere` |

### 4.3 Tests
- **Domain:** add (5th fine, 6th throws) raises `Job.Version`; update changes the fields, trims the purpose, raises the Visit's `Version` only, past Visit throws, today is fine; remove raises `Job.Version`, the only or a past Visit throws.
- **Validator** (one test each): empty Date, Start time, End time, Purpose; end equal to and before start; Purpose 100 valid, 101 too long, spaces only, a line break; date before today, today valid.
- **Handlers:** each calls the repository and saves once; stale `Version`, a lost save, unknown or another Provider's Job, another Job's Visit, 6th Visit, only Visit, past Visit; today comes from the Provider's time zone; an overlapping Visit is saved.
- **Migration:** `Visits.Version` is `int`, not null, default 0.
- **Api:** `POST` 201 (with `version` 0), 6th → 400, past date → 400; `PUT` 200 with `version` +1, stale → 409, past Visit → 400; `DELETE` 204, last Visit → 400, past Visit → 400, deleted Visit → 404; `GET` returns `version`, sorted; `08:00` → `08:00:00`; Job `version` +1 after add and delete, not after update; Provider B gets 404 on add, update, delete; no token → 401 on every action, no `[AllowAnonymous]`. A past Visit is made by moving the clock forward.

Already passing: the 401 theory and the unreadable-body case. Everything else fails.

## 5. Risks and impact
1. **3.1-T1b is not done:** `Job.Create` is a stub, so tests that build a Job fail for that reason too. Rebase and re-check after it merges.
2. **The past-date rule on `POST /api/jobs` is not covered here:** `Job.Create` and the 3.1 tests still accept a past Visit until 3.3-T1b adds `today` to `JobValidator` and `CreateJobCommandHandler` and the test #223 asks for. The 3.1 stubs and tests are not changed in this task.
3. **Contract drift** in 3.3-T1b breaks the tests; section 4.1 is the contract.
4. **CI red by design** until 3.3-T1b; the branch must not reach `feature/3.1-...` alone.
5. **Unfiltered Visits:** every handler loads the Job first; isolation tests cover it.
6. **The 6th-Visit race itself is untested;** tests prove only that add and remove raise `Job.Version`. For the same reason `409` on add and delete (a lost save) is checked only in the handlers, not through the API; `PUT` has the stale-version test. A repository test on SQL Server (two contexts, same Job) is left for 3.3-T1b.
7. **`Job.Version` on add and delete** is in neither #223 nor #224; #224 should mention it.
8. **Midnight:** a Visit dated yesterday locks at local midnight, so a form saved after midnight gets `visit.past_locked`.
9. **`openapi.json`** is not staged here; 3.3-T1b commits it.
10. **A stale form after midnight:** validation runs first, so a `PUT` that resends a Visit's own past date gets `visit.date_in_past` on `date`, not `visit.past_locked`. `visit.past_locked` is reached only when the body carries a new date from today on. Delete is not affected.
11. **Two rules on the only Visit:** when the only Visit is also dated before today, delete can answer `job.visits_required` or `visit.past_locked`. Both are `400`; the order is not fixed by the tests, so 3.3-T1b chooses.
12. **A missing `version` on `PUT` reads as 0,** as on Customer and Catalog item, so a client that omits it is not refused; a `version` sent as text is refused (tested). Not changed here.
13. **Left alone on purpose:** the Job status rule (3.5-T1b), a date such as 9999-12-31 (3.1 accepts it too), tests that move the clock by whole days near a daylight saving change (off by an hour only near midnight), and raw JSON text compared in the "saves nothing" tests (as in 3.1).

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14, SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0.

## 7. Questions for the BA/QA intern
- **Requirements:** #223 lists "the day query" in the stubs but says "the overlap query is in 3.3-T4". Is it part of this task? It is left out.
- **Acceptance criteria:** a Provider opens a Visit form yesterday evening and saves it after midnight, so the Visit's date is now in the past. The server checks the fields first, so the answer is `visit.date_in_past` on the date field ("the date is in the past"), not `visit.past_locked` ("this Visit is over and can't be changed"). `visit.past_locked` is reached only when a past Visit is sent with a new date from today on, which the normal form does not do. Which message should the Provider see: (a) the date error next to the date field, as built, or (b) the "Visit is over" message, which needs the lock checked before the fields? And what text does the client show for `visit.past_locked`, if it is rarely reached (risk 10)?
- **Acceptance criteria:** the lock compares days, not times, so a Visit dated today stays editable after its time. Confirm.
- **Future considerations:** the BA answered that a Visit past midnight (for example 10:00 PM to 1:00 AM) must be one Visit, not two. How it is stored and shown is not decided yet (an end earlier than the start meaning the next day, or an end date), and the answer, #223, Story 3.3 and the 3.1 tests still say the end must be later than the start. This task's tests keep the current rule (`visit.end_not_after_start`); the new rule and its tests are added in the implementation task (3.3-T1b), after the BA settles the details.
- **Future considerations:** #207 and #224 should be updated to the new past-date rules.
- **Requirements:** add and remove of a Visit raise `Job.Version` (so two devices can't add a 6th Visit). #224 does not say so and should.
- **Future considerations:** because of that, the client reads the Job again after an add or a delete (3.3-T3), or its next Job save gets `409`.

## 8. Estimate
3.25 hours: design note 0.5 h; stubs 0.75 h; Domain and validator tests 0.5 h; handler and migration tests 0.5 h; API tests 0.75 h; checks and PR 0.25 h.
