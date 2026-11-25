---
title: '3.1-T1b Job model, migration and endpoints to create and read a Job'
type: 'feature'
created: '2026-11-25'
status: 'done'
baseline_commit: '0cd8be17a92aaaf7346ebe654c16babd34ebdf55'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story1/design-note-job-model-and-endpoints.md'
  - '{project-root}/docs/design/epic3/story1/design-note-job-model-and-endpoints-tests.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 3.1-T1a (#211) left compiling stubs and failing tests for `POST /api/jobs` and `GET /api/jobs/{id}`. Issue #212 needs the real Job model, its persistence, the endpoints, the regenerated client and the error texts.

**Approach:** Implement the stubs as the 3.1-T1b design note says, and make every 3.1-T1a test pass. Two agreed rules change the 3.1-T1a contract, so its tests are updated as listed: E2, no Visit date before today in the Provider's time zone; F, an end time earlier than the start means the next day.

## Boundaries & Constraints

**Always:**
- `Visit` is an owned collection of `Job` (table `Visits`, own `Id` key, `JobId` owner key). `AppDbContextModelTests` stays unchanged and passes.
- The read is one no-tracking query: the Customer's name, email and first phone by `Position`, and the Visits ordered by `Date, StartTime, Position` (`Position` = the entered order, stored per Visit; renegotiated on 25 Nov, was `Id`). Create returns what `GetAsync` reads back.
- The handler order:
  1. Read the Provider and compute today with `JobRules.TodayIn`.
  2. Run `JobValidator.Validate(input, today)`, which returns every field error, in body order.
  3. Only if valid, call `CustomerExistsAsync`; a missing or foreign Customer is `job.customer_not_found`.
  4. `Job.Create`, `Add`, one save, read back.
  - No Provider, a `false` save or a null read-back throws `InvalidOperationException`.
- One error per field, checked in this order:
  - description and purpose: required, then line break (`*_invalid`), then too long;
  - address: too long, then characters;
  - date: required, then `visit.date_in_past`;
  - end time: required, then `visit.end_not_after_start`, only when the end equals the start, then `visit.duration_too_long` for a Visit longer than 23 hours (an earlier end is the next day; renegotiated on 25 Nov).
  - With more than 5 Visits, only `job.too_many_visits` is returned. A `null` Visit gets all four required errors.
- `Job.Create` guards the same rules with `ArgumentException` (exact type, time zone exceptions wrapped). It sets `CreatedOn` to today in the zone and refuses a Visit before it.
- `error-messages.ts` gets the 18 texts of design note section 4, word for word.
- `openapi.json` and `src/client/src/app/api/generated` are regenerated and committed.

**Never:**
- Change a 3.1-T1a test beyond the E2 and F updates listed in Tasks. If another test looks wrong, stop and report it.
- Add a `Visits` `DbSet`, an allowlist entry, a new `CreateJobStatus`, an upper date limit, or a client screen.
- Push, or commit without the developer asking.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Create | valid body, Visits out of order, one 11:00 PM–1:00 AM | `201`, `Location`, `no-store`, Visits by date, start, id; the overnight one as sent; GET returns the same | N/A |
| Past date | a Visit dated yesterday (Provider's zone) | `400`, `visit.date_in_past` on `visits[i].date` | nothing saved |
| Equal times | end = start | `400`, `visit.end_not_after_start` on `visits[i].endTime` | nothing saved |
| Unknown or foreign Customer | otherwise valid | `400`, `job.customer_not_found` on `customerId` | nothing saved |
| Foreign Job | B reads A's id | `404 resource.not_found` | same as missing |
| Time zone | 05:00 UTC on 25 Nov | `CreatedOn` 24 Nov in Chicago, 25 Nov in New York; a Visit on 24 Nov valid in Chicago, past in New York | N/A |

</frozen-after-approval>

## Code Map

- **Domain, `src/server/ServiceProvider.Domain/Jobs/`:**
  - `Job.cs` and `JobRules.cs` contain the stubs to fill.
  - Copy `CatalogItems/CatalogItemRules.cs`: `CleanName` gives trim plus Unicode form C; `IsSingleLine` gives `\r \n` U+0085 U+2028 U+2029.
  - Copy `Customers/Customer.cs` for the guard style (check every value first, then set; `Guid.CreateVersion7`).
  - Reuse `CustomerRules.CleanText` and `IsValidAddressText` for the address.
- **Application, `src/server/ServiceProvider.Application/Jobs/`:**
  - `JobValidator.cs` changes its signature to `(JobInput, DateOnly today)`.
  - `CreateJob/CreateJobCommandHandler.cs` and `GetJob/GetJobQueryHandler.cs`.
  - `JobErrorCodes.cs` gets `VisitDateInPast = "visit.date_in_past"`.
  - Copy `CatalogItems/CatalogItemValidator.cs` and `Customers/CustomerValidator.cs` (address branch).
- **Infrastructure:**
  - `Persistence/AppDbContext.cs`: add `DbSet<Job> Jobs`.
  - New `Persistence/Configurations/JobConfiguration.cs`. Copy `CatalogItemConfiguration.cs` (enum by name in `nvarchar(20)`, `Version` token with default 0, FK to `Providers` with cascade) and the `OwnsMany` pattern of `CustomerConfiguration.cs` (`HasField("_visits")`, field access). The FK to `Customer` is `NoAction`; add the index `(ProviderId, CreatedOn)`.
  - `Persistence/JobRepository.cs`: copy the projection style of `CustomerListReader.cs`. Its `SaveChangesAsync` returns `true` after the save.
  - Migration `AddJobs`: run the server.md command `dotnet-ef migrations add`, then review it.
- **Api:**
  - `src/server/ServiceProvider.Api/Controllers/JobsController.cs`: copy `CatalogItemsController.cs` (`CreatedAtRoute`, `ApiProblems.ValidationFailed`, `no-store` also on `404`, remarks on one line).
  - DTOs get `From` methods. `Errors/ErrorCodes.cs` gets `VisitDateInPast`.
- **Client:**
  - `src/client/src/app/api/error-messages.ts`: `error-messages.spec.ts` requires a text for every code.
  - Regenerate with `npm run api:generate` after a server build.
- **Tests (3.1-T1a, to update):** `tests/ServiceProvider.Application.Tests/Jobs/JobValidatorTests.cs` and `CreateJob/CreateJobCommandHandlerTests.cs`; `tests/ServiceProvider.Domain.Tests/Jobs/JobTests.cs`; `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.cs`; `Errors/ErrorCodesTests.cs`.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `JobRules` (`CleanText`, `IsSingleLine`, `TodayIn(DateTimeOffset utcNow, string timeZoneId)`), `Job.Create` with the guards, the past-date guard and the next-day end rule. Doc comments of `Visit`, `VisitInput` and `Job.Create` explain the end rule.
- [x] Application: `JobValidator.Validate(JobInput, DateOnly today)`, `VisitDateInPast`, both handlers as in Always. Doc comments of `VisitCardInput` and `JobErrorCodes` follow E2 and F.
- [x] Infrastructure: `Jobs` `DbSet`, `JobConfiguration`, the real `JobRepository`, the reviewed `AddJobs` migration.
- [x] Api: both actions, the `From` mappings, `ErrorCodes.VisitDateInPast`, `CreateVisitRequest` and controller doc comments for E2 and F.
- [x] Tests, E2:
  - validator: a fixed `Today` of 24 Nov 2026 passed in; a date before today is `date_in_past`, today is valid, a missing date is only `date_required`;
  - `JobTests`: a `BrokenRules` row with a Visit before `CreatedOn`;
  - handler: `Invalid_input_...` may read the Provider, but still checks no Customer and adds and saves nothing; a new Chicago/New York theory for a Visit on 24 Nov;
  - `JobsControllerTests`: dates from a `Day(offset)` helper, today in Chicago with offset ≥ 1 for valid dates; one `Day(-1)` case;
  - `ErrorCodesTests`: 17.
- [x] Tests, F:
  - validator: the `end_not_after_start` theory keeps only 9:00–9:00; 11 PM–1 AM and 9:00–8:59 are valid;
  - `JobTests`: drop the row with an end at 8:00 and add an overnight test;
  - `JobsControllerTests`: the broken-rules case uses equal times; the create test adds an 11 PM–1 AM Visit.
- [x] Client: 17 texts in `error-messages.ts`; regenerated `openapi.json` and client.

**Acceptance Criteria:**
- Given Docker, when the server checks run, then format is clean, the Release build has 0 warnings and every server test passes.
- Given the client, when `npm run check` runs, then it passes, and `api:generate` leaves no diff.
- Given `docker compose up --build`, when a Job is created through Swagger, then it answers `201` with today's `createdOn`, proving the image has time zone data.

## Implementation Notes

- Implemented by a subagent from this spec; checked against the diff since `baseline_commit`.
- One 3.1-T1a test changed beyond the listed updates, because rule F forces it: `JobValidatorTests.Every_broken_field_has_its_error_in_the_order_of_the_body` sent a Visit from 2:00 PM to 1:00 PM and expected `end_not_after_start`; under F that Visit is valid (it ends the next day), so it now sends 2:00 PM to 2:00 PM. The code and the order it checks are unchanged.
- `JobRepository.GetAsync` joins `Customers` (an inner join through both isolation filters); `JobRules.TodayIn` wraps `TimeZoneNotFoundException` and `InvalidTimeZoneException` in `ArgumentException`. The migration is `20261125115543_AddJobs`; EF Core also adds `IX_Jobs_CustomerId` and `IX_Visits_JobId`.
- Verification on 2026-11-25: `dotnet format --verify-no-changes` exit 0; Release build 0 warnings; `dotnet test -c Release`: Domain 324, Application 550, Infrastructure 310 (+1 skipped), Api 495 (+9 skipped), Architecture 10, no failures. `npm run api:generate` changes nothing further; `npm run check` passes (one existing budget warning on `company-profile-form.scss`, not touched here).
- After the review patches (2026-11-25): format clean; Release build 0 warnings; `dotnet test -c Release`: Domain 325, Application 552, Infrastructure 310 (+1 skipped), Api 495 (+9 skipped), Architecture 10, no failures; `api:generate` stable; `npm run check` passes.
- After the `/bmad-review` changes (2026-11-25): migration regenerated as `20261125125652_AddJobs` (with `Visits.Position`); format clean; Release build 0 warnings; `dotnet test -c Release`: Domain 327, Application 555, Infrastructure 310 (+1 skipped), Api 495 (+9 skipped), Architecture 10, no failures; `api:generate` stable; `npm run check` passes. One validator test (00:00 to 00:00) now repeats a row of the renamed equal-time theory.
- 2026-11-25: the developer reverted the three agreed texts changed after the review: the too-long codes are "This is too long. Please shorten it." again and `job.too_many_visits` is "Add up to 5 visits.".
- Manual Docker check not run yet: the running `api` container has `/usr/share/zoneinfo/America/Chicago` and `New_York` (checked by the implementer); `docker compose up --build` also applies `AddJobs` to the local database.

## Spec Change Log

- 2026-11-25, after `/bmad-review` (developer's decisions): the Visit tie-break becomes a stored `Position` (the entered order) instead of the `Id`, with a `Visits.Position` column and a regenerated `AddJobs` migration; a Visit is at most 23 hours long (new code `visit.duration_too_long`, 18 codes); the v7 GUID comments stop claiming a compact SQL Server index; `GetAsync` sets `no-store` before the read. KEEP: everything else in the implementation as reviewed.

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge-case | No upper limit for a Visit date (9999, a mistyped year) | false | Excluded by intent: no upper date limit (agreed on 25 Nov, Never list) | rejected |
| 2 | edge-case | Times with seconds or fractions slip past the equal-time check | low | The phone's time picker sends whole minutes; truncating every time adds code for input the app never produces | rejected (low) |
| 3 | blind | `JobRepository.SaveChangesAsync` never returns `false`, against its interface doc | medium | The doc promises `false` for a version conflict; 3.3 edits would get a `500` instead of `409`. `CatalogItemRepository` catches `DbUpdateConcurrencyException` and returns `false` | patch |
| 4 | blind | No `JobRepositoryTests` | low | The API tests cover the order, the first phone, isolation and archived Customers through the real repository; the private notes are never selected by the projection | rejected (low) |
| 5 | blind | Bare decision letters in comments (F1, E1, B1) mean different things in the two notes | low | `CreateJobCommandHandler` "Decision F1" and `JobConfiguration` "decision E1" are 3.1-T1a decisions, but the 3.1-T1b note reuses the letters | patch |
| 6 | blind | `GetAsync` uses an inner join, the comment cites the subquery of decision B1 | low | Same result today (a Job's Customer is always the same Provider's and never deleted); the comment is inaccurate | patch (comment, with 5) |
| 7 | blind | The handler test no longer checks that the Provider is read before validating | low | The E2 update dropped `DidNotReceive...FindAsync` without a positive check | patch |
| 8 | blind | Midnight as an end time is untested | low | 9:00 PM to 00:00 (valid) and 00:00 to 00:00 (refused) are the common F edges; only direct test additions | patch |
| 9 | blind | `Job.Create` doesn't test a Visit on exactly `CreatedOn` | low | An off-by-one (`<=`) would pass the Domain tests; the validator has the case | patch |
| 10 | blind | `Day(offset)` uses the system clock while the server uses a held clock | low | Offset 1 hides it, but the two clocks can differ around midnight; passing the clock is direct | patch |
| 11 | blind | Visits in the same slot don't keep their entered order | false | The tie-breaker only has to make create and read agree (3.1-T1a F1), which the test checks; the v7 comment is about index compactness | rejected (false) |
| 12 | blind | `job.address_invalid` text duplicates the `customer.address_invalid` literal | low | The two must match (BA decision) and nothing keeps them equal; one shared constant fixes it | patch |
| 13 | blind | Doc comments record change history ("3.1-T1b adds ... narrows") | low | `JobErrorCodes` summary will mislead after 3.3; state the current rule only | patch |
| 14 | blind | No automated check that IANA zones resolve in the `api` image | low | The running container has `tzdata` (America/Chicago, New_York); a readiness check is new surface for a hypothetical image change; the manual Docker check covers this task | rejected (low) |
| 15 | verification-gap | No gaps found | — | — | — |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes`: no changes.
- `cd src/server && dotnet build ServiceProvider.slnx -c Release`: 0 warnings.
- `cd src/server && dotnet test ServiceProvider.slnx -c Release`: all pass (the existing skips stay skipped).
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated`: no diff after it is committed.
- `cd src/client && npm run check`: passes.

**Manual checks:**
- `docker compose up --build`, then POST a valid Job in Swagger: `201`, and `createdOn` is today in the Provider's zone.
