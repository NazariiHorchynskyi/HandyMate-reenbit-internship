# Design Note: 3.3-T1b. Add the endpoints to add, edit and delete a Visit on a Job
**Task:** [3.3-T1b Add the endpoints to add, edit and delete a Visit on a Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/224) (Story 3.3: "Visits on a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-25

## 1. What this touches
**Server only, plus the generated client and the error texts.** Makes the 3.3-T1a tests ([#223](https://github.com/Reenbit/camp-2026-mmartsinko/issues/223)) pass: `POST /api/jobs/{jobId}/visits`, `PUT` and `DELETE .../visits/{visitId}`, a `Version` on each Visit with its migration, and `version` on each Visit in the Job answer. The contract is section 4.1 of the 3.3-T1a note; this task writes the bodies behind it.

- **Domain:** `Job.AddVisit`, `Job.UpdateVisit`, `Job.RemoveVisit`; `Visit.Version`.
- **Application:** `VisitValidator`, the three handlers, `VisitDetails.Version`.
- **Infrastructure:** `JobRepository.FindAsync`, `Visits.Version` in `JobConfiguration`, migration `AddVisitVersion`.
- **Api:** the three actions in `JobsController`; `openapi.json`.
- **Client:** `api-client.ts` regenerated; in `error-messages.ts` the text for `visit.past_locked`, the agreed text for `visit.end_not_after_start`, and no `visit.duration_too_long`.
- **Removing the 23-hour limit of 3.1-T1b** (decision 8): `JobRules.MaxVisitHours`, the check in `JobValidator` and the guard in `Job.Create`, the code `visit.duration_too_long` (`JobErrorCodes`, `ErrorCodes`), and "at most 23 hours" in the doc comments.

**Builds on 3.1-T1b** ([#212](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212), PRs #274 and #275, merged into `feature/3.1-add-job-and-new-job-form` on 25 Nov 2026). It gives `Job.Create`, `JobRules` (with `TodayIn` and `VisitLength`), `JobValidator`, `JobRepository` (`Add`, `GetAsync`, `SaveChangesAsync`), `JobConfiguration`, migration `AddJobs` and the Job error texts. This branch takes it by merging `origin/feature/3.1-add-job-and-new-job-form` first; the 3.3-T1a stubs are replaced by the 3.1-T1b code where they overlap.

**A Visit can run past midnight** (BA decision, 25 Nov 2026, in `epics.md` FR22 and Story 3.3 and in the PRD on `main`): an end time earlier than the start time means the Visit ends the next day, and the card shows "(next day)". `visit.end_not_after_start` is now only for an end equal to the start, with the text "End time must be after the start." 3.1-T1b already built this into the shared rules (`JobRules.VisitLength`, `JobValidator`, `Job.Create`) and updated the 3.1-T1a tests (#211) in the same PR; it also added a limit of 23 hours (`visit.duration_too_long`), which this task removes (decision 8), and a `Position` on each Visit (the entered order, the tie-break of the sort). The 3.3-T1a tests on this branch still treat an earlier end as an error; this task updates them (decision A1). The past-date rule on `POST /api/jobs` (`visit.date_in_past`), which #223 asks for, is already done there with its test.

**Not in this task:** the Visits screens and the "(next day)" mark (3.3-T2, T3), the overlap query (3.3-T4; it must also compare a past-midnight Visit with the Visits of the next day), locking the Visits of a Completed or Canceled Job (3.5-T1b), Calendar, reminders, Visits set by a Customer.

## 2. Data flow
1. The client sends `POST` with `{ date, startTime, endTime, purpose }`, `PUT` with the same fields and the `version` it read, or `DELETE` with no body. The Provider comes only from the token.
2. The handler reads the Provider and works out the local date and time now in the Provider's time zone (`JobRules.NowIn`, next to `TodayIn`).
3. Add and update: `VisitValidator` returns every field error at once, before anything is loaded → `400 validation.failed`.
4. `JobRepository.FindAsync` loads the Job with its Visits, tracked, through the isolation filter. No Job (missing or another Provider's), or a Visit id not among its Visits → `404 resource.not_found`. Update: `version` ≠ the Visit's `Version` → `409 resource.changed_elsewhere`.
5. The Job applies the change: `AddVisit` (a 6th refused; the new Visit gets `Position` = highest + 1 and `Version` 0; `Job.Version` + 1), `UpdateVisit` (a locked Visit refused; fields replaced, purpose trimmed; `Visit.Version` + 1), `RemoveVisit` (a locked Visit or the only Visit refused; `Job.Version` + 1). A Visit is locked once both its day and its end have passed (decision D1): a same-day Visit at midnight after its day, a past-midnight Visit at its end time on the next day. `VisitRuleException` → `400 validation.failed` with its code.
6. One `SaveChangesAsync`, one transaction. Add and remove write `UPDATE Jobs ... WHERE Version = @read`, so if two devices add at once, one gets `409` and the 6th Visit is never saved. Update writes `UPDATE Visits ... WHERE Version = @read`.
7. Answers: `201` with the Visit and `Location` = the Job, `200` with the Visit, `204`. Times are Provider-local wall time, no time zone shift (`08:00` → `08:00:00`). `GET /api/jobs/{id}` returns each Visit with `version`, sorted by date, start time, `Position`.

## 3. Alternatives

### A. Visit field rules after 3.1-T1b's overnight rule
#### Option A1: `VisitValidator` uses the same per-Visit checks as `JobValidator` (one shared private method, field name with or without the `visits[i].` prefix), and the 3.3-T1a tests are updated to the past-midnight rule
- **Pros:**
  - One rule set for create, add and update, as #223 and #224 ask ("reuse the 3.1-T1b validator"); 11:00 PM to 1:00 AM can be added the same way it can be created.
- **Cons:**
  - Changes the 3.3-T1a tests that send an end before the start as an error; they send an end equal to the start instead: `VisitValidatorTests` (the end-before-start test becomes "11:00 PM to 1:00 AM is valid", the all-errors test 14:00–13:00), `AddVisitCommandHandlerTests` (9:00–8:00), `JobVisitTests` (the broken-value row with an end at 8:00), and the two broken-rules tests in `JobsControllerTests.Visits` (14:00–13:00).
#### Option A2: keep the 3.3-T1a rule (end later than start) for add and update
- **Cons:**
  - A Visit created as 11 PM–1 AM can't be saved again unchanged; two rules for one field.

### B. Where the past-date rule is guarded on add
#### Option B1: keep the 3.3-T1a contract: `AddVisit(VisitInput)` has no `today`; the validator refuses a past date
- **Pros:**
  - No contract or test change; the handler always validates first.
- **Cons:**
  - The Domain does not guard a past date on add, unlike `Job.Create`.
#### Option B2: `AddVisit(VisitInput, DateTime localNow)` throws for a Visit that is already over
- **Pros:**
  - The Domain guards the date as `Job.Create` does, whoever calls it; the same rule as the validator (E1) and the lock (D1).
- **Cons:**
  - Changes the contract and every `AddVisit` call in `JobVisitTests` (they pass a local time).

### C. Delete of a Visit that is both the only one and locked
#### Option C1: `visit.past_locked` first
- **Pros:**
  - It is about this Visit; the answer doesn't change if another Visit is added later.
#### Option C2: `job.visits_required` first
- **Cons:**
  - Says "add at least one visit" about a Visit that can't be touched anyway.

### D. When a past-midnight Visit locks (developer's decision, 25 Nov 2026: 11 PM yesterday to 1 AM today stays editable until 1 AM today)
#### Option D1: a Visit is locked once both its day and its end have passed (Provider-local date and time)
- **Pros:**
  - One rule for every Visit: a same-day Visit still locks at midnight after its day (as agreed in 3.3-T1a: a Visit dated today stays editable after its time); a past-midnight Visit locks at its end on the next day.
- **Cons:**
  - The Domain needs the local time, not only the date: `Job.UpdateVisit(visitId, visit, DateTime localNow)` and `Job.RemoveVisit(visitId, DateTime localNow)` instead of `DateOnly today`. A change to the 3.3-T1a contract and to the `UpdateVisit`/`RemoveVisit` calls in `JobVisitTests` (`Today` → a local time on that day).
#### Option D2: keep the day rule (locked at midnight)
- **Cons:**
  - Against the developer's decision: a Visit still going on can't be changed.
#### Option D3: every Visit locks at its end time
- **Cons:**
  - Changes the agreed rule for same-day Visits; a Visit can't be fixed right after it ends.

### E. Saving a past-midnight Visit after midnight (its date is now yesterday)
Editing the 11 PM–1 AM Visit at 12:30 AM resends its own date, which is before today, so the day rule of the validator answers `visit.date_in_past`.
#### Option E1: the validator refuses a Visit that would already be locked (the D1 rule on the values sent), instead of any date before today
- **Pros:**
  - No load before validation; one function for the lock and the date check (`JobRules.IsVisitLocked(date, startTime, endTime, localNow)`). For every Visit except one from yesterday that runs past midnight and hasn't ended, the answer is the same as the day rule.
- **Cons:**
  - `VisitValidator.Validate(visit, DateTime localNow)` instead of `DateOnly today` (another contract change; `VisitValidatorTests` pass a local time). On add too, such a Visit from yesterday can be added until its end; the date picker doesn't offer yesterday, so only the API allows it.
#### Option E2: the update handler loads the Visit first and accepts its own stored date while it is not locked
- **Cons:**
  - Breaks "validation before load" (an `UpdateVisitCommandHandlerTests` test checks it) and adds a second path for the date.

## 4. Chosen approach and why
1. **A1.** **Reason:** the issue asks to reuse the 3.1-T1b rules, and the past-midnight rule is a BA decision of 25 Nov 2026 (FR22, Story 3.3), already built in 3.1-T1b (decision F there). The 3.3-T1a note already said the new rule and its tests come with this task. Only the tests above change; any other 3.3-T1a test that looks wrong is raised first, not edited.
2. **B2** (developer's decision, 25 Nov 2026). **Reason:** the Domain keeps its own guard, as `Job.Create` does. `Job.AddVisit` throws `ArgumentException` (a broken value, as in `Job.Create`) when the Visit sent would already be locked (`JobRules.IsVisitLocked`, the D1 rule), and `Job.UpdateVisit` does the same for the new values, besides `VisitRule.PastLocked` for the stored Visit. The validator runs first, so the API answer stays `visit.date_in_past`. New tests in `JobVisitTests`: adding or updating to a Visit dated yesterday throws, today is fine.
3. **C1.** **Reason:** as above; the 3.3-T1a tests leave the order open.
4. **D1 and E1.** **Reason:** the developer's decision (a past-midnight Visit stays editable until its end), with one rule for all Visits and no change to the order of checks. `JobValidator` (create) keeps the day rule: a new Job has no Visit going on. Only the tests named in D1 and E1 change, plus new ones: in `JobVisitTests` and `VisitValidatorTests`, the 11 PM–1 AM Visit from yesterday is open at 12:59 AM and locked at 1:00 AM, and a same-day Visit from yesterday is locked at 12:00 AM; one handler test that edits it at 12:30 AM.
5. **Following existing code:**
   - Handlers as `UpdateCatalogItemCommandHandler`: validate, find, version, Domain, save; `SaveChangesAsync` returning `false` → `409`.
   - `Visit.Version`: `IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever()`, as `Job.Version`. Migration `AddVisitVersion`: one `int NOT NULL DEFAULT 0` column; existing rows get 0.
   - `FindAsync`: `dbContext.Jobs.SingleOrDefaultAsync(job => job.Id == jobId)`; the owned Visits load with the Job.
   - A Visit removed from the owned collection is deleted by EF Core in the same save.
   - Delete takes no version (#224, Open 3); an already deleted Visit → `404`.
   - `Job.AddVisit` and `Job.UpdateVisit` reuse the private Visit guard of `Job.Create` (purpose, end not equal to start), with the D1 rule in place of its day check (B2).
   - Overlapping Visits are saved with no check (#224, Open 2).
6. **The text of `visit.end_not_after_start`** goes back to "End time must be after the start." **Reason:** that is the BA text of 25 Nov 2026 in Story 3.3 and the PRD; 3.1-T1b changed it to "End time must be different from the start." This task touches `error-messages.ts` anyway.
7. **The text of `visit.past_locked`:** "This visit is over and can't be changed." (confirmed on 25 Nov 2026).
8. **The 23-hour limit is removed** (developer's decision, 25 Nov 2026). **Reason:** the BA decision of 25 Nov 2026 forbids only an end equal to the start. Since the end can't equal the start and is at most on the next day, the longest Visit is already 23 h 59 min, so the limit refused only Visits of 23 h 01 min to 23 h 59 min, and a slip such as 2:00 PM to 1:00 PM passed it anyway. `JobRules.VisitLength` stays (3.3-T4 and 3.8 need it). The one 3.1-T1b test for it (`JobValidatorTests.An_end_time_one_minute_before_the_start_time_is_duration_too_long`) becomes "9:00 to 8:59 is valid"; the Job code count in `ErrorCodesTests` goes down by 1.

## 5. Risks and impact
1. **Merge with 3.1-T1b:** both tasks changed `Job.cs`, `Visit.cs`, `JobRules.cs`, `JobValidator.cs`, `JobDetails.cs`, `IJobRepository.cs`, `JobRepository.cs`, `JobsController.cs`, the Job DTOs, `openapi.json` and `api-client.ts`. The 3.1-T1b code is kept and the 3.3-T1a additions (`Visit.Version`, `VisitDetails.Version`, `FindAsync`, the Visit methods and actions) are put back on top. A wrong merge shows up as failing 3.1 or 3.3 tests.
2. **Migration order:** `AddVisitVersion` is generated after the merge, so it comes after `AddJobs` and the snapshot holds both `Position` and `Version`.
3. **Owned entities and concurrency:** EF Core must see a new Visit as Added (not Modified) and check `Visit.Version` on update and `Job.Version` on add and delete. The API tests (Job `version` + 1 after add and delete, not after update; stale version → `409`) cover it.
4. **Existing clients:** `Job.Version` now changes on add and delete, so a Job edit open on another device gets `409`. No Job edit exists yet; 3.3-T3 reads the Job again after an add or delete.
5. **Isolation:** every handler loads the Job through the isolation filter first; a Visit is never read alone. Covered by the Provider B tests.
6. **Time zone:** today is the Provider's saved zone, not the phone's; around midnight the server answer is the final one (as in 3.1-T1b, risk 7).
7. **Past-midnight Visits and the lock:** a Visit from 11 PM yesterday to 1 AM today stays editable until 1 AM (D1). If the Provider changes its end to a time that has already passed (12:20 AM at 12:30 AM), the Visit would be locked, so the answer is `visit.date_in_past` on `date` ("Choose today or a later date."), which doesn't point at the end time. Rare; kept.
8. **A stale form of a same-day Visit after midnight** gets `visit.date_in_past` on `date`, not `visit.past_locked` (3.3-T1a note, risk 10); kept.
9. **Deployment:** one new column with a default; the migrator applies it before the `api` starts. No configuration change.
10. **Generated files:** `openapi.json` and `api-client.ts` regenerated and committed; CI fails otherwise.
11. **Later tasks read the end differently:** the overlap warning (3.3-T4) and Home's next 3 days (3.8) must treat an earlier end as the next day; nothing in this task compares Visits.
12. **Contract change:** `Job.AddVisit` gets a local `DateTime` (B2); `Job.UpdateVisit`, `Job.RemoveVisit` and `VisitValidator.Validate` take a local `DateTime` instead of `DateOnly today` (D1, E1). Nothing outside this task calls them yet.
13. **Removing a published code:** `visit.duration_too_long` leaves `openapi.json` and the generated enum; nothing on the client uses it except its text, which goes too. Only `feature/3.1-...` has it, nothing deployed depends on it.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (owned collections, concurrency tokens), SQL Server 2022.
- NSwag 14 for the client; Angular 22 only for `error-messages.ts`.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0 (the 3.3-T1a tests).

## 7. Questions for the BA/QA intern
- **Future considerations:** #224 still says a past date is allowed (Open 1) and the end must be later than the start; it should be updated to the past-date rule of #223, the past-midnight rule of 25 Nov 2026 and the lock of a past-midnight Visit at its end (D1), and should mention the removal of the 23-hour limit and that add and delete raise the Job's `version`.

## 8. Estimate
4 hours.

- Domain methods and `VisitValidator` (shared with `JobValidator`), the test updates for the past-midnight rule – 1 h;
- the lock by local time (D1, E1), the Domain date guard on add and update (B2) and their tests – 0.75 h;
- removing the 23-hour limit, its code, text and test – 0.25 h;
- handlers – 0.5 h;
- EF configuration, `FindAsync`, migration – 0.5 h;
- controller actions, `openapi.json`, client, error texts – 0.5 h;
- checks (format, build, tests, `npm run check`) and a run in Docker – 0.5 h.
