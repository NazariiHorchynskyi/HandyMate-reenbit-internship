# Design Note: 3.1-T1a. Tests: Job model, migration and endpoints to create and read a Job
**Task:** [3.1-T1a Tests: Job model, migration and endpoints to create and read a Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/211) (Story 3.1: "Add Job and New Job Form")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-24

## 1. What this touches
**Server only, tests first.** This task writes the stubs and the failing tests for 3.1-T1b ([#212](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212)): a `Job` of one Customer of one Provider, with 1 to 5 `Visit`s, created by `POST /api/jobs` and read by `GET /api/jobs/{id}`. The stubs fix the contract in section 4.1 (types, methods, routes, error codes). Every method body throws `NotImplementedException` and every controller action returns `501`. 3.1-T1b writes the bodies, the EF Core configuration, the migration, `openapi.json`, the regenerated client and the texts in `error-messages.ts`, without changing what the tests expect.

Everything follows the Customer and CatalogItem pattern (Design Notes 2.1-T2, 2.4-T1a): `IProviderOwned` isolation, a `Version` concurrency token, field error codes from the Application layer, `Cache-Control: no-store`.

**Not in this task:** editing a Job, the Visit endpoints (3.3-T1), the Jobs list (3.7), other statuses (3.5), deleting a Job (3.6), any client change.

## 2. Data flow
1. The client sends `POST /api/jobs` with `{ customerId, address, description, visits: [{ date, startTime, endTime, purpose }] }`. The Provider comes only from the access token (`ICurrentProvider`).
2. `JobValidator` checks the input before anything is loaded and returns every field error at once (`400 validation.failed`).
3. The handler checks that the Customer exists through the isolation query filter. A missing id and another Provider's Customer both give `job.customer_not_found` on `customerId` (`400`).
4. The handler reads the Provider's time zone and calls `Job.Create`, which sets `Status = Active`, `CreatedOn` = today in that time zone, `Version = 0`, the trimmed description, the address as a copy (not a link to the Customer's Address) and the Visits.
5. The Job and its Visits are added and saved with one `SaveChanges`, so in one transaction.
6. The handler reads the saved Job back (step 7). The answer is `201` with `Location` and the Job: `id`, `status`, `createdOn`, `customer { id, name, email, phone }`, `address`, `description`, `visits` (sorted by date, then start time, then id), `version`.
7. `GET /api/jobs/{id}` returns the same body with `200` and `no-store`; a missing id and another Provider's Job are both `404 resource.not_found`.

## 3. Alternatives

### A. Visit: owned rows without an id, or an entity with its own id
#### Option A1: owned collection, key `(JobId, Position)`, as the Customer phones
- **Pros:**
  - Fewer types.
- **Cons:**
  - 3.3-T1b needs `PUT` and `DELETE /api/jobs/{jobId}/visits/{visitId}` and a `Version` on each Visit; a position changes when a Visit is deleted.
#### Option A2: `Visit` with its own `Id`, in a `Visits` table with `JobId`
- **Pros:**
  - Ready for 3.3 without a schema change of the key.
- **Cons:**
  - One more table configuration now.

### B. Is `Visit` `IProviderOwned`
#### Option B1: `Visit` has its own `ProviderId`
- **Cons:**
  - The same value stored twice; a Visit could point to a Job of another Provider unless more guards are written.
#### Option B2: no `ProviderId`; a Visit is reached only through its Job
- **Pros:**
  - The Job's query filter isolates its Visits; 3.3 routes always name the Job first.
- **Cons:**
  - A direct query on `Visits` is not filtered; nothing may query them without the Job.

### C. Where "today in the Provider's time zone" comes from
#### Option C1: the client sends `createdOn`
- **Cons:**
  - The server trusts the phone's clock and time zone.
#### Option C2: a time zone claim in the access token
- **Cons:**
  - Stale for up to the token's life after the Provider changes the time zone (1.8).
#### Option C3: the handler reads `Provider.TimeZoneId` (`IProviderRepository.FindAsync`) and `Job.Create` turns the UTC time into the local date
- **Pros:**
  - Always the saved time zone; the Domain test checks the conversion without a database.
- **Cons:**
  - One more read on create; the conversion needs the time zone data in the container (risk 3).

### D. Unknown or foreign Customer: `404` or a field error
#### Option D1: `404 resource.not_found`
- **Cons:**
  - The client would read it as "the Job is not found"; the form can't show it under the Customer row.
#### Option D2: `400 validation.failed` with `job.customer_not_found` on `customerId`
- **Pros:**
  - The issue's code; the form shows it under the Customer row; the same answer for a missing and a foreign id, so nothing leaks.

### E. Delete actions of the foreign keys
SQL Server refuses two cascade paths to one table: `Providers → Customers → Jobs` and `Providers → Jobs`.
#### Option E1: `Jobs → Customers` NO ACTION, `Jobs → Providers` CASCADE, `Visits → Jobs` CASCADE
- **Pros:**
  - A Customer is never deleted (2.3, `NoCustomerDeleteTests`), so NO ACTION costs nothing; deleting a Job removes its Visits (the issue).
#### Option E2: `Jobs → Customers` CASCADE, `Jobs → Providers` NO ACTION
- **Cons:**
  - Deleting a Provider would be refused while it has Jobs.

### F. Where the Visits are sorted
#### Option F1: in SQL in the repository
The repository reads the Job as `JobDetails` in one no-tracking query, with the Visits in `ORDER BY Date, StartTime`. Create reads the saved Job back through the same method, so both endpoints answer with one read model.
- **Pros:**
  - The database sorts, using the `JobId` index; one place for the order, as the CatalogItem list (2.4-T1a, A2).
  - The create answer is exactly what a later read returns.
- **Cons:**
  - The handler test with a substituted repository can't check the order, which the issue lists under the handler tests; the API tests check it instead.
  - One more query on create.
#### Option F2: in `JobDetails.From(job, customer)`, which the handler calls
- **Pros:**
  - The handler test checks it.
- **Cons:**
  - The order lives in C#, away from the query; every later read (the Jobs list, 3.7) has to remember to call `From`.

### G. Where the migration test gets its schema
As in 2.4-T1a: the tests read the shared, fully migrated test database (`INFORMATION_SCHEMA`, `sys.indexes`, `sys.foreign_keys`) and name no migration, so they compile now and fail on an empty result. No "existing data survives" test: the migration only adds tables.

## 4. Chosen approach and why
1. **A2 + B2:** `Visit` has its own id and is isolated through its Job. **Reason:** 3.3 edits and deletes one Visit by id.
2. **C3:** the Provider's saved time zone. **Reason:** the date never depends on the phone.
3. **D2:** `job.customer_not_found` as a field error; an archived Customer is accepted. **Reason:** shown where the Provider can fix it.
4. **E1:** NO ACTION from Customers, CASCADE from Providers and to Visits. **Reason:** the only set SQL Server accepts.
5. **F1:** sorted in SQL; create reads the saved Job back. **Reason:** one query for both answers; the order is checked in the API tests.
6. **`status` as `"Active"`**, as every enum in the API today.

### 4.1 Contract (3.1-T1b keeps it)
- **Domain** (`Domain/Jobs/`): `JobStatus { Active }`; `JobRules` (description and purpose 100, 1–5 Visits; the address uses the Customer address rules: `CustomerRules.CleanText`, up to 250, `IsValidAddressText`); `Job : IProviderOwned` with `Create(providerId, customerId, utcNow, timeZoneId, address, description, visits)`, which throws `ArgumentException` on a broken rule; `Visit` (`Id`, `JobId`, `Date`, `StartTime`, `EndTime`, `Purpose`), created only by `Job.Create`.
- **Application** (`Application/Jobs/`): `JobInput` and `VisitCardInput` (nullable fields); `JobValidator`, `JobErrorCodes`, `JobError`; `JobDetails`, `JobCustomer` (id, name, email, first phone; no private notes), `VisitDetails`; `CreateJobResult`; `IJobRepository` (`Add`, `GetAsync` with the Visits sorted, `CustomerExistsAsync`, `SaveChangesAsync`); `CreateJob/` and `GetJob/` command, query and handlers.
- **Infrastructure:** a `JobRepository` stub that throws, registered so the API answers `501`; no `DbSet` until 3.1-T1b. 3.1-T1b maps `Visit` as an owned collection of `Job` (table `Visits`, its own `Id` key, `JobId` as the owner key), so the existing `AppDbContextModelTests` isolation check covers it through its Job and its allowlist stays as it is.
- **Api:** `JobsController` (`POST /api/jobs` → `201` with `Location` and the Job in the body; `GET /api/jobs/{id}`); `CreateJobRequest`, `CreateVisitRequest`, `JobResponse`, `JobCustomerResponse`, `VisitResponse`; dates `"2026-11-25"`, times `"14:30:00"`, no time zone; the codes in `ErrorCodes`. NSwag generates `JobsClient.createJob` and `getJob`.

### 4.2 Error codes
| Field | Codes |
|---|---|
| `customerId` | `job.customer_required`, `job.customer_not_found` |
| `description` | `job.description_required`, `job.description_too_long` (over 100), `job.description_invalid` (line break) |
| `address` | `job.address_too_long` (over 250), `job.address_invalid` (a character the Customer address rule refuses); empty is fine |
| `visits` | `job.visits_required`, `job.too_many_visits` (over 5) |
| `visits[i].*` | `visit.date_required`, `visit.start_time_required`, `visit.end_time_required`, `visit.end_not_after_start`, `visit.purpose_required`, `visit.purpose_too_long`, `visit.purpose_invalid` |

`job.description_invalid` and `visit.purpose_invalid` are added because the issue calls line breaks invalid but gives no code. `job.address_invalid` is added because the Job address keeps the Customer address rules (BA decision).

### 4.3 Schema
- `Jobs`: `Address nvarchar(250) null`, `Description nvarchar(100)`, `Status nvarchar(20)`, `CreatedOn date`, `Version int` default 0; index `(ProviderId, CreatedOn)`; FK to `Providers` CASCADE, to `Customers` NO ACTION.
- `Visits`: `Date date`, `StartTime time`, `EndTime time`, `Purpose nvarchar(100)`; FK to `Jobs` CASCADE.

### 4.4 Tests
- **Domain** `JobTests`: every field of the issue, `CreatedOn` in the Provider's time zone, each Visit has the Job's id, `IProviderOwned`, guards.
- **Application** `JobValidatorTests`: one test per rule of the issue plus the two added codes. `CreateJobCommandHandlerTests`: one `Add` and one save, the read-back answer, invalid input, unknown Customer. `GetJobQueryHandlerTests`: found, not found.
- **Infrastructure** `AddJobsMigrationTests`: columns, index, foreign keys.
- **Api** `JobsControllerTests`: create and read, Visit order, every code, the unreadable body, address independence, isolation, `No_token_returns_401`. `ErrorCodesTests`: the codes are published.

Already passing: `IProviderOwned`, the 401 theory, the unreadable body, the published codes. Everything else fails.

### 4.5 PRs
About 2,000 lines, so two PRs, as 2.4-T1a: **PR 1** `task/job-model-tests-#211` (Domain and Application) → `feature/3.1-add-job-and-new-job-form`; **PR 2** `task/job-api-tests-#211` (Infrastructure and Api) → PR 1's branch. 3.1-T1b branches from PR 1's branch.

## 5. Risks and impact
1. **Contract drift:** a changed signature or field name in 3.1-T1b breaks the tests and the client generated later. Section 4.1 is the contract; a change is agreed first and written here.
2. **CI red by design** on these branches until 3.1-T1b; they must not reach `feature/3.1-add-job-and-new-job-form` alone.
3. **Time zone data:** `TimeZoneInfo.FindSystemTimeZoneById` with an IANA id needs ICU on Windows and `tzdata` in the Linux image. The Domain test runs on both; 3.1-T1b checks the `api` image once by hand. A Provider with a zone outside the US list (`Europe/Kyiv` from an old sign-up) still gets a valid date.
4. **Unfiltered Visits (B2):** a query on `Visits` without its Job sees every Provider's rows. 3.3-T1b must always load the Job first; the API isolation tests of 3.3 cover it.
5. **`openapi.json`** is rewritten by every build with the controller stub; it is never staged in 3.1-T1a, 3.1-T1b commits it.
6. **Existing functionality:** only new types, plus entries in `ErrorCodes` and both `DependencyInjection` files. The `AppDbContextModelTests` isolation check picks up `Job` once 3.1-T1b adds it to the model.

## 6. Technologies
Only what the project already uses:
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (`DateOnly` → `date`, `TimeOnly` → `time`), SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** a Visit date in the past on a new Job. Proposed: allowed, no check (as 3.3-T1b open question 1).
- **Acceptance criteria:** a Visit date far in the future, for example a mistyped year such as 2062 or 9999. Proposed: no limit for now; the date picker makes a wrong year unlikely.
- **Requirements:** a Visit that runs past midnight, for example an emergency call from 10:00 PM to 1:00 AM. Today the end must be later than the start on the same day, so it is refused as `visit.end_not_after_start`. Proposed: keep the rule; the Provider adds two Visits (10:00 PM–11:59 PM and 12:00 AM–1:00 AM).
- **Acceptance criteria:** `job.customer_not_found` together with other field errors. Today the Customer is checked only when every field is valid, so a Provider who fixes the other fields sees "This customer is no longer available" only on the second Save. Proposed: keep it; it happens only with a wrong or stale Customer id, which the Choose customer screen doesn't produce.


## 8. Estimate
**3 hours.** 2.4-T1a (one flat entity, 7 codes, 61 tests) was estimated at 2.5 h and took about 1 h 10 min. This task has two entities, 16 codes, the time zone date and a two-table migration, so about the same number of tests again plus the Visit cases.

- design note: 0.5 h;
- stubs (Domain, Application, Api, Infrastructure): 0.75 h;
- Domain and validator tests: 0.5 h;
- handler, migration and API tests: 0.75 h;
- checks and the split into two PRs: 0.5 h.
