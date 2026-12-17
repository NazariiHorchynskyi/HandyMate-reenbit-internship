# Epic 6 Context: Expenses, Job Profit and notifications

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Let the Provider log what a Job cost and see its Profit, the product's reason to exist, and be told when a Customer answers or pays, by email and inside the app. Expenses and Profit live only on the Provider's Job screen and never reach a Customer page, link or email. The notifications reuse the Customer answers already recorded in Epics 4 and 5. The monthly Profit on Home belongs to Story 3.8, and the this-week/this-month overview (Story 6.8) is out of the MVP.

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
- **Save failure:** input stays with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**.
- **Emails to the Provider (6.6):** one email right after each of four Customer events: estimate approved, estimate rejected, invoice rejected, invoice paid through the link.
  - Subject "{Customer} {approved|rejected|paid} {estimate|invoice} {number}".
  - Sent from "HandyMate" to the account email only.
  - Body: "Hello,", one sentence, a box (Job, Customer, Total with tax, "Approved"/"Rejected"/"Paid" with MM/DD/YYYY in the Provider's time zone, and the Customer's comment for a rejection), the next step with the plain-text link "Open the job in HandyMate", the sign-off "Thanks," / "The HandyMate team"; no footer line (dropped on 15 Dec 2026)
  - The link holds only the Job address, never a sign-in token.
  - Signed out → sign-in, then the same Job. Deleted Job → "Job not found".
  - The link is the only link in the email.
  - No email for the Provider's own actions (Paid in cash, Cancel, Delete, Revise) and never any to the Customer.
  - A failed email never undoes the Customer's action nor the in-app notification.
- **Notifications (6.7):** created at the same moment as the email for the same four events; bell badge ("9+" above 9) on tab screens; a Notifications screen, newest first, unread bold with a blue dot; tapping marks read and opens the estimate or invoice (the Job if the document is gone, "Job not found" if the Job is gone); empty and load-failure states; never another Provider's.
- **General:** US formats ($1,234.56, MM/DD/YYYY, "Today, 9:14 AM"), Provider's time zone, isolation per Provider (another Provider's id is not-found).

## Technical Decisions

- **Expense is an owned collection of Job** (as Visits): its own id, name, amount and position, no Provider of its own; reached only through the Job and its isolation filter; cascade-deleted with the Job. Each change raises the Job's version, so the 20-Expense limit is held by the Job's existing concurrency token (a racing save gets "changed elsewhere"). How an edit detects a conflict on a single Expense is decided in Story 6.2.
- The Job read returns the Expenses in the order added, their total and whether any exist; the client reads the Job again after each Expense change so the next Job save doesn't hit a stale version.
- Profit uses the Invoice subtotal (before tax); keep it out of every public (Customer) response.
- No architecture document exists; mirror Epics 4 and 5 (clean layers, optimistic concurrency, one transaction for the answer and its event).
- The answer email is an event-driven outbox (`EstimateEvents`, `InvoiceEvents` with `Email*` columns) processed by `AnswerEmailWorker` through `SendAnswerEmailsHandler`, with `AnswerEmailPolicy` (three tries, then give up); the Customer's answer is saved first and a send failure is only logged.
- `Client:BaseUrl` is the client's address for links built on the server; links carry no token.
- Story 6.7 creates its notification in the same transaction as the Customer's answer event, and navigates inside the app by id, so it shares only the path shapes with email links.
- Sign-in with a return URL (`toSafeReturnUrl`) already keeps the target page.

## UX & Interaction Patterns

- **Expense sheets:** bottom sheet (centred dialog on desktop) like Add visit: title left, ✕ right, no grab bar. **Cancel** and **Save** side by side; Save stays active. Add shows grey hints ("What you paid for, like mulch or fuel." / "The amount you paid, including tax."); Edit has no hints and a full-width red-outline **Delete**. Amount shows "$" and the number keypad; impossible characters can't be typed. Errors replace the hint, red ⓘ and red border, update while typing, as in My Items. Discard question after a change: "Discard changes?" with **Keep editing** / **Discard**. Delete confirm: "Delete this expense?" / "It will be removed from this job." with **Keep expense** (blue, focused, on top) / **Delete**. No success message after Save or Delete.
- **Expenses part** (after Invoice, before Profit): "No expenses yet." card when empty; rows with name left, amount and › right, oldest first; last row **Total**; with more than 3, only the 3 newest plus "Show all N expenses ⌄" / "Show fewer ⌃" expanding in place. **Add expense** is a text link under the card, hidden at 20 with no message.
- **Profit part** (after Expenses): rows "Invoice (before tax)" and "Expenses", the result in large green "Profit" or red "Loss −$x", then a lock icon and "Only you see the profit."
- **Bell and Notifications screen:** bell in the header of tab screens (Home, Jobs, Customers, More) with a red unread badge ("9+" above 9, none when zero); it replaces the current "Coming soon" message. The screen ("‹ previous screen") lists notifications newest first: sentence (for example "{Customer} approved estimate E-0001 · $187.43"), Job title, time ("Today, 9:14 AM", "Yesterday, 6:40 PM", then "11/21/2026, 9:14 AM"), and for rejections the start of the comment cut with "…". Unread rows bold with a blue dot. Tapping marks read, lowers the badge, and opens the Estimate or Invoice with "‹ Notifications"; if that document was deleted, its Job; if the Job was deleted, "Job not found". Empty: "No notifications yet." / "We'll tell you when a customer replies or pays." Load error: "Couldn't load." / "Check your signal and try again." with **Try again**.
- Email mockups: `layouts/provider-emails/emails_to_the_provider.png`.
- Tap targets at least 48 px; layouts work at 200% zoom.

## Cross-Story Dependencies

- 6.1 provides the model and add API used by 6.2 and 6.3; 6.3 hosts the sheets of 6.1 and 6.2 and enforces hiding Add expense at 20.
- 6.4 needs the Expenses total (6.1/6.3) and the Invoice subtotal (Epic 5); 6.5 depends on Job Cancel / Move to Active (Story 3.5) and Invoice delete and re-creation (Epic 5).
- Job delete (Story 3.6) already words the dialog for Expenses and relies on the Job read saying whether it has any.
- 6.6 reuses the answer-email pipeline of Stories 4.10 and 5.10/5.11 and the Job screen route; 6.7 creates its notification at the same event as 6.6.
- Epic 8 (payment) will add paid-online events that feed the same email and notification.
