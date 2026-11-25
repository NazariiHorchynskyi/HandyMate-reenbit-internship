# Epic 3 Context: Jobs: one place for each piece of work

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider creates a Job with **Add job**, keeps its Visits, Estimate, Invoice and Expenses in one place, sees upcoming Visits on Home, finds Jobs in Active / Completed / Canceled tabs, and cancels or deletes a Job. The Job is the hub that Epics 4 to 6 (Estimates, Invoices, Expenses, Profit) attach to. Compiled from the epics file, the MVP scope, and the 3.1 design notes; the "Jobs part 1 stories" document of 24 Nov was not found in the repository, so its Add job placement comes from the 3.1 design note. PRD and UX documents were not re-read.

## Stories

- Story 3.1: Add job: create a Job and see its detail screen
- Story 3.2: Job status: Active, Completed and Canceled
- Story 3.3: Job list with tabs, groups and search
- Story 3.4: Delete a Job
- Story 3.5: Add, edit and delete Visits on a Job
- Story 3.6: Home: upcoming visits

## Requirements & Constraints

- A Job is created only with **Add job**; it belongs to exactly one Customer of one Provider and is invisible to others (another Provider's Job or Visit id returns not-found, proven by an automated test).
- A Job has a short description (up to 100 characters), a Customer (picked from the list or added by hand, "Save to Customers" ticked by default; required fields of a hand-added Customer still open), an Address pre-filled from the Customer's first Address, and one or several Visits. A Job has exactly one Estimate and one Invoice, created inside it.
- New Job form decisions from the developer: at least one Visit is required, at most 5 Visits, a Customer's phone is optional. Proposed error texts: "Choose a customer.", "Add a Job description.", "Add at least one visit.", "Use up to 100 characters." (not agreed yet).
- Description is one trimmed line: Enter adds no line break, pasted line breaks are removed, no length stop while typing; over 100 characters shows the error on Save.
- A Visit has a date, a time and a purpose; whether the time is a window and whether a Visit has its own address are open. Stored as local time in the Provider's time zone; no repeating Visits, no Visits without a Job, a Customer never changes a Visit date.
- Statuses: Active on creation; Completed automatically when the Invoice is Paid; only Canceled is set by hand, and cancelling cancels the Estimate and Invoice. Statuses are defined in one place. US spelling "Canceled".
- Delete a Job only when its Estimate and Invoice are Drafts; it deletes Visits, draft Documents and Expenses after a confirmation. The same single guard is used by Customer archive (Story 2.3 behaviour extended to Jobs).
- Job list: three tabs, grouped by visit date (Today, Tomorrow, Later this week, Next week), search from the first character, no filters, rows at least 64 px, text wraps at large text or 200% zoom. Home lists Visits for the next 3 days.
- Save failures reuse shared behaviours: "Couldn't save" banner with Try again (typed data stays), "changed on another device" with Reload on `409`.

## Technical Decisions

- Server: .NET 10, EF Core 10, SQL Server 2022; Provider taken from the token; `Version` concurrency token as for Customers; Jobs and Visits are Provider-owned tables. `POST /api/jobs` takes the Customer id, Address, trimmed description and Visits, and returns the Job id.
- Client: Angular 22 standalone and signals, typed NSwag client from `openapi.json`. Until the server task merges, the client uses a hand-written `JobService` stub with `create(body)`; 3.1-T2c replaces it with the generated `JobsClient`.
- Tests are role, accessible-name and text based (as in the Item picker tests); the 3.1 tests are written first and stay red until the build task is merged.
- Tasks inside a story run as separate branches: design, tests, build (client), model and endpoints (server).

## UX & Interaction Patterns

- **Add job** is a blue pill in the middle of the bottom bar, between Jobs and Customers, on every screen with the bar; the Jobs screen has no button of its own. This replaces the earlier plan of a button on the Jobs screen. The Home tab is not in the app yet.
- New Job form opens at `/jobs/new` as a bottom sheet with title "New Job", ✕ "Close", sticky footer with Cancel and **Save**; parts in order Customer, Address, Job description, Visits. **Save** is always enabled; an invalid form sends nothing, shows a message under each missing part and focuses the first.
- Customer row shows the hint "Choose customer"; a chosen Customer shows name, email and phone (no phone line without one); a tap reopens Choose customer. Choosing a new Customer keeps an already filled Address.
- Add visit and Choose customer replace the New Job sheet, which stays mounted with all values kept; sheets never open on top of sheets (as the Item picker). **Add visit** disappears after the 5th Visit; Visits are listed by date and start time.
- Success opens the Job screen with no toast. ✕ or Cancel on an unchanged form closes at once to Jobs; on a changed form "Discard changes?" with **Keep editing** and **Discard**; the phone's Back acts as ✕.
- Job screen shows the Customer (name, tap-to-call phone, address), description, status chip, Visits and Add visit; sections for Estimate, Invoice, Expenses and Profit come with Epics 4 to 6; two columns from 1024 px. More actions is a bottom sheet of Job actions in words.

## Cross-Story Dependencies

- The epics file numbers Visits as 3.5, Job status as 3.2 and the list as 3.3, while the 3.1 design notes call Choose customer 3.2, Add visit 3.3 and the Job screen 3.4; reconcile before linking specs.
- Story 3.1 needs the Customer list and picker from Epic 2 and the shared form sheet, footer and discard dialog; the Customer delete guard from Story 2.3 must now include the Customer's Jobs.
- Story 3.1 needs the Visits part and Add visit sheet; the Visits part is an empty stub in 3.1 that the Visits story extends, not replaces.
- Job status (3.2), delete (3.4) and the list (3.3) need the Job screen from 3.1; Home (3.6) needs Visits.
- Estimate, Invoice and Expenses sections of the Job screen, auto-Completed status, and the delete guard depend on Epics 4 to 8.
