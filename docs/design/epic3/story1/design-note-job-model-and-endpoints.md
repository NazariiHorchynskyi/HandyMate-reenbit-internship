# Design Note: 3.1-T1b. Add the Job model, migration and endpoints to create and read a Job
**Task:** [3.1-T1b Add the Job model, migration and endpoints to create and read a Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212) (Story 3.1: "Add Job and New Job Form")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-25

## 1. What this touches
**Server, plus the generated client and error texts.** This task writes the real code behind the stubs of 3.1-T1a ([design note](design-note-job-model-and-endpoints-tests.md), PRs #262 and #263) and makes every 3.1-T1a test pass. The contract (types, routes, codes, JSON) is section 4.1 of that note. It changes in two places, and the 3.1-T1a tests are updated in this PR (section 4, "Contract and test changes"): the server refuses a Visit date before today (decision E2, one new code), and a Visit can run past midnight, for example 11 PM to 1 AM, as one Visit (decision F).

- **Domain:** `Job.Create` and `JobRules` (cleanup, one-line check, today in the Provider's time zone, no Visit before it).
- **Application:** `JobValidator.Validate`, the `CreateJob` and `GetJob` handlers.
- **Infrastructure:** the `Jobs` `DbSet`, `JobConfiguration` with `Visits` as an owned collection, the real `JobRepository`, the migration `AddJobs`.
- **Api:** the two `JobsController` actions and the DTO mapping.
- **Client:** `openapi.json`, the regenerated NSwag client and the 18 texts in `error-messages.ts` (section 4). No screen changes (3.1-T2c).

**Not in this task:** editing a Job, the Visit endpoints (3.3), the Jobs list (3.7), other statuses (3.5), deleting a Job (3.6).

## 2. Data flow
1. `POST /api/jobs`: the controller maps `CreateJobRequest` to `JobInput` (a `null` Visit stays `null`, so its errors keep their index).
2. The handler reads `Provider.TimeZoneId` (`IProviderRepository.FindAsync`) and works out today in that zone (`JobRules.TodayIn`).
3. `JobValidator.Validate(input, today)` returns every field error at once, in body order, including `visit.date_in_past` for a Visit before today and `visit.end_not_after_start` only when the end equals the start (an earlier end is the next day, decision F), and `visit.duration_too_long` for a Visit longer than 23 hours; any error answers `400 validation.failed`, and the Customer isn't checked.
4. `CustomerExistsAsync` checks the Customer through the isolation filter (archived ones count); no match adds `job.customer_not_found` on `customerId`.
5. `Job.Create` sets `CreatedOn` to today in that zone, refuses a Visit before it (`ArgumentException`, as for every rule) and builds the Visits with the Job's id.
6. `Add` and one `SaveChangesAsync` write the `Jobs` row and its `Visits` rows in one transaction.
7. The handler reads the Job back with `GetAsync`: one no-tracking query with the Customer's name, email and first phone (by `Position`) and the Visits `ORDER BY Date, StartTime, Position`, where `Position` is the order the Visits were entered in.
8. The controller answers `201` with `Location` and `no-store`. `GET /api/jobs/{id}` runs step 7 only: `200`, or `404 resource.not_found` for a missing or another Provider's id.

## 3. Alternatives

### A. How `Visit` is mapped
#### Option A1: owned collection of `Job` (`OwnsMany`, table `Visits`, its own `Id` key, `JobId` as the owner key)
- **Pros:**
  - The Job's isolation filter covers it, so `AppDbContextModelTests` stays as it is; it can't be queried without its Job (decision B2 of 3.1-T1a).
  - Loads and saves with the Job, as the Customer phones and Addresses.
- **Cons:**
  - 3.3 edits one Visit through its loaded Job, not on its own.
#### Option A2: an entity of its own with a `Visits` `DbSet`
- **Cons:**
  - Fails the isolation check unless it is added to the allowlist, whose comment says those types are never returned by a data endpoint.

### B. How the read gets the Customer
#### Option B1: one projection with a correlated Customer subquery
- **Pros:**
  - One round trip; only the needed columns; the Customer comes through its own isolation filter.
- **Cons:**
  - A larger SQL statement (an `OUTER APPLY` for the first phone).
#### Option B2: two queries (the Job, then the Customer)
- **Cons:**
  - Two round trips on every create and read.

### C. Handler paths that can't happen (no Provider row, `SaveChangesAsync` false, read-back `null`)
#### Option C1: throw `InvalidOperationException` (`500` through the existing exception handler)
- **Pros:**
  - No public surface for states no request can reach; a loud failure if one ever does.
#### Option C2: new `CreateJobStatus` values
- **Cons:**
  - New API answers and tests for unreachable states.

### D. One-line text rules (trim, form C, line breaks)
#### Option D1: own small implementation in `JobRules`, the same rules as `CatalogItemRules`
- **Pros:**
  - No change to My Items code.
- **Cons:**
  - The rule exists twice.
#### Option D2: a shared helper used by both
- **Cons:**
  - Touches `CatalogItemRules` and its tests in a Jobs task.

### E. Past Visit dates (OQ-76, closed on 24 Nov: "only today or a later date can be chosen; past days are inactive in the date picker")
#### Option E1: the date picker only; the server accepts any date
- **Pros:**
  - The BA decision describes the picker; the 3.1-T1a contract and tests stay as they are.
  - No server notion of "today" for a Visit, so no edge case when the phone and the Provider's time zone disagree around midnight.
- **Cons:**
  - A request made outside the app (or an old screen left open past midnight) can still save a past date.
#### Option E2: the server refuses a date before today in the Provider's time zone
- **Pros:**
  - The rule holds for every caller.
- **Cons:**
  - A new code (`visit.date_in_past`) and a change to the 3.1-T1a contract; the fixed test dates (25 Nov to 2 Dec 2026) would start failing once they are in the past.

### F. A Visit past midnight (for example 11:00 PM to 1:00 AM)
The 3.1-T1a rule refuses an end that isn't later than the start, so such a call needs two Visits. The developer decided on 25 Nov that it is one Visit.
#### Option F1: an end earlier than the start means the next day
- **Pros:**
  - No new field: the form keeps Date, Start time, End time and Purpose (Story 3.3); the contract keeps its shape.
  - The order (`Date, StartTime, Position`) and the past-date rule stay on the start day.
- **Cons:**
  - A slip (2:00 PM to 1:00 PM) saves a 23-hour Visit without a question; only the client can show "next day" so the Provider notices. Longer slips (9:00 AM to 8:59 AM) are refused by the 23-hour limit.
#### Option F2: an explicit end date (or an "ends the next day" box)
- **Pros:**
  - No guessing; a slip is still refused.
- **Cons:**
  - A fifth field in the Visit sheet for a 60-year-old user, a new column and a new code; Story 3.3 names four fields.
#### Option F3: keep the same-day rule (two Visits)
- **Cons:**
  - Against the developer's decision.

## 4. Chosen approach and why
1. **A1, owned collection.** **Reason:** isolation through the Job with no allowlist change, as recorded in 3.1-T1a.
2. **B1, one projection.** **Reason:** one query for both endpoints; the order (`Date, StartTime, Position`) is in the SQL (decision F1 of 3.1-T1a).
3. **C1, throw.** **Reason:** these states need a bug or a deleted Provider; the rejected review findings of 3.1-T1a explain why each one can't happen.
4. **D1, own implementation.** **Reason:** smallest change; a shared helper can come when a third one-line field appears.
5. **E2, the server refuses a date before today in the Provider's time zone** (developer's decision, 25 Nov). **Reason:** the rule holds for every caller, also for a form left open past midnight; the tests stop depending on the calendar.

6. **F1, an earlier end means the next day** (developer's decision, 25 Nov). **Reason:** one Visit for an overnight call with the four fields the story names; `visit.end_not_after_start` stays for an end equal to the start (a Visit of no length). Confirmed by the QA on 25 Nov: the app treats the end as the next day and shows it, for example "11/23/2026, 10:00 PM–1:00 AM (next day)"; no field is added. The 3.1-T2c and 3.3 screens show it this way. A Visit is at most 23 hours long (developer's decision, 25 Nov): 9:00 AM to 8:00 AM is fine, 9:00 AM to 8:59 AM is `visit.duration_too_long` on `visits[i].endTime`.

**Contract and test changes (E2, F).** 3.1-T1b changes the 3.1-T1a contract in these places and updates its tests in the same PR:
- A new code `visit.date_in_past` on `visits[i].date` (`JobErrorCodes.VisitDateInPast`, `ErrorCodes.VisitDateInPast`), 18 codes in all with `visit.duration_too_long` (decision F). A missing date stays `visit.date_required`; today is valid.
- `JobRules.TodayIn(DateTimeOffset utcNow, string timeZoneId)`: today in the zone, used by `Job.Create` (`CreatedOn` and the Visit guard) and by the handler; an unknown zone throws `ArgumentException`.
- `JobValidator.Validate(JobInput job, DateOnly today)`; the handler reads the Provider before validating.
- Tests:
  - `JobValidatorTests`: a fixed `Today` (24 Nov 2026) is passed in; new tests: a date before today is `visit.date_in_past`, today is valid, a missing date gets only `visit.date_required`.
  - `JobTests`: a `BrokenRules` row with a Visit before `CreatedOn`; the existing rows already use dates on or after it.
  - `CreateJobCommandHandlerTests`: `Invalid_input_...` now reads the Provider but still checks no Customer and adds and saves nothing; a new theory: at 05:00 UTC on 25 Nov a Visit on 24 Nov is valid in `America/Chicago` and `visit.date_in_past` in `America/New_York`.
  - `JobsControllerTests`: Visit dates come from today in Chicago (a `Day(offset)` helper) instead of the fixed December 2026 dates; one new case for `visit.date_in_past`.
  - `ErrorCodesTests`: 18 codes.
- F, the end time: `visit.end_not_after_start` only when the end equals the start; an end earlier than the start is valid and means the next day. The doc comments of `VisitInput`, `VisitCardInput`, `Visit`, `CreateVisitRequest` and `JobErrorCodes` say so.
- F, tests:
  - `JobValidatorTests`: the `end_not_after_start` theory keeps only an equal end (9:00 to 9:00); new tests: 11:00 PM to 1:00 AM and 9:00 to 8:00 are valid, 9:00 to 8:59 is `visit.duration_too_long`.
  - `JobTests`: the `BrokenRules` row with an end at 8:00 (before the 9:00 start) is removed, the equal-end row stays; a new test: 11:00 PM to 1:00 AM is stored as given.
  - `JobsControllerTests`: the broken-rules case sends an end equal to the start instead of 2:00 PM to 1:00 PM; the create test adds an 11:00 PM to 1:00 AM Visit and expects it back as sent.

Other choices, all following existing code or agreed texts:
- `error-messages.ts` gets the texts agreed on 24 Nov (#212, OQ-72): `job.customer_required` "Choose a customer.", `job.description_required` "Add a job description.", `job.visits_required` "Add at least one visit.", `visit.date_required` "Choose a date.", `visit.start_time_required` "Choose a start time.", `visit.end_time_required` "Choose an end time.", `visit.end_not_after_start` "End time must be different from the start." (changed on 25 Nov for decision F; it shows only when the end equals the start), `visit.purpose_required` "Add a purpose.", and "This is too long. Please shorten it." for `job.description_too_long`, `job.address_too_long` and `visit.purpose_too_long`. The five confirmed in 3.1-T1a: `job.customer_not_found` "This customer is no longer available. Choose another one.", `job.description_invalid` and `visit.purpose_invalid` "Keep it on one line.", `job.too_many_visits` "Add up to 5 visits.", `job.address_invalid` the same text as `customer.address_invalid`. The new code of E2: `visit.date_in_past` "Choose today or a later date." (agreed on 25 Nov). `visit.duration_too_long` "A visit can be up to 23 hours." (proposed, section 7).
- Visits of the same day by start time, as OQ-78 closed on 24 Nov; two Visits at the same date and start time keep the order they were entered in: each Visit stores its `Position` (0 for the first), a new `Visits.Position` column (developer's decision, 25 Nov; was the `Id`, which doesn't follow the entered order).
- `job.customer_not_found` comes only when every other field is valid: the Customer is checked after the validator (agreed on 25 Nov).
- No upper limit for a Visit date in the future (agreed on 25 Nov).
- `JobConfiguration` as `CatalogItemConfiguration`: `Status` by name (`nvarchar(20)`), `Version` concurrency token default 0, `(ProviderId, CreatedOn)` index, FK to `Providers` cascade, FK to `Customers` `NoAction` (decision E1).
- `Job.Create` wraps `TimeZoneNotFoundException` and `InvalidTimeZoneException` in `ArgumentException` (the tests ask for the exact type).
- `SaveChangesAsync` returns `true` after the save; a create has no loaded row, so there is no concurrency case to catch.
- Beyond the E2 changes above, every 3.1-T1a test passes unchanged. If another one looks wrong, it is raised first, not edited.

## 5. Risks and impact
1. **Time zone data in the image:** `TimeZoneInfo.FindSystemTimeZoneById` with an IANA id reads `tzdata` on Linux. If the `api` image lacks it, every create answers `500`. Checked by hand: `docker compose up`, then create a Job.
2. **Migration on staging:** a new table pair only; no existing row changes. The migrator applies it before the `api` container starts, as for `AddCatalogItems`.
3. **Generated files:** `openapi.json` and the client change; CI fails if they are not committed. Both are regenerated and committed here.
4. **Merge with 3.2:** `feature/3.2-choose-or-add-customer` also changed `openapi.json` and the client (#218). Regenerating after the merge resolves it.
5. **Isolation:** `Job` is `IProviderOwned`, so `AppDbContextModelTests` checks its filter; the Visits get theirs through the owner. The API isolation tests of 3.1-T1a cover reads and creates.
6. **Existing functionality:** only new tables, types and registrations; the Customer tables and endpoints don't change.
7. **Today around midnight:** today is the Provider's saved time zone, not the phone's. A Provider working away from that zone can get `visit.date_in_past` for a day the phone still shows as today, or the reverse, for a few hours around midnight. The picker uses the phone's date, so the server answer is the final one; rare for a US-only, one-zone business.
8. **The 3.1-T1a PRs:** E2 and F edit files of #262 and #263 (the validator signature, the codes, the tests). This task goes on top of both, so they merge first as they are, and this PR carries the change.
9. **A slip saves a long Visit (F1):** 2:00 PM to 1:00 PM is accepted as a 23-hour Visit; anything longer is refused. The client shows "(next day)" next to the end time, so the Provider sees it before Save.
10. **Later stories read the end differently:** the overlap warning (3.3, OQ-77) and Home's next 3 days (3.8) must treat an earlier end as the next day; a Visit from 11 PM on the third day also reaches into the fourth.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (owned collections, `DateOnly` → `date`, `TimeOnly` → `time`), SQL Server 2022.
- NSwag 14.7.1 for the client; Angular 22 only for `error-messages.ts`.
- xunit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0 (the 3.1-T1a tests).

## 7. Questions for the BA/QA intern
- **Requirements:** the text for `visit.duration_too_long` (a Visit longer than 23 hours, developer's decision 25 Nov). Proposed: "A visit can be up to 23 hours."

## 8. Estimate
3.75 hours. 

- Domain rules and `Job.Create`, validator and handlers – 1 h;
- EF configuration, repository and migration – 1 h;
- controller mapping, `openapi.json`, client and the agreed texts – 0.5 h;
- the past-date rule: the new code, `TodayIn`, the validator signature and the 3.1-T1a test updates – 0.5 h;
- the overnight rule and its test updates – 0.25 h;
- checks (format, build, tests, `npm run check`, a create in Docker) – 0.5 h.
