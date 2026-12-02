# Design Note: 3.3-T4. Warn about overlapping Visits
**Task:** [3.3-T4 Warn about overlapping Visits](https://github.com/Reenbit/camp-2026-mmartsinko/issues/266) (Story 3.3: "Visits on a Job")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-27

## 1. What this touches
**Server and client, tests first.** When the Provider picks a date and times in Add visit or Edit visit, a warning under End time names another Visit that overlaps, on any Job: "You have another visit 10:00 AM–12:00 PM that day." (layout `add_visit_overlap`). Visits that run past midnight count too: when the overlapping Visit is dated the day before or the next day, the text ends with "the day before" or "the next day" (decision C). It is a warning, not an error: Save stays active and saves.

- **Server:** a new `GET /api/visits?date=YYYY-MM-DD` returns the Provider's Visits dated the day before, that day and the next day (`visitId`, `jobId`, `date`, `startTime`, `endTime`), sorted by date, then start time, with `Cache-Control: no-store` (decisions C and F).
  - **Application:** `Jobs/ListVisitsOnDate/` with the query, its handler, the `IVisitListReader` port and the `DayVisit` read model.
  - **Infrastructure:** `VisitListReader`.
  - **Api:** `VisitsController` and `DayVisitResponse`, plus `openapi.json` and the generated client (`VisitsClient`).
- **Client:**
  - `JobService.visitsOn(date)`.
  - The overlap rule in `visit-rules.ts`.
  - In the Visit sheet: the day's Visits loaded by date, two new inputs (`otherVisits` and `visitId`), and the warning banner.
  - The New Job page passes its other unsaved Visits to the sheet.

**Not in this task:** wiring the sheet on the Job screen (3.3-T3 passes `visitId` there), Home (3.8), and any check on the server when a Visit is saved (an overlapping Visit is still saved, as today).

## 2. Data flow
1. **Open.** The Visit sheet opens in Add visit or Edit visit (never in view only). The New Job page gives it `otherVisits`, the form's other unsaved Visits without the one being edited. On the Job screen (3.3-T3) the parent gives `visitId` for the saved Visit being edited.
2. **Load by date.** The sheet loads `GET /api/visits?date=` for the Date field's value: once when it opens, and again only when the Date changes. Changing the times or the Purpose doesn't load anything.
3. **Server.** The handler asks the reader for the Visits of the current Provider's Jobs dated from the day before to the next day (`Date BETWEEN D-1 AND D+1`, one query). The reader goes through `Jobs`, which carries the isolation filter, because a Visit is an owned type and can't be queried alone. Once Story 3.5's Canceled status is on this branch, it will skip Visits of Canceled Jobs (deferred, decision B). It sorts them by date, then start time, then Job id and Visit id so the order is stable, and returns the five fields with `no-store`. A missing or malformed date returns `400 validation.failed`, and a request with no token returns `401`.
4. **Compare.** As the times change, the sheet compares the window it has with:
   - the loaded Visits, without the one whose id is `visitId`;
   - the `otherVisits`.

   Every window is put in minutes from midnight of the chosen date: a Visit dated the day before starts at −1440 + its start, one dated the next day at +1440 + its start, and an end earlier than the start counts as the next day (end + 1440). Two windows overlap when the new one starts before the other ends and ends after the other starts, and windows that only touch (10:00–12:00 and 12:00–1:00) don't overlap. Yesterday's 10:00 PM–1:00 AM therefore overlaps today's 12:30 AM, and a new 10:00 PM–1:00 AM overlaps tomorrow's 12:30 AM. The comparison runs only when both times are set and the end isn't equal to the start.
5. **Warn.** When anything overlaps, the earliest one is named in the amber warning under End time (`formatTimeRange` for the window):
   - dated the chosen day: "You have another visit 10:00 AM–12:00 PM that day.";
   - dated the day before: "You have another visit 10:00 PM–1:00 AM the day before.";
   - dated the next day: "You have another visit 12:30 AM–2:00 AM the next day.".

   If the Visits can't be loaded, only `otherVisits` are compared and nothing else is shown.
6. **Save.** Save works exactly as before: the warning never blocks it, focuses nothing, and is never sent.

## 3. Alternatives

### A. Where the server reads the day's Visits
#### Option A1: a read-only reader port `IVisitListReader` (as `ICustomerListReader`) and a `VisitsController` at `api/visits`
- **Pros:**
  - The route the issue fixes, and the existing pattern for list reads (a no-tracking projection, apart from the repository that changes Jobs).
  - Home (3.8) can reuse it for its next 3 days.
- **Cons:**
  - Four more files: the port, the reader, the read model and the controller.
#### Option A2: a method on `IJobRepository` and an action on `JobsController`
- **Pros:**
  - Fewer files.
- **Cons:**
  - The route would be `api/jobs/...`, not the one in the issue, and the repository, which today only changes Jobs, would also serve a cross-Job list.

### B. Visits of Canceled Jobs
`Canceled` doesn't exist on this branch yet: it comes with Story 3.5 (`feature/3.5-job-statuses`).
#### Option B1: return the Job status with each Visit and let the client skip Canceled ones
- **Cons:**
  - A rule of the warning lives on the client, and every Visit of a Canceled Job is sent for nothing.
#### Option B2: the server leaves them out (`job.Status != Canceled`)
- **Pros:**
  - The rule is in one place, and the answer holds only what counts. Completed Jobs need no rule: only today or a later date can be picked, so their past Visits never come up.
- **Cons:**
  - Whichever of 3.3-T4 and 3.5 merges second adds the filter and its test.

### C. Visits that run past midnight
#### Option C1: only Visits dated that day; an end earlier than the start counts as the next day within that comparison
- **Pros:**
  - Matches "that day" in the text and the one-date contract of the issue. 10:00 PM–1:00 AM and 11:00 PM–11:30 PM on the same date are caught.
- **Cons:**
  - Yesterday's 10:00 PM–1:00 AM doesn't warn for today's 12:30 AM. A new 10:00 PM–1:00 AM doesn't warn for tomorrow's 12:30 AM either.
#### Option C2: one query for the day before, that day and the next day
- **Pros:**
  - Catches every overlap across midnight, still with one request and one SQL query per Date.
- **Cons:**
  - Each Visit in the answer needs its `date`, and the warning needs a text for a Visit on another day ("the day before", "the next day").

### D. Who loads the day's Visits on the client
#### Option D1: the Visit sheet loads them itself (`rxResource` keyed by the Date), and the parents pass only `otherVisits` and `visitId`
- **Pros:**
  - One place for "load once per date". A stale answer for an earlier date is dropped, and the New Job page and the Job screen (3.3-T3) need only two inputs.
- **Cons:**
  - The sheet now depends on `JobService`, so its specs provide a stub.
#### Option D2: each parent loads them and passes every other Visit in
- **Cons:**
  - The loading and the "load again only on a new date" rule would be written twice, in the New Job page and the Job screen.

### E. How the warning looks
#### Option E1: the shared `app-banner` with `variant="warning"`, as a status message under End time
- **Pros:**
  - The layout's amber box (`#FFF4D6`, warning icon) already exists as a banner variant. Screen readers announce it politely, not as an error.
- **Cons:**
  - None found.
#### Option E2: grey hint text under End time
- **Cons:**
  - It doesn't match the layout, and it's easy to miss on a phone in the sun.

### F. The contract of the three-day read
#### Option F1: `GET /api/visits?date=D`, answering with the Visits dated D-1 to D+1
- **Pros:**
  - The route of the issue stays; the client sends only the picked date.
- **Cons:**
  - The name says one date and the answer holds three; the OpenAPI remarks must say so.
#### Option F2: `GET /api/visits?from=D-1&to=D+1`, with a limit on the range
- **Pros:**
  - A general range that Home (3.8) could reuse for its next 3 days.
- **Cons:**
  - A different route than the issue's, a range limit and its error to test, and the client works out the days itself.

## 4. Chosen approach and why
1. **A1.** **Reason:** the route in the issue and the existing list-reader pattern. The query goes `Jobs → Visits` through the isolation filter, so Provider B never sees Provider A's Visits. `[BindRequired] DateOnly date` makes a missing date a `400` too, through the existing invalid-model answer (`validation.failed`).
2. **B2.** **Reason:** the issue's proposal (no for Canceled; Completed Jobs need no rule), kept on the server. Until 3.5 is merged here, every status counts, because only Active exists. The filter and its test go in with whichever merges second, and I record this in `deferred-work.md`.
3. **C2.** **Reason:** the developer's choice of 27 Nov: one query catches the overlaps across midnight that C1 misses, at no extra request. The texts for the day before and the next day are a question in section 7.
4. **D1.** **Reason:** the issue's "loads that day's Visits once; changing the times doesn't reload", in one place. A failed load counts as no Visits from the server, so no warning comes from it and Save still works. `visitId` comes now with its test, so 3.3-T3 only wires it.
5. **E1.** **Reason:** the layout and the shared UI. The banner sits between End time and Purpose, and it doesn't show in view only.
6. **F1.** **Reason:** the developer's choice of 27 Nov: the issue's route stays, and the client sends only the picked date. The controller's remarks say the answer covers the day before to the next day; the issue is updated to match (section 7).
7. **The rule as pure functions** in `visit-rules.ts`: `visitWindow(visit, day)` (minutes from midnight of `day`, with ±1440 for the day before or the next day and the end + 1440 when it ends the next day) and `firstOverlap(window, others)`, which returns the earliest overlapping Visit and whether it is the day before, that day or the next day. The sheet only joins the lists and picks the text. Touching windows don't overlap.

## 5. Risks and impact
1. **Isolation:** the endpoint is a new cross-Job read. It goes only through `dbContext.Jobs`, never a raw Visits query, and the Provider B and `401` tests cover it.
2. **The Visit sheet changes:** it now injects `JobService`, so the 3.3-T2b and 3.3-T2c specs and the New Job page specs must provide a stub, and they must stay green.
3. **The API contract grows:** a new endpoint and the `VisitsClient`. `openapi.json` and the generated client are committed together; nothing existing changes.
4. **Merge with 3.5:** the Canceled filter depends on 3.5's `JobStatus.Canceled`. If it's forgotten, Canceled Jobs' Visits would warn (harmless, but wrong), so I record it in `deferred-work.md`.
5. **Performance:** one small query for three days each time the Date changes. `Visits.Date` has no index; a one-person business has few Visits a day, and Home (3.8) can add one if it needs it.
6. **The edges of the date range:** D-1 and D+1 can't be computed for `DateOnly.MinValue` and `MaxValue`; the handler clamps the range, and a test pins it. The date picker never offers such dates.
7. **The contract says one date, the answer holds three (F1):** a later caller (Home, 3.8) could misread it. The OpenAPI remarks and the response's `date` field make it explicit.
8. **No signal:** the load fails quietly, so the Provider gets no warning offline. Saving is unaffected.
9. **Data consistency:** another device can add a Visit after the sheet loaded the day. The warning is advice only, so that's acceptable.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core 10, EF Core 10.0.14, SQL Server 2022.
- xunit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14, Testcontainers.MsSql 4.16.0.
- NSwag 14 (the generated `VisitsClient`).
- Angular 22.2.4 (signals, `rxResource`, Signal Forms, OnPush), TypeScript 6.0.3, RxJS 7.8.2.
- Vitest 5.0.5 with jsdom 30.1.3.
- Shared UI: `app-banner` (`warning`), `shared/formatting/time.ts` (`formatTimeRange`).

## 7. Questions for the BA/QA intern
- **Requirements:** do Visits of Canceled Jobs count for the overlap (the issue's Open)? Proposed: no. Completed Jobs' Visits count when they are dated today or later.
- **Acceptance criteria:** Visits that run past midnight. Proposed: they count across the date boundary, with the texts "You have another visit 10:00 PM–1:00 AM the day before." and "You have another visit 12:30 AM–2:00 AM the next day.".
- **Future considerations:** #266 says `GET /api/visits?date=` returns the Visits on that date; it should be updated to the day before, that day and the next day, with `date` on each Visit (developer decision, 27 Nov).
- **Acceptance criteria:** Edit visit on a Visit that already overlaps another. Proposed: the warning shows as soon as the sheet opens and the day's Visits have loaded.

## 8. Estimate
6 hours.

- design note – 0.5 h;
- server tests (Api: the three days and not D-2 or D+2, sort, `no-store`, Provider B, `401`, bad and missing date; reader with Testcontainers, the range edges) – 1 h;
- server code (query, handler, reader, controller, `openapi.json`, generated client) – 1 h;
- client tests (overlap rule with the day before and the next day; the three texts; sheet: load once per date, no reload on times, itself left out, `otherVisits`, earliest named, not an error, failed load; New Job page passes the others) – 1.5 h;
- client code (`visitsOn`, rule, sheet, banner, New Job wiring, spec stubs) – 1.5 h;
- checks (format, build, tests, `npm run check`), `deferred-work.md` entry – 0.5 h.
