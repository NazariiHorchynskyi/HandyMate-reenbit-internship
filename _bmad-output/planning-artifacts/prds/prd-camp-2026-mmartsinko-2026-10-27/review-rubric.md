# PRD Quality Review — Solo Service Provider App (prd-camp-2026-mmartsinko-2026-10-27)

## Overall verdict
This is a well-built draft. The thesis is specific ("profit per job plus simplicity" for a provider "around 60"), the client's words are cited to transcript timestamps, the non-goals are clear, the NFRs have numeric bounds, and the fast-path defaults are tagged `[ASSUMPTION]` and linked to open questions. That gives downstream teams a usable baseline. The biggest risk is the path for cash and check payments: 99%+ of target jobs are paid that way (BR-7), yet the PRD routes them through the online-payment flow. Recording a cash job requires a Customer email, a connected Payout account and a sent Invoice. No journey shows this, and nothing flags the tension. The second risk is that the document and Subscription lifecycles stop at the happy path. Story writers will either invent the missing edit, void, cancel and notification behaviour, or read the closed status tables as saying it is forbidden.

## Decision-readiness — adequate
Decisions are stated as decisions and sourced. §8.2 gives a status and a reason for every exclusion (for example "Sending by text message | Rejected | The client chose email (T 1:27:33). Revisit if OQ-3 shows customers don't read email"). §10 Risk 4 does the uncomfortable arithmetic ("At $3 a month, 1,500 users bring in about $4,500 a month, against a build budget in the tens of thousands of USD"). The open questions are genuinely open, and each one names the FRs it affects. The one `[NOTE FOR PM]` (§8.2, version history) sits at a real tension.

What keeps this from strong: the most consequential interaction between assumptions has no flag. Some open items are also marked Blocking without saying who resolves them, by when, or what design can go ahead on the defaults in the meantime.

### Findings
- **[high]** The cash/check path is forced through the online-payment flow, and nothing flags it (FR-9, FR-35, FR-37, §6.2 Invoice table, BR-7, UJ-4). FR-37 only lets a Provider "mark a **Sent** Invoice as Paid". FR-35 says the Provider "can't send an Invoice until their Payout account is connected", and FR-9 makes email "required to send documents". Together these mean a Provider who is paid in cash, which is the 99%+ case per BR-7, has to finish the gateway's identity checks (addendum: KYC) and email an Invoice before the Job can be Paid, Completed, or counted in Profit. A Customer without an email can never reach Paid. UJ-4 makes online payment the happy path, leaves cash as a one-line edge case, and skips the Payout-account step entirely. If the client confirms OQ-1 and OQ-8 separately, this contradiction gets locked in. *Fix:* Add a `[NOTE FOR PM]` at FR-35/FR-37 that names the interaction. Propose a default: record a cash/check Payment on a Draft Invoice with no send, and require the Payout account only for online payment. Add a cash-job happy-path journey and a step where the Payout account is connected.
- **[medium]** Nine Blocking OQs have no owner, date or order (§11). OQ-1 to OQ-9 are all "Blocking" for UX and architecture. Some of them (OQ-1, OQ-4, OQ-8) shape the data model; others (OQ-6 price, OQ-7 card for trial) barely touch UX or architecture. *Fix:* Add an owner and a target date. Split "blocks the data model / core flow" from "blocks only copy/config". State that UX can proceed on the §12 defaults for everything else.
- **[medium]** The addendum overstates support for e-signature evidence (addendum "Electronic acceptance" row vs FR-27, FR-29, §8.2 NOTE). The addendum says ESIGN/UETA needs "intent, timestamp and document version" and that "Our Estimate status history supports this". The PRD has no FR that records an approval timestamp or keeps the approved version, and FR-29 edits the Estimate in place. *Fix:* Add a bullet to FR-27 ("record time of Approve/Reject and a snapshot of the Line items and total shown"), or correct the addendum.

## Substance over theater — strong
There's very little furniture. Only two personas appear (Frank, Linda), and the PRD says plainly that they are "illustrative personas … not real interviewed users" (§2.3). Both drive concrete decisions: the $150 haggle sets up FR-29, and the Friday-sofa scene sets up FR-47. The Vision could not move to another PRD unchanged, because it names the competitor gap (Invoice Simple vs Housecall Pro) and the target user's age. NFRs carry product-specific bounds ("360 px", "3 seconds … at the 75th percentile", "no more than 3 taps", "at least 128 bits") rather than adjectives.

### Findings
- **[low]** FR-43 and FR-44 are not functional requirements (§4.8). FR-43 says "The product builds no export of its own". FR-44 restates BR-4/BR-5. Neither describes product behaviour that could be tested. *Fix:* Move both to §6.1/§7 and retire the IDs, or keep them as "FR-n (constraint)" so story creation skips them.
- **[low]** The counter-metrics read as slogans, not guardrails (§9 SM-C1–C3). "Number of features used per Provider" has no threshold and no stated failure condition. *Fix:* Give each counter-metric an alert level, for example "SM-C3 > 3 emails per Customer per Job".

## Strategic coherence — adequate
The thesis is explicit and the features follow from it. §4.9 is labelled "the product's main reason to exist", and Profit appears on the Job screen (FR-21) and the overview (FR-47). The non-goals protect the "simple" promise. Two weaknesses remain. First, the thesis feature depends on the cash assumption (Risk 2 says so honestly, but see the high finding above). Second, the metrics don't test the thesis: SM-4 measures expense logging, which is activity, and nothing links Profit use to paying or staying. The MVP kind (problem-solving, end-to-end loop) is implied, not stated. All 52 FRs are equally "in", with no ordering inside the MVP, even though Profit sits at the end of a chain that needs almost every other feature first.

### Findings
- **[medium]** No metric validates the thesis (§9). SM-4 ("≥ 50% of Completed Jobs have an Expense") shows that the feature is used, not that it drives conversion or retention. There is also no churn or retention counter-metric for SM-1, so 1,500 could be reached through high trial volume while churn is high. *Fix:* Add an SM comparing trial-to-paid (or 90-day retention) for Providers who viewed Profit against those who didn't. Add monthly churn as a counter-metric to SM-1.
- **[low]** MVP order is not stated (§8.1). Everything is "FR-1 to FR-52". *Fix:* Add a one-line slicing intent, for example "walking skeleton = UJ-1 → UJ-4 with cash recording; Profit next; calendar and admin last". This also hands the epics workflow a sequence.

## Done-ness clarity — adequate
Most FRs are specific and testable: FR-5 (day 15 switch), FR-25 (status and timestamp on success, Draft on failure), FR-27 (comment required, buttons removed), FR-33 (10 Photos, 15 MB), FR-46 ("—" when there's no Invoice). The weaknesses are mostly missing FRs and transitions rather than vague wording. Because the §6.2 status tables are closed, story creation will read every unlisted transition as forbidden. This is the dimension with the most findings.

### Findings
- **[high]** The document lifecycle stops at the happy path (§6.2, FR-25, FR-35, FR-36, FR-37). The PRD never says whether a Provider can edit or withdraw a **Sent** Estimate before the Customer responds, or correct, void or resend a **Sent** Invoice with a wrong amount. It also doesn't say whether a mistaken manual Paid can be undone ("A Paid Invoice can't be edited", and the Job has already auto-completed through FR-20), or whether Draft Estimates, Invoices or Jobs can be deleted. FR-7 lists "delete … Jobs, Visits, Estimates, Invoices" as blocked in Read-only mode, which implies deletion exists, but no FR defines it. *Fix:* For each of these, add a transition row or an explicit "not in v1" line to §6.2, tagged `[ASSUMPTION — OQ-9]` where it's inferred.
- **[medium]** The Subscription lifecycle is undefined beyond "subscribe" (FR-6, FR-7, addendum "Auto-renewing subscriptions"). FR-7 says "When the Trial or Subscription ends", but there's no FR for cancelling, failed renewal payment, renewal notices or billing management. The addendum notes that California requires easy online cancellation. *Fix:* Add FR(s) for cancel in-app, behaviour on payment failure (grace period, then Read-only mode), and renewal notice, each tagged against OQ-6.
- **[medium]** The tax arithmetic in the journeys contradicts the Profit definition (UJ-1, UJ-2, UJ-4, UJ-5, Glossary "Profit", FR-47). UJ-1 says "the tax is applied" (total $180.00). UJ-2/UJ-4 settle at $150.00 paid. UJ-5 then shows "invoiced $150.00, expenses $50.00, **profit $100.00**". But Profit is "Invoice total **excluding tax** minus Expenses", so with any tax rate above 0% the profit is below $100. FR-47's "total invoiced" doesn't say whether it includes tax. *Fix:* Either state a 0% tax in the example or recompute it. Define "total invoiced" as excluding tax in FR-47.
- **[medium]** Email failure is treated as synchronous (UJ-1 edge case, FR-25, NFR-19). UJ-1 expects a mistyped email to make "the send fail". A syntactically valid wrong address is accepted at send and bounces later, after the status is already Sent. *Fix:* Specify bounce handling (for example, a "Not delivered" flag on the document plus a notification) or limit the edge case to format validation.
- **[medium]** Provider notifications are under-specified (FR-28, OQ-13). The PRD promises an in-app notification, but no FR defines where it appears (inbox, badge, banner). No FR notifies the Provider of an online Payment, although UJ-4's climax depends on Frank learning the Invoice is Paid and OQ-13 lists "payment". *Fix:* Add an FR for the in-app notification surface and a payment-received notification.
- **[medium]** The FR-47 periods are undefined. "This week" doesn't say Sun–Sat or Mon–Sun. A Job's inclusion isn't tied to a date (completion date? Invoice date?). It's unclear whether Expenses dated in another period count. *Fix:* Define week start and attribution, for example "Jobs Completed in the period, in the Provider's time zone (NFR-6), with all their Expenses regardless of date".
- **[medium]** Basic Invoice fields are missing (OQ-22). An invoicing product has no invoice number, issue date or due date in any FR, and OQ-22 offers no default. *Fix:* Add a proposed default to FR-35/FR-38 (sequential number per Provider, issue date, "Due on receipt") tagged `[ASSUMPTION — OQ-22]`.
- **[low]** The tax default's source is unclear (FR-24, FR-34, FR-3). UJ-1 says "the tax is applied" automatically, yet no FR stores a default tax rate (FR-3 lists none). *Fix:* State whether the rate is entered per document or defaults from the Company profile.
- **[low]** "Highlighted differences" is loose (FR-21). It doesn't say which differences count (added or removed lines, quantity or price changes, total delta). *Fix:* List them.

## Scope honesty — strong
Scope honesty is a real strength. §7 Non-goals is specific and sourced. §8.2 marks each excluded item as Deferred, Optional or Rejected, with a reason. Inferences are tagged inline and almost all are indexed, and they come with the right OQ link (for example FR-25's tag notes that "the client confirmed email for Invoices only"). Open-items density is high: about 50 inline `[ASSUMPTION]` tags, 23 OQs (9 Blocking) and 1 `[NOTE FOR PM]`. That is expected for a fast-path draft that sets out to unblock design, and the PRD says so (§0: "proposed defaults so design can start"). It would be a blocker only if this were treated as green-lit to build.

### Findings
- **[medium]** Some inferences have no tag (§6.2, FR-46, FR-29). "A Paid Invoice can't be edited", "An Approved Estimate can only be used to create the Invoice or be copied", FR-46 "Profit is shown as '—'" and FR-29 "the previous Customer link stops accepting responses" carry no source and no tag. The first two are the policies that create the lifecycle gaps above. *Fix:* Tag them and add them to §12.
- **[low]** There is only one `[NOTE FOR PM]`. The cash/Payout-account tension and the Blocking-OQ ordering both warrant one (see Decision-readiness).

## Downstream usability — strong
The PRD is built to be extracted from. It has a Glossary with capitalised terms used consistently in FRs. FR, NFR, BR, OQ and SM IDs are stable, contiguous and unique. FRs back-reference journeys with "Realises UJ-n", and the OQ table has an "Affects" column. Sections mostly stand alone. The issues are small, but one affects the data model.

### Findings
- **[medium]** "Active Estimate" is undefined (Glossary "Job"). "At most one active Estimate" implies a Job can hold inactive ones. But FR-29 revises in place and no FR creates a second Estimate on a Job, so the architecture can't tell whether Job→Estimate is 1:1 or 1:N. *Fix:* Define "active", or say "at most one Estimate" until OQ-2/OQ-4 resolve.
- **[low]** OQ-21 and OQ-22 aren't linked inline. FR-24/BR-11 don't mention OQ-21, and FR-35 doesn't mention OQ-22, so someone reading the FR alone won't see the question is open. *Fix:* Add `[OQ-21]`/`[OQ-22]` in place.
- **[low]** SM-3 cites the wrong NFR. It "validates … NFR-16", but NFR-16 measures approved Estimate → sent Invoice, not sign-up → first Estimate. *Fix:* Drop the NFR-16 reference or add an onboarding tap target.

## Shape fit — strong
This is a consumer-style SaaS with meaningful UX at the top of the chain, so journeys with named protagonists are load-bearing, and the PRD has them. Six journeys cover the core loop end to end, each with a climax, and most have an edge case. There is no over-formalisation. Admin (FR-51/52) is kept to two FRs plus OQ-11, which fits a capability nobody has decided on.

### Findings
- **[medium]** Journey coverage leaves gaps in flows UX will have to design (§2.3). No journey covers connecting the Payout account (FR-41, a heavy KYC step for the target user), a cash job end to end (the 99% case), a Customer with no email, or the Admin path. *Fix:* Add a short UJ for the cash job, including the Payout-account decision, after the high finding is resolved. Admin can stay journey-less.
- **[low]** UJ-3, UJ-4 and UJ-6 have no "Persona and context" or "Entry state" lines. Frank is named in the titles, but these journeys rely on UJ-1 for context. *Fix:* Add one-line context and entry state so each journey extracts cleanly.

## Mechanical notes

**ID continuity**
- FR-1…FR-52: contiguous, unique, matches §0 and §8.1.
- NFR-1…20, BR-1…15, OQ-1…23, SM-1…5 and SM-C1…C3: contiguous, no duplicates.
- Every FR cited in a journey exists and its meaning matches. Two loose fits:
  - UJ-1 step 2 cites FR-3 (edit profile) for "skips the logo", but FR-2 already covers that.
  - UJ-1 step 4 ("from Linda's customer card") doesn't cite FR-12.
- UJ-3's resolution ("sets the job to In progress") has no FR-18 reference. Harmless.
- OQ references inline (OQ-1…20) all resolve. OQ-21, OQ-22 and OQ-23 have no inline reference (OQ-23 is fine).

**Assumptions Index roundtrip** (§0 claims "They're all indexed in §12")

Inline tags missing from §12:
- NFR-15: the "Couldn't save, try again" message `[ASSUMPTION]`.
- §6.3: Admin can't see Profit, Expenses or Private notes `[ASSUMPTION]`.
- FR-51: the "This document is no longer available" message `[ASSUMPTION]`. The index row "An Admin role with block, unblock and search" doesn't cover it.

Indexed only by range, with the content not named:
- NFR-8: per-Provider data isolation. This is also odd as a client-confirmable assumption, since it's a baseline.
- NFR-13: compression and 10 s upload.

Tagged in places the index doesn't list (content covered by other rows):
- UJ-4 edge case (OQ-1).
- UJ-5 step 3 (OQ-5).
- Glossary "Payment" (OQ-1).
- Glossary "Payout account" (OQ-8).
- Glossary "Admin" (OQ-11).

In the other direction, every §12 row appears inline. No orphans.

**Glossary drift (low)**
- "payment link" (§4.7 description, FR-35 title) vs the defined term **Customer link**.
- "paying users" (§1, FR-6, BR-13) vs **Provider** (SM-1 "Paying Providers").
- "catalog" is lowercase (FR-15, FR-24, UJ-1) and has no glossary entry. Only **Catalog item** is defined.
- "documents" is used as a collective noun for Estimate + Invoice (FR-2, FR-3, FR-9, NFR-18) but isn't defined. In NFR-18 it's unclear whether Customers, Jobs and Expenses are included.
- Lowercase "trial" (UJ-1), "expenses" (UJ-5), "profit overview" (UJ-5) and "customers"/"jobs" in §2.2, BR-6, BR-7 and Risk 2. These are mostly real-world usage, but inconsistent.

**Links and sections**
- The relative links in §0/§11 to `docs/discovery/27-10-26/` resolve (product-brief.md and open-questions.md exist).
- All sections required for a chain-top consumer PRD are present: Vision, Users/JTBD, UJs, Glossary, FRs, NFRs, Business rules, Non-goals, Scope, SMs with counter-metrics, Risks, OQs, Assumptions Index.
