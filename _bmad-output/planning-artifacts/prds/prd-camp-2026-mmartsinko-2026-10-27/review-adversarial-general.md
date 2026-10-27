---
title: 'Adversarial review: PRD Solo Service Provider App'
reviewed: 'prd.md + addendum.md (draft, 2026-10-27)'
date: '2026-10-27'
lens: 'adversarial / general: built exactly as written by a junior team'
---

# Adversarial review: PRD Solo Service Provider App

**Premise.** Every finding assumes a team builds exactly what the PRD says and nothing more. Style is out of scope. Where a finding touches an open question, it says what the PRD must still decide or add even after that question is answered.

**Counts:** Critical 2 · High 10 · Medium 11 · Low 6 · **Total 29**

---

## Critical

### C-1. The 99% cash/check case can't be recorded without email and a Stripe account
- **Location:** FR-37, FR-35 (Payout prerequisite), FR-9 (email required to send), FR-36/§6.2 (Paid only from Sent), BR-7, Risk 2
- **Problem:** FR-37 lets the Provider mark only a **Sent** Invoice as Paid. To reach Sent, FR-35 requires (a) a connected Payout account and (b) emailing the Customer. BR-7 says 99%+ of target jobs are paid in cash or by check. As written, a Provider who never takes cards must still go through gateway KYC, and a Customer with no email (OQ-3) can **never** have a Paid Invoice. That means no Payments-log entry, no automatic Job completion (FR-20), and depending on how FR-47 is built, no Profit. The product's thesis feature fails for its main user, and the Provider has to email a payment link to a customer who is standing there handing over cash.
- **Fix:** Add a "Record payment" action that works on a **Draft** Invoice too (Draft → Paid), with no Payout account and no Customer email needed. Make the Payout account a requirement only for including the online-pay button, not for sending. Allow "Send without pay link" (view-only Invoice link) when no Payout account is connected. Add the Draft → Paid transition to §6.2.

### C-2. Double payment is possible and nothing handles it
- **Location:** FR-36, FR-37, FR-39, NFR-9, §6.2 Invoice table
- **Problem:** No rule says the Invoice Customer link stops offering **Pay** once the Invoice is Paid. NFR-9's "stops accepting responses once superseded" covers only FR-29 Estimates. Scenarios a junior build will allow:
  1. The Provider records cash (FR-37). The Customer later opens the email and pays online. Money is collected twice, and the gateway webhook arrives for an already-Paid Invoice, a case the spec never mentions.
  2. The Customer opens the hosted page in two tabs, or the spouse pays too. There are two gateway sessions and two charges.
  3. A gateway confirmation arrives after the Provider marked it Paid manually, so the Payments log gets two Payments for one Invoice and the "full amount" check is ambiguous.

  There's no refund FR (see H-2), so the Provider can't even fix it in the product.
- **Fix:** Add an FR: "Once an Invoice is Paid, its Customer link shows 'Paid on {date}' and offers no payment." Require that the gateway checkout session is created idempotently per Invoice, and is expired or cancelled when the Invoice becomes Paid by any route. Define behaviour for a gateway payment received on an already-Paid Invoice: record it, flag "Possible duplicate payment" to the Provider, and link to the gateway refund. Add an acceptance test for each of the three scenarios.

---

## High

### H-1. A Sent Invoice is editable, so the emailed amount, the link and the charge can differ
- **Location:** §6.2 ("A Paid Invoice can't be edited", implying Sent is editable), FR-35, FR-36 ("full amount"), FR-38
- **Problem:** Only Paid is locked. A Provider can edit a Sent Invoice while the Customer has the gateway page open. The Customer pays the old total. FR-36 marks Paid only when the confirmed amount equals the "full amount", which is now the new total. Result: money taken, Invoice stuck at Sent, Pay button still live (see C-2). There's also no "resend" after the edit, no void or cancel for an Invoice sent to the wrong Customer, and no way to delete a Draft.
- **Fix:** Pick one rule and write it down. Either (a) a Sent Invoice is locked, and "Edit" moves it back to Draft, invalidates the old link and checkout session, and requires a resend; or (b) edits are allowed but expire any open checkout session and email the Customer the updated Invoice. Add **Void** (Sent → Void, link shows "cancelled") and **Delete Draft**. Specify that FR-36 matches against the amount of the checkout session that was paid, not the Invoice's current total.

### H-2. No refunds, chargebacks, ACH failures or undo of a mistaken "Paid"
- **Location:** FR-36, FR-37, FR-42, FR-46, §6.2 ("A Paid Invoice can't be edited"), OQ-8 (chargebacks only mentioned)
- **Problem:** Paid is terminal and immutable. Real cases the spec doesn't cover:
  - a gateway refund (full or partial) issued from the gateway dashboard;
  - a chargeback;
  - a bank-transfer (ACH) payment that shows success, then fails days later (the addendum lists bank transfers);
  - the Provider tapping "Paid – Cash" on the wrong Invoice, or with the wrong date or method.

  Each one leaves Profit, the Payments log and Job status wrong forever, and SM-C2 says exactly this kind of wrong data breaks the thesis.
- **Fix:** Add an FR for **undoing a manual Payment** (Paid → Sent, with a reason, logged). Add statuses or flags for **Refunded / Partially refunded / Disputed**, driven by gateway webhooks, with negative entries in the Payments log. Define whether Profit uses net received (see M-4). Specify the "pending" state for payment methods that settle asynchronously, or restrict the hosted page to cards only in v1.

### H-3. Estimates and Jobs have no cancel, withdraw or revise-before-response
- **Location:** §6.2 Estimate table, FR-25, FR-29, FR-18, Glossary "Job"
- **Problem:** The only way back from Sent is the Customer rejecting it. A Provider who notices a pricing typo seconds after sending can't fix or withdraw the Estimate. They must wait for the Customer to approve the wrong price (and Approved is locked) or to reject it. There's no Expired (OQ-9) and no Cancelled. If the Customer approves and then cancels by phone, the Approved Estimate and its Job sit forever. The Job has no Cancelled or Lost status, so it stays Created or Scheduled, clutters FR-22, and its Expenses never appear anywhere (see M-5).
- **Fix:** Add Sent → Draft ("Withdraw to edit", which invalidates the link) and → Cancelled for Estimates. Add an Approved → Cancelled path. Add a **Cancelled** Job status, excluded from the "active" lists and handled explicitly in FR-47. Update §6.2 and §6.3.

### H-4. UJ-1's edge case can't be built: email failures arrive late, and there's no resend
- **Location:** UJ-1 edge case, FR-25 ("If sending fails, the Estimate stays Draft"), NFR-19 ("failure … shown on the document"), FR-35
- **Problem:** A mistyped but well-formed address (`linda@gmial.com`) is accepted by the email provider. The bounce comes back asynchronously, minutes later. By then FR-25 has already set **Sent**. NFR-19 says to show the failure "on the document", but no status or transition exists for "Sent but bounced". FR-25 and NFR-19 describe two incompatible models. After Frank corrects the email, he can't send again, because no FR allows resending a Sent Estimate or Invoice. The same gap blocks "the Customer lost the email, please resend".
- **Fix:** Define FR-25 success as "accepted by the email service". Add a **delivery failed** flag set by bounce webhooks, shown on the document and in the list, and notified to the Provider. Add an FR: **Resend** a Sent Estimate or Invoice to the current Customer email, reusing the same link, or rotating it and expiring the old one (say which). Fix the UJ-1 edge case to match.

### H-5. No versioning, yet the addendum claims e-sign validity, and the link's content after a revision is undefined
- **Location:** FR-27, FR-29, NFR-9, §8.2 NOTE FOR PM, addendum "Electronic acceptance"
- **Problem:** FR-29 edits the Rejected Estimate **in place**, and §8.2 explicitly drops version history. The addendum then tells Legal that ESIGN/UETA acceptance is supported because "intent, timestamp and document version are kept". It isn't. A junior team will key the Customer link to the Estimate ID, so:
  1. the old link (the one that was rejected) will now display the **revised** prices;
  2. the record of what the Customer rejected is lost;
  3. there's no evidence of exactly which Line items and total were Approved.

  The status of a Rejected Estimate that has been edited but **not** resent is also unclear: it shows Rejected with content the Customer never saw. The comment in the Provider notification refers to prices no longer visible anywhere.
- **Fix:** Require an **immutable snapshot** of each sent version: Line items, tax, total, Company profile and Customer details, with the token bound to that snapshot. Store an approval or rejection record with timestamp, IP and user agent, version ID and comment. State what a superseded link shows: "This estimate was updated. Check your email for the latest version" with no prices, or the old snapshot read-only. Either do this or remove the e-sign claim from the addendum.

### H-6. The Profit overview can't be tested: period, date basis and job set are undefined
- **Location:** FR-47, FR-46, UJ-5, FR-18 ("any order"), FR-20
- **Problem:** "This week / this month, number of Completed Jobs, total invoiced, total Expenses" doesn't say:
  - which date assigns a Job to a week: completion time, Invoice sent date, Payment date or Expense dates;
  - whether a week starts on Sunday or Monday, or in which time zone;
  - what happens to Expenses dated in a different week than completion.

  Completed can be set and unset by hand in any order (FR-18), so last week's numbers change retroactively. Completed Jobs with **no Invoice** have Profit "—" (FR-46). How do they sum: excluded, $0 revenue, or negative? UJ-5's figures ($1,240, $310, $930) can't be reproduced by a tester because the inputs aren't defined.
- **Fix:** Define it: a Job belongs to the period of its **completion timestamp in the Provider's time zone**, weeks start Monday (or Sunday, but pick one), and all of a Job's Expenses count with the Job regardless of Expense date. Completed Jobs without an Invoice count with $0 invoiced and show negative Profit (or are listed separately as "No invoice"). Store a `completed_at` that is set on each transition to Completed and cleared on un-completion. Add a worked example as an acceptance test.

### H-7. Delete rules conflict: FR-7 blocks deletes that no FR defines
- **Location:** FR-7 ("can't … delete … Jobs, Visits, Estimates, Invoices"), FR-13, FR-16–FR-22, FR-23–FR-38, FR-42
- **Problem:** FR-7 implies Jobs, Estimates and Invoices can be deleted, but no FR says so. One junior team will build no delete. Another will add a generic delete that cascades and removes Payments from the log and Profit. FR-13 blocks deleting a Customer while any Job is linked, so with no Job delete, a Customer created by mistake (and its auto-created Job from FR-17) can **never** be removed. The Customer link of a deleted document has no defined behaviour either.
- **Fix:** Add explicit delete FRs:
  - a Job can be deleted only if its Invoice is not Paid and it has no Payments;
  - Draft Estimates and Invoices can be deleted;
  - Sent ones can be voided, not deleted;
  - a Paid Invoice and its Payments can never be deleted;
  - the links of deleted or voided documents show "no longer available".

  Make FR-7's list match.

### H-8. Customer-home photos and their metadata leak
- **Location:** FR-33, NFR-9, NFR-11, NFR-13
- **Problem:** Before-and-after photos show the inside of a Customer's home, often with house numbers, alarm panels or the gate the Private note mentions. Nothing requires that:
  1. photo files are served only through the token-checked link (a junior build will put them in a public bucket with guessable or permanent URLs);
  2. EXIF data, including **GPS coordinates** of the Customer's home, is stripped (phone-side compression in NFR-13 may or may not drop it);
  3. photo URLs stop working when the link is superseded, voided or blocked.

  Customer links never expire (OQ-18 "Later"), so a forwarded email exposes them indefinitely.
- **Fix:** Add NFR: photos are stored privately and served via short-lived signed URLs issued only after token validation. EXIF/GPS is stripped server-side regardless of the client. Revoking a link (void, supersede, block) revokes its photo access too. Decide OQ-18 before launch: for example, the link becomes read-only 90 days after Paid.

### H-9. An Invoice can bypass or contradict the Estimate, and duplicate Jobs come easily
- **Location:** FR-12, FR-17, FR-31, FR-32, Glossary "Job" ("at most one active Estimate"), FR-30 Notes (T 24:37), FR-21
- **Problem:**
  - FR-32 allows a direct Invoice. Nothing says what happens when the Job already has a **Sent** or **Rejected** Estimate. The Customer can approve the Estimate **after** the Invoice was sent or even paid.
  - "Active Estimate" is never defined, so it's unclear whether a second Estimate can be added to a Job after a rejection the Customer abandoned, or through FR-23 "copy".
  - FR-12 "start an Invoice from a Customer card" plus FR-17 auto-creates a **new** Job. A Provider who does that for work already tracked on a Job gets two Jobs: Expenses on one, revenue on the other. Profit is wrong on both.
  - The client's "must not continue without approval" (T 24:37) contradicts FR-32 with no stated resolution.
- **Fix:**
  - Define "active Estimate", and say whether a Job can hold a replacement Estimate.
  - When an Invoice exists, lock the Estimate's Customer link: "superseded by invoice".
  - When starting an Invoice or Estimate from a Customer card that has open Jobs, prompt "Add to existing Job {title}?" before creating a new one.
  - Record the T 24:37 conflict explicitly under OQ-4.

### H-10. Blocking a Provider strands their Customers and keeps the money and billing flowing
- **Location:** FR-51, FR-7, §6.3, OQ-11
- **Problem:** On block, all links show "no longer available". A Customer who owes for a real job can't pay or see the Invoice. A Customer who was defrauded loses the evidence of what they approved. Meanwhile:
  - the gateway Payout account still exists, and checkout sessions already open may still complete and pay out;
  - the Subscription keeps billing the blocked Provider (no FR stops or refunds it);
  - the Provider gets no notice or reason and has no appeal channel (OQ-19 has no support channel).

  Block plus Read-only plus Subscription states have no precedence rule. There's no Admin authentication, MFA or audit log for a role that can switch off someone's business.
- **Fix:**
  - Specify the block side effects: expire open checkout sessions; pause or cancel Subscription billing; email the Provider with the reason and a support contact.
  - Decide whether the Customer still sees a read-only document when the Provider is blocked: recommended yes, with the payment button disabled.
  - Add Admin requirements: separate authentication with MFA, an audit log of block and unblock with reason, and exactly what an Admin can see (§6.3 says no Private notes or Profit).

---

## Medium

### M-1. Read-only mode traps legitimate after-the-fact actions, and Subscription states are undefined
- **Location:** FR-5, FR-7, FR-8, §6.3, OQ-12
- **Problem:**
  - In Read-only mode the Customer can still approve or reject an Estimate, but the Provider can't record the check the Customer then hands over (FR-37 is an edit). The Payments log and Profit go wrong. FR-7 keeps the links working, so Read-only Providers keep collecting online payments through the product for free.
  - FR-7's blocked list omits Company profile and Payout account, while §6.3 forbids Company profile changes. These contradict each other.
  - "Subscription ends" is undefined: failed renewal, past-due, grace period, cancellation at period end, resubscribing mid-period.
  - What happens if the Provider subscribes on trial day 5: are the remaining days kept?
  - "Day 15 after sign-up": at which hour, in which time zone?
  - What happens to an edit that is unsaved at the switch?
- **Fix:**
  - Allow FR-37 "record payment" and password, profile and billing changes in Read-only mode.
  - Align FR-7 with §6.3.
  - Add a Subscription state table: Trialing, Active, Past due (with a grace of N days, then Read-only), Canceled (active until period end, then Read-only).
  - Define the trial end as 14 × 24 h after sign-up (UTC), shown in the Provider's time zone.

### M-2. Time zones are left to chance
- **Location:** NFR-6 ("Each Provider has a time zone"), FR-19, FR-48, FR-49, FR-5, FR-47, FR-37 (payment date)
- **Problem:** No FR sets or changes the Provider's time zone: auto-detect, onboarding field, or settings. It's unclear whether Visits are stored as wall-clock local time or UTC. If UTC, a Provider who travels or fixes a wrong time zone sees every Visit shift by hours. DST changes break "8–12" windows stored in UTC. Week boundaries for FR-47 and the trial end (FR-5) depend on time zone but don't say so. Customer-facing dates on the links (sent date, due date) have no defined time zone.
- **Fix:** Add the time zone to FR-2 or FR-3 (auto-detected from the browser and editable). Store Visit date and time window as **local date plus local times** in the Provider's time zone. Store event timestamps in UTC and render them in the Provider's time zone everywhere, including Customer links. State the week start.

### M-3. The Provider is never told they got paid
- **Location:** FR-28 (approval and rejection only), FR-36, FR-42, OQ-13
- **Problem:** OQ-13 mentions payment notifications, but no FR delivers one. A junior team will notify on approve and reject only. The UJ-4 climax ("nothing left to chase") depends on the Provider knowing about the payment. There's also no notification for a delivery failure (H-4) or a duplicate payment (C-2).
- **Fix:** Add an FR: notify the Provider (same channel as FR-28) when an online Payment is confirmed, refunded or disputed, or when an email bounces.

### M-4. Profit ignores the gateway fees the Provider pays
- **Location:** Glossary "Profit", FR-46, BR-5, FR-44, addendum (2.9% + 30¢)
- **Problem:** BR-5 says the Provider pays gateway fees. Profit = Invoice total excl. tax − Expenses, so online-paid Jobs overstate Profit by about 3% plus 30¢ (about $4.65 on a $150 job). That's material on the "gutter job made $8" scenario in UJ-5. Profit also counts **unpaid** and **Draft** Invoices as earned. FR-46 recalculates on "Invoice changes" with no status filter.
- **Fix:** Decide (inside OQ-5) whether Profit is on total invoiced or net received. At a minimum, subtract the gateway fee reported by the webhook as a system Expense, and state whether Draft or unpaid Invoices count in FR-46 and FR-47. Label the figure accordingly ("Expected profit" vs "Profit").

### M-5. Losses on lost or unbilled Jobs disappear
- **Location:** FR-46 ("With no Invoice yet, Profit is shown as '—'"), FR-47 (Completed Jobs only), FR-45
- **Problem:** Fuel for an estimate visit that was then Rejected, or a Job the Customer cancelled, has Expenses but no Invoice. Profit shows "—", and the Job is never Completed, so these costs never appear in any overview. That systematically overstates weekly profit, which is the product's core promise. Expenses not tied to a Job (tools, insurance; OQ-5) can't be entered at all.
- **Fix:** Show Profit as −Expenses when Expenses exist and no Invoice does (or show "Costs so far $X"). Include Cancelled or lost Jobs (H-3) with Expenses in the period overview as a separate "Unbilled costs" line. Track general Expenses as a Later item explicitly.

### M-6. Amounts and gateway constraints aren't validated
- **Location:** FR-24, FR-34, FR-39, FR-45, BR-10, FR-41
- **Problem:**
  - Nothing forbids negative quantities or prices, so the "no discounts" rule (BR-10) is bypassed with a −$20 line, and a $0 or negative total can be sent. The gateway can't charge $0 and has a minimum charge, around $0.50.
  - Tax rounding (per line or on the subtotal) is unspecified, so tests and gateway amounts may differ by a cent and fail FR-36's "full amount" match.
  - There's no maximum for tax % or amounts.
  - A Payout account that becomes restricted or disconnected after Invoices were sent has no defined behaviour: the Pay button fails silently.
- **Fix:** Define validation (quantity > 0, unit price ≥ 0, tax 0–25%, total ≥ gateway minimum to offer online pay). Fix the rounding rule (tax computed on the subtotal, half-up to cents). Specify what the link shows when the Payout account can't accept charges ("Online payment unavailable, contact {Provider phone}"), and notify the Provider.

### M-7. Customer-link abuse: prefetchers, forwarding, injection, brute force
- **Location:** FR-26, FR-27, NFR-9, FR-28, OQ-18
- **Problem:**
  - Corporate mail scanners (Outlook Safe Links, Gmail proxies) fetch links automatically. If Approve or Reject is reachable by GET, which a junior build often does with "?action=approve" links in the email, Estimates get auto-approved.
  - Anyone the email is forwarded to can approve, reject or pay. Links never expire.
  - The required rejection comment is free text that is echoed into the Provider's email and in-app notification. HTML or script injection and phishing URLs are possible.
  - There's no rate limiting on token lookup or comment submission.
- **Fix:** Require state changes only via POST, with an explicit confirmation on the page. Set a comment length limit. Render it as plain text and escape it in email and app. Add rate limiting on link endpoints. Decide link expiry (OQ-18) before launch, not "Later".

### M-8. Sent documents snapshot only the Company profile, not the Customer
- **Location:** FR-3 ("Documents already sent keep the details they were sent with"), FR-9, FR-19, FR-13
- **Problem:** Only Company profile details are frozen. If the Provider edits the Customer's name, address or email, or deletes an Address, the change rewrites already-sent and Paid Invoices. A Visit that references a deleted Address breaks. A Customer with no Address can't get a Visit at all (FR-19 requires an Address chosen from the card).
- **Fix:** Snapshot Customer name, email and billing Address on each sent version (ties to H-5). Forbid deleting an Address used by a future Visit, or allow archiving it. Allow a Visit with a one-off typed address, or require at least one Address before scheduling.

### M-9. No account closure or data deletion, against the addendum's privacy section
- **Location:** NFR-18, BR-12, FR-13, §7 "Not a data-export tool", addendum "Privacy" and "Auto-renewing subscriptions"
- **Problem:** No FR lets a Provider cancel their Subscription online (the addendum notes California requires easy online cancellation). No FR lets them close the account or have their or their Customers' personal data deleted. FR-13 makes a Customer with any Job undeletable. A consumer's deletion request under a state privacy law (CCPA) can't be fulfilled. "No deletion at all" (BR-12) conflicts with the privacy obligations the addendum lists.
- **Fix:** Add FRs: cancel Subscription in-app (with an end-of-period date); request account deletion, processed manually or automatically with a defined retention for financial records; anonymise a Customer card (keep amounts, remove PII) where a Job prevents deletion. Flag the BR-12 conflict for Legal.

### M-10. The Admin role is in MVP scope but has no defined surface
- **Location:** FR-51, FR-52, §6.3, §8.1, OQ-11
- **Problem:** OQ-11 asks whether an admin screen is needed at all, but §8.1 puts FR-51 and FR-52 in MVP scope. The team can't size it. There's no definition of how Admins are created or authenticated, what they see after finding a Provider, or whether actions are logged. §6.3 says Admins never see Private notes or Profit, but there's no FR enforcing it in whatever tool gets built (a raw database console would violate it).
- **Fix:** Either reduce MVP to "block or unblock via an internal script, with an audit log" or define the admin screen: list fields shown, MFA, audit log, no access to Customer data.

### M-11. The FR-21 side-by-side diff can't be tested
- **Location:** FR-21, FR-31, FR-32
- **Problem:** "Differences in Line items and totals highlighted" doesn't say how lines are matched: by Catalog item, description, position or line ID. A renamed line, a split line, a quantity change and a reordering each yield a different "diff" depending on the implementation. The screen when there's no Estimate (FR-32) or no Invoice yet isn't defined.
- **Fix:** Specify matching by source line ID (Invoice lines copied from Estimate lines keep a reference). New lines are "Added", missing ones are "Removed", and changed quantity or price is "Changed". Show a single column when only one document exists. Add an acceptance example.

---

## Low

### L-1. Visit time-window validation is missing
- **Location:** FR-19, FR-49
- **Problem:** End before start, overnight windows, zero-length windows, all-day Visits and overlapping Visits are all undefined. Visits on Completed or Cancelled Jobs still show on the calendar with a misleading status.
- **Fix:** Validation rules (end > start, same day), allow overlaps with a warning, and grey out Visits of Completed or Cancelled Jobs.

### L-2. Concurrent edits across devices
- **Location:** NFR-1 (phone and desktop), FR-24, FR-45
- **Problem:** The same Invoice is edited on the phone and on desktop and the last write wins silently. The same applies when Read-only mode switches on mid-edit.
- **Fix:** Optimistic locking with a "This document changed, reload" message.

### L-3. No Invoice number, though a check payment needs a reference
- **Location:** FR-35, FR-38, FR-42 ("Invoice" column), OQ-22
- **Problem:** The Payments log and lists reference "Invoice" with no identifier. Customers paying by check have no number to write on it, and two same-amount Invoices for one Customer can't be told apart.
- **Fix:** Add sequential per-Provider numbers for Estimates and Invoices now, independent of the rest of OQ-22.

### L-4. FR-43 export misses manual Payments
- **Location:** FR-43, FR-42, §7
- **Problem:** The gateway export holds online Payments only. Cash and check, 99% of the volume, are in no export.
- **Fix:** State it explicitly so it isn't promised in marketing, or allow a simple CSV of the Payments log.

### L-5. Copying an Estimate leaves Job, tax and Customer unclear
- **Location:** FR-23, FR-30, FR-17
- **Problem:** "Copy, Customer changeable" doesn't say whether the copy joins the source Job, creates a new Job, copies the tax %, or copies a Rejected Estimate's comment.
- **Fix:** A copy is always a new Draft on a new Job (FR-17) unless started from inside a Job. It copies Line items and tax %, but not status, comment or Customer link.

### L-6. Auth baseline gaps
- **Location:** FR-1, NFR-7, BR-1
- **Problem:** The spec doesn't cover:
  - account enumeration on sign-up or reset;
  - password strength;
  - email verification before sending documents under the Provider's name (a spoofing vector, given providers aren't verified);
  - repeated trials with new emails;
  - changing the account email.
- **Fix:** Require email verification before the first send, a minimum password policy, a generic reset response, and an account-email change flow. Accept trial abuse as a known risk.
