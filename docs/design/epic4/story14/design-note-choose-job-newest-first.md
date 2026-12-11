# Design Note: BUG-020. Choose job newest first, also within a day
**Task:** [BUG-020 Choose job isn't sorted by created date, newest first](https://github.com/Reenbit/camp-2026-mmartsinko/issues/527) (Story 4.14: "Add an Estimate from the Estimates list")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-11

## 1. What this touches
**Server only, the Jobs list query.** Choose job keeps the order of `GET /api/jobs`, which `JobListReader` sorts in SQL by `CreatedOn` descending, then by `Id`. `CreatedOn` is a date with no time, so Jobs created on the same day fall back to `Id`. The ids are time-ordered GUIDs (`Job.Create` makes them with `Guid.CreateVersion7(utcNow)`), but SQL Server sorts a `uniqueidentifier` by its last bytes first, not by the time in the first ones, so same-day Jobs come in a scrambled order: QA's three Jobs of 12/10 came as 1st, 3rd, 2nd. Story 4.14 AC3 asks for "by created date, newest first".

**The developer's plan:** sort by the creation time inside the v7 id, in one place, and guard the id format with tests. There is no paging of the Jobs list, and none is planned, so the whole list is read anyway.

**Code** (`src/server`):
- `ServiceProvider.Domain/GuidV7.cs`, new: `GuidV7.TimeOf(Guid id)`: the creation time a version-7 GUID carries (its first 48 bits, the Unix time in milliseconds, read big-endian), as a UTC `DateTimeOffset`; `null` for a GUID of another version.
- `JobListReader`: the SQL `orderby` goes. After the read, the rows are sorted once, in C#: by `CreatedOn` descending, as the API contract says ("by creation day, newest first"), then within a day by the time in the id descending, then by `Id` for two Jobs of the same millisecond. A Job whose id isn't v7 (none today) goes last in its day, so the list never fails over one id. A comment says why the order lives here and not in SQL. This is the only place that orders Jobs this way. The list item gets no new field: the reader keeps `CreatedOn` for the sort only.
- Tests:
  - Domain, `GuidV7Tests`: a known v7 GUID gives its time; a v4 GUID gives `null`.
  - Domain, `JobTests`: `Job.Create` gives an id of version 7 whose time is the `utcNow` it was given (to the millisecond). This guards the assumption the order rests on.
  - Infrastructure, `JobListReaderTests`: three Jobs created one after another on the same day (times a few ms apart) come back newest first; a Job of an earlier day comes after them; a Job with a v4 id goes last in its day.
  - Api, `JobsListQaTests`: O2, new: three Jobs created through the API one after another on the same day (the test clock moves 5 ms before each) come back from `GET /api/jobs` newest first, the bug as QA saw it. O1, unchanged: with the creation days rewritten against the creation order, the newest day still comes first, because `CreatedOn` stays the first key.

**Not touched:** the database (no column, no migration; the `(ProviderId, CreatedOn)` index still serves the Provider filter), the API contract, the client (Choose job, `jobsToChoose`, `searchJobs` keep the server's order), Home (its own query), the Estimates list (it orders a day by the Estimate number, which already follows creation).

## 2. Data flow
1. A Job is created: `Job.Create` makes its id with `Guid.CreateVersion7(utcNow)`; the id carries the creation time.
2. **Add estimate** › **Choose job** reads `GET /api/jobs`.
3. `JobListReader` reads the Provider's Jobs, then sorts them by creation day, newest first, and within a day by the time in their ids, newest first (then by id).
4. Choose job shows the allowed Jobs in that order: the newest first, also within a day. Existing Jobs are in the right order at once, since their ids already carry their time.

## 3. Alternatives

### How to order Jobs of the same day

#### Option A: a `CreatedAt` column on the Job
- **Pros:**
  - The creation time is stored and named, as `Customer.CreatedAt`; the database can sort and page by it.
- **Cons:**
  - A column, an index change and a migration that fills the existing Jobs, for an order the ids already carry.

#### Option B: sort in memory by creation day, then by the time in the v7 id, in one place, with tests
- **Pros:**
  - No schema change and no migration; existing Jobs are right at once.
  - Within a day, the true creation time (UTC) decides, to the millisecond; across days, `CreatedOn` keeps deciding, as the API contract says.
  - One named helper and one sort; the tests fail if `Job.Create` stops making v7 ids.
- **Cons:**
  - The order rests on every Job id being a v7 GUID made at creation; the tests guard `Job.Create`, the only way Jobs are made today.
  - It needs the whole list in memory: paging would have to move the order into SQL.

#### Option C: sort in SQL by an expression on the id's bytes
- **Cons:**
  - Hard to read, with the same dependence on the id format as B.

## 4. Chosen approach and why
1. **Option B.** The developer's decision.  
   **Reason:** It fixes the order with the smallest change and no migration, the existing Jobs included. The two cons are handled: the v7 tests guard `Job.Create`, and the Jobs list has no paging now or planned. An id of another version only loses its place within its day; the list still loads. The creation day stays the first key, as the API contract ("by creation day, newest first") and the Api test O1 require; for Jobs made by the app the day and the time in the id always agree, so the time decides only within a day.

## 5. Risks and impact
1. **Jobs made outside `Job.Create`:** none today; only the v4 `JobListReaderTests` case inserts a Job with SQL and reads the list, to pin the fallback. A future import or data fix should make v7 ids at the real creation time; if not, those Jobs go last in their `CreatedOn` day, out of order only within that day, and the list still loads.
2. **Paging later:** the order would move into SQL (a `CreatedAt` column, option A). Noted for whoever adds paging.
3. **The Jobs tab:** it keeps the server's order for Jobs its own sort finds equal, so those ties become newest first too. That is the same rule, not a new one.
4. **Performance:** the rows are already read in full; sorting them in memory adds nothing noticeable for one Provider's Jobs.
5. **Contract and data:** unchanged; `openapi.json` and the client stay as they are.

## 6. Technologies
- .NET 10 (SDK 10.0.403), EF Core 10, SQL Server.
- xUnit, Testcontainers (Infrastructure and Api tests).

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 hour.

- `GuidV7.TimeOf` and its tests - 0.3;
- the sort in `JobListReader` - 0.1;
- the `Job.Create` v7 test and the `JobListReaderTests` order test - 0.3;
- `dotnet build`, `dotnet test`, a check on the local stack - 0.3.
