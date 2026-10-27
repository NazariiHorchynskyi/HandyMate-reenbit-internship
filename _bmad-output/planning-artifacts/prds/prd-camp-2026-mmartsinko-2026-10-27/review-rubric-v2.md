# PRD Quality Review — Solo Service Provider App (prd-camp-2026-mmartsinko-2026-10-27), version 2

*Re-validation of prd.md v2 (FR-1 to FR-64) and addendum.md, 2026-10-27. Previous round: review-rubric.md and review-adversarial-general.md (both reviewed v1).*

## Overall verdict
Version 2 fixes what mattered. The cash and check path now works without email or a Payout account (FR-51, UJ-5). The document lifecycle is complete (withdraw, cancel, edit-to-Draft, void, undo, refunds, duplicate payment). Sent Versions are immutable, so the addendum's e-sign claim is now true. Profit has a defined formula and period rule, and SM-5 tests the thesis directly. Every critical and high finding from the last round is resolved or reduced to a narrower medium gap. What's still at risk is mostly at the edges of the new rules: the addendum's cross-references broke in the renumbering, the Glossary's "at most one Estimate / one Invoice per Job" now contradicts FR-26 and FR-43, the Profit overview can count a Completed Job with no Invoice twice, and SM-1 would count Trial users who subscribed early, though BR-15 says Trial users don't count. None of these blocks UX or architecture from starting. All should be fixed before the epics workflow reads the PRD.

## Decision-readiness — strong
Decisions are stated as decisions, and the trade-offs are visible. §8.2 gives each exclusion a status (Deferred, Not chosen for v1, Not in v1, Rejected) and a reason. §10 Risk 5 does the uncomfortable revenue arithmetic. The §11 table now types each open question by what it blocks (Data model, Flow, Config, Later), names an owner, and says design can proceed on the defaults until UX sign-off. That was the main gap in v1. Where the team overrode a reviewer, the override is recorded honestly: OQ-12 asks whether a Read-only Provider may record cash, instead of the PRD quietly allowing it.

### Findings
- **[low]** Only one `[NOTE FOR PM]` remains, and two real tensions go without one (§8.1, FR-9/OQ-12). The delivery order puts online payment ahead of the thesis feature (see Strategic coherence). Read-only mode lets Customers keep paying online but stops the Provider from recording the cash they're handed. Both are decisions the PM should see, not find. *Fix:* add a `[NOTE FOR PM]` at §8.1 for the sequencing, and one at FR-9 that points to OQ-12.

## Substance over theater — strong
Very little is furniture. There are three Provider personas (Frank, Rosa, and Frank again in UJ-6/UJ-7) and two Customers (Linda, Mr. Doyle), and each drives behaviour. Mr. Doyle with no email forces FR-51. Linda's $150 counter-offer forces FR-29 and FR-34. The gutter-cleaning job that made $8 is the thesis in one line. The UJ-6 numbers reconcile: $150.00 − $50.00 − $4.65 = $95.35 and $1,240.00 − $310.00 − $9.80 = $920.20, and the fee matches the addendum's 2.9% + 30¢. NFRs carry product-specific bounds (360 px, 128-bit tokens, 3 s / 2 s at p75, 2 MB Photos, 99.5%, 3 taps).

### Findings
- **[low]** FR-44 is a pointer, not a requirement (§4.7). "Tax works as on Estimates (FR-27)" adds no behaviour that can be tested, and FR-27 already says "Document". *Fix:* keep the ID, since IDs are frozen, but mark it "(see FR-27, no separate stories)" so story creation skips it.

## Strategic coherence — adequate
The thesis is explicit (§1: "profit per job, combined with simplicity, at a low price"), it's labelled as an unvalidated bet that is tied to Risk 1, and it's now measured: SM-5 compares 90-day retention for Providers who use the Profit overview against those who don't. Counter-metrics have alert levels (SM-C1 to C4). Two things keep this from strong. The delivery order doesn't follow the thesis, and the primary metric's definition leaks.

### Findings
- **[medium]** The delivery order puts online payment ahead of the thesis (§8.1). Slice 2 is "Getting paid online" and slice 3 is "The thesis". But BR-7 says 99.9% of target jobs are paid in cash or by check, and §1 says Profit is what we're betting on. As written, the epics workflow will build a gateway integration for roughly 0.1% of payments before the differentiator. If the reason is gateway onboarding lead time, the PRD doesn't say so. *Fix:* swap slices 2 and 3, or add one line explaining why online payment must come first, for example "gateway account approval takes weeks".
- **[medium]** SM-1 counts Trial users who subscribed early (§9 SM-1, FR-6, §6.2 Subscription, BR-15). SM-1 counts accounts "in Subscription state Active or Past due". FR-6 lets a Provider subscribe during the Trial, with billing from Trial end, and §6.2 moves Trialing → Active "(subscribed)" immediately. So an account that has never been charged counts as paying, which contradicts BR-15's "Trial users don't count". This is the one number the client judges the product by. *Fix:* define SM-1 as "accounts in state Active or Past due with at least one successful Subscription charge", or keep subscribed-in-Trial accounts in Trialing until the first charge.

## Done-ness clarity — adequate
Most FRs now have testable consequences: FR-28 (accepted means Sent, refused means Draft, a bounce means Not delivered), FR-29 (exact superseded-link text), FR-31 (1,000 characters, second tap), FR-47 (one open checkout per Version), FR-59 (Monday to Sunday, completion date, time zone). §6.2 covers every transition the new FRs introduce. The remaining gaps sit where two new rules meet, and story writers will hit each one.

### Findings
- **[medium]** The Profit overview can count a Completed Job with no Invoice twice (FR-59, FR-58). FR-59 bullet 1 includes every Job Completed in the period "with all its Expenses". Bullet 3, "Costs on unbilled Jobs", adds Expenses on Jobs that "are Cancelled **or have no Invoice**", so a Completed Job without an Invoice falls under both. FR-58 also shows "Costs so far" instead of Profit for such a Job, so its contribution to the overview's Profit total is undefined. UJ-6 doesn't exercise this case. *Fix:* restrict bullet 3 to Jobs not counted in bullet 1 ("Cancelled, or not Completed in the period, with no Invoice"). State that a Completed Job with no Invoice counts as $0 invoiced and negative Profit. Add this case to the UJ-6 example or to an acceptance example.
- **[medium]** Undoing a manual Payment doesn't say what happens to the Job or the link (FR-52, FR-21, §6.2 Job). FR-21 auto-completed the Job when the Invoice was paid. FR-52 returns the Invoice to "its previous status" but says nothing about the Job, so in UJ-5's edge case Mr. Doyle's Job stays Completed with a Draft Invoice, and FR-58/FR-59 then count it as Expected revenue in this week's overview. If the Invoice returns to Sent, it's also unclear whether the Customer link offers payment again. *Fix:* add to FR-52: "If the Job was completed by FR-21, it returns to its previous status and the completion date is cleared. If the Invoice returns to Sent, its link offers payment again with a new checkout session."
- **[medium]** Voiding an Invoice leaves the checkout open (FR-43, FR-48, FR-54, §6.2 Invoice). FR-42 (Edit) cancels "any open online checkout"; FR-43 (Void) doesn't. A Customer with the gateway page already open can still pay a Void Invoice. FR-48 would then make it Paid, a Void → Paid transition that §6.2 doesn't allow, and FR-54 covers only payments on Invoices that are already Paid. *Fix:* add "any open checkout is cancelled" to FR-43, and extend FR-54 to Void Invoices (log it, flag it, notify the Provider, keep the Invoice Void).
- **[low]** The Subscription table names a state it doesn't define (§6.2 Subscription, FR-5, FR-7). Active → "Cancelled at end of period" points to a state that isn't a row. There's no "cancel pending" state, so un-cancelling or resubscribing before the period ends is undefined. Trialing → Expired "(day 15)" conflicts with FR-5's "14 × 24 hours after sign-up". *Fix:* write "→ Expired at end of period (after FR-7 cancel)", add a "cancellation pending" flag on Active, and replace "day 15" with "at Trial end (FR-5)".
- **[low]** The FR-19 prompt can offer a Job that FR-38 then refuses (FR-19, FR-38). When an Invoice is started from a Customer card, FR-19 offers any open Job "that has no Document of that type", which can be a Job whose Estimate is Sent. FR-38 forbids an Invoice on that Job. *Fix:* in FR-19, exclude Jobs with a Sent Estimate when the new Document is an Invoice.
- **[low]** UJ-3 gives an impossible time window (UJ-3 step 1). "Thursday, 8:00–12:00 AM": in 12-hour format (NFR-6), 12:00 AM is midnight, which FR-22 rejects because the end isn't after the start. *Fix:* "8:00 AM–12:00 PM".
- **[low]** "Create invoice" is in a different place in the journey and the FR (UJ-4 step 2, FR-37, NFR-17). UJ-4 taps **Create invoice** "on the Job", but FR-37 offers it "from an Approved Estimate". The NFR-17 3-tap count depends on where the button is. *Fix:* in FR-37, offer the action on both the Job screen and the Approved Estimate.

## Scope honesty — strong
Omissions are explicit: §7 non-goals, §8.2 with statuses, `[NON-GOAL]`-style "Out of scope" lines inside FRs (FR-3, FR-11, FR-16, FR-22, FR-27), and "Not in v1" items linked to new OQs (OQ-26, OQ-27). The open-items density is high: 95 inline `[ASSUMPTION]` tags, 29 OQs and 1 `[NOTE FOR PM]`. That is appropriate for a fast-path draft that says design proceeds on the defaults, now with types and owners. It would be a blocker only if the PRD were read as green-lit to build before the Data model and Flow OQs close.

### Findings
- **[low]** A few new inferences have no tag (FR-20, FR-24, FR-26, FR-37, FR-48, FR-61): the completion-date rule, hiding Completed and Cancelled Jobs by default, the copy rules ("goes onto a new Job, unless…"), the "An invoice was issued for this estimate" link text, cancelling every open checkout on Paid, and greying out the Visits of closed Jobs. These are reasonable defaults, but they're the team's, not the client's. *Fix:* tag each `[ASSUMPTION]` and add them to §12.
- **[low]** Renewal notices are neither required nor excluded (addendum "Auto-renewing subscriptions", FR-7, FR-8). The addendum says California requires renewal notices. FR-7 covers easy cancellation, but nothing covers notices. *Fix:* add a line to §8.2, "Renewal reminder emails | Not in v1 | Pending Legal (NFR-23)", or add a bullet to FR-6.

## Downstream usability — adequate
IDs are contiguous and unique: FR-1 to FR-64, NFR-1 to NFR-23, BR-1 to BR-18, UJ-1 to UJ-7, SM-1 to SM-6, SM-C1 to SM-C4, OQ-1 to OQ-29. Every FR, NFR, BR, OQ and SM reference **inside prd.md** resolves, and every UJ step → FR reference points at the right FR (checked step by step). FRs back-reference their journeys, and each OQ lists what it affects. Three problems would mislead the downstream workflows.

### Findings
- **[medium]** The addendum's cross-references broke in the renumbering (addendum "Email delivery", "US legal topics"). "Customer links go by email (FR-25, FR-35)": in v2, FR-25 is *Delete a Job* and FR-35 is *Cancel an Estimate*. "US legal topics for the client's legal department (NFR-20)": NFR-20 is *Email*, and the legal NFR is NFR-23. Architecture and Legal both read the addendum. *Fix:* change these to "(FR-28, FR-41)" and "(NFR-23)".
- **[medium]** The Glossary's Job cardinality contradicts three FRs (Glossary "Job", FR-26, FR-35, FR-43, §4.6 Notes). The Glossary says a Job has "at most one Estimate, at most one Invoice". But FR-43 says that after a Void "the Job can get a new Invoice", which makes two Invoices. FR-26 puts a copy "started inside a Job" onto that Job, which makes a second Estimate. The §4.6 Notes suggest cancelling and copying for extra work. Architecture can't tell whether the relation is 1:1 or 1:N with a filter. *Fix:* change the Glossary to "at most one Estimate that isn't Cancelled and at most one Invoice that isn't Void". In FR-26, a copy started inside a Job whose Estimate isn't Cancelled goes onto a new Job.
- **[medium]** The delivery slices don't contain what their journeys need (§8.1). Slice 1 claims UJ-1, UJ-2 and UJ-5. But UJ-1 step 1 starts a Trial (FR-5, slice 4), the UJ-1 edge case and UJ-2 steps 3 and climax need Notifications (FR-56, slice 2), and the UJ-5 climax needs the Payments log (FR-55, slice 2) and Profit (FR-58, slice 3). The epics workflow will either pull those FRs forward or ship journeys that don't finish. *Fix:* list FR ranges per slice, and move FR-56 (Estimate responses only) and FR-55 into slice 1, or mark which journey steps a slice defers.

## Shape fit — strong
This is a consumer-style SaaS at the top of a chain, so named-protagonist journeys carry real weight, and v2 has seven of them. Each has persona and context, an entry state and a climax, and most have an edge case. The missing journeys flagged in v1 are now covered: the cash job with no email (UJ-5), scheduling and the calendar (UJ-3), and the Trial, subscription and cancellation (UJ-7). Admin rightly has no journey.

### Findings
- **[low]** Connecting the Payout account still happens off-stage (UJ-4 "Persona and context", FR-50). "Last week he connected his Payout account" skips the gateway's identity checks, which are likely the hardest step for the design target (§2.1, someone around 60). *Fix:* add a two- or three-step sub-path or edge case, for example "the gateway asks for his SSN and bank details, and Frank abandons it and sends the Invoice without Pay online (FR-41)".

## Mechanical notes

**ID continuity and cross-references**
- FR-1 to FR-64 are contiguous and match §0 and §8.1. NFR-1 to 23, BR-1 to 18, UJ-1 to 7, SM-1 to 6, SM-C1 to C4 and OQ-1 to 29 are contiguous with no duplicates.
- Every in-PRD reference resolves. UJ step → FR spot checks all match: UJ-1 (FR-1, 5, 2, 3, 11, 14, 19, 17, 27, 28, 56), UJ-2 (FR-30, 31, 56, 34, 29, 32), UJ-3 (FR-22, 20, 60, 61, 62), UJ-4 (FR-50, 37, 39, 41, 47, 49, 48, 21, 56, 55), UJ-5 (FR-14, 38, 19, 51, 21, 55, 58, 52), UJ-6 (FR-57, 58, 59, 16), UJ-7 (FR-9, 6, 10, 7, 8).
- The "Realises UJ-n" back-links are slightly incomplete: FR-52 (UJ-5 edge case) and FR-16 (UJ-6 resolution) don't name their journeys. Harmless.
- **Addendum:** FR-25 and FR-35 should be FR-28 and FR-41, and NFR-20 should be NFR-23 (see finding). The other addendum references (FR-29, FR-47, FR-48, NFR-10, BR-5, OQ-3, OQ-20, OQ-25, OQ-27) resolve.
- OQ-28 is never referenced inline. NFR-19 and BR-14 cite only OQ-12. *Fix:* add OQ-28 to NFR-19.
- "List #" repeats (6 for OQ-6 and OQ-7, 7 for OQ-3 and OQ-13). That's fine if one list item was split; a footnote would say so.

**Assumptions Index roundtrip** (§0: "Every tag is indexed in §12")
- 95 inline `[ASSUMPTION]` tags. Every inline tag is covered by an index row. The §8.2 rows are covered by the "UJ-2, §8.2" and "FR-47, BR-9" rows.
- One index row has no inline tag: **BR-16** "Budget currency is USD". BR-16 inline says "(currency not stated; USD assumed)" without the tag. *Fix:* add `[ASSUMPTION]` inline.
- The untagged inferences are listed under Scope honesty.

**Glossary drift (low)**
- "paying users" (§1, BR-15) vs "Paying Providers" (SM-1).
- "draft Documents" in lowercase (FR-15, FR-25) vs the status **Draft**.
- "checkout session" and "open checkout" (FR-42, FR-47, FR-48, FR-63) are architecture-relevant but undefined.
- "Payments log", "Profit overview" and "Calendar" are used as proper nouns but have no Glossary entries.
- The superseded-link text drifts: FR-29 "This document was updated…", UJ-2 "This estimate was updated…", FR-42 "This invoice was updated". Pick per-type text in FR-29.
- Glossary "Profit" lacks "net of refunds", which FR-53 and FR-58 apply.
- FR-41 "at least the gateway's minimum" vs BR-13 "above the gateway's minimum".

**Consistency notes**
- FR-63 keeps a blocked Provider's links showing the Document read-only, while NFR-12 stops Photos loading "when … blocked". This is probably intended, but neither text says so.

**Sections:** everything a chain-top consumer PRD needs is present, including the counter-metrics, typed OQs and the Assumptions Index.

## Previous critical/high findings: resolved / partly / open

| Previous finding (v1) | Status | Where it's addressed in v2 / what remains |
|---|---|---|
| Rubric **high**: cash/check forced through online payment | **Resolved** | FR-51 (Draft or Sent → Paid, no email, no Payout account), FR-41 sends without Pay online, UJ-5 cash journey, §6.2 Draft → Paid |
| Rubric **high**: document lifecycle stops at happy path | **Resolved** (residuals are new mediums) | FR-33, FR-35, FR-36, FR-42, FR-43, FR-45, FR-52, FR-15, FR-25, §6.2. Residuals: FR-52 Job revert, FR-43 checkout |
| Adversarial **C-1**: 99% cash case needs email + Stripe | **Resolved** | FR-51, FR-41, FR-50, UJ-5 |
| Adversarial **C-2**: double payment | **Resolved** | FR-47 (one checkout per Version), FR-48 (cancel open checkouts, "Paid on"), FR-54 (duplicate flag) |
| Adversarial **H-1**: Sent Invoice editable | **Mostly resolved** | FR-42 Edit → Draft and cancels checkout, FR-48 matches the paid session. FR-43 Void doesn't cancel checkouts (new medium) |
| Adversarial **H-2**: no refunds, chargebacks, ACH, undo | **Mostly resolved** | FR-52, FR-53, FR-47 cards only. The Job and link effects of an undo are unspecified (new medium) |
| Adversarial **H-3**: no cancel or withdraw for Estimates and Jobs | **Resolved** | FR-33, FR-35, FR-20 Cancelled, FR-59 unbilled costs |
| Adversarial **H-4**: async bounces, no resend | **Resolved** | FR-28, FR-56, NFR-20, UJ-1 edge case |
| Adversarial **H-5**: no versioning, false e-sign claim | **Resolved** | FR-29, Glossary "Version", addendum "Electronic acceptance" |
| Adversarial **H-6**: Profit overview untestable | **Mostly resolved** | FR-59, FR-20 completion date, UJ-6 worked numbers. The case of a Completed Job with no Invoice is ambiguous (new medium) |
| Adversarial **H-7**: delete rules conflict | **Resolved** | FR-15, FR-25, FR-36, FR-45, FR-46, FR-9 |
| Adversarial **H-8**: Photo and metadata leak | **Resolved** | NFR-12. Link expiry is still "Later" (OQ-18), as the adversary warned |
| Adversarial **H-9**: Invoice bypasses Estimate, duplicate Jobs | **Mostly resolved** | FR-19 prompt, FR-37 link lock, FR-38 Sent block, §4.6 Notes. The Glossary cardinality contradiction and the FR-19/FR-38 conflict remain (new medium and low) |
| Adversarial **H-10**: blocking strands Customers | **Resolved** | FR-63, FR-64 |

The v1 rubric's medium findings are also resolved: OQ owners and types, e-sign evidence, the Subscription lifecycle (except renewal notices), tax arithmetic, bounces, notifications, the Profit periods, Invoice numbers, the thesis metric and churn counter-metric, the MVP order, and the context lines in UJ-3, UJ-4 and UJ-6. The "active Estimate" finding is partly resolved: the word is gone, but the cardinality contradiction moved to FR-26 and FR-43.
