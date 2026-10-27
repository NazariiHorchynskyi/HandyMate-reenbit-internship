---
title: 'Structured requirements: solo service provider app'
type: 'requirements-structured'
status: draft
created: '2026-10-27'
inputs:
  - 'docs/discovery/27-10-26/app-requirements-summary.md'
  - 'docs/discovery/27-10-26/raw notes.docx (transcript of the 26 Oct 2026 discovery call)'
  - 'Client brief (owner of a plumbing and HVAC company)'
  - '_bmad-output/planning-artifacts/Initial client meeting script.md'
---

# Structured requirements: solo service provider app

## How to read this document

**Source references.** Every item points to where it came from:

| Tag | Meaning |
|---|---|
| `S:17` | Line 17 of [app-requirements-summary.md](../../../../docs/discovery/27-10-26/app-requirements-summary.md) |
| `T 13:20` | Timestamp in `raw notes.docx`, the transcript of the 26 Oct call |
| `Brief` | The client's original written brief |
| `MS A6` | Question A6 in [Initial client meeting script.md](../../Initial%20client%20meeting%20script.md) |
| `Mentor T 1:53:20` | The mentor's end-of-call checklist of discovery topics |

**[ASSUMPTION]** marks anything the client did not say directly. It needs confirming before we rely on it.



---

## 1. Business goals and the problem to solve

| ID | Item | Source |
|---|---|---|
| BG-01 | The product is a separate revenue stream to be sold to solo operators. It isn't tied to the client's own company. The reason for building it is the client's expertise in the domain as a company owner. | T 15:26; S:6 |
| BG-02 | **Origin of the idea:** while choosing software for their own mid-size company, the client found tools either too simple or too complex (e.g. Housecall Pro). They realised small solo providers have almost no tools at all. | T 0:04 |
| BG-03 | **Problem:** solo providers keep customers in their phone contacts and arrange visits from memory or a notepad, so they forget appointments. They send work photos through messengers. They have no accountant and no view of revenue or costs per job, so they can price a job and end up at zero or at a loss without knowing. | T 16:35; S:7 |
| BG-04 | **Value:** help operators systematise their work, look more professional with proper invoices and payment links, and see how profitable they are. *"On Friday he opens his phone and can see whether he has money."* | T 36:35; S:8 |
| BG-05 | **Gap in the market:** Invoice Simple is the reference. It's quick to create, approve and send an invoice for payment, but it doesn't calculate profit and isn't adapted to how service providers work. | T 0:04, T 20:32; S:8 |
| BG-06 | **Remote by default:** the whole deal, including payment, should happen remotely, so no meeting is needed just to hand over cash. | T 27:03 |
| BG-07 | **Success metric:** 1,500 **paying** users (who paid after the trial) within 12 months of the production launch. | T 30:55, T 34:44, T 35:09; S:18 |
| BG-08 | **Strategy:** after reaching the goal, collect feedback and decide whether to continue. Expanding to bigger businesses would probably be a separate product with a different architecture. | T 36:35 |
| BG-09 | **Client's priorities for v1:** client and item catalogues, estimates and invoices, an invoice created from an estimate, expenses linked to a job, and revenue per job. *"This is the paperwork they do offline that we want to cover."* | T 1:14:48 |

## 2. Users and their context

| ID | Item | Source |
|---|---|---|
| US-01 | **Primary user:** a solo service provider working alone. No teams, and only one user type. | T 36:35; S:9 |
| US-02 | **Trades:** all solo operators. The main focus is handymen and outdoor work (gardeners, tree trimming, clearing land), as well as HVAC, plumbing, electrical and cleaning. The client doesn't know which group will adopt it first. | T 0:04, T 1:18:53, T 1:19:13; S:9 |
| US-03 | **Business size:** they have regular customers, too many to manage in a phone book or notepad, but not enough income to justify a CRM. They don't earn much. | T 1:19:13, T 36:35 |
| US-04 | **Age and comfort with technology:** many are older, with mixed education and mixed comfort with technology. Younger ones may already use some tools. The design target is someone around 60 years old. | T 0:04, T 16:35, T 1:21:49; S:9, S:27 |
| US-05 | **Devices:** the phone is the main work device and the desktop is secondary. Photos are taken and uploaded on site from the phone. | T 1:39:53, T 1:41:03; S:24 |
| US-06 | **Where they work:** private homes and small commercial properties, where the client assumes good mobile coverage. Some work is done without the owner present. | T 24:37, T 1:06:34 |
| US-07 | **Secondary actor, the customer:** a homeowner, their spouse, a property manager or a business owner. The person who receives the work may differ from the person who pays. | T 24:37, T 1:10:10 |
| US-08 | The customer has **no account**. They only receive email links to approve or reject an estimate and to pay an invoice. | T 1:43:24, T 1:43:36; S:71 |
| US-09 | **Platform administrator:** someone on the client's side who blocks accounts after complaints. [ASSUMPTION: the client said accounts can be blocked, not who does it or with what tool.] | T 32:13 |

## 3. Current process (as-is) and target process (to-be)

### As-is

| # | Step today | Pain | Source |
|---|---|---|---|
| A1 | Customers are saved in the phone's contacts. | Hard to manage once there are many. Personal details (dog, access, haggling) are forgotten. | T 16:35, T 1:10:10 |
| A2 | Visits are arranged by phone and noted in a calendar, phone notes or a notepad in the van. | Appointments get forgotten. | T 16:35 |
| A3 | The price is estimated from the outside of the equipment. | Hidden problems only show up once the unit is opened. | T 23:56 |
| A4 | A day is agreed. Some work is done without the owner present, and the customer may be a property manager. | — | T 24:37 |
| A5 | "Before" photos are taken to avoid later claims and "after" photos serve as a report. They are sent through various messengers. | No single record. | T 16:35, T 24:37 |
| A6 | If extra work is found, the provider sends a photo, says the price will change, and shouldn't continue without approval. | The agreement lives in messages. | T 24:37 |
| A7 | Payment is in cash or by cheque, in person, at the end. For 99% of target jobs, these are under about $500 and less than a day. Disputes are settled by text or face to face. | A meeting is needed just to get paid. The customer may refuse to pay "too much". | T 27:03, T 48:16 |
| A8 | No accountant. Consumables and receipts aren't tracked per job. | The provider may lose money on a job without knowing. | T 16:35 |

### To-be

| # | Step in the product | Source |
|---|---|---|
| B1 | The provider keeps customers, the item catalogue and their company profile in the app. | T 1:44:12 |
| B2 | The provider creates an estimate from scratch, from a copy or from a customer card, and sends it to the customer by email as a link. | T 44:08, T 50:29; [ASSUMPTION about email, see C-02] |
| B3 | The customer approves or rejects it. On rejection, they say what's wrong, and the provider edits and resends. | T 21:33, T 1:35:20 |
| B4 | The provider is notified of approval, agrees the date with the customer outside the app, and adds the visit to the calendar. | T 1:01:54 |
| B5 | A job holds the visits, the estimate, the invoice and the expenses. The provider updates its status. | T 1:57:01, T 1:58:34 |
| B6 | On site, the provider takes before and after photos with their phone. | T 1:39:53 |
| B7 | The invoice is created from the estimate, with photos and tax, and sent by email with a payment link. | T 44:08, T 1:27:33 |
| B8 | The customer pays online. The gateway sends the receipt, the payment is logged, and the job can become Completed. | T 1:17:54, T 1:38:39, T 1:58:34 |
| B9 | Expenses are added to the job, profit is calculated, and the provider checks overall profitability. | T 1:16:52, T 36:35 |

## 4. Functional requirements

| ID | The product must... | Source |
|---|---|---|
| **Account and profile** | | |
| FR-01 | Let a provider sign up, log in and go through onboarding. *Details not discussed: see OQ-14.* | T 1:44:12; S:30 |
| FR-02 | Hold a company profile: business or brand name, an optional logo, a current phone number (required) and an address. The provider can edit it, and it fills in automatically on estimates and invoices. | T 1:28:27; S:31 |
| FR-03 | Offer a subscription with a 14-day trial, after which the provider must pay to keep using the product. | T 35:17, T 1:36:34; S:17 |
| **Customers** | | |
| FR-04 | Let the provider create, view, edit and delete customers **manually**. | T 49:25, T 1:10:10; S:32 |
| FR-05 | Give each customer card a name, phone numbers, **multiple addresses** (the service address can differ from the home address) and **private notes**. | T 1:10:10; S:33–35 |
| FR-06 | Store the customer's email address, needed to send estimates and invoices. [ASSUMPTION: implied by sending by email, never stated.] | T 1:27:33 |
| **Item catalogue** | | |
| FR-07 | Hold one general list of services, materials and parts, each with a default price. Nothing is preloaded. | T 41:04, T 42:33; S:36–38 |
| FR-08 | Let the provider add a new item while writing an estimate or invoice, and save it to the catalogue. | T 41:04; S:39 |
| **Estimates** | | |
| FR-09 | Let the provider create an estimate from scratch, by copying a previous estimate, or from a customer card with the customer's details filled in. | T 44:08, T 47:21, T 50:29; S:42 |
| FR-10 | Build the estimate on the same form as the invoice, without photos. Items come from the catalogue and the customer from the customer list. Each estimate has one price option. | T 44:08, T 1:32:28; S:41, S:43 |
| FR-11 | Send the estimate to the customer **by email** as a link. [ASSUMPTION: the client said "email" when asked about **invoices**, see C-02.] | T 1:27:33; S:44 |
| FR-12 | Let the customer approve or reject the estimate from the link with a simple button or checkbox, with no e-signature. | T 21:33; S:46 |
| FR-13 | On rejection, ask the customer to write what's wrong. The estimate returns to the provider with status **Rejected**, and the provider edits and resends it. | T 1:33:00, T 1:35:20, T 1:43:36; S:47 |
| FR-14 | Notify the provider when an estimate is approved, so they can schedule the work. *Channel not chosen: see OQ-10.* | T 1:01:54; S:62 |
| FR-15 | List estimates and invoices with amount and date. A new document can be copied from the list. | T 44:08; S:53 |
| **Invoices and payments** | | |
| FR-16 | Create an invoice from the estimate, with the same structure, plus **before and after photos** uploaded from the phone. | T 44:08, T 32:13, T 1:39:53; S:49 |
| FR-17 | Let the provider create an invoice for a customer from the customer list, not only from an estimate. [Not in the summary; whether invoices can be created without any estimate needs confirming, see OQ-08.] | T 41:04, T 50:02 |
| FR-18 | Let the provider set their own tax percentage. | T 29:34, T 43:17; S:50 |
| FR-19 | Send the invoice by email with an online payment link through a third-party payment gateway. The provider only presses "Send". | T 57:49, T 58:30, T 1:27:33; S:51 |
| FR-20 | Leave payment receipts to the payment gateway. | T 1:17:54; S:52 |
| FR-21 | Log received payments and let the provider view them. Export depends on what the gateway supports. | T 1:38:39; S:64 |
| **Jobs, visits and calendar** | | |
| FR-22 | Let the provider create, view, edit and delete **jobs**. A job links the customer, its visits, the estimate, the invoice and the expenses. | T 1:57:01, T 1:58:34; S:54–55 |
| FR-23 | Show the estimate and the invoice side by side on the job, so the provider can see whether they differ. | T 1:57:01; S:56 |
| FR-24 | Give a job several visits, for example an inspection or estimate visit and a work visit. Each has a time window, a type and details. | T 1:02:40, T 1:57:01 |
| FR-25 | Let the provider change job statuses manually. A job can become Completed automatically when its invoice is paid. | T 1:58:34; S:57 |
| FR-26 | Show a basic calendar: a month view with dots on days that have visits. Tapping a day shows visit cards with the time window, customer, address, visit type, job details and status. | T 1:02:40; S:59–61 |
| **Expenses and profit** | | |
| FR-27 | Let the provider enter expenses (parts, filters, fuel and the like) and link them to a job, possibly per visit. | T 1:16:52, T 1:57:01; S:58 |
| FR-28 | Calculate revenue and profit automatically per job, visible only to the provider. | T 16:35, T 1:16:40, T 1:17:15; S:58 |
| FR-29 | Show overall profitability at a glance. [ASSUMPTION: the form, period and figures were not defined, see OQ-06.] | T 36:35; S:58 |
| **Account state and moderation** | | |
| FR-30 | Switch to read-only mode when the subscription expires: history is visible, but the provider can't create or edit anything. | T 52:11, T 52:45; S:67 |
| FR-31 | Let the platform block a provider's account after complaints. | T 32:13; S:70 |

## 5. Business rules

| ID | Rule | Source |
|---|---|---|
| **Prices and money** | | |
| BR-01 | **Subscription only:** a 14-day trial, then one paid plan. No free features and no plan tiers. | T 35:17, T 1:36:34, T 1:37:19; S:17 |
| BR-02 | We take **no per-transaction fee**. | T 1:07:40; S:17 |
| BR-03 | Payment-gateway fees are **paid by the provider**, using the gateway's default settings. Whether the fee can be passed to the customer depends on the gateway. | T 1:08:25, T 1:09:19 |
| BR-04 | **Subscription price:** the transcript reads *"хай три-три долара на місяць"* ("let it be three-three dollars a month"). That could mean $3, $3.30 or $33. **Unclear**, see C-08. | T 1:52:32; S:17 |
| BR-05 | A "user" for the success metric is someone who **paid after the trial**. Sign-ups and trial users don't count. | T 35:09–35:56 |
| BR-06 | **One price option** per estimate. No good / better / best options. | T 1:32:28 |
| BR-07 | **No discounts.** The provider changes the price by editing the estimate. | T 1:32:54, T 1:33:00 |
| BR-08 | **No deposits or prepayment.** Jobs are small and paid after completion. | T 48:16; S:43 |
| BR-09 | **Tax:** the provider sets their own percentage. The app takes no responsibility for taxes; the provider deals with the tax office. | T 43:17; S:50 |
| **Statuses** | | |
| BR-10 | **Estimate approval** is a button or checkbox. No signature, no name entry, and no legal claim. | T 21:33; S:46 |
| BR-11 | **Rejection reason:** the customer is asked to fill in what they don't like. [ASSUMPTION: the summary says the comment is *required*, but the client only said "we ask the customer to fill in the field".] | T 1:35:20; S:47 |
| BR-12 | **Estimate statuses:** only "Rejected" was named. [ASSUMPTION: the full set is Draft → Sent → Approved / Rejected.] | T 1:33:00 |
| BR-13 | **Job statuses:** Created → Scheduled → In progress → Completed, changed manually. Completed can be set automatically when the invoice is paid. | T 1:58:34; S:57 |
| BR-14 | **Invoice statuses** weren't discussed. [ASSUMPTION: Sent → Paid.] | — |
| **Who can do what** | | |
| BR-15 | The provider is the only user role and owns all data in their account. | T 36:35 |
| BR-16 | The customer can only approve or reject an estimate (with a comment) and pay an invoice, both through email links. | T 1:43:36; S:71 |
| BR-17 | Profit and revenue are visible only to the provider, never to the customer. | T 1:16:40 |
| BR-18 | **Private notes** on a customer card never appear on documents sent to the customer. [ASSUMPTION: follows from "private", not stated.] | T 1:10:10 |
| BR-19 | With an **expired subscription**, the provider can view history but can't create or edit estimates, invoices, customers or catalogue items. | T 52:45; S:67 |
| **Data and trust** | | |
| BR-20 | **Retention:** at least 2 years of history stays accessible. The client would prefer documents are never deleted. See C-07. | T 51:40; S:68 |
| BR-21 | **No data export** for a provider who leaves. They can view their data, copy it by hand, or keep paying. | T 1:42:34; S:69 |
| BR-22 | **No verification** of providers or licences. Accounts can be blocked after complaints made through outside channels. | T 32:13, T 54:00, T 55:43; S:70 |
| BR-23 | **Fake invoices** aren't the app's responsibility. The customer decides whether to pay. | T 32:13; S:70 |
| BR-24 | **No licence number** on estimates or invoices. | T 1:28:27; S:31 |
| BR-25 | **Visit dates** are agreed outside the app. Customers get no calendar invites. | T 1:01:54, T 1:05:43; S:63 |

## 6. Non-functional requirements

| ID | Requirement | Source |
|---|---|---|
| NFR-01 | **Platform:** a responsive web app, designed mobile-first. The phone is the main device and the desktop is secondary. | T 39:18, T 1:41:14; S:24 |
| NFR-02 | **Testing** starts with mobile screens. A PWA is optional and up to the developers. | T 1:41:20; S:25 |
| NFR-03 | **No offline mode.** Good network coverage at job sites is assumed. | T 1:06:34; S:26 |
| NFR-04 | **Usability:** simple enough for a user around 60 years old, with as few clicks and actions as possible from estimate to invoice. | T 47:21, T 1:21:49; S:27 |
| NFR-05 | **Accessibility:** no special features. [ASSUMPTION: checking that the app works with larger font sizes was **our team's suggestion**, not the client's.] | T 1:21:49, T 1:23:00; S:27 |
| NFR-06 | **Language:** English only. No localisation and no Spanish. | T 1:26:50; S:15 |
| NFR-07 | **Market:** the whole USA, not tied to any state. Advertising is planned nationwide. | T 13:20; S:14 |
| NFR-08 | **Currency:** USD. [ASSUMPTION: never discussed.] | S:83 |
| NFR-09 | **Photos:** uploaded straight from the phone camera on site. | T 1:39:53 |
| NFR-10 | **Customer links** must work without login. [ASSUMPTION: no requirements were given on link security or expiry, see OQ-26.] | T 1:43:36 |
| NFR-11 | **Maintainability:** plan the architecture from the start. The client criticises competitors that grew from a simple MVP into messy enterprise products. | T 1:24:42 |
| NFR-12 | **Browsers, phone models, performance and security:** not discussed. See OQ-25 to OQ-27. | — |

## 7. Constraints

| ID | Constraint | Source |
|---|---|---|
| CON-01 | **Budget:** tens of thousands of USD. | T 1:00:37; S:19 |
| CON-02 | **Deadline:** none, but the release must not fall on a major holiday such as Christmas or New Year. | T 13:20; S:16 |
| CON-03 | **Technology:** the development team chooses the front-end technology. Hosting, infrastructure and the back-end stack weren't discussed. | T 39:18; S:81–82 |
| CON-04 | **Integrations:** one third-party payment gateway, whichever is simplest and cheapest to build. No contact import, no customer calendar integration and no accounting integration. | T 58:21, T 49:25, T 1:05:43, T 29:34; S:84 |
| CON-05 | **Legal:** handled by the client's own legal department. | T 57:09; S:20 |
| CON-06 | **Contacts:** the client, plus their operations assistant. | T 1:00:00; S:21 |
| CON-07 | **No access to real operators** for interviews. The client answers on their behalf. | T 1:10:10 |

## 8. Scope

### In the MVP

| Area | Requirements | Source |
|---|---|---|
| Authentication, onboarding, company profile | FR-01, FR-02 | T 1:44:12 |
| Subscription with a 14-day trial, read-only after expiry | FR-03, FR-30 | T 35:17, T 52:45 |
| Customer list with notes and multiple addresses | FR-04 to FR-06 | T 1:10:10 |
| Item catalogue | FR-07, FR-08 | T 41:04 |
| Estimates, approve or reject, revise and resend | FR-09 to FR-15 | T 44:08, T 1:35:20 |
| Invoices with photos and tax, payment link, receipts | FR-16 to FR-21 | T 44:08, T 57:49 |
| Jobs, visits, basic calendar | FR-22 to FR-26 | T 1:02:40, T 1:58:34 |
| Expenses and profit per job | FR-27 to FR-29 | T 1:14:48, T 1:16:52 |
| Blocking accounts | FR-31 | T 32:13 |

### Later (backlog)

| Item | Source |
|---|---|
| Templates of saved work and materials | T 47:21; S:74 |
| Good / better / best options | T 1:31:18; S:74 |
| Customer name or e-signature on approval ("too much for the first release") | T 21:33; S:75 |
| Automatic reminders to book the next service | T 1:13:09; S:76 |
| Requests for reviews | T 1:14:12; S:76 |
| Voice input to fill in estimates | T 1:24:30; S:76 |
| PWA, if the developers can do it | T 1:41:20 |
| Licence verification through a third-party service ("no sense for the pilot") | T 55:43; S:77 |
| A product for bigger businesses, probably a separate product | T 36:35 |

### Ruled out

| Item | Source |
|---|---|
| Teams and multiple users | T 36:35; S:78 |
| Deposits and prepayment | T 48:16 |
| Discounts | T 1:32:54 |
| Customer accounts and portal; customer history in the app | T 1:35:20, T 1:43:24, T 1:17:54 |
| Calendar invites for customers | T 1:05:43 |
| Accounting and tax reports | T 29:34 |
| Offline mode | T 1:06:34 |
| Localisation and Spanish | T 1:26:50 |
| Importing phone contacts | T 49:25 |
| Data export when a provider leaves | T 1:42:34 |
| Per-transaction fees, free tier, plan tiers | T 1:07:40, T 1:36:34 |
| Licence number on documents | T 1:28:27 |
| Special accessibility features | T 1:21:49 |

---

## 9. Facts vs assumptions

### Assumptions in this document

Each of these was not said directly by the client.

| Ref | Assumption | Why we made it |
|---|---|---|
| FR-06 | The customer card stores an email address. | Documents are sent by email. |
| FR-11 | Estimates are sent by email. | The client answered "email" to a question about **invoices**. |
| FR-29 | There's an overall profitability view. | From *"on Friday he opens his phone and sees whether he has money"*. |
| BR-11 | A rejection comment is required. | The client said "we ask", not "must". |
| BR-12, BR-14 | The full sets of estimate and invoice statuses. | Only "Rejected" and the job statuses were named. |
| BR-18 | Private notes never appear on customer documents. | Follows from "private". |
| NFR-05 | Checking larger font sizes. | Our team's suggestion. |
| NFR-08 | Currency is USD. | Never discussed. |
| NFR-10 | Customer links have no security rules. | None were given. |
| US-09 | There's an admin role that blocks accounts. | Blocking was mentioned, the role wasn't. |

### Where the summary differs from the transcript

Fix these if the summary is shared further.

| Summary | Transcript |
|---|---|
| S:44 says estimates go "by email". | Only invoices were confirmed as email (T 1:27:22). |
| S:47 says a rejection "requires" a comment. | The client said "we ask" (T 1:35:20). |
| Not mentioned. | An invoice can be created from a customer card (T 50:02). |
| Not mentioned. | Today, payment is in cash or by cheque on completion (T 27:03, T 48:16). |
| S:17 says only "no per-transaction fees". | Gateway fees are paid by the provider (T 1:09:19). |
| Not mentioned. | Expenses may be tracked per visit (T 1:57:01). |
| Not mentioned. | Advertising is planned across the USA (T 13:20). |
| Not mentioned. | The client can't give us access to real operators (T 1:10:10). |

## 10. Contradictions

| ID | Statement A | Statement B | Question to resolve it |
|---|---|---|---|
| C-01 | The brief describes "around 60 technicians". | On the call, the company has about 200 people (T 0:04). | Low impact. Are both true, with 60 technicians among 200 staff? |
| C-02 | The brief says it must feel "as easy as texting", and today the deal lives in a text thread. | Invoices are sent **by email only** (T 1:27:33). Estimates by email is our inference. | Are estimates sent by email too? What happens when a customer has no email or doesn't read it: is a text-message link needed, now or later? |
| C-03 | The brief's pain point: *"if I want to check what I paid for in March, I'm scrolling through messages."* | Customers keep their own receipts from the gateway, and there's no customer history in the app (T 1:17:54). | Is the gateway's receipt enough to solve the "what did I pay in March" problem for customers? |
| C-04 | 99% of target jobs are paid in **cash or by cheque** after completion (T 48:16). | The product is built around the **online payment link**: the payments log, profit, and jobs auto-completing on payment (T 57:49, T 1:58:34). | Can the provider mark an invoice as paid in cash or by cheque? Does that count in the payments log and profit, and complete the job? |
| C-05 | "Before" photos are taken to avoid claims, and extra work is shown to the customer with a photo (T 24:37). | Estimates have **no photos**; only invoices do (T 44:08). | Should an estimate, or a revised estimate for extra work, allow photos? |
| C-06 | If extra work is found, the provider must **not continue without approval** (T 24:37). | The only revision flow is editing a **Rejected** estimate (T 1:33:00). The job compares estimate and invoice to show differences (T 1:57:01), which suggests the invoice can differ without approval. | When extra work is found after approval, does the provider revise the approved estimate and send it again for approval, or add the work straight to the invoice? |
| C-07 | At least 2 years of history stays accessible (T 51:40). | The client would prefer documents are never deleted (T 51:40). | What happens after 2 years: deleted, archived or still visible? How long is data kept for expired accounts? |
| C-08 | Price heard as "three-three dollars a month" (T 1:52:32). | 1,500 users × $3 is about $4,500 a month, against a build budget of tens of thousands of USD (T 1:00:37). Competitors charge $7–49 (competitor analysis). | What is the monthly price: $3, $3.30 or $33? Is there a yearly option? |
| C-09 | No licence number on documents (T 1:28:27). | Some states require the contractor's licence number on contracts and estimates (for example California; see our US rules analysis). | Can the client's legal department confirm it's acceptable to leave it out, or should there be an optional field? |
| C-10 | No special accessibility features (T 1:21:49). | The target user is about 60. US websites, especially payment pages, are frequent targets of ADA accessibility lawsuits. | Will the legal department accept the risk, or should we target WCAG 2.1 AA? |

## 11. Gaps

### Coverage against the mentor's checklist (T 1:53:20)

| Topic | Status | Where it's covered |
|---|---|---|
| Business vision and background | ✅ Covered | BG-01 to BG-09 |
| Target users | ✅ Covered | US-01 to US-08 |
| How many target users there are | ❌ Missing | OQ-35 |
| What users use today | ✅ Covered | As-is A1 to A8 |
| As-is process and pains | ✅ Covered | Section 3 |
| Functionality | ✅ Covered | Section 4 |
| Strategic vision and expansion | ✅ Covered | BG-08 |
| Budget | ✅ Covered | CON-01 |
| Deadlines | ✅ Covered | CON-02 |
| Hosting and infrastructure | ❌ Missing | OQ-23 |
| Country | ✅ Covered | NFR-07 |
| Currency | ❌ Missing | NFR-08, OQ-22 |
| Localisation | ✅ Covered | NFR-06 |
| Tech stack preferences | ◐ Front end only | CON-03, OQ-24 |
| Client's own research, awareness of direct competitors | ◐ Mentioned, not asked | BG-05, OQ-35 |
| Job entity and what links to it | ✅ Clarified by the mentor at the end of the call | FR-22 to FR-25 |

### Coverage against our meeting script

| Script question | Topic | Status |
|---|---|---|
| A5 | Who has a say | ✅ The client, plus an operations assistant |
| A6 | Where and when to launch | ✅ |
| A7 | What would stop the project | ◐ Decide after reaching the goal |
| B4 | Interviews with operators | ❌ Not possible |
| C3 | Business customers' extra needs (PO number, billing contact) | ❌ |
| C4 | Recording cash and cheques | ❌ → C-04 |
| D7 | Markup on parts | ❌ |
| D8 | Invoice without an estimate | ◐ |
| F5 | Reminders for unpaid invoices | ❌ |
| F6 | Repeating invoices | ❌ |
| F7 | Payment account setup | ❌ |
| K1 | Product name and brand | ❌ |
| L2 | First estimate after sign-up | ❌ |
| L3 | Support | ❌ |
| Written follow-up | Estimate validity, invoice numbering, failed payments and refunds, payout timing, privacy, sign-off | ❌ |

## 12. Open questions

### Must answer before the UX spec

These block the core flow.

| ID | Question | Comes from |
|---|---|---|
| OQ-01 | Can the provider record cash or cheque payments? Do they count in profit and complete the job? | C-04 |
| OQ-02 | When extra work is found after approval, is the approved estimate revised and re-approved, or does the work go straight onto the invoice? | C-06, MS D5 |
| OQ-03 | Are estimates sent by email too? What if the customer has no email: is a text-message link needed? | C-02 |
| OQ-04 | **Job lifecycle:** is a job created by hand or automatically from an estimate? Does a job have exactly one estimate and one invoice? Are earlier versions of a revised estimate kept? | FR-22, T 1:58:34 |
| OQ-05 | **Profit:** is revenue the invoice total or the amount actually paid? Is tax included? | FR-28 |
| OQ-06 | **Overall profitability view:** which period (week, month, custom) and which figures? | FR-29, T 36:35 |
| OQ-07 | **Repeating work:** lawn care, pool and cleaning customers are visited regularly. Is repeat billing needed, or is each visit a new estimate or invoice? | MS F6, US-02 |
| OQ-08 | Can an invoice be created without any estimate, for small jobs? | FR-17, MS D8 |
| OQ-09 | **Statuses:** what is the full set for estimates and invoices? Do estimates expire, and after how long? Is there an "overdue" status for invoices? | BR-12, BR-14; T 50:55 (question withdrawn) |
| OQ-10 | How is the provider notified of an approval or a rejection: email, in-app, or both? | FR-14, T 1:01:54 |
| OQ-11 | **Payment setup:** does each provider connect their own gateway account and go through identity checks? Who carries chargebacks? | BR-03, MS F7 |
| OQ-12 | **Subscription:** price, monthly or yearly billing, how it's paid, and what happens on day 15 of the trial? | C-08, BR-04 |
| OQ-13 | **Tax:** one rate per invoice or per line? Does it appear on estimates? Is there a default in settings? Different rates for parts and labour? | FR-18, T 43:17 |

### Must answer before the build

| ID | Question | Comes from |
|---|---|---|
| OQ-14 | Sign-in method: email and password, Google or Apple, or a phone code? What's the minimum setup before the first estimate? | FR-01, MS L2 |
| OQ-15 | Invoice numbering, due date and required fields. | MS written follow-up |
| OQ-16 | What happens with failed payments, refunds and partial payments? | MS written follow-up |
| OQ-17 | **Expense details:** attach a photo of the receipt? Linked per visit or per job? Categories? | FR-27, T 1:57:01 |
| OQ-18 | **Customer card:** a separate contact person and payer? Business customers' PO number or billing address? Is email required? | US-07, MS C3 |
| OQ-19 | Confirm that private notes never appear on customer documents. | BR-18 |
| OQ-20 | Retention after 2 years, and for expired accounts. Can a provider delete their account and data? (Privacy laws.) | C-07 |
| OQ-21 | Who handles complaints and blocks accounts? Is an admin panel needed for the MVP? | US-09, FR-31 |
| OQ-22 | Confirm USD as the only currency. | NFR-08, Mentor T 1:53:20 |
| OQ-23 | Hosting and infrastructure preferences. | Mentor T 1:53:20; S:81 |
| OQ-24 | Back-end stack preferences. | Mentor T 1:53:20; S:82 |
| OQ-25 | Which browsers and phones must be supported (iOS and Android versions)? | MS F2 |
| OQ-26 | **Security:** do customer links expire? Any rules for protecting customer data? | NFR-10 |
| OQ-27 | Performance expectations on a mobile network. | — |
| OQ-28 | Accessibility target, given the ADA risk. | C-10 |
| OQ-29 | Licence numbers on documents in states that require them. | C-09 |
| OQ-30 | Can providers pass the card fee to the customer? Some states ban surcharges. | BR-03 |
| OQ-31 | Should unpaid invoices get reminders? | MS F5 |
| OQ-32 | Do providers add a markup on parts, and should the catalogue store cost and selling price separately? This matters for profit. | MS D7, FR-28 |

### Can wait until after the MVP decisions

| ID | Question | Comes from |
|---|---|---|
| OQ-33 | Product name and brand. | Brief, MS K1 |
| OQ-34 | How do providers get support: email, chat or phone? | MS L3 |
| OQ-35 | How many target operators are there, and has the client done their own research on direct competitors? | Mentor T 1:53:20 |
| OQ-36 | Who approves the MVP for release? Is there a preferred launch window? | MS written follow-up, CON-02 |
| OQ-37 | Company size in the brief vs on the call. | C-01 |
