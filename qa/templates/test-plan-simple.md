# Test plan: MVP (Release 1)

## 1. Introduction

### 1.1 Product overview

A mobile web app for a one-person service business in the US: handymen, gardeners, cleaners, HVAC technicians, plumbers. The Provider opens the app in the browser on their phone. The Customer has no account and only opens links.

The MVP covers one job from start to finish, in as few taps as possible:

**Customer → Estimate → Approved by link → Invoice → Paid → Expenses → Profit**

The MVP is used in a free pilot with real Providers from early January 2027. Scope follows the MVP Scope document, version 1.1, agreed with the client on 20 Nov 2026.

### 1.2 Team

2 QA/BA specialists and 3 developers. Each QA/BA works with the client, writes stories and AC, and tests them. Test cases are reviewed by the other QA/BA.

---

## 2. Scope

### 2.1 In scope

All MVP features are **Must** unless marked **Could**. **Could** features are tested only if they are built. Rules not yet confirmed with the client are tested as written in the backlog.

#### Epic 1: Account, onboarding and Company profile

| Story | What we check |
|---|---|
| **1.1 The app is online** | The app installs to the home screen (PWA): the HandyMate icon, full screen, nothing under the status bar or the home indicator, a plain message when started offline |
| **1.2 Sign up** (tested by QA-1) | Create an account with email, password and **Confirm password**; password rules: 8+ characters, a capital letter and a digit (a separate error for each broken rule); passwords don't match; email already used; the confirmation email arrives and its link works; the "Confirm your email" banner; **Resend** |
| **1.3 Sign in and sign out** | Correct password; no account for the email; wrong password; stays signed in after the browser is closed and opened again; sign out on this device only (other devices stay signed in); user B can't open user A's pages |
| **1.4 Forgot password** | Email with an account: the reset email arrives. No account: the message and **Create an account**, no email is sent. The link works once and expires after 60 minutes; **Confirm password**; passwords don't match; the new password works and the old one doesn't; other devices are signed out |
| **1.5 First screen after sign-up** | One screen: business name and phone; **Continue**; **Skip for now**, and the details can be finished later; the welcome message; tax 0% and the time zone from the phone |
| **1.6 App menu** | Bottom bar with Home, Jobs, Add job, Customers and More; tabs appear as their screens are delivered; a Job is created only from **Add job**; the More menu has My Items and Settings; the bell is shown but does nothing; **Back** |
| **1.7 Company profile** | Business name (required), one or two phones, address (optional), company email (optional, pre-filled with the sign-up email); logo JPG or PNG up to 1 MB, or initials when there is no logo; preview of the header Customers see; the "Saved." message; saving with no phone is refused; save without a connection; a change made on another phone
| **1.8 Tax and time zone** | Tax name and rate (0–100%, up to 3 decimal places); at 0% the tax name is unavailable; the time zone is detected from the phone and can be changed. That the rate pre-fills every new Estimate and Invoice is checked with Epics 4 and 5, when there are documents |
| **1.9 Account** | Change the password under More › Account: wrong current password, rules, passwords don't match, the same as the current one. The "Your password was changed" email and other devices being signed out work as after a reset and are checked in 1.4; sign out is checked in 1.3 |

#### Epic 2: Customers and My Items

| Story | What we check |
|---|---|
| **2.1 Customer card** | Name and email (required); phone not required, up to 3 phones and 3 addresses with labels (Home, Rental, Work, Other); on-site contact; private notes; warning when a phone already belongs to another Customer; edit from the card |
| **2.2 Customer list and search** | A–Z list; search by part of a name or a phone as you type |
| **2.3 Delete or archive a Customer** | Archive after confirmation; delete only a Customer with no linked or shared documents; a Customer with sent documents can only be archived; the Archived tab; reactivate an archived Customer |
| **2.4 My Items** | Add, edit and delete an item: name, default price, taxable or not, service or material; the list starts empty; A–Z list; search as for Customers; changing a price doesn't change documents already made |
| **2.5 Add an item while creating a document** | Pick an item from My Items, or type a new name and price; **Save to My Items** is ticked by default |

#### Epic 3: Jobs

| Feature | What we check |
|---|---|
| **Add job and New Job form** | **Add job**, the blue pill button in the middle of the bottom bar, is the only way to create a Job: no New Job button on the Jobs screen; the form opens as a bottom sheet and has Customer *, Address, Job description *, Visits *; the Address is pre-filled from the Customer's first address when a Customer is chosen the first time and stays as it is when the Customer is changed, isn't required, changes only this Job, and takes up to 250 characters (over the limit "This is too long. Please shorten it." on **Save**); the Job description is one line of up to 100 characters, spaces only are refused; typing over the limit isn't cut off, and on **Save** "This is too long. Please shorten it." shows and nothing is saved; **Save** is always active: with a missing field the Job isn't saved, a message is shown under each such field ("Choose a customer.", "Add a job description.", "Add at least one visit.") and focus moves to the first one; a new Job is Active with today's creation date and the Job screen opens; **Cancel** and **Save** at the bottom; ✕ or **Cancel** after changes asks "Discard changes?" with **Keep editing** and **Discard** |
| **Choose customer** | A full-screen list of the Provider's Customers A–Z, without archived ones; each row shows the name, the email and the first phone if the Customer has one; search by part of a name or a phone as you type, not by email; skeleton rows while loading, "Couldn't load. Check your signal and try again." with **Try again** on failure; "No customers yet."; "All your customers are archived." when every Customer is archived; and "No one called 'Lin'." with the button "Add 'Lin' as a new customer", without a "+", which opens the Customer form with "Lin" in Name; **New customer** is always visible and opens an empty Customer form with all its rules (name and email required, phone not required); a phone that already belongs to another Customer shows a warning with **Choose {name}** (picks that Customer and returns to New job) and **Save anyway** (creates the new Customer); the new Customer is saved to Customers at once, New job opens with it chosen and no "Saved." message, and it stays even if the Job isn't saved |
| **Visits** | 1 to 5 Visits per Job; date, start time, end time and purpose, all required; an end time earlier than the start time is on the next day, shown as "(next day)", for example "11/23/2026, 10:00 PM–1:00 AM (next day)", and "End time must be after the start." only when the end equals the start; purpose of up to 100 characters, over the limit "This is too long. Please shorten it." on **Save**; Add visit and Edit visit from New job replace the content of the same sheet, and after **Save** or **Cancel** the New job form comes back with everything kept; **Cancel** and **Save** at the bottom; the date and time fields always show MM/DD/YYYY and the 12-hour time, and a tap opens the phone's own picker; "no signal" and "changed on another device" for a Visit only on the Job screen; messages "Choose a date.", "Choose a start time.", "Choose an end time.", "End time must be after the start.", "Add a purpose."; only today or a later date, past days inactive; a warning "You have another visit … that day." when another Visit that day (on any Job) overlaps, saving still allowed; Visits listed earliest first, the same day by start time; **Add visit** hidden at 5 Visits; edit a Visit; **Delete visit** with "Delete this visit?", hidden for the last Visit; a past Visit opens view only, without **Save** and **Delete visit**; a Completed or Canceled Job has no **Add visit** and its Visits are view only; a Visit uses the Job's address and has no address of its own |
| **Job screen** | Job card with the description, "Created MM/DD/YYYY" and the status chip; no "This job is canceled" banner; Customer with the first phone if there is one (a tap starts a call), the email and the Job address; Visits; Estimate and Invoice with the number, issue date, total and status chip, or "No estimate yet." with **Add estimate** and "No invoice yet." with **Add invoice**; Expenses, or "No expenses yet." with **Add expense**; Profit (see Epic 6); the empty states of the Estimate, Invoice, Expenses and Profit parts are checked with Epic 3, the forms with Epics 4–6 |
| **Job status** | A new Job is Active; it becomes Completed automatically when its Invoice is paid, never by hand, and the payment date is recorded; **Cancel job** in the **…** menu asks "Cancel this job?" with **Keep job** and **Cancel job**, then the Job is Canceled, its Estimate and Invoice become Canceled, the cancel date is recorded and the Customer gets nothing; **Move to Active** on a Canceled Job works at once, with no confirmation, and its Estimate and Invoice become Draft, and the cancel date is cleared; if Cancel job or Move to Active fails, the status stays and "Couldn't save…" with **Try again** or "This was changed on another device…" with **Reload** shows; Visits and Expenses stay as they were; chips show the word and a color: Active light blue, Completed green, Canceled red |
| **Edit or delete a Job** | The **…** menu of an Active Job: **Edit**, **Delete job** (only when allowed), **Cancel job**, **Back to job**; a Canceled Job: only **Move to Active** and **Back to job**; a Completed Job has no **…**; Job rows in the list have no **…**; **Edit** changes only the description and the address, with **Cancel** and **Save**, the Customer can't be changed; delete only a Job with no Estimate and no Invoice, or only Drafts; the dialog text depends on whether the Job has Draft documents and Expenses; the Customer stays after the Job is deleted |
| **Job list** | Active, Completed and Canceled tabs, Active selected; an Active row shows the description, the Customer, the address, the visit date and the purpose of that Visit on its own line; grouped by the next Visit: Today, Tomorrow, Later this week, Next week, Upcoming, nearest first, the week starts on Monday; Jobs whose Visits have all passed and that aren't paid are at the bottom under **Not paid**; Completed rows show a green "Paid MM/DD/YYYY", sorted by payment date, and Canceled rows a red "Canceled MM/DD/YYYY", sorted by cancel date, newest first; about 5 Jobs on one screen, the rest by scrolling; search by part of the description or of the Customer's name or phone, only in the open tab; the empty-tab and "No jobs found for 'gutter'." messages; no New Job button and no button for the list of all Estimates and Invoices (where that list is reached from is open, most likely More `[OPEN — OQ-79]`) |

#### Epic 4: Estimates

| Feature | What we check |
|---|---|
| **Estimate editor** | Customer name, address and phone come from the Job and can't be edited; items from My Items or typed by hand, up to 20 lines; tax rate pre-filled from Settings and can be changed; can't be saved without a tax rate, and a message asks to fill in the tax; subtotal, tax and total calculated automatically; **Preview** |
| **Estimate the Customer sees** | Header with the Provider's name, phone and address; number E-0001 and issue date; Customer name, address and phone; each item marked taxable or not and S or M; subtotal; tax name and rate; total; no private notes, Expenses or Profit |
| **Share the link** | **Generate link** and copy it; the link is sent outside the app (Messages, WhatsApp, email app) |
| **Customer approves or rejects** | Opens from the link with no account and no sign-in; **Approve**, or **Reject** with a comment; a second tap to confirm, so nothing is approved by accident; date and time of the answer are recorded |
| **Estimate status** | Draft; Approved; Not approved; Canceled when the Job is canceled, and Draft again when the Job is moved back to Active; an approved Estimate creates a Draft Invoice; an edited approved Estimate goes back to Draft (not yet confirmed) |
| **Revise and resend** | After a rejection, the updated Estimate is shared with a new link and the Customer answers again; a link works for 7 days and opens only its own version |
| **Delete an Estimate** | Only a Draft Estimate can be deleted |
| **Email notifications** | The Provider gets an email when an Estimate is approved, or rejected with the comment |
| **In-app notifications** (Could) | The same events in the app; the team confirms in 2–3 weeks |

#### Epic 5: Invoices

| Feature | What we check |
|---|---|
| **Invoice editor** | A Draft Invoice is created automatically when the Estimate is approved, or created in the Job without an Estimate; the same rules as the Estimate editor: Customer from the Job, up to 20 lines, tax pre-filled and required, totals calculated; **Preview**; a Paid Invoice can't be edited or canceled |
| **Invoice the Customer sees** | The same layout as the Estimate, with number I-0001 and issue date; **Pay $150.00** opens the Payment page; opens with no account and no sign-in; no private notes, Expenses or Profit |
| **Share the link** | **Generate link** and copy it; the link is sent outside the app |
| **Invoice status** | Draft when created; Paid when the Customer pays through the link or the Provider marks a cash payment; Canceled when the Job is canceled, and Draft again when the Job is moved back to Active |
| **Mark as paid in cash** | The Provider marks the Invoice as paid in cash; the Invoice becomes Paid and the Job becomes Completed |

#### Epic 6: Expenses and Profit

| Feature | What we check |
|---|---|
| **Expenses on a Job** | Add, edit and delete an Expense: title and price, up to 20 per Job; **Add expense** in an Active, Completed or Canceled Job; the Total of all Expenses |
| **Job Profit** | Calculated automatically: Invoiced (before tax) − Expenses = Profit; updates after every change; shown only after an Invoice is added, before that "Add an invoice and your expenses to see the profit of this job." or "Add an invoice to see the profit of this job."; Profit in green, a loss in red as "Loss −$20.00"; still shown for a Canceled Job, calculated from the canceled Invoice's total before tax − Expenses; a lock icon and "Only you see the profit."; visible only to the Provider, never on a Customer link |

#### Epic 7: Home

| Feature | What we check |
|---|---|
| **Home** | The first screen after opening the app; scheduled Visits for the next 3 days, including today; each Visit card shows the day (Today, Tomorrow, or for example "Fri, Nov 27"), the start and end time, the purpose and "Customer · address" in full, and the Job description on one line, cut with "…" |
| **Paid invoices total** (Could) | Sum of Invoices paid this month, by link and in cash |

#### Epic 8: Getting paid (simulated)

| Feature | What we check |
|---|---|
| **Customer pays the Invoice** | **Pay $150.00** opens the Payment page with **Pay** and **Cancel**. **Pay**: the Invoice becomes Paid, the Job becomes Completed, the Provider gets an email. **Cancel**: back to the Invoice, nothing changes. Date and time of the payment are recorded. No real money is taken |

### 2.2 Out of scope

- **Computers and tablets.** Testing is done only on phones, even though the MVP Scope lists desktop browsers and a side bar on a computer.
- Postponed to Release 2: real card payments (Stripe), subscription and paying for the app, read-only mode after the trial, the admin tool, refunds and disputes, the month calendar, Customer history on the Customer card, changing the account email, status labels of the Estimate and Invoice on the Job row in the Jobs list, the "Sent" status.
- Not in the MVP: sending Estimates and Invoices by email from the app, photos on Invoices, discounts and deposits, Expense categories and receipt photos, filters and sorting in the Job list, Google or Apple sign-in, license number.
- API, database, server, pipeline and automated tests (covered by developers).
- Checks that need a developer to change data or settings on staging, e.g. ending a session before its 7 days or the lock after failed sign-ins (left to developers).
- Load testing, penetration testing, measuring tools.
- Full accessibility audit and screen readers.
- Dark theme, other languages, offline mode, a native app.

---

## 3. Test approach

### 3.1 Test types

| Type | Description | When |
|---|---|---|
| **Positive testing** | Valid input: the app does what the AC says | Each story, once the entry criteria are met |
| **Negative testing** | Wrong or empty input: the app refuses it with a clear message, and nothing is saved | Each story, once the entry criteria are met |
| **Smoke testing** | 15-minute check of the main path: sign in, open a Job, open an Estimate link, sign out | Every new build on staging |
| **End-to-end testing** | The whole main flow on both phones: Customer → Job → Estimate → approved by link → Invoice → paid → Expenses → Profit | Once Epics 3–8 are on staging, then before each demo |
| **Regression testing** | High priority test cases of finished stories are run again | Weekly, before the demo |
| **Exploratory testing** | 60-minute session with one goal, e.g. "send an Estimate as a 60-year-old user with large text" | Once per story |
| **Acceptance testing** | The client checks each story at the demo and accepts it or reports a problem | Weekly demo, led by the QA/BA |
| **UI and usability checks** | The checklist in 3.2 | Each story |

### 3.2 UI and usability checklist

- The screen fits the phone: no sideways scrolling.
- With the phone's large-text setting and at 200% zoom, nothing is cut off.
- Buttons are at least 48 px and easy to tap with a thumb.
- Every field has a label; errors are shown in words under the field.
- Error screens show a plain message, never technical text.
- If saving fails, the typed text stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**.
- US formats: $1,234.56, MM/DD/YYYY, 12-hour time, in the Provider's time zone.
- The screen opens in about 3 seconds on mobile data.
- After **Sign out**, **Back** shows no personal data.
- Emails arrive within 1 minute, in the inbox and not in spam.
- Customer links open in the phone browser and inside messaging and email apps.

### 3.3 Test design techniques

- **Boundary value analysis:** test just below, at, and just above a limit. Password of at least 8 characters → 7, 8 and 9 characters. Estimate of up to 20 lines → 19, 20 and 21 lines.
- **Equivalence partitioning:** one value from each group. Email: valid, without @, empty, already registered.
- **State transition testing:** each status change of a Job, Estimate and Invoice, and the actions allowed in each status.
- **One invalid value per negative test.**

---

## 4. Test environment

### 4.1 Environment

- **Staging:** [URL], updated after each merge.
- **Build version:** from `GET /api/status` on staging; recorded in every test run and bug.
- **Emails:** sent only to the team's test inboxes.

### 4.2 Devices

Only phones are used.

| Device | Browser | Used for |
|---|---|---|
| iPhone 15, iOS 26.6.2 | Safari, the two latest versions | Every story |
| Nothing Phone (4a), Android 17 | Chrome, the two latest versions | Every story |
| Email apps: Gmail, Outlook, iPhone Mail | On the phones | Account emails and Provider notifications |
| Messaging apps: Messages, WhatsApp | On the phones | Customer links for Estimates and Invoices |

Every test case is run on both phones, by one QA or by both in parallel. A test case passes only if it passes on both phones. Customer links are opened on the other phone, with no one signed in.

### 4.3 Test data

- **Test emails:** [list]; for new accounts use `qa+1@[domain]`, `qa+2@[domain]`…; an email with no account.
- **Accounts:** A `qa+1@[domain]` for most cases; B `qa+5@[domain]` for data isolation; `qa+2@[domain]` with an email never confirmed and `qa+3@[domain]` for the 60-minute reset link (1.4); one new account per onboarding case, `qa+ob1@[domain]`…`qa+ob7@[domain]` (1.5); `qa+cp5@[domain]` for the pre-filled company email (1.7). Each test case's README lists the accounts it uses.
- **Passwords:** valid `Plumber2026`; 7 characters `Plumb1A`; no digit `Plumbers`; no uppercase `plumber2026`; Confirm password that differs: `Plumber2027`.
- **Company:** a long name; a name with an apostrophe ("O'Brien & Sons"); 1 phone and 2 phones.
- **Logo:** small JPG and PNG; a camera photo over 1 MB (the app shrinks it before upload, so it is accepted); a PDF.
- **Tax:** 0, 8.25, 8.875, 100; keys the rate field must ignore: `101`, a fourth decimal place (`8.8755`), a second point; the phone's region set to United States, so the keypad has a point (BUG-003).
- **Customers:** one with 3 phones and 3 addresses; one with no phone; two Customers with the same phone; one with private notes; one with no documents (for delete) and one with a shared Estimate (for archive).
- **My Items:** a taxable service, a non-taxable material, a price with cents.
- **Documents:** an Estimate with 1 line and with 20 lines; a rejection comment.
- **Profit:** an Invoice with a subtotal of $150.00, 8.25% tax and Expenses of $40.00 and $10.00 → Profit $100.00.
- No real personal data or real passwords.

---

## 5. Risks and mitigation

| # | Risk | Mitigation |
|---|---|---|
| **R1** | **Unauthorized access to an account** | A wrong password is refused with "Email or password is incorrect.", which doesn't say which part is wrong. An unknown email shows "We couldn't find an account with that email." (agreed with the client on 2026-11-12). A reset link works only once and for 60 minutes. The old password stops working after a change, and other devices are signed out. After sign out, **Back** shows nothing |
| **R2** | **User B sees user A's data** | Sign in as A and copy the links to a Customer, a Job, an Estimate and an Invoice. Sign in as B on the other phone and open them → "not found", and none of A's data shows |
| **R3** | **Emails don't arrive, or their links don't open** | Sign up, reset the password and trigger each Provider notification with Gmail, Outlook and iCloud inboxes. The email arrives within 1 minute, not in spam. Open the link from the email app on both phones |
| **R4** | **Data is saved wrongly or lost** | Save → reopen → the same values, on both phones. The last company phone can't be removed. The tax rate is saved exactly as typed. Airplane mode while saving → the typed text stays |
| **R5** | **The Customer sees private data or the wrong document** | On every Customer link, check that private notes, Expenses and Profit are not shown. A changed link address doesn't open another document. Each link opens only its own version and stops working after 7 days |
| **R6** | **Approval or payment happens by accident** | **Approve**, **Reject** and **Pay** each need a second tap; **Cancel** on the Payment page changes nothing |
| **R7** | **Wrong totals or Profit** | Check subtotal, tax, total and Profit by hand against the test data, with taxable and non-taxable items. Changing a My Items price doesn't change existing documents |
| **R8** | **Wrong status after an action** | Check every status change from 2.1: Estimate approved → Draft Invoice; Invoice paid → Job Completed; Job canceled → Estimate and Invoice Canceled; Job moved back to Active → Estimate and Invoice Draft; Paid Invoice can't be edited |
| **R9** | **Poor usability on a phone for older users** | Large text and 200% zoom; small screen; buttons of at least 48 px; clear errors; the keyboard doesn't hide the button |

---

## 6. Entry and exit criteria

### 6.1 Entry criteria

- [ ] The story is finalized, documented and approved (not in review).
- [ ] Development is complete, and all the story's functionality is deployed to staging; the build version is known.
- [ ] Test cases are written and reviewed by the other QA/BA.
- [ ] Required test data and test accounts are available.
- [ ] No open question blocks the story.

### 6.2 Suspension criteria

Testing stops and the dev lead is informed if:

- Staging is down, the smoke test fails, or the main path is blocked.
- A change request is received that changes the whole implemented logic.

### 6.3 Exit criteria

For each epic:

- [ ] 100% of planned test cases are executed; at least 95% of executed test cases passed, and all High priority test cases passed.
- [ ] Every AC has at least one passed test case.
- [ ] Passed on the iPhone and on Android.
- [ ] No open bugs with Critical or Major severity, or with High priority.
- [ ] Remaining bugs are filed, triaged, and the client agreed to fix them later.

For the MVP release:

- [ ] Every epic meets the criteria above.
- [ ] The end-to-end main flow passed on both phones.
- [ ] The final regression passed on both phones.
- [ ] A test summary report is shared with the team and the client.

---

## 7. Defect management

Bugs are reported with the bug report template, as GitHub issues of type **Bug** with the label of the epic (`Epic1`, `Epic2`…), added as a sub-issue of the story. Each bug is reproduced twice and checked for duplicates before filing.

Severity and priority are set separately. Severity is how much the bug breaks; priority is how soon it must be fixed for this release. A Minor bug can have High priority, e.g. a typo in the sign-up email.

### 7.1 Severity

| Severity | Meaning | Example |
|---|---|---|
| **Critical** | Security or data problem, or the main path is blocked with no workaround | User B sees A's Customers; the Customer sees Profit on a link; a wrong Invoice total; nobody can sign up; staging is down |
| **Major** | An AC isn't met, but there's a workaround | The email lands in spam; the layout breaks with large text; the Job doesn't become Completed after a payment |
| **Minor** | Cosmetic or wording issue | Wrong spacing; a typo |

### 7.2 Priority

| Priority | Fix |
|---|---|
| **High** | Immediately |
| **Medium** | This week |
| **Low** | Later |

### 7.3 Defect life cycle

| Status | Meaning |
|---|---|
| **New** (**Backlog** on the board) | The bug is just created by QA |
| **Active** | A developer started working on it |
| **PR review** | The fix is in a pull request, waiting for code review |
| **QA testing** | The fix is on staging; QA retests it |
| **Closed** | QA verified the fix |

If the retest fails, the bug goes back to **Active** with a comment. When the app also has a production environment, **Resolved** is added before **Closed**: Resolved after the check on staging, Closed after the check on production.

---

## 8. Approval

The test plan is approved before MVP testing starts. Changes to scope, devices or exit criteria are approved the same way.

| Role | Responsibility | Name | Date | Approved |
|---|---|---|---|---|
| **QA/BA** | Prepared the test plan | [name] | [date] | ☐ |
| **QA/BA** | Reviewed the test plan | [name] | [date] | ☐ |
| **Dev lead** | Confirms the environment, builds and test accounts | [name] | [date] | ☐ |
| **Client** | Approves the scope and the exit criteria | [name] | [date] | ☐ |
