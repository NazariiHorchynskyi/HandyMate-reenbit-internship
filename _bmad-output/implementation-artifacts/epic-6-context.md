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

- **Expenses:** name (up to 100 characters, one line, trimmed on Save) and amount (up to $999,999.99, more than $0); up to 20 per Job; allowed on Active, Completed and Canceled Jobs; deleted with the Job; no date, category or receipt.
- **Profit:** invoice total before tax minus all expenses; shown as "Profit" (green) or "Loss" (red, with a minus sign); needs an Invoice in any status; the Estimate is never used. A Canceled Job shows no numbers; Move to Active counts the Profit again.
- **Privacy:** no expense or Profit ever appears on any Customer page, link or email.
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

- No architecture document exists; mirror Epics 4 and 5 (clean layers, optimistic concurrency, one transaction for the answer and its event).
- The answer email is an event-driven outbox (`EstimateEvents`, `InvoiceEvents` with `Email*` columns) processed by `AnswerEmailWorker` through `SendAnswerEmailsHandler`, with `AnswerEmailPolicy` (three tries, then give up); the Customer's answer is saved first and a send failure is only logged.
- `Client:BaseUrl` is the client's address for links built on the server; links carry no token.
- Story 6.7 creates its notification in the same transaction as the Customer's answer event, and navigates inside the app by id, so it shares only the path shapes with email links.
- Sign-in with a return URL (`toSafeReturnUrl`) already keeps the target page.

## UX & Interaction Patterns

- Add and Edit expense are bottom sheets like the visit sheets (✕, Cancel/Save, "Discard changes?" question, Delete pop-up "Delete this expense?" with **Keep expense**); errors under the field as in My Items.
- The Job screen order: … Invoice, Expenses, Profit. Expenses show the 3 newest rows with "Show all N expenses ⌄"; Total row; **Add expense** as a text link under the card.
- Profit part states: no invoice, canceled, Profit/Loss with the lock line "Only you see the profit."
- Email mockups: `layouts/provider-emails/emails_to_the_provider.png`.

## Cross-Story Dependencies

- 6.1 → 6.2 → 6.3 → 6.4 → 6.5 build on each other on the Job screen; 6.4 needs Invoices (Epic 5) and 6.5 needs Job status changes (Story 3.5).
- 6.6 reuses the answer-email pipeline of Stories 4.10 and 5.10/5.11 and the Job screen route; 6.7 creates its notification at the same event as 6.6.
- Epic 8 (payment) will add paid-online events that feed the same email and notification.
