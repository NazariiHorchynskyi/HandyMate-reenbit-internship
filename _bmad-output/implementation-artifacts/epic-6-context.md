# Epic 6 Context: Expenses, Job Profit and notifications

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Let the Provider log what a Job cost (parts, fuel) and see what the Job really made: the Job Profit is the product's reason to exist. The epic adds Expenses on a Job (add, edit, delete), the Expenses part and the Profit part on the Job screen, and tells the Provider when a Customer answers or pays, by email and by an in-app notification with a bell in the header. It builds on Jobs (Epic 3), Estimates (Epic 4), Invoices (Epic 5) and the simulated payment (Epic 8). The weekly and monthly Profit overview is out of the MVP, and the monthly Profit on Home is not part of this epic. No architecture document exists; technical choices follow the patterns already in the code (Visits on a Job are the closest model for Expenses).

## Stories

- Story 6.1: Add an expense to a Job
- Story 6.2: Edit and delete an expense
- Story 6.3: Expenses on the Job screen
- Story 6.4: Job Profit
- Story 6.5: Profit of a canceled Job and after Move to Active
- Story 6.6: Emails to the Provider
- Story 6.7: Notifications in the app
- Story 6.8: Profit overview for this week and this month (out of the MVP, do not build)

## Requirements & Constraints

- **Expense fields:** only **Expense name \*** (one line, up to 100 characters, trimmed on Save) and **Amount \*** (USD, more than $0, up to $999,999.99, 2 decimals, including tax). No date, Visit, receipt photo or category; no Expenses outside a Job.
- **Limits and status:** up to 20 Expenses per Job; Expenses can be added, edited and deleted on Active, Completed and Canceled Jobs. Deleting a Job deletes its Expenses (the delete dialog already words it).
- **Validation:** length limit checked on Save, never by cutting input. Errors: "Add an expense name.", "This is too long. Please shorten it.", "Keep the expense name on one line.", "Enter an amount more than $0." Back end returns business error codes; the front end maps them to texts.
- **Profit** = Invoice before tax (Invoice subtotal) − total Expenses:
  - shown only when the Job has an Invoice in any status (Pending, Rejected, Paid); the Estimate is never used;
  - with no Invoice (or after it is deleted): only "The profit shows once this job has an invoice.";
  - a Canceled Job: only "Profit isn't counted for a canceled job."; after Move to Active it is counted again from the Invoice;
  - a negative result is "Loss −$20.00" in red, with the word and a true minus; never an "Expected" label or forecast;
  - recalculated on every change to the Invoice or an Expense, including after the Invoice is Paid.
- **Privacy:** Expenses and Profit never appear on any Customer page, link or email.
- **Isolation:** another Provider's Job, Expense or notification returns not-found / is never shown; proven by automated tests.
- **Notification triggers** (exactly four, Customer actions only): Customer approves an Estimate, rejects an Estimate, rejects an Invoice, pays an Invoice through the link. The Provider's own actions (Paid in cash, Cancel job, Delete, Revise) create no email and no notification. The Customer never gets an email.
- **Email:** one email per event to the Provider's account email, sender name "HandyMate", subject "{Customer full name} {approved|rejected|paid} {estimate|invoice} {number}". Body: greeting, one sentence on what happened, a box with Job title, Customer, Total with tax, and "Approved/Rejected/Paid MM/DD/YYYY" in the Provider's time zone (plus the comment on a rejection), what to do next, one plain-text link "Open the job in HandyMate", sign-off, and a footer line naming the Provider's business. The link holds only the Job address, never a sign-in token. If sending fails, the Customer's action is still saved and the notification still created.
- **Save failure:** input stays with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**.
- **Formats:** US amounts "$1,240.00", MM/DD/YYYY, 12-hour times, Provider's time zone.

## Technical Decisions

- **Expense is an owned collection of Job** (as Visits): its own id, name, amount and position, no Provider of its own; reached only through the Job and its isolation filter; cascade-deleted with the Job. Each change raises the Job's version, so the 20-Expense limit is held by the Job's existing concurrency token (a racing save gets "changed elsewhere"). How an edit detects a conflict on a single Expense is decided in Story 6.2.
- The Job read returns the Expenses in the order added, their total and whether any exist; the client reads the Job again after each Expense change so the next Job save doesn't hit a stale version.
- Profit uses the Invoice subtotal (before tax); keep it out of every public (Customer) response.
- Emails to the Provider already exist for Estimate answers (Story 4.10), Invoice rejection and payment; Story 6.6 aligns them to one template with the Job link. Sign-in must return the Provider to the linked Job, not Home; a deleted Job opens "Job not found".
- Notifications are created at the same moment as the email for the same four events, stored per Provider with a read/unread state; times stored in UTC and shown in the Provider's time zone.

## UX & Interaction Patterns

- **Expense sheets:** bottom sheet (centred dialog on desktop) like Add visit: title left, ✕ right, no grab bar. **Cancel** and **Save** side by side; Save stays active. Add shows grey hints ("What you paid for, like mulch or fuel." / "The amount you paid, including tax."); Edit has no hints and a full-width red-outline **Delete**. Amount shows "$" and the number keypad; impossible characters can't be typed. Errors replace the hint, red ⓘ and red border, update while typing, as in My Items. Discard question after a change: "Discard changes?" with **Keep editing** / **Discard**. Delete confirm: "Delete this expense?" / "It will be removed from this job." with **Keep expense** (blue, focused, on top) / **Delete**. No success message after Save or Delete.
- **Expenses part** (after Invoice, before Profit): "No expenses yet." card when empty; rows with name left, amount and › right, oldest first; last row **Total**; with more than 3, only the 3 newest plus "Show all N expenses ⌄" / "Show fewer ⌃" expanding in place. **Add expense** is a text link under the card, hidden at 20 with no message.
- **Profit part** (after Expenses): rows "Invoice (before tax)" and "Expenses", the result in large green "Profit" or red "Loss −$x", then a lock icon and "Only you see the profit."
- **Bell and Notifications screen:** bell in the header of tab screens (Home, Jobs, Customers, More) with a red unread badge ("9+" above 9, none when zero); it replaces the current "Coming soon" message. The screen ("‹ previous screen") lists notifications newest first: sentence (for example "{Customer} approved estimate E-0001 · $187.43"), Job title, time ("Today, 9:14 AM", "Yesterday, 6:40 PM", then "11/21/2026, 9:14 AM"), and for rejections the start of the comment cut with "…". Unread rows bold with a blue dot. Tapping marks read, lowers the badge, and opens the Estimate or Invoice with "‹ Notifications"; if that document was deleted, its Job; if the Job was deleted, "Job not found". Empty: "No notifications yet." / "We'll tell you when a customer replies or pays." Load error: "Couldn't load." / "Check your signal and try again." with **Try again**.
- Tap targets at least 48 px; layouts work at 200% zoom.

## Cross-Story Dependencies

- 6.1 provides the model and add API used by 6.2 and 6.3; 6.3 hosts the sheets of 6.1 and 6.2 and enforces hiding Add expense at 20.
- 6.4 needs the Expenses total (6.1/6.3) and the Invoice subtotal (Epic 5); 6.5 depends on Job Cancel / Move to Active (Story 3.5) and Invoice delete and re-creation (Epic 5).
- 6.7 is triggered by the same events as 6.6; both hook into Estimate approve/reject (Epic 4), Invoice reject (Epic 5) and payment through the link (Story 8.3). Bell placement touches the app shell header (Story 1.6).
- Job delete (Story 3.6) already words the dialog for Expenses and relies on the Job read saying whether it has any.
