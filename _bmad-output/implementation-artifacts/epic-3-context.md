# Epic 3 Context: Jobs: one place for each piece of work

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider creates a Job with **Add job**, picks or adds its Customer, schedules one to five Visits, and sees the Customer, Visits, Estimate, Invoice, Expenses and Profit on one Job screen. The Provider can edit, cancel, reactivate or delete a Job, find Jobs in Active / Completed / Canceled tabs grouped by the next Visit, and see the next 3 days of Visits on Home. The Job is the hub that Estimates, Invoices, Expenses and Profit (Epics 4 to 6) attach to. No architecture document exists; technical decisions come from the business rules and the additional requirements in the epics file.

## Stories

- Story 3.1: Add job and New Job form
- Story 3.2: Choose or add a Customer for a Job
- Story 3.3: Visits on a Job
- Story 3.4: The Job screen
- Story 3.5: Job statuses: Active, Completed, Canceled
- Story 3.6: Edit or delete a Job
- Story 3.7: Jobs list: tabs, groups and search
- Story 3.8: Home: upcoming visits

## Requirements & Constraints

- **Isolation:** every Job and Visit belongs to one Customer of one Provider; another Provider's Job or Visit returns not-found, proven by an automated test.
- **Job:** created only with Add job, status Active, with today's creation date. Required: Customer, Job description (one line, trimmed, up to 100 characters, not spaces only) and 1 to 5 Visits. Address is optional, up to 250 characters with the Customer Address rules. Every time a Customer is chosen (first pick or a change), the Address is replaced with that Customer's first Address, or cleared if it has none, even if it was typed by hand (BA decision, 30 Nov 2026). Editing the Address changes only this Job. At most one Estimate and one Invoice per Job.
- **Length limits:** typing is never cut off; on Save, "This is too long. Please shorten it." shows under the field and nothing is saved.
- **Required-field errors:** "Choose a customer.", "Add a job description.", "Add at least one visit."; Save is always enabled and focus moves to the first error.
- **Visit:** date, start time, end time and purpose (one line, trimmed, up to 100 characters), all required. Date defaults to today; only today or later can be chosen. No End date field: an end time earlier than the start means the Visit ends the next day, with **no next-day mark** anywhere. An end equal to the start is refused with "End time must be after the start." Other errors: "Choose a date.", "Choose a start time.", "Choose an end time.", "Add a purpose."
- A Visit has no address of its own (it uses the Job's) and always belongs to a Job. No repeating Visits, calendar invites or phone-calendar export; a Customer never sets or changes a Visit.
- Visits are ordered by date, then start time. Add visit is hidden at 5 Visits; Delete visit is hidden on the last Visit. Past-dated Visits, and all Visits of a Completed or Canceled Job, are view only.
- Overlap with another Visit that day on any Job shows a non-blocking warning, for example "You have another visit 10:00 AM–12:00 PM that day."
- **Statuses:** Active on creation. Completed only automatically when the Invoice is Paid (payment date recorded), never by hand, and then locked (no edit, delete or cancel). Cancel job cancels the Estimate and Invoice and records the cancel date; nothing is sent to the Customer. Move to Active (no confirmation) resets the Estimate and Invoice to Draft and clears the cancel date. Visits and Expenses never change on a status change.
- **Edit job:** only on an Active Job; only the Job description and Address. The Customer can't be changed; Visits and Expenses are edited on their own.
- **Delete job:** only an Active Job whose Estimate and Invoice are absent or Draft. It deletes the Visits, draft Documents and Expenses; the Customer stays. Same single guard as Customer delete/archive. Whether a Draft with a generated link still allows deleting is open.
- **Jobs list:** Active tab grouped Today / Tomorrow / Later this week / Next week / Upcoming, weeks starting Monday. Active Jobs with all Visits past go under **Not paid**, by last Visit, most recent first. Completed sorted by payment date, Canceled by cancel date, newest first. Search covers description, Customer name and phone, in the open tab only, from the first character. Usable within 3 s on 4G.
- **Home** is the first screen and lists Visits of **Active** Jobs for today and the next two days in the Provider's time zone (from Settings, not the phone), hiding Visits whose end time has passed. It shows as many full cards as fit, with an "N of M" count. Paid-this-month card is a Could.
- **Failures:** no signal shows "Couldn't save. Check your signal and try again. Nothing you typed is lost." with Try again, and input is kept. A concurrent change shows "This was changed on another device. Reload to see the latest." with Reload.
- US formats: MM/DD/YYYY, 12-hour times, $1,234.56. UI text in sentence case; Active, Completed and Canceled are always capitalised.

## Technical Decisions

- Job, Estimate and Invoice status machines are enforced server-side. Job statuses and their chip colours (Active light blue, Completed green, Canceled red) are defined in one place.
- Every request is checked against the signed-in Provider.
- Concurrency: a save over a record changed since it was opened is refused and leads to the Reload banner. It applies to Job edits, status changes and Visit saves on the Job screen.
- Visit times are stored as local time in the Provider's time zone, with no stored end date. Next day is derived from end < start; end = start is also rejected server-side.
- On the New Job form a Visit's Save sends nothing: Visits are held client-side and sent with the Job in one create request. Only on the Job screen does each Visit save on its own.
- The Job data model and the empty states for Estimate, Invoice, Expenses and Profit are built in this epic; their forms come in Epics 4 to 6. Whether Add estimate, Add invoice and Add expense show before then is the developers' call.
- Limits: 1 to 5 Visits per Job, 20 Expenses per Job.

## UX & Interaction Patterns

- Add job is a blue pill in the middle of the bottom bar (Home, Jobs, Add job, Customers, More). Neither the Jobs screen nor Home has a create button.
- Add and edit forms are bottom sheets (centred dialogs on desktop); lists are full screens. Sheets never stack: Add visit and Edit visit from New job replace the sheet content, as the Item picker does, and Save or Cancel returns to the form with everything kept. How Back, ✕ and swipe behave on the replaced content is undecided.
- Every sheet has ✕, Cancel and Save. With changes, ✕ or Cancel asks "Discard changes?" (Keep editing / Discard); without changes it closes at once. No success toasts.
- Choose customer is a full-screen list (A–Z, archived hidden, search by name and phone) with **New customer** pinned at the bottom. It opens the existing Customer form; the new Customer is saved at once and stays even if the Job isn't saved.
- Visit card on the Job screen and New Job form: first line in bold with the date and time window, for example "11/30/2026, 9:00 AM–10:00 AM" (always the date, never "Today"); the purpose in grey below, wrapping; › on the right.
- Visit card on Home: left side the day ("Today", "Tomorrow", "Wed, Nov 25") and the time; a thin vertical line; right side the purpose, "customer name · address" and the Job name (one line, ellipsis); no arrow. A tap opens the Job screen with "‹ Home".
- Date and time fields open the phone's native pickers but always display MM/DD/YYYY and 12-hour times. Past days are disabled.
- Confirm dialogs: the keep button (filled blue) on the left and the destructive action (white, red text and border) on the right. The Job "…" menu is a bottom sheet whose actions depend on status; a Completed Job has no "…"; Job rows in the list have no "…".
- Accessibility: rows at least 64 px, targets at least 48 px, text wraps at 200% zoom and large text, colour is never the only signal.

## Cross-Story Dependencies

- 3.1 needs Choose customer (3.2), the Visits part and sheet (3.3), and the Job screen (3.4) as its save destination. It reuses the Customer form, shared sheet, footer and discard dialog from Epics 1 and 2.
- The Customer delete/archive guard (Story 2.3) must include the Customer's Jobs, using the same guard as Delete job (3.6).
- 3.5, 3.6 and 3.7 build on the Job screen. 3.7 grouping and 3.8 Home depend on Visits (3.3) and statuses (3.5).
- Auto-Completed status and the payment date depend on Epic 8. The Estimate, Invoice, Expenses and Profit sections depend on Epics 4 to 6.
