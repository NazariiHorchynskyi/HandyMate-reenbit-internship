# Design Note: 3.7-T1. Jobs list endpoint
**Task:** [3.7-T1 Jobs list endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/309) (Story 3.7: "Jobs list: tabs, groups and search")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-29

## 1. What this touches
One read endpoint for the Jobs screen, `GET /api/jobs`. It returns all of the signed-in Provider's Jobs in one answer, with the Provider's local date, so the client can build the Active, Completed and Canceled tabs, the groups and the search itself, as for Customers and My Items. There is no paging and no search parameter. Server only, **tests first**: commit (a) has the failing tests and the stubs, commit (b) the code, `openapi.json` and the regenerated client. The Jobs screen is 3.7-T2 and Home is Story 3.8; neither is built here.

- **Application** (`Application/Jobs/ListJobs/`): `ListJobsQuery`, `ListJobsQueryHandler`, the port `IJobListReader`, and the read models `JobList`, `JobListItem` and `JobListVisit`.
- **Infrastructure:** `JobListReader` (one SQL query with a projection) and its registration. No migration: the indexes it needs exist.
- **Api:** `GET` in `JobsController` (`no-store`), `JobListResponse`, `JobListItemResponse` and `JobListVisitResponse`.
- **Contract and client:** `openapi.json` and the generated client (a new `listJobs` method on `JobsClient`).

`JobRules.IsVisitLocked` is not used and not changed: it locks a Visit at midnight after its day, while the card's "over" comes at the Visit's end. `JobRules.NowIn` gives the Provider's local now.

## 2. Data flow
1. The client calls `GET /api/jobs` when the Jobs screen opens. JwtBearer checks the token; without a valid one the answer is `401 auth.unauthorized`.
2. `ListJobsQueryHandler` reads the Provider's time zone (`IProviderReader.FindTimeZoneAsync`) and the time from `TimeProvider`, and gets the local now with `JobRules.NowIn`. Today is its date.
3. `JobListReader` gets that local now and splits it into today, yesterday and the time of day. It runs one query through `dbContext.Jobs`, so the isolation filter adds the Provider to the SQL. Each row is a projection: the Job's fields, the Customer's name and phones, and the next and the last Visit, each read by a subquery that returns one Visit. No Job and no list of Visits is loaded.
4. The handler returns `today` and the rows; the action answers `200` with `{ today, items }` and `Cache-Control: no-store`. A Provider with no Jobs gets `{ today, items: [] }`.

**The contract:**

| Field | Type | Null? | Value |
| --- | --- | --- | --- |
| `today` | date, `2026-11-29` | no | The Provider's local date |
| `items` | array | no | The rows; empty when none |
| `items[].id` | uuid | no | The Job id |
| `items[].description` | string | no | The Job description |
| `items[].status` | `Active`, `Completed`, `Canceled` | no | As in `JobResponse`: the enum name as a string |
| `items[].address` | string | yes | The Job's own address; null when none |
| `items[].customerName` | string | no | The Customer's name |
| `items[].customerPhones` | string[] | no | Every phone as 10 digits, in saved order; empty when none |
| `items[].nextVisit` | Visit summary | yes | The earliest Visit not yet over |
| `items[].lastVisit` | Visit summary | yes | The latest Visit, only when every Visit is over |
| `items[].paidOn` | date | yes | Set for a Completed Job |
| `items[].canceledOn` | date | yes | Set for a Canceled Job |

A Visit summary is `{ date, startTime, endTime, purpose }`, written like `VisitResponse`: `2026-11-30`, `08:00:00`, `09:00:00`, and an end earlier than the start means the next day. There is no Visit id or version: the row only opens the Job screen.

**When a Visit is over.** A Visit ends at `date + endTime`, or a day later when `endTime < startTime`. It is over once its end is **at or before** the local now; a Visit that ends at 9:00 is over at 9:00:00. Only this `>=` comparison is shared with `IsVisitLocked`, which also waits for midnight after the Visit's day (section 1). As a condition SQL can run, with today `T`, yesterday `Y` and the time now `t`, a Visit is **not over** when:

- `Date > T` (any later day);
- or `Date = T` and (`EndTime < StartTime` (it ends tomorrow) or `EndTime > t`);
- or `Date = Y` and `EndTime < StartTime` and `EndTime > t` (yesterday's Visit past midnight, still running).

Older days are always over. The values come from `NowIn`, so a daylight saving change is handled where it already is.

**Example**, now 10:00 AM on 11/29, Visits 11/28 8:00–9:00, 11/29 8:00–9:00 and 11/30 8:00–9:00: `nextVisit` is 11/30, `lastVisit` is null. At 8:30 AM `nextVisit` is 11/29. At 10:00 AM on 12/01 `nextVisit` is null and `lastVisit` is 11/30. A Visit 11/28 10:00 PM–1:00 AM is the `nextVisit` at 12:30 AM on 11/29 and over at 1:00 AM.

**The SQL** (from `ToQueryString()` for the chosen shape, 3D Option C):

```sql
SELECT [j].[Id], [j].[Description], [j].[Status], [j].[Address], [c0].[Name], [c0].[Id], [c1].[Number], [c1].[CustomerId], [c1].[Position], [j].[PaidOn], [j].[CanceledOn], [v3].[Date], [v3].[StartTime], [v3].[EndTime], [v3].[Purpose], [v3].[c], [v4].[Date], [v4].[StartTime], [v4].[EndTime], [v4].[Purpose], [v4].[c]
FROM [Jobs] AS [j]
INNER JOIN (
    SELECT [c].[Id], [c].[Name]
    FROM [Customers] AS [c]
    WHERE @ef_filter__p2 = CAST(1 AS bit) AND [c].[ProviderId] = @ef_filter__CurrentProviderId
) AS [c0] ON [j].[CustomerId] = [c0].[Id]
LEFT JOIN [CustomerPhones] AS [c1] ON [c0].[Id] = [c1].[CustomerId]
OUTER APPLY (
    SELECT TOP(1) [v].[Date], [v].[StartTime], [v].[EndTime], [v].[Purpose], 1 AS [c]
    FROM [Visits] AS [v]
    WHERE [j].[Id] = [v].[JobId] AND [v].[Id] = (
        SELECT TOP(1) [v0].[Id]
        FROM [Visits] AS [v0]
        WHERE [j].[Id] = [v0].[JobId] AND ([v0].[Date] > @today OR ([v0].[Date] = @today AND ([v0].[EndTime] < [v0].[StartTime] OR [v0].[EndTime] > @time)) OR ([v0].[Date] = @yesterday AND [v0].[EndTime] < [v0].[StartTime] AND [v0].[EndTime] > @time))
        ORDER BY [v0].[Date], [v0].[StartTime], [v0].[Position])
) AS [v3]
OUTER APPLY (
    SELECT TOP(1) [v1].[Date], [v1].[StartTime], [v1].[EndTime], [v1].[Purpose], 1 AS [c]
    FROM [Visits] AS [v1]
    WHERE [j].[Id] = [v1].[JobId] AND [v1].[Id] = (
        SELECT TOP(1) [v2].[Id]
        FROM [Visits] AS [v2]
        WHERE [j].[Id] = [v2].[JobId]
        ORDER BY [v2].[Date] DESC, [v2].[StartTime] DESC, [v2].[Position] DESC)
) AS [v4]
WHERE @ef_filter__p2 = CAST(1 AS bit) AND [j].[ProviderId] = @ef_filter__CurrentProviderId
ORDER BY [j].[CreatedOn] DESC, [j].[Id], [c0].[Id], [c1].[Position]
```

The last ordering columns (`[c0].[Id]`, `[c1].[Position]`) are added by EF Core to read the phones. `lastVisit` is set to null in C# when `nextVisit` is not null (3C).

## 3. Alternatives

### A. The boundary: is a Visit whose end equals now over?

#### Option A: over at its end (`end <= now`)
- **Pros:**
  - The same `>=` comparison as `IsVisitLocked`; at 9:00 the 8:00–9:00 Visit has ended.
- **Cons:**
  - None found.

#### Option B: still running at its end (`end < now`)
- **Cons:**
  - Two rules in the code that differ by one tick, with no reason from the card.

### B. Which Visit is "the latest"

#### Option A: by date, then start time, then the order entered, descending
- **Pros:**
  - It is the last Visit in the order the Job screen shows (date, start, Position), so the row and the Job screen agree.
  - The same ordering columns as `nextVisit`, only reversed.
- **Cons:**
  - With two overlapping Visits on one day (6:00 AM–5:00 PM and 7:00–8:00 AM), the 7:00 one is "latest" although the other ends later.

#### Option B: by the end (date + end time, plus a day past midnight)
- **Pros:**
  - The Visit that finished last.
- **Cons:**
  - The end must be computed in SQL; the row could disagree with the last card on the Job screen.

### C. Is `lastVisit` sent also when `nextVisit` is set?

#### Option A: only when every Visit is over; otherwise null
- **Pros:**
  - Exactly one of the two is set for a Job with Visits, so the client's rule is plain: `nextVisit` puts the Job in a date group, `lastVisit` under **Not paid** (or as the row's date in Completed and Canceled).
  - It matches the card: "used when every Visit is over".
- **Cons:**
  - A later screen that wants "the last Visit" always would need a change.

#### Option B: always the latest Visit
- **Cons:**
  - With future Visits, "the latest" is the furthest future one, which no screen shows; the client must still check `nextVisit` first.

### D. How the next and the last Visit are read

#### Option A: load the Visits of every Job and pick in C#
- **Cons:**
  - Against the card ("no Job loaded with all its Visits"); every Visit's purpose crosses the wire.

#### Option B: `FirstOrDefault()` of a projected Visit (EF Core's default shape)
- **Pros:**
  - The shortest LINQ.
- **Cons:**
  - EF Core turns it into `LEFT JOIN (... ROW_NUMBER() OVER (PARTITION BY JobId ...) FROM Visits)`. The windowed subquery has no Provider and no Job condition, so SQL Server may number every Visit of every Provider before the join. That grows with the whole table, not with one Provider.

#### Option C: the Visit's id by a `TOP(1)` subquery, then that Visit by `OUTER APPLY`
- **Pros:**
  - Every read of `Visits` is `WHERE [j].[Id] = [v].[JobId]`: a seek on `IX_Visits_JobId` per Job, at most 5 rows. It grows only with the Provider's own Jobs.
  - Still one query and a short LINQ (a `let` for each id).
- **Cons:**
  - The SQL reads `Visits` twice per summary (the id, then the row), each a seek on at most 5 rows.

### E. The row order

#### Option A: newest Job first (`CreatedOn` descending, then `Id`)
- **Pros:**
  - Stable for equal days; served by the existing index `(ProviderId, CreatedOn)`, which was added for this list.
- **Cons:**
  - None: the client sorts each tab its own way.

#### Option B: no order
- **Cons:**
  - Rows could come in a different order on each load, and tests could not compare lists.

## 4. Chosen approach and why
1. **A. Option A, over at its end.**  
   **Reason:** the same `>=` comparison `IsVisitLocked` already uses at a Visit's end; a test checks a Visit ending exactly now.
2. **B. Option A, by date, start time and order entered.**  
   **Reason:** the row shows the same Visit as the last card on the Job screen; for the BA (section 7).
3. **C. Option A, `lastVisit` only when every Visit is over.**  
   **Reason:** the card says so, and the client gets one clear rule; for the BA (section 7).
4. **D. Option C, `TOP(1)` id plus `OUTER APPLY`.**  
   **Reason:** the cost depends only on the Provider's own Jobs; the default shape may scan all Visits of all Providers.
5. **E. Option A, newest first.**  
   **Reason:** a stable answer at no cost, from the index the list was given.

**Endpoint:** `GET /api/jobs` returns `200`, `401` or `500`; it takes no parameters and has no `400`. Nothing is logged: names and phones are personal data. The read model records print only the id, as `CustomerListItem` does.

**Layers**, as the Customer list: `ListJobsQuery` (no fields) → `ListJobsQueryHandler(IJobListReader, IProviderReader, ICurrentProvider, TimeProvider)` → `IJobListReader.ListAsync(DateTime localNow, ...)` in Application → `JobListReader` in Infrastructure → the `ListJobs` action with `no-store`. The handler owns "now" (the clock and the time zone); the reader owns the SQL rule for "over".

**NFR13 and indexes.** A one-person business does a few Jobs a day: about 1,000 to 1,500 Jobs a year, with up to 5 Visits each. The query seeks the Provider's Jobs on `IX_Jobs_ProviderId_CreatedOn` (already in the right order), the Customer by its key, the phones by their key `(CustomerId, Position)`, and the Visits on `IX_Visits_JobId`. So no new index is needed. At 1,000 Jobs the answer is about 300 KB of JSON (no compression), a fraction of a second on 4G, inside the 3 s.

## 5. Risks and impact
1. **Time zone and "now".** A wrong zone moves Jobs between Today and Tomorrow or into **Not paid** too early. Covered by the handler test at 11:30 PM in Los Angeles (already the next day in UTC) and by reader tests with fixed local times.
2. **Past midnight.** A Visit 10:00 PM–1:00 AM of yesterday must stay the next Visit until 1:00 AM. Covered by reader tests at 12:30 AM and at 1:00 AM.
3. **Isolation.** The query goes through `dbContext.Jobs` and the Customer join through `dbContext.Customers`, both with the isolation filter, and never `IgnoreQueryFilters`. Tests: two Providers, and nobody signed in gets nothing.
4. **Size.** No paging, as the card says. After several years a Provider may have thousands of Jobs; then the answer needs paging or server filtering by tab. Not needed for the MVP.
5. **The list is a snapshot.** A Visit that ends while the screen is open stays "next" until the next load. The client reloads on open.
6. **Commit (a) and `openapi.json`.** The build in commit (a) rewrites `openapi.json` with the new action. It is left out of commit (a) and committed with the client in commit (b), so CI's "no diff" check passes only from commit (b).
7. **Merges.** `JobsController`, `openapi.json` and the generated client are also changed by 3.6 (edit and delete a Job). Whichever merges second regenerates them.
8. **A Job with no Visits** can't be made (1 to 5 are required and the last one can't be deleted); both summaries are then null. One reader test makes it by deleting the Visits in SQL.

**Tests** (every card test, and its layer):

| Card test | Layer |
| --- | --- |
| Empty list → `{ today, items: [] }` | Reader (empty) and API (`200`, `no-store`, the two property names, `today` = today in Chicago) |
| `today` follows the time zone (11:30 PM in Los Angeles, next day in UTC) | Handler with a fixed clock: `today` and the local now passed to the reader |
| Yesterday, today 8:00–9:00, tomorrow: at 10:00 AM → tomorrow; at 8:30 AM → today | Reader (theory over the two times); `lastVisit` null |
| End equals now (9:00) → over | Reader |
| Every Visit over → `nextVisit` null, `lastVisit` the latest | Reader, including two overlapping Visits on one day (decision B) |
| 10:00 PM–1:00 AM not over at 12:30 AM the next day | Reader; and over at 1:00 AM |
| `paidOn` and `canceledOn` for Completed and Canceled | Reader (`Complete` and `Cancel` in the Domain) and API (cancel endpoint; Completed in the database, as the 3.5 tests do); status words |
| Address null when empty; phones the Customer's, empty when none | Reader and API (10 digits, saved order) |
| Isolation; nobody signed in | Reader and API (Provider B gets `items: []`) |
| No token → 401 | API |
| One query, no Visit list loaded | Reader: exactly one SQL command, with `OUTER APPLY` and no `ROW_NUMBER` |
| Stable order | Reader: newest `CreatedOn` first, then `Id` |
| Handler returns the reader's rows | Handler (NSubstitute) |

Reader tests run on the SQL Server container with a fixed local now and Jobs created with an earlier `utcNow`, so "yesterday" Visits are valid. API tests use the real clock held still, because the token is checked against the system clock; so their Visits are in the future.

**Failing first** (as 3.5-T1a did): commit (a) has the real records, port, DTOs and DI registrations, so everything compiles; `ListJobsQueryHandler.HandleAsync` and `JobListReader.ListAsync` throw `NotImplementedException`, and the action answers `501`. Each new test then fails on its assertion or the exception, never on compiling; the `401` test may already pass (the auth runs before the action). Every older test passes.

## 6. Technologies
Nothing new.
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (a projection with correlated subqueries), SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, `Microsoft.AspNetCore.Mvc.Testing` 10.0.14, Testcontainers.MsSql 4.16.0.
- NSwag 14 for the client.

## 7. Questions for the BA/QA intern
- **Requirements:** the next Visit is the earliest one not yet over, and "over" comes at the Visit's end (the card's open point). A Visit that ends exactly now counts as over. Is that what the Active groups should use?
- **Requirements:** `lastVisit` is the last Visit in the Job screen's order (date, then start time) and is sent only when every Visit is over. With two overlapping Visits on one day, it is the one that starts later, not the one that ends later. Is that acceptable?
- **Testing:** a Completed Job can't be made through the API before Epic 8; QA makes one in the test database.

## 8. Estimate
**3 hours**, compared with the Customer list endpoint (one read endpoint with a projection, estimated 2.5 h; no actual time recorded) plus the tests-first commit and the time rules, and with 3.5-T1b (estimated 4 h, took about 30 min).

- design note and the SQL check – 0.5 h;
- failing tests and stubs (reader, handler, API) – 1 h;
- handler, reader and action – 0.5 h;
- `openapi.json`, client and checks – 0.25 h;
- code review, review and fixes – 0.5 h;
- handoff and summary – 0.25 h.

**PR size:** about 1,600 lines in all: tests about 650, stubs and contract types about 250, this note about 200, the bodies about 150, `openapi.json` about 130, the generated client about 250. That is over the 1,000-line limit, and the QA test file adds to it. **Split into two stacked PRs along the two commits:** PR 1 with this note and commit (a) (about 1,000 lines), PR 2 with commit (b), `openapi.json`, the client, the spec and the QA test file (about 600 lines plus the QA file).

## 9. Progress
- **2026-11-29, done** as in section 4, on `task/jobs-list-endpoint-#309` (from `origin/feature/3.4-the-job-screen`):
  - this note (`d8b9089`);
  - failing tests and stubs (`53f6eb9`): 26 new tests failed for the right reason (Application 4, Infrastructure 17, Api 5; the `401` test passed already), every older test passed;
  - the handler, the reader and the action, `openapi.json` and the regenerated client (`bd08ca1`), with the spec `spec-3-7-t1-jobs-list-endpoint.md`.
- **Tests:** server Domain 399, Application 664, Architecture 18, Infrastructure 348 (1 skipped), Api 560 (9 skipped), 0 failed. Client: format and lint pass; 21 tests fail in 6 files of the 3.5-T2b status chip and Job menu stubs, which fail on the base branch too (their build, 3.5-T2c, is not merged into it), not from this task.
- **Changed during review:** docs say "by creation day, newest first; Jobs of the same day in a stable order" (Jobs of one day come in id order, not by time); comments without decision labels; `ToString()` tests for the list records (no personal data); "the same boundary as `IsVisitLocked`" reworded here, as only the `>=` comparison is shared.
- **Deferred** (`deferred-work.md`): paging or a server filter by tab once a Provider has a few thousand Jobs (risk 4).
- **PR size:** PR 1, this note and the failing tests, +1,065 lines; PR 2, stacked on PR 1, the code, `openapi.json`, the client, the spec and `deferred-work.md`, +584 / −30, plus the QA test file.
- **Actual:** about 50 min (2026-11-29, 19:58–20:48), including the three stops; the estimate was 3 h.
