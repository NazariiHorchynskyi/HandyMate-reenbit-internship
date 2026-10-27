---
title: 'Client clarification questions: solo service provider app'
type: 'clarification-questions'
status: draft
created: '2026-10-19'
inputs:
  - 'Client brief (owner of a plumbing and HVAC company, about 60 technicians)'
  - 'feature-validation-list-2026-10-19.md'
  - 'research/market-solo-service-provider-estimate-invoice-a-2026-10-19/research.md'
---

# Client clarification questions: solo service provider app

**Goal of the session:** narrow down the scope of the first version, and turn the client's answers into business rules and test criteria.

**How to use this list:**
- **Open** questions let the client describe things in their own words, without being led. Ask them first in each theme.
- **Validate** questions confirm or reject one of our assumptions. Most expect a yes/no or a choice.
- **⭐ marks the priority questions.** If the session is short (about 45 minutes), ask these first.
- **The last column is for us, not the client.** It shows which test cases, test data or acceptance criteria each answer feeds.
- **#1–#8 refer to the candidate features** in `feature-validation-list-2026-10-19.md`.

## A. The business problem and the goal

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| A1 ⭐ | In one sentence, what problem must this product solve for a solo operator? What should be different in their week once they use it? | Open | The top-level acceptance criterion. Every test scenario should trace back to it. |
| A2 ⭐ | Imagine it's a year from now and the product is working well. What has happened? How would you measure success: number of operators, estimates sent, payments collected? | Open | Measurable success criteria (KPIs) to check during a pilot. |
| A3 | Why build this instead of recommending an existing app such as Invoice Simple or Jobber to these operators? | Open | The differentiator: the area to test most deeply. |
| A4 | Which matters most: making estimates and invoices quickly, having a record of what was agreed, or getting paid? Please rank the three. | Validate | Priorities for risk-based testing. |
| A5 ⭐ | Your pool-cleaner story (a problem found on site, a price quoted, a counter-offer, agreement, then a payment link) — can that be the main scenario the product must handle from start to finish? | Validate | The main end-to-end test scenario. |

## B. The operators who will use it

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| B1 ⭐ | Walk me through a typical day of a solo operator you know. Where are they when they write an estimate: at the customer's door, in the van, at home in the evening? | Open | Real conditions of use: device, network, time pressure. |
| B2 | Should the first version suit every trade you named (plumbers, electricians, handymen, gardeners, pool and house cleaners), or start with one or two? | Validate | Scope, and test data sets per trade. |
| B3 | How comfortable are these operators with technology? What apps do they already use every day? | Open | The benchmark for a "no training needed" usability test. |
| B4 | Is it always one person per account, or might a partner or family member do the paperwork too? | Validate | Whether we need roles and permissions tests. |
| B5 | Would some of your former technicians who now work alone try early versions and give feedback? | Open | A pilot group for user acceptance testing. |

## C. The customer on the receiving end

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| C1 ⭐ | When a homeowner receives an estimate, what should that experience be like? What would make *you*, as the customer, trust it? | Open | Acceptance criteria for the customer's side of the app. |
| C2 | Should customers be able to do everything by tapping a link in a text, with no app to download and no account to create? | Validate | The no-login flow, plus security tests on the link (who can open it, and for how long). |
| C3 | Are the customers mostly homeowners, businesses, or both? Do business customers need anything extra, such as a purchase-order number or a separate billing address? | Validate | Customer-type variants in test data. |

## D. Estimates and negotiation (features #1, #2, #3)

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| D1 ⭐ | What must every estimate include to look professional? For example: business name, logo, licence number, parts, labour, tax, terms. | Open | Required-field and layout checks. |
| D2 | Should operators type prices each time, or save their usual items and rates to reuse? | Validate | Rules for a saved price list, if we build one. |
| D3 | When a customer pushes back on price today, how does it usually go? Do they ask for a lower total, remove items, or ask for a cheaper part? | Open | The negotiation scenarios we must support. |
| D4 ⭐ | Should the customer be able to propose a price in the app, or only ask for changes and let the operator revise? | Validate | Counter-offer flow tests. |
| D5 | Should every version of an estimate be kept and visible to both sides? Is there a limit on how many times it can be revised? | Validate | Version-history tests, including the boundary case of many revisions. |
| D6 ⭐ | What counts as "we agreed"? Is tapping Accept enough, or do you want a typed or drawn signature? Should the record hold up in a dispute? | Validate | Acceptance rules and audit-trail checks: who accepted, when, and which version. |
| D7 | How long should an estimate stay valid? What should happen when it expires? | Validate | Expiry date boundary tests. |
| D8 | Can an estimate change after the customer has accepted it, for example if more damage is found? If so, must the customer accept again? | Validate | Status-change tests (draft → sent → accepted → changed). |
| D9 | Is tax added to estimates? Is it the same rate for parts and labour, and does it depend on the town or state? | Validate | Calculation tests and local tax rules. |
| D10 | Do operators give discounts? As a percentage, a fixed amount, or just by lowering the total? | Validate | Calculation and rounding tests. |

## E. Invoices and payments (features #4, #5)

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| E1 | Must the invoice always match the accepted estimate, or can the operator add work found during the job? If they add work, does the customer need to approve it? | Validate | Rules for turning an estimate into an invoice, and their test cases. |
| E2 ⭐ | How do these operators get paid today: cash, cheque, card, Venmo, Zelle? Which methods must the app accept on day one? | Open | The payment-method test matrix. |
| E3 | Should cash and cheque payments be recorded in the app as well, so the history is complete? | Validate | Manual payment-recording tests. |
| E4 | Who pays the card processing fee, the operator or the customer? Should the operator be able to choose? | Validate | Fee calculation tests. |
| E5 | Do operators take deposits or split payments, for example half before the job and half after? | Validate | Partial-payment tests. |
| E6 | What should happen if a payment fails, or if a customer asks for a refund? | Validate | Negative scenarios and refund flows. |
| E7 | Are there rules for invoices, such as numbering, due dates, or required details like a licence number or tax ID? | Validate | Compliance checks on the invoice. |
| E8 | How soon do operators need the money in their bank account? | Validate | Payout expectations to check with the payment provider. |
| E9 | Should the app send payment reminders automatically, or will the operator follow up themselves? | Validate | Scope decision (flagged item); scheduled-reminder tests if it is in. |

## F. Records and history (feature #6)

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| F1 ⭐ | Your "what did I pay for in March" example was from the customer's side. Who needs the history: the operator, the customer, or both? | Validate | Whether we test history on one side or both. |
| F2 | What would operators search their history by: customer name, address, date, amount, type of job? | Open | Search test cases. |
| F3 | How long must records be kept? Do operators need to export them for an accountant or for taxes? | Validate | Data retention and export tests. |
| F4 | Should the first version connect to accounting software such as QuickBooks? | Validate | Scope decision; integration tests if it is in. |

## G. Features to confirm or rule out (#7, #8 and the items left off the shortlist)

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| G1 | Should operators be able to attach photos of the problem to an estimate? Should the customer see them? | Validate | Scope; upload, file-size and display tests if it is in. |
| G2 | Does an operator need a daily schedule in the first version, or can that wait? | Validate | Scope; this is the biggest risk of the product growing too large. |
| G3 | Do operators need a contact list with notes and call history, or just a list of customers to send things to? | Validate | How deep customer-data tests need to go. |
| G4 | Should one estimate be able to offer the customer a choice of options, such as basic, standard and premium? | Validate | Scope; option-selection tests if it is in. |

## H. Platform, devices and browsers

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| H1 ⭐ | You said "web app". Do you mean something opened in the phone's browser, or do operators expect to download an app from the App Store or Google Play? | Validate | The whole test approach: web testing vs. mobile app testing and app-store release. |
| H2 ⭐ | What phones do the operators you know use: iPhone, Android, or a mix? Roughly how old are the phones? | Open | The device and operating-system matrix, and the oldest versions we must support. |
| H3 | Will operators also use a laptop or tablet, for example for paperwork at home? | Validate | Screen sizes to test. |
| H4 | Customers will open links on all kinds of phones and computers. Is it acceptable to support the current versions of common browsers (Safari, Chrome, Edge, Samsung Internet, Firefox) and not older ones? | Validate | The browser matrix. This includes the browser that opens when someone taps a link inside a text message. |
| H5 ⭐ | Do operators often work where the signal is weak, such as basements, crawl spaces or rural areas? Must they be able to write an estimate offline and send it later? | Validate | Offline and slow-network tests. |
| H6 | Which country and state will we launch in? Which currency and language? Would some operators or customers prefer Spanish? | Validate | Localisation tests, plus local tax, text-message and e-signature rules. |
| H7 | Do we need to cater for users with poor eyesight or other disabilities, for example older homeowners? | Validate | Accessibility testing against a standard (WCAG). |

## I. Quality expectations and how we will know it works

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| I1 ⭐ | You said "a couple of minutes". Is the goal that a new operator can send their first estimate within about 5 minutes of signing up, with no help? | Validate | A measurable usability test: time to complete the first estimate. |
| I2 | You said "as easy as texting". What would make you say the app had failed that test? | Open | Failure criteria for usability testing. |
| I3 | How quickly must screens load on a phone in the field before it feels too slow? | Validate | Performance targets. |
| I4 | How many estimates and invoices does a busy operator send in a week? How many operators do you expect in the first year? | Validate | Volume and load test data. |
| I5 | What customer and payment information will we store, and are there rules we must follow on privacy or card data? | Validate | Security and compliance testing. Card data should stay with the payment provider. |
| I6 | If something goes wrong (a payment link won't open, or an estimate never arrives), what should happen, and who does the operator contact? | Open | Error-handling tests and the support process. |
| I7 | Who will decide the first version is ready to launch? Will you, or a group of operators, test it before launch? | Validate | Who signs off user acceptance testing, and who takes part. |

## J. Business model, brand and constraints

| ID | Question | Type | What the answer gives testing |
|---|---|---|---|
| J1 ⭐ | How should this make money: a monthly fee, a small cut of each payment, or both? Is a free plan acceptable? | Open | Plan rules to test, such as limits and which features each plan includes. |
| J2 | Should the product carry your company's name, or stand on its own? Would operators who compete with you trust it if it carries your name? | Validate | Branding decision (no direct test impact). |
| J3 | Is there a launch date, a budget, or an event we're working towards? | Validate | How much testing time we have, and how to plan it. |
| J4 ⭐ | If the first version could do only three things really well, which three would they be? | Open | Final priorities: which tests must pass before launch. |
| J5 | What would you be comfortable leaving out of the first version? | Open | The line between what's in and what's out of the first release. |

## Traceability: features → questions → testing

| Feature (from the validation list) | Questions | Main test types |
|---|---|---|
| #1 Fast estimate builder | D1, D2, D9, D10, I1 | Required fields, calculations, usability (time to first estimate) |
| #2 Revise with version history | D3, D4, D5, D8 | Version history, status changes |
| #3 Send by text, customer approves | C2, D6, D7, H4 | Link security, audit trail, browser matrix |
| #4 Estimate → invoice | E1, E7 | Conversion rules, invoice compliance |
| #5 Payment link | E2–E6, E8, I5 | Payment methods, fees, failure and refund scenarios, security |
| #6 Job and payment history | C3, F1–F4 | Search, retention, export, access rights |
| #7 Job photos | G1, H5 | Uploads, slow-network and offline handling |
| #8 Daily schedule | G2 | Scope decision only |
| Whole product | A1–A5, B1–B5, H1–H3, H6–H7, I2–I4, I6–I7 | End-to-end scenario, device and OS matrix, accessibility, performance, user acceptance testing |
