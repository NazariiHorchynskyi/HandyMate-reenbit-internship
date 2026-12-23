---
title: 'PRD: HandyMate'
status: draft
created: '2026-10-27'
updated: '2026-12-22'
version: 15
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
  - '_bmad-output/planning-artifacts/stories/Navigation_User_Story_2026.12.01.md' # Story 1.6 Navigation, 1 Dec 2026
  - '_bmad-output/planning-artifacts/stories/Epic4_Estimates_User_Stories_2026.11.30.md' # Epic 4 user stories, approved 1 Dec 2026; cited as "E4S 4.n"
  - '_bmad-output/planning-artifacts/Updated error messages_2026.11.13.md' # QA findings on Story 1.2; cited as "EM13 §n"
  - '_bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md' # Stories 2.4–2.5 approved by the client 2026-11-19 (PDF My Items_2026.11.19.pdf); cited as "MI19 2.x §n"; its "Note for Estimates and Invoices" is cited as "MI19 Note"
  - '_bmad-output/planning-artifacts/MVP Scope_2026.11.20.md' # MVP Scope v1.1, agreed with the client on 20 Nov 2026; cited as "MVP Scope v1.1 <feature or section>"
  - '_bmad-output/planning-artifacts/Meeting with client_MVP_2026.11.21.md' # 20 Nov 2026 client meeting transcript; cited as "M20 mm:ss"
  - '_bmad-output/planning-artifacts/#6_Client Meeting Pres_2026.12.04.pdf' # Invoices slides approved on 4 Dec 2026; cited as "client meeting #4, 4 Dec 2026, slide n"
  - '_bmad-output/planning-artifacts/#6_Client Meeting Notes_2026.12.04.md' # 4 Dec 2026 client meeting transcript
  - '_bmad-output/planning-artifacts/stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md' # Epic 6 user stories, 11 Dec 2026, from the plan reviewed with the client on 10 Dec 2026; cited as "Epic 6 stories, 11 Dec 2026"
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
- Features (§4) hold functional requirements with **stable global IDs, FR-1 to FR-68**. The IDs were renumbered once, in version 2, after validation. From then on they don't change; new requirements get new numbers.
- Cross-cutting non-functional requirements are in §5. Business rules with the client's numbers, status tables and permissions are in §6.
- **"T 13:20"** is a timestamp in the call transcript. It marks something the client said.
- **"TN Q-27"** is a client answer as recorded by the module-4 team (question Q-27 in its Organized notes, cited in [its PRD](../../tnovik-module-4/PRD.md)). Version 3 added these.
- **"M05 D3"**, **"M05 slide 7"** and **"M05 00:23:04"** come from the 5 Nov 2026 client meeting: a decision in `#2_Decisions_meeting_2026.11.05.md`, a slide in `#2_Client Meeting_2026.11.05.pdf` (the client accepted the field rules on slides 7–11, M05 D7), or a transcript timestamp in `#2_Client meeting notes_2026.11.05.md`. Version 5 added these.
- **"M12 D4"**, **"M12 slide 6"** and **"M12 00:15:44"** come from the 12 Nov 2026 client meeting: a decision in `#3_Decisions_meeting_2026.11.12.md`, a slide in `#3_Client Meeting Pres_2026.11.12.pdf` (the client accepted the Customer slides 5–7, M12 D7), or a transcript timestamp in `#3_Client Meeting Notes_2026.11.12.md`. **"EM13 §1"** is a section of `Updated error messages_2026.11.13.md`. Version 7 added these.
- **"M20 7:13"** is a timestamp in the 20 Nov 2026 client meeting transcript (`Meeting with client_MVP_2026.11.21.md`). **"MVP Scope v1.1 Job card"** is a feature row or section of MVP Scope v1.1 (`MVP Scope_2026.11.20.md`), agreed with the client on 20 Nov 2026. **"MI19 Note"** is the "Note for Estimates and Invoices" in `My Items_Stories_2026.11.19.md`. Version 9 added these.
- **"(client decision, 24 Nov 2026)"** is a decision the client made on 24 Nov 2026: the Customer's phone isn't required, a Job has up to 5 Visits, and the Estimates and Invoices button is removed from the Jobs screen. **"(BA decision, 24 Nov 2026)"** is a rule from the Jobs stories agreed on 24 Nov 2026 (Epic 3), including sentence case for UI texts on the Provider's screens. Version 10 added these.
- **"(client meeting #4, 4 Dec 2026, slide 6)"** is a slide of the Invoices presentation the client approved on 4 Dec 2026 (`#6_Client Meeting Pres_2026.12.04.pdf`). **"(BA decision, 7 Dec 2026)"** is a detail of the Invoice and Estimate rules agreed on 7 Dec 2026 after that meeting. Version 12 added these.
- **"(Epic 6 stories, 11 Dec 2026)"** is a rule of the Epic 6 user stories (Expenses, Job Profit and notifications), written from the plan reviewed with the client on 10 Dec 2026 and the BA decisions of 9–11 Dec 2026 (`stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md`). **"(client remark, 10 Dec 2026)"** is the client's comment on that plan: the Profit comes from the Invoice only. Version 13 added these.
- **"(BUG-029, agreed with the client, 17 Dec 2026)"** is the consistency check of the create buttons, agreed with the client on 17 Dec 2026 (`Add and New buttons_Consistency check_2026.12.17.pdf`): a create button is "Add …" and the form it opens is "New …". **"(BUG-030, BA decision, 17 Dec 2026)"** is the BA decision on the consistency check between screens (`Consistency between screens_2026.12.17.pdf`). Version 15 added these.
- **Release 2** marks a feature that MVP Scope v1.1 postpones; **Out of the MVP** marks a feature that MVP Scope v1.1 leaves out. Both keep their FR IDs. **`[OPEN — OQ-n]`** marks a point where MVP Scope v1.1 changed the requirement but the details are still open in §11.
- **`[ASSUMPTION]`** marks a default written by the AI agent while drafting the documents; the client did **not** state it. Design can proceed on it, but the client or the named owner must confirm it. Every tag is indexed in §12.
- **`[OQ-n]`** links to an open question in §11. "List #n" is its number in the team's [open-questions.md](open-questions.md).
- Technical and US-legal context that isn't a requirement lives in [addendum.md](addendum.md).

## 1. Vision

Solo service providers (handymen, gardeners, cleaners, HVAC technicians, plumbers) run their business from their phone's contacts, their memory and a notepad in the van. Almost all their jobs (the client said 99.9%) are paid in cash or by check on completion, and they rarely know whether a job made money (T 16:35, T 27:03, T 48:16).

This product gives them one simple, phone-first place for the paperwork the client listed (T 1:14:48, T 1:44:12):
- customers and a price catalog;
- Estimates the customer approves from a link;
- Invoices (before-and-after photos are out of the MVP, MVP Scope v1.1 Invoice card);
- payment by link (T 57:49, T 58:30): in the MVP a simulated Payment page, with real card payments in Release 2; the Provider can also mark a cash payment (MVP Scope v1.1 Getting paid (simulated), Invoice status, Postponed Functionality);
- **the profit of every Job after expenses.** The client calls this "revenue per job".

**The thesis.** Invoice Simple shows that fast, simple invoicing appeals to solo providers (T 0:04). It doesn't calculate profit, though (T 20:32), and doesn't follow how a service job actually runs: estimate, visit, invoice, expenses. Platforms like Housecall Pro do follow it, but they're too complex for one person (T 0:04) and too big for their business (T 1:19:13). We bet that **profit per job, combined with simplicity, at a low price** is worth paying for, for someone around 60 who isn't comfortable with technology (T 1:21:49). That they will pay is the bet itself, and it's unvalidated `[ASSUMPTION]` (risk 1).

**Design principle.** Every interaction a Customer has should feel *as easy as replying to a text*: one link, one tap, no login (client brief). Every action the Provider takes should need as few steps as possible (T 1:21:49).

**Market.** The whole USA from launch, not one state, with nationwide advertising (T 13:20).

**Success.** The client is building this as a separate subscription business (T 15:26) and judges it by one number: **1,500 paying users within 12 months of the production launch** (T 30:55, T 34:44, T 35:09).

**MVP.** From a phone, a solo Provider takes one Job from Estimate to payment and sees that Job's profit; the Customer only ever gets a link. The main flow is Customer → Estimate → Approved by link → Invoice → Paid → Expenses → Profit. The MVP runs as a free pilot with real Providers from early January 2027; charging for the app comes in Release 2 (MVP Scope v1.1 The goal, MVP Approach).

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

*UJ-7 is Release 2 (MVP Scope v1.1 Postponed Functionality).*

**UJ-1. Frank sets up and shares his first Estimate before leaving the driveway.**
- **Persona and context:** Frank, 58, a solo HVAC technician with one van, his customers in his phone's contacts. He has just inspected Linda's AC and found a cracked filter housing.
- **Entry state:** not registered, phone browser, next to his van.
- **Path:**
  1. Signs up and confirms his email (FR-1). Whether a Trial starts here is open `[OPEN — OQ-55]`.
  2. Enters his business name and phone; skips the logo. His time zone is detected and his tax rate is left at 0% (FR-2, FR-3).
  3. Taps **Add job**, opens Choose customer and taps **Add customer**. On the Customer form he adds Linda: name, email, home address and phone; she is saved to Customers at once, and her address fills in the Job's Address (FR-11, FR-18; BA decision, 24 Nov 2026). He types a short description of the work and adds a Visit (FR-18, FR-22, FR-68; MVP Scope v1.1 Job card; M20 1:57).
  4. On the Job, starts an Estimate. Linda's name, address and phone come from the Job (FR-26). He types "Filter housing" at $90 and "Labor" at $90, with "Save to My Items" ticked (FR-17, FR-27). With a Taxable item and the tax rate at 0%, **Save** shows the pop-up "Set up tax rate" with **Go to Settings** (E4S 4.3; OQ-47 closed).
  5. Taps **Generate link** and **Copy**, and pastes the link into a text message to Linda (FR-28; MVP Scope v1.1 Send an estimate; M20 7:13); the app shows the toast "Link copied." (E4S 4.6; OQ-62 answered for this control on 2026-12-07).
- **Climax:** Linda has the link to Estimate E-0001, $180.00. The Estimate stays **Pending**: there's no Sent status in the MVP (MVP Scope v1.1 Postponed Functionality; BA decision, 22 Dec 2026; was: Draft).
- **Resolution:** Linda's Job is **Active** and holds the Estimate (FR-20).
- **Edge case:** Linda doesn't open the link within 7 days, and it stops working (FR-28). She sees "This link has expired."; Frank taps **Generate link** on the Estimate, and the same link works for another 7 days (FR-28; BA decision, 7 Dec 2026).

**UJ-2. Linda pushes back on price, and Frank revises.**
- **Persona and context:** Linda, a homeowner who handles repairs on her laptop.
- **Entry state:** Linda has Frank's text message with the link, opened on her laptop. Frank is signed in on his phone.
- **Path:**
  1. Opens the link and sees Frank's Estimate with his business name, phone and address, with no login (FR-30) `[OPEN — OQ-57]`.
  2. Taps **Reject**, writes "Can you do $150?" and confirms with a second tap (FR-31).
  3. Frank gets an email with her comment (FR-32, FR-56). He opens the Rejected Estimate, taps **Revise**, lowers the labor to $60 and saves: it is Pending again, and the same link shows the new version, which he sends to Linda again (FR-34; E4S 4.11; MVP Scope v1.1 Revise and resend; M20 7:13).
  4. Linda's link is the same one, and it shows the latest version (FR-29; OQ-48 closed; BA decision, 22 Dec 2026; was: what Linda's first link shows now is open). She opens it again and taps **Approve**, then confirms (FR-31).
- **Climax:** Frank gets an email that Linda approved Estimate E-0001, $150.00 (FR-32, FR-56; MVP Scope v1.1 Email notifications), and the app creates a Pending Invoice on the Job with the same Line items (FR-37).
- **Resolution:** the Estimate is Approved (MVP Scope v1.1 Estimate status). Frank calls Linda and agrees Thursday 8–12 outside the app (T 1:01:54).
- **Edge case:** Linda never responds. The Estimate stays as it was, and no reminder goes out in v1 `[ASSUMPTION — OQ-26]`. Frank can call her.

**UJ-3. Frank schedules the work and finds it on Home.**
- **Persona and context:** Frank, after his call with Linda.
- **Entry state:** signed in, on Linda's Job.
- **Path:**
  1. Taps **Add visit** and adds a Visit for Thursday, 8:00 AM–12:00 PM, with the purpose (FR-22; MVP Scope v1.1 Job card; M20 1:57). The Visit uses the Job's address (BA decision, 24 Nov 2026). The Job stays **Active** (FR-20).
  2. On Thursday morning he opens the app. **Home** lists Linda's Visit among the Visits for the next 3 days (FR-66; MVP Scope v1.1 Main page; M20 20:03).
  3. Taps the Visit to open the Job, and "‹ Home" takes him back (FR-62; BA decision, 30 Nov 2026).
- **Climax:** his day is planned without the notepad. The month calendar is Release 2 (FR-60 to FR-62; MVP Scope v1.1 Postponed Functionality).

**UJ-4. Frank invoices from the driveway, and Linda pays from her sofa.**
- **Persona and context:** Frank has finished the repair. Photos on the Invoice are out of the MVP (FR-39), and he needs no Payout account: the Payment page is simulated (FR-47, FR-50).
- **Entry state:** signed in, on Linda's Job, Active.
- **Path:**
  1. On the Job, opens the Pending Invoice the app created when Linda approved. Its Line items and tax come from the Estimate (FR-37).
  2. Taps **Generate link** and **Copy link**, and sends the link to Linda (FR-41; MVP Scope v1.1 Send an invoice). The tap count for this step is open `[OPEN — OQ-63]`.
  3. Linda opens the link and taps **Pay $150.00**, then **Pay** on the Payment page (FR-47; MVP Scope v1.1 Customer pays the invoice). A receipt from the Payment gateway is Release 2 (FR-49).
- **Climax:** the Invoice turns **Paid** and the Job turns **Completed** (FR-48, FR-21). Frank gets an email that Linda paid Invoice I-0001, $150.00 (FR-56; MVP Scope v1.1 Email notifications).
- **Resolution:** Linda's link now shows "✓ You paid this invoice on 11/05/2026." with no buttons (FR-48).
- **Edge case:** during the repair Frank finds a corroded pipe. He calls Linda, texts her photos from his phone, and doesn't continue without her approval (T 24:37; TN Q-12, Q-50). How that approval happens and how the extra work shows on the Invoice is OQ-2; the Approved Estimate can't be edited: the extra work goes into the Invoice, which can be edited (E4S 4.8; OQ-45 closed on 1 Dec 2026; was: whether he can edit the Approved Estimate is open). Copying an Estimate is out of the MVP (FR-26).

**UJ-5. Rosa invoices a regular Customer, who pays by link.**
- **Persona and context:** Rosa, 61, a solo lawn-care operator. Mr. Doyle, 74, has his lawn mowed every two weeks.
- **Entry state:** signed in.
- **Path:**
  1. Taps **Add job**, picks Mr. Doyle from her Customers, types the description, adds a Visit and saves the Job (FR-18, FR-22, FR-68).
  2. On the Job, starts an Invoice without an Estimate (FR-38). Picks "Mowing, $45" from My Items, saves the Invoice, which is Pending, taps **Generate link** and **Copy link**, and sends the link to Mr. Doyle (FR-41).
  3. Mr. Doyle opens the link, taps **Pay $45.00**, then **Pay** on the Payment page (FR-47, FR-48; T 57:49).
- **Climax:** the Invoice is Paid, the Job is Completed, and the $45 counts in the Job's Profit (FR-21, FR-58). The Invoice shows a "Paid MM/DD/YYYY" row (FR-48).
- **Edge case:** Mr. Doyle pays Rosa in cash, or by check, instead. She opens the Invoice, taps **Paid in cash** and then **Yes, paid** in the pop-up; it becomes Paid with "Paid in cash MM/DD/YYYY", and the Job Completed (FR-51; MVP Scope v1.1 Invoice status, Job status; client meeting #4, 4 Dec 2026, slide 10).
- **Edge case:** a week later Mr. Doyle still hasn't paid, and the link has stopped working after 7 days (FR-41). Mr. Doyle sees "This link has expired."; Rosa taps **Generate link** on the Invoice, and the same link works for another 7 days (FR-41; BA decision, 7 Dec 2026).

**UJ-6. Friday evening: did Linda's Job make money?**
- **Persona and context:** Frank, on the sofa on Friday, phone in hand (T 36:35).
- **Entry state:** signed in.
- **Path:**
  1. During the week he logged Expenses on Linda's Job, each an Expense name and an amount: the part ($38) and fuel ($12) (FR-57; MVP Scope v1.1 Expenses on job).
  2. He opens Linda's Job: Invoice (before tax) $150.00, Expenses $50.00, **Profit $100.00**. Profit is the Invoice total before tax minus Expenses, with no Payment fee and no "Expected" label (FR-58; MVP Scope v1.1 Job profit; M20 11:33).
  3. The Profit overview for this week and this month is out of the MVP (FR-59).
- **Climax:** he opens his gutter-cleaning Job and sees it made $8.
- **Resolution:** he raises the "Gutter cleaning" price in My Items (FR-16).
- **Edge case:** a Job where he spent $22.00 on fuel for an Estimate visit, and the Estimate was rejected, has no Invoice. The Profit isn't calculated; the Job shows "The profit shows once this job has an invoice." (FR-58; client remark, 10 Dec 2026). If he cancels that Job, it shows "Profit isn't counted for a canceled job." (Epic 6 stories, 11 Dec 2026).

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
- **Customer card** — The Provider's record of one Customer: name and email (required), phone numbers (not required; client decision, 24 Nov 2026), Addresses, and Private notes.
- **Address** — A place linked to a Customer card. A Customer can have several (T 1:10:10).
- **Private note** — Free text on a Customer card, visible only to the Provider.
- **Company profile** — The Provider's business details printed on Documents, plus account settings: tax settings and time zone.
- **Catalog** — The Provider's single list of Catalog items (T 41:04). In the app it is called My Items (MI19 2.4).
- **Catalog item** — A reusable service or material with an Item name, a Unit price, a Type (Service / Material) and a Tax status (MI19 2.4 §1).
- **Line item** — One row on a Document: description, quantity, unit price, amount, and a taxable / not taxable mark (TAX-2). It may come from a Catalog item.
- **Tax settings** — The Provider's tax name and rate, which pre-fill every new Document (TN Q-27). Tax is added on top of prices (TAX-1).
- **Document** — An Estimate or an Invoice.
- **Version** — An unchanged snapshot of a Document taken each time it's sent. It includes the Line items, tax, totals, Company profile, and the Customer's name, email and Address. In the MVP there are no separate Versions: there's no Send, the Document is edited directly and one link always shows the latest version; keeping Versions is out of the MVP scope (OQ-48 closed; BA decision, 22 Dec 2026; was: what creates a Version is open).
- **Estimate** — A priced proposal sent before the work. One price option (T 1:32:28). Belongs to exactly one Job.
- **Invoice** — A request for payment after the work. Belongs to exactly one Job. Photos are out of the MVP (MVP Scope v1.1 Invoice card).
- **Job** — The central record of one piece of work for one Customer (T 1:57:01). It is created with **Add job** and links Visits, one Estimate, one Invoice and Expenses (MVP Scope v1.1 Job card, Job actions; M20 1:57). It has a description, an optional address and 1 to 5 Visits, and its status is Active, Completed or Canceled (client decision, 24 Nov 2026; BA decision, 24 Nov 2026).
- **Visit** — A scheduled trip on a Job: a date, a time window (start and end time) and a purpose (MVP Scope v1.1 Job card; M20 1:57). A Visit uses the Job's address and has no address of its own. A Job has at least 1 and up to 5 Visits (client decision, 24 Nov 2026; BA decision, 24 Nov 2026).
- **Expense** — A cost the Provider paid for a Job, for example a part, filter or fuel (T 1:16:52): an Expense name and an amount (MVP Scope v1.1 Expenses on job; Epic 6 stories, 11 Dec 2026)
- **Photo** — An image on an Invoice, labelled Before or After. Out of the MVP (MVP Scope v1.1 Invoice card).
- **Customer link** — A unique, unguessable URL that the Provider generates, copies and shares outside the app, bound to one Version of one Document; it works for 7 days (MVP Scope v1.1 Send an estimate, Non-functional requirements; M20 7:13).
- **Payment** — Payment of an Invoice: by the Customer on the simulated Payment page, or recorded by the Provider as cash (MVP Scope v1.1 Getting paid (simulated), Invoice status). Real card payment through the Payment gateway (T 57:49, T 1:38:39) is Release 2.
- **Payment page** — A simulated page opened from **Pay {total}** on the Invoice's Customer link, with **Pay** and **Cancel**; no real money and no payment provider (MVP Scope v1.1 Getting paid (simulated)).
- **Payment gateway** — The third-party service that takes online payments, pays the Provider and sends receipts (T 58:21). Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Payout account** — The Provider's own account at the Payment gateway, where online Payments are paid out `[ASSUMPTION — OQ-8]`. Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Payment fee** — The fee the Payment gateway charges on an online Payment, paid by the Provider (T 1:09:19). Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Profit** — For a Job: the Invoice total before tax minus all the Job's Expenses (MVP Scope v1.1 Job profit; M20 11:33). It comes from the Invoice only, never from the Estimate, and a Canceled Job has none (client remark, 10 Dec 2026; Epic 6 stories, 11 Dec 2026). The client calls it "revenue per job" (T 1:14:48).
- **Notification** — A message to the Provider about a Customer's action, sent by email and shown in the app's Notifications list, opened from the bell (MVP Scope v1.1 Email notifications, In-app notifications; Epic 6 stories, 11 Dec 2026).
- **Home** — The first screen after opening the app: scheduled Visits for today, tomorrow and the day after tomorrow, in the Provider's time zone (MVP Scope v1.1 Main page; BA decision, 30 Nov 2026).
- **Subscription** — The Provider's paid access to the product: one plan. Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Trial** — The first 14 days after sign-up, with full access (T 35:17). `[OPEN — OQ-55]`
- **Read-only mode** — The account state when there's no active Trial or Subscription: everything can be viewed, nothing can be created or edited (T 52:45). Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Admin** — A member of the client's staff who can block Provider accounts `[ASSUMPTION — OQ-11]`. Release 2 (MVP Scope v1.1 Postponed Functionality).

## 4. Features

### 4.1 Account, onboarding and Company profile

**Description:** a Provider signs up on their phone, enters the minimum Company profile, and can send a first Estimate in the same session. The Company profile is printed on every Document (T 1:28:27, T 1:44:12). Realises UJ-1.

#### FR-1: Sign up and sign in
A Provider can create an account with an email address and password, verify the email, sign in, sign out, reset a forgotten password and change their password. Sign-in is by email and password only, with no Google, Apple or phone code (M30 D12). Realises UJ-1.
- The password must be at least 8 characters, with at least one capital letter and one digit. Special characters are allowed but not required (M30 D2). At most 128 characters: a longer password isn't cut off while typing, and "This is too long. Please shorten it." shows under the field, on Sign up, the new password after a reset and Change password (BA decision, 21 Dec 2026, as built, developers' answer).
- The email confirmation link expires within 5 to 60 minutes; the developers set the exact value (M30 D5).
- On sign-up and on password reset the password is entered twice (Confirm password); if the entries differ: "Passwords don't match." (M12 D1, D2; the same text as on Change password, M05 slide 11).
- A password reset link expires after 60 minutes. Password reset is in the guaranteed week 1 scope (M30 D3). If an account exists for the entered email, the "Check your email" screen opens and the reset email is sent; if not, only "We couldn't find an account with that email." and a **Create an account** link are shown, and no email is sent (M12 D4).
- Sign in: if no account exists for the email, "We couldn't find an account with that email." and the password isn't checked; if the account exists but the password is wrong, "Email or password is incorrect.", without saying which part is wrong (M12 D3, D4; NFR-26).
- Sign-up with an email that already has an account: "We couldn't create an account. If this is your email, sign in or reset your password." (EM13 §2).
- Sign out ends the session on this device and in all its browser tabs; other devices stay signed in; all refresh tokens of this sign-in are revoked (M20 1:17–1:40). After a password change or reset, all other devices are signed out immediately (MVP Scope v1.1 Sign in, sign out and staying signed in; M20 0:51–1:09). After a reset, the Provider is signed in on this device, the email is marked verified and a "password changed" email is sent (M12 slide 2). The same "Your password was changed" email is also sent after a change under More › Account (agreed with the client; OQ-58 closed on 21 Dec 2026).
- Every password field has a show/hide toggle (M05 D6).
- To change the password, the Provider enters the current password, the new password and the new password again. The new password must be different from the current one. After the change the Provider stays signed in on this device (M05 slide 11).
- Until the account email is verified, the banner "Confirm your email to send documents." is shown, but it blocks nothing: Documents are shared by link (FR-28), and links can be generated (BA decision, 21 Dec 2026; OQ-56 closed; was: a Document can't be sent until the account email is verified).
- **Out of scope:** changing the account email (M30 D8); Release 2 (MVP Scope v1.1 Postponed Functionality).

#### FR-2: Minimal onboarding
After sign-up, the Provider is asked only for a **business or brand name** and **at least one current phone number**. Everything else can be added later `[ASSUMPTION about the onboarding order]`. Both are required: the phone (T 1:28:27, T 1:44:12) and the business name, which is shown in the Document header (BA decision, 21 Dec 2026; was: only the phone is required). Realises UJ-1.
- A missing business name or phone blocks nothing; there is no "Add your phone number to send" (BA decision, 21 Dec 2026; OQ-56 closed; was: no Document can be sent until both are filled in).
- Onboarding can be skipped; the business name and phone can be filled in later in the Company profile (M30 D7).

#### FR-3: Edit the Company profile and settings
A Provider can edit:
- business or brand name, required: the company name or the Provider's own name, up to 30 characters: Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (M05 slides 7–8);
- one or two phone numbers, at least one required. The phone rule is the same for the whole app (FR-11 and the On-site contact too): a US number of 10 digits whose area code and exchange (the 3 digits after it) start with 2–9; spaces, ( ) - . and a leading +1 or 1 are removed; a wrong number shows "Enter a valid US phone number." (T 1:28:27; M05 slides 7–8; BA decision, 21 Dec 2026, as built; was: 10 digits, without the +1 country code);
- address, optional: up to 100 characters, the same characters as the business name (T 1:44:12; M05 slide 7);
- email, optional: pre-filled with the sign-up email; the Provider can change it, for example to a separate email for Invoices (M05 D3);
- logo, optional: JPG or PNG only, up to 1 MB (M05 slide 7; M12 D8); a bigger picture is first made smaller in the app and is accepted if it is then up to 1 MB; one that is still over 1 MB is refused with "This picture is too big. Please choose a smaller one." (BA decision, 22 Dec 2026, per the team's answer);
- **Tax settings**, which pre-fill every new Document (T 29:34, T 43:06; TN Q-27): tax name (for example "Sales tax") and rate in percent. The tax name is up to 30 characters: Latin letters (A–Z), spaces between words and - . , ' & / ( ), no digits. The rate is from 0% to 100%, with up to 3 decimal places, shown without extra zeros (8%, 8.5%, 8.875%). Both are required to save; 0% clears the tax name, and no tax line appears on new Documents (M05 slide 9). Tax is added on top of prices (TAX-1); a Line item is taxed when its item in My Items is Taxable: every item has a required Tax status, Taxable or Not taxable, with no default (MI19), and a Line item row has no switch (UX-DR21) (BA decision, 22 Dec 2026; OQ-39 closed; was: which Line items are taxed is set on the Document, FR-27, TAX-2; the answer to OQ-39 may add a "new items are taxable by default" setting here). There is no "deducted" option (team decision);
- **time zone**, detected once from the phone settings at the Provider's first sign-in, with no location access, and editable. It doesn't change when the Provider travels. Outside the U.S. Eastern Time is set by default, with the message "Eastern Time is set by default. Please select the correct Time zone in Settings." Daylight saving time switches automatically (M05 slide 10).

Rules:
- Company profile: details are taken when a Document is sent, so a change applies to unsent and new Documents. Sent Versions keep the details they were sent with (FR-29; M05 slide 8).
- Tax settings: a change applies to new Documents. Documents already created or sent keep their tax (M05 slide 9).
- Time zone: a change applies to future Visits and to unsent and new Documents. Existing Visits and the dates of sent Documents stay unchanged (M05 slide 10).
- **Out of scope:** license number (T 1:28:27).

#### FR-4: Company profile on Documents
Every Document shows the business name, the logo if set (otherwise the business initials), phone numbers, the address if set and the email if set (M05 slide 7, D3). Until the Company profile is filled in, the Provider can still create Documents, but their header isn't shown: the Document starts with its number, and the Estimate and Invoice forms show "Your business name and logo appear after you add them in Company profile." in its place (M05 slide 8; BA decision, 23 Dec 2026; was: their header is empty).
- MVP Scope v1.1 Estimate card and Invoice card list the header as "provider name, phone number, address", without the logo and email; which details stay in the header is open `[OPEN — OQ-57]`.

### 4.2 Trial, Subscription and access

**Release 2:** Subscription and Read-only mode are postponed; the MVP is a free pilot (MVP Scope v1.1 Postponed Functionality, The goal; M20 11:19). FR-6 to FR-10 are Release 2. Whether the Trial (FR-5) is also Release 2 is open `[OPEN — OQ-55]`.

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
- name, required: one field for first and last name, up to 100 characters: any letters including accents, digits 0–9, spaces and . , ' " & / ( ) ! -, with at least one letter or digit (M12 slide 6; BA decision, 21 Dec 2026, as built);
- email, required (M12 D7; MVP Scope v1.1 Customer card);
- up to 3 phone numbers, optional, by the phone rule of FR-3 (M12 slide 6; BA decision, 21 Dec 2026; was: exactly 10 digits without +1; a pasted +1 is removed). The phone isn't required (client decision, 24 Nov 2026);
- up to 3 Addresses, optional: up to 250 characters, the characters of the name plus # : ; (for example "Apt 4; gate code"), each with a label Home, Rental, Work or Other; Other is up to 20 characters, the same characters as an Address (M12 slide 6; BA decision, 21 Dec 2026: : and ; added; was: # allowed);
- On-site contact, optional: whoever meets the Provider on site, for example a spouse or a company's manager, with a name and a phone that follow the name and phone rules (M12 slides 5–6, D7);
- Private notes, optional: up to 1,000 characters, with a counter from 900 (M12 slide 6).

Realises UJ-1.
- Required fields are marked with an asterisk. Field errors: "Add a customer name.", "Enter an email like name@example.com.", "Enter a valid US phone number." (M12 slides 5–6; BA decision, 21 Dec 2026, as built; was: "Enter 10 digits.").
- If a phone number already belongs to another Customer, a short warning lets the Provider open the existing Customer or save anyway (M12 D5). In the form opened from Choose customer, the warning has two buttons: **Choose {name}**, for example "Choose Linda Brown", which picks that existing Customer for the Job and returns to the New Job form, and **Save anyway**, which creates the new Customer; the warning sentence is "Linda Brown already has this phone number." (with the other Customer's name) (BA decision, 25 Nov 2026; sentence: BA decision, 21 Dec 2026, as built; was: the warning sentence isn't agreed yet).
- The same Customer form, titled "New customer", with all its fields, rules and checks, opens from **Add customer** when the Provider chooses a Customer for a Job (FR-18; BA decision, 24 Nov 2026; BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**).
- Documents are shared by a link the Provider copies and sends outside the app; sending by email is out of the MVP (MVP Scope v1.1 Send an estimate; M20 7:13).
- The Customer's history of Documents on the card is Release 2; the Jobs list shows it (MVP Scope v1.1 Customer card, Postponed Functionality). **Open:** call and message actions (OQ-38).
- **Out of scope:** importing phone contacts (T 49:25).

#### FR-12: Find a Customer
A Provider can list Customers, sorted by name: letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: sorted A–Z by name), and search them by part of a name or phone number as they type. A row shows the phone number, or the Address if there is no phone; if a second phone matches the search, the row shows that phone (M12 slide 7). Search starts from the first character; this rule is the same for search everywhere in the app (MI19 2.4 §2.2). When the search finds no one, the list shows "No one called '{text}'." with no button; **Add customer** stays at the bottom and always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add '{text}' as a new customer", which filled in the Name with the search text, and **New customer**, BA decision, 25 Nov 2026).

#### FR-13: Private notes stay private
Private notes never appear on a Document, a Version, an email or a Customer link `[ASSUMPTION — follows from "private"]`.

#### FR-14: Start work from a Customer card (removed)
**Removed (v9).** A Job is created only with **Add job**, and Estimates and Invoices are created inside a Job (MVP Scope v1.1 App navigation, Job actions; M20 1:57, 6:12). The ID stays reserved.

#### FR-15: Delete or archive a Customer
A Provider can delete a Customer card after a confirmation ("Delete Linda Carter? This can't be undone.") only if the Customer has no Jobs, in any status; nothing else is deleted with it (BA decision, 17 Dec 2026; was: only if the Customer has no linked and shared Documents, which also deleted their remaining Jobs, Visits, draft Documents and Expenses; M12 slide 8; MVP Scope v1.1 Delete or archive a customer). An archived Customer can't be deleted. No toast shows after archiving or deleting a Customer (BA decision, 17 Dec 2026).
- From the Customer card, the Provider can archive any Customer after a confirmation, with or without Jobs (BA decision, 17 Dec 2026). A Customer with at least one Job can only be archived. An archived Customer is hidden from the list and search, their Documents, Payments and links keep working, and they are listed on a separate Archived customers screen, opened by the link **Archived (N)** on the Customers screen, where the Provider can restore them (BA decision, 21 Dec 2026, as built; was: under a separate **Archived** tab) (M12 D6, slide 9; MVP Scope v1.1 Customers management, Delete or archive a customer). With no archived Customers the screen shows "No archived customers yet.", with no search field and no counter (BUG-030, BA decision, 17 Dec 2026).

### 4.4 Catalog

**Description:** a single Catalog of the Provider's services and materials, shown in the app as My Items; each item has a price, a Type (Service / Material) and a Tax status (MI19 2.4 §1). It starts empty (T 42:33) and grows while the Provider works (T 41:04).

#### FR-16: Manage Catalog items
A Provider can create, edit and delete Catalog items in My Items, each with an Item name, a Unit price, a Type (Service / Material) and a Tax status (Taxable / Not taxable) (MI19 2.4 §1).
- Editing or deleting a Catalog item doesn't change Line items in Estimates and Invoices already created (MI19 2.4 §1, §5).
- Item names don't have to be unique (MI19 2.4 §1).
- **Out of scope:** preloaded items (T 42:33), multiple catalogs (T 41:04), templates (T 47:21). The Provider sets each item's price (T 41:04, T 42:33); what they spend on parts is logged as Expenses (FR-57). OQ-24 withdrawn: not applicable.

#### FR-17: Save a new item while writing a Document
While adding Line items, a Provider can select one or several Catalog items at once, or add a new item and save it to My Items in the same step (T 41:04; MI19 2.5 §1). "Save to My Items" is ticked by default (MVP Scope v1.1 Add an item while creating estimate/invoice; M20 6:32). Realises UJ-1.

### 4.5 Jobs and Visits

**Description:** a Job is the central record (T 1:57:01). It ties one Customer to Visits, the Estimate, the Invoice and Expenses, and shows the Job's Profit. A Job starts Active, becomes Completed automatically when its Invoice is paid, and is Canceled by hand (MVP Scope v1.1 Job status; M20 5:43); a Canceled Job can be moved back to Active (BA decision, 24 Nov 2026). Realises UJ-1, UJ-3, UJ-5 and UJ-6.

#### FR-18: Create and edit a Job
A Provider creates a Job only with **Add job** in the navigation (FR-68) (MVP Scope v1.1 App navigation, Job actions; M20 1:57); the Jobs screen has no New Job button (BA decision, 24 Nov 2026). **Add job** opens the New Job form, a bottom sheet (BA decision, 25 Nov 2026: lists are full screens; add and edit forms are bottom sheets), titled "New job", with ✕ and **Save** and four parts from top to bottom (BA decision, 24 Nov 2026):
- **Customer**, required: chosen on the Choose customer screen (below);
- **Address**, optional: filled in with the Customer's first Address each time a Customer is chosen, also when the Customer is changed, and cleared if the Customer has no Address; an Address typed by hand before that is replaced (BA decision, 30 Nov 2026). Changing it changes only this Job, not the Customer's Addresses. It follows the rules of a Customer's Address: up to 250 characters, the same characters allowed; a longer text shows "This is too long. Please shorten it." on **Save** (BA decision, 25 Nov 2026);
- **Job description**, required: one line of up to 100 characters, any characters; spaces at the start and the end are removed, and spaces only aren't accepted. Typing isn't cut off; on **Save**, a longer text shows "This is too long. Please shorten it." under the field and nothing is saved (BA decision, 25 Nov 2026);
- **Visits**, required: at least 1 and up to 5 (FR-22; client decision, 24 Nov 2026).

A Job also has one Estimate and one Invoice (BR-24), and Expenses and Profit (FR-57, FR-58). The Estimate, the Invoice and Expenses are added only after the Job is created, on the Job screen (FR-23; BA decision, 24 Nov 2026).

Text over a length limit, in this form and in every field with a limit: typing isn't cut off and nothing is truncated; on **Save**, "This is too long. Please shorten it." shows under the field and nothing is saved, the same rule as everywhere in the app since bug #197 (BA decision, 25 Nov 2026).

Choosing the Customer (BA decision, 24 Nov 2026):
- The Choose customer screen is a full-screen list (BA decision, 25 Nov 2026). It lists the Provider's own Customers A–Z by name, as on the Customers screen; archived Customers aren't shown. Each row shows the name, the email and the phone if the Customer has one: the first phone, or the one the search matched, as on the Customers screen (BA decision, 21 Dec 2026, as built). Above the list, a counter under the search field, as on the Customers screen: "9 customers", and during a search "2 customers found" or "0 customers found" (BA decision, 21 Dec 2026, as built).
- Search filters the list by part of a name or phone as the Provider types (FR-12), the same as on the Customers screen; the email isn't searched. Loading and error states are the same as on the Customers screen: skeleton rows while loading; on failure "Couldn't load. Check your signal and try again." with **Try again** (BA decision, 24 Nov 2026).
- **Add customer** is always visible at the bottom (BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**). It opens the Customer form, titled "New customer", with all its fields, rules and checks (FR-11): name and email are required, the phone isn't (client decision, 24 Nov 2026). It always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026; was: "Add '{text}' as a new customer" filled in the name with the search text, BA decision, 25 Nov 2026). The new Customer is saved to Customers at once, and the New Job form opens with it chosen and no "Saved." message (BA decision, 25 Nov 2026); it stays in Customers even if the Job isn't saved or is later deleted. There's no Customer added only to a Job (OQ-44 closed).
- Empty list: "No customers yet." and "Add your first customer."; nothing found: "No one called '{text}'." with no button, with **Add customer** still at the bottom (BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add '{text}' as a new customer", BA decision, 25 Nov 2026); all Customers archived: "All your customers are archived.", as on the Customers screen (BA decision, 25 Nov 2026).
- A phone that already belongs to another Customer shows a warning with **Choose {name}** and **Save anyway** (FR-11; BA decision, 25 Nov 2026).

Saving the form (BA decision, 24 Nov 2026):
- **Save** is always active. If the Customer, the Job description or a Visit is missing, the Job isn't saved, a short message is shown under each such field, and focus moves to the first one: no Customer, "Choose a customer."; no Job description (or spaces only), "Add a job description."; no Visit, "Add at least one visit." (BA decision, 24 Nov 2026).
- A saved Job is **Active**, with today's creation date; the Job screen opens, with no success notification.
- The form has **Cancel** and **Save** at the bottom (BA decision, 25 Nov 2026). ✕ or **Cancel** after changes asks "Discard changes?" with **Keep editing** and **Discard**; without changes the form closes at once. A Customer created with **Add customer** stays in Customers.
- Without signal, what the Provider entered stays on the form with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR-16).

Editing (MVP Scope v1.1 Job card, Job actions; BA decision, 24 Nov 2026):
- Only an Active Job can be edited: **…** › **Edit** opens a sheet with the Job description and the Address, under the same rules as on the New Job form. The Customer can't be changed. Visits are changed on the Visit (FR-22) and Expenses on the Expense (FR-57).
- A Canceled Job can't be edited (FR-20); a Completed Job can't be edited, deleted or canceled and has no **…** button.
- The Edit sheet has **Cancel** and **Save** at the bottom (BA decision, 25 Nov 2026). ✕ or **Cancel** after changes asks "Discard changes?"; saving without signal and saving a Job changed on another device work as on the New Job form and in NFR-21.

#### FR-19: Jobs created with Documents (removed)
**Removed (v9).** Estimates and Invoices are created inside a Job; there's no automatic Job and no "Add to the open job?" prompt (MVP Scope v1.1 Job actions, Invoice management and actions; M20 6:12). The ID stays reserved.

#### FR-20: Job status
A Job is **Active** when created. It becomes **Completed** automatically when its Invoice is Paid (FR-21), and the Provider can set it to **Canceled** by hand. Canceling a Job cancels its Estimate and Invoice (MVP Scope v1.1 Job status, Estimate status, Invoice status; M20 5:43). There are no other statuses. Realises UJ-3.
- The Provider can't set Completed by hand. A Completed Job can't be edited, deleted or canceled: its Job screen has no **…** button (BA decision, 24 Nov 2026; OQ-52 closed).
- **Cancel job** is in the **…** menu of an Active Job, white with red text and border. When the Job can still be deleted (FR-25), the menu shows both **Delete job** and **Cancel job**, and the Provider chooses (BA decision, 24 Nov 2026).
- **Cancel job** asks "Cancel this job?" and "Its estimate and invoice will be canceled too.", with **Keep job** (blue) and **Cancel job** (white, red text and border). On **Cancel job**, the Job becomes Canceled and moves to the Canceled tab, its Estimate and Invoice become Canceled, and the cancel date is recorded. No success notification is shown, and the Customer gets nothing (BA decision, 24 Nov 2026).
- The **…** menu of a Canceled Job shows only **Move to Active** and **Back to job**: a Canceled Job can't be edited or deleted. **Move to Active** works at once, without a confirmation: the Job becomes Active and returns to the Active tab (FR-24), and its Estimate and Invoice become Pending. The Customer's earlier approval no longer counts; the links show "This link has expired." until the Provider taps **Generate link**, and then the same links work again for 7 days (BA decision, 24 Nov 2026; client meeting #4, 4 Dec 2026, slide 11; BA decision, 7 Dec 2026). The cancel date is cleared and recorded again if the Job is canceled again. If **Cancel job** or **Move to Active** fails, the status doesn't change: without signal "Couldn't save. Check your signal and try again." with **Try again**; for a Job changed on another device "This was changed on another device. Reload to see the latest." with **Reload** (BA decision, 25 Nov 2026).
- Canceling a Job or moving it back to Active doesn't change its Visits or Expenses (BA decision, 24 Nov 2026).
- The status chip shows the word and a color: Active light blue, Completed green, Canceled red; the color is never the only signal. On the Job screen it is on the Job card, to the right of "Created MM/DD/YYYY". The statuses and their colors are defined in one place (BA decision, 24 Nov 2026).

#### FR-21: Job completes on payment
When a Job's Invoice becomes Paid, through the link or marked as paid in cash, the Job changes to Completed automatically (T 1:58:34; MVP Scope v1.1 Job status, Customer pays the invoice) and moves to the Completed tab; the payment date is recorded (BA decision, 24 Nov 2026). Realises UJ-4 and UJ-5.
- **Open:** whether the app also asks the Provider "Is the job completed?", for example after a Work visit (OQ-33).

#### FR-22: Visits
A Provider can add, edit and delete Visits on a Job, on the New Job form and on the Job screen (MVP Scope v1.1 Job card; M20 1:57). A Job has at least 1 and up to 5 Visits (client decision, 24 Nov 2026). Each Visit has, all required (BA decision, 24 Nov 2026):
- a date: today by default; the field always shows MM/DD/YYYY, and a tap opens the app's own "Select date" dialog with a US calendar (Sunday first), the same on every phone and in any region (BA decision, 25 Nov 2026; BUG-014; BA decision, 21 Dec 2026, as built; was: the phone's own date picker, which looks the way the phone is set up);
- a time window: a start time and an end time; the fields always show the 12-hour time, for example "8:00 AM", and a tap opens the app's own "Select time" dialog with three wheels, Hour (1–12), Minute (00–59) and AM/PM (BA decision, 25 Nov 2026; BUG-014; BA decision, 21 Dec 2026, as built; was: the phone's own time picker, without AM/PM on a 24-hour phone); the end time can't equal the start time. A Visit may run past midnight as one Visit: if the end time is earlier than the start time, the end is on the next day, with no next-day mark on the Visit card or in the Visit form (BA decision, 30 Nov 2026); there's no End date field (BA decision, 25 Nov 2026);
- a purpose: free text of up to 100 characters on one line; spaces at the start and the end are removed. Typing isn't cut off; on **Save**, a longer text shows "This is too long. Please shorten it." under the field and the Visit isn't saved (BA decision, 25 Nov 2026).

(MVP Scope v1.1 Job card; M20 1:57; BA decision, 24 Nov 2026.) A Visit uses the Job's address and has no address of its own (OQ-67, answered part). Realises UJ-3.
- The Visits part lists the Visits by date, earliest first. Each card shows the date and the time window, for example "11/30/2026, 9:00 AM–10:00 AM" (always the date, never "Today" or "Tomorrow"), with the purpose below it; a long purpose wraps and is never cut off (BA decision, 30 Nov 2026). Home has its own card: the day as "Today", "Tomorrow" or the weekday and date, and also the Customer's name and address and the Job name (BA decision, 25 Nov 2026; see FR-66). Visits of the same day are ordered by start time, earliest first (BA decision, 24 Nov 2026).
- **Add visit** opens the "New visit" sheet (BUG-029, agreed with the client, 17 Dec 2026; was: "Add visit"); after the fifth Visit it is hidden. A tap on a Visit opens the "Edit visit" sheet with the same rules. A Visit that isn't saved because a field is empty or the end time equals the start time shows a short message under the field: no date, "Choose a date."; no start time, "Choose a start time."; no end time, "Choose an end time."; the end equal to the start, "End time must be after the start."; no purpose, "Add a purpose." (BA decision, 24 Nov 2026; end equal to the start: BA decision, 25 Nov 2026). On the New Job form, the New visit and Edit visit sheets don't open on top of the New Job sheet: they replace the content of the same sheet, as the Item picker does, and after **Save** or **Cancel** the New Job form comes back with everything kept; sheets never open on top of other sheets. Back and a swipe down from the sheet title work as ✕: with changes, "Discard changes?" first; without changes, the sheet closes at once (BA decision, 21 Dec 2026, as built; was: not decided yet).
- **Delete visit** is shown only when the Job has more than one Visit: the last Visit can only be changed. It asks "Delete this visit?" with the line "It will be removed from this job.", **Keep visit** (blue) and **Delete** (white, red text and border) (line: BA decision, 21 Dec 2026, as built). Saving or deleting shows no success notification (BA decision, 24 Nov 2026).
- The Visit sheet has **Cancel** and **Save** at the bottom (BA decision, 25 Nov 2026). ✕ or **Cancel** after changes asks "Discard changes?" with **Keep editing** and **Discard**; without changes the sheet closes at once. On the Job screen, saving without signal keeps what was entered (NFR-16), and a Visit changed on another device can't be saved over (NFR-21) (BA decision, 24 Nov 2026). On the New Job form a Visit's **Save** sends nothing: the Visits are sent with the Job, so these two cases apply to the New Job **Save** (BA decision, 25 Nov 2026).
- Times are stored as local time in the Provider's time zone.
- When another Visit that day, the day before or the next day (on any Job) overlaps the chosen time, a warning is shown under the time fields, for example "You have another visit 10:00 AM–12:00 PM that day.", with "the day before" or "the next day" for the other days; saving is still allowed (BA decision, 21 Dec 2026, as built). A Visit whose date and times are already over isn't saved: "Choose today or a later date." under Date; a Visit that became over while Edit visit was open: "This visit is over and can't be changed." (BA decision, 21 Dec 2026, as built). Only today or a later date can be chosen; past days are inactive in the date picker. The Visits of a Completed or Canceled Job are view only: there's no **Add visit**, and its Visits can't be changed or deleted; a Visit that isn't over yet shows a line with a lock that names the reason: "This job is completed. Its visits can't be changed." or "This job is canceled. Its visits can't be changed." (BA decision, 21 Dec 2026). A Visit with a past date is view only: tapping it opens the sheet "Visit" with the values as text, the line with a lock "This visit is over. It can't be changed." and **Close**, without **Save** and without **Delete visit** (the sheet: BA decision, 21 Dec 2026, as built), and it can't be changed or deleted; so Edit visit and Delete visit apply only to Visits dated today or later in an Active Job or on the New job form (BA decision, 24 Nov 2026).
- Visits live only inside a Job (M20 20:03; MVP Scope v1.1 Job card). The Customer can't set or change a Visit (BR-19). **Open:** whether the Provider can add a Visit to their phone's calendar (OQ-34).
- **Out of scope:** calendar invites for the Customer (T 1:05:43), repeating Visits `[OQ-10]`.

#### FR-23: Job overview
The Job screen has "‹ Jobs", the title "Job" and **…** (FR-18, FR-20; none on a Completed Job). From top to bottom it shows (BA decision, 24 Nov 2026):
- the Job card: the Job description in bold, never cut off, and "Created MM/DD/YYYY" with the status chip (FR-20). A Canceled Job has no "This job is canceled" banner: the red Canceled chip shows the status;
- the Customer: the name, the Customer's first phone if there is one (BA decision, 25 Nov 2026) (a tap starts a call), the email, and the Job's address if it has one;
- the Visits (FR-22);
- the Estimate and the Invoice, with the status of each (BA decision, 24 Nov 2026). Without one: "No estimate yet." and **Add estimate**, or "No invoice yet." and **Add invoice**; the line is grey text in a white card, the button under it (BA decision, 18 Dec 2026; was: no card). With one: "Estimate E-0001" with "Created MM/DD/YYYY", or "Invoice I-0001" with "Created MM/DD/YYYY", the total and the status chip; a tap opens the Document;
- the Expenses (FR-57);
- Profit (FR-58).

The Job's data model and the empty states of the Estimate, Invoice, Expenses and Profit parts ("No estimate yet.", "No invoice yet.", "No expenses yet." and the Profit hint) are built now, with the Jobs epic; the forms come with the Estimate, Invoice and Expenses epics. Whether **Add estimate**, **Add invoice** and **Add expense** are shown before their forms exist is left to the developers (BA decision, 25 Nov 2026).

Another Provider's Job returns "not found" (NFR-8).

Comparing the Estimate and the Invoice (T 1:57:01) is removed (BA decision, 7 Dec 2026).

#### FR-24: Job list
A Provider sees Jobs in three tabs, **Active**, **Completed** and **Canceled** (M20 5:24–5:40; MVP Scope v1.1 Job list view); the Active tab opens first. Each row shows the Job description, the Customer, the address and the visit date (MVP Scope v1.1 Job list view), plus the purpose of that Visit on its own line, ending with "…" when it's long; if the Job has no address, the address line isn't shown (BA decision, 24 Nov 2026). About 5 Jobs fit on one phone screen, as a layout target, and the rest scroll (BA decision, 24 Nov 2026). A search field finds Jobs. There are no filters or other sorting (MVP Scope v1.1 Job list view). The rules below are BA decisions of 24 Nov 2026 (OQ-53 closed):
- Every Job has at least one Visit. The Active tab groups Jobs by the date of their next Visit: **Today**, **Tomorrow**, **Later this week**, **Next week**, **Upcoming** (after next week), nearest dates first. The week starts on Monday.
- Active Jobs whose Visits have all passed and that aren't paid yet, also those without an Invoice, are shown at the bottom under a **Visits done** band (BA decision, 18 Dec 2026; Customer history_Mockups_2026.12.18.pdf; was: Not paid), with the date and purpose of their last Visit, the most recent first.
- The Completed tab is sorted by payment date and the Canceled tab by cancel date, newest first. Their rows show a green "Paid MM/DD/YYYY" or a red "Canceled MM/DD/YYYY" instead of the visit date and purpose. Rows in the Active tab have no status chip.
- Search matches the words typed, in any order, in the Job description, the Customer's name or the Job address, from the first character, and only in the open tab, the same as Choose job (BA decision, 20 Dec 2026; was: the Job description or the Customer's name or phone).
- Rows have no **…** button: the Provider opens the Job to change or delete it. Each row is at least 64 px tall.
- Empty tabs: "No active jobs yet." and "Tap Add job to create one."; "No completed jobs yet." and "Paid jobs show up here."; "No canceled jobs yet." and "Jobs you cancel show up here." ("yet": BA decision, 1 Dec 2026; the second line: BA decision, 22 Dec 2026). Nothing found: "No jobs found for '{text}'." (no "Check the spelling.": BA decision, 1 Dec 2026)
- The status of the linked Estimate and Invoice isn't shown on the Job row: Release 2 (MVP Scope v1.1 Postponed Functionality).
- The Jobs screen has no New Job button. The notification bell in the header comes with FR-56 (Epic 6 stories, 11 Dec 2026; was: no bell, Story 1.6). The Estimates and Invoices screen (FR-36) is no longer opened from it (client decision, 24 Nov 2026); it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79).

#### FR-25: Delete a Job
A Provider can delete a Job only if its Estimate and Invoice, if any, are Pending (MVP Scope v1.1 Job actions; M20 5:43; Estimate and Invoice statuses: E4S, 1 Dec 2026; client meeting #4, 4 Dec 2026). This deletes its Visits, Pending Documents and Expenses, after a confirmation (BA decision, 21 Dec 2026; was: draft Documents). This also applies when a link was generated for the Pending Estimate or Invoice; after the delete, the link shows "This link has expired." (E4S 4.12; Story 5.8; BA decision, 22 Dec 2026; OQ-50 closed; was: whether a Pending Document whose link was generated still counts here is open).
- **Delete job** is in the **…** menu of an Active Job that can be deleted, next to **Cancel job**, and the Provider chooses. It's hidden when the Estimate or the Invoice isn't Pending, for example Approved, Rejected or Paid. A Canceled or Completed Job can't be deleted (FR-20) (BA decision, 24 Nov 2026).
- The confirmation has **Keep job** (blue) and **Delete job** (white, red text and border), and its text depends on what the Job has: "Delete this job?"; "Delete this job? Its pending documents will be deleted too."; "Delete this job? Its expenses will be deleted too."; "Delete this job? Its pending documents and expenses will be deleted too." (BA decision, 24 Nov 2026; "pending": BA decision, 21 Dec 2026; was: "draft documents").
- After the deletion the Jobs list opens, with no success notification. The Customer stays in Customers, also one created with **Add customer** on the New Job form (BA decision, 24 Nov 2026).

### 4.6 Estimates

**Description:** an Estimate is built on the same form as an Invoice, without Photos, with one price option (T 44:08, T 1:32:28). The Provider creates it inside the Job, generates a Customer link and shares it outside the app. The Customer approves or rejects it from that link. A rejection comes back with the Customer's comment, and the Provider revises it, and the same link shows the new version, with no need to send it again (T 1:35:20; M20 6:12–7:13; FR-34; BA decision, 22 Dec 2026; was: shares a new link). Realises UJ-1 and UJ-2.

#### FR-26: Create an Estimate
A Provider creates an Estimate inside a Job (M20 6:12; MVP Scope v1.1 Estimate management and actions), or from the Estimates tab of Estimates & Invoices by choosing an Active Job with no Estimate and no Invoice (E4S 4.14). The Customer's name, address and phone are taken from the Job and can't be edited on the Estimate. While the Estimate is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now, so a fix the Provider makes shows at once; an **Approved** Estimate keeps them, the Job title included, as they were when the Customer approved it; a **Canceled** Estimate keeps them as they were when it was canceled with its Job, and an Approved one keeps its approval data; after **Move to Active** it is Pending again and shows the current data (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Estimate was created, and the Job title was always the current one). The form is a full screen laid out like the page the Customer will see; it is saved only with **Save**, as **Pending**; there's no autosave (E4S 4.1). Realises UJ-1.
- **Out of the MVP:** copying an earlier Estimate (T 44:08, T 47:21). It isn't in MVP Scope v1.1.

#### FR-27: Line items, tax and totals
Line items are picked from the Catalog, several at once, or added as a new item (FR-17); the quantity is changed with − / +, and the name, unit price and tax status come from the item and aren't edited on the Document (E4S 4.2). The tax name and rate come only from the Tax settings (FR-3) and can't be changed on the Document; the rate is fixed on the Estimate at Save (E4S 4.3; was: changeable on this Document only, TAX-4). Tax works the same on Estimates and Invoices (TAX-3). Realises UJ-1.

The Document shows subtotal, tax (with its name) and total in USD:
- each Line item is marked **taxable** or **not taxable**, for example labor not taxable and parts taxable (TAX-2);
- tax is calculated on the taxable Line items only and added on top of the subtotal (TAX-1);
- A new item has no default Tax status: the Provider picks Taxable or Not taxable when adding it to My Items (MI19; BA decision, 22 Dec 2026; OQ-39 closed; was: open, whether a new Line item is taxable or not taxable by default);
- tax is rounded half-up to the cent;
- quantity must be > 0 and unit price ≥ $0 `[ASSUMPTION]`; tax is between 0% and 100% (M05 slide 9);
- up to 20 Line items per Estimate or Invoice (MVP Scope v1.1 Estimate management and actions; M20 6:32);
- each Line item shows its S / M Type badge and its taxable mark, also on the Customer's view (MVP Scope v1.1 Estimate card; MI19 Note);
- changing a Line item on a Document doesn't change the item in My Items (MI19 Note);
- a Document with a Taxable Line item can't be saved while the tax rate isn't set up or is 0%: on **Save** a pop-up "Set up tax rate" sends the Provider to Settings; with no Taxable item, 0% is fine and there's no tax line (E4S 4.3; closes OQ-47);
- there's no separate Preview: the Estimate form and the Estimate screen look like the page the Customer will see (E4S 4.1, 4.6; was: a **Preview** action, MVP Scope v1.1 Estimate management and actions).

**Out of scope:** discounts (T 1:33:00), deposits (T 48:16), several price options (T 1:31:18), Photos.

#### FR-28: Share an Estimate by link
A Provider can generate the Estimate's Customer link and copy it, then share it outside the app in any way, for example by text message, a messenger or email (MVP Scope v1.1 Send an estimate; M20 7:13). Realises UJ-1.
- Sending by email from the app is out of the MVP (MVP Scope v1.1 Send an estimate).
- There's no "Sent" status in the MVP: the app can't confirm the link was sent (Release 2, MVP Scope v1.1 Postponed Functionality).
- A link works for 7 days (MVP Scope v1.1 Revise and resend, Non-functional requirements; M20 7:13). Then it shows "This link has expired.", and the Provider taps **Generate link** again on the same Estimate, with the same number and status (E4S 4.6, 4.7).
- One link per Estimate always shows the latest version; **Copy link** shows the toast "Link copied." (E4S 4.6).
- An Estimate has no work date. The date is agreed with the Customer outside the app and lives only on the Visit (T 1:01:54; TN Q-44).
- **Open:** a notes field (OQ-35).

#### FR-29: Versions
An Estimate has one Customer link that always shows its latest version, also after edits and Revise; a page that is open shows "This estimate was just updated." with **Refresh** (E4S 4.6, 4.7; BA decision, 26 Nov 2026; closes OQ-48 for Estimates). Was: every send stores a Version, and older links show "This document was updated".
- Each Customer response records its type, the date and time, and any comment. Viewing earlier Versions read-only, and recording the Version, the IP address and the browser with a response, are out of the MVP scope (BA decision, 22 Dec 2026, per the team's answer; was: the Provider can view earlier Versions read-only `[ASSUMPTION]`; each Customer response records the Version, the date and time, the IP address, the browser and any comment).

#### FR-30: Customer views an Estimate
Through the Customer link, the Customer sees the Version (Company profile, Line items, tax and total) on any phone or computer, with no account or login (T 1:43:24). The Customer block shows the Customer's name, address and phone (MVP Scope v1.1 Estimate card); whether the Customer's email stays on Documents is open `[OPEN — OQ-57]`. The link also opens inside messaging and email apps (MVP Scope v1.1 Non-functional requirements). Realises UJ-2.

#### FR-31: Customer approves or rejects
On the Customer link, the Customer can tap **Approve**, or **Reject** with a comment explaining what's wrong (T 21:33, T 1:35:20). Each needs a second step: Approve asks "Approve this estimate?" with **Yes, approve** and **Not yet**; Reject opens a sheet where the comment is required (E4S 4.8, 4.9). There's no signature or name entry. The date and time of the answer are recorded (MVP Scope v1.1 Estimate approval). Realises UJ-2.
- The rejection comment is required, plain text, up to 1,000 characters `[ASSUMPTION: the client said "we ask the customer to fill in the field"]`.
- After a response, the link shows the result and no buttons.
- The Customer can't propose a price or a Visit date: there's no counter-offer field. The rejection comment is free text only (BR-19).

#### FR-32: Provider told about the response
When a Customer approves or rejects, the Provider gets an email (FR-56) with the Customer, the result, the total and any comment (MVP Scope v1.1 Email notifications). The approval email doesn't ask the Provider to schedule the work: it says the invoice is ready in the app (Story 6.6; BA decision, 21 Dec 2026, as built; was: an approval prompts them to schedule the work, T 1:01:54). Realises UJ-2.

#### FR-33: Withdraw a Sent Estimate
**Not needed (1 Dec 2026):** there's no Sent status, and a Pending Estimate is edited directly (E4S 4.4). The ID stays reserved. Was: before the Customer responds, a Provider can withdraw a Sent Estimate back to Draft.

#### FR-34: Revise a Rejected Estimate
A Provider revises a **Rejected** Estimate with **Revise**: the form opens with the Customer's latest comment pinned on top; Save makes it **Pending** again with the same number, created date and link, and a new 7 days start for the link (BA decision, 21 Dec 2026, as built; was: the link's 7 days aren't extended), and Cancel keeps it Rejected (E4S 4.11; T 1:33:00; M20 7:13; MVP Scope v1.1 Revise and resend; closes OQ-49; the status word is now "Rejected", was "Not approved"). Realises UJ-2.

#### FR-35: Estimate canceled with its Job
An Estimate becomes **Canceled**, whatever its status, Approved too, when its Job is canceled; there's no separate action to cancel it (MVP Scope v1.1 Estimate status; E4S 4.12). Its link shows "This estimate was canceled." When the Job is moved back to Active, the Estimate is **Pending** again and an earlier approval no longer counts (FR-20; BA decision, 24 Nov 2026).

#### FR-36: Estimates and Invoices screen
More → **Estimates & Invoices** opens one screen with two tabs, Estimates and Invoices (E4S 4.13; MVP Scope v1.1 Job list view; M20 1:57). The Estimates tab shows every Estimate as a card (Job title, total with tax, Customer, address, number and created date, status label), grouped by the created date, newest first; search by the Customer's name or the Job title; a line with how many there are, or how many are found, with no total, and no line when there are none at all (BA decision, 22 Dec 2026; was: "0 estimates"); **Add estimate** at the bottom (E4S 4.14). Only a Pending Estimate can be deleted, from its form (E4S 4.4; MVP Scope v1.1 Delete an estimate).
- The button on the Jobs screen is removed (client decision, 24 Nov 2026); the screen is in More (closes OQ-79).
- **Out of the MVP:** copying an Estimate or Invoice from the list (T 44:08). It isn't in MVP Scope v1.1.

**Notes:** when extra work is found **after** approval, the client said the Provider "must not continue without approval" (T 24:37). How that approval happens is OQ-2. An Approved Estimate can't be edited; extra work found later goes into the Invoice, which can be edited (E4S 4.8; closes OQ-2 and OQ-45). The earlier workaround, canceling or copying the Approved Estimate, isn't in the MVP: copying is out, and an Estimate is canceled only with its Job.

### 4.7 Invoices

**Description:** an Invoice is created in one of three ways: automatically when the Customer approves the Estimate, with **Add invoice** in a Job without an Estimate, or from the Invoices tab in More. It is **Pending** at once and is shared by link like the Estimate. The Customer pays on a simulated Payment page or rejects it with a comment, or the Provider marks it as paid in cash (MVP Scope v1.1 Invoices, Getting paid (simulated); M20 7:13; client meeting #4, 4 Dec 2026, slides 1, 6–11). Realises UJ-4 and UJ-5.

#### FR-37: Invoice created on approval
When the Customer approves the Estimate, the app creates an Invoice on the Job automatically, with the same Line items and tax; there's no Create invoice tap. The Invoice is **Pending** at once and gets its number and created date; its Line items can be edited (FR-42) (MVP Scope v1.1 Estimate status, Invoice management and actions; M20 7:13; client meeting #4, 4 Dec 2026, slide 6). Realises UJ-4.
- Once the Invoice exists, the Estimate can't be edited (client meeting #4, 4 Dec 2026, slide 6). The Estimate's Customer link keeps showing the Customer's answer, "✓ You approved this estimate on MM/DD/YYYY.", with no buttons (E4S 4.8; BA decision, 7 Dec 2026).

#### FR-38: Create an Invoice without an Estimate
A Provider can create an Invoice directly in a Job, skipping the Estimate: **Add invoice** in the Job's Invoice part (MVP Scope v1.1 Invoice management and actions; M20 7:13; client meeting #4, 4 Dec 2026, slide 1). Realises UJ-5.
- The Invoice form opens with the Customer and the Job description taken from the Job; on Save the Invoice is **Pending**, with its number and created date (client meeting #4, 4 Dec 2026, slide 1).
- A Provider can also add an Invoice from the Invoices tab in More: **Add invoice** opens the form with a **Job \*** field; Choose job lists only Active Jobs with no Estimate and no Invoice, as for Estimates (FR-36) (client meeting #4, 4 Dec 2026, slide 1).
- An Invoice is started only in a Job or from the Invoices tab, not from a Customer card (BA decision, 7 Dec 2026).
- Once the Job has an Invoice added this way, its Estimate part shows "No estimate." in a white card with grey text, as the other empty parts of the Job screen (BA decision, 18 Dec 2026; was: grey text with no card), and **Add estimate** isn't shown, as for Estimates (client meeting #4, 4 Dec 2026, slide 1; BA decision, 8 Dec 2026).
- The Customer's name, address and phone are taken from the Job and can't be edited on the Invoice. While the Invoice is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now; a **Paid** Invoice keeps them, the Job title included, as they were when it was paid, online or in cash; a **Canceled** Invoice keeps them as they were when it was canceled with its Job; after **Move to Active** it is Pending again and shows the current data. So after the approval an Approved Estimate and a Pending Invoice can show different addresses: the Invoice isn't paid yet and must be correct (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Invoice was created, from the Estimate when there was one, and the Job title was always the current one). Line items, tax and totals work as on the Estimate (FR-27) (MVP Scope v1.1 Invoice management and actions).
- An Invoice can't be added directly while the Estimate is Pending or Rejected, and an Estimate can't be added once the Job has an Invoice (agreed on 30 Nov 2026; E4S 4.5; closes OQ-60).

#### FR-39: Attach Photos
**Out of the MVP** (MVP Scope v1.1 Invoice card: "Add photos – Out of scope").

A Provider can attach Photos to an Invoice from the phone's camera or gallery, labelled Before or After (T 32:13, T 1:39:53). Realises UJ-4.
- Up to 10 Photos per Invoice `[ASSUMPTION]`.
- The Customer sees the Photos on the Invoice's Customer link.

#### FR-40: Numbers and dates
Every Document gets a sequential number per Provider: E-0001 for Estimates and I-0001 for Invoices; the number of a deleted Pending Estimate or Pending Invoice is never used again (E4S 4.4; client meeting #4, 4 Dec 2026, slide 5). It also shows a date: an Estimate and an Invoice show "Created MM/DD/YYYY", the date it was first saved (E4S 4.1; client meeting #4, 4 Dec 2026, slide 6). Invoices also say "Due on receipt" (client meeting #4, 4 Dec 2026, slide 6; OQ-22 closed).

#### FR-41: Share an Invoice by link
A Provider can generate the Invoice's Customer link, copy it and share it outside the app; sending by email is out of the MVP (MVP Scope v1.1 Send an invoice; M20 7:13). Realises UJ-4.
- The link shows **Pay {total}**, which opens the Payment page (FR-47) (MVP Scope v1.1 Invoice (Customer's flow)).
- **Out of the MVP:** the "Pay {business name} directly" box. Every Invoice link offers **Pay {total}** (MVP Scope v1.1 Invoice (Customer's flow)).
- The Payout account and the gateway's minimum charge are Release 2 (MVP Scope v1.1 Postponed Functionality).
- **Generate link**, then **Copy link**: a tap copies the link and shows "Link copied." and "The link works until MM/DD/YYYY." (client meeting #4, 4 Dec 2026, slide 6).
- What the link shows (BA decision, 7 Dec 2026, as for Estimates in FR-28):
  - Pending: the link works for 7 days from **Generate link**; after that, or if the Invoice was deleted, the page shows only "This link has expired." (client meeting #4, 4 Dec 2026, slides 4, 6).
  - Paid: the answer is always shown, with no 7-day limit: "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY."), with no buttons (client meeting #4, 4 Dec 2026, slide 7).
  - Rejected: the answer is always shown: "You rejected this invoice on MM/DD/YYYY.", with no buttons (client meeting #4, 4 Dec 2026, slide 8).
  - Canceled: "This invoice was canceled." while the Job is Canceled.
  - After Revise and Save (FR-42), and after the Job is moved back to Active (FR-43): see those requirements.
- After the 7 days a Pending Invoice shows **Generate link** again, and a tap makes the same link work for another 7 days, with the same number and status (BA decision, 7 Dec 2026; closes OQ-66).

#### FR-42: Edit, reject and Revise an Invoice
There's no Sent status (Release 2, MVP Scope v1.1 Postponed Functionality). Closes OQ-48 (client meeting #4, 4 Dec 2026, slides 2, 3, 8, 9). Realises UJ-4.
- A Provider can tap **Edit** on a Pending Invoice, with or without a link: the form changes quantities, removes Line items and adds items from My Items or new ones, as on the Estimate (FR-27); nothing is saved until **Save**. The Invoice stays Pending, with the same number and the same link, which shows the new version (client meeting #4, 4 Dec 2026, slides 2, 3).
- The Customer can reject a Pending Invoice from its link with a required comment of up to 1,000 characters. The Invoice becomes **Rejected**, and the Provider sees the comment on top and only **Revise** (client meeting #4, 4 Dec 2026, slide 8).
- **Revise** opens the form with the comment pinned on top. **Save** is active when there is at least one Line item, also with no changes; Save makes the Invoice **Pending** again, with the same number and the same link, and starts a new 7 days, so the Provider doesn't tap **Generate link** again (client meeting #4, 4 Dec 2026, slide 9; BA decision, 7 Dec 2026).
- A Customer page that is open shows "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**; the link always shows the latest version (client meeting #4, 4 Dec 2026, slide 9).
- Was: Edit on a Sent Invoice returned it to Draft and the corrected Invoice was sent as a new Version.

#### FR-43: Invoice canceled with its Job
An Invoice becomes **Canceled** automatically when its Job is canceled; there's no separate Void action in the MVP (MVP Scope v1.1 Invoice status). Its link shows "This invoice was canceled." while the Job is Canceled (BA decision, 7 Dec 2026). When the Job is moved back to Active, the Invoice becomes **Pending** (FR-20); its link shows "This link has expired." until the Provider taps **Generate link**, and then the same link works again for 7 days with the same number (client meeting #4, 4 Dec 2026, slide 11).

#### FR-44: Tax on Invoices
Tax works as on Estimates (FR-27).

#### FR-45: Invoice list
Invoices are shown on the Invoices tab of the same screen as Estimates (FR-36), with number, Customer, total, date and status, grouped by created date and searchable as the Estimates tab, with **Add invoice** (FR-38) (client meeting #4, 4 Dec 2026, slide 1; BA decision, 7 Dec 2026).
- Only a Pending Invoice can be deleted, only in its form; a Rejected or Paid Invoice can't be deleted. A pop-up "Delete this invoice?" shows **Keep invoice** first and **Delete** below it (client meeting #4, 4 Dec 2026, slide 4).
- After the Invoice of a Job with an Approved Estimate is deleted, the Job shows "No invoice yet." and **Add invoice** again; a tap creates a new Pending Invoice at once with the approved Estimate's Line items and tax and a new number; the Estimate stays locked (client meeting #4, 4 Dec 2026, slide 5).
- **Out of the MVP:** copying an Invoice. It isn't in MVP Scope v1.1.

#### FR-46: Paid Invoices are locked
A Paid Invoice can't be edited, canceled or deleted, and its screen has no buttons (MVP Scope v1.1 Invoice management and actions; M20 7:13; client meeting #4, 4 Dec 2026, slides 7, 10). Refunds are Release 2 (FR-53).

### 4.8 Payments

**Description:** in the MVP the Customer pays on a simulated Payment page: no real money and no payment provider, but the full flow works, and Stripe can replace the page later. The Provider can mark an Invoice paid in cash with **Paid in cash**. Real card payments are Release 2 and the first priority if time allows (MVP Scope v1.1 Getting paid (simulated), Postponed Functionality; M20 9:51–11:19, 21:47, 22:08). Realises UJ-4 and UJ-5.

**Release 2:** online payments run through a third-party Payment gateway, whichever is simplest and cheapest to build, and **not PayPal** (T 58:21; TN Q-78; BR-20). The gateway handles card data, receipts and payouts (FR-49, FR-50, FR-53, FR-54).

#### FR-47: Customer pays on the Payment page (simulated)
**Pay {total}** on the Invoice's Customer link opens a simple Payment page with **Pay** and **Cancel**. **Pay** marks the Invoice Paid, completes the Job and emails the Provider. **Cancel** returns to the Invoice and changes nothing. The date and time of the payment are recorded (MVP Scope v1.1 Customer pays the invoice). Realises UJ-4.
- Real card payment on the Payment gateway's hosted page is Release 2 (MVP Scope v1.1 Postponed Functionality). No partial payments (BR-9).

#### FR-48: Paid status and no second payment
When the Customer taps **Pay** on the Payment page, or the Provider taps **Paid in cash** (FR-51), the Invoice becomes Paid (MVP Scope v1.1 Invoice status). Its link shows "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") with no buttons, and the Provider's Invoice shows a "Paid MM/DD/YYYY" row under Total (client meeting #4, 4 Dec 2026, slide 7). Realises UJ-4.

#### FR-49: Receipt
**Release 2** (MVP Scope v1.1 Postponed Functionality: real card payments).

After an online payment, the Customer gets a receipt from the Payment gateway (T 1:17:54).

#### FR-50: Connect a Payout account
**Release 2** (MVP Scope v1.1 Postponed Functionality: real card payments).

A Provider can connect their own Payout account at the Payment gateway from settings, at any time. The gateway runs its own identity checks `[ASSUMPTION — OQ-8]`.
- If the gateway later restricts the account, links stop offering Pay online and the Provider gets a Notification.

#### FR-51: Mark an Invoice as paid in cash
**Restored (v9).** Removed on 6 Nov 2026 (T 27:03, T 48:16, T 57:49), now back in the MVP. A Provider can mark an Invoice as paid in cash. It becomes Paid and the Job becomes Completed (MVP Scope v1.1 System users and use cases, Invoice status, Job status). Closes OQ-51.
- **Paid in cash**, an outlined button under Total, is on every Pending Invoice, before and after **Generate link** (client meeting #4, 4 Dec 2026, slide 10; BA decision, 7 Dec 2026).
- A tap opens the pop-up "Paid in cash?" with "Invoice I-0001 for Total $187.43", **Yes, paid** and **Cancel**. **Yes, paid** makes the Invoice Paid with a "Paid in cash MM/DD/YYYY" row, the date of the tap; it can't be undone (FR-46) (client meeting #4, 4 Dec 2026, slide 10).
- A payment by check is marked with the same **Paid in cash** (BA decision, 7 Dec 2026).

#### FR-52: Undo a manual Payment (removed)
**Removed (6 Nov 2026)** together with FR-51 (T 27:03, T 48:16, T 57:49). The ID stays reserved. FR-51 is restored in v9; a cash mark can't be undone: a Paid Invoice is locked (FR-46; client meeting #4, 4 Dec 2026, slide 10).

#### FR-53: Refunds and disputes
**Release 2** (MVP Scope v1.1 Postponed Functionality: refunds, disputes and duplicate payments).

Refunds are issued from the Payment gateway's dashboard, not in the app. When the gateway reports a refund or a dispute, the Invoice shows **Refunded**, **Partially refunded** or **Disputed**, and the Payments log adds a negative entry. Profit uses the net amount `[ASSUMPTION]`.

#### FR-54: Duplicate payment
**Release 2** (MVP Scope v1.1 Postponed Functionality: refunds, disputes and duplicate payments).

If an online payment arrives on an Invoice that's already Paid or Void, it's still logged and the Invoice's status doesn't change. The Invoice is flagged **Possible duplicate payment**, and the Provider gets a Notification with a link to refund it in the gateway `[ASSUMPTION]`.

#### FR-55: Payments log
**Out of the MVP.** It isn't in MVP Scope v1.1.

A Provider can see every Payment and refund in a list with date, Customer, Invoice number, amount, method (card) and Payment fee (T 1:38:39). Realises UJ-4 and UJ-5.
- An export of online Payments is available only through the Payment gateway's own tools (T 1:38:39). The product builds no export of its own (T 1:42:34).

### 4.9 Notifications

**Description:** the Provider must learn about what happens on Customer links. The client left the channel to the team: "see what the technology allows" (T 1:01:54).

#### FR-56: Provider Notifications
The Provider gets an **email** and an **in-app notification** when the Customer approves or rejects an Estimate (with the comment), rejects an Invoice (with the comment) or pays an Invoice through the link (MVP Scope v1.1 Email notifications, In-app notifications; M20 13:37, 14:04–15:58; client meeting #4, 4 Dec 2026, slides 7, 8; Epic 6 stories, 11 Dec 2026). Realises UJ-1, UJ-2 and UJ-4.
- **The email** comes from "HandyMate" to the account email. Its subject names the Customer and the Document, for example "Linda Brown approved estimate E-0001"; the text has "Hello,", one sentence on what happened, a box with the Job, Customer, Total and date (and the comment for a rejection), what to do next with one plain link **Open the job in HandyMate**, and the sign-off "Thanks, The HandyMate team". The link opens that Job, after sign-in if needed, and holds no sign-in token (Epic 6 stories, 11 Dec 2026).
- **In-app:** the bell in the header of the tab screens shows a red dot, with no number, while there are new notifications, and opens the Notifications list: only the new notifications, newest first, as cards that can't be tapped; they become read once the list is shown on the screen, and a list that failed to load marks nothing read (BA decision, 22 Dec 2026, per the team's answer; was: when the list opens); they disappear when the Provider leaves it. **See all estimates & invoices**, pinned above the bottom menu, opens Estimates & Invoices as from More. If there is time, red dots on the Estimates and Invoices tabs show documents whose status changed (Notifications mockups approved by the client, 15 Dec 2026). Was: a red badge with the unread count and tappable rows (Epic 6 stories, 11 Dec 2026); before that a Could `[OPEN — OQ-59]`.
- No email and no notification for the Provider's own actions (Paid in cash, Cancel job, Delete, Revise). If the email can't be sent, the Customer's action is still saved and the in-app notification is still created (Epic 6 stories, 11 Dec 2026).
- The other triggers (refund, dispute or possible duplicate payment, Payout account restricted, Subscription renewal failed) are Release 2. The bounce trigger no longer applies: the app sends no emails to Customers (MVP Scope v1.1 Postponed Functionality, Send an estimate).
- **Push notifications** are sent as well, but only when the Provider has added the app to their phone's home screen and allowed notifications. Email remains the guaranteed channel, and installing as a PWA stays the developers' option (NFR-2) `[ASSUMPTION]` (TN A-12). Push isn't in the MVP, and there's no "Add to Home Screen" hint (BA decision, 21 Dec 2026, as built; OQ-61 closed; was: whether push is in the MVP was open).

### 4.10 Expenses and Profit

**Description:** this is the product's main reason to exist next to Invoice Simple (T 16:35, T 20:32, T 1:14:48). The Provider logs what a Job cost and sees its Profit. The weekly and monthly overview (FR-59) is out of the MVP. Profit is visible only to the Provider (T 1:16:40; MVP Scope v1.1 Job profit). Realises UJ-6.

#### FR-57: Log Expenses
A Provider can add, edit and delete Expenses on a Job (T 1:16:52, T 1:57:01). Each has an **Expense name** (one line, up to 100 characters) and an **Amount** in USD, more than $0 and up to $999,999.99; a Job can have up to 20 Expenses (MVP Scope v1.1 Expenses on job; M20 11:33). Dates live in the Job, not on the Expense. Realises UJ-6.
- On the Job screen, the Expenses part comes after the Invoice: each Expense is a row with its name and amount, the newest at the bottom, then the **Total** of all Expenses; with more than 3 Expenses only the 3 newest show, with "Show all N expenses" to open the rest in place. **Add expense** is a text link under the card, as **Add visit**; with no Expenses the part shows "No expenses yet." as grey text in a white card, as the empty Estimate and Invoice parts (BA decision, 18 Dec 2026; was: grey text with no card, BA decision, 15 Dec 2026). At 20 Expenses **Add expense** disappears. Expenses can be added, edited and deleted whether the Job is Active, Completed or Canceled (Epic 6 stories, 11 Dec 2026).
- The New expense and Edit expense sheets, opened by **Add expense** and by tapping an Expense row (BUG-029, agreed with the client, 17 Dec 2026; was: Add and Edit expense), are bottom sheets with **Expense name \*** and **Amount \*** (grey hints on New expense: "What you paid for, like mulch or fuel." and "The amount you paid, including tax."). Errors show after Save, as in My Items, in red with ⓘ in the hint's place: "Add an expense name.", "This is too long. Please shorten it." (typing isn't cut off), "Keep the expense name on one line.", "Enter an amount more than $0."; a failed save shows the red "Couldn't save…" banner with **Try again**. **Delete** asks "Delete this expense?" / "It will be removed from this job." with **Keep expense** and **Delete** (Epic 6 stories, 11 Dec 2026).
- **Not in v1:** receipt photos, categories, and Expenses not tied to a Job (MVP Scope v1.1 Expenses on job; M20 11:33).
- Expenses belong to a Job (MVP Scope v1.1 Expenses on job; OQ-32 closed).

#### FR-58: Job Profit
Once the Job has an Invoice in any status (Pending, Rejected or Paid), the Job screen shows:
- Invoice (before tax): the Invoice total without the sales tax;
- Expenses: the Total of all the Job's Expenses, $0.00 when there are none;
- **Profit** = Invoice (before tax) − Expenses (MVP Scope v1.1 Job profit; M20 11:33).

They're recalculated on every change, also after the Invoice is Paid. Profit is visible only to the Provider. There's no profit forecast (MVP Scope v1.1 Job profit). Realises UJ-5 and UJ-6.
- **From the Invoice only.** An Estimate is never used, because it may never become an Invoice (client remark, 10 Dec 2026; was: from the Estimate while there's no Invoice, BA decision, 4 Dec 2026). With no Invoice, the Profit part shows only "The profit shows once this job has an invoice.", grey, in a white card as the other empty parts (Epic 6 stories, 11 Dec 2026; card: BA decision, 18 Dec 2026).
- With an Invoice, the Profit part shows "Invoice (before tax)", "Expenses" and the Profit in green, with a lock icon and "Only you see the profit." as a caption under the card (BA decision, 25 Nov 2026; caption under the card: BA decision, 18 Dec 2026). When the Expenses are larger than the Invoice total before tax, the result is a Loss in red, with the word and the minus sign, for example "Loss −$20.00" (BA decision, 24 Nov 2026). With no Expenses, the Profit is the whole Invoice before tax.
- **A Canceled Job has no Profit**: the part shows only "Profit isn't counted for a canceled job.", in the same card (BA decision, 18 Dec 2026); its Expenses stay and can be changed. When the Job is moved back to Active, the Profit is counted again from the Invoice; if the Invoice is deleted to change the Estimate, the hint shows until a new Invoice is created (Epic 6 stories, 11 Dec 2026). Was: calculated from the canceled Invoice (BA decision, 25 Nov 2026).
- It's always labelled "Profit" or "Loss", with no "Expected" label (MVP Scope v1.1 Job profit).

#### FR-59: Profit overview
**Out of the MVP.** MVP Scope v1.1 has only Job profit (FR-58).

For **this week** (Monday to Sunday) and **this month**, in the Provider's time zone, the Provider can see `[ASSUMPTION — OQ-5]`:
- Jobs **Completed** in the period, counted by their completion date, each with all its Expenses whatever their date. A Completed Job with no Invoice counts $0 invoiced;
- the totals for those Jobs: invoiced, Expenses, Payment fees and Profit;
- a separate line, **Costs on unbilled Jobs**, which adds up Expenses dated in the period on Jobs that are **not** counted above and are Canceled or have no Invoice;
- the list of Jobs with their Profit.

Realises UJ-6.
- Profit and Expenses never appear on any Customer-facing page or email.

### 4.11 Calendar

**Release 2.** The month calendar and the day view are postponed; upcoming Visits are shown on Home instead (FR-66) (MVP Scope v1.1 Postponed Functionality; M20 19:39–21:24). Tapping a Visit on Home opens its Job, as in FR-62 (BA decision, 30 Nov 2026).

**Description:** a very basic calendar of Visits, *"not like Google"* (T 1:02:40). The client's reference is the calendar in Workiz, from the team's competitor analysis (T 1:02:40). Dates are agreed with the Customer outside the app (T 1:01:54). Realises UJ-3.

#### FR-60: Month view
A Provider can see a month calendar with a dot on each day that has at least one Visit, and move between months.

#### FR-61: Day view
Tapping a day lists its Visit cards in time order (T 1:02:40, T 1:58:34). Each shows:
- the time window;
- the Customer;
- the Address;
- the purpose of the Visit (BA decision, 22 Dec 2026; was: the Visit type);
- the Job title;
- the Job status.

Visits of Completed and Canceled Jobs are greyed out `[ASSUMPTION]`. Realises UJ-3.

#### FR-62: Open a Job from a Visit
Tapping a Visit card opens its Job. Realises UJ-3.

### 4.12 Administration

**Release 2** (MVP Scope v1.1 Postponed Functionality: Admin tool; M20 17:42). The support contact (FR-65) is Release 2 too: Customer pages in the MVP have no support footer (BA decision, 21 Dec 2026; closes OQ-54, option b).

**Description:** Providers aren't verified. If someone complains, through the support email on Customer links (FR-65) or other channels, the client's staff can block the account (T 32:13, T 55:43). Only blocking was proposed by the client; the rest is `[ASSUMPTION — OQ-11]`.

#### FR-63: Block a Provider
An Admin can block a Provider account, with a reason (T 32:13). When an account is blocked:
- the Provider can't sign in, and gets an email with the reason and a support contact;
- Customer links still show the Document read-only, but online payment, approval and rejection are disabled, with "Contact {business name} directly";
- open checkouts are canceled;
- Subscription billing stops.

#### FR-64: Unblock and find Providers
An Admin can find a Provider by email or business name and unblock them. Admins:
- sign in separately, with two-factor authentication;
- have every block and unblock written to an audit log with who, when and why;
- can't see Private notes, Expenses or Profit.

#### FR-65: Support contact on Customer links (Release 2)
Every Customer link and Customer email shows the product's support email, so a Customer can report a Provider. Complaints arrive there and lead to FR-63 `[ASSUMPTION — OQ-11, OQ-19]` (TN A-23). Release 2, with FR-63: in the MVP Customer pages have no support footer, and there are no Customer emails (BA decision, 21 Dec 2026, as built; closes OQ-54, option b).

### 4.13 Home and navigation

**Description:** Home is the first screen the Provider sees. It replaces the Calendar for the MVP: it shows the next Visits, so the Provider sees the coming days as soon as the app opens (M20 20:03; MVP Scope v1.1 Main page, App navigation).

#### FR-66: Upcoming Visits on Home
Home is the first screen after opening the app. It lists the scheduled Visits for the next 3 days, today included (MVP Scope v1.1 Main page; M20 1:57, 20:03). Only Visits of Active Jobs are shown; the count and the empty state count only them (Story 3.8; BA decision, 22 Dec 2026; was: only in Story 3.8).
- The header shows today's date instead of a title, for example "Mon, Nov 23", and the notification bell on the right (FR-56; BA decision, 22 Dec 2026; was: only today's date). Above the Visits: "Here's what's next," with the business name under it, or "Here's what's next" alone with no name; with no Jobs yet, "Welcome," with the business name, or "Welcome" alone (BA decision, 30 Nov 2026).
- The 3 days are today, tomorrow and the day after tomorrow in the Provider's time zone from Settings, not the phone's. Visits are listed under "Visits in the next 3 days", nearest first; a Visit whose end time has passed isn't shown, and a Visit going on now is (BA decision, 30 Nov 2026).
- Home shows as many full Visit cards as fit on the screen without scrolling, usually 4, at least one, and never a cut-off card; the heading shows the count, for example "4 of 5" or "3 of 3", and has no count when there are no Visits (BA decision, 30 Nov 2026).
- The Home Visit card: on the left the day ("Today", "Tomorrow" or "Wed, Nov 25") and the time window; on the right the purpose, "Customer name · address" and the Job name; a thin vertical line between them and no ›. The purpose and the "Customer name · address" line wrap; the Job name takes one line and ends with "…". A Visit that ends the next day has no mark, for example "10:00 PM–1:00 AM" (BA decision, 30 Nov 2026). A Visit that started the day before and is still going on after midnight shows "Overnight" on the left instead of the day, with its time, for example "10:00 PM–1:00 AM", and is first in the list (BA decision, 1 Dec 2026).
- Tapping a Visit opens its Job (FR-62) with "‹ Home" to go back. **See all jobs** under the list opens the Jobs list on the Active tab (BA decision, 30 Nov 2026; answers OQ-67).
- Empty states: Jobs but no Visits, "No visits in the next 3 days." and "Tap Add job below to plan one.", with **See all jobs**; no Jobs at all, "No jobs yet." and "Tap Add job below to create your first one.", without **See all jobs**. No internet: only today's date, "Couldn't load.", "Check your signal and try again." and **Try again** (BA decision, 30 Nov 2026).
- Home has no button for creating a Job (only **Add job** in the bar), no calendar and no weekly or monthly Profit.

#### FR-67: Paid this month (out of the MVP)
Home shows the sum of Invoices marked Paid this month, simulated and cash, with no validation (MVP Scope v1.1 Paid invoices total; M20 1:57). It is a "Paid in <Month>" card at the bottom, above the bar, with the total including tax and the number of Invoices, for example "3 invoices"; the month is the current calendar month, so the total starts again from $0.00 on the 1st; with nothing paid yet it shows "$0.00" and "No invoices paid yet this month." It is part of the Home story (BA decision, 30 Nov 2026; answers OQ-68). **Out of the MVP:** the card isn't built (BA decision, 21 Dec 2026; was: Could).

#### FR-68: App navigation
Large labelled tabs at the bottom on a phone, and a side bar on a computer:
- Home, Jobs, **Add job** in the middle, Customers, More;
- More has two groups: Work (Estimates & Invoices, My Items) and Settings (Company profile, Tax & Time zone, Account) (BA decision, 22 Dec 2026: the screen name is "Tax & Time zone" everywhere; was: Tax & time zone);
- a Job can be created only from Add job;
- tabs appear as their screens are delivered;
- the header shows the title, and one level down "‹ <previous screen>"; there is no hamburger menu, side drawer or Calendar tab (Story 1.6, 1 Dec 2026); the tab screens have the notification bell for FR-56 (Epic 6 stories, 11 Dec 2026; was: no bell, Story 1.6).

(MVP Scope v1.1 App navigation; M20 1:57.) The label is "Add job", and the item is a blue pill button in the middle of the bar that opens the New Job form (FR-18) (BA decision, 24 Nov 2026; OQ-70 closed). UI texts on the Provider's screens use sentence case; only the tab and status names Active, Completed and Canceled always start with a capital, as in "Move to Active" (BA decision, 24 Nov 2026). The Estimates and Invoices screen (FR-36): it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79). The look of other new screens isn't in the sources `[OPEN — OQ-62]`.

## 5. Non-functional requirements

| ID | Area | Requirement | Source |
|---|---|---|---|
| NFR-1 | Platform | A responsive web app, designed mobile-first. Every Provider screen works from **360 px** wide and on desktop. QA tests mobile screens first. | T 39:18, T 1:41:20; 360 px `[ASSUMPTION]` |
| NFR-2 | Platform | No native app in v1. Installing as a PWA is optional and up to the developers. | T 1:41:20 |
| NFR-3 | Browsers | The two latest major versions of Safari on iOS, Chrome on Android, and Chrome, Edge and Safari on desktop. Customer links also open inside messaging and email apps. | MVP Scope v1.1 Non-functional requirements |
| NFR-4 | Devices | Out of the MVP with Photos (FR-39). Photos can be taken with the camera or picked from the gallery from within the web app. | T 1:39:53 |
| NFR-5 | Language | English (US) only. | T 1:26:50 |
| NFR-6 | Market, currency, formats | Nationwide US (T 13:20). USD only. Amounts shown as $1,234.56; dates as MM/DD/YYYY; times in 12-hour format. Each Provider has a time zone (FR-3). Event times are stored in UTC and shown in the Provider's time zone, on Customer links too. | USD derived from the client's answer: US market only, all amounts in dollars (T 13:20, T 28:52); formats a team decision (OQ-17) |
| NFR-7 | Security: accounts | HTTPS only. Passwords stored as salted hashes. Access tokens live 1 hour and are refreshed without the Provider noticing; refresh tokens live 7 days, so after 7 days without activity the Provider signs in again. The refresh token is renewed together with the access token, and earlier refresh tokens are revoked, so a stolen older token can't get a new access token. | HTTPS and hashes `[ASSUMPTION]`; session M30 D4; renewal and revocation M05 00:04:28–00:05:00 |
| NFR-8 | Security: isolation | Every request is checked against the signed-in Provider; a Provider can never read or change another Provider's data. Proven by an automated test. | MVP Scope v1.1 Non-functional requirements |
| NFR-9 | Security: Customer links | Tokens are random, at least 128 bits. Each link opens one Version only. A link works for 7 days from Generate link; Generate link on an expired Pending Document makes the same link work for another 7 days (BA decision, 7 Dec 2026). Approve and Reject need a form submission (POST) after an on-page confirmation, never just opening the link, because email scanners open links automatically. Link endpoints are rate-limited. Customer comments are stored and shown as escaped plain text. | `[ASSUMPTION]`; expiry MVP Scope v1.1 Non-functional requirements |
| NFR-10 | Security: payments | **Release 2** with real card payments. The MVP's simulated Payment page takes no card data and no money (MVP Scope v1.1 Getting paid (simulated)). Card data never touches our servers. Payment happens only on the Payment gateway's hosted page. Gateway events are verified with the gateway's signature and processed only once. | `[ASSUMPTION]`; addendum |
| NFR-11 | Privacy | Private notes, Expenses and Profit are never exposed through any Customer link or email. | T 1:16:40 (Profit); Private notes `[ASSUMPTION]` |
| NFR-12 | Privacy: Photos | Out of the MVP with Photos (FR-39). Photos are stored privately and served only through short-lived signed URLs, issued after the Customer link or session is checked. Location and other metadata (EXIF) is stripped on the server. A Photo stops loading when its Version is superseded, voided or blocked. | `[ASSUMPTION]` |
| NFR-13 | Performance | On 4G, Provider screens are usable within **3 s** and Customer links within **2 s**, at the 75th percentile. Not listed in MVP Scope v1.1 `[OPEN — OQ-64]`. | `[ASSUMPTION]` |
| NFR-14 | Performance: Photos | Out of the MVP with Photos (FR-39). Photos are compressed in the browser to at most 2 MB before upload. One Photo uploads within 10 s on 4G. | `[ASSUMPTION]` |
| NFR-15 | Availability | **99.5%** monthly uptime for Provider screens and Customer links. Maintenance happens 1–5 AM US Eastern. Not listed in MVP Scope v1.1 `[OPEN — OQ-64]`. | Team decision (OQ-19) |
| NFR-16 | Connectivity | No offline mode (T 1:06:34). If saving fails, what the Provider typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**. A failed delete, whatever is deleted, shows "Couldn't delete. Check your signal and try again." with **Try again** (BA decision, 21 Dec 2026). | message: Jobs stories (BA decision, 24 Nov 2026) |
| NFR-17 | Usability | Customer actions feel "as easy as texting": one link, one tap, no login (client brief). The Provider is someone around 60 who isn't comfortable with technology, so steps are kept to a minimum (T 1:21:49). Approved Estimate → sent Invoice takes **at most 3 taps**, not counting Photos. The Invoice is now created automatically (FR-37) `[OPEN — OQ-63]`. | 3 taps `[ASSUMPTION]` |
| NFR-18 | Accessibility | No special accessibility features and no voice features such as reading aloud: the Provider drives a car (T 1:21:49; TN Q-89). Layouts stay usable at 200% browser zoom and with the phone's large-text setting. Buttons and tap targets are at least 48 px. Full WCAG compliance is not required; only an enlarged text size. | Large text: the UX consultant (T 1:23:00), confirmed M30 D9; 48 px and 200% zoom MVP Scope v1.1 Non-functional requirements; WCAG M30 D9 (OQ-20) |
| NFR-19 | Data retention | Documents, Payments and Customers stay accessible for **at least 2 years**, including in Read-only mode. Nothing is deleted automatically in v1. | T 51:40 `[ASSUMPTION about "at least"]`; OQ-12 |
| NFR-20 | Email | System emails (email confirmation, password reset, notifications to the Provider) are sent from the product's own verified domain. The MVP sends no emails to Customers. | MVP Scope v1.1 Non-functional requirements, Send an estimate |
| NFR-21 | Concurrency | If a record changed on another device since it was opened, saving is refused with "This was changed on another device. Reload to see the latest." and **Reload**. Built in the MVP (BA decision, 21 Dec 2026; OQ-64 closed for NFR-21). | Message: Jobs stories (BA decision, 24 Nov 2026) |
| NFR-22 | Maintainability | The architecture is planned up front for the agreed scope, so later features don't need a rewrite. v1 stays single-user; a product for bigger businesses would be separate, and is considered only after the 1,500-paying-user goal (BR-15) is reached. | T 1:24:42, T 36:35; TN Q-84 |
| NFR-23 | Legal | Legal and regulatory compliance is owned by the client's legal department. The topics for its review are in the addendum. | T 57:09 |
| NFR-24 | Scalability | Plan the load for at least **1,500 paying Providers** in the first year after launch. The client's figure is a business goal, used here as the load target. Not listed in MVP Scope v1.1 `[OPEN — OQ-64]`. | TN Q-84; load target `[ASSUMPTION]` (TN A-33) |
| NFR-25 | Abuse limits | Nothing is blocked before the email is verified; only the FR-1 banner is shown (BA decision, 21 Dec 2026; OQ-56 closed; was: no Document is sent before the email is verified). Whether new or Trial accounts also get sending limits, for example Invoices per day, is open. | `[OQ-37]` |
| NFR-26 | Error messages | No error message reveals system details. The one exception: Sign in and Forgot password say when no account exists for the entered email (FR-1). Each message still tells the user what to do next. The back end returns business error codes, and the front end maps them to message texts. | M30 D6; M12 D4 |

## 6. Business rules

### 6.1 Numbers and rules from the client

| ID | Rule | Value | Source |
|---|---|---|---|
| BR-1 | Market | **The whole USA** from launch, not one state | T 13:20 |
| BR-2 | Trial | **14 days**, full access. Release 2 or not is open `[OPEN — OQ-55]`. | T 35:17 |
| BR-3 | Subscription | **One plan**, no tiers, no free features. **Price unclear:** the transcript reads "три-три долара на місяць" ("three-three dollars a month"), which could be $3, $3.30 or $33. Billing period unknown. Release 2 (MVP Scope v1.1 Postponed Functionality). | T 1:36:34, T 1:37:19, T 1:52:32; `[OQ-6]` |
| BR-4 | Our fee per Payment | **$0**. Release 2 (MVP Scope v1.1 Postponed Functionality). | T 1:07:40 |
| BR-5 | Payment fees | **Paid by the Provider**, at the gateway's rates. Whether a Provider can pass them on to the Customer depends on the gateway (T 1:08:25). It's not offered in v1 `[ASSUMPTION — OQ-25]`. Release 2 (MVP Scope v1.1 Postponed Functionality). | T 1:08:25, T 1:09:19 |
| BR-6 | Typical job | **Up to about $500**, done in **less than a day** | T 24:37, T 48:16 |
| BR-7 | How customers pay today | **99.9%** of target jobs are paid in cash or by check on completion | T 48:16 |
| BR-8 | Deposits or prepayment | **None** | T 48:16 |
| BR-9 | Partial payments | **None in v1** | `[ASSUMPTION — OQ-27]` |
| BR-10 | Price options per Estimate | **1** | T 1:32:28 |
| BR-11 | Discounts | **None.** The price changes only by editing Line items. | T 1:33:00 |
| BR-12 | Tax | **Set by the Provider:** tax name and rate in settings pre-fill each Document and can be changed there (FR-3, TAX-4). Tax is added on top (TAX-1). Each Line item is taxable or not (TAX-2). Estimates and Invoices work the same (TAX-3). No "deducted" option. The Provider is responsible for tax; the product doesn't check the rate. | T 29:34, T 43:06, T 43:17; TN Q-27; TAX-1–TAX-4 |
| BR-13 | Amount limits | Quantity > 0; unit price ≥ $0; tax 0–100% with up to 3 decimal places (M05 slide 9); tax rounded half-up to the cent. | Tax range M05 slide 9; the rest `[ASSUMPTION]` |
| BR-14 | Data retention | **At least 2 years** accessible. The client prefers no deletion. | T 51:40; OQ-12 |
| BR-15 | Success target | **1,500 paying users** within **12 months** of the production launch. Trial users don't count. | T 30:55, T 34:44, T 35:09, T 35:17 |
| BR-16 | Budget | **Tens of thousands.** The client didn't state a currency; USD is assumed `[ASSUMPTION]`. | T 1:00:37 |
| BR-17 | Launch date | **No deadline.** The launch must not fall on a major holiday such as Christmas or New Year. Services run all year round, so there's **no seasonality** to plan around. | T 13:20; TN Q-17 |
| BR-18 | Renewal grace period | **7 days** after a failed renewal. Release 2 (MVP Scope v1.1 Postponed Functionality). | `[ASSUMPTION]` |
| BR-19 | Who changes prices and dates | **Only the Provider** changes prices and Visit dates. The Customer only approves or rejects an Estimate and pays an Invoice; there's no counter-offer. | T 1:33:00, T 1:01:54; TN Q-22, Q-36, Q-39, Q-44 |
| BR-20 | Payment gateway | **Third-party, not PayPal.** The simplest and cheapest to integrate; the technical team chooses. Release 2 (MVP Scope v1.1 Postponed Functionality). | T 58:21; TN Q-54, Q-78 |
| BR-21 | Line items per Document | **At most 20** | MVP Scope v1.1 Estimate management and actions, Invoice management and actions; M20 6:32 |
| BR-22 | Expenses per Job | **At most 20** | MVP Scope v1.1 Expenses on job; M20 11:33 |
| BR-23 | Customer link lifetime | **7 days** | MVP Scope v1.1 Revise and resend, Non-functional requirements; M20 7:13 |
| BR-24 | Estimates and Invoices per Job | **One Estimate and one Invoice only.** An Invoice can be created without an Estimate (FR-38). | MVP Scope v1.1 Job card; M20 1:57 |
| BR-25 | Visits per Job | **At least 1, at most 5** | Client decision, 24 Nov 2026 |

### 6.2 Statuses and transitions

**Estimate.** Pending, Approved, Rejected and Canceled (E4S, 1 Dec 2026; was: Draft, Approved, Not approved and Canceled, MVP Scope v1.1 Estimate status). Labels: Pending grey, Approved green, Rejected amber, Canceled red. There's no Sent status in the MVP: Release 2 (MVP Scope v1.1 Postponed Functionality).

| From | To | Triggered by |
|---|---|---|
| Pending | Approved | The Customer approves (FR-31) |
| Pending | Rejected | The Customer rejects with a comment (FR-31) |
| Rejected | Pending | The Provider revises it and saves; same number and link (FR-34) |
| Any | Canceled | The Job is canceled (FR-35) |
| Canceled | Pending | The Job is moved back to Active; an earlier approval no longer counts (FR-20, FR-35) |

- An Approved Estimate creates a Pending Invoice automatically (FR-37).
- An Approved Estimate can't be edited or deleted; extra work goes into the Invoice (E4S 4.8; closes OQ-45).

**Invoice.** Pending, Rejected, Paid and Canceled (client meeting #4, 4 Dec 2026, slides 6–11; was: Draft, Paid and Canceled, MVP Scope v1.1 Invoice status). Labels: Pending grey, Rejected amber, Paid green, Canceled red.

| From | To | Triggered by |
|---|---|---|
| — | Pending | Created on approval (FR-37), or saved after **Add invoice** (FR-38) |
| Pending | Paid | The Customer pays on the Payment page (FR-47), or the Provider taps **Paid in cash** (FR-51) |
| Pending | Rejected | The Customer rejects it with a comment (FR-42) |
| Rejected | Pending | The Provider revises it and saves; same number and link, a new 7 days (FR-42) |
| Pending, Rejected | Canceled | The Job is canceled (FR-43) |
| Canceled | Pending | The Job is moved back to Active (FR-20, FR-43) |

- A Pending Invoice can be edited and deleted (FR-42, FR-45); a Rejected Invoice is changed only with **Revise**.
- A Paid Invoice can't be edited, canceled or deleted (FR-46).
- **Flags on a Paid Invoice:** Refunded, Partially refunded, Disputed, Possible duplicate payment (FR-53, FR-54). Release 2.
- Invoices have no Overdue status in v1 (OQ-9).

**Job.** Active, Completed and Canceled (MVP Scope v1.1 Job status; M20 5:24–5:43).

| Change | By |
|---|---|
| New Job → Active | The system, when the Job is created (FR-18) |
| Active → Completed | The system, when the Invoice becomes Paid (FR-21) |
| Active → Canceled | The Provider, with **Cancel job** in the **…** menu, after a confirmation; the cancel date is recorded (FR-20) |
| Canceled → Active | The Provider, with **Move to Active** in the **…** menu, without a confirmation (FR-20) |

- The Provider can't set Completed by hand. Completed is set when the Invoice is Paid, and the payment date is recorded. A Completed Job can't be edited, deleted or canceled (BA decision, 24 Nov 2026).
- A Canceled Job can't be edited or deleted. Canceling a Job or moving it back to Active doesn't change its Visits or Expenses (BA decision, 24 Nov 2026).

**Subscription** `[ASSUMPTION]`. Release 2 (MVP Scope v1.1 Postponed Functionality).

| State | Meaning | Next |
|---|---|---|
| Trialing | First 14 × 24 hours | → Active (subscribed) or → Expired (Trial ends, FR-5) |
| Active | Paid period running | → Past due (renewal failed) or → Expired (canceled, at the end of the paid period) |
| Past due | 7-day grace period, full access | → Active (card fixed) or → Expired |
| Expired | Read-only mode | → Active (subscribes) |

### 6.3 Who can do what

| Action | Provider | Customer | Admin | System |
|---|---|---|---|---|
| Manage Company profile, Customers, Catalog, Jobs, Visits, Expenses | ✅ not in Read-only mode (Release 2) | — | — | — |
| Create, edit, share by link or delete Documents | ✅ not in Read-only mode (Release 2) | — | — | — |
| View one Version; approve or reject an Estimate | — | ✅ via its link | — | — |
| Pay an Invoice on the simulated Payment page, or reject it with a comment | — | ✅ via its link | — | — |
| Mark an Invoice paid in cash (**Paid in cash**) | ✅ | — | — | — |
| Mark an Invoice Paid after the Payment page | — | — | — | ✅ |
| Set refund and dispute flags (Release 2) | — | — | — | ✅ from gateway events |
| Cancel an Active Job | ✅ | — | — | — |
| Move a Canceled Job back to Active | ✅ | — | — | — |
| Set a Job to Completed | ❌ (BA decision, 24 Nov 2026) | — | — | ✅ when the Invoice is Paid |
| See Profit, Expenses and Private notes | ✅ | ❌ never | ❌ never `[ASSUMPTION]` | — |
| Block, unblock or find a Provider (Release 2) | — | — | ✅ | — |
| Switch an account to Read-only mode (Release 2) | — | — | — | ✅ (§6.2 Subscription) |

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

The MVP is defined by MVP Scope v1.1, agreed with the client on 20 Nov 2026. MVP Scope v1.1 marks Account, Company profile and Customers as done, and the rest as planned.

- **In the MVP:** FR-1–FR-4, FR-11–FR-13, FR-15–FR-18, FR-20–FR-22, FR-23, FR-24–FR-32, FR-34–FR-38, FR-40–FR-48, FR-51, FR-56 (email), FR-57, FR-58, FR-66, FR-68.
- **Could:** none; FR-67 is out of the MVP (BA decision, 21 Dec 2026; was: Could). FR-56 in-app notifications are now in the MVP (Epic 6 stories, 11 Dec 2026).
- **Open (§11):** FR-5 (OQ-55) (BA decision, 22 Dec 2026; was: also FR-33 and FR-42 under OQ-48, closed: FR-42 is in the MVP and FR-33 is not needed).
- **Release 2:** FR-6–FR-10, FR-49, FR-50, FR-53, FR-54, FR-60–FR-64.
- **Out of the MVP:** FR-39, FR-55, FR-59, and copying Estimates and Invoices (FR-26, FR-36, FR-45).
- **Removed:** FR-14, FR-19, FR-33 (not needed, 1 Dec 2026), FR-52 (6 Nov 2026) (BA decision, 22 Dec 2026; was: FR-14, FR-19).

### 8.2 Out of scope for MVP

| Item | Status | Reason |
|---|---|---|
| Templates of saved Line items | Deferred | Copying is enough for now (T 47:21); copying is out of the MVP too (MVP Scope v1.1) |
| Good / better / best options | Deferred | Backlog; could be added during development if there's time (T 1:31:18, T 1:32:03) |
| Customer name or e-signature on approval | Deferred | "Too much for the first release" (T 21:33) |
| Reminders to book the next service | Deferred | Unknown frequency, could feel like spam (T 1:13:09) |
| Review requests | Deferred | Needs a third-party integration (T 1:14:12) |
| Filling in Estimates by voice | Deferred | A "future feature" (T 1:24:30) |
| Installable app (PWA) | Deferred; developers' option | T 1:41:20 |
| Sending from the app (email or text) | Out of the MVP | The Provider copies the link and shares it in any app (MVP Scope v1.1 Send an estimate; M20 7:13) |
| Changing the account email | Release 2 | Rarely used (M30 D8; MVP Scope v1.1 Postponed Functionality) |
| Real card payments (Stripe) | Release 2 | Simulated Payment page in the MVP; first priority if time allows (MVP Scope v1.1 Postponed Functionality; M20 21:47, 22:08) |
| Subscription; Read-only mode | Release 2 | MVP Scope v1.1 Postponed Functionality; M20 11:19. Trial: `[OPEN — OQ-55]` |
| Admin tool | Release 2 | MVP Scope v1.1 Postponed Functionality; M20 17:42 |
| Refunds, disputes, duplicate payments | Release 2 | MVP Scope v1.1 Postponed Functionality |
| Month calendar and day view | Release 2 | Replaced by Upcoming Visits on Home (MVP Scope v1.1 Postponed Functionality; M20 20:03) |
| Dark theme | Release 2 | MVP Scope v1.1 Postponed Functionality; M20 17:42 |
| Customer history on the Customer card | Release 2 | The Jobs list shows it (MVP Scope v1.1 Postponed Functionality) |
| Estimate and Invoice status labels on the Job row | Release 2 | MVP Scope v1.1 Postponed Functionality |
| "Sent" status | Release 2 | MVP Scope v1.1 Postponed Functionality |
| Photos on Invoices | Out of the MVP | MVP Scope v1.1 Invoice card |
| Weekly and monthly Profit overview | Out of the MVP | MVP Scope v1.1 has only Job profit |
| Copying Estimates and Invoices | Out of the MVP | Not in MVP Scope v1.1 |
| Payments log | Out of the MVP | Not in MVP Scope v1.1 |
| "Pay {business name} directly" box | Out of the MVP | Every Invoice link offers Pay {total} (MVP Scope v1.1 Invoice (Customer's flow)) |
| Profit forecast ("Expected") | Out of the MVP | MVP Scope v1.1 Job profit |
| Reminders for unanswered Estimates and unpaid Invoices | Not in v1 | `[ASSUMPTION — OQ-26]` |
| Partial payments, bank transfers | Not in v1 | `[ASSUMPTION — OQ-27]` |
| Deposits, discounts | Rejected | Small jobs paid on completion (T 48:16, T 1:33:00) |
| Importing phone contacts | Rejected | Not possible from a web app (T 49:25) |
| License number on Documents | Rejected | Can't be verified (T 1:28:27); legal questions are owned by the client (T 57:09). OQ-29 closed. |
| Accounting or tax reports, data export | Rejected | T 29:34, T 1:42:34 |
| Offline mode, localisation, teams | Rejected | T 1:06:34, T 1:26:50, T 36:35 |
| Voice features such as reading aloud; a version for visually impaired users | Rejected | The Provider drives a car (TN Q-89) |
| PayPal | Rejected | TN Q-78 |

**Release 2 order.** If the team has time after the MVP, card payments come first, at least studying the Stripe integration (M20 21:47, 22:08; MVP Scope v1.1 Postponed Functionality). The order of the rest is ranked by the team `[OPEN — OQ-65]`.

`[NOTE FOR PM]` FR-29 keeps each sent Version for integrity and as approval evidence. This is **not** the customer-facing negotiation history from the research; the Customer only ever sees the latest Version. If OQ-2 lands on "re-approve after extra work", Versions already support it.

## 9. Success metrics

**Pilot signals (MVP)** (MVP Scope v1.1 The goal)
- time from sign-up to the first Estimate link (aim: under 15 minutes);
- the share of shared Estimates the Customer approves or rejects;
- the share of Completed Jobs with at least one Expense.

MVP Scope v1.1 also lists "share of Invoices paid by card through the link" and "how often Providers open the weekly and monthly Profit", but card payments are Release 2 and the Profit overview is out of the MVP `[OPEN — OQ-46]`.

SM-1, SM-2 and SM-C1 depend on the Subscription and can be measured only from Release 2. SM-5 and SM-7 depend on the Profit overview and on online payments, which aren't in the MVP.

**Primary**
- **SM-1: Paying Providers.** Accounts in Subscription state Active or Past due with at least one successful Subscription charge, counted monthly. **Target: 1,500 within 12 months of the production launch** (BR-15). Validates the product as a whole and FR-5 to FR-10.

**Secondary** `[ASSUMPTION — targets written by the AI agent, not set by the client]`
- **SM-2: Trial-to-paid conversion.** The share of Trials that become a Subscription within 30 days of sign-up. Target ≥ 15%. Validates FR-1 to FR-10.
- **SM-3: Time to first sent Estimate.** Median time from sign-up to the first Estimate sent. Target ≤ 15 minutes. Validates FR-2, FR-11, FR-17, FR-26 and FR-28.
- **SM-4: Jobs with cost data.** The share of Completed Jobs with at least one Expense. Target ≥ 50%. Validates FR-57 to FR-59.
- **SM-5: Profit drives retention (thesis test).** 90-day paid retention for Providers who opened the Profit overview at least twice in their first month, compared with those who didn't. Target: at least **10 percentage points higher**. Validates FR-58 and FR-59, and the thesis in §1.
- **SM-6: Estimate response rate.** The share of shared Estimates approved or rejected within 7 days. Target ≥ 70%. Validates FR-28 to FR-32, and tests sharing by link (OQ-3).
- **SM-7: Invoices paid online.** The share of Paid Invoices paid online by link, out of all Paid Invoices. No target yet: the first 3 months set the baseline (TN A-35). Validates FR-41 and FR-47 to FR-50.
- **SM-8: Time to payment.** Median time from Estimate sent to Invoice Paid, and from Invoice sent to Invoice Paid. No target yet: the first 3 months set the baseline (TN A-35). Validates the core flow from FR-28 to FR-48.

**Counter-metrics (do not optimise; act when they cross the alert level)**
- **SM-C1: Monthly churn of paying Providers.** Alert above 8% a month. Counterbalances SM-1, which could otherwise be reached through heavy trial volume.
- **SM-C3: Emails per Customer per Job.** Alert above 4. Counterbalances SM-6: more emails risk the spam folder. Not applicable in the MVP: the app sends no emails to Customers (NFR-20).
- **SM-C4: Taps from Approved Estimate to sent Invoice.** Alert above 3 (NFR-17; OQ-63). Guards simplicity against feature growth.
- **SM-C5: Features per screen.** The number of actions and fields on each Provider screen, reviewed at every release. It should not grow; any increase needs a reason. Simplicity is the product's main promise (T 1:21:49; TN A-36).

## 10. Risks

1. **Demand isn't validated.** No real Provider has been interviewed (T 1:10:10). Free invoicing apps exist (T 1:19:13).
2. **Payment outside the app.** Today most jobs are paid in cash or by check (BR-7; T 27:03, T 48:16). If Customers keep paying that way, their Invoices stay unpaid in the app. In the MVP the Provider can mark a cash payment (FR-51), so such Invoices can be Paid in the app. Watch SM-8.
3. **Sharing by link vs "as easy as texting".** The client's original bar was texting-level ease, and in the MVP the Provider shares each link in any app, such as text or a messenger (MVP Scope v1.1 Send an estimate). Customer email is still required (MVP Scope v1.1 Customer card).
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
| OQ-1 | Earlier withdrawn as not applicable: the app took payment online by link (T 27:03, T 48:16, T 57:49). **Closed on 2026-11-23** (MVP Scope v1.1 Invoice status, System users and use cases): the Provider marks an Invoice as paid in cash (FR-51). Checks and the other details: OQ-51. | Data model | Client | FR-51, FR-52 | 1 |
| OQ-2 | **Answered on 2026-12-01** (E4S 4.8): extra work found after approval goes into the Invoice, which can be edited. When extra work is found after approval: edit and re-approve, a new Estimate, or add it to the Invoice? Should Estimates allow photos of the problem? Editing an Approved Estimate is OQ-45. | Flow | Client | FR-34 to FR-37 | 4 |
| OQ-3 | **Closed on 2026-11-23** (MVP Scope v1.1 Send an estimate, Customer card; M20 7:13): Documents are shared by a link the Provider copies and sends in any app; sending by email is out of the MVP. Customer email is still required (M12 D7). An On-site contact field holds whoever meets the Provider on site (M12 slides 5–6, D7; this replaces the earlier rule that such a person goes into the Private notes, T 1:10:10). | Flow | Client | FR-11, FR-28, FR-41 | 7 |
| OQ-4 | **Closed on 2026-11-23** (MVP Scope v1.1 Job card, Job actions, Invoice management and actions; M20 1:57, 7:13): a Job is created first, with Add job; an Invoice can be created directly in the Job without an Estimate; one Estimate and one Invoice per Job. | Data model | Client | FR-18, FR-19, FR-38, Glossary | 3 |
| OQ-5 | **Closed on 2026-11-23** (MVP Scope v1.1 Job profit, Expenses on job; M20 11:33): Profit = Invoiced (before tax) − Expenses; no Payment fees in the MVP; Expenses only on a Job; the weekly and monthly overview (FR-59) is out of the MVP. | Data model | Client | FR-57 to FR-59 | 5 |
| OQ-6 | What is the final price and billing period? **Changed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality; M20 11:19): Subscription is Release 2. | Config | Client | BR-3, FR-6 | 6 |
| OQ-7 | Does the Trial need a card? **Changed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality): Subscription is Release 2; whether the Trial is too is OQ-55. | Flow | Client | FR-5 | 6 |
| OQ-8 | Each Provider has their own Payout account, connected at any time: confirm. Who covers chargebacks? **Changed on 2026-11-23** (MVP Scope v1.1 Invoice status, Postponed Functionality): the Payout account and chargebacks are Release 2; an Invoice paid in cash is marked Paid by the Provider (FR-51), and the "Pay {business name} directly" box is out of the MVP. | Flow | Client + Team | FR-41, FR-50 | 2 |
| OQ-9 | Confirm Draft, Sent, Canceled and Void, and the Job status Canceled. Do Estimates expire (for example after 30 days)? Is an Overdue status needed for Invoices? **Changed on 2026-11-23** (MVP Scope v1.1 Estimate status, Invoice status, Job status, Revise and resend; M20 7:13): Estimate Draft / Approved / Not approved / Canceled; Invoice Draft / Paid / Canceled, no Void; Job Active / Completed / Canceled; no Sent status in the MVP; links work 7 days. **Changed later** (E4S 4.8–4.9, 1 Dec 2026; client meeting #4, 4 Dec 2026; recorded on 22 Dec 2026): Estimate Pending / Approved / Rejected / Canceled; Invoice Pending / Rejected / Paid / Canceled. Still open: Overdue. | Data model | Client | §6.2 | 13 |
| OQ-10 | Are repeating Visits needed for regular Customers (weekly mowing, quarterly filters)? | Flow | Client | FR-22 | 9 |
| OQ-11 | Who handles complaints? Is an Admin screen needed in the MVP, or will a script with an audit log do? **Changed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality; M20 17:42): the Admin tool is Release 2. | Flow | Client | FR-63, FR-64 | 11 |
| OQ-12 | Is "2 years" a minimum retention or a visible window in lists? How long is data kept after Read-only mode starts? Do links keep working in Read-only mode? **Changed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality): the Read-only part is Release 2. | Later | Client | FR-9, NFR-19 | 12 |
| OQ-13 | Notification channel. The client left the channel to the team (T 1:01:54); in-app plus email was written by the AI agent while drafting the documents. Confirm with the developers. **Changed on 2026-11-23** (MVP Scope v1.1 Email notifications, In-app notifications; M20 13:37, 15:58): email is confirmed. In-app is a Could: OQ-59. **Changed on 2026-12-11** (Epic 6 stories; recorded on 22 Dec 2026): in-app notifications are in the MVP (FR-56, Story 6.7). | Config | Team | FR-56 | 7 |
| OQ-14 | **Closed:** email and password only (M30 D12). | Flow | Client + Team | FR-1 | — |
| OQ-15 | Should Expenses have receipt photos or categories? The client mentioned receipts (T 16:35) but didn't decide. **Closed on 2026-11-23** (MVP Scope v1.1 Expenses on job; M20 11:33): no categories and no receipt photos in the MVP. | Later | Client | FR-57 | — |
| OQ-16 | Which browsers and phones must be supported? **Closed on 2026-11-23** (MVP Scope v1.1 Non-functional requirements): the two latest versions of Safari on iPhone, Chrome on Android, and Chrome, Edge and Safari on computers; Customer links also open inside messaging and email apps. | Config | Team | NFR-3 | — |
| OQ-17 | **Closed:** USD only, derived from the client's answer (T 13:20, T 28:52); US formats a team decision. | Config | Client | NFR-6 | — |
| OQ-18 | Should Customer links expire, for example becoming read-only 90 days after Paid? **Closed on 2026-11-23** (MVP Scope v1.1 Revise and resend, Non-functional requirements; M20 7:13): a link works for 7 days. The details are OQ-66. | Later | Team + Legal | NFR-9 | — |
| OQ-19 | What is the support channel for Providers? *Closed part:* 99.5% uptime is a team decision. | Later | Client | NFR-15, FR-63 | — |
| OQ-20 | **Closed:** full WCAG compliance is not required; only an enlarged text size (M30 D9). | Later | Legal | NFR-18 | — |
| OQ-21 | **Closed:** tax added on top; each Line item taxable or not, one rate; same on Estimates; rate changeable per Document (TAX-1–TAX-4). No "deducted" option (team decision). | Data model | Client | FR-3, FR-27, BR-12 | 8 |
| OQ-22 | What must an Invoice show: number format, due date or payment terms, notes? **Closed on 2026-12-08** (client meeting #4, 4 Dec 2026, slide 6; BA decision, 8 Dec 2026): the Invoice shows its number I-0001, "Created MM/DD/YYYY · Due on receipt"; there is no separate due date and no notes. | Config | Client | FR-40 | 10 |
| OQ-23 | **Closed:** product name HandyMate, agreed with the client on 2026-11-18; stack and hosting are chosen by the developers. | Later | Client + Team | — | — |
| OQ-24 | **Withdrawn: not applicable.** The Provider sets each Catalog item's price (T 41:04, T 42:33); parts costs are Expenses (FR-57). | Data model | Client | FR-16, FR-58 | — |
| OQ-25 | May Providers pass Payment fees to the Customer? Some states ban surcharges. **Changed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality): Release 2, with real card payments. | Later | Client + Legal | BR-5 | — |
| OQ-26 | Should there be reminders for unanswered Estimates and unpaid Invoices? | Later | Client | FR-28, FR-41 | — |
| OQ-27 | Partial payments, and bank transfers (which can fail days later)? | Later | Client | FR-47, BR-9 | — |
| OQ-28 | **Withdrawn: not applicable.** The client's "don't delete" is about the system keeping documents for 2 years (T 50:55–51:40), not about deletion by the Provider. Privacy requests are for the client's legal department (NFR-23, T 57:09). | Later | Legal | NFR-19 | — |
| OQ-29 | **Closed:** no license number on Documents, licenses aren't verified; legal questions are owned by the client (T 1:28:27, T 55:43, T 57:09). | Later | Legal | FR-3 | — |
| OQ-30 | Job statuses: keep Created, Scheduled, In progress, Completed, or use Joist-style Active / Complete instead? (TN OQ-08 point 6) **Closed on 2026-11-23** (MVP Scope v1.1 Job status; M20 5:24–5:43): Active / Completed / Canceled. The details are OQ-52. | Data model | Client | FR-20, FR-21, FR-59, §6.2 | — |
| OQ-31 | Can a Visit exist without a Job, for example a first Estimate visit? (TN OQ-08 point 5) **Closed on 2026-11-23** (M20 20:03; MVP Scope v1.1 Job card): Visits live inside a Job. | Data model | Client | FR-22, FR-60 to FR-62 | — |
| OQ-32 | Are Expenses linked to the Invoice instead of the Job, as in Joist? (TN OQ-08 point 7) **Closed on 2026-11-23** (MVP Scope v1.1 Expenses on job; M20 11:33): Expenses belong to a Job. | Data model | Client | FR-57 to FR-59 | — |
| OQ-33 | Should the app ask the Provider "Is the job completed?", for example after a Visit? (TN OQ-16) See also OQ-52. | Flow | Client | FR-20, FR-21 | — |
| OQ-34 | Can the Provider add a Visit to their phone's calendar? (TN OQ-15) | Flow | Client | FR-22 | — |
| OQ-35 | Does an Estimate have a validity period ("valid until") and a notes field? (TN OQ-13; expiry behaviour is in OQ-9) **Changed on 2026-11-23** (MVP Scope v1.1 Revise and resend): the link works 7 days. Still open: a "valid until" date on the Estimate and a notes field. | Flow | Client | FR-26, FR-28, FR-30 | — |
| OQ-36 | Does the Provider preview the Estimate "through the Customer's eyes" before sending? (TN OQ-14) **Closed on 2026-11-23** (MVP Scope v1.1 Estimate management and actions, Invoice management and actions): a Preview action on Estimates and Invoices. **Changed on 2026-11-30** (E4S 4.1, 4.6; recorded on 22 Dec 2026): there's no separate Preview; the form and the Estimate or Invoice screen look like the Customer's page. | Flow | Client | FR-27, FR-28 | — |
| OQ-37 | Should new or Trial accounts have limits against abuse beyond a verified email, for example a daily limit on sent Invoices, or do we rely only on blocking after a complaint? (TN OQ-37) | Flow | Client | FR-1, FR-63, NFR-25 | — |
| OQ-38 | Does the Customer card show the history of Estimates, Invoices and Payments? Can the Provider call or message the Customer from the card? (TN OQ-17) **Changed on 2026-11-23** (MVP Scope v1.1 Customer card, Postponed Functionality; M20 17:42): the Customer's history on the card is Release 2. Still open: call or message actions. | Flow | Client | FR-11 | — |
| OQ-39 | **Closed on 2026-12-22** (BA decision, 22 Dec 2026, as built; MI19): there's no default; every item in My Items has a required Tax status, Taxable or Not taxable, and a Line item is taxed when its item is Taxable. Was open. When the Provider adds a new Line item to a Document, is it taxable or not taxable by default? | Flow | Client | FR-27 | — |
| OQ-40 | Who owns the accounts for hosting, the domain and the email service: the client's company, or the team until launch? | Later | Client | NFR-23 | — |
| OQ-41 | **Closed:** the logo limit is 1 MB (M12 D8). | Data model | Client | FR-3 | — |
| OQ-42 | What can the Provider delete himself: unsent draft Estimates and Invoices; sent Estimates and Invoices; a Customer card with sent Documents or Payments; a Job with sent Documents or Payments? The client said only that the system doesn't delete documents for 2 years (T 51:40). *Answered part:* a Customer with sent Documents is archived, not deleted (M12 D6). **Changed on 2026-11-23** (MVP Scope v1.1 Job actions, Delete an estimate, Delete or archive a customer; M20 5:43, 7:13): a Job can be deleted only if its Documents are Drafts; only a Draft Estimate can be deleted; only a Customer without linked and shared Documents can be deleted. What "shared" means without a Sent status is OQ-50. **Changed on 2026-12-17** (BA decision): only a Customer with no Jobs can be deleted; any Customer can be archived. | Data model | Client | FR-15, FR-25, FR-36, FR-45 | — |
| OQ-43 | When is the dark theme delivered, and what does it cover? The client asked that the app follow the phone's light or dark setting (M12 D9); the team proposes the scope and timing. **Closed on 2026-11-23** (MVP Scope v1.1 Postponed Functionality; M20 17:42): Release 2. | Later | Team | DESIGN.md, EXPERIENCE.md | — |
| OQ-44 | A Customer added by hand on a Job: which fields are required, and does "Save to Customers" apply? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): **New customer** on a Job opens the existing Customer form with all its fields, rules and checks (name and email required, phone not required, client decision, 24 Nov 2026). The Customer is saved to Customers at once and stays even if the Job isn't saved. There is no "added by hand" or "Save to Customers" variant. | Data model | Client | FR-18, FR-11 | — |
| OQ-45 | **Closed on 2026-12-01** (E4S 4.4, 4.8): an Approved Estimate can't be edited or deleted. Was open. **Open.** Editing an Approved Estimate. MVP Scope v1.1 Estimate status: "Approved estimate becomes Draft after it was edited by provider (TBD)"; the PRD says an Approved Estimate can't be edited. Options: (a) Approved can't be edited (extra work per OQ-2); (b) editing returns it to Draft. If (b): what happens to the Draft Invoice created on approval, and to the Customer's old link? Related to OQ-2. | Flow | Client | §6.2 Estimate, FR-34, FR-37 | — |
| OQ-46 | **Open.** Pilot signals. MVP Scope v1.1 lists "share of Invoices paid by card through the link" and "how often Providers open the weekly and monthly Profit", but card payments are Release 2 and the Profit overview is out of the MVP. Options: (a) replace them with the share of Invoices paid through the link (simulated) against cash; (b) drop both; (c) keep them and ask the client. Are SM-1 to SM-8 kept for the product, or replaced for the MVP? | Later | Client + Team | §9 | — |
| OQ-47 | **Closed on 2026-12-01** (E4S 4.3): 0% is valid; a Document with a Taxable item can't be saved at 0% or without a rate, and the "Set up tax rate" pop-up on Save sends to Settings. Was open. **Open.** Tax required to save a Document. MVP Scope v1.1: "cannot be saved without a tax rate. A notification prompts the user to fill in the tax form"; earlier, Documents could be created with no tax (M05 slide 9). Is 0% a valid rate? Is the "tax form" the Tax settings or the Document's tax? What is the prompt text? | Flow | Client | FR-27, FR-3 | — |
| OQ-48 | **Closed on 2026-12-07** (client meeting #4, 4 Dec 2026, slides 2, 9): a Pending Invoice is edited directly, with the same number and link; a Rejected Invoice is revised and becomes Pending again; one link always shows the latest version. **Closed for Estimates on 2026-12-01** (E4S 4.4, 4.6, 4.7): a Pending Estimate is edited directly; one link always shows the latest version; no Withdraw. Was open. **Open.** Editing and Versions without a "Sent" status. Can a Draft whose link was generated still be edited? Does an edit create a new link and Version, and what does the old link show? Is Withdraw (FR-33) still needed? Can an Invoice be edited after its link was shared (FR-42)? Does the timeline say "Version n sent" or "link generated"? What creates a Version? | Data model | Client + Team | Glossary "Version", FR-29, FR-33, FR-42 | — |
| OQ-49 | **Closed on 2026-12-01** (E4S 4.11): after Revise and Save the Estimate is Pending again; the status word is "Rejected". **Partly answered on 2026-11-24** (BA decision, 24 Nov 2026): the status word is "Not approved". **Still open:** after the Provider revises the Estimate and shares a new link, does it go back to Draft? | Flow | Client | §6.2 Estimate, FR-31, FR-34 | — |
| OQ-50 | **Closed for a Job with a Pending Estimate on 2026-12-01** (E4S 4.12): it can be deleted even if a link was generated; the link shows "This link has expired." **Closed for Customers on 2026-12-17** (BA decision): a Customer can be deleted only with no Jobs, so "shared" no longer matters for a Customer; any Customer can be archived. **Closed for Jobs on 2026-12-22** (BA decision, 22 Dec 2026; E4S 4.12; Story 5.8): a Job with a Pending Estimate or Invoice can be deleted even if a link was generated; the link then shows "This link has expired." Was open. "Linked and shared documents" without a Sent status for a Job. Is a Draft whose link was generated "shared"? Can such a Job still be deleted? | Data model | Client | FR-15, FR-25 | — |
| OQ-51 | **Closed on 2026-12-07** (client meeting #4, 4 Dec 2026, slide 10; BA decision, 7 Dec 2026): cash also covers checks; a confirmation "Paid in cash?" with **Yes, paid** and **Cancel**; the payment date is the date of the tap; the mark can't be undone (a Paid Invoice is locked); the Invoice shows "Paid in cash MM/DD/YYYY". Was open. Cash payment details. Does "cash" also cover checks? Can a cash mark be undone (FR-52), given that a Paid Invoice can't be edited or canceled? Is the payment date entered, or is it the moment of the tap? Is there a confirmation? How is the method shown? | Flow | Client | FR-51, FR-52, FR-46 | — |
| OQ-52 | Job status details: manual Completed, reopening a Canceled Job, canceling a Job with a Paid Invoice, the completion date. **Closed on 2026-11-24** (BA decision, 24 Nov 2026): there is no manual Completed; Completed is set when the Invoice is Paid, and the payment date is recorded. A Completed Job can't be edited, deleted or canceled (no **…** button). A Canceled Job can be moved back to Active, without a confirmation; its Estimate and Invoice become Draft, and the earlier approval no longer counts. The cancel date is recorded. | Flow | Client | FR-20, FR-21, §6.2 Job, §6.3 | — |
| OQ-53 | Job list gaps: Jobs with no Visit or only past Visits, grouping of the Completed and Canceled tabs, what search matches, "up to 5" per screen. **Closed on 2026-11-24** (BA decision, 24 Nov 2026): Jobs always have at least one Visit. The Active tab groups Jobs into Today, Tomorrow, Later this week, Next week and Upcoming (after next week), nearest first; the week starts on Monday. Jobs whose Visits have all passed and that aren't paid go under a Not paid band, by last Visit date, most recent first. Completed is sorted by payment date and Canceled by cancel date, newest first. Search matches part of the Job description or of the Customer's name or phone, only in the open tab. "About 5 Jobs on one phone screen" is a layout target. | Flow | Client | FR-24 | — |
| OQ-54 | **Closed on 2026-12-21** (BA decision, 21 Dec 2026, as built): option (b), the support contact is Release 2, with the Admin tool; Customer pages in the MVP have no support footer. Was open. Support contact on Customer pages (FR-65) while the Admin tool is Release 2 and there are no Customer emails. Options: (a) keep the support contact on Customer pages; (b) Release 2 with Admin. | Flow | Client | FR-65 | — |
| OQ-55 | **Open.** Trial. The pilot is free, and Subscription and Read-only mode are Release 2. Is the Trial (FR-5) also Release 2? Is the Trial start still stored at sign-up? | Data model | Client | FR-5, BR-2, Glossary "Trial" | — |
| OQ-56 | **Closed on 2026-12-21** (BA decision, 21 Dec 2026): option (b), nothing is blocked; the "Confirm your email to send documents." banner shows until the email is verified, and a missing business name or phone blocks nothing either. What is blocked before the email is verified, and before the business name and phone are set? The rule was "can't send", and there's no Send now. Options: (a) block Generate link; (b) block nothing and show the banner only. | Flow | Client | FR-1, FR-2, NFR-25 | — |
| OQ-57 | **Open.** Customer block and header on Documents. MVP Scope v1.1: Customer info "name, address, phone" and header "provider name, phone number, address". The PRD has the Customer's email, and the Provider's logo and email. Is the Customer's email dropped from Documents? Do the Provider's logo and email stay in the header? | Flow | Client | FR-4, FR-30, Glossary "Version" | — |
| OQ-58 | **Closed on 2026-12-21** (agreed with the client): yes, the email is also sent after a change under More › Account. Is the "Your password was changed" email also sent after a change under More › Account, or only after a reset? | Config | Client + Team | FR-1 | — |
| OQ-59 | **Closed on 2026-12-11** (Epic 6 stories, Story 6.7): in-app notifications are in the MVP, with the bell in the header of the tab screens, a red unread badge and the Notifications list; since 15 Dec 2026 a red dot with no number (Notifications mockups approved by the client, 15 Dec 2026). Was: no bell in the MVP (Story 1.6, 1 Dec 2026), in-app a Could (M20 14:04–15:22). | Flow | Team | FR-56, FR-68 | — |
| OQ-60 | **Closed on 2026-12-01** (agreed 30 Nov 2026; E4S 4.5): no Invoice directly while the Estimate is Pending or Rejected; no Estimate once the Job has an Invoice. **Open.** Invoice created directly in a Job against the Draft Invoice created on approval (one Invoice per Job). Can the Provider create an Invoice directly while the Estimate is a Draft or Not approved? If an Invoice already exists and the Estimate is approved later, what happens? | Data model | Client | FR-37, FR-38 | — |
| OQ-61 | **Closed on 2026-12-21** (BA decision, 21 Dec 2026, as built): push isn't in the MVP, and there's no install hint (option b). Was open. PWA install hint and push. The hint was shown "after the first sent Estimate", and there's no Sent now. Options: (a) after the first generated link; (b) drop the hint. Is push in the MVP at all? | Later | Team | FR-56, NFR-2 | — |
| OQ-62 | New visual specs and texts that aren't in the sources: the Add job item in the bar, the Home Visit list, the Job group headings, the Generate link and Copy link control and its "link copied" message, the Payment page, Mark as paid in cash, the Home first-run and empty texts, the tax-missing prompt, the expired-link page, the Job cancel confirmation. Options: (a) the team proposes them and the client approves; (b) leave them as TBD. **Partly answered on 2026-11-24** (BA decision, 24 Nov 2026): the Add job item is a blue pill button in the middle of the bar; the Job group headings are Today, Tomorrow, Later this week, Next week, Upcoming and Visits done (BA decision, 18 Dec 2026; was: Not paid); **Closed for the Job group headings on 2026-12-21** (BA decision, 21 Dec 2026): their look is as built, see DESIGN.md Job group headings; the Job cancel confirmation is "Cancel this job?" and "Its estimate and invoice will be canceled too.", with **Keep job** and **Cancel job**. **Also answered on 2026-11-30** (BA decision, 30 Nov 2026): the Home Visit list and the Home first-run and empty texts (FR-66). **Also answered on 2026-12-07** (client meeting #4, 4 Dec 2026, slides 4, 6, 10): the Generate link and Copy link control, its "Link copied." message and "The link works until MM/DD/YYYY.", Paid in cash and its pop-up, and the expired-link page "This link has expired." for Invoices. **Closed for the Payment page on 2026-12-21** (BA decision, 21 Dec 2026): its texts as built, see Story 8.2. **Still open:** the rest. | Config | Client + Team | FR-66 to FR-68, FR-27, FR-28, FR-47, FR-51 | — |
| OQ-63 | **Open.** NFR-17's 3-tap rule ("Approved Estimate → sent Invoice"), now that the Invoice is created automatically. Options: (a) reword it, for example to "Approved Estimate → Invoice link copied"; (b) drop it. | Config | Team | NFR-17, SM-C4 | — |
| OQ-64 | **Closed for NFR-21 on 2026-12-21** (BA decision, 21 Dec 2026, as built): the concurrency check is built, with "This was changed on another device. Reload to see the latest." and **Reload**. **Still open** for NFR-13, NFR-15 and NFR-24. Non-functional requirements that MVP Scope v1.1 doesn't list: performance (NFR-13), uptime (NFR-15), concurrency (NFR-21), load (NFR-24). Options: (a) keep them; (b) mark them not required for the pilot. | Later | Client + Team | NFR-13, NFR-15, NFR-21, NFR-24 | — |
| OQ-65 | **Open.** Release 2 order. Card payments come first if there's time (M20 21:47, 22:08). In what order does the team rank the rest? | Later | Team | §8.2 | — |
| OQ-66 | **Closed for Estimates on 2026-12-01** (E4S 4.6, 4.7): "This link has expired."; the Provider taps Generate link again. **Open.** Link expiry after 7 days, for Estimate and Invoice links alike. What does an expired link show? Can the Provider generate a new link for the same Document? Does an unpaid Invoice need a new link after 7 days? **Partly answered for Invoices on 2026-12-07** (BA decision, 7 Dec 2026): a Pending Invoice's link works 7 days from Generate link and then shows "This link has expired."; Paid and Rejected answers are always shown. **Closed on 2026-12-07** (BA decision, 7 Dec 2026): after the 7 days the Pending Estimate or Invoice shows Generate link again, and a tap makes the same link work for another 7 days, with the same number and status. | Flow | Client + Team | FR-28, FR-41, NFR-9, BR-23 | — |
| OQ-67 | Visit details: a single time or a window; the Visit's own address or the Job address; does tapping a Visit on Home open its Job? **Partly answered on 2026-11-24** (BA decision, 24 Nov 2026): the Visit time is a window, with a start and an end time, the end later than the start (changed on 2026-11-25, BA decision, 25 Nov 2026: an end time earlier than the start time is on the next day, with no mark (changed on 2026-11-30, BA decision, 30 Nov 2026); only an end equal to the start is refused); a Visit uses the Job's address and has no address of its own. **Answered on 2026-11-30** (BA decision, 30 Nov 2026): tapping a Visit on Home opens its Job, with "‹ Home" to go back. | Data model | Client | FR-22, FR-66, FR-62, Glossary "Visit" | — |
| OQ-68 | Paid invoices total on Home (Could). The meeting said "for the last months" (M20 1:57); MVP Scope v1.1 says "this month". Confirm "this month". Is it a separate Could story or part of the Home story? **Answered on 2026-11-30** (BA decision, 30 Nov 2026): the current calendar month, total with tax, part of the Home story (Story 3.8). | Config | Client | FR-67 | — |
| OQ-69 | Colour of the Job status chip "Active". **Closed on 2026-11-24** (BA decision, 24 Nov 2026): Active is light blue (Info family). | Design | Team | MVP Scope v1.1 Job status | — |
| OQ-70 | Label of the navigation button: "Add job" or "Add Job". **Closed on 2026-11-24** (BA decision, 24 Nov 2026): "Add job". UI texts on the Provider's screens use sentence case; the 6 Nov rule that Job, Estimate and Invoice always start with a capital letter on the Provider's screens is revoked. | Design | Team | FR-68 | — |
| OQ-71 | Which example text to use for the Confirm dialog, now that an Estimate is canceled only together with its Job (MVP Scope v1.1 Estimate status)? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): use the Job cancel dialog, "Cancel this job?", as the example. | Design | Team | MVP Scope v1.1 Estimate status | — |
| OQ-72 | Texts of the error messages on the New Job form (Customer, Job description, Visits) and in the Visit form (an empty field; the end time not later than the start time). **Closed on 2026-11-24** (BA decision, 24 Nov 2026): New Job form: no Customer, "Choose a customer."; no Job description (or spaces only), "Add a job description."; no Visit, "Add at least one visit.". Visit form: no date, "Choose a date."; no start time, "Choose a start time."; no end time, "Choose an end time."; the end not later than the start, "End time must be after the start."; no purpose, "Add a purpose.". Changed on 2026-11-25 (BA decision, 25 Nov 2026): "End time must be after the start." now applies only when the end equals the start; an earlier end time is on the next day. | Flow | Client | FR-18, FR-22 | — |
| OQ-73 | Loading and error states of the Choose customer list: the same as on the Customers screen? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): the same as on the Customers screen: skeleton rows while loading; on failure "Couldn't load. Check your signal and try again." with **Try again**. | Flow | Team | FR-18 | — |
| OQ-74 | Does the Choose customer search also match the email, or only the name and phone (as on the Customers screen)? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): only the name and phone, the same as on the Customers screen; the email isn't searched. | Flow | Client | FR-18, FR-12 | — |
| OQ-75 | Visits of a Completed or Canceled Job: can they be added, changed or deleted? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): view only: there's no **Add visit**, and Visits can't be changed or deleted. | Flow | Client | FR-22, FR-20 | — |
| OQ-76 | Can a Visit have a date in the past, to record a visit that already happened? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): only today or a later date can be chosen; past days are inactive in the date picker. | Flow | Client | FR-22 | — |
| OQ-77 | Overlapping Visits: show a warning that doesn't block saving? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): when another Visit that day (on any Job) overlaps the chosen time, a warning is shown under the time fields, for example "You have another visit 10:00 AM–12:00 PM that day."; saving is still allowed. | Flow | Client | FR-22 | — |
| OQ-78 | Are Visits of the same day sorted by start time? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): yes, by start time, earliest first. | Flow | Team | FR-22, FR-24 | — |
| OQ-79 | **Closed on 2026-12-01** (E4S 4.13): More → Estimates & Invoices, two tabs. **Open.** Where is the list of all Estimates and Invoices reached from, now that its button is removed from the Jobs screen (client decision, 24 Nov 2026)? Most likely from More; to be discussed. | Flow | Client | FR-36, FR-45, FR-68 | — |
| OQ-80 | A Visit with a past date: can it be changed or deleted? **Closed on 2026-11-24** (BA decision, 24 Nov 2026): view only: tapping it opens it without **Save** and without **Delete visit**; it can't be changed or deleted. So Edit visit and Delete visit apply only to Visits dated today or later in an Active Job or on the New job form. | Flow | Client | FR-22 | — |

## 12. Assumptions index

Every inline `[ASSUMPTION]`, for confirmation by the owner named in §11:

| Where | Assumption |
|---|---|
| §1 thesis | Providers will pay for profit plus simplicity |
| FR-1 | Email verification before the first send; reset link expires after 60 minutes |
| FR-2 | Onboarding asks only for name and phone |
| FR-5, FR-6 | No card for the Trial; countdown from day 11; subscribing during the Trial doesn't shorten it (FR-6 Release 2; FR-5 OQ-55) |
| FR-7, FR-8, BR-18, §6.2 Subscription | Cancel in 3 taps, effective at end of period; 7-day grace period; Subscription states (Release 2) |
| FR-9 | Read-only Providers can subscribe and change password and billing; Customer links keep working (Release 2) |
| FR-13, NFR-11 | Private notes never appear on Customer-facing output |
| FR-27, BR-13 | Amount limits and rounding |
| FR-56 | Push notifications when the app is on the home screen: not in the MVP (OQ-61 closed on 2026-12-21) |
| FR-65 | Support email on Customer links and emails: Release 2 (OQ-54 closed on 2026-12-21) |
| NFR-24 | 1,500 paying Providers used as the load target |
| SM-7, SM-8 | Online-payment share and time-to-payment metrics; baseline before targets (SM-7 needs Release 2) |
| SM-C5 | Features per screen should not grow |
| FR-29 | Viewing earlier Versions and recording the Version, IP and browser with a response: out of the MVP scope (BA decision, 22 Dec 2026; was: Version snapshot; superseded-link message; Provider can view old Versions (OQ-48)) |
| FR-31 | Rejection comment required, up to 1,000 characters |
| FR-39 | Up to 10 Photos per Invoice (out of the MVP) |
| FR-40 | Numbering E-0001 and I-0001; "Due on receipt" |
| FR-50, Glossary "Payout account" | Own Payout account, optional (Release 2) |
| BR-9 | No partial payments or bank transfers |
| FR-53, FR-54 | Refund and dispute flags; duplicate-payment flag (Release 2) |
| FR-59 | Monday-to-Sunday weeks; attribution by completion date; costs on unbilled Jobs (out of the MVP) |
| FR-63, FR-64, Glossary "Admin", §6.3 | Block side effects; unblock and search; separate sign-in with two-factor authentication; audit log; Admin can't see Private notes or Profit (Release 2) |
| BR-5 | Fee pass-through not offered in v1 (Release 2) |
| BR-16 | Budget currency is USD |
| NFR-1 | 360 px minimum width |
| NFR-6 | UTC storage |
| NFR-7 | Account security baseline |
| NFR-9, NFR-10 | Customer-link and payment security (NFR-10 Release 2) |
| NFR-12 | Private Photo storage and metadata stripping (out of the MVP) |
| NFR-13, NFR-14 | Performance targets (OQ-64); 2 MB Photo compression (out of the MVP) |
| NFR-17 | 3-tap target (OQ-63) |
| NFR-19 | "At least" 2 years |
| NFR-21 | Concurrency check: built (OQ-64 closed for it on 2026-12-21) |
| FR-61 | Greyed-out Visits (Release 2) |
| §11 | Due before the UX spec is signed off |
| UJ-2, §8.2 | No reminders for unanswered Estimates |
| SM-2 to SM-6 | Secondary metric targets |
