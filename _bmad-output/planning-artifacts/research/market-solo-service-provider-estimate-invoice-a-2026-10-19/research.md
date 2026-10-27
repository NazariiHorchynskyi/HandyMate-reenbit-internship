---
title: 'Market research: estimate, invoice and payment apps for solo service providers'
type: 'market'
topic: 'Estimate, invoice and payment apps for solo service providers'
decision: 'MVP scope and positioning for a text-easy estimate → negotiate → invoice → pay tool for solo tradespeople'
source: 'native run'
status: complete
preset: 'standard'
validation: 'normal'
created: '2026-10-19'
updated: '2026-10-19'
claims_verified: 8
claims_unverified: 6
---

# Market research: estimate, invoice and payment apps for solo service providers

**Decision this research serves:** what the MVP should contain, and how to position a text-easy estimate → negotiate → invoice → pay tool for solo tradespeople (electricians, plumbers, cleaners, handymen, pool cleaners, gardeners).

**Scope:** four existing solutions. Two are field-service platforms profiled at their solo tier (**Jobber**, **Housecall Pro**). Two are lightweight estimate/invoice apps (**Joist**, **Invoice Simple**). Two research rounds were run with spot-check verification, and all sources were accessed on 2026-10-19.

## Executive summary

**There is a real gap in the market, and it is the client's own pool-cleaner story.** All four tools can produce a professional estimate, turn it into an invoice and collect payment through a link. Those features are **table stakes**. None of them treats the *negotiation* as a first-class object. Only Jobber lets a customer press "Request changes" [2][3]. Even Jobber wipes the customer's signature when the quote is edited and keeps the previous version only as a PDF note [2]. We found no true estimate version history in any of the four. The nearest thing is Invoice Simple Premium's "restore previous invoices" [30]. *(Absence of evidence: unverified.)*

The findings that drive this conclusion:

1. **The two price bands both fail the solo pro.**
   - The field-service platforms are expensive for one person:
     - Jobber Core ($29–49/mo) puts two-way SMS, upsell options and automated follow-ups behind tiers that cost 3–4× more [1].
     - Housecall Pro Basic ($59–79/mo) sends estimates by text but sells follow-ups as a separate add-on [7].
   - The cheap apps (Joist $10/mo [12], Invoice Simple $6.99/mo [19]) cap usage at 3–5 documents a month [14][30]. They also put e-signature or change orders on higher tiers [12][21].
2. **Users are angry about price and lock-in across the whole category.**
   - Jobber, Housecall Pro and Invoice Simple drew repeated 2025–2026 complaints about price increases, feature gating and cancellation or billing traps [4][11][23][24].
   - Joist drew similar complaints about paywalls and price rises, but in older or undated reviews [17][18].
   - The rises are documented: Jobber's entry tier went up in 2026 [5][6], and Invoice Simple raised prices in July 2026 [19].
3. **The category makes its money from payments, not just subscriptions.**
   - Every product takes a processing margin [1][8][13][20][22]:
     - Cards cost about 2.6–3.5%, plus a fixed fee at most vendors (Housecall Pro has none).
     - ACH costs about 1%.
   - Jobber describes payments and fintech as its growth strategy [25][26].
   - None of the four has a free plan; 14-day trials are the norm [1][7][12][19].

**Biggest caveats:**
- **No first-hand user voice.** Reddit and the app stores were blocked for our tools, so we have no first-hand evidence that solo pros *want* negotiation history. The gap is inferred from the brief and from what the products lack, not from user demand.
- **Unconfirmed tier mapping.** Several plan-tier details (e-signature on Housecall Pro Basic, SMS on Joist) remain unconfirmed.

## Competitive landscape

### Comparison at a glance

| | **Jobber** (Core) | **Housecall Pro** (Basic) | **Joist** (Basics / Pro) | **Invoice Simple** (Essentials) |
|---|---|---|---|---|
| Who it's for | Home-service businesses scaling up | "Pros" across trades | Contractors, especially home improvement | Any freelancer or small business |
| Solo-tier price | $49/mo monthly · $29/mo annual · 1 user [1] | $79/mo monthly · $59/mo annual · 1 user [7] | $10/mo (Basics) · $17/mo (Pro) [12] | $6.99/mo [19] *(unverified)* |
| Usage cap | none | none | **5 estimates + invoices combined per month** on Basics [14] | **3 invoices per month** (estimates reportedly unlimited) [30] |
| Customer e-signature | Yes, optional [2][3] | Yes, beta; tier not stated [9] | Yes; tier not confirmed [15] | **Premium only ($21.99)**, "for presentation purposes only" [21] |
| Customer can request changes | **Yes** (a setting) [2][3] | Not found | Not found (change orders are contractor-side, Elite $32) [12] | Not found |
| Version history of a revised estimate | **No.** Signature wiped on edit; old version kept as a PDF note [2] | Not found | Not found | Not found (Premium can restore previous invoices [30]) |
| Estimate → invoice | Via a job (quote → job → invoice) [2][3] | Yes [7] | Yes, from Basics [12] | Not confirmed |
| Text/SMS delivery | Quote link by text; two-way SMS only on Grow ($149+) [1][2] | Estimates and invoices by text on Basic [7] | Hands off to the phone's own SMS app [16] | Not found |
| Card fee (payment link) | 2.9% + 30¢ [1] | 2.99% online invoice [8] | Up to 3.49% + $0.49 [13] | PayPal 3.49% + $0.49 [22] |
| ACH fee | 1% [1] | 1% [8] | 1%, capped at $15 [13] | 1%, capped at $15 [20] |
| Free plan | No (14-day trial) [1] | No (14-day trial) [7] | No (14-day trial) [12] | No [19] (one vendor excerpt called Essentials "free" [30]) |

### Jobber

- **Core features:** quotes sent by email or text, with a client-hub link [2].
  - The client approves online with an optional typed or drawn e-signature, or presses **"Request changes"** [2][3].
  - An approved quote converts to a job, and the job to an invoice [2][3].
  - Also includes online payments, scheduling, a basic website and reporting [1].
- **Solo tier:**
  - **Core** is 1 user at $49/mo monthly, $39/mo on a 1-year commitment, or $29/mo billed annually [1].
  - Automated follow-ups, auto-payment and QuickBooks sync need **Connect** ($99–139/mo) [1].
  - Two-way SMS and optional line items need **Grow** ($149–199/mo) [1].
  - Core rose from $29–39 to $49 in 2026 [5][6].
- **Strength:** the most complete documented customer-approval loop in the set. It is the only one with a customer-side "Request changes" status [2][3]. It also has solid ratings (Trustpilot 4.2 from 233 reviews) [4].
- **Weakness:** what a negotiating solo pro needs is paywalled above Core. Owner-operators complain that "the only solution offered is to upgrade" and that "they KEEP raising the price" [4]. Revision handling is shallow: editing an approved quote **removes the signature**, and the agreed version survives only as a PDF note [2].

### Housecall Pro

- **Core features:**
  - Estimates and invoices sent by text or email, with payment reminders, scheduling and dispatch, a price book and consumer financing on Basic [7].
  - Estimates can be approved in three ways:
    - by finger signature in person, or manually by the pro [32];
    - by e-signature online (beta), which produces a signed PDF with name, IP address and timestamp [9].
  - Good-better-best options are marketed; the tier was not confirmed [10].
- **Solo tier:**
  - **Basic** is 1 user at $79/mo monthly or $59/mo annual [7] *(unverified)*.
  - Photo reports and QuickBooks sync need Essentials ($149–189/mo for 5 users), and estimate follow-ups are a separate "Pipeline" add-on [7].
- **Strength:** the most text-first of the four. Estimates and invoices go out by text even on Basic [7], and the e-signature audit trail (IP address and timestamp) is the strongest "proof of what we agreed" we found [9].
- **Weakness:** the most expensive entry point and the weakest reputation. Trustpilot is **2.9/5 from 694 reviews**, with 2026 complaints about cancellation, support replaced by AI bots, payouts pending for days, invoice bugs, and "$189 monthly plus all the ad-ons" [11]. No customer "request changes" flow was found [9][10].

### Joist

- **Core features:**
  - Estimates and invoices with estimate → invoice conversion, online payments, homeowner financing and AI writing tools, all from Basics [12].
  - Clients sign by typing their name in the document [15].
  - "Send by SMS" opens the phone's own messaging app; Joist doesn't send the text itself [16].
- **Solo tier:**
  - **Basics** is $10/mo ($8.34/mo annual) and is capped at **5 estimates and invoices combined per month** [12][14].
  - **Pro** is $17/mo, with unlimited documents, logo and photos [12].
  - **Elite** is $32/mo and adds change orders [12].
  - **Run** is $100/mo list ($70 introductory) and adds scheduling [12].
  - The free plan is "no longer available" [12][29].
- **Strength:** the cheapest complete loop of the four. Basics already covers estimate → invoice → online payment [12], and ACH is 1% capped at $15, which suits large trade invoices [13].
- **Weakness:** the revision step costs extra. Change orders, the closest thing to "revise after negotiation", need Elite [12]. The 5-document cap makes Basics a trial in practice [14]. Users complain about paywalled features and price rises since the free plan ended [17][18] *(low–medium confidence: review excerpts with unverified dates)*. Joist is also moving up-market with its Run tier and a $49 AI receptionist add-on [12].

### Invoice Simple

- **Core features:**
  - Generic estimates and invoices, used on phone, laptop and desktop [23], with online payments [30].
  - Processing fees can be passed on to the customer [20].
  - Client signature requests are on Premium only and are "for presentation purposes only" [21].
- **Solo tier:**
  - **Essentials** is $6.99/mo [19], capped at 3 invoices a month [30].
  - **Plus** is $14.99/mo [19] for 10 invoices [30].
  - **Premium** is $21.99/mo [19] for unlimited invoices [30].
  - Plus and Premium prices rose in July 2026 [19].
  - *Unverified: the vendor's own pricing page blocked our fetcher. Prices come from a third-party price tracker, and the caps come from search excerpts of the vendor's plan pages.*
- **Strength:** simplicity. Ease of use on any device is the dominant theme of its 5★ reviews [23], and it is the closest to the "easy as texting" feel the client wants.
- **Weakness:** price increases and caps are alienating long-time users. Trustpilot shows **31% 1★** ratings: "£60 for 3 invoices per month when it used to be £20 every year for unlimited" [23]. There are also cancellation and billing complaints [23][24]. It has nothing trade-specific and no negotiation or agreement record below Premium [21].

## Pain points (from 1–3★ reviews)

Ranked by how often each appeared across the four products:

1. **Price rises and the cost of a one-person business.** All four products; documented 2026 rises at Jobber and Invoice Simple [4][5][6][11][19][23]. The Joist evidence is older or undated [17][18].
2. **Features locked behind higher tiers or capped.** SMS, follow-ups, upsell options and reviews (Jobber); document caps (Joist, Invoice Simple); e-signature on the top tier (Invoice Simple) [1][4][12][14][21][30].
3. **Cancellation and billing traps.** Charged after cancelling; cancelling requires a phone call; accounts reactivated [4][11][23][24].
4. **Bloat and support replaced by AI.** "Much easier to use" in earlier years (Housecall Pro, Jobber); AI-bot support (Housecall Pro, Invoice Simple) [4][11][23].
5. **Payment holds and payout delays** (Housecall Pro, Joist) [11][18]. *Medium–low confidence; partly older or undated excerpts.*

**No evidence was found** of complaints about customer-side friction or about negotiating and revising estimates. Treat this as a research gap, not a negative finding: the review samples were small, and Reddit and the app stores were unreachable.

**Substitutes ("do nothing"):** solo pros take payment by Venmo, Zelle or PayPal. One electricians' forum warns that these "do not integrate with accounting systems" [27]. This matches the brief's pain: the payment is easy, but there's no record of it. *(Low confidence: a single forum thread.)*

## Monetization models observed

| Model | Where seen |
|---|---|
| Feature-ladder subscription tiers | All four [1][7][12][19] |
| Usage caps as the upgrade trigger | Joist (5 documents), Invoice Simple (3 or 10 invoices) [14][30] |
| Per-seat pricing | Jobber (+$29 per user), Housecall Pro (+$35 per user) [1][7] |
| **Payment-processing margin** | All four. Cards about 2.6–3.5%, plus a fixed fee at most vendors (not Housecall Pro). ACH about 1% [1][8][13][22]. Jobber treats payments/fintech as a strategic revenue line [25][26]; no numeric share was disclosed |
| Instant-payout fee (+1%) | Jobber, Housecall Pro [1][8] |
| Consumer financing, lending | Housecall Pro, Joist, Jobber (Stripe Capital) [7][12][25] |
| Add-ons: AI receptionist, marketing, follow-up pipeline | Jobber ($29 AI, $99 marketing), Joist ($49 AI), Housecall Pro (Pipeline, others unpriced) [1][7][12] |
| Free plan | **None** in the set; Joist removed its free plan [12][29] |

## Table stakes vs differentiators

**Table stakes: all four have these, so the MVP must too.**
- A professional estimate with line items and a logo, built on the phone and sent as a link.
- Estimate → invoice, directly or via a job.
- Online payment through a link, by card and ACH, with the processor's fees visible.
- Some form of customer signature or approval.
- Works on mobile and web.
- Client records and document history.

**Differentiated: unevenly offered, and so potential opportunity.**

| Opportunity | Current state | Why it matters for this concept |
|---|---|---|
| **Negotiation-native estimate:** the customer counters or requests a change in the link, the pro revises, and every version keeps a timestamp and the customer's acceptance | Only Jobber has "Request changes", and it wipes the signature on edit [2]. No true version history found *(unverified)*; Invoice Simple Premium can restore previous invoices [30] | This is exactly the brief's pool-cleaner scenario. It is the clearest white space, though user demand is **not yet validated** |
| **Texting as the main channel:** sending and getting replies by SMS on the cheapest plan | Housecall Pro Basic sends by text [7]. Jobber needs $149+ for two-way SMS [1]. Joist hands off to the phone's own messaging app [16] | The brief demands "as easy as texting" |
| **No caps, no surprise price rises, cancel in one click** | Caps at Joist and Invoice Simple [14][30]. Price rises at Jobber and Invoice Simple [5][19]. Cancellation traps at Jobber, Housecall Pro and Invoice Simple [4][11][24] | The loudest pain in the category; a trust-based positioning wedge |
| **A legally meaningful agreement record on every plan** | Invoice Simple: top tier only and not binding [21]. Housecall Pro: strongest audit trail, in beta [9] | "What did we agree on in March?" |
| **Works across trades** (cleaners, gardeners, pool cleaners as well as electricians and plumbers) | Joist leans toward contractors [12]. Invoice Simple appears generic, with nothing trade-specific [30] *(low confidence)* | The brief names many trades |
| **Payments-led pricing:** a cheap or free entry tier funded by processing margin | Every vendor takes a margin; no one in the set offers a free plan [1][12][25] | Answers the brief's "how do we make money" question; see Recommendations |

## Cross-dimension insights

- **Up-market drift is opening the low end.**
  - Jobber raised its entry price and pushes add-ons [1][5].
  - Joist added a $100 scheduling tier and an AI receptionist [12].
  - Invoice Simple added caps and raised prices [19][23].
  - Meanwhile the cheapest tiers got *less* generous. The pains section shows the same story from the user side: price and gating complaints rank first. Together, these suggest the solo segment is under-served, not saturated.
- **Monetization and positioning point the same way.** Every vendor charges processing fees [1][8][13][22], and Jobber treats payments as a strategic growth line [25][26]. No vendor disclosed what share of its revenue comes from payments. A product that lets the solo pro *keep more of the job* could be funded by processing volume rather than tier upgrades. That means no caps, a cheap tier, and fees the pro can pass on to the customer, as Invoice Simple and Joist allow [20][31].
- **Small entrants already target this gap.** SideWRK pitches "build an estimate on your phone, send it for approval, and get paid… no per-invoice fee" [28]. A ContractorTalk user reported moving from Joist to a free app from FieldPulse [17]. The gap is visible to others, so speed and a sharp wedge (negotiation history) matter. *(Low confidence: single, undated sources.)*

## Contrary evidence

The red-team pass was not run (configured off). The strongest counter-points surfaced during the research:

- **Incumbents can close the gap.** Jobber already has "Request changes" [2]. Adding a version history is a modest feature for any of them, which limits how long negotiation-native features alone could differentiate the product.
- **The demand evidence is indirect.** No review surfaced asking for negotiation history. Solo pros may be content with text messages plus a payment link, which is what the client's pool cleaner already does.

## Recommendations

1. **MVP core: the table-stakes loop, made simpler than everyone else's.** Estimate (with photos) → link sent by SMS or email → customer approves or signs → convert to invoice → pay by link (card and ACH). No document caps on any plan.
   - *Feeds:* PRD functional requirements.
   - *Confidence:* high. Every competitor ships this loop [1][7][12][19].
2. **Lead differentiator: negotiation-native estimates.** The customer can counter or request a change from the link. Each revision becomes a version, and acceptance is captured with a timestamp, so the pro gets a permanent record of what was agreed.
   - *Feeds:* product brief (problem and solution), PRD differentiation.
   - *Confidence:* medium on the gap [2][10]; **low on demand**, because no user-voice evidence was found. Validate with 5–10 solo-operator interviews before committing the roadmap to it.
3. **Positioning: "Honest pricing for one-person businesses."** No caps, no feature gating of the core loop, one-click cancel. This counters the most consistent pain in the category.
   - *Feeds:* brief positioning, go-to-market.
   - *Confidence:* high on the pain [4][11][23]; medium on whether it wins switchers.
4. **Monetization to test: a low flat subscription, or a free core plus processing margin.**
   - The benchmark is a card rate of about 2.9% + 30¢ and ACH at 1% (sometimes capped at $15) [1][13]. Price the solo plan below Jobber Core ($29–49) and at or near Joist Pro ($17), with no caps.
   - *Feeds:* pricing decision.
   - *Confidence:* medium. The fee benchmarks are vendor-published; the economics are not modelled here.
5. **Out of MVP scope:** scheduling and dispatch, routing, CRM pipelines, marketing and AI-receptionist add-ons. These features are what drags the incumbents toward complexity and higher prices [1][7][12].
   - *Feeds:* PRD non-goals.

## Open questions

| Question | How to answer it |
|---|---|
| Do solo pros actually want negotiation history, or is the text thread "good enough"? | 5–10 interviews with solo operators across 3+ trades, or a user-voice research run (Reddit and app-store reviews, which were blocked this run) |
| Is Housecall Pro's e-signature and good-better-best on Basic? Is Joist's e-signature and SMS on Basics? | A trial sign-up, or the vendors' plan-comparison tables (checkmarks didn't render for our tools) |
| Invoice Simple's official current prices and Stripe card fees | A manual check of invoicesimple.com/pricing (blocked for our tools) |
| Does Housecall Pro's "Teams / Individual" pricing toggle hide a cheaper solo plan? | A manual look at the pricing page |
| Should it carry the client's company name or stand alone? | Outside this research. Needs a decision with the client, and possibly a brand-trust survey of the target users |
| How big is the reachable market of solo service operators? | A market-sizing pass (pruned from this run) |

## Source appendix

| # | Claim/finding it supports | Publisher | Pub date | Accessed | Confidence |
|---|---|---|---|---|---|
| [1] | Jobber tiers, prices, feature gating, payment fees, trial | [Jobber — pricing page](https://www.getjobber.com/pricing/) | 2026-09 | 2026-10-19 | high |
| [2] | Jobber quote approval, request changes, signature wipe on edit, quote → job | [Jobber Help Center — Quote approvals](https://help.getjobber.com/en/articles/quote-approvals/) | 2026-08 | 2026-10-19 | high |
| [3] | Jobber Core includes online quote viewing and approval | [Jobber Help Center — The Core plan](https://help.getjobber.com/en/articles/the-core-plan/) | 2026-08 | 2026-10-19 | high |
| [4] | Jobber 1–2★ reviews: price rises, upgrade pushes, lost quotes; 4.2/5 from 233 | [Trustpilot — Jobber reviews](https://www.trustpilot.com/review/getjobber.com?stars=1&stars=2) | 2026-10 | 2026-10-19 | medium |
| [5] | Jobber 2026 price increases (Core to $49) | [PricingSaaS — Jobber diffs 2026 Q2](https://pricingsaas.com/companies/jobber/diffs/2026Q2) | 2026-04 | 2026-10-19 | medium |
| [6] | Jobber 2026 price increase (independent tracker) | [CostBench — Jobber price increase](https://costbench.com/changelog/jobber-price-increase-2026-02-3/) | 2026-02 | 2026-10-19 | medium |
| [7] | Housecall Pro tiers, Basic inclusions and exclusions, add-ons, trial | [Housecall Pro — pricing page](https://www.housecallpro.com/pricing/) | 2026-10 | 2026-10-19 | high |
| [8] | Housecall Pro processing fees (2.99% online, ACH 1%, Instapay +1%) | [Housecall Pro Help — Payment processing options](https://help.housecallpro.com/payments/housecall-pro-payment-processing-options) | 2026-07 | 2026-10-19 | high |
| [9] | Housecall Pro estimate e-signature (beta), signed PDF with IP address and timestamp | [Housecall Pro Help — E-signatures on estimates](https://help.housecallpro.com/en/articles/10040275-e-signatures-on-estimates-beta) | 2026-07 | 2026-10-19 | medium |
| [10] | Housecall Pro good-better-best options and follow-ups marketed; no version history found | [Housecall Pro — Estimates feature page](https://www.housecallpro.com/features/estimates/) | 2026-10 | 2026-10-19 | medium |
| [11] | Housecall Pro 2.9/5 from 694 reviews; cancellation, AI support, payout and invoice complaints | [Trustpilot — Housecall Pro reviews](https://www.trustpilot.com/review/housecallpro.com?stars=1&stars=2) | 2026-10 | 2026-10-19 | high |
| [12] | Joist tiers and prices, tier features, no free plan, Run tier, AI receptionist | [Joist — pricing page](https://www.joist.com/pricing/) | 2026-10 | 2026-10-19 | high |
| [13] | Joist Payments fees (card up to 3.49% + $0.49; ACH 1%, capped at $15) | [Joist Help Center — Transaction fees](https://support.joistapp.com/en/articles/9212767-what-is-the-transaction-fee-for-joist-payments) | 2026-06 | 2026-10-19 | high |
| [14] | Joist Basics cap: 5 estimates and invoices combined per month | [Joist Help Center — Basics FAQs](https://support.joistapp.com/en/articles/9212975-joist-basics-faqs) | 2024-07 | 2026-10-19 | high |
| [15] | Joist client signs an estimate or invoice in-document | [Joist Help Center — Signing](https://support.joistapp.com/en/articles/9212953-how-do-i-or-my-client-sign-an-estimate-or-invoice) | undated | 2026-10-19 | medium |
| [16] | Joist "Send by SMS" hands off to the phone's own messaging app | [Joist Help Center — Sending](https://support.joistapp.com/en/articles/9212952-how-do-i-send-an-estimate-or-invoice-to-my-client) | undated | 2026-10-19 | medium |
| [17] | Joist user complaint about paywalled photos; switched to a free FieldPulse app | [ContractorTalk forum](https://www.contractortalk.com/threads/joist-app.418029/page-3) | undated | 2026-10-19 | low |
| [18] | Joist review summary: payment delays, fees, price rises | [GetApp — Joist](https://www.getapp.com/industries-software/a/joist/) | undated | 2026-10-19 | low |
| [19] | Invoice Simple tiers, prices, caps, July 2026 rise | [PricingSaaS — Invoice Simple](https://pricingsaas.com/companies/invoicesimple) | 2026-09 | 2026-10-19 | medium |
| [20] | Invoice Simple fee pass-through; ACH 1%, capped at $15 | [Invoice Simple Help — Customers cover fees](https://help.invoicesimple.com/en/articles/8525311-how-can-my-customers-cover-my-online-payment-fees) | 2026-06 | 2026-10-19 | medium |
| [21] | Invoice Simple client signature is Premium-only, "presentation purposes only" | [Invoice Simple Help — Client signs an estimate](https://help.invoicesimple.com/en/articles/8595229-how-can-i-request-a-client-signs-an-estimate) | undated | 2026-10-19 | high |
| [22] | Invoice Simple PayPal fee 3.49% + $0.49 | [Invoice Simple Help — PayPal processing fee](http://help.invoicesimple.com/en/articles/6305199-what-is-the-processing-fee-for-payments-received-over-paypal) | 2025-08 | 2026-10-19 | high |
| [23] | Invoice Simple 4.0/5 from 396 reviews, 31% 1★, price and cap complaints, praised for ease of use | [Trustpilot — Invoice Simple reviews](https://www.trustpilot.com/review/invoicesimple.com) | 2026-10 | 2026-10-19 | high |
| [24] | Invoice Simple cancellation and billing complaints | [Software Advice AU — Invoice Simple reviews](https://softwareadvice.com.au/reviews/373789/invoice-simple) | undated | 2026-10-19 | low |
| [25] | Payments are a Jobber revenue stream (Instant Payouts, Stripe Capital) | [Stripe — Jobber customer story](https://stripe.com/en-cn/customers/jobber) | undated | 2026-10-19 | medium |
| [26] | Jobber: "the financial hub for a $400B home-services market" (fintech strategy) | [Built In Colorado — Jobber job posting](https://www.builtincolorado.com/job/sr-manager-product-marketing-fintech/9986329) | undated | 2026-10-19 | medium |
| [27] | Substitute: Venmo, PayPal and Zelle don't integrate with accounting | [Mike Holt forums](https://forums.mikeholt.com/threads/receiving-payment-by-venmo.2563951) | undated | 2026-10-19 | low |
| [28] | SideWRK positioning: phone estimate → approval → get paid, no per-invoice fee | [Product Hunt — SideWRK](https://www.producthunt.com/products/sidewrk/makers) | undated | 2026-10-19 | low |
| [29] | Joist free plan removed and Basics moved to paid (dates inconsistent across snapshots) | [PricingSaaS — Joist diffs](https://pricingsaas.com/companies/joist/diffs/2026W08) | 2026-02 | 2026-10-19 | low |
| [30] | Invoice Simple plan caps (3 / 10 / unlimited invoices), unlimited estimates, online payments, Premium restores previous invoices; generic positioning | [Invoice Simple — plan pages (search excerpts; site returned 403)](https://www.invoicesimple.com/pricing-packages/essentials) | undated | 2026-10-19 | medium-low |
| [31] | Joist client can cover the processing fee | [Joist Help Center — Cover the processing fee](https://support.joistapp.com/en/articles/9330848-cover-the-processing-fee-with-stripe) | undated | 2026-10-19 | medium |
| [32] | Housecall Pro in-person finger-signature approval and manual approval by the pro | [Housecall Pro Help — Estimate approval signature](https://help.housecallpro.com/en/articles/2826804-estimate-approval-signature-iphone) | undated | 2026-10-19 | medium |

## Staleness map

Re-check windows: pricing and feature claims 3 months, sentiment 24 months, monetization 12 months. Computed with `recon_kit.py staleness`.

| Claim | Class | Pub date | Re-check by |
|---|---|---|---|
| [13] Joist Payments fees | pricing | 2026-06 | **2026-09-01 (overdue)** |
| [8] Housecall Pro processing fees | pricing | 2026-07 | **2026-10-01 (overdue)** |
| [9] Housecall Pro e-signature (beta) | feature | 2026-07 | **2026-10-01 (overdue)** |
| [2] Jobber request-changes and signature-wipe behaviour | feature | 2026-08 | 2026-11-01 |
| [1] Jobber Core price and gating | pricing | 2026-09 | 2026-12-01 |
| [19] Invoice Simple prices and caps | pricing | 2026-09 | 2026-12-01 |
| [7] [12] [21] [10] Housecall Pro, Joist and Invoice Simple prices and features | pricing / feature | 2026-10 | 2027-01-01 |
| [25] Jobber payments strategy | monetization | undated (accessed 2026-10) | 2027-10-01 |
| [4] [11] [23] Review sentiment | sentiment | 2026-10 | 2028-10-01 |

The three overdue rows come from live help-center pages read today. Their dates reflect each page's last update, not when we read them. Earliest re-check: **2026-09-01, already passed**, so confirm the Joist and Housecall Pro fee pages before quoting them in pricing work.
