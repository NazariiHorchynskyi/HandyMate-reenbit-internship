---
title: 'Product Brief: Solo Service Provider App (working title)'
status: draft
created: '2026-10-27'
updated: '2026-10-28'
inputDocuments:
  - 'docs/discovery/27-10-26/raw notes.docx' # transcript of the 26 Oct 2026 discovery call; primary source
  - 'docs/discovery/27-10-26/app-requirements-summary.md'
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/app-requirements-structured.md'
  - '_bmad-output/planning-artifacts/research/Initial competitor analysis.md'
  - '_bmad-output/planning-artifacts/Candidate feature shortlist.md'
  - 'docs/tnovik-module-4/Product brief.md' # cross-check of the same call; items added on 28 Oct were re-cited to the transcript
# Also used: the client's written brief, pasted in chat on 21 Oct 2026 (not saved as a file)
---

# Product Brief: Solo Service Provider App (working title)

**In one paragraph.** A mobile-first web app for people who run a one-person service business in the USA, such as handymen, gardeners, cleaners, HVAC technicians and plumbers. They can keep their customers and prices in one place, send an estimate the customer approves from a link, turn it into an invoice with before-and-after photos, and get paid online. The app also calculates **how much each job actually earned** after expenses. It's sold by subscription. The client is the owner of a mid-size US HVAC company, building this as a separate business (T 15:26).

*References like "T 15:26" are timestamps in the 26 Oct call transcript. Statements with a timestamp are what the client said on that call. Risks without one come from our own research. Anything not yet settled is listed under open risks and questions.*

## Problem statement

Solo service providers run their business from their phone's contact list, their memory and a notepad in the van. They forget appointments, send work photos through messengers, and have no accountant (T 16:35). Prices are agreed in messages, and payment is cash or a check handed over at the end of the job (T 27:03). Nobody adds up the parts, fuel and filters per job, so a provider can price a job and end up at zero or at a loss without knowing (T 16:35).

The tools on the market don't fit these providers. Platforms like Housecall Pro, Jobber and ServiceTitan started as simple apps and grew into complex products with far more features than these providers need. Invoice Simple makes invoices quickly but doesn't show profit or follow how service jobs actually run (T 0:04, T 20:32, T 1:24:42).

## Target users and their key pains

**Primary user: the solo service provider.**

- **Works alone**, with no team (T 36:35).
- **Has too many regular customers for a phone book**, but too little income for a CRM (T 1:19:13).
- **Trades:** handymen, gardening, tree trimming, land clearing, HVAC, plumbing, electrical and cleaning. The client doesn't know which trade will adopt it first (T 1:18:53).
- **Often older and not comfortable with technology:** the app must be simple enough for someone around 60 (T 16:35, T 1:21:49).
- **Uses a phone on site**, and a desktop only sometimes (T 1:39:53).

| Key pain | What the client wants the product to change | Source |
|---|---|---|
| Customers and their details live in the phone's contacts or in memory | A customer list with private notes ("has a dog", "haggles") and several addresses per customer | T 16:35, T 1:10:10 |
| Forgotten appointments | A simple calendar of visits | T 16:35, T 1:02:40 |
| Prices are agreed loosely, and extra work is found mid-job | An estimate the customer approves or rejects with a reason | T 23:56, T 24:37, T 1:35:20 |
| Getting paid needs an in-person meeting | An invoice with a payment link, paid remotely | T 27:03 |
| No idea whether a job made money | Expenses linked to the job, with profit calculated automatically | T 16:35, T 36:35 |
| Their documents look unprofessional | Branded estimates and invoices with before-and-after photos | T 36:35, T 1:28:27 |

**Secondary actor: the customer.** This can be a homeowner, a spouse, a property manager or a business owner (T 24:37, T 1:10:10). The customer has no account. They only receive links: one to approve or reject an estimate, and one by email to pay an invoice (T 1:27:33, T 1:43:24, T 1:43:36). How the estimate link reaches the customer is still open (question 3).

## MVP features

19 features are confirmed, 10 rejected and 7 deferred, grouped in that order. Each reason cites the client's answer on the call.

| Feature | Status | Reason (client's answer) |
|---|---|---|
| Sign-up, login, onboarding | **Confirmed** | First item on the client's MVP list (T 1:44:12). |
| Company profile: name or brand, optional logo, current phone (required), address, filled in on every document | **Confirmed** | "Must-have information he enters, which then fills in the documents" (T 1:28:27). |
| Customer list with phone numbers, several addresses and private notes | **Confirmed** | "Very important" to remember details about customers seen once a year (T 1:10:10). |
| Catalog of services, materials and parts with default prices, filled in by the provider; new items can be saved while writing a document | **Confirmed** | One general list, because a solo provider's range of work is limited (T 41:04, T 42:33). |
| Jobs linking the customer, visits, estimate, invoice and expenses; estimate and invoice compared side by side | **Confirmed** | Added by the client at the end of the call as the central record (T 1:57:01). |
| Job statuses Created → Scheduled → In progress → Completed, changed by hand; Completed can be set automatically when the invoice is paid | **Confirmed** | Manual status changes for the first version (T 1:58:34). |
| Create an estimate from scratch, as a copy of a previous one, or from a customer card | **Confirmed** | The client chose copying over templates, for the simplest version (T 47:21, T 50:29). |
| One price per estimate; the customer approves or rejects from a link | **Confirmed** | "At least a checkbox showing the customer approved or rejected" (T 21:33). |
| On rejection, the customer writes what's wrong; the provider edits and resends | **Confirmed** | So the provider knows why it was rejected (T 1:35:20). |
| Provider notified when an estimate is approved; the channel is the team's choice | **Confirmed** | So they remember to schedule the work. On the channel: "see for yourselves what the technology allows" (T 1:01:54). |
| Invoice from the estimate, with before-and-after photos from the phone | **Confirmed** | The photos are the report and the protection against claims (T 44:08, T 32:13, T 1:39:53). |
| Tax percentage set by the provider | **Confirmed** | "It's on his conscience"; the app takes no responsibility for taxes (T 43:17). |
| Invoice sent by email with an online payment link from a third-party gateway (not PayPal); the provider just taps "Send invoice" | **Confirmed** | The pool-cleaner payment-link experience is the core idea. Use whichever gateway is simplest and cheapest to build, hidden behind one button because providers vary in age and comfort with technology (T 57:49, T 58:21, T 58:30, T 1:27:33). See risk 7. |
| Payments log; export only if the gateway offers it | **Confirmed** | "All received payments are logged and can be viewed" (T 1:38:39). |
| Expenses linked to a job, entered for each visit; profit calculated automatically per job and visible only to the provider | **Confirmed** | The main reason this isn't just Invoice Simple. Profit is for the provider, "not the customer" (T 16:35, T 1:14:48, T 1:16:40, T 1:16:52, T 1:57:01). |
| Basic calendar: month view with dots on busy days, tap a day for visit cards | **Confirmed** | "A very, very basic calendar, not like Google" (T 1:02:40). |
| Subscription with a 14-day trial; read-only access after it expires | **Confirmed** | Everything is paid after the trial; history stays visible (T 35:17, T 52:45). |
| Account blocking after complaints | **Confirmed** | The client's answer to fake invoices, since providers aren't verified (T 32:13). |
| Responsive web app, designed mobile-first | **Confirmed** | The phone is the main work device (T 39:18, T 1:41:14). |
| Sending documents by text message | **Rejected** | Asked "by phone number or email?", the client answered "email" (T 1:27:33). |
| Deposits or prepayment | **Rejected** | Jobs are under about $500 and paid on completion (T 48:16). |
| Discounts | **Rejected** | The provider simply edits the price (T 1:32:54). |
| Customer proposing their own price | **Rejected** | One price per estimate, and only the provider changes it (T 1:32:28). |
| Photos in the estimate | **Rejected** | Estimate and invoice share one structure; photos go only on the invoice (T 44:08). |
| Customer accounts, portal or payment history | **Rejected** | Customers keep their own receipts from the gateway (T 1:17:54, T 1:43:24). |
| Calendar invites for customers | **Rejected** | "Let's not complicate it." Some work happens without the customer present (T 1:05:43). |
| Accounting or tax reports | **Rejected** | "Too complex, for them too" (T 29:34). |
| Importing phone contacts | **Rejected** | Not possible from a web app; customers are entered by hand (T 49:25). |
| License number on documents; license verification | **Rejected** | Can't be verified cheaply, and many trades don't need a license (T 54:00, T 55:43, T 1:28:27). See risk 6. |
| Templates of saved work and materials | **Deferred** | "A good idea", but copying is enough for now (T 47:21). |
| Good / better / best options on one estimate | **Deferred** | Postponed and kept as a backlog idea (T 1:31:18). |
| Customer name or e-signature on approval | **Deferred** | "Too much, at least for the first release." Gather feedback first (T 21:33). |
| Reminders to book the next service | **Deferred** | The right frequency is unknown, and it could feel like spam (T 1:13:09). |
| Requests for reviews | **Deferred** | Needs a third-party integration and somewhere to show the reviews (T 1:14:12). |
| Filling in estimates by voice | **Deferred** | "A future feature" (T 1:24:30). |
| Installable app (PWA) | **Deferred** | Up to the developers (T 1:41:20). |

## Out of scope

Beyond the features rejected above, the client ruled these out for this product:

- **Teams, more than one user per account, or other user types.** Solo providers only, at least until the goal of 1,500 paying users is reached. Any expansion after that would likely be a separate product (T 36:35). Customers get nothing beyond the two links (T 1:43:24).
- **Offline mode.** The client assumes good coverage at job sites (T 1:06:34).
- **Other languages.** English only, with no Spanish (T 1:26:50).
- **Data export when a provider leaves.** "Let them copy it by hand, or keep paying" (T 1:42:34).
- **Other ways of making money.** No per-transaction fees, no free plan and no plan tiers (T 1:07:40, T 1:36:34).
- **Special accessibility features** beyond keeping the app simple (T 1:21:49). ADA exposure is tracked as risk 6.

## Success measure and constraints

- **Success:** 1,500 **paying** users within 12 months of the production launch. Trial users don't count (T 34:44, T 35:56).
- **Market:** the whole USA, with nationwide advertising (T 13:20).
- **Budget:** tens of thousands of USD (T 1:00:37).
- **Deadline:** none, but the launch shouldn't fall on a major holiday (T 13:20).
- **Legal:** handled by the client's own legal department (T 57:09).
- **Contacts:** the client and their operations assistant (T 1:00:00).

## Open risks and questions

**Risks**

1. **Demand isn't validated.** We can't speak to real providers; the client answers on their behalf (T 1:10:10). Competitor research found no direct evidence of what solo providers ask for.
2. **Most payments today are cash or check** (T 48:16), but profit, the payments log and the automatic "Completed" status all assume payment through the link. If cash can't be recorded, the profit figures will be wrong.
3. **Email only vs "as easy as texting".** The original brief describes a deal that lives in text messages. The call settled on email (T 1:27:33). Customers who don't read email may never see the estimate.
4. **Our differentiator is narrower than the research suggested.** The research's main opportunity was a history of each negotiated version. The client chose a simpler flow: reject, edit, resend. What's left to set us apart is **profit per job, simplicity, and jobs plus a calendar at a low price**. Competitors already offer jobs and calendars, though at a higher price.
5. **Price is unclear.** The transcript says "three-three dollars a month" (T 1:52:32). At $3, 1,500 users bring in about $4,500 a month, against a build budget in the tens of thousands of USD.
6. **US legal exposure.** Some states require license numbers on contracts, US payment pages are frequent targets of ADA accessibility claims, and some states ban card surcharges. All of this is delegated to the client's legal department, but nothing has been checked yet.
7. **The payment service isn't chosen yet.** The payment methods, who pays the fee and what the payments log can show all depend on it (T 58:21, T 1:38:39). The client only ruled out PayPal (T 58:30).

**Questions to settle before the UX spec and architecture**

1. Can a provider record a cash or check payment, and does it count in profit and complete the job?
2. When extra work is found after approval, is the estimate re-approved or is the work added straight to the invoice? (The client said "don't proceed without approval", T 24:37.)
3. Are estimates also sent by email? What happens if a customer has no email?
4. Is a job created by hand or automatically from an estimate? Does a job have exactly one estimate and one invoice?
5. Is profit based on the invoice total or the amount paid? Is tax included? What does the "overall profitability" view show, and for what period?
6. Is repeat billing needed for regular lawn, pool and cleaning customers?
7. What is the subscription price, how is it billed, and what happens on day 15?
8. Does each provider connect their own payment-gateway account? Who covers chargebacks?
9. Which hosting, back-end stack and currency do we use? None were discussed; USD is assumed. (For the developer kickoff.)
10. Is the invoice created automatically when the customer approves the estimate, or does the provider create it with a button?
11. How long is a provider's data kept after their subscription ends?

The full list of 37 open questions is in [app-requirements-structured.md](../../../_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/app-requirements-structured.md), section 12.
