---
title: 'PRD: HandyMate'
status: draft
created: '2026-10-27'
updated: '2026-11-19'
version: 8
inputDocuments:
  - 'docs/tnovik-module-4/PRD.md' # module-4 team PRD from the same 26 Oct 2026 workshop; cited as "TN Q-n"
  - '_bmad-output/planning-artifacts/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md'
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/app-requirements-structured.md'
  - 'docs/discovery/27-10-26/app-requirements-summary.md'
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/open-questions.md'
  - 'docs/discovery/27-10-26/raw notes.docx' # 26 Oct 2026 discovery call transcript; primary source
  - '_bmad-output/planning-artifacts/Decisions_meeting_2026.10.30.md' # 30 Oct 2026 client meeting; cited as "M30 D-n"
  - '_bmad-output/planning-artifacts/#1 Additional answers.md' # answers and team decisions after 30 Oct; cited by OQ number
  - '_bmad-output/planning-artifacts/Tax settings_2026.11.02.md' # client's written tax answers; cited as "TAX-n"
  - '_bmad-output/planning-artifacts/#2_Decisions_meeting_2026.11.05.md' # 5 Nov 2026 client meeting; cited as "M05 D-n"
  - '_bmad-output/planning-artifacts/#2_Client Meeting_2026.11.05.pdf' # slides shown on 5 Nov 2026; cited as "M05 slide n"
  - '_bmad-output/planning-artifacts/#2_Client meeting notes_2026.11.05.md' # 5 Nov 2026 transcript; cited as "M05 hh:mm:ss"
  - '_bmad-output/planning-artifacts/#3_Decisions_meeting_2026.11.12.md' # 12 Nov 2026 client meeting; cited as "M12 D-n"
  - '_bmad-output/planning-artifacts/#3_Client Meeting Pres_2026.11.12.pdf' # slides shown on 12 Nov 2026; cited as "M12 slide n"
  - '_bmad-output/planning-artifacts/#3_Client Meeting Notes_2026.11.12.md' # 12 Nov 2026 transcript; cited as "M12 hh:mm:ss"
  - '_bmad-output/planning-artifacts/Updated error messages_2026.11.13.md' # QA findings on Story 1.2; cited as "EM13 §n"
  - '_bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md' # Stories 2.4–2.5 approved by the client 2026-11-19 (PDF My Items_2026.11.19.pdf); cited as "MI19 2.x §n"
---

# PRD: HandyMate
*Product name HandyMate, agreed with the client on 2026-11-18 (OQ-23).*

## 0. Document purpose

This PRD is the main input for the UX specification, the architecture and the backlog of the camp development team. It turns the [product brief](../../briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md) and the 26 Oct 2026 discovery call into requirements that can be built and tested.

**Stakeholders:**
- **Client:** the owner of a mid-size US HVAC company, the decision-maker. Their operations assistant is the second contact during development (T 59:56, T 1:00:00).
- **Legal:** the client's legal department (T 57:09).
- **Team:** the camp BA, QA and developers.

**Keeping documents consistent.** The BA prepares the UX specification from this PRD, and all documents must stay consistent with each other: when a business requirement changes, the BA updates this PRD and every document built from it (TN Q-90).

**How to read it:**
- Domain words are defined once in §3 Glossary and used exactly as defined.
- Features (§4) hold functional requirements with **stable global IDs, FR-1 to FR-65**. The IDs were renumbered once, in version 2, after validation. From then on they don't change; new requirements get new numbers.
- Cross-cutting non-functional requirements are in §5. Business rules with the client's numbers, status tables and permissions are in §6.
- **"T 13:20"** is a timestamp in the call transcript. It marks something the client said.
- **"TN Q-27"** is a client answer as recorded by the module-4 team (question Q-27 in its Organized notes, cited in [its PRD](../../tnovik-module-4/PRD.md)). Version 3 added these.
- **"M05 D3"**, **"M05 slide 7"** and **"M05 00:23:04"** come from the 5 Nov 2026 client meeting: a decision in `#2_Decisions_meeting_2026.11.05.md`, a slide in `#2_Client Meeting_2026.11.05.pdf` (the client accepted the field rules on slides 7–11, M05 D7), or a transcript timestamp in `#2_Client meeting notes_2026.11.05.md`. Version 5 added these.
- **"M12 D4"**, **"M12 slide 6"** and **"M12 00:15:44"** come from the 12 Nov 2026 client meeting: a decision in `#3_Decisions_meeting_2026.11.12.md`, a slide in `#3_Client Meeting Pres_2026.11.12.pdf` (the client accepted the Customer slides 5–7, M12 D7), or a transcript timestamp in `#3_Client Meeting Notes_2026.11.12.md`. **"EM13 §1"** is a section of `Updated error messages_2026.11.13.md`. Version 7 added these.
- **`[ASSUMPTION]`** marks a default written by the AI agent while drafting the documents; the client did **not** state it. Design can proceed on it, but the client or the named owner must confirm it. Every tag is indexed in §12.
- **`[OQ-n]`** links to an open question in §11. "List #n" is its number in the team's [open-questions.md](open-questions.md).
- Technical and US-legal context that isn't a requirement lives in [addendum.md](addendum.md).

## 1. Vision

Solo service providers (handymen, gardeners, cleaners, HVAC technicians, plumbers) run their business from their phone's contacts, their memory and a notepad in the van. Almost all their jobs (the client said 99.9%) are paid in cash or by check on completion, and they rarely know whether a job made money (T 16:35, T 27:03, T 48:16).

This product gives them one simple, phone-first place for the paperwork the client listed (T 1:14:48, T 1:44:12):
- customers and a price catalog;
- Estimates the customer approves from a link;
- Invoices with before-and-after photos;
- payment online by link (T 57:49, T 58:30);
- **the profit of every Job after expenses.** The client calls this "revenue per job".

**The thesis.** Invoice Simple shows that fast, simple invoicing appeals to solo providers (T 0:04). It doesn't calculate profit, though (T 20:32), and doesn't follow how a service job actually runs: estimate, visit, invoice, expenses. Platforms like Housecall Pro do follow it, but they're too complex for one person (T 0:04) and too big for their business (T 1:19:13). We bet that **profit per job, combined with simplicity, at a low price** is worth paying for, for someone around 60 who isn't comfortable with technology (T 1:21:49). That they will pay is the bet itself, and it's unvalidated `[ASSUMPTION]` (risk 1).

**Design principle.** Every interaction a Customer has should feel *as easy as replying to a text*: one link, one tap, no login (client brief). Every action the Provider takes should need as few steps as possible (T 1:21:49).

**Market.** The whole USA from launch, not one state, with nationwide advertising (T 13:20).

**Success.** The client is building this as a separate subscription business (T 15:26) and judges it by one number: **1,500 paying users within 12 months of the production launch** (T 30:55, T 34:44, T 35:09).

## 2. Target user

### 2.1 Who it's for

The client's own words: the product is for solo operators who **have regular, repeat customers**. They have too many to manage in a phone book or notebook, and they're already "getting lost in their personal notes". But their business is too small to buy complex software or a CRM (T 1:19:13).

The current focus is **handymen and work outside the house** (gardening, tree trimming, clearing land), as well as HVAC, plumbing, electrical and cleaning. The client doesn't know which group will adopt it first (T 1:18:53, T 1:19:13).

Many providers are older and not comfortable with technology, so the design target is someone around 60 (T 16:35, T 1:21:49).

### 2.2 Jobs to be done

- **Functional:** "Help me send a proper estimate and invoice from my phone in a couple of minutes, and get paid without arranging another meeting" (T 27:03).
- **Functional:** "Tell me whether this job, and this week, actually made me money" (T 16:35, T 36:35).
- **Functional:** "Remember my customers for me: the dog, the gate code, the one who haggles, the second address, the wife who pays" (T 1:10:10).
- **Functional:** "Show me which visits I have on which day, so I stop forgetting appointments" (T 16:35, T 1:02:40).
- **Social:** "Make me look as professional as a bigger company" (T 36:35).
- **Contextual:** on site, phone in hand, between jobs, sometimes with the customer away (T 24:37, T 1:39:53).

### 2.3 Non-users (v1)

- Teams, companies with employees, or anyone scheduling other people's work (T 36:35).
- Mid-size companies that need deposits or multi-day jobs (T 48:16).
- Occasional invoicers who only need to issue an invoice now and then. Free invoicing apps already serve them (T 1:19:13).
- Customers as users. A Customer never has an account and only acts through Customer links (T 1:43:24).

### 2.4 Key user journeys

*The protagonists are illustrative personas built from the client's own examples on the call. They are not interviewed users, and the client can't give us access to real providers (T 1:10:10).*

**UJ-1. Frank sets up and sends his first Estimate before leaving the driveway.**
- **Persona and context:** Frank, 58, a solo HVAC technician with one van, his customers in his phone's contacts. He has just inspected Linda's AC and found a cracked filter housing.
- **Entry state:** not registered, phone browser, next to his van.
- **Path:**
  1. Signs up and confirms his email; the Trial starts (FR-1, FR-5).
  2. Enters his business name and phone; skips the logo. His time zone is detected and his tax rate is left at 0% (FR-2, FR-3).
  3. Adds Linda: name, email, home address, and the Private note "dog in yard, side gate" (FR-11).
  4. From Linda's Customer card, starts an Estimate (FR-14), which creates her Job (FR-19). He types "Filter housing" at $90 and "Labor" at $90, saving both to the Catalog (FR-17, FR-27).
  5. Taps Send (FR-28).
- **Climax:** "Estimate #E-0001 sent to linda@…, $180.00". The Estimate shows **Sent** in his list.
- **Resolution:** Linda's Job is in status Created and holds the Estimate.
- **Edge case:** Frank mistyped Linda's email, and the email bounces a few minutes later. Frank gets a "Not delivered" notification (FR-56), fixes the email on the Customer card and taps **Resend** (FR-28).

**UJ-2. Linda pushes back on price, and Frank revises.**
- **Persona and context:** Linda, a homeowner who handles repairs by email on her laptop.
- **Entry state:** Linda has Frank's email, opened in her inbox. Frank is signed in on his phone.
- **Path:**
  1. Opens the link and sees Frank's branded Estimate, with no login (FR-30).
  2. Taps **Reject**, writes "Can you do $150?" and confirms (FR-31).
  3. Frank is notified (FR-56). He opens the Estimate (Rejected, with Linda's comment), lowers the labor to $60 and sends version 2 (FR-34).
  4. Linda's first link now says "This estimate was updated. Check your email for the latest version." She opens the new email and taps **Approve**, then confirms (FR-29, FR-31).
- **Climax:** Frank's phone shows "Linda approved Estimate #E-0001, $150.00. Schedule the work" (FR-32, FR-56).
- **Resolution:** the Estimate is Approved, and the approved version is stored unchanged (FR-29). Frank calls Linda and agrees Thursday 8–12 outside the app (T 1:01:54).
- **Edge case:** Linda never responds. The Estimate stays Sent, and no reminder goes out in v1 `[ASSUMPTION — OQ-26]`.

**UJ-3. Frank schedules the work and finds it on the calendar.**
- **Persona and context:** Frank, after his call with Linda.
- **Entry state:** signed in, on Linda's Job.
- **Path:**
  1. Adds a Work visit for Thursday, 8:00 AM–12:00 PM, at Linda's home address, and sets the Job to Scheduled (FR-22, FR-20).
  2. On Thursday morning he opens the Calendar. Thursday has a dot. He taps it and sees Linda's Visit card: 8–12, address, Work visit, Scheduled (FR-60, FR-61).
  3. Taps the card to open the Job (FR-62), and sets it to In progress (FR-20).
- **Climax:** his day is planned without the notepad.

**UJ-4. Frank invoices from the driveway, and Linda pays from her sofa.**
- **Persona and context:** Frank has finished the repair. Last week he connected his Payout account in settings (FR-50).
- **Entry state:** signed in, on Linda's Job, In progress.
- **Path:**
  1. Takes a Before and an After photo with his phone.
  2. On the Job, opens the Approved Estimate and taps **Create Invoice**. Its Line items and tax are copied in (FR-37).
  3. Attaches both photos (FR-39) and taps Send (FR-41).
  4. Linda opens the link and pays $150.00 by card on the Payment gateway's page. The gateway emails her a receipt (FR-47, FR-49).
- **Climax:** the Invoice turns **Paid** and the Job turns **Completed** (FR-48, FR-21). Frank gets "Linda paid Invoice #I-0001, $150.00" (FR-56), and the Payment appears in his Payments log (FR-55).
- **Resolution:** Linda's link now shows "Paid on 11/05/2026" with no pay button (FR-48).
- **Edge case:** during the repair Frank finds a corroded pipe. He calls Linda, texts her photos from his phone, and doesn't continue without her approval (T 24:37; TN Q-12, Q-50). Until OQ-2 is answered, he copies the Approved Estimate, adds the extra work and sends the copy for approval (§4.6 Notes). How the extra work then shows on the Invoice is OQ-2.

**UJ-5. Rosa invoices a regular Customer, who pays by link.**
- **Persona and context:** Rosa, 61, a solo lawn-care operator. Mr. Doyle, 74, has his lawn mowed every two weeks. Rosa has connected her Payout account (FR-50).
- **Entry state:** signed in, on Mr. Doyle's Customer card.
- **Path:**
  1. Starts an Invoice from the card, without an Estimate (FR-14, FR-38). The app asks "Add to the open Job 'Lawn – October'?" and she taps Yes (FR-19).
  2. Picks "Mowing, $45" from the Catalog and sends the Invoice (FR-41).
  3. Mr. Doyle opens the link and pays online (FR-47, FR-48; T 57:49).
- **Climax:** the Invoice is Paid, the Job is Completed, and the $45 shows in her Payments log and Profit (FR-21, FR-55, FR-58).
- **Edge case:** a week later Mr. Doyle still hasn't paid. Rosa opens the Invoice and taps **Resend** (FR-41).

**UJ-6. Friday evening: did this week make money?**
- **Persona and context:** Frank, on the sofa on Friday, phone in hand (T 36:35).
- **Entry state:** signed in.
- **Path:**
  1. During the week he logged Expenses on Linda's Job: the part ($38) and fuel ($12) (FR-57).
  2. He opens Linda's Job: invoiced $150.00, Expenses $50.00, payment fee $4.65, **Profit $95.35** (FR-58).
  3. He opens the Profit overview for this week (Mon–Sun): 6 Completed Jobs, $1,240.00 invoiced, $310.00 Expenses, $9.80 payment fees, $920.20 Profit. One line, "Costs on unbilled Jobs: $22.00", is fuel for an Estimate visit that was rejected (FR-59).
- **Climax:** he sees his gutter-cleaning Job made $8.
- **Resolution:** he raises the "Gutter cleaning" Catalog price (FR-16).

**UJ-7. Frank's Trial ends, and later he cancels.**
- **Persona and context:** Frank, two weeks after sign-up.
- **Entry state:** signed in, Trial expired.
- **Path:**
  1. On day 15 he opens the app. Everything is visible, but every create and edit action shows "Subscribe to continue" (FR-9).
  2. He subscribes (FR-6), and editing returns immediately (FR-10).
  3. A year later he taps **Cancel subscription**. It stays active until the end of the period, then the account switches to Read-only mode (FR-7).
- **Edge case:** his card renewal fails. He sees a "Payment failed, update your card" banner. After a 7-day grace period, the account switches to Read-only mode (FR-8).

## 3. Glossary

- **Provider** — The registered user: a solo service provider. Exactly one Provider per account (T 36:35). The client says "user" or "worker".
- **Customer** — A person or business the Provider works for. Has no account. Belongs to one Provider.
- **Customer card** — The Provider's record of one Customer: name, email (required), phone numbers, Addresses, and Private notes.
- **Address** — A place linked to a Customer card. A Customer can have several (T 1:10:10).
- **Private note** — Free text on a Customer card, visible only to the Provider.
- **Company profile** — The Provider's business details printed on Documents, plus account settings: tax settings and time zone.
- **Catalog** — The Provider's single list of Catalog items (T 41:04). In the app it is called My Items (MI19 2.4).
- **Catalog item** — A reusable service or material with an Item name, a Unit price, a Type (Service / Material) and a Tax status (MI19 2.4 §1).
- **Line item** — One row on a Document: description, quantity, unit price, amount, and a taxable / not taxable mark (TAX-2). It may come from a Catalog item.
- **Tax settings** — The Provider's tax name and rate, which pre-fill every new Document (TN Q-27). Tax is added on top of prices (TAX-1).
- **Document** — An Estimate or an Invoice.
- **Version** — An unchanged snapshot of a Document taken each time it's sent. It includes the Line items, tax, totals, Company profile, and the Customer's name, email and Address.
- **Estimate** — A priced proposal sent before the work. One price option (T 1:32:28). Belongs to exactly one Job.
- **Invoice** — A request for payment after the work, with optional Photos. Belongs to exactly one Job.
- **Job** — The central record of one piece of work for one Customer (T 1:57:01). It links Visits, at most one Estimate that isn't Cancelled, at most one Invoice that isn't Void, and Expenses `[ASSUMPTION — OQ-4]`.
- **Visit** — A scheduled trip on a Job: date, time window, type (Estimate visit or Work visit), Address and details.
- **Expense** — A cost the Provider paid for a Job, for example a part, filter or fuel (T 1:16:52). Optionally tied to one Visit.
- **Photo** — An image on an Invoice, labelled Before or After.
- **Customer link** — A unique, unguessable URL emailed to a Customer, bound to one Version of one Document.
- **Payment** — Money paid online against an Invoice through the Payment gateway (T 57:49, T 1:38:39).
- **Payment gateway** — The third-party service that takes online payments, pays the Provider and sends receipts (T 58:21).
- **Payout account** — The Provider's own account at the Payment gateway, where online Payments are paid out `[ASSUMPTION — OQ-8]`.
- **Payment fee** — The fee the Payment gateway charges on an online Payment, paid by the Provider (T 1:09:19).
- **Profit** — For a Job: Invoice total excluding tax, minus Expenses, minus Payment fees `[ASSUMPTION — OQ-5]`. The client calls it "revenue per job" (T 1:14:48).
- **Notification** — A message to the Provider about an event, shown in the app's notification list and sent by email.
- **Subscription** — The Provider's paid access to the product: one plan.
- **Trial** — The first 14 days after sign-up, with full access (T 35:17).
- **Read-only mode** — The account state when there's no active Trial or Subscription: everything can be viewed, nothing can be created or edited (T 52:45).
- **Admin** — A member of the client's staff who can block Provider accounts `[ASSUMPTION — OQ-11]`.

## 4. Features

### 4.1 Account, onboarding and Company profile

**Description:** a Provider signs up on their phone, enters the minimum Company profile, and can send a first Estimate in the same session. The Company profile is printed on every Document (T 1:28:27, T 1:44:12). Realises UJ-1.

#### FR-1: Sign up and sign in
A Provider can create an account with an email address and password, verify the email, sign in, sign out, reset a forgotten password and change their password. Sign-in is by email and password only, with no Google, Apple or phone code (M30 D12). Realises UJ-1.
- The password must be at least 8 characters, with at least one capital letter and one digit. Special characters are allowed but not required (M30 D2).
- The email confirmation link expires within 5 to 60 minutes; the developers set the exact value (M30 D5).
- On sign-up and on password reset the password is entered twice (Confirm password); if the entries differ: "Passwords don't match." (M12 D1, D2; the same text as on Change password, M05 slide 11).
- A password reset link expires after 60 minutes. Password reset is in the guaranteed week 1 scope (M30 D3). If an account exists for the entered email, the "Check your email" screen opens and the reset email is sent; if not, only "We couldn't find an account with that email." and a **Create an account** link are shown, and no email is sent (M12 D4).
- Sign in: if no account exists for the email, "We couldn't find an account with that email." and the password isn't checked; if the account exists but the password is wrong, "Email or password is incorrect.", without saying which part is wrong (M12 D3, D4; NFR-26).
- Sign-up with an email that already has an account: "We couldn't create an account. If this is your email, sign in or reset your password." (EM13 §2).
- Sign out ends the session on this device and in all its browser tabs; other devices stay signed in; all refresh tokens of this sign-in are revoked. After a password reset, other sessions end, the Provider is signed in on this device, the email is marked verified and a "password changed" email is sent (M12 slide 2).
- Every password field has a show/hide toggle (M05 D6).
- To change the password, the Provider enters the current password, the new password and the new password again. The new password must be different from the current one. After the change the Provider stays signed in (M05 slide 11).
- A Document can't be sent until the account email is verified `[ASSUMPTION]`.
- **Out of scope:** changing the account email (M30 D8).

#### FR-2: Minimal onboarding
After sign-up, the Provider is asked only for a **business or brand name** and **at least one current phone number**. Everything else can be added later `[ASSUMPTION about the onboarding order]`. The phone is required (T 1:28:27, T 1:44:12). Realises UJ-1.
- No Document can be sent until both are filled in.
- Onboarding can be skipped; the business name and phone can be filled in later in the Company profile (M30 D7).

#### FR-3: Edit the Company profile and settings
A Provider can edit:
- business or brand name, required: the company name or the Provider's own name, up to 30 characters: Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (M05 slides 7–8);
- one or two phone numbers, at least one required: 10 digits, without the +1 country code (T 1:28:27; M05 slides 7–8);
- address, optional: up to 100 characters, the same characters as the business name (T 1:44:12; M05 slide 7);
- email, optional: pre-filled with the sign-up email; the Provider can change it, for example to a separate email for Invoices (M05 D3);
- logo, optional: JPG or PNG only, up to 1 MB (M05 slide 7; M12 D8);
- **Tax settings**, which pre-fill every new Document (T 29:34, T 43:06; TN Q-27): tax name (for example "Sales tax") and rate in percent. The tax name is up to 30 characters: Latin letters (A–Z), spaces between words and - . , ' & / ( ), no digits. The rate is from 0% to 100%, with up to 3 decimal places, shown without extra zeros (8%, 8.5%, 8.875%). Both are required to save; 0% clears the tax name, and no tax line appears on new Documents (M05 slide 9). Tax is added on top of prices (TAX-1); which Line items are taxed is set on the Document (FR-27, TAX-2). There is no "deducted" option (team decision). The answer to OQ-39 may add a "new items are taxable by default" setting here;
- **time zone**, detected once from the phone settings at the Provider's first sign-in, with no location access, and editable. It doesn't change when the Provider travels. Outside the U.S. Eastern Time is set by default, with the message "Eastern Time is set by default. Please select the correct Time zone in Settings." Daylight saving time switches automatically (M05 slide 10).

Rules:
- Company profile: details are taken when a Document is sent, so a change applies to unsent and new Documents. Sent Versions keep the details they were sent with (FR-29; M05 slide 8).
- Tax settings: a change applies to new Documents. Documents already created or sent keep their tax (M05 slide 9).
- Time zone: a change applies to future Visits and to unsent and new Documents. Existing Visits and the dates of sent Documents stay unchanged (M05 slide 10).
- **Out of scope:** license number (T 1:28:27).

#### FR-4: Company profile on Documents
Every Document shows the business name, the logo if set (otherwise the business initials), phone numbers, the address if set and the email if set (M05 slide 7, D3). Until the Company profile is filled in, the Provider can still create Documents, but their header is empty (M05 slide 8).

### 4.2 Trial, Subscription and access

**Description:** the product is fully paid. After a 14-day Trial, the Provider subscribes to the single plan, or the account switches to Read-only mode (T 35:17, T 1:36:34). The Subscription states are in §6.2. Realises UJ-7.

#### FR-5: Trial
Every new account gets a 14-day Trial with full access, starting at sign-up. No payment details are asked `[ASSUMPTION — OQ-7]`.
- The Trial ends 14 × 24 hours after sign-up.
- From day 11, the app shows the number of days left `[ASSUMPTION]`.

#### FR-6: Subscribe
A Provider can buy the single Subscription plan in the app, during or after the Trial. The price and billing period are set in BR-3 `[OQ-6]`.
- Subscribing during the Trial doesn't shorten it; billing starts when the Trial ends `[ASSUMPTION]`.

#### FR-7: Cancel the Subscription
A Provider can cancel their Subscription in the app in no more than 3 taps. Access continues until the end of the paid period, then the account switches to Read-only mode `[ASSUMPTION]`.

#### FR-8: Failed renewal
If a renewal payment fails, the Provider sees a "Payment failed, update your card" banner and gets a Notification. After a **7-day** grace period, the account switches to Read-only mode `[ASSUMPTION]`.

#### FR-9: Read-only mode
In Read-only mode, the Provider can sign in and view everything. They can't create, edit, send, delete or record anything for Customers, Catalog items, Jobs, Visits, Documents, Payments or Expenses (T 52:45).
- What they **can** do: subscribe, change their password and billing details `[ASSUMPTION]`.
- Every blocked action shows "Subscribe to continue".
- Customer links already sent keep working: Customers can still view, approve, reject and pay `[ASSUMPTION — OQ-12]`.

#### FR-10: Restore access
When a Provider in Read-only mode subscribes, full access returns at once with all data intact.

### 4.3 Customers

**Description:** the Provider enters every Customer by hand (T 49:25). A Customer card holds what the Provider needs to remember, including who pays and who is on site (T 1:10:10). Realises UJ-1 and UJ-5.

#### FR-11: Create and edit a Customer card
A Provider can create and edit a Customer card with:
- name, required: one field for first and last name, up to 100 characters, any letters including accents (M12 slide 6);
- email, required: Documents are sent only by email, and a Provider doesn't add Customers without email (team decision, OQ-3; M12 D7);
- up to 3 phone numbers, optional: exactly 10 digits without +1; a pasted +1 is removed (M12 slide 6);
- up to 3 Addresses, optional: up to 250 characters, # allowed, each with a label Home, Rental, Work or Other; Other is up to 20 characters (M12 slide 6);
- On-site contact, optional: whoever meets the Provider on site, for example a spouse or a company's manager, with a name and a phone that follow the name and phone rules (M12 slides 5–6, D7);
- Private notes, optional: up to 1,000 characters, with a counter from 900 (M12 slide 6).

Realises UJ-1.
- Required fields are marked with an asterisk. Field errors: "Add a customer name.", "Enter an email like name@example.com.", "Enter 10 digits." (M12 slides 5–6).
- If a phone number already belongs to another Customer, a short warning lets the Provider open the existing Customer or save anyway (M12 D5).
- Documents are emailed to the Customer's email (T 1:27:33, M30 00:03:33).
- **Open:** whether the card shows the Customer's history of Estimates, Invoices and Payments, and offers call and message actions (OQ-38).
- **Out of scope:** importing phone contacts (T 49:25).

#### FR-12: Find a Customer
A Provider can list Customers, sorted A–Z by name, and search them by part of a name or phone number as they type. A row shows the phone number, or the Address if there is no phone; if a second phone matches the search, the row shows that phone (M12 slide 7). Search starts from the first character; this rule is the same for search everywhere in the app (MI19 2.4 §2.2).

#### FR-13: Private notes stay private
Private notes never appear on a Document, a Version, an email or a Customer link `[ASSUMPTION — follows from "private"]`.

#### FR-14: Start work from a Customer card
From a Customer card, a Provider can start a new Job, Estimate or Invoice with the Customer's details filled in (T 50:02, T 50:29). Realises UJ-1 and UJ-5.

#### FR-15: Delete a Customer
A Provider can delete a Customer card after a confirmation ("Delete Linda Carter? This can't be undone."); this also deletes their remaining Jobs, Visits, draft Documents and Expenses (M12 slide 8).
- A Customer with a sent Estimate or Invoice can't be deleted. The Provider can archive them instead: an archived Customer is hidden from the list and search, their Documents, Payments and links keep working, and the Provider can restore them (M12 D6, slide 9).
- The exact archive flow is agreed when Invoices are planned (M12 D6).

### 4.4 Catalog

**Description:** a single Catalog of the Provider's services and materials, shown in the app as My Items; each item has a price, a Type (Service / Material) and a Tax status (MI19 2.4 §1). It starts empty (T 42:33) and grows while the Provider works (T 41:04).

#### FR-16: Manage Catalog items
A Provider can create, edit and delete Catalog items in My Items, each with an Item name, a Unit price, a Type (Service / Material) and a Tax status (Taxable / Not taxable) (MI19 2.4 §1).
- Editing or deleting a Catalog item doesn't change Line items in Estimates and Invoices already created (MI19 2.4 §1, §5).
- Item names don't have to be unique (MI19 2.4 §1).
- **Out of scope:** preloaded items (T 42:33), multiple catalogs (T 41:04), templates (T 47:21). The Provider sets each item's price (T 41:04, T 42:33); what they spend on parts is logged as Expenses (FR-57). OQ-24 withdrawn: not applicable.

#### FR-17: Save a new item while writing a Document
While adding Line items, a Provider can select one or several Catalog items at once, or add a new item and save it to My Items in the same step (T 41:04; MI19 2.5 §1). Realises UJ-1.

### 4.5 Jobs and Visits

**Description:** a Job is the central record (T 1:57:01). It ties one Customer to Visits, the Estimate, the Invoice and Expenses, and shows the Job's Profit. Statuses are mostly set by hand (T 1:58:34). Realises UJ-1, UJ-3, UJ-5 and UJ-6.

#### FR-18: Create and edit a Job
A Provider can create a Job for a Customer, and edit its title and details.

#### FR-19: Jobs created with Documents
Creating an Estimate or Invoice outside a Job puts it on a Job automatically `[ASSUMPTION — OQ-4]`. Realises UJ-1 and UJ-5.
- If the Customer has an open Job (not Completed or Cancelled) that has no Document of that type, the app asks "Add to the open Job '{title}'?" first. For an Invoice, a Job whose Estimate is Sent isn't offered (FR-38). Otherwise, it creates a new Job in status Created.

#### FR-20: Change Job status
A Provider can set a Job's status by hand: Created, Scheduled, In progress, Completed (T 1:58:34) or **Cancelled** `[ASSUMPTION — OQ-9]`. Realises UJ-3.
- Each move to Completed records a completion date and time. Moving away from Completed clears it `[ASSUMPTION]`.
- **Open:** the client may choose Joist-style statuses (Active / Complete) instead of these (OQ-30).

#### FR-21: Job completes on payment
When a Job's Invoice becomes Paid, the Job changes to Completed automatically (T 1:58:34). Realises UJ-4 and UJ-5.
- **Open:** whether the app also asks the Provider "Is the Job completed?", for example after a Work visit (OQ-33).

#### FR-22: Visits
A Provider can add, edit and delete Visits on a Job. Each Visit has:
- a date;
- a start and end time on the same day, with the end after the start (T 1:02:40);
- a type: Estimate visit or Work visit;
- an Address from the Customer card, or a one-off address typed in;
- optional details.

Realises UJ-3.
- Times are stored as local time in the Provider's time zone.
- Overlapping Visits are allowed and shown with a warning `[ASSUMPTION]`.
- **Open:** whether a Visit can exist without a Job (OQ-31), and whether the Provider can add a Visit to their phone's calendar (OQ-34).
- **Out of scope:** calendar invites for the Customer (T 1:05:43), repeating Visits `[OQ-10]`.

#### FR-23: Job overview
The Job screen shows:
- the Customer;
- the Visits;
- the Estimate and the Invoice, so the Provider can compare them (T 1:57:01);
- the Expenses;
- Profit (FR-58).

Comparison rules `[ASSUMPTION — layout]`:
- Estimate and Invoice are shown side by side.
- Each Invoice Line item copied from the Estimate keeps a link to its source line.
- Lines are marked **Added**, **Removed** or **Changed** (quantity or price), and the difference in total is shown.
- With only one Document, it's shown alone.

#### FR-24: Job list
A Provider can list Jobs, filtered by status. Completed and Cancelled Jobs are hidden by default `[ASSUMPTION]`.
- Each row shows the Customer, the Job title, the status and the amount: the Invoice total, or the Estimate total if there's no Invoice yet `[ASSUMPTION]` (TN A-15).

#### FR-25: Delete a Job
A Provider can delete a Job only if it has no sent Document and no Payment. This deletes its Visits, draft Documents and Expenses, after a confirmation `[ASSUMPTION — OQ-42]`.

### 4.6 Estimates

**Description:** an Estimate is built on the same form as an Invoice, without Photos, with one price option (T 44:08, T 1:32:28). The Customer approves or rejects it from a Customer link. A rejection comes back with the Customer's comment, and the Provider revises and resends (T 1:35:20). Each send creates a Version, so what the Customer saw and accepted is kept. Realises UJ-1 and UJ-2.

#### FR-26: Create an Estimate
A Provider can create an Estimate (T 44:08, T 47:21, T 50:29):
- from scratch;
- from a Customer card;
- by copying any earlier Estimate. If the Customer of the copied Estimate is archived, the copy's Customer field is empty (M12 D6).

A copy brings the Line items and tax, but not the status, comments or Customer links. It goes onto a new Job, unless it was started inside a Job that has no Estimate or whose Estimate is Cancelled `[ASSUMPTION]`. Realises UJ-1.

#### FR-27: Line items, tax and totals
Each Line item is picked from the Catalog or typed in, with quantity and unit price editable on the Document. The Document's tax name and rate are pre-filled from the Tax settings (FR-3), and the Provider can change them on this Document only (T 43:06, T 43:17; TAX-4). Tax works the same on Estimates and Invoices (TAX-3). Realises UJ-1.

The Document shows subtotal, tax (with its name) and total in USD:
- each Line item is marked **taxable** or **not taxable**, for example labor not taxable and parts taxable (TAX-2);
- tax is calculated on the taxable Line items only and added on top of the subtotal (TAX-1);
- **Open:** whether a new Line item is taxable or not taxable by default (OQ-39);
- tax is rounded half-up to the cent;
- quantity must be > 0 and unit price ≥ $0 `[ASSUMPTION]`; tax is between 0% and 100% (M05 slide 9).

**Out of scope:** discounts (T 1:33:00), deposits (T 48:16), several price options (T 1:31:18), Photos.

#### FR-28: Send and resend an Estimate
A Provider can send an Estimate to the Customer's email in one tap. This creates a Version, and the email carries a Customer link to it (T 1:27:33, T 1:32:28, M30 00:03:33). Realises UJ-1.
- When the email service accepts the message, the status becomes Sent. If it refuses, the status stays Draft and the reason is shown.
- A later bounce marks the Version **Not delivered** and sends a Notification (FR-56).
- **Resend** emails the same Customer link again, to the Customer's current email, without creating a new Version.
- An Estimate has no work date. The date is agreed with the Customer outside the app and lives only on the Visit (T 1:01:54; TN Q-44).
- **Open:** whether an Estimate has a validity period and a notes field (OQ-35), and whether the Provider can preview it "through the Customer's eyes" before sending (OQ-36).

#### FR-29: Versions
Every send of a Document stores an unchanged **Version**. The Customer link points to that Version. When a newer Version is sent, older links show "This document was updated. Check your email for the latest version", with no prices and no action buttons `[ASSUMPTION]`.
- The Provider can view earlier Versions read-only `[ASSUMPTION]`.
- Each Customer response records the Version, the date and time, the IP address, the browser and any comment.

#### FR-30: Customer views an Estimate
Through the Customer link, the Customer sees the Version (Company profile, Line items, tax and total) on any phone or computer, with no account or login (T 1:43:24). Realises UJ-2.

#### FR-31: Customer approves or rejects
On the Customer link, the Customer can tap **Approve**, or **Reject** with a comment explaining what's wrong (T 21:33, T 1:35:20). Each needs a second confirmation tap. There's no signature or name entry. Realises UJ-2.
- The rejection comment is required, plain text, up to 1,000 characters `[ASSUMPTION: the client said "we ask the customer to fill in the field"]`.
- After a response, the link shows the result and no buttons.
- The Customer can't propose a price or a Visit date: there's no counter-offer field. The rejection comment is free text only (BR-19).

#### FR-32: Provider told about the response
When a Customer approves or rejects, the Provider gets a Notification (FR-56) with the Customer, the result, the total and any comment. An approval prompts them to schedule the work (T 1:01:54). Realises UJ-2.

#### FR-33: Withdraw a Sent Estimate
Before the Customer responds, a Provider can withdraw a Sent Estimate. It returns to Draft and its Customer link shows "This estimate was withdrawn" `[ASSUMPTION]`.

#### FR-34: Revise and resend a Rejected Estimate
A Provider can edit a Rejected Estimate, with the Customer's comment shown, and send it as a new Version (T 1:33:00). It becomes Sent. Realises UJ-2.

#### FR-35: Cancel an Estimate
A Provider can cancel a Draft, Sent, Rejected or Approved Estimate, for example when the Customer calls off the work. Its link shows "This estimate was cancelled". A cancelled Estimate can still be copied `[ASSUMPTION — OQ-9]`.

#### FR-36: Estimate list
A Provider can list Estimates with number, Customer, total, date and status. From the list, they can copy any Estimate and delete Drafts (T 44:08).

**Notes:** when extra work is found **after** approval, the client said the Provider "must not continue without approval" (T 24:37). How that approval happens is OQ-2. Until it's answered, the Provider cancels (FR-35) or copies the Approved Estimate and sends the copy for approval.

### 4.7 Invoices

**Description:** an Invoice usually comes from the Job's Approved Estimate and adds Photos. If the Provider has a Payout account, it's emailed with an online payment option. Otherwise it's sent without one (T 44:08, T 58:30, T 1:27:33). Realises UJ-4 and UJ-5.

#### FR-37: Create an Invoice from an Approved Estimate
From an Approved Estimate, the Provider can create the Job's Invoice in one tap. It copies the Line items and tax, and they stay editable. Realises UJ-4.
- Once an Invoice exists, the Estimate's Customer link shows "An invoice was issued for this estimate", with no buttons `[ASSUMPTION]`.

#### FR-38: Create an Invoice without an Estimate
A Provider can create an Invoice from scratch or from a Customer card (T 50:02) `[ASSUMPTION — OQ-4]`. Realises UJ-5.
- An Invoice can't be created on a Job whose Estimate is Sent; the Provider must first wait for a response, withdraw it or cancel it.

#### FR-39: Attach Photos
A Provider can attach Photos to an Invoice from the phone's camera or gallery, labelled Before or After (T 32:13, T 1:39:53). Realises UJ-4.
- Up to 10 Photos per Invoice `[ASSUMPTION]`.
- The Customer sees the Photos on the Invoice's Customer link.

#### FR-40: Numbers and dates
Every Document gets a sequential number per Provider: E-0001 for Estimates and I-0001 for Invoices. It also shows an issue date. Invoices say "Due on receipt" `[ASSUMPTION — OQ-22]`.

#### FR-41: Send an Invoice
A Provider can email an Invoice in one tap. This creates a Version, and the email carries a Customer link (T 57:49, T 1:27:33). Realises UJ-4.
- If the Payout account is connected and active, the link offers **Pay online**. If not, the Invoice is still sent, and the link says "Pay {business name} directly" with the Provider's phone `[ASSUMPTION — OQ-8]`. An Invoice paid directly isn't marked Paid in the app; the Provider can complete the Job by hand (FR-20) `[ASSUMPTION — OQ-8]`.
- Sending needs no step in the Payment gateway: the Provider taps Send, and the app sets up the online payment (TN Q-54).
- Resend and bounce handling work as in FR-28.
- Online payment is offered only when the total is at least the gateway's minimum charge.

#### FR-42: Correct a Sent Invoice
A Provider can tap **Edit** on a Sent Invoice. It returns to Draft, any open online checkout is cancelled, and the old Customer link shows "This invoice was updated". The corrected Invoice is sent as a new Version `[ASSUMPTION]`.

#### FR-43: Void an Invoice
A Provider can void a Draft or Sent Invoice. Any open checkout is cancelled, its link shows "This invoice was cancelled", and the Job can get a new Invoice `[ASSUMPTION]`.

#### FR-44: Tax on Invoices
Tax works as on Estimates (FR-27).

#### FR-45: Invoice list
A Provider can list Invoices with number, Customer, total, date and status. From the list, they can copy any Invoice and delete Drafts (T 44:08).

#### FR-46: Paid Invoices are locked
A Paid Invoice can't be edited, voided or deleted. Refunds come from the Payment gateway (FR-53) `[ASSUMPTION]`.

### 4.8 Payments

**Description:** online payments run through a third-party Payment gateway, whichever is simplest and cheapest to build, and **not PayPal** (T 58:21; TN Q-78; BR-20). The gateway handles card data, receipts and payouts. The Payments log shows every payment received (T 1:38:39). Cash and checks, today's way of paying (T 27:03, T 48:16), aren't recorded in the app. Realises UJ-4 and UJ-5.

#### FR-47: Customer pays online
From the Invoice's Customer link, the Customer can pay the full amount on the Payment gateway's hosted page by card, with no account. Card wallets are included where the gateway supports them `[ASSUMPTION — OQ-27: no bank transfer and no partial payments in v1]`. Realises UJ-4.
- Each Invoice Version has at most one open checkout session, and it can be opened from several browser tabs without creating a second charge.

#### FR-48: Paid status and no second payment
When the gateway confirms payment for the amount of the paid checkout session, the Invoice becomes Paid. Every checkout still open for it is cancelled, and its link shows "Paid on {date}" with no payment option `[ASSUMPTION]`. Realises UJ-4.

#### FR-49: Receipt
After an online payment, the Customer gets a receipt from the Payment gateway (T 1:17:54).

#### FR-50: Connect a Payout account
A Provider can connect their own Payout account at the Payment gateway from settings, at any time. The gateway runs its own identity checks `[ASSUMPTION — OQ-8]`.
- If the gateway later restricts the account, links stop offering Pay online and the Provider gets a Notification.

#### FR-51: Record a cash or check Payment (removed)
**Removed (6 Nov 2026).** The client described cash and check as today's offline process; the app takes payment online by link (T 27:03, T 48:16, T 57:49). The ID stays reserved.

#### FR-52: Undo a manual Payment (removed)
**Removed (6 Nov 2026)** together with FR-51 (T 27:03, T 48:16, T 57:49). The ID stays reserved.

#### FR-53: Refunds and disputes
Refunds are issued from the Payment gateway's dashboard, not in the app. When the gateway reports a refund or a dispute, the Invoice shows **Refunded**, **Partially refunded** or **Disputed**, and the Payments log adds a negative entry. Profit uses the net amount `[ASSUMPTION]`.

#### FR-54: Duplicate payment
If an online payment arrives on an Invoice that's already Paid or Void, it's still logged and the Invoice's status doesn't change. The Invoice is flagged **Possible duplicate payment**, and the Provider gets a Notification with a link to refund it in the gateway `[ASSUMPTION]`.

#### FR-55: Payments log
A Provider can see every Payment and refund in a list with date, Customer, Invoice number, amount, method (card) and Payment fee (T 1:38:39). Realises UJ-4 and UJ-5.
- An export of online Payments is available only through the Payment gateway's own tools (T 1:38:39). The product builds no export of its own (T 1:42:34).

### 4.9 Notifications

**Description:** the Provider must learn about what happens on Customer links. The client left the channel to the team: "see what the technology allows" (T 1:01:54).

#### FR-56: Provider Notifications
The Provider gets a Notification in the app's notification list, with an unread badge, **and** by email `[ASSUMPTION — OQ-13]`, when:
- an Estimate is approved or rejected;
- an Invoice is paid online;
- a refund, dispute or possible duplicate payment is reported;
- an email to a Customer bounces;
- the Payout account is restricted;
- a Subscription renewal fails.

Realises UJ-1, UJ-2 and UJ-4.
- **Push notifications** are sent as well, but only when the Provider has added the app to their phone's home screen and allowed notifications. In-app and email remain the guaranteed channels, and installing as a PWA stays the developers' option (NFR-2) `[ASSUMPTION]` (TN A-12).

### 4.10 Expenses and Profit

**Description:** this is the product's main reason to exist next to Invoice Simple (T 16:35, T 20:32, T 1:14:48). The Provider logs what a Job cost and sees its Profit, plus a weekly and monthly overview. Profit is visible only to the Provider (T 1:16:40). Realises UJ-6.

#### FR-57: Log Expenses
A Provider can add, edit and delete Expenses on a Job. Each has a description, an amount in USD (> $0), a date and, optionally, a Visit (T 1:16:52, T 1:57:01). Realises UJ-6.
- **Not in v1:** receipt photos, categories, and Expenses not tied to a Job `[ASSUMPTION — OQ-15, OQ-5]`.
- **Open:** whether Expenses are linked to the Invoice instead of the Job, as in Joist (OQ-32).

#### FR-58: Job Profit
The Job screen shows `[ASSUMPTION — OQ-5]`:
- the Invoice total excluding tax, net of refunds;
- total Expenses;
- total Payment fees;
- **Profit**.

They're recalculated on every change. Realises UJ-5 and UJ-6.
- **With Expenses but no Invoice**, it shows "Costs so far: ${Expenses}" instead of Profit. A Completed Job with no Invoice counts $0 invoiced, so its Profit is minus its Expenses.
- Profit counts the Invoice whether paid or not. An unpaid Invoice's Profit is labelled "Expected" `[ASSUMPTION]`.

#### FR-59: Profit overview
For **this week** (Monday to Sunday) and **this month**, in the Provider's time zone, the Provider can see `[ASSUMPTION — OQ-5]`:
- Jobs **Completed** in the period, counted by their completion date, each with all its Expenses whatever their date. A Completed Job with no Invoice counts $0 invoiced;
- the totals for those Jobs: invoiced, Expenses, Payment fees and Profit;
- a separate line, **Costs on unbilled Jobs**, which adds up Expenses dated in the period on Jobs that are **not** counted above and are Cancelled or have no Invoice;
- the list of Jobs with their Profit.

Realises UJ-6.
- Profit and Expenses never appear on any Customer-facing page or email.

### 4.11 Calendar

**Description:** a very basic calendar of Visits, *"not like Google"* (T 1:02:40). The client's reference is the calendar in Workiz, from the team's competitor analysis (T 1:02:40). Dates are agreed with the Customer outside the app (T 1:01:54). Realises UJ-3.

#### FR-60: Month view
A Provider can see a month calendar with a dot on each day that has at least one Visit, and move between months.

#### FR-61: Day view
Tapping a day lists its Visit cards in time order (T 1:02:40, T 1:58:34). Each shows:
- the time window;
- the Customer;
- the Address;
- the Visit type;
- the Job title;
- the Job status.

Visits of Completed and Cancelled Jobs are greyed out `[ASSUMPTION]`. Realises UJ-3.

#### FR-62: Open a Job from a Visit
Tapping a Visit card opens its Job. Realises UJ-3.

### 4.12 Administration

**Description:** Providers aren't verified. If someone complains, through the support email on Customer links (FR-65) or other channels, the client's staff can block the account (T 32:13, T 55:43). Only blocking was proposed by the client; the rest is `[ASSUMPTION — OQ-11]`.

#### FR-63: Block a Provider
An Admin can block a Provider account, with a reason (T 32:13). When an account is blocked:
- the Provider can't sign in, and gets an email with the reason and a support contact;
- Customer links still show the Document read-only, but online payment, approval and rejection are disabled, with "Contact {business name} directly";
- open checkouts are cancelled;
- Subscription billing stops.

#### FR-64: Unblock and find Providers
An Admin can find a Provider by email or business name and unblock them. Admins:
- sign in separately, with two-factor authentication;
- have every block and unblock written to an audit log with who, when and why;
- can't see Private notes, Expenses or Profit.

#### FR-65: Support contact on Customer links
Every Customer link and Customer email shows the product's support email, so a Customer can report a Provider. Complaints arrive there and lead to FR-63 `[ASSUMPTION — OQ-11, OQ-19]` (TN A-23).

## 5. Non-functional requirements

| ID | Area | Requirement | Source |
|---|---|---|---|
| NFR-1 | Platform | A responsive web app, designed mobile-first. Every Provider screen works from **360 px** wide and on desktop. QA tests mobile screens first. | T 39:18, T 1:41:20; 360 px `[ASSUMPTION]` |
| NFR-2 | Platform | No native app in v1. Installing as a PWA is optional and up to the developers. | T 1:41:20 |
| NFR-3 | Browsers | The two latest major versions of Safari on iOS, Chrome on Android, and Chrome, Edge and Safari on desktop. Customer links must also work in the Gmail and Outlook mobile in-app browsers. | `[ASSUMPTION — OQ-16]` |
| NFR-4 | Devices | Photos can be taken with the camera or picked from the gallery from within the web app. | T 1:39:53 |
| NFR-5 | Language | English (US) only. | T 1:26:50 |
| NFR-6 | Market, currency, formats | Nationwide US (T 13:20). USD only. Amounts shown as $1,234.56; dates as MM/DD/YYYY; times in 12-hour format. Each Provider has a time zone (FR-3). Event times are stored in UTC and shown in the Provider's time zone, on Customer links too. | USD derived from the client's answer: US market only, all amounts in dollars (T 13:20, T 28:52); formats a team decision (OQ-17) |
| NFR-7 | Security: accounts | HTTPS only. Passwords stored as salted hashes. Access tokens live 1 hour and are refreshed without the Provider noticing; refresh tokens live 7 days, so after 7 days without activity the Provider signs in again. The refresh token is renewed together with the access token, and earlier refresh tokens are revoked, so a stolen older token can't get a new access token. | HTTPS and hashes `[ASSUMPTION]`; session M30 D4; renewal and revocation M05 00:04:28–00:05:00 |
| NFR-8 | Security: isolation | Every request is checked against the signed-in Provider; a Provider can never read or change another Provider's data. | `[ASSUMPTION]` |
| NFR-9 | Security: Customer links | Tokens are random, at least 128 bits. Each link opens one Version only. Approve, Reject and Pay need a form submission (POST) after an on-page confirmation, never just opening the link, because email scanners open links automatically. Link endpoints are rate-limited. Customer comments are stored and shown as escaped plain text. | `[ASSUMPTION — OQ-18 on expiry]` |
| NFR-10 | Security: payments | Card data never touches our servers. Payment happens only on the Payment gateway's hosted page. Gateway events are verified with the gateway's signature and processed only once. | `[ASSUMPTION]`; addendum |
| NFR-11 | Privacy | Private notes, Expenses and Profit are never exposed through any Customer link or email. | T 1:16:40 (Profit); Private notes `[ASSUMPTION]` |
| NFR-12 | Privacy: Photos | Photos are stored privately and served only through short-lived signed URLs, issued after the Customer link or session is checked. Location and other metadata (EXIF) is stripped on the server. A Photo stops loading when its Version is superseded, voided or blocked. | `[ASSUMPTION]` |
| NFR-13 | Performance | On 4G, Provider screens are usable within **3 s** and Customer links within **2 s**, at the 75th percentile. | `[ASSUMPTION]` |
| NFR-14 | Performance: Photos | Photos are compressed in the browser to at most 2 MB before upload. One Photo uploads within 10 s on 4G. | `[ASSUMPTION]` |
| NFR-15 | Availability | **99.5%** monthly uptime for Provider screens and Customer links. Maintenance happens 1–5 AM US Eastern. | Team decision (OQ-19) |
| NFR-16 | Connectivity | No offline mode (T 1:06:34). If saving fails, what the Provider typed stays on screen with "Couldn't save, try again". | message `[ASSUMPTION]` |
| NFR-17 | Usability | Customer actions feel "as easy as texting": one link, one tap, no login (client brief). The Provider is someone around 60 who isn't comfortable with technology, so steps are kept to a minimum (T 1:21:49). Approved Estimate → sent Invoice takes **at most 3 taps**, not counting Photos. | 3 taps `[ASSUMPTION]` |
| NFR-18 | Accessibility | No special accessibility features and no voice features such as reading aloud: the Provider drives a car (T 1:21:49; TN Q-89). Layouts stay usable at 200% browser zoom and with the phone's large-text setting. Tap targets are at least 44 × 44 px. Full WCAG compliance is not required; only an enlarged text size. | Large text: Diana Lukashchuk (T 1:23:00), confirmed M30 D9; 200% zoom and 44 px `[ASSUMPTION]`; WCAG M30 D9 (OQ-20) |
| NFR-19 | Data retention | Documents, Payments and Customers stay accessible for **at least 2 years**, including in Read-only mode. Nothing is deleted automatically in v1. | T 51:40 `[ASSUMPTION about "at least"]`; OQ-12 |
| NFR-20 | Email | Emails with a Customer link are handed to the email service within **1 minute** of the tap. They're sent from a verified domain with the Provider's business name as the sender name. Bounces are tracked (FR-28). | `[ASSUMPTION]` |
| NFR-21 | Concurrency | If a record changed on another device since it was opened, saving is refused with "This was changed elsewhere, reload". | `[ASSUMPTION]` |
| NFR-22 | Maintainability | The architecture is planned up front for the agreed scope, so later features don't need a rewrite. v1 stays single-user; a product for bigger businesses would be separate, and is considered only after the 1,500-paying-user goal (BR-15) is reached. | T 1:24:42, T 36:35; TN Q-84 |
| NFR-23 | Legal | Legal and regulatory compliance is owned by the client's legal department. The topics for its review are in the addendum. | T 57:09 |
| NFR-24 | Scalability | Plan the load for at least **1,500 paying Providers** in the first year after launch. The client's figure is a business goal, used here as the load target. | TN Q-84; load target `[ASSUMPTION]` (TN A-33) |
| NFR-25 | Abuse limits | Only the FR-1 rule applies: no Document is sent before the email is verified. Whether new or Trial accounts also get sending limits, for example Invoices per day, is open. | `[OQ-37]` |
| NFR-26 | Error messages | No error message reveals system details. The one exception: Sign in and Forgot password say when no account exists for the entered email (FR-1). Each message still tells the user what to do next. The back end returns business error codes, and the front end maps them to message texts. | M30 D6; M12 D4 |

## 6. Business rules

### 6.1 Numbers and rules from the client

| ID | Rule | Value | Source |
|---|---|---|---|
| BR-1 | Market | **The whole USA** from launch, not one state | T 13:20 |
| BR-2 | Trial | **14 days**, full access | T 35:17 |
| BR-3 | Subscription | **One plan**, no tiers, no free features. **Price unclear:** the transcript reads "три-три долара на місяць" ("three-three dollars a month"), which could be $3, $3.30 or $33. Billing period unknown. | T 1:36:34, T 1:37:19, T 1:52:32; `[OQ-6]` |
| BR-4 | Our fee per Payment | **$0** | T 1:07:40 |
| BR-5 | Payment fees | **Paid by the Provider**, at the gateway's rates. Whether a Provider can pass them on to the Customer depends on the gateway (T 1:08:25). It's not offered in v1 `[ASSUMPTION — OQ-25]`. | T 1:08:25, T 1:09:19 |
| BR-6 | Typical job | **Up to about $500**, done in **less than a day** | T 24:37, T 48:16 |
| BR-7 | How customers pay today | **99.9%** of target jobs are paid in cash or by check on completion | T 48:16 |
| BR-8 | Deposits or prepayment | **None** | T 48:16 |
| BR-9 | Partial payments | **None in v1** | `[ASSUMPTION — OQ-27]` |
| BR-10 | Price options per Estimate | **1** | T 1:32:28 |
| BR-11 | Discounts | **None.** The price changes only by editing Line items. | T 1:33:00 |
| BR-12 | Tax | **Set by the Provider:** tax name and rate in settings pre-fill each Document and can be changed there (FR-3, TAX-4). Tax is added on top (TAX-1). Each Line item is taxable or not (TAX-2). Estimates and Invoices work the same (TAX-3). No "deducted" option. The Provider is responsible for tax; the product doesn't check the rate. | T 29:34, T 43:06, T 43:17; TN Q-27; TAX-1–TAX-4 |
| BR-13 | Amount limits | Quantity > 0; unit price ≥ $0; tax 0–100% with up to 3 decimal places (M05 slide 9); tax rounded half-up to the cent; online payment only above the gateway's minimum. | Tax range M05 slide 9; the rest `[ASSUMPTION]` |
| BR-14 | Data retention | **At least 2 years** accessible. The client prefers no deletion. | T 51:40; OQ-12 |
| BR-15 | Success target | **1,500 paying users** within **12 months** of the production launch. Trial users don't count. | T 30:55, T 34:44, T 35:09, T 35:17 |
| BR-16 | Budget | **Tens of thousands.** The client didn't state a currency; USD is assumed `[ASSUMPTION]`. | T 1:00:37 |
| BR-17 | Launch date | **No deadline.** The launch must not fall on a major holiday such as Christmas or New Year. Services run all year round, so there's **no seasonality** to plan around. | T 13:20; TN Q-17 |
| BR-18 | Renewal grace period | **7 days** after a failed renewal | `[ASSUMPTION]` |
| BR-19 | Who changes prices and dates | **Only the Provider** changes prices and Visit dates. The Customer only approves or rejects an Estimate and pays an Invoice; there's no counter-offer. | T 1:33:00, T 1:01:54; TN Q-22, Q-36, Q-39, Q-44 |
| BR-20 | Payment gateway | **Third-party, not PayPal.** The simplest and cheapest to integrate; the technical team chooses. | T 58:21; TN Q-54, Q-78 |

### 6.2 Statuses and transitions

**Estimate.** Approved and Rejected were named by the client (T 21:33, T 1:32:28, T 1:33:00). Draft, Sent, Cancelled and the transitions are `[ASSUMPTION — OQ-9]`.

| From | To | Triggered by |
|---|---|---|
| Draft | Sent | The Provider sends it (FR-28) |
| Sent | Approved | The Customer approves (FR-31) |
| Sent | Rejected | The Customer rejects with a comment (FR-31) |
| Sent | Draft | The Provider withdraws it (FR-33) |
| Rejected | Sent | The Provider revises and sends a new Version (FR-34) |
| Draft, Sent, Rejected or Approved | Cancelled | The Provider cancels it (FR-35) |

- An Approved Estimate can't be edited. It can only become an Invoice (FR-37), be copied, or be cancelled.

**Invoice** `[ASSUMPTION — OQ-9]`

| From | To | Triggered by |
|---|---|---|
| Draft | Sent | The Provider sends it (FR-41) |
| Sent | Draft | The Provider taps Edit (FR-42) |
| Draft or Sent | Paid | Online payment confirmed (FR-48) |
| Draft or Sent | Void | The Provider voids it (FR-43) |

- **Flags on a Paid Invoice:** Refunded, Partially refunded, Disputed, Possible duplicate payment (FR-53, FR-54).
- Invoices have no Overdue status in v1 (OQ-9).

**Job.** Created, Scheduled, In progress and Completed come from the client (T 1:58:34). Cancelled is `[ASSUMPTION — OQ-9]`.

| Change | By |
|---|---|
| Any status → any status | The Provider, by hand (FR-20) |
| Any → Completed | The system, when the Invoice becomes Paid (FR-21) |

**Subscription** `[ASSUMPTION]`

| State | Meaning | Next |
|---|---|---|
| Trialing | First 14 × 24 hours | → Active (subscribed) or → Expired (Trial ends, FR-5) |
| Active | Paid period running | → Past due (renewal failed) or → Expired (cancelled, at the end of the paid period) |
| Past due | 7-day grace period, full access | → Active (card fixed) or → Expired |
| Expired | Read-only mode | → Active (subscribes) |

### 6.3 Who can do what

| Action | Provider | Customer | Admin | System |
|---|---|---|---|---|
| Manage Company profile, Customers, Catalog, Jobs, Visits, Expenses | ✅ not in Read-only mode | — | — | — |
| Create, send, edit, withdraw, cancel, void or delete Documents | ✅ not in Read-only mode | — | — | — |
| View one Version; approve or reject an Estimate | — | ✅ via its link | — | — |
| Pay an Invoice online | — | ✅ via its link | — | — |
| Mark an Invoice Paid after online payment; set refund and dispute flags | — | — | — | ✅ from gateway events |
| Set a Job to Completed | ✅ | — | — | ✅ when the Invoice is Paid |
| See Profit, Expenses and Private notes | ✅ | ❌ never | ❌ never `[ASSUMPTION]` | — |
| Block, unblock or find a Provider | — | — | ✅ | — |
| Switch an account to Read-only mode | — | — | — | ✅ (§6.2 Subscription) |

## 7. Non-goals

The client ruled these out:

- **Not a team or field-service platform.** No employees, dispatching or roles. Bigger businesses would get a separate product (T 36:35). No expansion to other user types until 1,500 paying users is reached (TN Q-84).
- **Not a customer portal.** Customers get Customer links and nothing else: no accounts, history or calendar invites (T 1:05:43, T 1:17:54, T 1:43:24).
- **Not accounting or tax software.** No tax or accounting reports, and no tax rules (T 29:34, T 43:17).
- **Not a verification service.** No license or identity checks of Providers. Fake Invoices aren't the product's responsibility (T 32:13, T 55:43).
- **Not a payments business.** No transaction fee, no free tier, no plan tiers (T 1:07:40, T 1:36:34).
- **Not offline, and not in other languages** (T 1:06:34, T 1:26:50).
- **Not a data-export tool.** A Provider who leaves can't export their data (T 1:42:34).

## 8. MVP scope

### 8.1 In scope

FR-1 to FR-65 (features 4.1 to 4.12).

**Suggested delivery order** `[ASSUMPTION — for the epics workflow]`:

1. **Walking skeleton (UJ-1, UJ-2), FR-1–FR-4, FR-11–FR-20, FR-23–FR-40, FR-43–FR-46, FR-56–FR-58:**
   - account and Company profile;
   - Customers list and card + additional notes abot customer;
   - Jobs; item\catalog
   - Estimates with Versions, approve and reject;
   - Invoices;
   - Job Profit.

   The Trial (FR-5) is treated as always on.
2. **The thesis (UJ-3, UJ-6), FR-22, FR-59–FR-62:** Visits, Calendar and the Profit overview.
3. **Getting paid online (UJ-4, UJ-5), FR-21, FR-41, FR-42, FR-47–FR-50, FR-53–FR-55:** Payout account, online payment, Payments log, refunds and duplicates.
4. **Running the business (UJ-7), FR-5–FR-10, FR-63–FR-65:** Subscription, Read-only mode, Admin, support contact.

### 8.2 Out of scope for MVP

| Item | Status | Reason |
|---|---|---|
| Templates of saved Line items | Deferred | Copying is enough for now (T 47:21) |
| Good / better / best options | Deferred | Backlog; could be added during development if there's time (T 1:31:18, T 1:32:03) |
| Customer name or e-signature on approval | Deferred | "Too much for the first release" (T 21:33) |
| Reminders to book the next service | Deferred | Unknown frequency, could feel like spam (T 1:13:09) |
| Review requests | Deferred | Needs a third-party integration (T 1:14:12) |
| Filling in Estimates by voice | Deferred | A "future feature" (T 1:24:30) |
| Installable app (PWA) | Deferred; developers' option | T 1:41:20 |
| Sending by text message | Not needed | The client chose email (T 1:27:33); Customers without email aren't added (OQ-3). |
| Changing the account email | Out of MVP | Rarely used (M30 D8) |
| Reminders for unanswered Estimates and unpaid Invoices | Not in v1 | `[ASSUMPTION — OQ-26]` |
| Partial payments, bank transfers | Not in v1 | `[ASSUMPTION — OQ-27]` |
| Deposits, discounts | Rejected | Small jobs paid on completion (T 48:16, T 1:33:00) |
| Importing phone contacts | Rejected | Not possible from a web app (T 49:25) |
| License number on Documents | Rejected | Can't be verified (T 1:28:27); legal questions are owned by the client (T 57:09). OQ-29 closed. |
| Accounting or tax reports, data export | Rejected | T 29:34, T 1:42:34 |
| Offline mode, localisation, teams | Rejected | T 1:06:34, T 1:26:50, T 36:35 |
| Voice features such as reading aloud; a version for visually impaired users | Rejected | The Provider drives a car (TN Q-89) |
| PayPal | Rejected | TN Q-78 |

`[NOTE FOR PM]` FR-29 keeps each sent Version for integrity and as approval evidence. This is **not** the customer-facing negotiation history from the research; the Customer only ever sees the latest Version. If OQ-2 lands on "re-approve after extra work", Versions already support it.

## 9. Success metrics

**Primary**
- **SM-1: Paying Providers.** Accounts in Subscription state Active or Past due with at least one successful Subscription charge, counted monthly. **Target: 1,500 within 12 months of the production launch** (BR-15). Validates the product as a whole and FR-5 to FR-10.

**Secondary** `[ASSUMPTION — targets written by the AI agent, not set by the client]`
- **SM-2: Trial-to-paid conversion.** The share of Trials that become a Subscription within 30 days of sign-up. Target ≥ 15%. Validates FR-1 to FR-10.
- **SM-3: Time to first sent Estimate.** Median time from sign-up to the first Estimate sent. Target ≤ 15 minutes. Validates FR-2, FR-11, FR-17, FR-26 and FR-28.
- **SM-4: Jobs with cost data.** The share of Completed Jobs with at least one Expense. Target ≥ 50%. Validates FR-57 to FR-59.
- **SM-5: Profit drives retention (thesis test).** 90-day paid retention for Providers who opened the Profit overview at least twice in their first month, compared with those who didn't. Target: at least **10 percentage points higher**. Validates FR-58 and FR-59, and the thesis in §1.
- **SM-6: Estimate response rate.** The share of Sent Estimates approved or rejected within 7 days. Target ≥ 70%. Validates FR-28 to FR-32, and tests email-only delivery (OQ-3).
- **SM-7: Invoices paid online.** The share of Paid Invoices paid online by link, out of all Paid Invoices. No target yet: the first 3 months set the baseline (TN A-35). Validates FR-41 and FR-47 to FR-50.
- **SM-8: Time to payment.** Median time from Estimate sent to Invoice Paid, and from Invoice sent to Invoice Paid. No target yet: the first 3 months set the baseline (TN A-35). Validates the core flow from FR-28 to FR-48.

**Counter-metrics (do not optimise; act when they cross the alert level)**
- **SM-C1: Monthly churn of paying Providers.** Alert above 8% a month. Counterbalances SM-1, which could otherwise be reached through heavy trial volume.
- **SM-C3: Emails per Customer per Job.** Alert above 4. Counterbalances SM-6: more emails risk the spam folder.
- **SM-C4: Taps from Approved Estimate to sent Invoice.** Alert above 3 (NFR-17). Guards simplicity against feature growth.
- **SM-C5: Features per screen.** The number of actions and fields on each Provider screen, reviewed at every release. It should not grow; any increase needs a reason. Simplicity is the product's main promise (T 1:21:49; TN A-36).

## 10. Risks

1. **Demand isn't validated.** No real Provider has been interviewed (T 1:10:10). Free invoicing apps exist (T 1:19:13).
2. **Payment outside the app.** Today most jobs are paid in cash or by check (BR-7; T 27:03, T 48:16). If Customers keep paying that way, their Invoices stay unpaid in the app, and Profit counts them as Expected. Watch SM-8.
3. **Email only vs "as easy as texting".** The client's original bar was texting-level ease, but Documents are sent by email only (T 1:27:33). A Customer the Provider can't email isn't added to the app, so that work and its Profit aren't tracked (OQ-3).
4. **The differentiator is narrow.** Competitors already offer jobs and calendars, at higher prices. Our edge is profit per job, simplicity and a low price (OQ-6), and a competitor could add profit per job.
5. **Price unclear.** At $3 a month, 1,500 users bring in about $4,500 a month, against a build budget in the tens of thousands (OQ-6).
6. **US legal exposure.** License-number rules, accessibility claims, card-surcharge bans, privacy and deletion requests, and auto-renewal rules. All are owned by the client's legal department and not yet checked (NFR-23, addendum).

## 11. Open questions

**How to read the table:**
- **Type** says what the answer blocks:
  - **Data model** means architecture can't finish without it;
  - **Flow** means UX can't finish the affected screens;
  - **Config** means a setting or copy change;
  - **Later** means it can wait until after the MVP decisions.
- Design and architecture **can proceed on the `[ASSUMPTION]` defaults** while these are open.
- **Owner** is who answers. The BA asks the client.
- **Target:** Data model and Flow questions are due **before the UX spec is signed off** `[ASSUMPTION]`.

| ID | Question | Type | Owner | Affects | List # |
|---|---|---|---|---|---|
| OQ-1 | **Withdrawn: not applicable.** The app takes payment online by link; recording cash or check isn't in scope (T 27:03, T 48:16, T 57:49). | Data model | Client | FR-51, FR-52 | 1 |
| OQ-2 | When extra work is found after approval: edit and re-approve, a new Estimate, or add it to the Invoice? Should Estimates allow photos of the problem? | Flow | Client | FR-34 to FR-37 | 4 |
| OQ-3 | **Closed:** Estimates and Invoices are emailed (T 1:27:33, T 1:32:28, M30 00:03:33); Customer email is required and Customers without email aren't added (team decision); an On-site contact field holds whoever meets the Provider on site (M12 slides 5–6, D7; this replaces the earlier rule that such a person goes into the Private notes, T 1:10:10). | Flow | Client | FR-11, FR-28, FR-41 | 7 |
| OQ-4 | Is a Job created first, or with the Document? Can an Invoice exist without an Estimate? At most one Estimate and one Invoice per Job? | Data model | Client | FR-19, FR-38, Glossary | 3 |
| OQ-5 | Profit: invoiced or paid amount? Before or after tax? Are Payment fees included? Track Expenses not tied to a Job? Which periods? | Data model | Client | FR-57 to FR-59 | 5 |
| OQ-6 | What is the final price and billing period? | Config | Client | BR-3, FR-6 | 6 |
| OQ-7 | Does the Trial need a card? | Flow | Client | FR-5 | 6 |
| OQ-8 | Each Provider has their own Payout account, connected at any time: confirm. Who covers chargebacks? Without cash or check recording, an Invoice paid directly ("Pay {business name} directly") is never Paid in the app: is that acceptable, or should Invoices be sent only with online payment? | Flow | Client + Team | FR-41, FR-50 | 2 |
| OQ-9 | Confirm Draft, Sent, Cancelled and Void, and the Job status Cancelled. Do Estimates expire (for example after 30 days)? Is an Overdue status needed for Invoices? | Data model | Client | §6.2 | 13 |
| OQ-10 | Are repeating Visits needed for regular Customers (weekly mowing, quarterly filters)? | Flow | Client | FR-22 | 9 |
| OQ-11 | Who handles complaints? Is an Admin screen needed in the MVP, or will a script with an audit log do? | Flow | Client | FR-63, FR-64 | 11 |
| OQ-12 | Is "2 years" a minimum retention or a visible window in lists? How long is data kept after Read-only mode starts? Do links keep working in Read-only mode? | Later | Client | FR-9, NFR-19 | 12 |
| OQ-13 | Notification channel. The client left the channel to the team (T 1:01:54); in-app plus email was written by the AI agent while drafting the documents. Confirm with the developers. | Config | Team | FR-56 | 7 |
| OQ-14 | **Closed:** email and password only (M30 D12). | Flow | Client + Team | FR-1 | — |
| OQ-15 | Should Expenses have receipt photos or categories? The client mentioned receipts (T 16:35) but didn't decide. | Later | Client | FR-57 | — |
| OQ-16 | Which browsers and phones must be supported? | Config | Team | NFR-3 | — |
| OQ-17 | **Closed:** USD only, derived from the client's answer (T 13:20, T 28:52); US formats a team decision. | Config | Client | NFR-6 | — |
| OQ-18 | Should Customer links expire, for example becoming read-only 90 days after Paid? | Later | Team + Legal | NFR-9 | — |
| OQ-19 | What is the support channel for Providers? *Closed part:* 99.5% uptime is a team decision. | Later | Client | NFR-15, FR-63 | — |
| OQ-20 | **Closed:** full WCAG compliance is not required; only an enlarged text size (M30 D9). | Later | Legal | NFR-18 | — |
| OQ-21 | **Closed:** tax added on top; each Line item taxable or not, one rate; same on Estimates; rate changeable per Document (TAX-1–TAX-4). No "deducted" option (team decision). | Data model | Client | FR-3, FR-27, BR-12 | 8 |
| OQ-22 | What must an Invoice show: number format, due date or payment terms, notes? | Config | Client | FR-40 | 10 |
| OQ-23 | **Closed:** product name HandyMate, agreed with the client on 2026-11-18; stack and hosting are chosen by the developers. | Later | Client + Team | — | — |
| OQ-24 | **Withdrawn: not applicable.** The Provider sets each Catalog item's price (T 41:04, T 42:33); parts costs are Expenses (FR-57). | Data model | Client | FR-16, FR-58 | — |
| OQ-25 | May Providers pass Payment fees to the Customer? Some states ban surcharges. | Later | Client + Legal | BR-5 | — |
| OQ-26 | Should there be reminders for unanswered Estimates and unpaid Invoices? | Later | Client | FR-28, FR-41 | — |
| OQ-27 | Partial payments, and bank transfers (which can fail days later)? | Later | Client | FR-47, BR-9 | — |
| OQ-28 | **Withdrawn: not applicable.** The client's "don't delete" is about the system keeping documents for 2 years (T 50:55–51:40), not about deletion by the Provider. Privacy requests are for the client's legal department (NFR-23, T 57:09). | Later | Legal | NFR-19 | — |
| OQ-29 | **Closed:** no license number on Documents, licenses aren't verified; legal questions are owned by the client (T 1:28:27, T 55:43, T 57:09). | Later | Legal | FR-3 | — |
| OQ-30 | Job statuses: keep Created, Scheduled, In progress, Completed, or use Joist-style Active / Complete instead? (TN OQ-08 point 6) | Data model | Client | FR-20, FR-21, FR-59, §6.2 | — |
| OQ-31 | Can a Visit exist without a Job, for example a first Estimate visit? (TN OQ-08 point 5) | Data model | Client | FR-22, FR-60 to FR-62 | — |
| OQ-32 | Are Expenses linked to the Invoice instead of the Job, as in Joist? (TN OQ-08 point 7) | Data model | Client | FR-57 to FR-59 | — |
| OQ-33 | Should the app ask the Provider "Is the Job completed?", for example after a Visit? (TN OQ-16) | Flow | Client | FR-20, FR-21 | — |
| OQ-34 | Can the Provider add a Visit to their phone's calendar? (TN OQ-15) | Flow | Client | FR-22 | — |
| OQ-35 | Does an Estimate have a validity period ("valid until") and a notes field? (TN OQ-13; expiry behaviour is in OQ-9) | Flow | Client | FR-26, FR-28, FR-30 | — |
| OQ-36 | Does the Provider preview the Estimate "through the Customer's eyes" before sending? (TN OQ-14) | Flow | Client | FR-28 | — |
| OQ-37 | Should new or Trial accounts have limits against abuse beyond a verified email, for example a daily limit on sent Invoices, or do we rely only on blocking after a complaint? (TN OQ-37) | Flow | Client | FR-1, FR-63, NFR-25 | — |
| OQ-38 | Does the Customer card show the history of Estimates, Invoices and Payments? Can the Provider call or message the Customer from the card? (TN OQ-17) | Flow | Client | FR-11 | — |
| OQ-39 | When the Provider adds a new Line item to a Document, is it taxable or not taxable by default? | Flow | Client | FR-27 | — |
| OQ-40 | Who owns the accounts for hosting, the domain and the email service: the client's company, or the team until launch? | Later | Client | NFR-23 | — |
| OQ-41 | **Closed:** the logo limit is 1 MB (M12 D8). | Data model | Client | FR-3 | — |
| OQ-42 | What can the Provider delete himself: unsent draft Estimates and Invoices; sent Estimates and Invoices; a Customer card with sent Documents or Payments; a Job with sent Documents or Payments? The client said only that the system doesn't delete documents for 2 years (T 51:40). *Answered part:* a Customer with sent Documents is archived, not deleted (M12 D6). | Data model | Client | FR-15, FR-25, FR-36, FR-45 | — |
| OQ-43 | When is the dark theme delivered, and what does it cover? The client asked that the app follow the phone's light or dark setting (M12 D9); the team proposes the scope and timing. | Later | Team | DESIGN.md, EXPERIENCE.md | — |

## 12. Assumptions index

Every inline `[ASSUMPTION]`, for confirmation by the owner named in §11:

| Where | Assumption |
|---|---|
| §1 thesis | Providers will pay for profit plus simplicity |
| FR-1 | Email verification before the first send; reset link expires after 60 minutes |
| FR-2 | Onboarding asks only for name and phone |
| FR-5, FR-6 | No card for the Trial; countdown from day 11; subscribing during the Trial doesn't shorten it |
| FR-7, FR-8, BR-18, §6.2 Subscription | Cancel in 3 taps, effective at end of period; 7-day grace period; Subscription states |
| FR-9 | Read-only Providers can subscribe and change password and billing; Customer links keep working |
| FR-13, NFR-11 | Private notes never appear on Customer-facing output |
| FR-25 | Delete rules for Jobs (OQ-42) |
| FR-19, Glossary "Job" | Automatic Job creation and the "Add to open Job?" prompt; at most one Estimate and one Invoice per Job |
| FR-20, §6.2 Job | Cancelled Job status |
| FR-22 | Overlapping Visits allowed with a warning |
| FR-23 | Side-by-side comparison with Added, Removed and Changed |
| FR-27, BR-13 | Amount limits and rounding |
| FR-24 | Job list rows show the amount (Invoice total, else Estimate total) |
| FR-56 | Push notifications when the app is on the home screen |
| FR-65 | Support email on Customer links and emails |
| NFR-24 | 1,500 paying Providers used as the load target |
| SM-7, SM-8 | Online-payment share and time-to-payment metrics; baseline before targets |
| SM-C5 | Features per screen should not grow |
| FR-29 | Version snapshot; superseded-link message; Provider can view old Versions |
| FR-31 | Rejection comment required, up to 1,000 characters |
| FR-33, FR-35, §6.2 Estimate | Withdraw and Cancel; Draft, Sent and Cancelled statuses |
| FR-38 | An Invoice can be created without an Estimate |
| FR-39 | Up to 10 Photos per Invoice |
| FR-40 | Numbering E-0001 and I-0001; "Due on receipt" |
| FR-41, FR-50, Glossary "Payout account" | Own Payout account, optional; Invoice sent without pay online when not connected |
| FR-42, FR-43, FR-46, §6.2 Invoice | Edit returns a Sent Invoice to Draft; Void; Paid locked; Invoice statuses |
| FR-47, BR-9 | Cards and wallets only; no partial payments or bank transfers |
| FR-53, FR-54 | Refund and dispute flags; duplicate-payment flag |
| FR-56 | In-app plus email Notifications (OQ-13) |
| FR-57 | No receipt photos, categories or general Expenses in v1 |
| FR-58, FR-59, Glossary "Profit" | Profit formula including Payment fees; "Expected" label; "Costs so far"; Monday-to-Sunday weeks; attribution by completion date; costs on unbilled Jobs |
| FR-63, FR-64, Glossary "Admin", §6.3 | Block side effects; unblock and search; separate sign-in with two-factor authentication; audit log; Admin can't see Private notes or Profit |
| BR-5 | Fee pass-through not offered in v1 |
| BR-16 | Budget currency is USD |
| NFR-1 | 360 px minimum width |
| NFR-3 | Browser list |
| NFR-6 | UTC storage |
| NFR-7, NFR-8 | Account security and data isolation baseline |
| NFR-9, NFR-10 | Customer-link and payment security |
| NFR-12 | Private Photo storage and metadata stripping |
| NFR-13, NFR-14 | Performance targets; 2 MB Photo compression |
| NFR-16 | "Couldn't save" message |
| NFR-17 | 3-tap target |
| NFR-18 | Zoom, large-text and tap-target rules |
| NFR-19 | "At least" 2 years |
| NFR-20 | Email timing and sender |
| NFR-21 | Concurrency check |
| FR-20, FR-24, FR-26, FR-37, FR-48, FR-61 | Completion date recorded and cleared; Completed and Cancelled Jobs hidden by default; where a copied Estimate goes; superseded-by-Invoice message; "Paid on" link state; greyed-out Visits |
| §8.1 | Delivery order |
| §11 | Due before the UX spec is signed off |
| UJ-2, §8.2 | No reminders for unanswered Estimates |
| SM-2 to SM-6 | Secondary metric targets |
