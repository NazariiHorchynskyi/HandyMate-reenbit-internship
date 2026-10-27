---
title: 'Feature shortlist and validation list: solo service provider app'
type: 'validation-list'
status: draft
created: '2026-10-19'
inputs:
  - 'Client brief (owner of a plumbing and HVAC company, about 60 technicians)'
  - 'research/market-solo-service-provider-estimate-invoice-a-2026-10-19/research.md'
---

# Feature shortlist and validation list: solo service provider app

**Purpose:** these are the candidate features for the first version, each tied to the client's brief. Items flagged ⚠️ are features competitors have that the client didn't mention. Raise them in the clarification session.

**Legend:** ✅ client said it · 🔶 implied by the brief · ⚠️ unsure: competitors have it, the client didn't mention it

## Candidate features

| # | Feature | Status | Why it maps to the brief |
|---|---|---|---|
| 1 | **Fast estimate builder**: line items for parts and labour, reusable items, a professional layout with logo | ✅ | The client asked for "a professional-looking estimate in a web app in a couple of minutes". The pool cleaner's "$180 with the part" shows a quote is parts plus labour. |
| 2 | **Revise and re-send with version history**: each price change is saved as a new version, and the customer's acceptance of the final one is recorded | ✅ | The client wants the pro to "adjust it when the customer pushes back on the price" and complains there's "nothing that shows what we agreed on". None of the four competitors keeps versions, so this is our differentiator. |
| 3 | **Send by text, customer approves in the link**: one tap to accept, with an optional signature | 🔶 | "It has to feel as easy as texting", and the whole deal currently "lives in a text thread". An approval step is how "what we agreed on" becomes a record. The brief never says "signature", though. |
| 4 | **One-tap estimate → invoice** | ✅ | The client said "turn it into an invoice when the job's done". Jobber can't convert a quote straight into an invoice; it goes through a job first. |
| 5 | **Payment link**: card, possibly bank transfer, with paid status updated automatically | ✅ | "Get paid through a link" is the one part of today's experience the client loves ("I pay online in thirty seconds"). |
| 6 | **Searchable job and payment history** | ✅ ⚠️ | The client said "if I want to check what I paid for in March, I'm scrolling through messages". But they said it **as the customer**, so it's unclear whether the history is for the pro, the customer, or both. |
| 7 | **Job photo capture** attached to the estimate | 🔶 ⚠️ | "He found a crack in the filter housing" suggests a photo would justify the price and back up the agreement. The client never asked for photos, though, and Joist charges extra for them, so we'd be guessing at the value. |
| 8 | **Daily schedule view** | ⚠️ | The client never mentioned scheduling, and they explicitly don't want "the heavy systems we run". It's a core feature at Jobber and Housecall Pro, but Joist puts it in a $100/mo tier. It's a likely scope trap. |

## Considered but left off: also ⚠️, worth one question each

- **Customer contact log or CRM:** a basic customer list is needed to send anything, but the client never asked for notes or call logs. Treat the list as part of #1 and #6.
- **Automatic payment reminders and follow-ups:** competitors charge extra for these, and they're not in the brief.
- **Good / better / best options on one estimate:** competitors upsell with this. The brief describes negotiating a single price, not offering choices.
- **Deposits and partial payments:** common for larger trade jobs, but not in the brief.

## Validation questions for the clarification session

1. **History (#6):** who needs the job history: the pro, the customer, or both? Should the customer get their own record without having to create an account?
2. **Agreement record (#2, #3):** is "the customer tapped Accept on version 3" enough proof, or do they expect a signature?
3. **Photos (#7):** should photos of the problem be part of the estimate, or are they a nice extra?
4. **Scheduling (#8):** in the first version, does the solo pro need to see their day, or only their estimates and invoices?
5. **Web app vs phone:** the client said "web app", but these pros quote on site from a van. Does a mobile-friendly web app meet that, or do they expect an app from the app store?
6. **Payments:** is card enough, or should bank transfer be offered too? Bank transfer is much cheaper for the pro on large jobs: about 1%, against about 2.9% + 30¢ on cards.

## Still open from the brief (not feature questions)

- How the product makes money: subscription, payment margin, or both.
- Branding: carry the client's company name, or stand alone.

*Competitor facts come from the market research report linked in `inputs`, which has the full citations.*
