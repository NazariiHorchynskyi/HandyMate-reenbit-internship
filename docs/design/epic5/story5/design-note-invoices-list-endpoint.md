# Design Note: 5.5-T1. Invoices list endpoint (server)
**Task:** [5.5-T1 Invoices list endpoint (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/483) (Story 5.5: "Invoices list in Estimates & Invoices")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-10

## 1. What this touches
One new endpoint, `GET /api/invoices`, that returns every Invoice of the signed-in Provider, of every status (Pending, Rejected, Paid, Canceled), as `{ items }`. It feeds the Invoices tab of the Estimates & Invoices screen (5.5-T2), which searches and groups the rows in the browser. It is the same task as the Estimates list (4.13-T1) for the other document, so it follows that design. **Tests first:** the failing tests and stubs are committed before the implementation.

- **Domain:** no change.
- **Application:**
  - a query and its handler (`ListInvoicesQuery`, `ListInvoicesQueryHandler`) in `Invoices/ListInvoices`;
  - a reader contract `IInvoiceListReader`, the same shape as `IEstimateListReader`;
  - the row `InvoiceListItem`, whose `ToString()` shows the id only, because `customerName` and `address` are personal data.
- **Infrastructure:** `InvoiceListReader` reads the rows through `AppDbContext` in one no-tracking projection query that joins the Job; no Line items are loaded. It is registered next to `IInvoiceReader`.
- **Api:** a `GET api/invoices` action (`ListInvoices`) on `InvoicesController`, `Cache-Control: no-store`, and the response models `InvoiceListResponse` and `InvoiceListItemResponse`.
- **Client:** `openapi.json` and the generated client are regenerated. The screen is 5.5-T2.
- **No migration and no new index.** The existing indexes (`ProviderId + Number`, `JobId`) are enough for one Provider's list without paging.

## 2. Data flow
1. The Provider opens the Invoices tab; the client calls `GET /api/invoices` with the access token.
2. The controller sets `Cache-Control: no-store` and calls `ListInvoicesQueryHandler`. The handler takes the Provider from the token (`ICurrentProvider`); a token without one is a bug, not an expected answer.
3. `InvoiceListReader` runs one query: `Invoices` joined to `Jobs` on `JobId`, ordered by `CreatedOn` descending, then `Number` by length and then as text, descending, projected to the row. The Provider isolation filter of `AppDbContext` adds `ProviderId = current Provider` to the SQL for both tables, so another Provider's rows never come back.
4. Each row carries `id`, `number`, `status`, `createdOn`, `total` (the stored total, tax included), `jobId`, `jobTitle` (the Job's current description, read live), and `customerName` and `address` (copied on the Invoice; `address` is null when empty).
5. The response is `200` with `{ items }`; a new Provider gets `{ items: [] }`. A request without a token is `401`.

## 3. Alternatives

### Where the rows come from (loading)

#### Option A: One projection query with a join to the Job
- **Pros:**
  - one SQL statement with only the columns the row needs; the Line items are never read;
  - what the issue asks ("one projection query with no Line items loaded"); the same as `EstimateListReader`;
  - no `Include`, so `AsSplitQuery` is not needed either.
- **Cons:**
  - a join on every list read.

#### Option B: Load the Invoices with `Include` and map in memory
- **Pros:**
  - simple to write.
- **Cons:**
  - loads every column and every Line item of every Invoice for a list that shows none of them;
  - breaks the "no Line items loaded" rule of the issue.

#### Option C: Two queries (Invoices, then Jobs by id) joined in memory
- **Pros:**
  - no join in SQL.
- **Cons:**
  - two round trips and hand-made stitching for what one query does.

### Which reader the list goes through

#### Option A: A new `IInvoiceListReader` port
- **Pros:**
  - the same pattern as `IEstimateListReader`, `IJobListReader` and `ICustomerListReader`;
  - `IInvoiceReader` keeps its one job, reading one Invoice with its Line items.
- **Cons:**
  - one more interface and class.

#### Option B: Add a `ListAsync` to `IInvoiceReader`
- **Pros:**
  - no new type.
- **Cons:**
  - mixes two read shapes in one port; every fake of `IInvoiceReader` would have to change.

### How to break ties between Invoices made on the same day

#### Option A: Order by `Number` as a string, descending
- **Pros:**
  - one `ORDER BY`, no parsing;
  - the numbers are `I-` plus four digits with zeros on the left (`InvoiceRules.FormatNumber`), so the string order is the number order (`I-0047` before `I-0046`).
- **Cons:**
  - it stops matching the number order after `I-9999` (`I-10000` sorts between `I-1000` and `I-1001`), silently, and the only guard is an assumption about how long data is kept (found in the pull request review).

#### Option A2: Order by the length of `Number`, then as a string, descending
- **Pros:**
  - still one `ORDER BY`, no parsing; EF translates `Length` to `LEN`;
  - a longer number with the same `I-` prefix is always the bigger one, so the order is right for any length (`I-10000` before `I-9999`);
  - no limit to remember or to write in a comment.
- **Cons:**
  - one more sort key; the sort cannot use an index, as in the other options (there is no index on `CreatedOn`).

#### Option B: Parse the number out of the text and sort by it
- **Pros:**
  - correct for any length of number.
- **Cons:**
  - the sort cannot use an index and the SQL grows; it solves a problem the format does not have today.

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

#### Option B: Copy the title onto the Invoice when it is made
- **Pros:**
  - no join.
- **Cons:**
  - goes stale after an Edit Job; needs a migration and a second place to update.

### An index for `ProviderId + CreatedOn`

#### Option A: No new index
- **Pros:**
  - no migration; one Provider has tens or hundreds of Invoices and there is no paging.
- **Cons:**
  - SQL Server sorts in memory on each read.

#### Option B: Add `(ProviderId, CreatedOn)`
- **Pros:**
  - the sort comes straight from the index.
- **Cons:**
  - a migration and a migration test for a gain that is not measurable at this size.

### The response model

#### Option A: A new `InvoiceListItemResponse`
- **Pros:**
  - exactly the fields of the list, with no `version` and no Line items;
  - the same shape as `EstimateListResponse` and `JobListResponse`.
- **Cons:**
  - one more DTO to keep.

#### Option B: Reuse `InvoiceSummaryResponse` or `InvoiceResponse`
- **Pros:**
  - no new type.
- **Cons:**
  - `InvoiceSummaryResponse` has a `version` but lacks `jobId`, `jobTitle`, `customerName` and `address`; `InvoiceResponse` carries Line items, which the issue says must not be loaded.

### How the tests get the Rejected, Paid and Canceled statuses

#### Option A: Set the status with SQL in the test
- **Pros:**
  - the same way the Estimate tests do it (`UPDATE Estimates SET Status = ...`);
  - no change in production code.
- **Cons:**
  - the test knows the column name; the status is written by its enum name, which the `CK_Invoices_Status` check enforces.

#### Option B: Add a status-change method to `Invoice`
- **Pros:**
  - no SQL in the tests.
- **Cons:**
  - the server creates only Pending Invoices today (Rejected, Paid and Canceled come with Stories 5.4, 5.10 and 5.11); a method added only for tests would be written before its rules are known.

## 4. Chosen approach and why
1. **Loading: Option A, one projection query with a join to the Job.**  
   **Reason:** it is what the issue asks and what the Estimates list does. It reads only the columns of the row, so no Line items are loaded, and there is no collection to load, so `AsSplitQuery` is not needed.

2. **Reader: Option A, a new `IInvoiceListReader`.**  
   **Reason:** the same pattern as the other lists, and it keeps `IInvoiceReader` small.

3. **Tie-break: Option A2, the length of `Number`, then `Number` as a string, descending (changed after the pull request review; it was Option A).**  
   **Reason:** it keeps the one query and the one `ORDER BY`, and the order stays right after `I-9999`, so the result does not depend on an assumption about how many Invoices a Provider makes or how long data is kept. Option A would have failed silently with a wrong order.

4. **Job title: Option A, join the Job.**  
   **Reason:** the issue requires `jobTitle` to follow an Edit Job while `customerName` stays as copied. A join gives that without a migration.

5. **Index: Option A, none.**  
   **Reason:** no paging and a small number of rows per Provider; the issue does not ask for a migration.

6. **Response: Option A, a new `InvoiceListItemResponse` inside `InvoiceListResponse { items }`.**  
   **Reason:** the same pattern as the other lists, with exactly the fields the screen needs.

7. **Statuses in tests: Option A, SQL in the test.**  
   **Reason:** it is the prepared way of the Estimate tests, and production code gets no method that nothing uses yet.

8. **Isolation by the existing `ProviderIsolationFilter`, not an explicit `Where`.**  
   **Reason:** the other list readers work the same way, and `AppDbContextModelTests` already guarantees that every Provider-owned entity has the filter. The isolation test (Provider B never sees Provider A's Invoices) proves it for this query.

## 5. Risks and impact
1. **Order by number text:** the length comes first, so a number of more than four digits (`I-10000`) sorts right among Invoices of the same day. A test sets such a number and checks the order. The text part relies on the zeros on the left that `InvoiceRules.FormatNumber` writes; a change of that format must revisit the reader.
2. **Join with a Job:** an inner join hides an Invoice whose Job is missing. The foreign key is `Restrict` and `JobRepository.Remove` deletes a Pending Invoice together with its Job, so an Invoice without a Job cannot exist; the every-status test checks that all Invoices come back.
3. **Both ways of creating:** an Invoice made from an approval (5.1) and a direct one (5.2) must both be listed, and in both `customerName` and `address` are the stored copies. Two tests cover this, one for each way.
4. **A Job with an Estimate and an Invoice:** after an approval the Job's Estimate stays in the Estimates list and its Invoice appears in the Invoices list. This is expected, not a duplicate.
5. **Personal data:** `customerName` and `address` are in the rows. `InvoiceListItem.ToString()` shows the id only, nothing is logged, and `Cache-Control: no-store` keeps the answer out of caches.
6. **Isolation:** relies on the global query filter for both tables. The isolation test and the 401 test cover it.
7. **Performance:** no paging, no Line items, one projection query. The answer grows with the number of Invoices; for one Provider this is small, and paging can be added later without changing the row.
8. **Backward compatibility:** a new endpoint and new schemas only; nothing existing changes. `openapi.json` is rewritten by the build and must be committed, and the generated client must be regenerated.
9. **Later statuses:** Rejected, Paid and Canceled are set by SQL in tests until Stories 5.4, 5.10 and 5.11 can make them. If an enum value is renamed, the SQL in these tests and the `CK_Invoices_Status` check must follow.

## 6. Technologies
- .NET – 10 (SDK 10.0.403), ASP.NET Core Web API.
- EF Core – 10, SQL Server 2022.
- xUnit and Testcontainers for the tests.
- NSwag – 14 for the Angular client.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1.5 Hours.

- Failing tests (every status, order and same-day tie, fields and null address, the Job's current title, both ways of creating, isolation, 401) and stubs - 0.5 h;
- Reader, handler, response models and controller action - 0.5 h;
- `openapi.json` and client regeneration, `.claude/rules/server.md`, checks - 0.5 h.
