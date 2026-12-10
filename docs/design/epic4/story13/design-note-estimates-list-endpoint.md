# Design Note: 4.13-T1. Estimates list endpoint
**Task:** [4.13-T1 Estimates list endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/418) (Story 4.13: "Estimates list in Estimates & Invoices")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-07

## 1. What this touches
One new endpoint, `GET /api/estimates`, that returns every Estimate of the signed-in Provider, of every status, as `{ items }`. It feeds the Estimates tab of the Estimates & Invoices screen (4.13-T2), which searches and groups the rows in the browser, as the Customers and Jobs screens do. **Tests first:** the failing tests and stubs are committed before the implementation, as in the earlier Estimate tasks.

- **Domain:** no change.
- **Application:**
  - a query and its handler (`ListEstimatesQuery`, `ListEstimatesQueryHandler`) in `Estimates/ListEstimates`;
  - a reader contract `IEstimateListReader`, the same shape as `IJobListReader`;
  - the row `EstimateListItem`, whose `ToString()` shows the id only, because `customerName` and `address` are personal data.
- **Infrastructure:** `EstimateListReader` reads the rows through `AppDbContext` in one no-tracking projection query that joins the Job; no Line items are loaded.
- **Api:** a `GET api/estimates` action (`ListEstimates`) on `EstimatesController`, `Cache-Control: no-store`, and the response models `EstimateListResponse` and `EstimateListItemResponse`.
- **Client:** `openapi.json` and the generated client are regenerated. The screen is 4.13-T2.
- **No migration and no new index.** The existing indexes (`ProviderId + Number`, `JobId`) are enough for one Provider's list without paging.

## 2. Data flow
1. The Provider opens the Estimates tab; the client calls `GET /api/estimates` with the access token.
2. The controller sets `Cache-Control: no-store` and calls `ListEstimatesQueryHandler`. The handler takes the Provider from the token (`ICurrentProvider`); a token without one is a bug, not an expected answer.
3. `EstimateListReader` runs one query: `Estimates` joined to `Jobs` on `JobId`, ordered by `CreatedOn` descending, then `Number` descending, projected to the row. The Provider isolation filter of `AppDbContext` adds `ProviderId = current Provider` to the SQL, for both `Estimates` and `Jobs`, so another Provider's rows never come back.
4. Each row carries `id`, `number`, `status`, `createdOn`, `total` (the stored total, tax included), `jobId`, `jobTitle` (the Job's current description, read live), and `customerName` and `address` (copied on the Estimate; `address` is null when empty).
5. The response is `200` with `{ items }`; a new Provider gets `{ items: [] }`. A request without a token is `401`.

## 3. Alternatives

### How to break ties between Estimates made on the same day

#### Option A: Order by `Number` as a string, descending
- **Pros:**
  - one `ORDER BY`, no parsing;
  - the numbers are `E-` plus four digits with zeros on the left (`EstimateRules.FormatNumber`), so the string order is the number order (`E-0047` before `E-0046`).
- **Cons:**
  - it stops matching the number order if the format ever gets more than four digits (after `E-9999`), so a change of format would have to revisit it.

#### Option B: Parse the number out of the text and sort by it
- **Pros:**
  - correct for any length of number.
- **Cons:**
  - the sort cannot use an index and the SQL grows;
  - it solves a problem the format does not have today.

#### Option C: Sort by a new numeric column
- **Pros:**
  - always correct.
- **Cons:**
  - needs a migration and a backfill for a read-only task.

### Where the `jobTitle` comes from

#### Option A: Join the Job in the query
- **Pros:**
  - always the Job's current description, so it follows an Edit Job (3.6), as the issue asks;
  - still one query.
- **Cons:**
  - a join on every list read.

#### Option B: Copy the title onto the Estimate when it is made
- **Pros:**
  - no join.
- **Cons:**
  - goes stale after an Edit Job, and needs a migration and a second place to update.

### An index for `ProviderId + CreatedOn`

#### Option A: No new index
- **Pros:**
  - no migration;
  - one Provider has tens or hundreds of Estimates, and there is no paging.
- **Cons:**
  - the sort is done in memory by SQL Server for each read.

#### Option B: Add `(ProviderId, CreatedOn)` like the Jobs table has
- **Pros:**
  - the sort comes straight from the index.
- **Cons:**
  - a migration and a migration test for a gain that is not measurable at this size.

### The response model

#### Option A: A new `EstimateListItemResponse`
- **Pros:**
  - exactly the fields of the list, with no `version` and no Line items;
  - the shape is the same as `JobListResponse`.
- **Cons:**
  - one more DTO to keep.

#### Option B: Reuse `EstimateSummary` or `EstimateResponse`
- **Pros:**
  - no new type.
- **Cons:**
  - `EstimateSummary` lacks `jobId`, `jobTitle`, `customerName` and `address`; `EstimateResponse` carries Line items and the company block, which the issue says must not be loaded.

## 4. Chosen approach and why
1. **Tie-break: Option A, `Number` as a string, descending.**  
   **Reason:** the format is fixed to `E-` and four digits, so it gives the right order with no extra cost. The data of a Provider is deleted after 2 years, and one Provider will hardly make 10,000 Estimates in that time, so the number never gets a fifth digit. The limit is written in the code comment of the reader, so a later change of the format finds it.

2. **Job title: Option A, join the Job.**  
   **Reason:** the issue requires `jobTitle` to follow an Edit Job while `customerName` stays as copied. A join gives that without a migration.

3. **Index: Option A, none.**  
   **Reason:** no paging and a small number of rows per Provider; the issue does not ask for a migration.

4. **Response: Option A, a new `EstimateListItemResponse` inside `EstimateListResponse { items }`.**  
   **Reason:** the same pattern as `ListJobs` and `ListCustomers`, and the model has exactly the fields the screen needs.

5. **Isolation by the existing `ProviderIsolationFilter`, not an explicit `Where`.**  
   **Reason:** `JobListReader` works the same way, and `AppDbContextModelTests` already guarantees that every Provider-owned entity has the filter. The isolation test (Provider B never sees Provider A's Estimates) proves it for this query.

## 5. Risks and impact
1. **Order by string:** a number of more than four digits (`E-10000`) would sort wrongly among Estimates of the same day. Not reachable in practice: data is deleted after 2 years, and one Provider will hardly make 10,000 Estimates in that time. The comment in the reader says so.
2. **Join with a Job:** an inner join hides an Estimate whose Job is missing. A Job has at most one Estimate and the Estimate is bound to it, so this should not happen; the Every-status test checks that all Estimates come back.
3. **Personal data:** `customerName` and `address` are in the rows. `EstimateListItem.ToString()` shows the id only, nothing is logged, and `Cache-Control: no-store` keeps the answer out of caches.
4. **Isolation:** relies on the global query filter for both tables. The isolation test and the 401 test cover it.
5. **Performance:** no paging, no Line items, one projection query. The size of the answer grows with the number of Estimates; for one Provider this is small, and paging can be added later without changing the row.
6. **Backward compatibility:** a new endpoint and new schemas only; nothing existing changes. `openapi.json` is rewritten by the build and must be committed, and the generated client must be regenerated.

## 6. Technologies
- .NET – 10 (SDK 10.0.403), ASP.NET Core Web API.
- EF Core – 10, SQL Server 2022.
- xUnit and Testcontainers for the tests.
- NSwag – 14 for the Angular client.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour.

- Failing tests (every status, order and same-day tie, fields and null address, the Job's current title, isolation, 401) and stubs - 0.25 h;
- Reader, handler, response models and controller action - 0.5 h;
- `openapi.json` and client regeneration, checks - 0.25 h.
