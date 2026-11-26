---
title: '3.1-T1a Failing tests and stubs for the Job model, migration and endpoints'
type: 'feature'
created: '2026-11-24'
status: 'done'
baseline_commit: '9a2d5581b8048aeb87c5bf7145245d598845be31'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story1/design-note-job-model-and-endpoints-tests.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.1 needs a Job (one Customer, 1–5 Visits) created by `POST /api/jobs` and read by `GET /api/jobs/{id}`. 3.1-T1b (#212) needs the stubs that fix the contract and the failing tests before it starts (issue #211).

**Approach:** Add compiling stubs exactly as section 4.1 of the design note names them. Handler and repository bodies throw `NotImplementedException`, and controller actions return `501`. Then write the tests of section 4.4, copying the CatalogItem tests of 2.4-T1a in style.

## Boundaries & Constraints

**Always:**
- Every new test compiles. Each one fails against the stubs, except: `Job_is_IProviderOwned`, `No_token_returns_401` (2 cases), the unreadable body test, and the codes-published test in `ErrorCodesTests`.
- Every existing test still passes, the architecture tests included. `HasPendingModelChanges` stays false: no `DbSet`, configuration or migration.
- Error codes are the 16 of design note 4.2 (with `job.address_invalid`). Each is on its field (`customerId`, `address`, `description`, `visits`, `visits[i].date|startTime|endTime|purpose`), at most one per field. Tests compare against the `JobErrorCodes` and `ErrorCodes` constants, not string literals.
- The address follows the Customer address rules (`CustomerRules.CleanText`, max 250, `IsValidAddressText`). Description and purpose are trimmed, at most 100 characters, and one line. Any other character is fine (`#2`, `3/4"`, `Café`).
- JSON: `status` is `"Active"`, dates are `"yyyy-MM-dd"`, times are `"HH:mm:ss"`. Visits are sorted by date, then start time, in the repository (SQL), and create returns what `GetAsync` reads back.
- New `.cs` files follow `src/server/.editorconfig` and pass `dotnet format`. XML remarks on the controller stay on one line.

**Never:**
- Write real logic in the stubs, an EF configuration, a `DbSet` or a migration, or texts in `error-messages.ts`.
- Stage `openapi.json`, the generated client or `.claude/`. Commit or push (the developer commits the two PR parts of design note 4.5).
- Change an existing test or production behaviour. Allowed exceptions: the new entries in `ErrorCodes`, both `DependencyInjection.cs` files, and the new test in `ErrorCodesTests`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Create | valid body, Visits out of order | `201`, `Location /api/jobs/{id}`, `no-store`, Job with `status "Active"`, `version 0`, `createdOn` today in the Provider's zone, Visits sorted; GET returns the same JSON | N/A |
| Invalid | empty body / broken rules | `400 validation.failed` with every field error | nothing saved |
| Unreadable | `date: "tomorrow"` | `400 validation.failed`, no field errors | N/A |
| Foreign Customer | B posts A's `customerId` | `400`, `job.customer_not_found` on `customerId` | nothing saved |
| Foreign Job | B GETs A's Job id | `404 resource.not_found` | same as a missing id |
| Address copy | Customer's Address edited after the Job | Job keeps its address | N/A |
| No token | POST and GET | `401` | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/CatalogItems/`, `Customers/CustomerRules.cs` -- the entity, rules and guard pattern to copy; reuse `CustomerRules.CleanText`, `AddressMaxLength` and `IsValidAddressText` for the address.
- `src/server/ServiceProvider.Application/CatalogItems/` (validator, codes, error, details, result, `ICatalogItemRepository`, `CreateCatalogItem/`, `GetCatalogItem/`) -- the shape of `Application/Jobs/`. `IProviderRepository.FindAsync` gives `Provider.TimeZoneId`.
- `src/server/ServiceProvider.Application/DependencyInjection.cs` (lines 64–74), `ServiceProvider.Infrastructure/DependencyInjection.cs` (line 68) -- register the handlers and the `JobRepository` stub (`internal sealed`, in `Persistence/`).
- `src/server/ServiceProvider.Api/Controllers/CatalogItemsController.cs`, `Dto/CreateCatalogItemRequest.cs`, `Dto/CatalogItemResponse.cs` -- controller, DTO and `JsonStringEnumConverter<T>` pattern; the stub actions keep the attributes and return `StatusCode(501)`.
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs` -- add the Job and Visit constants (`All` picks them up by reflection).
- Tests to copy: `tests/ServiceProvider.Domain.Tests/CatalogItems/CatalogItemTests.cs`, `tests/ServiceProvider.Application.Tests/CatalogItems/CatalogItemValidatorTests.cs` (`with` on a valid input, U+2028 line break), `.../CreateCatalogItem/`, `.../GetCatalogItem/` handler tests (NSubstitute, `FixedTimeProvider`), `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddCatalogItemsMigrationTests.cs` (columns, `sys.indexes`, `sys.foreign_keys`), `tests/ServiceProvider.Api.Tests/Controllers/CatalogItemsControllerTests.cs` and `CustomersControllerTests.cs` (helpers `SignUpAsync`, `SendAsync`, `AssertValidationFailedAsync`, `AssertNotFoundProblemAsync`; `AuthControllerSessionTests.DatabaseFactoryAsync(TimeProvider?)` for a fixed clock), `tests/ServiceProvider.Api.Tests/Errors/ErrorCodesTests.cs`.
- `tests/ServiceProvider.Infrastructure.Tests/Persistence/AppDbContextModelTests.cs` -- do not change. Owned types count as isolated through their owner, so 3.1-T1b maps `Visit` as an owned collection of `Job` with its own `Id` key.

## Tasks & Acceptance

**Execution:**
- [x] `ServiceProvider.Domain/Jobs/` -- `JobStatus`, `JobRules`, `VisitInput`, `Job`, `Visit` stubs with the members of 4.1; `Job.Create` throws `NotImplementedException`.
- [x] `ServiceProvider.Application/Jobs/` -- `JobInput`, `VisitCardInput`, `JobValidator` (field constants, `Validate` throws), `JobErrorCodes` (real strings), `JobError`, `JobCustomer`, `JobDetails`, `VisitDetails`, `CreateJobResult` + status enum, `IJobRepository`, `CreateJob/` and `GetJob/` command, query and handlers; register them.
- [x] `ServiceProvider.Infrastructure/Persistence/JobRepository.cs` -- throwing stub; register it.
- [x] `ServiceProvider.Api/` -- `JobsController` (`POST` and `GET {id:guid}`, route names `CreateJob` and `GetJob`), the five DTOs, the `ErrorCodes` entries.
- [x] `tests/ServiceProvider.Domain.Tests/Jobs/JobTests.cs` -- the fields of the issue; `CreatedOn` at 05:00 UTC on Nov 25 is Nov 24 in `America/Chicago` and Nov 25 in `America/New_York`; each Visit has the Job's id and no public constructor; `IProviderOwned`; guards (empty Provider or Customer, non-UTC time, unknown zone, a broken rule).
- [x] `tests/ServiceProvider.Application.Tests/Jobs/JobValidatorTests.cs` -- one test or theory per rule; boundaries 100/101, 250/251, 1/5 valid and 0/6 Visits; the empty input gives every required error.
- [x] `tests/ServiceProvider.Application.Tests/Jobs/CreateJob/CreateJobCommandHandlerTests.cs`, `.../GetJob/GetJobQueryHandlerTests.cs` -- one `Add` with all Visits and one save for the signed-in Provider, then the `GetAsync` answer; `CreatedOn` from the Provider's zone; invalid input loads and adds nothing; unknown Customer; get found and not found.
- [x] `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddJobsMigrationTests.cs` -- the columns of design note 4.3 (with `Id`, `ProviderId`, `CustomerId`, `JobId`), the `(ProviderId, CreatedOn)` index, the FKs `Jobs→Providers` CASCADE, `Jobs→Customers` NO_ACTION, `Visits→Jobs` CASCADE.
- [x] `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.cs`, `Errors/ErrorCodesTests.cs` -- the matrix rows; every code reaches the API at least once; the 16 Job and Visit codes are published.

**Acceptance Criteria:**
- Given the stubs, when the solution is built in Release, then it has 0 warnings, and `dotnet format --verify-no-changes` passes.
- Given Docker, when `dotnet test` runs, then only the new tests fail (minus the five passing ones listed above), and every existing test passes.

## Implementation Notes

- Implemented by a subagent from this spec; checked against the diff since `baseline_commit`.
- Verification on 2026-11-24: `dotnet format --verify-no-changes` exit 0; Release build 0 warnings, 0 errors; `dotnet test -c Release`: Architecture 10/10 pass; Domain 27 fail, Application 56 fail, Infrastructure 4 fail, Api 8 fail, all of them new Job tests. Passing new tests: `A_Job_belongs_to_one_Provider`, `No_token_returns_401` (2), the unreadable body, `Every_job_and_visit_code_from_Application_is_published`. No existing test fails.
- Choices the tests lock in for 3.1-T1b: errors in request-body order; `end_not_after_start` on `visits[i].endTime`; with more than 5 Visits only `job.too_many_visits`; a null Visit entry gets all four required errors; `Guid.Empty` is `job.customer_required`; a blank address is `null`; an unknown time zone throws exactly `ArgumentException`; only `IX_Jobs_ProviderId_CreatedOn` is asserted (the EF Core FK index on `CustomerId` is not pinned).
- `IJobRepository.SaveChangesAsync` returns `Task<bool>` (as on Customer), and the result status is `CreateJobStatus { Created, Invalid }`.
- After the review patches (2026-11-24): format exit 0; Release build 0 warnings; `dotnet test -c Release`: Domain 30 fail, Application 66 fail, Infrastructure 4 fail, Api 9 fail (all new Job tests), Architecture 10/10; no existing test fails.
- After `/bmad-review` (2026-11-24), five fixes: Unicode form C for the purpose (validator and Domain); a JSON `null` Visit entry through the API; two Visits in the same slot (create equals read, id breaks the tie, one wording of the order in every doc); line breaks at either end of the description and purpose are trimmed and valid, as in `CatalogItemValidator`; the design note says 16 codes and records the `Visit` owned-collection mapping. Release build 0 warnings, format clean; Domain 32, Application 73, Infrastructure 4, Api 11 failing, all new Job tests; no existing test fails.
- The API create test uses the real time held still: access tokens are checked against the system clock, so the date boundary is checked only in the Domain and handler tests.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind | No test for a non-GUID id on `GET /api/jobs/{id}` | low | The stub already has `{id:guid}`; dropping it is unlikely, and no other Job test depends on it | rejected (low) |
| 2 | blind | A blank Job address is never sent for a Customer who has an Address | low | `A_blank_address_...` uses a Customer without Addresses, so a server-side fill from the Customer's first Address would pass | patch |
| 3 | blind | The Customer's contact details are not pinned as live (read through a join) | low | The address-independence test edits only the address; a copied name would pass. Design note F1 reads the Customer at read time | patch |
| 4 | blind | No test that the body can't set the owner, status, version or createdOn | low | `CreateJobRequest` has no such properties, but `CustomersControllerTests.A_body_cannot_choose_the_owner` guards this for Customers and nothing does for Jobs | patch |
| 5 | blind | The time format without seconds (`"14:30"`) is not pinned | low | The client was told to send `HH:mm:ss`; the converter's behaviour for other forms is a framework detail, not part of the intent | rejected (low) |
| 6 | blind | No migration check for an index on `Visits.JobId` | low | EF Core creates the FK index itself; a Job has at most 5 Visits | rejected (low) |
| 7 | blind | `JobRules` line-break set and form C are not fully tested | low | Covered by rows 16 and 17 | patch (with 16, 17) |
| 8 | blind | The unit for "100 characters" is not pinned (surrogate pairs) | low | `string.Length` counts UTF-16 code units, the same unit as `nvarchar(100)`, as in CatalogItem; counting text elements is unlikely | rejected (low) |
| 9 | blind | Which error wins when a field breaks two rules is not pinned | low | Same root cause as row 15 | patch (with 15) |
| 10 | blind | The `CreatedOn` tests never cross daylight saving time | medium | Every case is in November, so a conversion with `BaseUtcOffset` passes; 04:30 UTC on Jul 1 is Jun 30 in Chicago only with DST | patch |
| 11 | blind | The handler test doesn't check the Visit date and times on the added Job | low | Only `(Purpose, JobId)` is asserted; a swapped `StartTime` would be caught only by the API tests | patch |
| 12 | blind | Handler paths with no defined result: no Provider, save returns false, read-back is null | false | A signed-in token always has its Provider row; an insert-only save has no loaded row to conflict; nothing deletes a Job yet. Failing loudly there is correct | rejected (false) |
| 13 | blind | Past and overlapping Visit dates are not locked in | low | Past dates are still an open BA question (design note section 7); overlaps are a client-side warning (epic context). The fixed December 2026 dates in the tests become past dates soon, so a "no past date" rule would have to change them anyway | rejected (low) |
| 14 | blind | No check that the `CancellationToken` is passed on | low | Not checked in any existing handler test (CatalogItem, Customer) | rejected (low) |
| 15 | verification-gap | "At most one error per field" never tested with two broken rules | low | Every input breaks one rule per field; separate `if`s would return two errors and pass. Pin: line break before length for description and purpose (as `CatalogItemValidator`), length before characters for the address (as `CustomerValidator`) | patch |
| 16 | verification-gap | A lone `\r`, U+0085 and U+2029 are never tested | low | Only `\n`, `\r\n` and U+2028 are used; an `IsSingleLine` checking two characters passes | patch |
| 17 | verification-gap | Unicode form C for description and purpose is not tested | low | Only trimming is checked; a trim-only `CleanText` passes. The fix is two direct test additions | patch |
| 18 | verification-gap | "First phone" is not told apart from "smallest number" | low | `TwoPhones` has the smaller number first, so ordering by number passes | patch |
| 19 | edge-case | `SaveChangesAsync` returning false has no `CreateJobStatus` | false | Create only inserts; there is no loaded row whose version could conflict | rejected (false) |
| 20 | edge-case | `GetAsync` returning null after a save | low | Only a delete between the save and the read could do it, and no delete exists yet | rejected (low) |
| 21 | edge-case | `ICurrentProvider.ProviderId` null | false | The fallback authorization policy answers `401` before the action, as for every other handler | rejected (false) |
| 22 | edge-case | `providerRepository.FindAsync` returns null | low | Same as row 12: the token's Provider always exists | rejected (low) |
| 23 | edge-case | Saved time zone unknown to the server gives a 500 | false | Sign-up stores only zones `TimeZoneInfo` resolves, and P-23 only `TimeZoneRules` ids | rejected (false) |
| 24 | edge-case | No tie-breaker for two Visits with the same date and start time | low | The order of such a pair could differ between the create answer and a later read; the fix is one line in the `IJobRepository` contract | patch |
| 25 | edge-case | VT and FF are not treated as line breaks | low | Same set as `CatalogItemRules.IsSingleLine`; such characters can't be typed on a phone keyboard | rejected (low) |
| 26 | edge-case | `Assert.Throws<ArgumentException>` refuses subclasses | false | Deliberate, as in 2.4-T1b ("throws exactly `ArgumentException`") | rejected (false) |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings, 0 errors
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- expected: failures only in the new Job tests; the passing set as in the Always list
- `git status` -- expected: `openapi.json` changed but not staged; nothing committed
