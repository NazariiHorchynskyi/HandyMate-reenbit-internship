# HandyMate: Solo Service Provider App — MVP Scope

| | |
|---|---|
| **Version** | 1.1, agreed with the client on 20 Nov 2026 |
| **Date** | 11/20/2026 |
| **Prepared by** | BA/QA, camp development team |
| **Based on** | Product requirements (PRD v8), product backlog (epics and stories), client meetings of 30 Oct, 5 Nov, 12 Nov and 20 Nov 2026 |

## Background and MVP Goal

Solo service providers, such as handymen, gardeners, cleaners, HVAC technicians and plumbers, run their business from their phone's contacts, their memory and a notepad in the van. Almost every job is paid in cash or by check on completion, and they rarely know whether a job actually made money. The product is a **simple, phone-first app** for these one-person businesses in the USA.

### Problem statement

- **Paperwork takes too long.** Estimates and invoices are written by hand or in generic apps that don't follow how a service job runs: estimate, visit, invoice, expenses.
- **No idea of profit.** Invoicing apps such as Invoice Simple don't show what a job is earned after parts, fuel, and fees.
- **Existing platforms are too big.** Tools like Housecall Pro follow the job, but are too complex and expensive for one person, especially someone around 60 who isn't comfortable with technology.
- **Getting an answer and getting paid needs another meeting.** Customers have no quick way to approve a price or pay without the provider coming back.

### The goal

**Product goal (client):** 1,500 paying users within 12 months of the production launch. The product wins on **profit per job, simplicity and a low price**.

**MVP goal:** from a phone, a solo Provider can take one job **from Estimate to payment, and see that job's profit**, in as few taps as possible. The Customer only ever gets a link: one tap, no account.

**How the MVP is used:** a **free pilot** with real Providers from early January 2027. It validates the main bet, that Providers value seeing profit per job, before charging for the app in Release 2. Pilot signals to watch:

- time from sign-up to the first Estimate sent (aim: under 15 minutes);
- share of sent Estimates the Customer approves or rejects;
- share of completed Jobs with at least one Expense logged;
- share of Invoices paid by card through the link;
- how often Providers open the weekly and monthly Profit.

## MVP Approach and Prioritisation

The MVP keeps every step of the main flow and makes each step as short as possible:

**Customer → Estimate → Approved by link → Invoice → Paid → Expenses → Profit**

## MVP Functional Scope

### System users and use cases

**Provider (solo operator)**

- Signs up, confirms the email and sets up the company profile
- Keeps a list of Customers and a price list (My Items)
- Creates Jobs and schedules Visits
- Sees upcoming visits on Home
- Creates an Estimate and shares its link; revises it after the Customer rejects it
- Gets a draft Invoice automatically when the Estimate is approved, or creates an Invoice directly in the Job
- Shares the Invoice link and marks the Invoice as paid in cash
- Tracks each Job's status: Active, Completed or Canceled
- Logs Expenses on a Job and sees the Job's Profit
- Gets an email when an Estimate is approved or rejected, or an Invoice is paid

**Customer (no account, link only)**

- Opens an Estimate from a link, with no account and no sign-in
- Approves the Estimate, or rejects it with a comment; confirms the choice with a second tap
- Opens the updated Estimate from a new link after a rejection and answers again
- Opens the Invoice from a link, with no account and no sign-in
- Pays the Invoice from the link (simulated payment)

The table lists every feature of the MVP, grouped by the area.

### Account and Company profile

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Sign up and email confirmation**<br>`DONE` | • Email and password, with Confirm password<br>• Password rules: 8+ characters, a capital letter and a digit<br>• Confirmation email and a "Confirm your email" banner | No Google or Apple sign-in email and password are simpler for the target user. | Must |
| **Sign in, sign out and staying signed in**<br>`DONE` | • Clear messages for an unknown email and a wrong password<br>• Stays signed in for up to 7 days without activity<br>• Sign out on this device only<br>• After a password change or reset, all other devices are signed out immediately |  | Must |
| **Forgotten and changed password**<br>`DONE` | • Reset by an email link (valid 60 minutes)<br>• Change password under More › Account<br>• "Your password was changed" email |  | Must |
| **Short onboarding**<br>`DONE` | • One screen: business name and phone<br>• Can be skipped and finished later | Everything else is optional, so a new Provider can send an Estimate in the first session. | Must |
| **Company profile**<br>`DONE` | • Business name (mandatory), one or two phones, address, email<br>• Logo (JPG or PNG, up to 1 MB), or initials when there is none<br>• Preview of the header Customers will see | No license number. | Must |
| **Tax and time zone**<br>`DONE` | • Tax name and rate (0–100%) that pre-fill every new document<br>• Time zone detected from the phone and editable |  | Must |
| **App navigation**<br>`PLANNED` | • Large, labelled tabs at the bottom on a phone, a side bar on a computer<br>• Bottom bar with Home, Jobs, Add job, Customers and More<br>• Job can be created only from Add job<br>• More menu for The Items and Settings<br>• Bell icon | Tabs appear as their screens are delivered.<br>Bell icon: not implemented until in-app notifications are confirmed | Must |

### Customers and My Items

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Customer card**<br>`DONE` | • Name and email (required)<br>• Up to 3 phones and 3 addresses with labels (Home, Rental, Work, Other)<br>• On-site contact and private notes<br>• Warning when a phone already belongs to another Customer | The Customer's history of documents on the card is postponed: the Jobs list already shows it. | Must |
| **Customers management**<br>`DONE` | • Edit customer details (from card)<br>• Archive customer (from the card) |  | Must |
| **Customer list and search**<br>`DONE` | • A–Z list (hardcoded)<br>• Search by part of a name or phone as you type |  | Must |
| **Delete or archive a customer**<br>`DONE` | • Archive after confirmation (from the card)<br>• Delete customers (only those who don’t have any linked and shared documents)<br>• A Customer with sent documents is archived and can be restored<br>• The archived customers can be viewed under the dedicated tab<br>• The archived customer can be reactivated |  | Must |
| **My Items card**<br>`PLANNED` | • CRUD items: name and default price<br>• Taxable/non-taxable<br>• Service/material separation (good practice)<br>• Starts empty | One simple list with no categories or templates. Changing the price never changes documents already made. | Must |
| **My Items list view**<br>`PLANNED` | • Search<br>• A–Z list (hardcoded)<br>• View details for each item: name, price, S/M mark, taxable/non-taxable | Same search as for “Customers”<br>No bulk actions, no filtering | Must |
| **Add an item while creating estimate/invoice**<br>`PLANNED` | • Pick an item from My Items, or type a new name and price<br>• "Save to My Items" is ticked by default |  | Must |

### Home

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Main page**<br>`PLANNED` | • Home is the first screen after opening the app<br>• Scheduled visits for the next 3 days, including today |  | Must |
| **Paid invoices total**<br>`PLANNED` | • Paid invoices (sum $) this month | Sum of Invoices marked as Paid (simulated and cash); no validation | Could |

### Jobs

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Job card**<br>`PLANNED` | • Job description<br>• Customer: name, address, phone. Address field is prepopulated with main client’s address that was entered first<br>• Customer can be chosen from Customer list or added by hand if it’s a new one. "Save to Customers" is ticked by default<br>• Scheduled visit: date, time, purpose<br>• Several visits can be scheduled in 1 job.<br>• Linked financial documents: 1 estimate and 1 invoice only<br>• Expenses to add manually<br>• Profit calculated automatically |  | Must |
| **Job list view**<br>`PLANNED` | • List of jobs with information: job description, customer, address, visit date<br>• Up to 5 jobs are shown on one screen; the rest are seen by scrolling<br>• Active/Completed/Canceled<br>• The list of jobs is grouped by visit date: Today, Tomorrow, Later this week, Next week (hardcoded)<br>• Groups are sorted by date, with the nearest dates at the top (hardcoded)<br>• Search<br>• Provider can view the total list of all existing estimates/invoices (separated and sorted by issued date) on additional screen | Nearest scheduled visit are reflected on Home page<br>Filter and sorting are not planned for MVP | Must |
| **Job actions**<br>`PLANNED` | • A job can be created from the navigation menu using Add job<br>• Job can be updated: visit time, job description, address, expenses<br>• Job can be deleted if it contains only draft estimate/invoice |  | Must |
| **Job status**<br>`PLANNED` | • Active/Completed/Canceled<br>• Job is created with status “Active”<br>• “Completed” automatically when the Invoice is paid<br>• Canceled status is set up manually |  | Must |

### Estimates

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Estimate card (view for Customer)**<br>`PLANNED` | • Header: provider name, phone number, address<br>• Number E-0001 and issue date (generated automatically)<br>• Customer info: name, address, phone<br>• Item is taxable/not taxable<br>• Item is marked by S/M<br>• Subtotal<br>• Tax name and rate %<br>• Total |  | Must |
| **Estimate management and actions**<br>`PLANNED` | • Customer info: name, address, phone are taken automatically from job. Not editable.<br>• Items with prices can be added from The Items. Editable.<br>• New items with prices can be added by hand – "Save to My Items" is ticked by default<br>• Items with prices - up to 20 lines per estimate<br>• Tax rate is pre-filled from settings and changeable<br>• The estimate cannot be saved without a tax rate. A notification prompts the user to fill in the tax form.<br>• Subtotal, tax, and total calculated automatically.<br>• Preview action<br>• Generate link action | One price option, no discounts and no deposits | Must |
| **Estimate status**<br>`PLANNED` | • Draft - automatically when estimate is created<br>• Approved<br>• Approved estimate becomes Draft after it was edited by provider (TBD)<br>• Approved estimate automatically creates Draft invoice<br>• Not approved<br>• Canceled – when Job is moved manually to Canceled tab |  | Must |
| **Send an estimate**<br>`PLANNED` | • The user should be able to generate the shared link and copy it.<br>• The link is to be shared outside the app | Sending to email - Out of scope | Must |
| **Estimate approval (Customer’s flow)**<br>`PLANNED` | • One link, no account, no sign-in<br>• Approve action, or Reject action with a field for comment<br>• A second tap is followed by Confirm action, so a link cannot be approved by accident<br>• Date and time of the answer recorded in system |  | Must |
| **Revise and resend**<br>`PLANNED` | • After rejection updated estimate can be shared with customer for re-approval<br>• The link is alive for 7 days |  | Must |
| **Delete an estimate**<br>`PLANNED` | • Only draft estimate can be deleted |  | Must |

### Invoices

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Invoice card (view for Customer)**<br>`PLANNED` | • Header: provider name, phone number, address<br>• Number I-0001 and issue date (generated automatically)<br>• Customer info: name, address, phone<br>• Item is taxable/not taxable<br>• Item is marked by S/M<br>• Subtotal<br>• Tax name and rate %<br>• Total | Add photos – Out of scope | Must |
| **Invoice management and actions**<br>`PLANNED` | • Draft invoice is created automatically after estimate is approved<br>• Invoice also can be created directly in job, skipping the estimate stage<br>• Customer info: name, address, phone are taken automatically from job. Not editable.<br>• Items with prices can be added from The Items. Editable.<br>• New items with prices can be added by hand – "Save to My Items" is ticked by default<br>• Items with prices - up to 20 lines per invoice<br>• Tax rate is pre-filled from settings and changeable<br>• The invoice cannot be saved without a tax rate. A notification prompts the user to fill in the tax form.<br>• Subtotal, tax, and total calculated automatically.<br>• Paid Invoice can't be edited or cancelled<br>• Preview action<br>• Generate link action |  | Must |
| **Invoice status**<br>`PLANNED` | • Draft – automatically when invoice is created<br>• Paid – when the Customer pays through the link (simulated), or when the Provider marks a cash payment<br>• Canceled – automatically when job is manually moved to Canceled |  | Must |
| **Send an invoice**<br>`PLANNED` | • The user should be able to generate the shared link and copy it.<br>• The link is to be shared outside the app | Sending to email - Out of scope | Must |
| **Invoice (Customer’s flow)**<br>`PLANNED` | • One link, no account, no sign-in<br>• "Pay $150.00" opens the Payment page (simulated) |  | Must |

### Getting paid (simulated)

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Customer pays the invoice**<br>`PLANNED` | • "Pay $150.00" button on the Invoice link<br>• Opens a simple Payment page with Pay and Cancel<br>• Pay: the Invoice becomes Paid, the Job becomes Completed, the Provider gets an email<br>• Cancel: returns to the Invoice, nothing changes<br>• Date and time of the payment recorded in system | Simulated payment: no real money and no payment provider. The full user flow works as in a real app. Later the Payment page can be replaced by Stripe without changing the rest. | Must |

### Expenses and Profit: the reason the product exists

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Expenses on job**<br>`PLANNED` | • Expenses can be added to specific job<br>• CRUD: title, price (up to 20 positions) | Simplified: no categories, receipt photos, or adding expenses outside a Job | Must |
| **Job profit**<br>`PLANNED` | • Profit is calculated automatically in specific job<br>• Formula: Invoiced (before tax) − Expenses = Profit | Profit is visible only to the provider, never to the customer.<br>Simple logic: no expected profit forecast | Must |

### Notifications to the Provider

| Feature | What's included | MVP approach | Priority |
|---|---|---|---|
| **Email notifications**<br>`PLANNED` | • Estimate approved or rejected (with the comment)<br>• Invoice paid | Email is reliable on every phone and needs no app installation. | Must |
| **In-app notifications**<br>`PLANNED` | • Estimate approved or rejected (with the comment)<br>• Invoice paid | Open question: the team will confirm in 2–3 weeks, once the basic notification system is built. Duplicates the email, so it can wait. | Could |

### Non-functional requirements kept in the MVP

- Browsers. The two latest versions of Safari on iPhone, Chrome on Android, and Chrome, Edge and Safari on computers. Customer links also open inside messaging and email apps.
- US market. English only; amounts as $1,234.56, dates as MM/DD/YYYY, 12-hour times, the Provider's time zone.
- Easy to read. Large text, buttons at least 48 px, layouts that still work with the phone's large-text setting and at 200% zoom.
- Data privacy. Each Provider sees only their own data, proven by an automated test. Private notes, Expenses and Profit never appear on anything a customer sees.
- Customer links. Links can't be guessed, open one version of one document, and need a tap plus a confirmation to approve. A link works for 7 days.
- Email delivery. System emails (email confirmation, password reset, notifications to the Provider) come from the product's own verified domain. This fixes today's "lands in spam" issue.
- Reliability. If saving fails, what the Provider typed stays on screen with "Couldn't save, try again". No offline mode.

## Postponed Functionality

These features are agreed to the product requirements but move out of the first release. None of them blocks the main flow, and the system is designed so they can be added later without reworking it.

| # | Feature | Why it can wait / what covers it now | Priority | Why this priority | When |
|---|---|---|---|---|---|
| 1 | **Real card payments for Invoices** | A big scope of work, mostly around the payment provider's requirements. In the MVP a simulated Payment page covers the full flow. If the team has time, this is the first priority: at least to study the Stripe integration. | High | “Paid by card” ends the main flow; the pilot can’t measure card payments on a simulated page. | Release 2 |
| 2 | **Subscription and paying for the app** | The MVP focuses on checking whether Providers need the product and whether its main features are easy to use. Subscription management is postponed to a later stage to keep the first version simpler and avoid additional work on payment processing, subscription renewals, cancellations, and failed payments | High | Needed to start charging after the pilot. | Release 2 |
| 3 | **Read-only mode after the trial** | Depends on the Subscription | High | Depends on the Subscription. | Release 2 |
| 4 | **Dark theme** | Visual only; doesn't affect the core flow | Medium | Easier to use outdoors and in a dark van; the app already uses design tokens, so it is a limited amount of work. | Release 2 |
| 5 | **Month calendar** | Replaced by the simpler Upcoming visits list on main page | Medium | The Upcoming visits list already shows what is next. | Release 2 |
| 6 | **Job status labels (the status of the linked Estimate and Invoice on the Job card)** | The Job card shows the main information; the status of each Estimate and Invoice is visible inside the Job | Medium | Small change that gives an overview of all jobs at a glance. | Release 2 |
| 7 | **Customer history on the Customer card** | Open question; the Jobs list shows the history | Low | The Jobs list already shows it; the need is not confirmed. | Release 2 |
| 8 | **"Sent" status for Estimates and Invoices** | Documents are shared by a link outside the app, so the app can't confirm they were sent. The Provider sees Draft, Approved, Paid and other statuses | Low | The app can’t know a link was sent without sending from the app. | Release 2 |
| 9 | **Refunds, disputes and duplicate payments shown in the app** | Handled in the payment provider's dashboard. These are rare for small, same-day jobs | Low | Depends on real card payments; the provider’s dashboard covers it until then. | Release 2 |
| 10 | **Admin tool: find, block and unblock Providers** | Rare in a small pilot | Low | Not needed in a small pilot. | Release 2 |
| 11 | **Changing the account email** | Rarely used | Low | Rarely used. | Release 2 |
