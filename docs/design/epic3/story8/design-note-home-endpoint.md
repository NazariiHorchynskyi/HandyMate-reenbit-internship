# Design Note: 3.8-T1. Home endpoint
**Task:** [3.8-T1 Home endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/318) (Story 3.8: "Home: upcoming visits")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-30

## 1. What this touches
One read endpoint for the Home screen, `GET /api/home`. It returns the Provider's local date, the business name, whether the Provider has any Job at all, and the Visits of **Active** Jobs for today, tomorrow and the day after tomorrow that are not over yet, in the Provider's time zone. Server only, **tests first**: commit (a) has the failing tests and the stubs, commit (b) the code, `openapi.json` and the regenerated client. The Home screen is 3.8-T2 (taken by another developer in parallel, so the contract in section 2 is what they build on) and the Paid card is 3.8-T3; neither is built here.

- **Application** (`Application/Home/GetHome/`): `GetHomeQuery`, `GetHomeQueryHandler`, the port `IHomeReader`, and the read models `HomeData` and `HomeVisit`.
- **Infrastructure:** `HomeReader` (one SQL query with a projection for the Visits, one small query for the name and `hasJobs`), a shared "Visit is not over" expression also used by `JobListReader` (decision E), and the registration. No migration.
- **Api:** `HomeController` (`GET /api/home`, `no-store`), `HomeResponse` and `HomeVisitResponse`.
- **Contract and client:** `openapi.json` and the generated client (a new `HomeClient`).

`JobRules.NowIn` gives the Provider's local now, and `IProviderReader.FindTimeZoneAsync` the time zone, both as in the Jobs list (3.7-T1). `JobRules.IsVisitLocked` is not used (it locks at midnight after the Visit's day; "over" on Home comes at the Visit's end).

## 2. Data flow
1. The client calls `GET /api/home` when Home opens or comes back to the foreground. JwtBearer checks the token; without a valid one the answer is `401 auth.unauthorized`.
2. `GetHomeQueryHandler` reads the Provider's time zone (`IProviderReader.FindTimeZoneAsync`) and the time from `TimeProvider`, and gets the local now with `JobRules.NowIn`.
3. `HomeReader` splits the local now into today `T`, yesterday `Y` and the time of day `t`, then runs through `dbContext`, so the isolation filter adds the Provider to every SQL:
   - the Provider's `BusinessName` and whether any Job exists (`hasJobs`, any status), in one small query;
   - the Visits: one projection from the Provider's **Active** Jobs, joined to their Customers, filtered to the 3-day window and "not over", sorted by date, start time, the order entered and id. No Job and no list of Visits is loaded.
4. The action answers `200` with `{ businessName, hasJobs, visits }` and `Cache-Control: no-store`. A new Provider gets `{ businessName: null, hasJobs: false, visits: [] }`.

**The contract** (this is what the Home screen, 3.8-T2, needs):

| Field | Type | Null? | Value |
| --- | --- | --- | --- |
| `businessName` | string | yes | The Company profile's business name; null until the Provider sets one |
| `today` | date, `2026-11-30` | no | The Provider's local date: the day the window starts on; the client labels the Visits ("Today", "Tomorrow") against it |
| `hasJobs` | bool | no | True when the Provider has any Job in any status; drives "No jobs yet" against "No visits in the next 3 days" |
| `visits` | array | no | Visits of Active Jobs, today to the day after tomorrow, not over; empty when none |
| `visits[].visitId` | uuid | no | The Visit id |
| `visits[].jobId` | uuid | no | The Job id: a tap opens `/jobs/{jobId}` |
| `visits[].date` | date, `2026-11-30` | no | The day of the Visit; may be yesterday for a Visit still running past midnight |
| `visits[].startTime` | time, `08:00:00` | no | The local start time |
| `visits[].endTime` | time, `09:00:00` | no | The local end time; earlier than the start means the next day |
| `visits[].purpose` | string | no | What the Visit is for |
| `visits[].customerName` | string | no | The Customer's name |
| `visits[].address` | string | yes | The Job's own address; null when none |
| `visits[].jobDescription` | string | no | The Job description (the "job name" on the card) |

```json
{
  "today": "2026-11-30",
  "businessName": "Green Lawn Care",
  "hasJobs": true,
  "visits": [
    {
      "visitId": "0c1f…", "jobId": "5a7e…",
      "date": "2026-11-30", "startTime": "22:00:00", "endTime": "01:00:00",
      "purpose": "Replace the water heater", "customerName": "Sample Customer",
      "address": "12 Oak St, Austin, TX", "jobDescription": "Water heater"
    }
  ]
}
```

- **`today` is sent** (decision B), unlike the card's text: the window is cut by the server, so the day labels must be made against the same date. The client keeps its own clock (`VISIT_NOW`) to drop a Visit when it ends, without a reload.
- **No limit on the list.** The screen shows "4 of 5": it needs every Visit of Active Jobs in the window to count them and to fit as many cards as it can. A one-person business has a few Visits a day, so the list stays small.
- Date and time are written as in `VisitResponse`; the Visit has no version here (Home only opens the Job screen).

**The window and "over".** A Visit ends at `date + endTime`, or a day later when `endTime < startTime`. It is over once its end is **at or before** the local now (the rule of 3.7-T1); a Visit going on now is not over. As a condition SQL can run, with today `T`, yesterday `Y`, the day after tomorrow `T+2` and the time now `t`, a Visit is returned when `Date <= T+2` and one of these holds:

- `Date > T`;
- or `Date = T` and (`EndTime < StartTime` or `EndTime > t`);
- or `Date = Y` and `EndTime < StartTime` and `EndTime > t` (yesterday's Visit past midnight, still running).

Older days are always over. The values come from `NowIn`, so a daylight saving change is handled where it already is.

**Example**, now 12:30 AM on 11/30 in Chicago, with Visits 11/29 10:00 PM–1:00 AM, 11/29 8:00–9:00 AM, 11/30 8:00–9:00 AM, 12/02 8:00 AM and 12/03 8:00 AM: the first, third and fourth are returned, in that order. At 1:30 AM the first is gone. The 12/03 Visit is the fourth day and is never returned.

## 3. Alternatives

### A. Which Jobs' Visits are shown

#### Option A: only Active Jobs
- **Pros:**
  - It is what the story says (Story 3.8: a Visit of a Completed or Canceled Job is not shown) and what the Home screen task builds on; the count "4 of 5" is of Active Jobs.
  - Neither a Canceled Job's leftover Visit (Cancel does not touch the Visits) nor a paid Job's future Visit puts a card on the screen that the Provider no longer has to attend.
- **Cons:**
  - Differs from the card's text for this task (it proposes leaving out only Canceled; section 7).

#### Option B: every status but Canceled (the card's proposal)
- **Pros:**
  - Matches the card as written.
- **Cons:**
  - A Completed Job with a future Visit stays on Home; the Home screen and the story would need to show it, and the count would disagree with the story.

#### Option C: every Job
- **Cons:**
  - A canceled Job's Visit would still say "go there tomorrow".

### B. Is `today` part of the answer

#### Option A: no, as the card says
- **Pros:**
  - A smaller contract.
- **Cons:**
  - The window is cut by the server's date, while the labels ("Today", "Tomorrow") are made by the client's clock and time zone: if they differ (a wrong phone clock, a time zone read late), a Visit gets the wrong label.
  - The screen needs the Provider's time zone from `GET /api/me` to draw anything.

#### Option B: yes, `today` as in `GET /api/jobs`
- **Pros:**
  - The labels always match the window; the same answer as the Jobs list gives.
  - The screen can draw the header and the labels from one answer.
- **Cons:**
  - The client still has its own clock for ending a Visit while Home is open, so two "now"s exist; they only matter for that timer.

### C. How the answer is read

#### Option A: the time zone by the existing port; one small query for the name and `hasJobs`; one projection query for the Visits
- **Pros:**
  - Reuses `FindTimeZoneAsync` as 3.7-T1 does, and the handler owns "now".
  - The name and the Job check are one tiny row, not the whole profile with phones and a logo link (`IProviderReader.FindAsync` signs a logo link).
  - The Visits query is the one the card asks for: one projection, no Job loaded.
- **Cons:**
  - Three database round trips per Home load.

#### Option B: everything in one SQL, the time zone included
- **Pros:**
  - One round trip.
- **Cons:**
  - The time zone is needed to build the window, so the local now cannot be computed in the same statement without moving the rule into SQL.

#### Option C: `IProviderReader.FindAsync` for the name
- **Cons:**
  - Loads the phones and signs the logo link on every Home open for one string.

### D. The shape of the Visits query

#### Option A: `Jobs` filtered to Active, `SelectMany` over `Visits`, joined to Customers, one projection
- **Pros:**
  - One SQL; every read of `Visits` is `JobId = [j].[Id]` on the Provider's own Jobs. There is no per-Job "first Visit" (as in 3.7), so no `ROW_NUMBER` and no `OUTER APPLY` is needed.
- **Cons:**
  - None found.

#### Option B: load the Active Jobs with their Visits and filter in C#
- **Cons:**
  - Against the card ("no whole Jobs loaded into memory").

### E. The "not over" condition: one copy or two

#### Option A: copy the condition into `HomeReader`
- **Pros:**
  - `JobListReader` is not touched.
- **Cons:**
  - The same rule in two places; the Jobs list and Home can drift apart and show a Visit as "next" in one and "over" in the other.

#### Option B: one shared expression, used by both readers
- **Pros:**
  - One rule for "over"; the existing `JobListReader` tests protect the refactor.
- **Cons:**
  - A small change to `JobListReader`, in the same PR as Home.

### F. The order of the Visits

#### Option A: date, start time, the order entered, then id
- **Pros:**
  - The card asks for date then start time; the order entered keeps two Visits of one Job in the Job screen's order, and the id makes equal rows of different Jobs stable (tests can compare lists).
- **Cons:**
  - None found.

#### Option B: date and start time only
- **Cons:**
  - Equal rows could come in a different order on each load.

### G. An index for the Active filter

#### Option A: no new index
- **Pros:**
  - No migration. The query uses the existing `IX_Jobs_ProviderId_CreatedOn` and `IX_Visits_JobId`; a few thousand Jobs after several years is read in milliseconds, far under the network time on a phone.
- **Cons:**
  - The status is checked for every Job of the Provider, so the work grows with the whole history. Not measured.

#### Option B: an index on Jobs `(ProviderId, Status)`
- **Pros:**
  - The Active Jobs (usually a few dozen) are found directly; the history of Completed and Canceled Jobs is not read.
- **Cons:**
  - One migration. Every new Job and every status change also writes the index (microseconds, rare), so the write cost is small, but the gain is not visible at this size.

## 4. Chosen approach and why
1. **A. Option A, only Active Jobs.**  
   **Reason:** the story and the Home screen task say so; the card's proposal is changed (section 7). `hasJobs` still counts any status, so a Provider with only a Completed Job sees "No visits", not "No jobs yet".
2. **B. Option B, `today` is sent.**  
   **Reason:** the server decides the window, so it also gives the date the labels are made against; the Home screen developer asked for it. The card's text changes (section 7).
3. **C. Option A, three reads.**  
   **Reason:** reuses the port the Jobs list uses and reads only the columns Home shows; the third round trip is a one-row read on the Provider's key.
4. **D. Option A, `SelectMany` over the Active Jobs' Visits.**  
   **Reason:** the shape of the card ("one projection query"), a seek per Job on `IX_Visits_JobId`; the cost grows with the Provider's own Jobs only.
5. **E. Option B, one shared expression.**  
   **Reason:** Home and the Jobs list must agree on "over" at every minute; the Jobs list tests (end exactly now, past midnight) then protect both.
6. **F. Option A, date, start time, order entered, id.**  
   **Reason:** as the card says, plus a stable order.
7. **G. Option A, no new index.**  
   **Reason:** at 1,000 to 1,500 Jobs a year the query is fast without one, and an index can be added later with no change to the query. Revisit when a Provider has several thousand Jobs or Home is seen to be slow (the index and the check are in `deferred-work.md`).

**Endpoint:** `GET /api/home` returns `200`, `401` or `500`; it takes no parameters and has no `400`. Nothing is logged: names, addresses and purposes are personal data. The read models print only the Visit id, as `JobListItem` does.

**Layers**, as the Jobs list: `GetHomeQuery` (no fields) → `GetHomeQueryHandler(IHomeReader, IProviderReader, ICurrentProvider, TimeProvider)` → `IHomeReader.GetAsync(DateTime localNow, ...)` in Application → `HomeReader` in Infrastructure → the `GetHome` action with `no-store`. The handler owns "now"; the reader owns the SQL rule.

**NFR13 and indexes.** Home is the first screen, loaded on every open. The query seeks the Provider's Jobs on `IX_Jobs_ProviderId_CreatedOn`, checks the status per Job, and seeks the Visits on `IX_Visits_JobId` (at most 5 per Job). A one-person business does about 1,000 to 1,500 Jobs a year, so the work grows slowly. No new index is added (decision G, risk 5). The answer is at most a few hundred bytes per Visit.

## 5. Risks and impact
1. **Time zone and "now".** A wrong zone moves a Visit across the 3-day window or hides a Visit too early. Covered by the handler test at 11:30 PM in Los Angeles (already the next day in UTC) and by reader tests with fixed local times.
2. **Past midnight.** A Visit 10:00 PM–1:00 AM of yesterday must be returned at 12:30 AM and not at 1:30 AM. Covered by reader tests at both times; the condition is shared with the Jobs list (decision E).
3. **Isolation.** The queries go through `dbContext.Jobs` and `dbContext.Customers` (and `Providers`), all with the isolation filter, and never `IgnoreQueryFilters`. Tests: two Providers, and no token gets `401`.
4. **Different from the card.** The card says Completed Jobs' future Visits are returned; the story says they are not. This note follows the story. If the card's text is kept, the test and the filter change by one condition (section 7).
5. **Performance on a growing account.** Home runs on every open; after years a Provider may have thousands of Jobs, and the Active filter is checked per Job. Decision G: no index now, and the speed is not measured. If Home turns out slow, an index on Jobs `(ProviderId, Status)` is one migration, and the query does not change; the idea goes to `deferred-work.md` with the build.
6. **The Jobs list and Home can still disagree on a Canceled or Completed Job.** The Jobs list (3.7) returns `nextVisit` by time only, without the Job's status; Home hides those Visits. Decision: Home hides them, and the Jobs list is not changed in this task.
7. **Home is a snapshot.** A Visit that ends while Home is open stays in the answer until the client reloads or drops it by its own clock (3.8-T2 does the latter).
8. **Commit (a) and `openapi.json`.** The build in commit (a) rewrites `openapi.json` with the new action; it is left out of commit (a) and committed with the client in commit (b), as in 3.7-T1.
9. **Merges.** `openapi.json` and the generated client are also changed by other open tasks; whichever merges second regenerates them. `JobListReader` is touched by decision E.

**Tests** (every card test, and its layer):

| Card test | Layer |
| --- | --- |
| New Provider → `hasJobs` false, `visits` empty, `businessName` null | Reader and API (`200`, `no-store`, the four property names) |
| `today` follows the time zone (11:30 PM in Los Angeles) | Handler with a fixed clock; API (`today` in Chicago) |
| Jobs with Visits only next week → `hasJobs` true, `visits` empty | Reader |
| 3-day window: today, tomorrow, the day after tomorrow, in 3 days → the first three | Reader |
| The Provider's day: 11:30 PM in Los Angeles → the window starts on the Los Angeles day | Handler with a fixed clock: the local now passed to the reader |
| A Visit that ended an hour ago is not returned; one going on now is | Reader (theory over the times); end exactly now → not returned |
| Yesterday 10:00 PM–1:00 AM: returned at 12:30 AM, not at 1:30 AM | Reader |
| Order by date, then start time (and the order entered, then id) | Reader |
| A Canceled Job's Visit is not returned; a Completed Job's Visit is **not** returned either (decision A) | Reader |
| `hasJobs` is true for a Provider with only a Canceled or Completed Job | Reader |
| `address` null when empty; `customerName` and `jobDescription` are the Job's | Reader and API |
| `businessName` comes from the profile | Reader and API |
| Isolation: Provider B never gets Provider A's Visits or name | Reader and API |
| No token → 401 | API |
| One projection query for the Visits, no Job loaded | Reader: exactly one SQL command for the Visits, with no `ROW_NUMBER` |
| Handler returns the reader's data | Handler (NSubstitute) |
| The Jobs list keeps its rules after decision E | The existing `JobListReader` tests, unchanged |

Reader tests run on the SQL Server container with a fixed local now and Jobs created with an earlier `utcNow`, so "yesterday" Visits are valid. API tests use the real clock held still, because the token is checked against the system clock; so their Visits are in the future.

**Failing first** (as 3.7-T1 did): commit (a) has the real records, port, DTOs and DI registrations, so everything compiles; `GetHomeQueryHandler.HandleAsync` and `HomeReader.GetAsync` throw `NotImplementedException`, and the action answers `501`. Each new test then fails on its assertion or the exception, never on compiling; the `401` test may already pass. Every older test passes.

## 6. Technologies
Nothing new.
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14 (a projection over `SelectMany` of owned Visits), SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, `Microsoft.AspNetCore.Mvc.Testing` 10.0.14, Testcontainers.MsSql 4.16.0.
- NSwag 14 for the client.

## 7. Questions for the BA/QA intern
- **Requirements:** the card (3.8-T1) says Visits of Canceled Jobs are left out and a Completed Job's future Visit **is** returned; Story 3.8 and the Home screen task say Home shows only Visits of Active Jobs. This note follows the story: Completed and Canceled Jobs' Visits are both left out. Please confirm, change the card's test line "a Completed Job's future Visit is [returned]", close its "Open" point, and change its "the date isn't sent" rule (`today` is sent, decision B).
- **Acceptance criteria:** a Provider whose only Jobs are Completed or Canceled has `hasJobs` true and sees "No visits in the next 3 days", not "No jobs yet". Is that expected?
- **Testing:** a Completed Job can't be made through the API before Epic 8; QA makes one in the test database.
- **Future considerations:** the Paid card (3.8-T3) may add a field to this answer or get its own endpoint; the object response leaves room for it.

## 8. Estimate
**2.5 hours**, compared with the Jobs list endpoint (estimated 3 h, took about 50 min): the same layers and test setup, no per-Job "next" and "last" subqueries, plus the shared "over" expression.

- design note and the SQL check – 0.5 h;
- failing tests and stubs (reader, handler, API) – 0.75 h;
- handler, reader, shared expression and action – 0.5 h;
- `openapi.json`, client and checks – 0.25 h;
- code review, review and fixes – 0.5 h.
