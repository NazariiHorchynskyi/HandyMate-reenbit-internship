# Validation Report — Solo Service Provider App (PRD v2, post-fix)

- **PRD:** `_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md` (+ `addendum.md`); identical copy at `docs/discovery/27-10-26/prd.md`
- **Rubric:** `.claude/skills/bmad-prd/assets/prd-validation-checklist.md`
- **Run at:** 2026-10-28T14:02:37+02:00
- **Grade:** Poor — 2 critical (adversarial)

## Overall verdict

The rubric pass is strong. All 8 medium fixes from the v2 round landed. Every dimension is strong or adequate, with no critical or high rubric findings. UX and architecture can start from this PRD. Don't freeze it for epics until the 13 Data-model and Flow open questions are answered or explicitly accepted as defaults. One fix caused a regression: FR-41 (Send an Invoice) moved to slice 3, so Invoices built in slice 1 can't be emailed.

The first adversarial pass on v2 changes the picture. Money still leaks at the edges of the state machines. An online payment confirmed after the Provider taps Edit lands on a Draft Invoice: FR-48 marks it Paid at the old amount, and FR-54 covers only Paid and Void Invoices. Undoing a cash entry after a duplicate online payment offers Pay online again for money already captured (C-1). Job status can be changed freely, yet it alone decides what Profit counts, and FR-21 can turn a Cancelled Job back into Completed (C-2). Both criticals were checked against the PRD text and are real. Both are narrow fixes to FR-48, FR-52, FR-54 and §6.2. The 11 highs include links that can't be revoked, Read-only mode stranding unpaid Invoices, abuse of the shared sending domain from Trial accounts that need no card, and no analytics requirement, so SM-5 (the thesis test) can't be measured. The rubric raised that last point too.

The source-fidelity check found the PRD largely faithful: 105 citations checked, 86 hold fully, 15 partly and 4 don't. Two high findings attribute things to the client that the transcript doesn't support. First, recording cash or check payments by hand is cited to T 57:49 and T 44:08/58:30/1:27:33; it is really the team's assumption, tracked as OQ-1. Second, the Glossary's On-site contact "doesn't pay", but at T 1:10:10 the client says the spouse or manager may be the one who pays, and FR-11's rule for who gets Documents rests on this. The parent session checked both against the PRD and the transcript.

The grade is Poor because the report's rule counts any critical finding. On the rubric pass alone it would be Excellent. The gap is two narrow, real money-correctness holes and two attribution errors: a set of targeted edits, not a rewrite.

## Dimension verdicts

- Decision-readiness — strong
- Substance over theater — strong
- Strategic coherence — adequate
- Done-ness clarity — adequate
- Scope honesty — strong
- Downstream usability — adequate
- Shape fit — strong

## Reviewer summaries

- **Adversarial** (`review-adversarial-v2.md`): Critical 2 · High 11 · Medium 10 · Low 6 · Total 29. Verdict: v2 closes the obvious v1 holes, but money still leaks at the edges of the state machines: payments that land outside the happy path, Job statuses that move freely under the Profit numbers, and refunds that lock a Job. Strategically, the delivery order builds almost the whole product before anything tests whether Providers will pay, and nothing instruments the metrics that are supposed to prove the thesis. v1 criticals and highs: 8 resolved, 3 mostly resolved, 1 partly resolved, 1 still open (v1 M-1, cash in Read-only, parked in OQ-12).
- **Source fidelity** (`review-source-fidelity.md`): Critical 0 · High 2 · Medium 4 · Low 6. Citation tally: 105 checked; 86 held; 15 partially held; 4 not supported or contradicted (#5 §1 cash or check recording; #27 Glossary On-site contact "doesn't pay"; #54 §4.7 fallback without link, cash; #60 FR-55 no export of its own). Every cited timestamp exists and is a client turn, except T 1:23:00, correctly labelled as the team's suggestion. All 13 Module 5 open questions are represented in §11.
- **Rubric** (`review-rubric-v3.md`): Critical 0 · High 0 · Medium 7 · Low 7.

## Findings by severity

### Critical (2)

**[Adversarial]** — C-1. Online payments that land off the happy path still have no defined outcome (FR-42, FR-43, FR-48, FR-52, FR-54; §6.2 Invoice "Draft or Sent → Paid: online payment confirmed")
FR-54 covers a payment on a **Paid** or **Void** Invoice only. Two common cases fall through it:
1. **Edit vs checkout race.** Linda is on the gateway page for Version 1 ($165). At 14:02 Frank taps Edit (FR-42); the Invoice goes to Draft and the app asks the gateway to cancel the session. Linda submitted her card at 14:01:59. The gateway can't expire a session that is already completing, and the webhook arrives for a superseded Version while the Invoice is Draft, with a new total of $180. §6.2 literally allows "Draft → Paid (online payment confirmed)", so a literal build marks the edited $180 Invoice Paid with $165 collected. Profit, the Payments log and the Customer link are all wrong. A careful build has no rule at all.
2. **Undo after a duplicate.** Rosa records cash (FR-51). The Customer had already paid online, so FR-54 logs the payment and flags "Possible duplicate payment". Rosa sees that the cash entry was the mistake and taps Undo payment (FR-52). The Invoice goes back to Sent and, per FR-52, "its Customer link offers Pay online again, through a new checkout session". Money has already been captured, yet the Invoice shows unpaid, the Job drops back to In progress, and the Customer can be charged a third time. Nothing lets the Provider say "the online payment is the real one".

Fix: Add an FR, "Payment received that doesn't match the current state". A confirmed online payment for **any** Version, in any status, is logged against the Invoice. If the Invoice isn't Paid and the amount equals the paid session's Version total, the Invoice becomes Paid **at that Version's amount**, and the Provider is notified that the Customer paid an earlier Version. Otherwise it's flagged. Remove "Draft → Paid (online)" from §6.2, or tie it explicitly to this rule. In FR-52, if any confirmed online Payment exists on the Invoice, Undo of a manual Payment leaves the Invoice Paid by that online Payment and clears the duplicate flag. Add an acceptance test for each scenario.

**[Adversarial]** — C-2. Job status is a free-for-all, yet it alone decides what the Profit overview counts (FR-20 "Any status → any status", FR-21, FR-52, FR-59, §6.2 Job, Glossary "Job")
The Profit overview, the product's reason to exist, counts only Jobs **Completed** in the period, by completion date. Job status can be changed by hand with no guards, and status changes have no side effects on Documents:
1. Frank's Job completes on payment Tuesday (FR-21). On Wednesday he sets it to Scheduled to plan a warranty revisit. Its $150 disappears from this week. When he sets it Completed again next week, FR-20 stamps a new completion date and the revenue moves to next week.
2. The Customer calls off the work. Frank sets the Job to **Cancelled** but forgets the Sent Invoice and Sent Estimate. Their links stay live. The Customer pays, and FR-21 silently flips Cancelled → Completed. Or the Customer approves, and FR-32 tells Frank to "schedule the work" on a Cancelled Job.
3. A Job with a **Paid** Invoice is set to Cancelled. FR-59 now counts its Expenses under "Costs on unbilled Jobs" (it's Cancelled), and its revenue nowhere.
4. FR-52 sends the Job to **In progress** on undo, even if it was Created when the payment was recorded (UJ-5: Rosa's Job was never In progress).

Fix: Add guards to §6.2 Job: a Job whose Invoice is Paid can't leave Completed except through FR-52. Cancelling a Job is refused while it has a Sent Estimate or a Sent or Paid Invoice, or it must withdraw or cancel the Estimate and void the Invoice after a confirmation. FR-21 doesn't fire on a Cancelled Job; it raises a Notification instead. FR-52 restores the Job's status from before the automatic completion. Keep the first completion date when a Job is re-completed, or say explicitly that revenue moves.

### High (13)

**[Adversarial]** — H-1. A refund locks the Job: the Provider can't re-invoice, and Profit can't be reconciled (FR-46, FR-53, FR-58, Glossary "Job" (one non-Void Invoice), Glossary "Profit")
A Paid Invoice can't be edited, voided or deleted (FR-46). Refunded is only a *flag* on Paid. Linda was charged $165 instead of $150; Frank refunds her in full from the gateway dashboard to re-bill correctly. The Invoice stays Paid + Refunded, the Job stays Completed, and the one-Invoice-per-Job rule stops him issuing a corrected Invoice on the same Job. He must open a second Job, which splits Expenses from revenue. The money is also undefined:
- FR-58 subtracts refunds (tax-inclusive gateway amounts) from an Invoice total **excluding** tax. A full $165 refund of a $150 + $15 tax Invoice gives "invoiced −$15".
- Gateways usually keep the original fee on refund and add a dispute fee (about $15). FR-53 "Profit uses the net amount" doesn't say whether either one counts.
- The fee on a duplicate payment (FR-54), and any payment logged against a Void Invoice, have no place in the Profit formula.

Fix: After a full refund, allow Paid + Refunded → Void (gateway-confirmed), freeing the Job for a new Invoice. Define the refund split: tax refunded pro rata, Profit invoiced = total excl. tax × (1 − refunded share). Define that Payment fees in Profit include non-returned fees and dispute fees reported by the gateway. Define whether payments on Void or duplicate entries touch Job Profit (recommend: they don't, but their fees do). Add a worked example.

**[Adversarial]** — H-2. Estimates can still move after the Job has an Invoice (FR-19, FR-26, FR-34, FR-35, FR-37, FR-38, FR-45, §6.2 Estimate)
FR-38 blocks an Invoice only when the Estimate is **Sent**. §6.2 Estimate transitions never check for an Invoice. So:
- Job has a Rejected Estimate; Rosa invoices directly. Later she revises and resends the Estimate (FR-34, Rejected → Sent). The Customer approves an Estimate for work already invoiced or paid. FR-37's "An invoice was issued" message only covers links that existed *before* the Invoice.
- Job has a Draft Estimate and an Invoice; the Estimate is later sent and approved. FR-37 then offers "Create invoice" on a Job that already has one, breaking the one-Invoice rule.
- Approved Estimate → Invoice Sent → Provider cancels the Estimate (allowed) → copies it into the same Job (FR-26 allows it, because the Estimate is Cancelled) → sends a new Estimate against a Sent or Paid Invoice.
- FR-45 "copy any Invoice" never says which Job the copy goes to; a copy into the same Job violates the Glossary.

Fix: Add one rule to §6.2: once a Job has a non-Void Invoice, its Estimate is frozen; no Draft → Sent, Rejected → Sent, or new Estimate on that Job. FR-37 is hidden when a non-Void Invoice exists. Define Invoice copy like FR-26: a new Job unless started inside a Job with no non-Void Invoice.

**[Adversarial]** — H-3. Read-only mode strands live receivables, while the links keep collecting (FR-9, FR-33, FR-37, FR-42, FR-51, FR-63, §6.3, OQ-12 typed "Later")
In Read-only mode the Customer side stays fully live (approve, reject, pay), but the Provider can't act on any of it:
- Frank tapped Edit on a Sent Invoice (FR-42) the day before his grace period ended. Its link now says "This invoice was updated, check your email", and no email will come, because he can't resend. The Customer can't pay online, and Frank can't record the check the Customer hands him. The receivable is stuck until he pays us.
- The Customer approves; Frank can't create the Invoice. A Customer reports a wrong amount; Frank can't void.
- A Trial user who never subscribes leaves Estimates approvable and Invoices payable **forever** (links don't expire, OQ-18 "Later"). Customers keep approving work for a business that has walked away, and Notifications go to an inbox nobody reads.
- FR-63 makes the opposite choice for blocked accounts (links read-only, no payment). Two "account can't act" states have opposite Customer-side behaviour with no rationale.

OQ-12 already names the cash conflict, but it's typed **Later** and the default is the harmful one.
Fix: In Read-only mode allow: Record and Undo payment, Resend, Void, and Withdraw (actions that close existing obligations, not new work). Decide what Customer links do after N days of Read-only, for example read-only with "Contact {business} directly", like FR-63. Retype OQ-12 as **Flow**, due before UX sign-off.

**[Adversarial]** — H-4. Customer links can't be revoked or rotated, and still never expire (FR-28 Resend, FR-29, FR-31, NFR-9, NFR-12, OQ-18 "Later", UJ-1 edge case)
- UJ-1 assumes the typo bounces. Often it doesn't: `linda@gmial.com` is a live catch-all domain. A stranger receives a live link with Linda's name, home address, prices and (on Invoices) Photos of her home, and can **approve or pay**. Frank fixes the email and taps Resend, which per FR-28 sends **the same link**, so he can't revoke the stranger's copy. His only tool is Withdraw or Edit, which also kills Linda's link.
- Paid Invoice links show the home address and photos forever. v1 asked to decide OQ-18 before launch; v2 still types it "Later".
- The token lives in the URL path. Nothing requires `Referrer-Policy: no-referrer`, so it leaks to the gateway, CDNs or any third-party asset on the page.
- Customer-side races aren't specified: Linda has the page open and taps Approve (POST) seconds after Frank withdrew or cancelled. NFR-21 covers Provider records only.

Fix: Resend to a **changed** email rotates the token and invalidates the old one; a "Revoke link" action rotates the token without changing the Version. Customer actions are validated against the current Version and status at POST time; a stale action is refused with the current-state message. Add `no-referrer` and no third-party scripts on Customer pages to NFR-9. Decide OQ-18 for launch (for example, read-only 90 days after Paid or Cancelled, Photos removed).

**[Adversarial]** — H-5. The only delivery channel can be destroyed by unverified, card-less Trial accounts (NFR-20, FR-1, FR-2, FR-5 no card / OQ-7, FR-63 blocking only after a complaint, §7 "Not a verification service", Risk 3)
Every Customer email goes from **our** verified domain with a sender name the Provider types freely. Any card-less Trial can register "PayPal Billing" or "County Water Dept", send hundreds of "Pay {business} directly" Invoices with a phone number, or approval links, from our domain. There is no send limit and no review before sending. Spam complaints damage the shared domain reputation, and every honest Provider's Estimates go to spam. SM-6 and the whole approve and pay flow die, and the fix (blocking after a complaint) comes after the damage. There is also no `Reply-To`: when Linda replies "Can you do Thursday?", the reply goes to our no-reply domain and is lost.
Fix: Add NFR: per-account send limits during the Trial (for example 20 Customer emails a day), a blocklist for the sender name (brands, government, banks), separate subdomains or IP pools for Trial and paid senders, complaint-rate monitoring with automatic suspension of sending, and `Reply-To` set to the Provider's account email. Add the residual risk to §10.

**[Adversarial]** — H-6. Customers without email can't receive anything, and the cheap fix is excluded (FR-28 "Send is offered only when the Customer has an email", FR-41, UJ-5, §1 design principle, Risk 3, OQ-3)
The design principle is "as easy as replying to a text", and the target user is around 60 with repeat, often older, Customers. UJ-5's Mr. Doyle gets **no Document at all**: no invoice number to write on his check, no "professional look" (JTBD Social). The PRD treats SMS as the only alternative (with 10DLC cost), but a web app can hand the Customer link to the phone's share sheet (Messages, WhatsApp) at near-zero cost and with no carrier registration, because the Provider sends it from his own phone. Because v2 binds sending to email, the default makes the most common Customer type in the stated segment second-class.
Fix: Add "Share link" next to Send: it creates the Version and link exactly like Send, then opens the device share sheet or copies the link. Status becomes Sent, with no bounce tracking. Keep SMS out of scope. Record in OQ-3 that this answers part of it.

**[Adversarial]** — H-7. One Invoice per Job contradicts the PRD's own repeat-customer journey and the extra-work workaround (Glossary "Job", OQ-4 Data model, UJ-5 "Lawn – October", §2.1, §4.6 Notes, FR-26, OQ-10)
§2.1 says the product is for Providers with **regular, repeat Customers**. UJ-5 shows a Job named "Lawn – October" for a customer mowed every two weeks and paid by check **at the door**, so two payments in October. The data model allows one Invoice per Job, so the second mow needs a second Job; the journey's own Job naming is impossible. Separately, the interim answer to OQ-2 (§4.6 Notes) is "copy the Approved Estimate and send the copy". FR-26 puts that copy on a **new Job** unless the original was cancelled, so extra work found mid-job splits revenue from Expenses and Visits (a wrong Profit on both). If cancelled instead, Linda's approved link suddenly says "This estimate was cancelled". "One Estimate and one Invoice per Job" is the most expensive assumption in the PRD to reverse after slice 1.
Fix: Get OQ-4 and OQ-10 answered before slice 1 starts, not before UX sign-off. If the default stays, rename UJ-5's Job ("Lawn – 10/14") and state that each visit-and-payment is its own Job. For OQ-2, allow a second Estimate ("Change order") on the same Job whose approval adds lines to the Invoice, or say plainly that the interim workaround splits Profit.

**[Adversarial]** — H-8. Expensive-to-reverse assumptions are scheduled to be answered after the code that depends on them (§11 "due before the UX spec is signed off", §8.1 slice 1, OQ-4, OQ-5, OQ-6, OQ-7, OQ-21, OQ-24)
Slice 1 builds Line items, tax, Versions, Payments and Job Profit. The answers that change their shape are open:
- **OQ-21:** the client literally said "tax included" (T 29:34). If prices include tax, the subtotal, the rounding rule, the Profit "excluding tax" figure and every stored Version change meaning. Per-line rates (labor vs materials, common in US states) change the Line item model.
- **OQ-24:** cost price on Catalog items changes the Profit formula and the Catalog model.
- **OQ-5:** "invoiced or paid" decides whether SM-C2 and Risk 2 matter at all (see M-7).
- **OQ-6** is typed **Config**, but a 10× price ambiguity ($3 vs $33) decides whether the business works (Risk 5), whether a card-free Trial makes sense (OQ-7), and whether gateway fees on the subscription (about 13% at $3) are tolerable. That's a business-model decision, not a setting.

Versions are immutable by design, so anything sent under the wrong semantics can't be migrated.
Fix: Add a "Gate 0" to §8.1: OQ-4, OQ-5, OQ-21, OQ-24 answered before slice 1 stories are written; OQ-6 and OQ-7 before slice 4. Retype OQ-6 as Data model / Business. Store a `tax_mode` and `tax_rate` per Line item now even if the UI shows one rate, so a "yes" to OQ-21 isn't a migration of immutable data.

**[Adversarial]** — H-9. FR-53, FR-55, BR-4 and OQ-8 all depend on a gateway account model nobody has chosen (FR-50, FR-53 refund "from the gateway's dashboard", FR-55 export "through the gateway's own tools", BR-4 $0 fee, BR-5, OQ-8 chargebacks, addendum "Payment gateway")
The addendum says "something like Stripe Connect" without choosing the account type or charge type, but the FRs already assume one:
- FR-53 and FR-55 assume the Provider has a full gateway dashboard to refund and export. That holds for full ("Standard"-style) accounts, which are the hardest onboarding for a 60-year-old. Lighter hosted-onboarding accounts give the Provider a limited dashboard, may leave refunds and disputes to the platform, and usually cost the **platform** a monthly fee per active account plus payout fees.
- With platform-side charge types, the platform pays card fees and carries negative balances from chargebacks, which contradicts BR-5 and answers OQ-8 by accident.
- At a $3 subscription, per-account platform costs can exceed the revenue per Provider (BR-4 says we take $0 per Payment).

Fix: Turn this into an explicit architecture decision before slice 3, recorded in the PRD as a constraint: account type, charge type (direct charges so the Provider pays fees and owns disputes), and whether refunds happen in-app. If the chosen type doesn't give Providers a refund dashboard, FR-53 must become an in-app refund. Add the per-account platform cost to Risk 5.

**[Adversarial]** — H-10. The success metrics can't be measured, and the plan tests the thesis last (§9 SM-1 to SM-6, SM-C1 to SM-C4, §8.1 delivery order, §1 thesis, Risk 1)
- No FR or NFR requires product analytics. SM-3 (time to first send), SM-5 ("opened the Profit overview twice"), SM-C3 (emails per Customer per Job) and SM-C4 (taps) all need event tracking that nobody will build, plus a privacy and consent decision.
- The thesis is "they will **pay** for profit + simplicity". Slices 1–3 run with "Trial always on" (FR-5 treated as on), so willingness to pay is first observable after slice 4, when the budget is spent. Slice 2 is labelled "The thesis" but bundles Calendar and Visits, which test nothing about the thesis.
- SM-5 is correlational and self-selecting (engaged users open every screen more often). It reports 90 days after a cohort's first month, so roughly month 5 at the earliest.
- SM-1 (1,500 in 12 months) has no interim milestones, so there is no early-warning point to pivot on price or segment.

Fix: Add NFR "Product analytics": a named event list covering every SM, with consent handling. Move Subscription (FR-5 to FR-10) ahead of online payment, or run a paid pilot after slice 2, so willingness to pay is measured early. Add leading indicators: week-4 retention of Providers with at least 3 Jobs with Expenses, and SM-1 checkpoints at months 3 and 6. Re-label slice 2, or split Calendar out of it.

**[Adversarial]** — H-11. The Profit overview can't answer "did last week make money?" and double counts in-flight costs (FR-59, UJ-6)
- Only "this week" and "this month" exist. On Monday morning, the week Frank wants to review is gone; on the 1st, the month is empty. There is no previous-period navigation, so the thesis screen is blank or near-blank at the moments Providers review their numbers.
- "Costs on unbilled Jobs" sums Expenses dated in the period on Jobs that are Cancelled **or have no Invoice**. That catches every normal in-flight Job (Expenses this week, Invoice next week). Next week, when the Job completes, FR-59 counts **all** its Expenses again in that week's Job totals. The same $38 part shows in two weeks.
- In-progress Jobs **with** a Sent Invoice have their Expenses in neither line.
- The headline Profit ($920.20 in UJ-6) excludes unbilled costs, so "did this week make money" shows a higher number than reality.

Fix: Add previous and next navigation for both periods, at minimum the last 12 weeks and months. Limit "Costs on unbilled Jobs" to Cancelled Jobs and Completed Jobs with no Invoice, or rename it "Costs on open Jobs (will count when completed)" and keep it out of any total. State which number is the headline, and add UJ-6 as a numeric acceptance test that includes one in-flight Job.

**[Source fidelity]** — HIGH-1. Manual cash or check recording is presented as client-sourced (§1 Vision, T 57:49; §4.7 description, T 44:08, T 58:30, T 1:27:33)
§1 Vision bullet "payment, online by link or recorded as cash or check (T 57:49)", under "the paperwork the client listed (T 1:14:48, T 1:44:12)". Also the §4.7 description: "Otherwise it's sent without one, or simply recorded as paid in cash or by check (T 44:08, T 58:30, T 1:27:33)". Evidence: none of the cited turns mentions recording a payment by hand. T 57:49 is about online payment only: «Так це ж ідея і була що зробити це максимально ремоутлі… він йому просто прислав лінку, а він… заплатив» ("the whole idea was to make it as remote as possible… he just sent a link and the customer paid"). The client's own MVP list at T 1:44:12 ends «Пейменти і калькуляція ревенів по роботі» ("payments and revenue calculation per job"), with no manual method. Cash and checks come up only as **today's offline practice** (T 27:03, T 48:16: «оплата або готівкою або чеком по факту виконання», "payment in cash or by check on completion"). They never come up as an app feature. Why it matters: the PRD itself treats this as OQ-1, a *Data model* blocker tagged `[ASSUMPTION — OQ-1]` in FR-51. In the Vision and §4.7 text, design and dev readers see it as client-confirmed scope.
Fix: In §1, drop "or recorded as cash or check (T 57:49)", or tag it `[ASSUMPTION — OQ-1]`. In §4.7, cite only the online-link part, and tag the "sent without online payment" and "recorded as paid" fallbacks with `[ASSUMPTION — OQ-8, OQ-1]`.

**[Source fidelity]** — HIGH-2. The On-site contact definition contradicts its cited source (Glossary "On-site contact", T 1:10:10; FR-11)
Glossary "On-site contact: … receives the work but **doesn't pay**, for example a spouse or property manager (T 1:10:10)". Also FR-11: "Documents are emailed to the Customer's email, not to the On-site contact's". Evidence: at T 1:10:10 the client says «може бути замовник. Але людина, яка безпосередньо там приймає ці послуги, **оплачується послуги** і це може бути його дружина або чоловік, або ще хтось. Або як клієнт фігурує… власник якоїсь фірми, але ці роботи приймає його менеджер» ("there may be the customer, but the person who actually receives the services **and pays for them** may be his wife or husband or someone else. Or the customer is a company owner, but his manager accepts the work"). So the second person can be the **payer**. The PRD's own JTBD in §2.2, citing the same timestamp, says "the wife who pays". Why it matters: this decides who gets the Invoice link and who the Customer record's email belongs to. The PRD's routing rule (FR-11) rests on a definition that the cited turn contradicts.
Fix: Redefine the term as a second person on the card who may receive the work **and/or pay**. Drop "doesn't pay" from the cited definition. Restate OQ-3's last clause as a client-raised scenario ("the client said the payer may be the spouse or manager, T 1:10:10; who receives Estimate and Invoice links?"). Keep FR-11's routing as `[ASSUMPTION — OQ-3]`.

### Medium (21)

**[Decision-readiness]** — The Data-model OQs give defaults but don't say what to keep flexible if the client disagrees, and they're due at the wrong milestone (§11 header; OQ-1, OQ-4, OQ-5, OQ-9, OQ-21, OQ-24)
§11 says "Data model means architecture can't finish without it", but the due date is "before the UX spec is signed off". Architecture usually runs alongside the UX work, so these answers arrive after the schema decisions. Some of the defaults are cheap to keep reversible if architecture knows to: Job → Documents as 1:N with a status filter (OQ-4), tax stored per Line item while the UI shows one rate (OQ-21), a nullable cost price on Catalog item (OQ-24), Profit derived at read time rather than stored (OQ-5). The PRD never says so.
Fix: Add a column to §11, "If the client says otherwise", or one line per Data-model OQ, naming what architecture should keep flexible. Make Data-model OQs due "before architecture sign-off".

**[Strategic coherence]** — The client defines the segment by repeat customers, but v1 has no way to handle repeat work (§2.1, UJ-5, FR-19, FR-22/OQ-10, Glossary "Job")
§2.1 quotes the client: the product is for operators who "**have regular, repeat customers**". In v1, each recurring job (weekly mowing, quarterly filters) needs a new Job, Visit and Invoice made by hand. Repeating Visits are deferred to OQ-10, which is typed Flow, not Data model. UJ-5 hides this. Rosa's Job is called "Lawn – October", which suggests a monthly container, but a Job allows only one Invoice that isn't Void, so the second mow in October needs a new Job.
Fix: Re-type OQ-10 as Data model, since recurrence affects the Job/Visit schema. Make UJ-5 honest (a per-mow Job, or a "Repeat last Job" action). Either add a minimal one-tap "Repeat Job" FR (copy the Job with its Line items and a new Visit), or record the gap as a Risk tied to §2.1.

**[Strategic coherence]** — The Profit overview shows only the current week and the current month (FR-59)
"For **this week** … and **this month**" gives no way to see last week or last month. On Monday morning, or on the 1st, the overview the thesis rests on is empty, and a Provider who reviews the month after it ends (the normal habit) can't. This also distorts SM-5, because users who open it early in a period see little.
Fix: Add previous/next period navigation, at minimum "last week" and "last month". Tag it under OQ-5, which already asks "Which periods?".

**[Strategic coherence]** — No requirement covers measuring the success metrics (§9 SM-2 to SM-6, SM-C2, SM-C4)
SM-5 needs "opened the Profit overview" events per Provider. SM-C4 needs tap counts. SM-6 and SM-C3 need email-send events per Customer. No FR or NFR asks for product analytics or event logging, and §7 doesn't exclude it, so the epics workflow won't create stories for it. The thesis test (SM-5) would then be unmeasurable at month 12.
Fix: Add an NFR (for example "Analytics: the events listed in §9 are recorded per Provider, with no Customer personal data"), or add a §9 line naming the events, so architecture sizes it.

**[Scope honesty]** — PDF and printable Documents are silently missing (FR-28, FR-41, UJ-5, §2.2 Social JTBD)
The words "PDF", "print" and "download" don't appear in requirements. A Customer can see a Document only through a Customer link. Mr. Doyle (UJ-5) has no email, so he can never get an Estimate or Invoice in any form, even on paper. The Provider can't attach a PDF for a customer's records or an insurance claim. This works against "look as professional as a bigger company", and UX and architecture will each guess.
Fix: Decide it. Add an FR such as "the Provider can download or print any Version as a PDF", or add "PDF or print | Not in v1 | …" to §8.2 and link it to OQ-3.

**[Downstream usability]** — 62 of the 101 assumptions have no owner, and the index can't be sorted by who confirms what (§0, §11, §12)
§0 says each `[ASSUMPTION]` must be confirmed by "the client or the named owner". §12 says "for confirmation by the owner named in §11". But only 39 tags cite an OQ. The other 62 (FR-1 password rules, FR-5 countdown, FR-15/FR-25 delete rules, FR-23 comparison layout, FR-29 old Versions, FR-42/FR-43/FR-46 Invoice lifecycle, FR-52 to FR-54 money edge cases, NFR-7 to NFR-21, and more) have no OQ and so no owner. They also mix two kinds of thing. Some are engineering defaults no client needs to confirm (salted hashes, 128-bit tokens, UTC storage). Others are client-visible business rules (7-day grace period, Paid Invoices locked, refunds only in the gateway). §12 has no OQ or owner column, so the BA can't build a client confirmation list from it, and architecture can't tell which defaults are likely to change.
Fix: Add "OQ" and "Owner" columns to §12. Re-tag the pure engineering defaults as `[TEAM DEFAULT]`, with no client confirmation needed. Group the client-visible rules that have no OQ under one new OQ, for example "OQ-30: confirm the money-handling edge rules in FR-42 to FR-54". That should bring the list the client must answer down to about 40 items under about 30 OQs.

**[Downstream usability]** — "Send an Invoice" (FR-41) is in slice 3, so slice 1's Invoices can't be emailed (§8.1)
This came from fixing the v2 delivery-order finding. FR-41 covers both sending with Pay online and sending without it ("Pay {business name} directly"). All of it is in slice 3, "Getting paid online". So slice 1 can't email an Invoice to the cash or check Customers who have email, which is the main case under BR-7. NFR-17 (Approved Estimate → sent Invoice in at most 3 taps) can't be tested until slice 3. The "Sent" branches of FR-43 and FR-51, both in slice 1, can't be reached. Slice 1 also holds 43 of the 64 FRs but is labelled a "walking skeleton", and the UJ-6 numbers given for slice 2 include Payment fees that only exist after slice 3.
Fix: Split FR-41 across slices: send without Pay online in slice 1, the Pay online branch in slice 3. Rename slice 1, for example "Core paperwork loop". Note that UJ-6 shows $0 fees until slice 3. Clean up the slice-1 bullets (see Mechanical notes).

**[Adversarial]** — M-1. Completion date is the tap time, so backdated cash lands in the wrong period (FR-20, FR-21, FR-51 payment date, FR-59)
Rosa collects checks Friday and records them Monday with Friday's date. FR-21 completes the Jobs at the moment of recording, and FR-20 stamps that moment, so Friday's work counts in next week. FR-51's date has no bounds: a future date, or one before the Invoice date, is accepted.
Fix: When FR-21 completes a Job, the completion date = the payment date (for online, the gateway's payment time). Payment date ≤ today and ≥ the Invoice's issue date.

**[Adversarial]** — M-2. The Subscription state table is missing states that billing will actually produce (§6.2 Subscription, FR-6, FR-7, FR-8, FR-63, FR-56)
Missing states: "Trialing with a subscription waiting" (FR-6) and what happens when its first charge fails at Trial end (Past due? Expired? no grace?); "Cancel pending" (Active, set to end) and whether the Provider can undo the cancellation without being double-billed; how Blocked (FR-63, "billing stops") interacts with these states, and what billing does on unblock. FR-56 sends no Trial-ending or upcoming-renewal notice, which the addendum's auto-renewal laws (California) and SM-2 conversion both need.
Fix: Extend the table with Trialing+Subscribed, Cancel pending, and Blocked (an overlay, with precedence over all). Add Notifications: Trial ends in 3 days, renewal in 7 days for yearly billing, cancellation confirmed.

**[Adversarial]** — M-3. Photos are not part of the Version, so what the Customer saw can change after sending (Glossary "Version", FR-29, FR-39, NFR-12, addendum "Electronic acceptance")
The Version snapshot lists Line items, tax, totals, Company profile and Customer details, but no Photos. A literal build stores Photos on the Invoice, so adding or deleting a Photo on a Sent Invoice changes the "unchanged" Version the Customer is viewing, without a new Version. It's also unclear whether the Photo-delete action counts as an edit (FR-42) or whether a Paid Invoice's Photos are locked (FR-46).
Fix: Add Photos (references to immutable files) to the Version definition. Adding or removing a Photo is an edit under FR-42. Photos on a Paid Invoice are locked.

**[Adversarial]** — M-4. "Has a sent Document" is ambiguous, so deletes can destroy evidence (FR-15, FR-25, FR-36, FR-45, FR-40, NFR-19)
"Sent" could mean the current status or "ever sent". A Withdrawn Estimate (back to Draft), an Edited Invoice (back to Draft) and a Void Invoice have all been sent and may hold Versions, response records and, for Void, a late payment (FR-54). Under the status reading, "delete Drafts" (FR-36, FR-45) and the Customer and Job cascades delete them, along with the approval evidence the addendum relies on. Numbers are assigned at creation, so deleting Drafts leaves gaps in a sequence Providers will read as an invoice register.
Fix: Define "sent" as "has at least one Version". Documents with Versions can't be deleted, only cancelled or voided, and they block Job and Customer deletion. Assign numbers at first send, or state that gaps are expected.

**[Adversarial]** — M-5. Edit and Withdraw leave the Customer with a dead link and no new email (FR-29, FR-33, FR-42, FR-9)
After Edit (FR-42) or Withdraw (FR-33), the old link says "updated, check your email for the latest version" (or "withdrawn"), but no new Version exists until the Provider sends again, which may be never (he got distracted, or went Read-only; see H-3). The Customer is told to check an email that doesn't exist.
Fix: Show "{business} is updating this document" until a new Version is sent. Remind the Provider (Notification or banner) when a Document has been back in Draft for 24 h after being sent.

**[Adversarial]** — M-6. Send status is defined both synchronously and as a queue (FR-28, NFR-20, §6.2 Estimate and Invoice, FR-36, FR-45)
FR-28: status becomes Sent "when the email service accepts the message", otherwise stays Draft with the reason shown, which implies a synchronous call. NFR-20: handed to the email service "within 1 minute", which implies a queue. With a queue, the Version and link exist while the status is still Draft, and a refusal comes back after the Provider has left the screen. "Not delivered" is a flag on the Version but appears nowhere in §6.2 or in the lists (FR-36, FR-45), so the Provider can't find bounced Documents.
Fix: Pick one. If queued: add a transient "Sending" state, make an async refusal a Notification, and roll back the Version. Show "Not delivered" as a badge in the lists and as a list filter.

**[Adversarial]** — M-7. Risk 2 and SM-C2 misdiagnose how unrecorded cash breaks Profit (FR-58 "Profit counts the Invoice whether paid or not", FR-59, Risk 2, SM-C2)
Risk 2 says unrecorded cash makes Profit wrong. Under FR-58, payment status doesn't change Profit at all. The real failure is that, without a recorded payment, FR-21 never fires and the Job is never Completed, so it is **missing from the Profit overview**. SM-C2 counts "Completed Jobs with no Payment" and so measures the wrong population; the damaging Jobs are the ones never completed.
Fix: Rewrite Risk 2 to describe the real failure. Replace SM-C2 with "Jobs with a Sent or Draft Invoice older than 14 days and not Completed". Consider a prompt on the Job ("Paid in cash? Record it") when a Work visit is in the past.

**[Adversarial]** — M-8. Several NFRs and metrics can't be turned into pass/fail tests (NFR-3, NFR-13, NFR-17, NFR-18, FR-23, §9)
- NFR-13 "usable within 3 s" names no metric (LCP? interaction-ready?) and no test device.
- NFR-17 "at most 3 taps": it's unclear whether the send confirmation and the email-verified check count, and whether the 3 taps start from the Job screen or from the Estimate.
- NFR-18 "usable at 200% zoom" has no criteria.
- NFR-3 "two latest major versions" of the Gmail and Outlook in-app browsers don't exist as such; they use the OS web view.
- FR-23 "Changed (quantity or price)" leaves a renamed line with the same price undefined.
- SM targets (15%, 50%, 70%) have no baselines and no measurement windows beyond SM-2.

Fix: NFR-13: LCP ≤ 3 s / 2 s on a named mid-range Android over throttled 4G. NFR-17: list the exact taps from the Job screen. NFR-18: no horizontal scroll and no clipped text at 360 px with 200% zoom. NFR-3: "the system web view of the supported OS versions". FR-23: a description change counts as Changed.

**[Adversarial]** — M-9. Glossary, §6.3 and the FRs disagree in small ways a developer will code literally (Glossary "Profit", "Read-only mode", "Job"; FR-19; FR-43; §6.3)
- Glossary "Profit" has no refunds; FR-58 has them.
- Glossary "Read-only mode": "nothing can be created or edited"; FR-9 allows billing and password changes.
- FR-19 offers an open Job only if it "has no Document of that type", but a Job with a **Void** Invoice or a **Cancelled** Estimate is allowed a new one (Glossary, FR-43, FR-26), so it's never offered.
- §6.3 "Set a Job to Completed: Provider ✅" lacks the "not in Read-only mode" qualifier that every other Provider row has.

Fix: Align the Glossary with FR-58 and FR-9. FR-19: "has no non-Cancelled Estimate / no non-Void Invoice". Add the qualifier in §6.3.

**[Adversarial]** — M-10. The delivery order has dependency inversions and an unfinished edit (§8.1)
- Slice 1 includes FR-43 (void a **Sent** Invoice) and FR-52's "returns to Sent" path, but not FR-41 (send an Invoice), so those can't be tested.
- FR-57 (Expense tied to a Visit) and FR-23 (Job shows Visits) are in slice 1, while FR-22 (Visits) is in slice 2.
- "Trial always on" through slice 3 means no slice before 4 can go to real users without giving the product away, which is never stated.
- The bullet list still contains draft text ("+ additional notes abot customer", "item\catalog") in a document that declares its IDs stable.

Fix: Move FR-41 into slice 1 (send without Pay online), or drop FR-43 and FR-52's Sent path from it. Move FR-22 into slice 1, or remove the Visit link from FR-57 until slice 2. State whether slices 1–3 are internal only. Clean up the bullets.

**[Source fidelity]** — MED-1. FR-55's "no export of its own" stretches a narrower answer, and the payments-summary answer is missing (FR-55, T 1:42:34; §8.2 "data export — Rejected")
Evidence: T 1:42:34 answers Liliia's question about what happens to a provider's data **when they stop using the product** («Якщо майстер перестане користуватися…»). Answer: «хай руками тоді переписують… Або короче хай платить» ("let them copy it by hand… or just keep paying"). That supports the §7 non-goal (no exit export), not a general ban on exports. The direct question about a simple dated list of received payments for tax purposes (Tetiana, 1:37:27) got this at T 1:38:39: «наскільки дозволятиме… здається, воно дозволяє експортувати… **в ідеалі так**. Всі отримані платежі логаються, зберігаються. Їх можна подивитися» ("as far as [the gateway] allows… I think it allows exporting… **ideally yes**: all received payments are logged, stored and viewable").
Fix: Cite T 1:42:34 only for the exit-export non-goal. Restate FR-55 as "export via the gateway's tools if available (T 1:38:39); an in-app export isn't planned `[ASSUMPTION]`". Consider adding a period total (received this month) to the Payments log, or an OQ for it. The client said "ideally yes" to a dated, monthly payments summary.

**[Source fidelity]** — MED-2. BR-3 says "billing period unknown", but the cited quote says "per month" (BR-3, OQ-6; FR-6 refers to BR-3)
Evidence: the same turn BR-3 quotes, T 1:52:32: «хай три-три долара **на місяць**» ("let's say three-three dollars **a month**"). Also T 1:07:26, Yehor: «модель така, що отримаємо **щомісячну** підписку» ("the model is a **monthly** subscription"), answered by the client at 1:07:27 «Угу» and 1:07:40 «тільки тут підписка» ("only the subscription"). The price is rightly flagged as ambiguous. The quote is also tentative («хай», "let's say"), and it answered a willingness-to-pay question from Marta.
Fix: BR-3: "monthly (T 1:07:26–1:07:40, T 1:52:32); annual option unknown". Narrow OQ-6 to the price amount and whether to offer an annual plan, and note that the price was a placeholder («хай…»).

**[Source fidelity]** — MED-3. BR-14 lists "at least 2 years" as a client number, but the client described a visible window (BR-14, untagged in "Numbers and rules from the client"; NFR-19, tagged)
Evidence: T 51:40: «Навіть якщо вони не актуальні, я б не хотіла, щоб вони видалялися. Але давайте поки візьмемо 2 роки — це те, що йому буде доступне при скролінгу» ("even if they're no longer relevant, I wouldn't want them deleted. But for now let's take 2 years: that's what will be **available to him when scrolling**"). This reads more like a visible window in lists than a minimum retention period. That's the opposite of the PRD's default.
Fix: Tag BR-14 `[ASSUMPTION — OQ-12]`, as NFR-19 is. Quote "available when scrolling" in OQ-12 so the client sees both readings.

**[Source fidelity]** — MED-4. The client said Photos "must be" on Invoices; the PRD makes them optional with no OQ (Glossary "Invoice … with optional Photos"; FR-39 "can attach", cites T 32:13)
Evidence: T 32:13, answering the fake-invoice question: «в інвойсах **має бути** прилінкована там фотографія до і після. І ця лінка на оплату» ("invoices **must have** a before-and-after photo attached, and the payment link"). That frames the photos as the anti-fraud and anti-claim measure. Elsewhere the client uses "can": T 44:08 «в інвойс він **може** приаттачити оці фотографії» ("he can attach these photos to the invoice"). At T 1:44:12, invoices «ще містять цей фотки до і після» ("also contain these before-and-after photos"). UJ-5 (Rosa's mowing Invoice, no Photos) relies on them being optional.
Fix: Keep Photos optional as the default, but tag it `[ASSUMPTION]` and add an OQ: "Are Before/After Photos required to send an Invoice? (T 32:13 'має бути' vs T 44:08 'може')". Don't cite T 32:13 as support for "optional".

### Low (19)

**[Decision-readiness]** — There's still only one `[NOTE FOR PM]`; two real tensions don't get one (§8.2; FR-9; §8.1)
The only `[NOTE FOR PM]` is at §8.2, about Versions. FR-9 lets Customers pay online in Read-only mode but stops the Provider from recording the cash they're handed (OQ-12), which matters when 99.9% of jobs are paid in cash (BR-7). And the "treated as always on" Trial in slice 1 means the first three slices ship with no billing. (Not fixed from v2.)
Fix: Add a `[NOTE FOR PM]` at FR-9 and one at §8.1.

**[Done-ness clarity]** — For a Completed Job with no Invoice, the Job screen could show either of two things (FR-58)
Bullet 1 says a Job "with Expenses but no Invoice" shows "Costs so far" instead of Profit. The next sentence says a Completed Job with no Invoice has Profit equal to minus its Expenses. A Completed Job matches both.
Fix: "With Expenses but no Invoice, and not Completed, shows 'Costs so far'. Once Completed, shows Profit = −Expenses."

**[Done-ness clarity]** — FR-52 depends on a fact the model doesn't record (FR-52, FR-20, FR-21)
"If the Job was Completed by FR-21" means the system has to remember whether the completion was automatic or manual. The Job then always returns to In progress, even if it was Scheduled or Created before.
Fix: Say that the completion source is stored with the completion date, and accept In progress as the target on purpose (or say "its previous status").

**[Done-ness clarity]** — A payment can arrive on an Invoice that's back in Draft (FR-42, FR-48, FR-54)
If Edit cancels the checkout while the Customer is finishing payment, the gateway can still confirm. FR-54 covers only Invoices that are Paid or Void, and §6.2 allows Draft → Paid, so the Invoice could turn Paid at the old amount while showing the corrected Line items. (The adversarial review rates the same hole critical, as part of C-1.)
Fix: Extend FR-54 to "any payment on a checkout session that isn't the Invoice's current one": log it, flag it, notify the Provider, and don't change the status.

**[Done-ness clarity]** — FR-40 doesn't say when a number is assigned (FR-40, FR-36, FR-45)
If it's assigned at creation, deleting a Draft (FR-36, FR-45) leaves a gap in the Invoice numbers. If it's assigned at the first send, Drafts have no number.
Fix: State which, for example "assigned at first send; Drafts show 'Draft'".

**[Scope honesty]** — Renewal notices are still neither required nor excluded (addendum "Auto-renewing subscriptions", FR-6, FR-7)
Carried over from v2 and not fixed.
Fix: Add a §8.2 row, "Renewal reminder emails | Pending Legal (NFR-23)".

**[Shape fit]** — Connecting the Payout account still happens off-stage (UJ-4 "Persona and context", FR-50)
The gateway's identity checks are probably the hardest step for a 60-year-old user who isn't comfortable with technology, and no journey shows it or an abandoned attempt. (Not fixed from v2.)
Fix: Add a UJ-4 edge case: "the gateway asks for his SSN and bank details; Frank gives up and the Invoice goes out without Pay online (FR-41)".

**[Adversarial]** — L-1. Visits and Addresses aren't protected from edits underneath them (FR-11, FR-22, FR-57)
Editing or deleting an Address changes or breaks every Visit that uses it, including past ones. Deleting a Visit with Expenses tied to it isn't defined (are the Expenses deleted, or unlinked?).
Fix: Visits copy the address text when saved. Deleting a Visit unlinks its Expenses.

**[Adversarial]** — L-2. A $0 Invoice is valid (FR-27, BR-13, FR-41, FR-51)
Unit price ≥ $0 allows a $0 total. It can be sent (with no Pay online, per FR-41) and "paid" by cash (FR-51), which completes the Job with revenue $0.
Fix: A Document total must be > $0 to be sent or recorded as paid, or state that $0 is allowed for warranty work.

**[Adversarial]** — L-3. Blocking removes the Provider's own data access; Admins can't see what they judge (FR-63, FR-64, NFR-19)
A blocked Provider can't sign in, so the 2-year access in NFR-19 doesn't apply to them, and there's no data-request route. Admins can't see Documents, so they block on the complainant's word alone.
Fix: State that NFR-19 excludes blocked accounts, or add a support-request path. Allow an Admin to open a Document by its Customer link or number, read-only, with every view logged.

**[Adversarial]** — L-4. Estimates never expire (FR-31, OQ-9)
A Customer can approve an 8-month-old Estimate at old prices, and the Provider is told to "schedule the work".
Fix: A default validity (for example 30 days, shown on the Estimate) after which the link turns read-only, pending OQ-9.

**[Adversarial]** — L-5. The addendum's checkout guidance can't be implemented as written (addendum "Checkout sessions and webhooks", FR-47)
"Create one checkout session per Invoice Version and reuse it": hosted checkout sessions typically expire within 24 hours, so reuse fails for an Invoice paid days later.
Fix: "At most one *open* session per Version; create a new one when the previous expires, and cancel open ones on any state change."

**[Adversarial]** — L-6. The approval page records IP and browser but shows no consent text (FR-29, FR-31, addendum "Electronic acceptance")
The approval page collects IP and browser data, but shows no "By approving you agree to this estimate and to doing business electronically" line or privacy link. Consumer e-sign consent and state privacy notices may require one, and Legal can't confirm adequacy without seeing the copy.
Fix: Add the approval-page copy (consent sentence and privacy-policy link) to FR-31, and list it for Legal under NFR-23.

**[Source fidelity]** — LOW-1. §8.2 applies an invoice-only answer to all sending (§8.2 row "Sending by text message", T 1:27:33)
The row says "Not chosen for v1. The client chose email (T 1:27:33)." But at T 1:27:22, Marta's question was about **invoices** only: «клієнт, коли надсилає цей інвойс, це відбувається за номером телефону чи на електронну пошту» ("when he sends this invoice, is it by phone number or email?"). Answer at T 1:27:33: «На електронну пошту» ("By email"). FR-28 already handles this correctly ("the client confirmed email for Invoices only"). The §8.2 row doesn't.
Fix: In the row, say "for Invoices (T 1:27:33); for Estimates, unconfirmed (OQ-3)". The brief lists this item as "Rejected". The PRD's softer "Not chosen" is more accurate, so update the brief to match.

**[Source fidelity]** — LOW-2. Unsourced detail attached to client citations (§1 thesis, §2.2, Glossary "Payment gateway", FR-14, FR-36, FR-45, FR-51, FR-63, §4.12)
Each of these is substantively right, but the cited turn doesn't contain the detail added:
- §2.2 JTBD (T 27:03): "in a couple of minutes". The client wants remote payment, «щоб… не треба було домовлятися про цей візит» ("so no visit has to be arranged"). No time is given.
- §2.2 JTBD (T 1:10:10): "the dog, the gate code". These were **Liliia's** examples at 1:09:39 («про собаку або про доступ», "about the dog or about access"). The client endorsed notes generally and added «торгується» ("haggles") and the several addresses.
- §2.2 Social (T 36:35): "as professional as a bigger company". Source: «десь виглядати професійніше» ("look more professional somehow"); no comparison was made.
- Glossary "Payment gateway" (T 58:21): "pays the Provider and sends receipts". T 58:21 is only «як це буде простіше і дешевше в розробці» ("whichever is simpler and cheaper to build"). Receipts come from T 1:17:54.
- FR-14 (T 50:02, T 50:29): "start a new **Job**". The client covered Invoice (50:02) and Estimate (50:29) from the customer list. Jobs came up only at 1:57:01.
- FR-36, FR-45 (T 44:08): "delete Drafts"; "copy any **Invoice**". T 44:08 is about a list of documents «на яку вони були суму, коли вони були створені» ("for what sum, when created"), and «новий estimate на основі попереднього» ("a new estimate based on a previous one"). It doesn't mention deleting drafts or copying invoices.
- FR-51 (T 48:16): "No email and no Payout account are needed". T 48:16 describes how customers pay today, not an app requirement. The FR is already tagged OQ-1, so remove the citation.
- FR-63 (T 32:13): "with a reason". The client said only «хай заблокувати цей акаунт» ("let's block the account"), and tentatively («не знаю», "I don't know").
- §4.12 (T 55:43) cited for blocking. T 55:43 is about third-party licence and ID verification, not blocking. It supports "Providers aren't verified" only.
- §1 thesis (T 0:04): Housecall Pro "too complex for one person". The client named Housecall Pro as too complex **for her mid-size company** («Ми як середня компанія… заскладні типу Housecall»). She called market tools too complex for solo providers more generally later in the same turn.

Fix: Either tag the added detail or trim the citation.

**[Source fidelity]** — LOW-3. Some client-backed points are tagged as assumptions (under-claiming) (FR-9; OQ-8 / FR-50; FR-38 / OQ-4)
- **FR-9:** a Read-only Provider can sign in and renew. T 52:11 and T 52:45: «він може зайти… Він же ж має зайти в свій акаунт, щоб поповнити… продовжити підписку» ("he can log in… he has to get into his account to top up… renew the subscription").
- **OQ-8 / FR-50:** the Provider sets up their own gateway account. T 1:09:19: «хто його налаштовує? Це в нашому випадку… буде сервіс провайдер» ("who sets it up? In our case, the service provider"). This partly answers OQ-8. Chargebacks are still open.
- **FR-38 / OQ-4:** an Invoice created straight from a Customer card. T 50:02: «може створити інвойс для клієнта з… переліку клієнтів» ("can create an invoice for a customer from the customer list"). This is evidence for "Invoice without an Estimate", though T 1:44:12 says invoices «створюються з естімейтів» ("are created from estimates").

Fix: Add these citations, which would shrink the confirmation list. For OQ-4, cite both T 50:02 and T 1:44:12.

**[Source fidelity]** — LOW-4. Garbled numbers worth a footnote (BR-16, T 1:00:37; BR-7, T 48:16, Risk 2; BR-15, T 30:55)
- **BR-16 budget, T 1:00:37:** «в десятках, там 1000 вимірів» ("in tens, there, 1000s"). "Tens of thousands" is the most plausible reading, but both the magnitude and the currency are inferred. The PRD tags only the currency.
- **BR-7, T 48:16:** «дев'яносто дев'ять і дев'ять десятих відсотка» = 99.9%. The reading is fine, but it's rhetorical. Risk 2's "Profit is wrong for 99.9% of jobs" treats it as a measured rate.
- **BR-15, T 30:55:** «півтори, 1000» ("one and a half, thousand"). Confirmed as 1,500 by Yehor at 34:15 and the client at 34:22 («Так», "Yes"). It holds.

Fix: Footnote the inferred readings: tag the BR-16 magnitude as inferred, not only the currency, and note that 99.9% is rhetorical where Risk 2 uses it as a measured rate.

**[Source fidelity]** — LOW-5. PRD vs brief: minor drift (§8.2 SMS row; OQ-10; BR-16; brief.md)
No direct contradictions in scope or numbers. Minor drift:
- **SMS:** the brief says "Rejected", the PRD says "Not chosen for v1 / revisit OQ-3". The PRD is more accurate (see LOW-1).
- **Brief Q6, "repeat billing for regular lawn, pool and cleaning customers":** the PRD has only OQ-10 (repeating **Visits**). Recurring Invoices aren't asked anywhere in the PRD.
- **Brief citation errors the PRD avoided:** the brief's success measure cites T 35:56, and its Discounts row cites T 1:32:54. Both are Yehor's turns, not the client's. The PRD correctly uses T 35:09 and T 1:33:00.
- **Budget currency:** the brief states "tens of thousands of USD" as a fact in its constraints, while its own Q9 and the PRD (BR-16) treat USD as an assumption.

Fix: Update the brief to match the PRD on SMS (see LOW-1) and on the budget currency. Recurring Invoices (brief Q6) aren't asked anywhere in the PRD; OQ-10 covers only repeating Visits.

**[Source fidelity]** — LOW-6. Tentative client wording turned into firm rules (§8.2 contact import, T 49:25; §7 "Not a payments business", T 1:36:34; FR-21, T 1:58:34)
These are acceptable as decisions, but note them for the client review:
- **T 49:25, contact import:** «Хоча ідея хороша… мабуть, не зможе, бо це буде веб» ("though the idea is good… probably can't, because it's web"). §8.2 says "Rejected: not possible from a web app". "Deferred" is closer.
- **T 1:36:34, free features:** «А потім подумаємо, ну а зараз ні» ("we'll think later, but not now"). This is consistent with the v1 "no free tier", but §7 frames it as a permanent non-goal ("Not a payments business").
- **T 1:58:34, auto-complete:** «комплітед вона **може** ставати автоматично» ("it **can** become Completed automatically"). FR-21 makes this unconditional. That's fine as a decision, but confirm it.

Fix: Note all three for the client review. For contact import, "Deferred" is closer than "Rejected"; confirm FR-21's unconditional auto-complete with the client.

## Mechanical notes

- **ID continuity:** FR-1 to FR-64 are contiguous and match §0 and §8.1. Each FR is in exactly one §8.1 slice. NFR, BR, UJ, SM and OQ ranges are contiguous. No reference in prd.md or addendum.md is out of range.
- **Back-links:** UJ → FR references were spot-checked and all resolve. The "Realises UJ-n" back-links are still missing on FR-52 (UJ-5 edge case) and FR-16 (UJ-6 resolution).
- **FR-44** is still only a pointer ("Tax works as on Estimates (FR-27)"). Mark it "no separate stories" so the epics workflow skips it.
- **"List #" values repeat** (6 for OQ-6 and OQ-7, 7 for OQ-3 and OQ-13). That needs a footnote if one list item was split.
- **Assumptions Index roundtrip:** there are 101 inline tags (the 102nd match is §12's own header). Every inline tag is covered by a §12 row, and every §12 row has at least one inline tag. The BR-16 gap from v2 is closed. §12 is ordered by location and has no OQ or owner column (see the Downstream usability finding).
- **§11 Data-model and Flow OQs:** there are 13 (OQ-1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 21, 24), not 9. 11 are owned by the Client alone, and 2 (OQ-8, OQ-14) by Client + Team.
- **Editorial residue in §8.1 slice 1:** "Customers list and card + additional notes abot customer;" has a typo ("abot") and an informal "+"; "additional notes" should be the Glossary term "Private notes". "Jobs; item\catalog" has a stray backslash and doesn't use the Glossary term "Catalog". The slice-1 bullets don't mention Notifications (FR-56) or Payments (FR-51, FR-52), although the FR ranges include them.
- **Glossary drift (low; carried over from v2):** "paying users" (§1, BR-15) vs "Paying Providers" (SM-1). The superseded-link text is "This document was updated…" in FR-29, "This estimate was updated…" in UJ-2, and "This invoice was updated" in FR-42; define the per-type wording once, in FR-29. FR-41 says "at least the gateway's minimum", but BR-13 says "above the gateway's minimum". Glossary "Profit" leaves out "net of refunds", which FR-53 and FR-58 apply. "checkout session" and "open checkout" (FR-42, FR-43, FR-47, FR-48, FR-63) matter for architecture but aren't defined; "Payments log", "Profit overview" and "Calendar" are used as proper nouns but aren't in the Glossary.
- **FR-63 vs NFR-12:** FR-63 keeps a blocked Provider's links showing the Document read-only, but NFR-12 stops Photos loading "when … blocked". This is probably intentional, but neither text says so.
- **§6.2 Subscription** has no cancellation-pending state, so resubscribing after FR-7 cancel but before the period ends is undefined.
- **Version stamp:** the frontmatter still says `version: 2` and `updated: '2026-10-27'` after the post-review fixes. Readers of the copy in docs/discovery can't tell the fixed v2 from the reviewed v2. Bump the version to 2.1, or add a change note. (Verified by the parent session.)
- **Broken links in the docs copy (verified by the parent session):** in `docs/discovery/27-10-26/prd.md`, the brief link (line 20, `../../briefs/...`) and the `addendum.md` link (line 34) are broken. The addendum was never copied to `docs/discovery/27-10-26`, though the memlog says a `prd-addendum.md` copy was made.
- **Carry-over from the v2 lows:** fixed: the FR-19/FR-38 conflict, the UJ-3 time window, the UJ-4 "Create invoice" location, the untagged inferences (now tagged and indexed), the BR-16 tag, and OQ-28 in NFR-19. Partly fixed: the §6.2 Subscription table (now "Trial ends, FR-5" and "at the end of the paid period", still no cancellation-pending state). Not fixed: `[NOTE FOR PM]` at §8.1 and FR-9, the FR-44 pointer, renewal notices, Payout onboarding happening off-stage in UJ-4, and the glossary-drift items.
- **Sections:** everything a chain-top consumer PRD needs is present: vision with thesis, glossary, UJs, FRs, NFRs, BRs with status tables and a permissions matrix, non-goals, scoped MVP with slices, metrics and counter-metrics, risks, typed OQs, and the Assumptions Index.

## Reviewer files

- `review-rubric-v3.md`
- `review-adversarial-v2.md`
- `review-source-fidelity.md`
