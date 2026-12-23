# Design Note: BUG-051 to BUG-055 and BUG-057. Document details, read notifications and Job texts
**Task:** (Story 4.6: "Estimate screen and the link"; also Stories 3.3, 3.6, 4.1, 5.1, 5.9 and 6.7)
- [BUG-051 A future Visit on a Completed or Canceled Job has no line that says why it can't be changed](https://github.com/Reenbit/camp-2026-mmartsinko/issues/716)
- [BUG-052 The Edit sheet of a Job is titled "Edit job" instead of "Edit"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/717)
- [BUG-053 The Delete job dialog says "draft documents" instead of "pending documents"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/718)
- [BUG-054 Estimates and Invoices don't show the current Job and Customer details while Pending, and don't keep them after the Customer's decision](https://github.com/Reenbit/camp-2026-mmartsinko/issues/719)
- [BUG-055 The new Estimate form doesn't say "Estimate" at the top](https://github.com/Reenbit/camp-2026-mmartsinko/issues/720)
- [BUG-057 Notifications are marked read before the list is shown](https://github.com/Reenbit/camp-2026-mmartsinko/issues/722)

**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-22

## 1. What this touches
Two bugs change behaviour: the details on documents (database, server) and the read notifications (server, contract, client). The other four are small client changes.

**Details on Estimates and Invoices (BUG-054), server and database.**
- "Details" here are four values: the Job title (the Job description), the Job address, the Customer's name and the Customer's first phone.
- Cause: the address, name and phone are copied when the document is created and never change again. An Invoice made from an Estimate copies the Estimate's copy. The Job title is never copied, so it is always the current one.
- Change: an open document shows the current details, and a closed one keeps its own:

| Document | Shows | Kept from |
| --- | --- | --- |
| Pending or Rejected Estimate or Invoice | the current details | - |
| Approved Estimate | its own copy | the approval |
| Paid Invoice | its own copy | the payment, online or in cash |
| Canceled document | its own copy | the cancel; one that was Approved keeps the copy from the approval |
| Any document after Move to Active | the current details | - |

- It applies everywhere the details are read: the Estimate and Invoice screens, both Customer pages, the Estimates and Invoices lists, the emails to the Provider and new notifications.
- In the code a Pending Estimate has the status `Draft` and a Rejected one `NotApproved`. These names don't change.
- An edit that changes one of the four details raises the version of the open documents that show it. A Customer who has the page open then sees "This estimate was just updated." (or "This invoice…") with **Refresh**, as after a change of the Line items (Nazarii's decision, 23 Dec 2026).
- The company block, Line items, tax and totals don't change.

**Read notifications (BUG-057), server and client.**
- Cause: `POST /api/notifications` marks the notifications read and returns them in one step. If the answer is lost, they are read but were never shown.
- Change: reading the list changes nothing. Once the cards are on the screen, the app sends a second request that marks exactly those cards read.

**Line with a lock on a Visit (BUG-051), client.** The view-only sheet of a Visit that isn't over yet shows "This job is completed. Its visits can't be changed." or "This job is canceled. Its visits can't be changed." A Visit that is over keeps its own line, whatever the Job's status.

**Job texts (BUG-052, BUG-053), client.** The sheet that edits a Job is titled "Edit". The Delete job dialog says "Its pending documents will be deleted too." or "Its pending documents and expenses will be deleted too."

**Heading of the new Estimate form (BUG-055), client.** "Estimate" shows above "Number and date after Save", as "Invoice" does on the new Invoice form.

## 2. Data flow
**Showing a document** (screen, Customer page or list)
1. The server reads the document with its Job and Customer in one query.
2. The status decides: Pending or Rejected takes the four details from the Job and the Customer; Approved, Paid or Canceled takes the document's own copy.
3. The answer has the same fields as today, so the client doesn't change.

**Editing a Job or a Customer while the Customer has the page open**
1. The Provider saves a new Job title, Job address, Customer name or first phone. Other edits, such as Notes or a second phone, don't count.
2. In the same save the server raises the version of the open documents that show it: the ones of that Job, or of all the Jobs of that Customer. Closed documents aren't touched.
3. The page finds the new version with its usual check (every 60 seconds, and on a return to the tab) and shows the banner. **Refresh** shows the new details.
4. If the Customer answers before that, the server refuses the answer to the old version and the same banner shows.

**Closing a document**
1. The Customer approves the Estimate or pays the Invoice, or the Provider records cash or cancels the Job.
2. The server reads the current details and copies all four to the document in the same save as the new status.
3. An approval also creates the Invoice. It is Pending, so it gets no copy and shows the current details.
4. Canceling a Job copies the details to its Pending or Rejected documents. An Approved Estimate already has its copy and keeps it. A Paid Invoice isn't touched, as today.

**Rejecting a document:** nothing is copied. The email and the notification take the Customer's current name and Job title.

**Move to Active:** the document becomes Pending and its copy is removed, so it shows the current details again.

**Opening Notifications**
1. The client sends `GET /api/notifications`. The server returns the unread notifications and changes nothing.
2. The client shows the cards. If the app is in the background at that moment, it waits until the app is visible again.
3. The client sends `POST /api/notifications/read` with the ids of the cards shown. The server marks those read, only the Provider's own, and answers `204`. An id that is already read or unknown is skipped.
4. After the `204` the red dot goes away. The cards stay until the Provider leaves the screen, as today.
5. If step 1 fails, "Couldn't load." shows and nothing is marked. If step 3 fails, the cards stay on the screen without an error, the dot stays, and the same cards show next time.
6. An empty list sends no second request.

**Opening a Visit of a closed Job:** the Job screen passes the Job's status to the Visit sheet. For a Completed or Canceled Job the sheet opens view only and shows the line for that status, or the "over" line for a Visit that is over.

## 3. Alternatives

### How an open document gets the current details

#### Option A1: read them from the Job and the Customer, copy them when the document closes
- **Pros:**
  - A Pending document can't be out of date, whatever screen changed the Job or the Customer.
  - Saving a Job or a Customer doesn't change.
  - Few places write the copy: approve, pay, pay in cash and cancel.
- **Cons:**
  - Every place that reads a document needs the same "current or own copy" rule.
  - Reading a document also joins the Customer.

#### Option A2: keep the copy, and update it on each save of the Job or the Customer
- **Pros:**
  - Reading a document stays as it is.
- **Cons:**
  - One Customer save may update the documents of many Jobs.
  - Every present and future way to change a Job or a Customer must remember to do it; a missed one brings this bug back.
  - Pending documents that are out of date now need a data fix.

### How the Customer's open page learns about an edited detail

#### Option F1: raise the version of the open documents in the same save
- **Pros:**
  - The banner, the version check and the refused answer already work this way, so the contract and the client don't change.
  - An answer that read the old details just before the edit can't be saved, so a closed document never keeps them.
- **Cons:**
  - One Customer save updates the open documents of all their Jobs.
  - A new way to edit these details must raise the version too. If it is missed, the details are still right, and only the banner is missing.

#### Option F2: send the details, or a key made from them, with the version and the answer
- **Pros:**
  - Saving a Job or a Customer doesn't change.
- **Cons:**
  - The contract, both Customer pages and the live updates branch change.

### What the document's own columns hold while it is open

#### Option B1: nothing (null) until the document closes
- **Pros:**
  - An old copy can't be shown by mistake, because there isn't one.
  - The customer name becomes nullable in C#, so the compiler points to every place that reads it, including the notification of a rejection.
- **Cons:**
  - The migration also makes the name column nullable and clears the copies of open documents.

#### Option B2: the copy from the creation, as today
- **Pros:**
  - The migration only adds the Job title column.
- **Cons:**
  - An old value stays next to the right one, and new code can read it without any warning.

### How notifications become read

#### Option C1: `GET` for the list, then `POST /api/notifications/read` with the ids shown
- **Pros:**
  - Only the cards that were on the screen become read. One that arrives in between stays new.
  - It is the solution the team already agreed on (22 Dec 2026).
  - Repeating either request is safe.
- **Cons:**
  - Two requests, and a contract change.

#### Option C2: the second request sends the time of the newest card
- **Pros:**
  - A small request, however long the list is.
- **Cons:**
  - Two Customers can answer at the same moment, and the earlier answer can be saved later. It would be marked read without being shown.

### How the Visit sheet knows the reason

#### Option D1: pass the Job's status, and the sheet works out the lock and the line
- **Pros:**
  - The lock and its text come from one value, so they can't disagree.
  - The sheet already works out whether a Visit is over, so every reason is decided in one place.
  - The Job screen passes a value it already has.
- **Cons:**
  - The sheet depends on the Job status, and its tests that set `locked` change.

#### Option D2: replace the `locked` flag with the reason: completed, canceled or none
- **Pros:**
  - The sheet doesn't need to know the Job statuses.
- **Cons:**
  - The Job screen has to turn the status into a reason first, so the rule is split between two places.

#### Option D3: keep `locked` and add the Job status next to it
- **Pros:**
  - The smallest change.
- **Cons:**
  - Two inputs that can disagree.

### Documents that are already closed

#### Option E1: the migration gives them the Job's current title, and their other three details stay
- **Pros:**
  - They look the same as before the release, and from then on they don't change.
- **Cons:**
  - The title may differ from the one at the approval, which was never stored.

#### Option E2: no title for them, and the screens read the Job's title
- **Pros:**
  - No data change.
- **Cons:**
  - The bug stays for these documents, and the rule needs an exception.

## 4. Chosen approach and why
1. **Current details: Option A1.**  
   **Reason:** The requirement says "as they are now", and reading them is the only way that is always true. The rule is written once for Estimates and once for Invoices, and every read uses it.

2. **Columns of an open document: Option B1.**  
   **Reason:** This bug exists because an old copy was easy to read. With no copy there is nothing to read by mistake, and the compiler finds the places to change.

3. **Read notifications: Option C1.**  
   **Reason:** It marks exactly what was shown, which is what the story asks for. The old `POST /api/notifications` is removed, so nothing can use the old behaviour.

4. **Reason on the Visit sheet: Option D1.**  
   **Reason:** One input can't contradict itself, and the sheet is part of the Jobs feature, so it may know the Job status. The New job form passes no status, as its Job isn't saved yet, and its Visits are never locked. The Job screen keeps its own check for the Visits list, which hides **Add visit**.

5. **Closed documents: Option E1.**  
   **Reason:** The app runs only on staging, so this is test data, and the title shown doesn't change.

6. **Telling the open page: Option F1.**  
   **Reason:** It reuses everything the banner already has, and it also makes an answer to old details impossible.

7. **`hasDraftDocuments` in the API keeps its name.**  
   **Reason:** The status is still `Draft` in the code, and only the text on the screen is wrong.

8. **See all estimates & invoices stays inactive while the list loads.**  
   **Reason:** It is no longer needed to protect the notifications, but Story 6.7 still asks for it.

## 5. Risks and impact
1. **A form open on another device:** an edit of the Job or the Customer is now a new version of the open Estimate and Invoice. If one of them is being edited on another device, its Save shows "This was changed on another device", as after any other change. The same happens to a Job edit when the Customer answers at that very moment, and saving again works.
   - **Saves that meet:** a new Customer name or first phone updates all their open documents in one save. It can meet an approval, a payment or a cancel of the same documents, and SQL Server may stop one of them (a deadlock). That save is lost as a whole and answers "changed on another device", never a server error.
2. **Data isolation:** the Customer pages have no signed-in Provider, so their queries skip the isolation filter. The new join with the Customer must start from the document's own Job and match the Provider. Only the name and the first phone are read, never the private notes. A test with two Providers covers it.
3. **Migration:** it adds the Job title to Estimates and Invoices, makes the customer name nullable, fills the title of closed documents and clears the copies of open ones. Undoing it fills the copies from the Job and the Customer, so the original copies of open documents are lost. A migration test covers both directions.
4. **Deployment:** the migration runs before the new API starts, so for a short time the old API can fail to read an open document. This is accepted for staging.
5. **A missed place:** documents are read by the two screens, the two Customer pages, the two lists, the two emails and the notifications. Each gets a test with a changed Job and Customer.
6. **Emails sent later:** an email is built after the answer is saved. For a rejection it uses the name and title at the moment of sending, which can be newer than the answer.
7. **Notifications already created:** their cards keep the name and title they were created with, as today.
8. **The app still open in an old version:** it calls the removed `POST /api/notifications`, gets an error and shows "Couldn't load." until it updates. Nothing is marked read.
9. **Leaving Notifications quickly:** the request that marks the cards read must continue after the screen closes. If it is lost, the cards show once more, which is better than missing an answer.
10. **Two devices:** both may show the same cards, and both mark them read. The second request changes nothing. The lock per Provider moves to the new request, so two of them can't block each other.
11. **Long lists:** the list has no limit, so the ids are sent to the database in a way that doesn't hit the SQL Server limit of 2,100 parameters. A test covers it.
12. **The live updates branch (`feature/live-updates`):** it isn't in `main` yet and changes the same Notifications screen, document readers and handlers. Whichever is merged second must be adapted: the Notifications screen there also calls the old `POST` when a new answer arrives. Live updates also send no event when a Job or a Customer is edited, so a document that is already open shows the new details only after it is opened again.
13. **Other open pull requests:** the renamed delete buttons (#723) and the failed delete texts (#724) change the Visit sheet and the delete text file. The changes are on different lines, so conflicts should be small.
14. **Existing tests, layouts and test cases:** tests that expect the old copies, `POST /api/notifications`, "Edit job", "draft documents" and an Estimate form without a heading change with the build. So do the layout sources in `docs/design/epic3/story6/job-edit/` and `docs/design/epic4/story1/estimate-form/`, and the cases in `qa/test-cases/` that quote the old texts.

## 6. Technologies
No new packages.

- .NET – 10, ASP.NET Core, EF Core 10 (one migration).
- SQL Server – 2022 locally, Azure SQL Database on staging.
- Angular – 22, TypeScript – 6, RxJS – 7.
- NSwag – 14, for the generated client.
- xUnit with Testcontainers, Vitest – 5.

## 7. Questions for the BA/QA intern
- **Requirements, BUG-054:** an approved Job is canceled, moved back to Active, and its Invoice is then paid. The Estimate is still Pending on a Completed Job, so it keeps following the Customer's name and phone, while the Paid Invoice doesn't. Is that right?
- **Requirements, BUG-051:** a Visit that is over on a Completed or Canceled Job shows "This visit is over. It can't be changed.", not the Job's reason. Is that right?
- **Testing, BUG-052 and BUG-053:** the issues say they weren't checked on a device yet. Please confirm them on staging before the fix is merged.

## 8. Estimate
4 Hours.

- design note - 0.5;
- failing tests - 0.5;
- document details: migration, rule, readers, emails and notifications - 1;
- read notifications, server and client - 0.5;
- Visit line, Job texts, Estimate heading and the layouts - 0.5;
- generated client, full checks and a check in the browser - 1.
