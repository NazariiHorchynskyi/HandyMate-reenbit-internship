---
title: 'Dev team onboarding script: Solo Service Provider App'
type: 'meeting-script'
status: draft
created: '2026-10-27'
inputs:
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md (version 2)'
  - '_bmad-output/planning-artifacts/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md'
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/open-questions.md'
  - 'docs/discovery/27-10-26/raw notes.docx (26 Oct 2026 discovery call)'
---

# Dev team onboarding script: Solo Service Provider App

## Session at a glance

- **Goal:** the developers understand why the product exists, who it's for, and what is in and out of the MVP.
- **We're done when every developer can:**
  1. explain the core flow and the MVP scope in their own words;
  2. say where the requirements live and how to ask a question;
  3. see their first questions written in the question log (section 9).
- **Length:** 60 minutes.
- **Roles:** the BA facilitates; a second person, the QA or another BA, fills in the question log live.
- **Before the session:**
  - Share links to [prd.md](prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md) and [brief.md](briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md) a day ahead.
  - Ask developers to skim §1 Vision and §2.4 User journeys in the PRD.
- **How to read this script:** text in *italics* is what the facilitator says out loud. Everything else is a note for the facilitator.

## Agenda

| Time | Part | Outcome |
|---|---|---|
| 0–5 min | 1. Welcome and goal | Everyone knows what today is for |
| 5–15 min | 2. Why this product exists | The problem and the bet are clear |
| 15–30 min | 3. Who it's for and the core flow | The developers can trace one job from estimate to profit |
| 30–40 min | 4. MVP scope: in, out and still open | Nobody builds out-of-scope features |
| 40–45 min | 5. Where requirements live, and how to ask | The developers know where to look and whom to ask |
| 45–55 min | 6. Teach-back | Each developer explains the flow and scope in their own words |
| 55–60 min | 7. First questions and next steps | Questions logged, next steps agreed |

---

## 1. Welcome and goal (5 min)

*Hi everyone, and welcome to the project. Today isn't a requirements dump. In an hour we want you to be able to explain three things in your own words: why this product exists, what the main flow is, and what's in and out of the first version. You'll also know where everything is written down and how to ask us questions. At the end, each of you will explain the product back to us, and we'll write down every question you have.*

*One thing to keep in mind all session: everything we're about to show comes from a real discovery call with the client on 26 October. When something is our own proposal rather than the client's words, we'll say so. In the PRD those places are marked `[ASSUMPTION]`.*

## 2. Why this product exists (10 min)

### The client

*The client owns a mid-size HVAC company in the US, about 200 people. While choosing software for their own company, they noticed that solo service providers, the people with one van who do everything themselves, have almost no tools. This product is a separate business for the client. It's not tied to their company, and it's sold by subscription.*

### The problem

*Think of a handyman or a lawn-care operator who works alone:*
- *Their customers live in the phone's contacts, and their schedule lives in a notepad in the van, so they forget appointments.*
- *Work photos go out through whichever messenger the customer uses.*
- *Almost every job (the client said 99.9%) is paid in cash or by check at the end.*
- *Nobody adds up parts, fuel and filters per job. A provider can price a job and end up at zero, or at a loss, without knowing it.*

### The bet

*There are two kinds of tools today. Invoice Simple makes invoices fast, but doesn't tell you whether you made money. Housecall Pro and similar platforms do everything, but they're too complex for one person. Our bet: **profit per job, plus simplicity, at a low price**, for someone around 60 who isn't comfortable with technology.*

*So when you design a screen, ask yourself: would a 60-year-old in a van get through this in a few taps? And for every customer action, the bar is "as easy as replying to a text": one link, one tap, no login.*

### How the client measures success

*One number: **1,500 paying users within 12 months of launch**. Trial users don't count.*

> **Facilitator check:** ask *"In one sentence, what makes us different from Invoice Simple?"* The answer you want: "We show profit per job." Move on once one developer has said it.

## 3. Who it's for and the core flow (15 min)

### The users

*There are two actors:*
- ***The Provider*** *is our only user. One person, one account. There are no teams and no employees.*
- ***The Customer*** *never has an account. They get emailed links: one to approve or reject an estimate, one to pay an invoice. That's all.*

*The client's sweet spot is a provider with regular, repeat customers: too many for a phone book, too few for a CRM. The focus is handymen and outdoor work, plus HVAC, plumbing, electrical and cleaning.*

### The core flow

Draw or show this. Every word in it is a Glossary term from PRD §3.

```
Customer card ──► Estimate ──send──► Customer link
                     ▲                  │
                     │        Approve ◄─┴─► Reject (with comment)
                     │           │                │
                     └── revise & resend ◄────────┘
                                 │
                                 ▼
               Job ── Visits (Calendar) ── on site: Before/After photos
                                 │
                                 ▼
                     Invoice ──► Paid
                       │        ├─ online, through the Customer link + Payment gateway
                       │        └─ cash or check, recorded by the Provider
                       ▼
             Expenses ──► Profit per Job ──► weekly / monthly Profit overview
```

*Let's walk one real story, from PRD §2.4.*
1. ***UJ-1:*** *Frank, an HVAC tech, inspects Linda's AC and finds a cracked filter housing. He adds Linda as a Customer and creates an Estimate, which also creates her Job. He sends it by email for $180.*
2. ***UJ-2:*** *Linda rejects it with the comment "Can you do $150?". Frank edits it and sends version 2, and Linda approves. Every sent version is stored unchanged. That's our proof of what was agreed.*
3. ***UJ-3:*** *Frank adds a Work visit for Thursday 8–12. It shows as a dot on his calendar.*
4. ***UJ-4:*** *On Thursday he takes before and after photos, creates the Invoice from the approved Estimate in one tap, and sends it. Linda pays by card from the link, and the Invoice and Job become Paid and Completed automatically.*
5. ***UJ-6:*** *He logged $38 for the part and $12 for fuel. The Job shows Profit of $95.35 after the card fee. On Friday he checks his week.*

*Now the case that matters most, because it's 99.9% of jobs:*
- ***UJ-5:*** *Rosa mows Mr. Doyle's lawn. Mr. Doyle is 74, has no email, and pays by check. Rosa creates the Invoice, doesn't send it, and taps **Record payment → Check**. It's Paid, the Job is Completed, and her Profit is right. No email and no payment account needed.*

> **Facilitator check:** ask a developer to name the **three ways an Invoice becomes Paid**. The answer you want: online payment through the link; cash or check recorded by the Provider; and no third way. A Paid Invoice is locked, and only a manual payment can be undone (FR-46, FR-52).

### Five rules that surprise people

Say these out loud. They're the ones most likely to be built wrong.
1. ***The Job is the center.*** *Estimate, Invoice, Visits and Expenses all hang off a Job. One Estimate and one Invoice per Job (FR-19, an assumption).*
2. ***Every send creates an unchanged Version.*** *Customer links point to a Version, never to the editable document. Old links show "This document was updated" (FR-29).*
3. ***No double payment.*** *Once Paid, the link shows "Paid on …" and offers nothing to pay. Payment-gateway events are processed only once (FR-48, NFR-10).*
4. ***Private notes, Expenses and Profit never reach the Customer***, *in any email, link or PDF (NFR-11).*
5. ***Approve, Reject and Pay need a real button press***, *a form submission. Opening the link must never change anything, because email scanners open links automatically (NFR-9).*

## 4. MVP scope: in, out and still open (10 min)

### In the MVP (FR-1 to FR-64)

| Area | What it means | PRD |
|---|---|---|
| Account and Company profile | Sign up, verify email, business name, phones, logo, time zone | §4.1 |
| Trial and Subscription | 14-day Trial, one plan, cancel, failed renewal, Read-only mode | §4.2 |
| Customers and Catalog | Customers entered by hand, with several Addresses and Private notes; one Catalog of items and prices | §4.3, §4.4 |
| Jobs, Visits, Calendar | The Job as the central record, with statuses; a basic month calendar with dots | §4.5, §4.11 |
| Estimates | Create, send, approve or reject, revise, withdraw, cancel, Versions | §4.6 |
| Invoices | From an Estimate or on their own, Photos, numbering, edit, void | §4.7 |
| Payments | Online by card through the gateway, cash or check, undo, refunds and disputes, Payments log | §4.8 |
| Notifications | ? | §4.9 |
| Expenses and Profit | Per Job, plus the week and month overview | §4.10 |
| Administration | Block or unblock a Provider | §4.12 |

**Suggested build order** (PRD §8.1):
1. Walking skeleton: Estimate → approve → Invoice → cash → Job Profit.
2. Calendar and the Profit overview.
3. Online payment.
4. Subscription and Admin.

*Online payment comes third on purpose: 99.9% of jobs are paid in cash or by check, so the profit story has to work first.*

### Out of scope

The client said no. Don't build these, even if they look small.

*Please don't add features on your own initiative, however small or elegant. The mentor told us about an AI-designed product that invented flows the client never asked for (T 1:50:18). If something feels missing, ask; don't build it.*

| The client said no | | The client said later |
|---|---|---|
| Teams, employees, dispatch | | Templates |
| Customer accounts or portal | | Good / better / best price options |
| Deposits, discounts | | E-signature |
| Offline mode | | Next-service reminders, review requests |
| Spanish or other languages | | Voice input |
| Accounting or tax reports | | Installable app (PWA): your call |
| Importing phone contacts | | |
| License numbers, Provider verification | | |
| Transaction fees, free tier, plan tiers | | |
| Data export when a Provider leaves | | |

### Still open

These matter to developers. The rest of PRD §11 can wait.

*Some answers are still with the client. We designed defaults so you're not blocked; they're marked `[ASSUMPTION]`. Build them so they're easy to change. These four touch the data model:*

| OQ | Question | Default in the PRD |
|---|---|---|
| OQ-1 | Can cash or check be recorded straight from a Draft? | Yes (FR-51) |
| OQ-4 | Is a Job created first or together with the Estimate? One Estimate and one Invoice per Job? | Created automatically, with an "add to open Job?" prompt; 1:1 (FR-19) |
| OQ-5 | What exactly is Profit? | Invoice total excluding tax, minus Expenses, minus Payment fees (FR-58) |
| OQ-21 | One tax rate per Document, or per Line item? | One per Document, pre-filled from a default (FR-27) |

*Two more decisions are yours to make, and the client has said so:*
- *the front-end technology (T 39:18);*
- *the Payment gateway: "whichever is simplest and cheapest to build" (T 58:21). The PRD addendum explains why a connected-accounts model fits.*

*Hosting and back-end stack weren't discussed. Bring your proposal to the architecture session.*

## 5. Where requirements live, and how to ask (5 min)

### Where things are

| You want to know… | Look in | Path |
|---|---|---|
| What to build, with stable IDs | **PRD** (the main source) | [prd.md](prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md) |
| Technical and legal context (gateway, email, US law) | PRD addendum | [addendum.md](prds/prd-camp-2026-mmartsinko-2026-10-27/addendum.md) |
| The one-page "why" | Product brief | [brief.md](briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md) |
| Every requirement traced to the call, with contradictions | Structured requirements | [app-requirements-structured.md](prds/prd-camp-2026-mmartsinko-2026-10-27/app-requirements-structured.md) |
| What we're still asking the client | Open questions | PRD §11 and [open-questions.md](prds/prd-camp-2026-mmartsinko-2026-10-27/open-questions.md) |
| What the client actually said | Call transcript, in Ukrainian | [raw notes.docx](../../docs/discovery/27-10-26/raw%20notes.docx) |
| Competitors and the market | Competitor analysis | [Initial competitor analysis.md](research/Initial%20competitor%20analysis.md) |
| Screens and flows | UX specification | *coming next, from the PRD* |

*Two habits help a lot:*
- *Always refer to requirements by ID: FR-28, NFR-9, OQ-5, UJ-4. IDs stay stable.*
- *Use the Glossary words exactly: Job, Visit, Version, Customer link, Payout account. In code too, if you can. It saves us translating between documents and code.*

### How to ask a question

1. **Where:** post in the project channel and **tag the BA**. Tag the mentor too if it's urgent. Notifications are unreliable unless you tag (T 2:02:52).
2. **Format:**
   > `[FR-51] Can a Provider record a check on an Invoice that's still Draft? — Blocks: invoice status model. — My guess: yes, per OQ-1.`

   Give the ID, the question, what it blocks, and your best guess.
3. **Who answers:**
   - The BA answers anything the PRD or transcript already covers, within **1 working day** `[team agreement to confirm today]`.
   - Questions for the client are batched and sent by the BA. The contacts are the client and their operations assistant. Developers don't contact the client directly.
4. **Where the answer lands:**
   - The question log (section 9) is updated with the answer.
   - If the answer changes a requirement, the BA updates the PRD and announces it in the channel, naming the IDs that changed.

## 6. Teach-back (10 min)

Ask each developer one prompt from this list, rotating so everyone speaks. Tick the checklist as you hear the points. Don't correct them mid-answer; add what's missing at the end.

**Prompts:**
1. *"In 30 seconds, how would you explain this product to a friend?"*
2. *"Walk me through what happens from the moment Frank creates an Estimate until he sees his Profit."*
3. *"Mr. Doyle has no email and pays by check. How does Rosa get paid in the app?"*
4. *"Name three things we're definitely **not** building in the MVP, and one thing that's deferred."*
5. *"You're unsure whether an Approved Estimate can be edited. What do you do?"*

**Checklist.** Every point should come up at least once across the team:
- [ ] Solo providers, one account, no teams.
- [ ] Customers have no account and act only through emailed links.
- [ ] Core flow: Estimate → approve or reject → Invoice → Paid → Profit.
- [ ] The Job is the central record.
- [ ] Two ways to Paid: online or cash and check recorded by hand.
- [ ] Profit = Invoice total excluding tax − Expenses − Payment fees (an assumption).
- [ ] Mobile-first web, built for a 60-year-old with few taps.
- [ ] At least three out-of-scope items named correctly.
- [ ] Where the PRD is, and how to ask: channel, tag, with an ID.

> If a point is missed by everyone, explain it once more and ask the same prompt again of someone else.

## 7. First questions and next steps (5 min)

*Last part: what's unclear, what worries you, what would you ask the client if you could? There are no bad questions. Every one goes in the log.*

The note-taker records each question in section 9 as it's asked. Read the list back before closing.

**Next steps to agree:**
1. The BA shares the filled-in question log in the channel the same day.
2. The BA answers PRD questions within 1 working day, and sends the client the open questions (PRD §11, Data model and Flow first).
3. The UX specification is produced from the PRD next. Developers review it for feasibility.
4. An architecture session follows. Developers bring proposals for the stack, hosting and payment gateway.

*Thank you. From now on, if you can explain the core flow and the scope to someone else, you're onboarded. Everything else is in the PRD.*

---

## 8. Facilitator cheat sheet: likely questions

| Likely question | Short answer | Where |
|---|---|---|
| Native app or web? | Responsive web, mobile-first. PWA is optional and your call. | NFR-1, NFR-2 |
| Which payment gateway? | Your choice; "simplest and cheapest". A connected-accounts model fits. | FR-47–FR-54, addendum |
| Do we take a fee on payments? | No. The Provider pays the gateway's fee; we add $0. | BR-4, BR-5 |
| How much does the subscription cost? | Unclear. "Three-three dollars" in the transcript; asked as OQ-6. Make the price configurable. | BR-3 |
| Can the Customer change the price? | No counter-offer field. They reject with a comment, and the Provider revises. | FR-31, FR-34 |
| SMS? | Not in v1. Email only, for now. | §8.2, OQ-3 |
| Offline? | No. Keep typed data on screen if saving fails. | NFR-16 |
| What if extra work is found after approval? | Open (OQ-2). For now, cancel or copy the Estimate and send the copy for approval. | FR-35, OQ-2 |
| Languages, currency, time zones? | English, USD, US formats. Times stored in UTC, shown in the Provider's time zone. | NFR-5, NFR-6 |
| Accessibility? | No special features. Must work at 200% zoom and with large text, with 44 px tap targets. | NFR-18 |
| How long do we keep data? | At least 2 years, no automatic deletion. | NFR-19, OQ-12 |
| Who are our real users? Can we talk to them? | Not possible for now; the client answers for them (T 1:10:10). | Risk 1 |

## 9. Question log

Fill this in live during section 7, then keep it in this file or move it to the tracker. **Status** is one of: Open, Answered, Sent to client, or Changed the PRD.

| # | Date | Asked by | Question | Related IDs | Owner | Status | Answer / link |
|---|---|---|---|---|---|---|---|
| Q-1 | | | | | | Open | |
| Q-2 | | | | | | Open | |
| Q-3 | | | | | | Open | |
| Q-4 | | | | | | Open | |
| Q-5 | | | | | | Open | |
| Q-6 | | | | | | Open | |
| Q-7 | | | | | | Open | |
| Q-8 | | | | | | Open | |
