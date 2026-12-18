# Epic 6 Context: Expenses, Job Profit and notifications

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Let the Provider log what a Job cost and see its Profit, the product's reason to exist, and be told when a Customer answers or pays, by email and inside the app. Expenses and Profit live only on the Provider's Job screen and never reach a Customer page, link or email. Emails and notifications are triggered by the Customer answers and payments already recorded in Epics 4, 5 and 8. The monthly Profit on Home belongs to Story 3.8, and the this-week/this-month overview (Story 6.8) is out of the MVP.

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
- **Limits and status:** up to 20 Expenses per Job; add, edit and delete work on Active, Completed and Canceled Jobs. Deleting a Job deletes its Expenses.
- **Validation:** length checked on Save, never by cutting input. Errors: "Add an expense name.", "This is too long. Please shorten it.", "Keep the expense name on one line.", "Enter an amount more than $0." The back end returns business error codes; the front end maps them to texts.
- **Profit** = Invoice subtotal (before tax) − total Expenses:
  - shown only when the Job has an Invoice in any status (Pending, Rejected, Paid); the Estimate is never used;
  - no Invoice (or after it is deleted): only "The profit shows once this job has an invoice.";
  - Canceled Job: only "Profit isn't counted for a canceled job."; its Expenses stay editable but count nowhere; after Move to Active the Profit is counted again from the Invoice;
  - negative result: "Loss −$20.00" in red with the word and a true minus; never "Expected" or a forecast;
  - recalculated on every Invoice or Expense change, also after the Invoice is Paid.
- **Privacy:** Expenses and Profit never appear on any Customer page, link or email.
- **Isolation:** another Provider's Job, Expense or notification returns not-found or is never shown; proven by automated tests.
- **Save failure:** input stays with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**.
- **Events (6.6 and 6.7):** exactly four Customer events: estimate approved, estimate rejected, invoice rejected, invoice paid through the link. Nothing for the Provider's own actions (Paid in cash, Cancel job, Delete, Revise); nothing ever to the Customer.
- **Emails (6.6):** one email right after each event, from "HandyMate" to the Provider's account email.
  - Subject "{Customer full name as saved on the document} {approved|rejected|paid} {estimate|invoice} {number}".
  - Body: "Hello,", one sentence on what happened, a box (Job title, Customer, Total with tax, "Approved"/"Rejected"/"Paid" with MM/DD/YYYY in the Provider's time zone, the comment for a rejection), the next step and the plain-text link "Open the job in HandyMate" (the only link), then "Thanks," / "The HandyMate team" and nothing after.
  - The link holds only the Job address, never a token; signed out → sign-in, then the same Job; deleted Job → "This job no longer exists."
  - A failed email never undoes the Customer's action and never prevents the in-app notification.
- **Notifications (6.7):** created at the same moment as the email for the same events.
  - A red dot on the bell (no number) while there are new notifications.
  - The list shows only new notifications, newest first; they all become read when the list opens and disappear once the Provider leaves the screen; cards can't be tapped.
  - Never another Provider's.
- **General:** US formats ($1,234.56, MM/DD/YYYY, 12-hour times); event times stored in UTC and shown in the Provider's time zone; a save racing another device gets "changed elsewhere".

## Technical Decisions

- No architecture document exists; mirror Epics 4 and 5: clean layers, optimistic concurrency, the Customer's answer and its event saved in one transaction.
- **Expense is an owned collection of Job** (as Visits): reached only through the Job and its isolation filter, cascade-deleted with it; each change raises the Job's version, so the 20 limit is guarded by the Job's concurrency token. The client reads the Job again after each Expense change.
- The Job read returns the Expenses in the order added and their total; Profit uses the Invoice subtotal and is kept out of every public (Customer) response.
- The answer email is an event-driven outbox (Estimate and Invoice event records) processed by a background worker with limited retries; the Customer's answer is saved first and a send failure is only logged.
- The notification is created from the same event as the email; email links are built from the configured client base URL and carry no token; sign-in with a safe return URL already reopens the target page.
- System emails go from the product's own verified domain.

## UX & Interaction Patterns

- **Expense sheets:** bottom sheet (centred dialog on desktop) like New visit: title "New expense" / "Edit expense" on the left, ✕ on the right, no grab bar, a line under the title; **Cancel** and **Save** side by side, Save always active. New shows grey hints ("What you paid for, like mulch or fuel." / "The amount you paid, including tax."); Edit has no hints and a full-width red-outline **Delete**. Amount shows "$" and the number keypad; impossible characters can't be typed. Errors replace the hint (red ⓘ, red border) and update while typing, as in My Items. After a change, Cancel/✕ asks "Discard changes?" / "Your changes will be lost." with **Keep editing** / **Discard**. Delete asks "Delete this expense?" / "It will be removed from this job." with **Keep expense** (blue, first, focused) / **Delete**. No success message.
- **Expenses part** (after Invoice, before Profit): empty state "No expenses yet." in a white card, grey, vertically centred; rows with name left, amount and › right, oldest first, last row **Total**; over 3, only the 3 newest plus "Show all N expenses ⌄" / "Show fewer ⌃" expanding in place. **Add expense** is a text link under the card, hidden at 20 with no message.
- **Profit part** (after Expenses): rows "Invoice (before tax)" and "Expenses", then green "Profit $x" or red "Loss −$x", word and amount 22 px bold; under the card, as a caption, a lock icon and "Only you see the profit." Empty/canceled lines sit in the same white card with grey centred text.
- **Bell and Notifications screen:** bell in the header of tab screens (Home, Jobs, Customers, More), replacing the "Coming soon" message; header "‹ <previous screen>". Card: sentence (for example "{Customer} approved estimate E-0001 · $187.43"), the Job title, for a rejection the start of the comment on one line cut with "…", and the time ("Today, 9:14 AM", "Yesterday, 6:40 PM", then "11/21/2026, 9:14 AM"). Empty: bell icon, "No new notifications." / "We'll tell you when a customer replies or pays." Load error: "Couldn't load." / "Check your signal and try again." with outlined **Try again**.
- **See all estimates & invoices:** light blue full-width button pinned above the bottom menu in every state; opens Estimates & Invoices on the Estimates tab exactly as from More ("‹ More", More highlighted), with no way back to Notifications.
- If there is time: a red dot on the Estimates or Invoices tab after a status change to Approved, Rejected or Paid, cleared when that tab is opened; no dot on More.
- Tap targets at least 48 px; layouts work at 200% zoom.

## Cross-Story Dependencies

- 6.1 provides the model and add API used by 6.2 and 6.3; 6.3 hosts the sheets of 6.1 and 6.2 and hides Add expense at 20.
- 6.4 needs the Expenses total and the Invoice subtotal (Epic 5); 6.5 depends on Cancel / Move to Active (Story 3.5) and Invoice delete and re-creation (Epic 5).
- Job delete (Story 3.6) relies on the Job read saying whether it has Expenses.
- 6.6 reuses the answer-email pipeline of Stories 4.10 and 5.10/5.11 and the Job screen route; 6.7 hangs off the same events and needs the bell in the header (Story 1.6) and Estimates & Invoices (Story 4.13).
- The paid-through-the-link event comes from the simulated payment (Epic 8).
