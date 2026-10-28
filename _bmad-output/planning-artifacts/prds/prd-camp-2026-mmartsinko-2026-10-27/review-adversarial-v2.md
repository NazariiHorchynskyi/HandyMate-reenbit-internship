---
title: 'Adversarial review v2: PRD Solo Service Provider App'
reviewed: 'prd.md (version 2) + addendum.md, 2026-10-27'
date: '2026-10-28'
lens: 'bmad-review / adversarial: hostile senior reviewer, built exactly as written'
previous: 'review-adversarial-general.md (v1)'
---

# Adversarial review v2: PRD Solo Service Provider App

**Premise.** Every finding assumes a dev team builds exactly what v2 says. Findings already raised on v1 and fixed in v2 are not repeated. Where a v1 fix opened a new hole, or left a residue, it is reported as new. Severity was added at the caller's request; the base adversarial lens does not rank findings.

**Verdict.** v2 closes the obvious v1 holes, but money still leaks at the edges of the state machines: payments that land outside the happy path, Job statuses that move freely under the Profit numbers, and refunds that lock a Job. Strategically, the delivery order builds almost the whole product before anything tests whether Providers will pay, and nothing instruments the metrics that are supposed to prove the thesis.

**Counts:** Critical 2 · High 11 · Medium 10 · Low 6 · **Total 29**

---

## Status of the v1 criticals and highs

| v1 | Status in v2 | Residue reported below |
|---|---|---|
| C-1 Cash can't be recorded without email or Payout account | **Resolved.** FR-51 records from Draft, no email, no Payout account; FR-41 sends without Pay online. | — |
| C-2 Double payment | **Mostly resolved.** FR-47/48/54, one checkout per Version. | C-1 (undo after duplicate, payment on superseded Version) |
| H-1 Sent Invoice editable | **Resolved.** FR-42 Edit → Draft, FR-43 Void, FR-48 matches the session amount. | C-1 (race between Edit and checkout completion) |
| H-2 No refunds or undo | **Mostly resolved.** FR-52, FR-53, cards only. | H-1 (refunds lock the Job) |
| H-3 No cancel or withdraw | **Resolved.** FR-33, FR-35, Job Cancelled. | C-2 (cancelling a Job has no side effects) |
| H-4 Late bounces, no resend | **Resolved.** FR-28 bounce flag and Resend. | H-4 (Resend can't rotate the link), M-6 |
| H-5 No versioning | **Resolved.** FR-29 Versions and response records. | M-3 (Photos are not in the Version) |
| H-6 Profit overview untestable | **Resolved** as a definition. | H-11 (no past periods, double counting) |
| H-7 Delete rules | **Resolved.** FR-15, FR-25, FR-36, FR-45. | M-4 ("sent" is ambiguous) |
| H-8 Photo leaks | **Mostly resolved.** NFR-12. Link expiry still "Later" (OQ-18). | H-4 |
| H-9 Invoice bypasses Estimate | **Partly resolved.** FR-19 prompt, FR-37 link lock, FR-38. | H-2 (Estimate can still move after an Invoice exists) |
| H-10 Block side effects | **Resolved.** FR-63, FR-64. | H-3, L-3 |
| M-1 (v1) cash in Read-only | **Still open**, parked in OQ-12 with the harmful default. | H-3 |

---

## Critical

### C-1. Online payments that land off the happy path still have no defined outcome
- **Location:** FR-42, FR-43, FR-48, FR-52, FR-54; §6.2 Invoice ("Draft or Sent → Paid: online payment confirmed")
- **Problem:** FR-54 covers a payment on a **Paid** or **Void** Invoice only. Two common cases fall through it:
  1. **Edit vs checkout race.** Linda is on the gateway page for Version 1 ($165). At 14:02 Frank taps Edit (FR-42); the Invoice goes to Draft and the app asks the gateway to cancel the session. Linda submitted her card at 14:01:59. The gateway can't expire a session that is already completing, and the webhook arrives for a superseded Version while the Invoice is Draft, with a new total of $180. §6.2 literally allows "Draft → Paid (online payment confirmed)", so a literal build marks the edited $180 Invoice Paid with $165 collected. Profit, the Payments log and the Customer link are all wrong. A careful build has no rule at all.
  2. **Undo after a duplicate.** Rosa records cash (FR-51). The Customer had already paid online, so FR-54 logs the payment and flags "Possible duplicate payment". Rosa sees that the cash entry was the mistake and taps Undo payment (FR-52). The Invoice goes back to Sent and, per FR-52, "its Customer link offers Pay online again, through a new checkout session". Money has already been captured, yet the Invoice shows unpaid, the Job drops back to In progress, and the Customer can be charged a third time. Nothing lets the Provider say "the online payment is the real one".
- **Fix:** Add an FR, "Payment received that doesn't match the current state". A confirmed online payment for **any** Version, in any status, is logged against the Invoice. If the Invoice isn't Paid and the amount equals the paid session's Version total, the Invoice becomes Paid **at that Version's amount**, and the Provider is notified that the Customer paid an earlier Version. Otherwise it's flagged. Remove "Draft → Paid (online)" from §6.2, or tie it explicitly to this rule. In FR-52, if any confirmed online Payment exists on the Invoice, Undo of a manual Payment leaves the Invoice Paid by that online Payment and clears the duplicate flag. Add an acceptance test for each scenario.

### C-2. Job status is a free-for-all, yet it alone decides what the Profit overview counts
- **Location:** FR-20 ("Any status → any status"), FR-21, FR-52, FR-59, §6.2 Job, Glossary "Job"
- **Problem:** The Profit overview, the product's reason to exist, counts only Jobs **Completed** in the period, by completion date. Job status can be changed by hand with no guards, and status changes have no side effects on Documents:
  1. Frank's Job completes on payment Tuesday (FR-21). On Wednesday he sets it to Scheduled to plan a warranty revisit. Its $150 disappears from this week. When he sets it Completed again next week, FR-20 stamps a new completion date and the revenue moves to next week.
  2. The Customer calls off the work. Frank sets the Job to **Cancelled** but forgets the Sent Invoice and Sent Estimate. Their links stay live. The Customer pays, and FR-21 silently flips Cancelled → Completed. Or the Customer approves, and FR-32 tells Frank to "schedule the work" on a Cancelled Job.
  3. A Job with a **Paid** Invoice is set to Cancelled. FR-59 now counts its Expenses under "Costs on unbilled Jobs" (it's Cancelled), and its revenue nowhere.
  4. FR-52 sends the Job to **In progress** on undo, even if it was Created when the payment was recorded (UJ-5: Rosa's Job was never In progress).
- **Fix:** Add guards to §6.2 Job: a Job whose Invoice is Paid can't leave Completed except through FR-52. Cancelling a Job is refused while it has a Sent Estimate or a Sent or Paid Invoice, or it must withdraw or cancel the Estimate and void the Invoice after a confirmation. FR-21 doesn't fire on a Cancelled Job; it raises a Notification instead. FR-52 restores the Job's status from before the automatic completion. Keep the first completion date when a Job is re-completed, or say explicitly that revenue moves.

---

## High

### H-1. A refund locks the Job: the Provider can't re-invoice, and Profit can't be reconciled
- **Location:** FR-46, FR-53, FR-58, Glossary "Job" (one non-Void Invoice), Glossary "Profit"
- **Problem:** A Paid Invoice can't be edited, voided or deleted (FR-46). Refunded is only a *flag* on Paid. Linda was charged $165 instead of $150; Frank refunds her in full from the gateway dashboard to re-bill correctly. The Invoice stays Paid + Refunded, the Job stays Completed, and the one-Invoice-per-Job rule stops him issuing a corrected Invoice on the same Job. He must open a second Job, which splits Expenses from revenue. The money is also undefined:
  - FR-58 subtracts refunds (tax-inclusive gateway amounts) from an Invoice total **excluding** tax. A full $165 refund of a $150 + $15 tax Invoice gives "invoiced −$15".
  - Gateways usually keep the original fee on refund and add a dispute fee (about $15). FR-53 "Profit uses the net amount" doesn't say whether either one counts.
  - The fee on a duplicate payment (FR-54), and any payment logged against a Void Invoice, have no place in the Profit formula.
- **Fix:** After a full refund, allow Paid + Refunded → Void (gateway-confirmed), freeing the Job for a new Invoice. Define the refund split: tax refunded pro rata, Profit invoiced = total excl. tax × (1 − refunded share). Define that Payment fees in Profit include non-returned fees and dispute fees reported by the gateway. Define whether payments on Void or duplicate entries touch Job Profit (recommend: they don't, but their fees do). Add a worked example.

### H-2. Estimates can still move after the Job has an Invoice
- **Location:** FR-19, FR-26, FR-34, FR-35, FR-37, FR-38, FR-45, §6.2 Estimate
- **Problem:** FR-38 blocks an Invoice only when the Estimate is **Sent**. §6.2 Estimate transitions never check for an Invoice. So:
  - Job has a Rejected Estimate; Rosa invoices directly. Later she revises and resends the Estimate (FR-34, Rejected → Sent). The Customer approves an Estimate for work already invoiced or paid. FR-37's "An invoice was issued" message only covers links that existed *before* the Invoice.
  - Job has a Draft Estimate and an Invoice; the Estimate is later sent and approved. FR-37 then offers "Create invoice" on a Job that already has one, breaking the one-Invoice rule.
  - Approved Estimate → Invoice Sent → Provider cancels the Estimate (allowed) → copies it into the same Job (FR-26 allows it, because the Estimate is Cancelled) → sends a new Estimate against a Sent or Paid Invoice.
  - FR-45 "copy any Invoice" never says which Job the copy goes to; a copy into the same Job violates the Glossary.
- **Fix:** Add one rule to §6.2: once a Job has a non-Void Invoice, its Estimate is frozen; no Draft → Sent, Rejected → Sent, or new Estimate on that Job. FR-37 is hidden when a non-Void Invoice exists. Define Invoice copy like FR-26: a new Job unless started inside a Job with no non-Void Invoice.

### H-3. Read-only mode strands live receivables, while the links keep collecting
- **Location:** FR-9, FR-33, FR-37, FR-42, FR-51, FR-63, §6.3, OQ-12 (typed "Later")
- **Problem:** In Read-only mode the Customer side stays fully live (approve, reject, pay), but the Provider can't act on any of it:
  - Frank tapped Edit on a Sent Invoice (FR-42) the day before his grace period ended. Its link now says "This invoice was updated, check your email", and no email will come, because he can't resend. The Customer can't pay online, and Frank can't record the check the Customer hands him. The receivable is stuck until he pays us.
  - The Customer approves; Frank can't create the Invoice. A Customer reports a wrong amount; Frank can't void.
  - A Trial user who never subscribes leaves Estimates approvable and Invoices payable **forever** (links don't expire, OQ-18 "Later"). Customers keep approving work for a business that has walked away, and Notifications go to an inbox nobody reads.
  - FR-63 makes the opposite choice for blocked accounts (links read-only, no payment). Two "account can't act" states have opposite Customer-side behaviour with no rationale.
  OQ-12 already names the cash conflict, but it's typed **Later** and the default is the harmful one.
- **Fix:** In Read-only mode allow: Record and Undo payment, Resend, Void, and Withdraw (actions that close existing obligations, not new work). Decide what Customer links do after N days of Read-only, for example read-only with "Contact {business} directly", like FR-63. Retype OQ-12 as **Flow**, due before UX sign-off.

### H-4. Customer links can't be revoked or rotated, and still never expire
- **Location:** FR-28 (Resend), FR-29, FR-31, NFR-9, NFR-12, OQ-18 ("Later"), UJ-1 edge case
- **Problem:**
  - UJ-1 assumes the typo bounces. Often it doesn't: `linda@gmial.com` is a live catch-all domain. A stranger receives a live link with Linda's name, home address, prices and (on Invoices) Photos of her home, and can **approve or pay**. Frank fixes the email and taps Resend, which per FR-28 sends **the same link**, so he can't revoke the stranger's copy. His only tool is Withdraw or Edit, which also kills Linda's link.
  - Paid Invoice links show the home address and photos forever. v1 asked to decide OQ-18 before launch; v2 still types it "Later".
  - The token lives in the URL path. Nothing requires `Referrer-Policy: no-referrer`, so it leaks to the gateway, CDNs or any third-party asset on the page.
  - Customer-side races aren't specified: Linda has the page open and taps Approve (POST) seconds after Frank withdrew or cancelled. NFR-21 covers Provider records only.
- **Fix:** Resend to a **changed** email rotates the token and invalidates the old one; a "Revoke link" action rotates the token without changing the Version. Customer actions are validated against the current Version and status at POST time; a stale action is refused with the current-state message. Add `no-referrer` and no third-party scripts on Customer pages to NFR-9. Decide OQ-18 for launch (for example, read-only 90 days after Paid or Cancelled, Photos removed).

### H-5. The only delivery channel can be destroyed by unverified, card-less Trial accounts
- **Location:** NFR-20, FR-1, FR-2, FR-5 (no card, OQ-7), FR-63 (blocking only after a complaint), §7 "Not a verification service", Risk 3
- **Problem:** Every Customer email goes from **our** verified domain with a sender name the Provider types freely. Any card-less Trial can register "PayPal Billing" or "County Water Dept", send hundreds of "Pay {business} directly" Invoices with a phone number, or approval links, from our domain. There is no send limit and no review before sending. Spam complaints damage the shared domain reputation, and every honest Provider's Estimates go to spam. SM-6 and the whole approve and pay flow die, and the fix (blocking after a complaint) comes after the damage. There is also no `Reply-To`: when Linda replies "Can you do Thursday?", the reply goes to our no-reply domain and is lost.
- **Fix:** Add NFR: per-account send limits during the Trial (for example 20 Customer emails a day), a blocklist for the sender name (brands, government, banks), separate subdomains or IP pools for Trial and paid senders, complaint-rate monitoring with automatic suspension of sending, and `Reply-To` set to the Provider's account email. Add the residual risk to §10.

### H-6. Customers without email can't receive anything, and the cheap fix is excluded
- **Location:** FR-28 ("Send is offered only when the Customer has an email"), FR-41, UJ-5, §1 design principle, Risk 3, OQ-3
- **Problem:** The design principle is "as easy as replying to a text", and the target user is around 60 with repeat, often older, Customers. UJ-5's Mr. Doyle gets **no Document at all**: no invoice number to write on his check, no "professional look" (JTBD Social). The PRD treats SMS as the only alternative (with 10DLC cost), but a web app can hand the Customer link to the phone's share sheet (Messages, WhatsApp) at near-zero cost and with no carrier registration, because the Provider sends it from his own phone. Because v2 binds sending to email, the default makes the most common Customer type in the stated segment second-class.
- **Fix:** Add "Share link" next to Send: it creates the Version and link exactly like Send, then opens the device share sheet or copies the link. Status becomes Sent, with no bounce tracking. Keep SMS out of scope. Record in OQ-3 that this answers part of it.

### H-7. One Invoice per Job contradicts the PRD's own repeat-customer journey and the extra-work workaround
- **Location:** Glossary "Job", OQ-4 (Data model), UJ-5 ("Lawn – October"), §2.1, §4.6 Notes, FR-26, OQ-10
- **Problem:** §2.1 says the product is for Providers with **regular, repeat Customers**. UJ-5 shows a Job named "Lawn – October" for a customer mowed every two weeks and paid by check **at the door**, so two payments in October. The data model allows one Invoice per Job, so the second mow needs a second Job; the journey's own Job naming is impossible. Separately, the interim answer to OQ-2 (§4.6 Notes) is "copy the Approved Estimate and send the copy". FR-26 puts that copy on a **new Job** unless the original was cancelled, so extra work found mid-job splits revenue from Expenses and Visits (a wrong Profit on both). If cancelled instead, Linda's approved link suddenly says "This estimate was cancelled". "One Estimate and one Invoice per Job" is the most expensive assumption in the PRD to reverse after slice 1.
- **Fix:** Get OQ-4 and OQ-10 answered before slice 1 starts, not before UX sign-off. If the default stays, rename UJ-5's Job ("Lawn – 10/14") and state that each visit-and-payment is its own Job. For OQ-2, allow a second Estimate ("Change order") on the same Job whose approval adds lines to the Invoice, or say plainly that the interim workaround splits Profit.

### H-8. Expensive-to-reverse assumptions are scheduled to be answered after the code that depends on them
- **Location:** §11 ("due before the UX spec is signed off"), §8.1 slice 1, OQ-4, OQ-5, OQ-6, OQ-7, OQ-21, OQ-24
- **Problem:** Slice 1 builds Line items, tax, Versions, Payments and Job Profit. The answers that change their shape are open:
  - **OQ-21:** the client literally said "tax included" (T 29:34). If prices include tax, the subtotal, the rounding rule, the Profit "excluding tax" figure and every stored Version change meaning. Per-line rates (labor vs materials, common in US states) change the Line item model.
  - **OQ-24:** cost price on Catalog items changes the Profit formula and the Catalog model.
  - **OQ-5:** "invoiced or paid" decides whether SM-C2 and Risk 2 matter at all (see M-7).
  - **OQ-6** is typed **Config**, but a 10× price ambiguity ($3 vs $33) decides whether the business works (Risk 5), whether a card-free Trial makes sense (OQ-7), and whether gateway fees on the subscription (about 13% at $3) are tolerable. That's a business-model decision, not a setting.
  Versions are immutable by design, so anything sent under the wrong semantics can't be migrated.
- **Fix:** Add a "Gate 0" to §8.1: OQ-4, OQ-5, OQ-21, OQ-24 answered before slice 1 stories are written; OQ-6 and OQ-7 before slice 4. Retype OQ-6 as Data model / Business. Store a `tax_mode` and `tax_rate` per Line item now even if the UI shows one rate, so a "yes" to OQ-21 isn't a migration of immutable data.

### H-9. FR-53, FR-55, BR-4 and OQ-8 all depend on a gateway account model nobody has chosen
- **Location:** FR-50, FR-53 (refund "from the gateway's dashboard"), FR-55 (export "through the gateway's own tools"), BR-4 ($0 fee), BR-5, OQ-8 (chargebacks), addendum "Payment gateway"
- **Problem:** The addendum says "something like Stripe Connect" without choosing the account type or charge type, but the FRs already assume one:
  - FR-53 and FR-55 assume the Provider has a full gateway dashboard to refund and export. That holds for full ("Standard"-style) accounts, which are the hardest onboarding for a 60-year-old. Lighter hosted-onboarding accounts give the Provider a limited dashboard, may leave refunds and disputes to the platform, and usually cost the **platform** a monthly fee per active account plus payout fees.
  - With platform-side charge types, the platform pays card fees and carries negative balances from chargebacks, which contradicts BR-5 and answers OQ-8 by accident.
  - At a $3 subscription, per-account platform costs can exceed the revenue per Provider (BR-4 says we take $0 per Payment).
- **Fix:** Turn this into an explicit architecture decision before slice 3, recorded in the PRD as a constraint: account type, charge type (direct charges so the Provider pays fees and owns disputes), and whether refunds happen in-app. If the chosen type doesn't give Providers a refund dashboard, FR-53 must become an in-app refund. Add the per-account platform cost to Risk 5.

### H-10. The success metrics can't be measured, and the plan tests the thesis last
- **Location:** §9 (SM-1 to SM-6, SM-C1 to SM-C4), §8.1 delivery order, §1 thesis, Risk 1
- **Problem:**
  - No FR or NFR requires product analytics. SM-3 (time to first send), SM-5 ("opened the Profit overview twice"), SM-C3 (emails per Customer per Job) and SM-C4 (taps) all need event tracking that nobody will build, plus a privacy and consent decision.
  - The thesis is "they will **pay** for profit + simplicity". Slices 1–3 run with "Trial always on" (FR-5 treated as on), so willingness to pay is first observable after slice 4, when the budget is spent. Slice 2 is labelled "The thesis" but bundles Calendar and Visits, which test nothing about the thesis.
  - SM-5 is correlational and self-selecting (engaged users open every screen more often). It reports 90 days after a cohort's first month, so roughly month 5 at the earliest.
  - SM-1 (1,500 in 12 months) has no interim milestones, so there is no early-warning point to pivot on price or segment.
- **Fix:** Add NFR "Product analytics": a named event list covering every SM, with consent handling. Move Subscription (FR-5 to FR-10) ahead of online payment, or run a paid pilot after slice 2, so willingness to pay is measured early. Add leading indicators: week-4 retention of Providers with at least 3 Jobs with Expenses, and SM-1 checkpoints at months 3 and 6. Re-label slice 2, or split Calendar out of it.

### H-11. The Profit overview can't answer "did last week make money?" and double counts in-flight costs
- **Location:** FR-59, UJ-6
- **Problem:**
  - Only "this week" and "this month" exist. On Monday morning, the week Frank wants to review is gone; on the 1st, the month is empty. There is no previous-period navigation, so the thesis screen is blank or near-blank at the moments Providers review their numbers.
  - "Costs on unbilled Jobs" sums Expenses dated in the period on Jobs that are Cancelled **or have no Invoice**. That catches every normal in-flight Job (Expenses this week, Invoice next week). Next week, when the Job completes, FR-59 counts **all** its Expenses again in that week's Job totals. The same $38 part shows in two weeks.
  - In-progress Jobs **with** a Sent Invoice have their Expenses in neither line.
  - The headline Profit ($920.20 in UJ-6) excludes unbilled costs, so "did this week make money" shows a higher number than reality.
- **Fix:** Add previous and next navigation for both periods, at minimum the last 12 weeks and months. Limit "Costs on unbilled Jobs" to Cancelled Jobs and Completed Jobs with no Invoice, or rename it "Costs on open Jobs (will count when completed)" and keep it out of any total. State which number is the headline, and add UJ-6 as a numeric acceptance test that includes one in-flight Job.

---

## Medium

### M-1. Completion date is the tap time, so backdated cash lands in the wrong period
- **Location:** FR-20, FR-21, FR-51 (payment date), FR-59
- **Problem:** Rosa collects checks Friday and records them Monday with Friday's date. FR-21 completes the Jobs at the moment of recording, and FR-20 stamps that moment, so Friday's work counts in next week. FR-51's date has no bounds: a future date, or one before the Invoice date, is accepted.
- **Fix:** When FR-21 completes a Job, the completion date = the payment date (for online, the gateway's payment time). Payment date ≤ today and ≥ the Invoice's issue date.

### M-2. The Subscription state table is missing states that billing will actually produce
- **Location:** §6.2 Subscription, FR-6, FR-7, FR-8, FR-63, FR-56
- **Problem:** Missing states: "Trialing with a subscription waiting" (FR-6) and what happens when its first charge fails at Trial end (Past due? Expired? no grace?); "Cancel pending" (Active, set to end) and whether the Provider can undo the cancellation without being double-billed; how Blocked (FR-63, "billing stops") interacts with these states, and what billing does on unblock. FR-56 sends no Trial-ending or upcoming-renewal notice, which the addendum's auto-renewal laws (California) and SM-2 conversion both need.
- **Fix:** Extend the table with Trialing+Subscribed, Cancel pending, and Blocked (an overlay, with precedence over all). Add Notifications: Trial ends in 3 days, renewal in 7 days for yearly billing, cancellation confirmed.

### M-3. Photos are not part of the Version, so what the Customer saw can change after sending
- **Location:** Glossary "Version", FR-29, FR-39, NFR-12, addendum "Electronic acceptance"
- **Problem:** The Version snapshot lists Line items, tax, totals, Company profile and Customer details, but no Photos. A literal build stores Photos on the Invoice, so adding or deleting a Photo on a Sent Invoice changes the "unchanged" Version the Customer is viewing, without a new Version. It's also unclear whether the Photo-delete action counts as an edit (FR-42) or whether a Paid Invoice's Photos are locked (FR-46).
- **Fix:** Add Photos (references to immutable files) to the Version definition. Adding or removing a Photo is an edit under FR-42. Photos on a Paid Invoice are locked.

### M-4. "Has a sent Document" is ambiguous, so deletes can destroy evidence
- **Location:** FR-15, FR-25, FR-36, FR-45, FR-40, NFR-19
- **Problem:** "Sent" could mean the current status or "ever sent". A Withdrawn Estimate (back to Draft), an Edited Invoice (back to Draft) and a Void Invoice have all been sent and may hold Versions, response records and, for Void, a late payment (FR-54). Under the status reading, "delete Drafts" (FR-36, FR-45) and the Customer and Job cascades delete them, along with the approval evidence the addendum relies on. Numbers are assigned at creation, so deleting Drafts leaves gaps in a sequence Providers will read as an invoice register.
- **Fix:** Define "sent" as "has at least one Version". Documents with Versions can't be deleted, only cancelled or voided, and they block Job and Customer deletion. Assign numbers at first send, or state that gaps are expected.

### M-5. Edit and Withdraw leave the Customer with a dead link and no new email
- **Location:** FR-29, FR-33, FR-42, FR-9
- **Problem:** After Edit (FR-42) or Withdraw (FR-33), the old link says "updated, check your email for the latest version" (or "withdrawn"), but no new Version exists until the Provider sends again, which may be never (he got distracted, or went Read-only; see H-3). The Customer is told to check an email that doesn't exist.
- **Fix:** Show "{business} is updating this document" until a new Version is sent. Remind the Provider (Notification or banner) when a Document has been back in Draft for 24 h after being sent.

### M-6. Send status is defined both synchronously and as a queue
- **Location:** FR-28, NFR-20, §6.2 Estimate and Invoice, FR-36, FR-45
- **Problem:** FR-28: status becomes Sent "when the email service accepts the message", otherwise stays Draft with the reason shown, which implies a synchronous call. NFR-20: handed to the email service "within 1 minute", which implies a queue. With a queue, the Version and link exist while the status is still Draft, and a refusal comes back after the Provider has left the screen. "Not delivered" is a flag on the Version but appears nowhere in §6.2 or in the lists (FR-36, FR-45), so the Provider can't find bounced Documents.
- **Fix:** Pick one. If queued: add a transient "Sending" state, make an async refusal a Notification, and roll back the Version. Show "Not delivered" as a badge in the lists and as a list filter.

### M-7. Risk 2 and SM-C2 misdiagnose how unrecorded cash breaks Profit
- **Location:** FR-58 ("Profit counts the Invoice whether paid or not"), FR-59, Risk 2, SM-C2
- **Problem:** Risk 2 says unrecorded cash makes Profit wrong. Under FR-58, payment status doesn't change Profit at all. The real failure is that, without a recorded payment, FR-21 never fires and the Job is never Completed, so it is **missing from the Profit overview**. SM-C2 counts "Completed Jobs with no Payment" and so measures the wrong population; the damaging Jobs are the ones never completed.
- **Fix:** Rewrite Risk 2 to describe the real failure. Replace SM-C2 with "Jobs with a Sent or Draft Invoice older than 14 days and not Completed". Consider a prompt on the Job ("Paid in cash? Record it") when a Work visit is in the past.

### M-8. Several NFRs and metrics can't be turned into pass/fail tests
- **Location:** NFR-3, NFR-13, NFR-17, NFR-18, FR-23, §9
- **Problem:**
  - NFR-13 "usable within 3 s" names no metric (LCP? interaction-ready?) and no test device.
  - NFR-17 "at most 3 taps": it's unclear whether the send confirmation and the email-verified check count, and whether the 3 taps start from the Job screen or from the Estimate.
  - NFR-18 "usable at 200% zoom" has no criteria.
  - NFR-3 "two latest major versions" of the Gmail and Outlook in-app browsers don't exist as such; they use the OS web view.
  - FR-23 "Changed (quantity or price)" leaves a renamed line with the same price undefined.
  - SM targets (15%, 50%, 70%) have no baselines and no measurement windows beyond SM-2.
- **Fix:** NFR-13: LCP ≤ 3 s / 2 s on a named mid-range Android over throttled 4G. NFR-17: list the exact taps from the Job screen. NFR-18: no horizontal scroll and no clipped text at 360 px with 200% zoom. NFR-3: "the system web view of the supported OS versions". FR-23: a description change counts as Changed.

### M-9. Glossary, §6.3 and the FRs disagree in small ways a developer will code literally
- **Location:** Glossary "Profit", "Read-only mode", "Job"; FR-19; FR-43; §6.3
- **Problem:**
  - Glossary "Profit" has no refunds; FR-58 has them.
  - Glossary "Read-only mode": "nothing can be created or edited"; FR-9 allows billing and password changes.
  - FR-19 offers an open Job only if it "has no Document of that type", but a Job with a **Void** Invoice or a **Cancelled** Estimate is allowed a new one (Glossary, FR-43, FR-26), so it's never offered.
  - §6.3 "Set a Job to Completed: Provider ✅" lacks the "not in Read-only mode" qualifier that every other Provider row has.
- **Fix:** Align the Glossary with FR-58 and FR-9. FR-19: "has no non-Cancelled Estimate / no non-Void Invoice". Add the qualifier in §6.3.

### M-10. The delivery order has dependency inversions and an unfinished edit
- **Location:** §8.1
- **Problem:**
  - Slice 1 includes FR-43 (void a **Sent** Invoice) and FR-52's "returns to Sent" path, but not FR-41 (send an Invoice), so those can't be tested.
  - FR-57 (Expense tied to a Visit) and FR-23 (Job shows Visits) are in slice 1, while FR-22 (Visits) is in slice 2.
  - "Trial always on" through slice 3 means no slice before 4 can go to real users without giving the product away, which is never stated.
  - The bullet list still contains draft text ("+ additional notes abot customer", "item\catalog") in a document that declares its IDs stable.
- **Fix:** Move FR-41 into slice 1 (send without Pay online), or drop FR-43 and FR-52's Sent path from it. Move FR-22 into slice 1, or remove the Visit link from FR-57 until slice 2. State whether slices 1–3 are internal only. Clean up the bullets.

---

## Low

### L-1. Visits and Addresses aren't protected from edits underneath them
- **Location:** FR-11, FR-22, FR-57
- **Problem:** Editing or deleting an Address changes or breaks every Visit that uses it, including past ones. Deleting a Visit with Expenses tied to it isn't defined (are the Expenses deleted, or unlinked?).
- **Fix:** Visits copy the address text when saved. Deleting a Visit unlinks its Expenses.

### L-2. A $0 Invoice is valid
- **Location:** FR-27, BR-13, FR-41, FR-51
- **Problem:** Unit price ≥ $0 allows a $0 total. It can be sent (with no Pay online, per FR-41) and "paid" by cash (FR-51), which completes the Job with revenue $0.
- **Fix:** A Document total must be > $0 to be sent or recorded as paid, or state that $0 is allowed for warranty work.

### L-3. Blocking removes the Provider's own data access; Admins can't see what they judge
- **Location:** FR-63, FR-64, NFR-19
- **Problem:** A blocked Provider can't sign in, so the 2-year access in NFR-19 doesn't apply to them, and there's no data-request route. Admins can't see Documents, so they block on the complainant's word alone.
- **Fix:** State that NFR-19 excludes blocked accounts, or add a support-request path. Allow an Admin to open a Document by its Customer link or number, read-only, with every view logged.

### L-4. Estimates never expire
- **Location:** FR-31, OQ-9
- **Problem:** A Customer can approve an 8-month-old Estimate at old prices, and the Provider is told to "schedule the work".
- **Fix:** A default validity (for example 30 days, shown on the Estimate) after which the link turns read-only, pending OQ-9.

### L-5. The addendum's checkout guidance can't be implemented as written
- **Location:** addendum "Checkout sessions and webhooks", FR-47
- **Problem:** "Create one checkout session per Invoice Version and reuse it": hosted checkout sessions typically expire within 24 hours, so reuse fails for an Invoice paid days later.
- **Fix:** "At most one *open* session per Version; create a new one when the previous expires, and cancel open ones on any state change."

### L-6. The approval page records IP and browser but shows no consent text
- **Location:** FR-29, FR-31, addendum "Electronic acceptance"
- **Problem:** The approval page collects IP and browser data, but shows no "By approving you agree to this estimate and to doing business electronically" line or privacy link. Consumer e-sign consent and state privacy notices may require one, and Legal can't confirm adequacy without seeing the copy.
- **Fix:** Add the approval-page copy (consent sentence and privacy-policy link) to FR-31, and list it for Legal under NFR-23.
