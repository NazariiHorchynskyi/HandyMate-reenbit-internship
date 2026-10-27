# Validation Report — Solo Service Provider App (PRD v2)

- **PRD:** `_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md` (+ `addendum.md`)
- **Rubric:** `.claude/skills/bmad-prd/assets/prd-validation-checklist.md`
- **Run at:** 2026-10-27T16:23:04+02:00
- **Grade:** Excellent (all dimensions strong or adequate; 0 critical, 0 high)

## Overall verdict
Version 2 fixes what mattered. The cash and check path now works without email or a Payout account (FR-51, UJ-5). The document lifecycle is complete (withdraw, cancel, edit-to-Draft, void, undo, refunds, duplicate payment). Sent Versions are immutable, so the addendum's e-sign claim is now true. Profit has a defined formula and period rule, and SM-5 tests the thesis directly. Every critical and high finding from the last round is resolved or reduced to a narrower medium gap. What's still at risk is mostly at the edges of the new rules: the addendum's cross-references broke in the renumbering, the Glossary's "at most one Estimate / one Invoice per Job" now contradicts FR-26 and FR-43, the Profit overview can count a Completed Job with no Invoice twice, and SM-1 would count Trial users who subscribed early, though BR-15 says Trial users don't count. None of these blocks UX or architecture from starting. All should be fixed before the epics workflow reads the PRD.

The adversarial review (`review-adversarial-general.md`) was run against **v1** and was not re-run on v2. Its 2 critical and 10 high findings are all resolved or mostly resolved in v2. Three of its residuals came back as new medium findings in this round: FR-43 Void doesn't cancel checkouts, FR-52 undo has no effect on the Job, and the Profit overview double-counts. The grade reflects the v2 rubric pass only. A fresh adversarial pass on v2 would be a useful check before the epics workflow.

## Dimension verdicts
- Decision-readiness — strong
- Substance over theater — strong
- Strategic coherence — adequate
- Done-ness clarity — adequate
- Scope honesty — strong
- Downstream usability — adequate
- Shape fit — strong

## Findings by severity

*The severity lists below contain the open v2 findings from `review-rubric-v2.md`. The adversarial v1 findings and their v2 status are listed separately after them.*

### Critical (0)
None.

### High (0)
None.

### Medium (8)

**[Strategic coherence]** — The delivery order puts online payment ahead of the thesis (§8.1 slices 2–3, BR-7, §1)
Slice 2 is "Getting paid online" and slice 3 is "The thesis", but BR-7 says 99.9% of target jobs are paid in cash or by check, and §1 says Profit is what we're betting on. The PRD gives no reason for the order.
Fix: swap slices 2 and 3, or add one line explaining why online payment must come first, for example gateway approval lead time.

**[Strategic coherence]** — SM-1 counts Trial users who subscribed early (§9 SM-1, FR-6, §6.2 Subscription, BR-15)
A Provider who subscribes during the Trial moves to Active immediately but isn't charged until the Trial ends, so SM-1 counts them as paying. This contradicts BR-15's "Trial users don't count", and SM-1 is the one number the client judges the product by.
Fix: count "Active or Past due with at least one successful Subscription charge", or keep subscribed-in-Trial accounts in Trialing until the first charge.

**[Done-ness clarity]** — The Profit overview can count a Completed Job with no Invoice twice (FR-59 bullets 1 and 3, FR-58)
A Completed Job without an Invoice is in bullet 1 (all its Expenses) and also in "Costs on unbilled Jobs" (Jobs that "have no Invoice"). Its contribution to the Profit total is also undefined, because FR-58 shows "Costs so far" for it instead of Profit.
Fix: restrict bullet 3 to Jobs not counted in bullet 1; count a Completed Job with no Invoice as $0 invoiced and negative Profit; add it to the worked example.

**[Done-ness clarity]** — Undoing a manual Payment doesn't say what happens to the Job or the link (FR-52, FR-21, §6.2 Job, UJ-5 edge case)
The Invoice returns to its previous status, but the Job FR-21 auto-completed stays Completed, so FR-59 counts it as Expected revenue. It's also undefined whether the link offers payment again if the Invoice returns to Sent.
Fix: in FR-52, if FR-21 completed the Job, it reverts and the completion date is cleared; if the Invoice returns to Sent, the link offers payment again with a new checkout session.

**[Done-ness clarity]** — Voiding an Invoice leaves the checkout open (FR-43, FR-48, FR-54, §6.2 Invoice)
FR-42 cancels open checkouts and FR-43 doesn't. A payment on a Void Invoice would make it Paid through FR-48, a transition §6.2 doesn't allow, and FR-54 covers only payments on Invoices that are already Paid.
Fix: add "any open checkout is cancelled" to FR-43, and extend FR-54 to Void Invoices (log, flag, notify, stay Void).

**[Downstream usability]** — The addendum's cross-references broke in the renumbering (addendum "Email delivery", "US legal topics")
"(FR-25, FR-35)" now points to *Delete a Job* and *Cancel an Estimate*; "(NFR-20)" points to *Email*, and the legal NFR is NFR-23.
Fix: "(FR-28, FR-41)" and "(NFR-23)".

**[Downstream usability]** — The Glossary's Job cardinality contradicts three FRs (Glossary "Job", FR-26, FR-35, FR-43, §4.6 Notes)
The Glossary says "at most one Estimate, at most one Invoice", but FR-43 allows a new Invoice after a Void and FR-26 puts a copy started inside a Job onto that Job. Architecture can't tell whether the relation is 1:1 or 1:N.
Fix: in the Glossary, "at most one Estimate that isn't Cancelled and one Invoice that isn't Void"; in FR-26, a copy goes onto a new Job when the current Job's Estimate isn't Cancelled.

**[Downstream usability]** — The delivery slices don't contain what their journeys need (§8.1)
Slice 1 claims UJ-1, UJ-2 and UJ-5, but they need FR-5 (slice 4), FR-56 (slice 2), FR-55 (slice 2) and FR-58 (slice 3).
Fix: list FR ranges per slice, and move FR-56 (Estimate responses) and FR-55 into slice 1, or mark which journey steps a slice defers.

### Low (9)

**[Decision-readiness]** — Only one [NOTE FOR PM] (§8.1, FR-9 / OQ-12)
The sequencing-versus-thesis tension and the Read-only cash-recording tension have no flag.
Fix: add [NOTE FOR PM] at §8.1 and at FR-9.

**[Substance over theater]** — FR-44 is a pointer, not a requirement (§4.7)
"Tax works as on Estimates (FR-27)" adds no testable behaviour.
Fix: keep the frozen ID and mark it "(see FR-27, no separate stories)".

**[Done-ness clarity]** — The Subscription table names a state it doesn't define (§6.2 Subscription, FR-5, FR-7)
Active → "Cancelled at end of period" names a state that isn't a row, there's no cancel-pending state, and "day 15" conflicts with FR-5's 14 × 24 h.
Fix: "→ Expired at end of period (after FR-7 cancel)", add a cancellation-pending flag, and use "at Trial end (FR-5)".

**[Done-ness clarity]** — The FR-19 prompt can offer a Job that FR-38 then refuses (FR-19, FR-38)
The prompt can offer a Job with a Sent Estimate, where FR-38 forbids an Invoice.
Fix: in FR-19, exclude Jobs with a Sent Estimate when creating an Invoice.

**[Done-ness clarity]** — UJ-3 gives an impossible time window (UJ-3 step 1)
"8:00–12:00 AM" ends at midnight, before it starts (FR-22, NFR-6).
Fix: "8:00 AM–12:00 PM".

**[Done-ness clarity]** — "Create invoice" is in a different place in the journey and the FR (UJ-4 step 2, FR-37, NFR-17)
The journey uses "on the Job" and the FR says "from an Approved Estimate", and the 3-tap count depends on which.
Fix: in FR-37, offer the action on both the Job screen and the Approved Estimate.

**[Scope honesty]** — A few new inferences have no tag (FR-20, FR-24, FR-26, FR-37, FR-48, FR-61)
Completion-date rule, default list filter, copy rules, link text, checkout cancellation, greyed Visits.
Fix: tag [ASSUMPTION] and index them in §12.

**[Scope honesty]** — Renewal notices are neither required nor excluded (addendum "Auto-renewing subscriptions", FR-7, FR-8)
California requires renewal notices.
Fix: add a "Not in v1, pending Legal (NFR-23)" line to §8.2, or a bullet to FR-6.

**[Shape fit]** — Connecting the Payout account still happens off-stage (UJ-4 "Persona and context", FR-50)
The gateway's identity checks are likely the hardest step for the design target.
Fix: add a short sub-path or edge case where Frank abandons the identity checks and sends the Invoice without Pay online (FR-41).

## Previous critical/high findings: resolved / partly / open

| Previous finding (v1) | Status | v2 location / residual |
|---|---|---|
| Rubric high: cash/check forced through online payment | Resolved | FR-51, FR-41, UJ-5, §6.2 Draft → Paid |
| Rubric high: document lifecycle stops at happy path | Resolved (residuals now medium) | FR-33, 35, 36, 42, 43, 45, 52, 15, 25; residual FR-52, FR-43 |
| Adversarial C-1: cash needs email + Stripe | Resolved | FR-51, FR-41, FR-50, UJ-5 |
| Adversarial C-2: double payment | Resolved | FR-47, FR-48, FR-54 |
| Adversarial H-1: Sent Invoice editable | Mostly resolved | FR-42, FR-43, FR-48; residual: Void doesn't cancel checkouts |
| Adversarial H-2: refunds, chargebacks, undo | Mostly resolved | FR-52, FR-53, FR-47 cards only; residual: undo has no effect on Job or link |
| Adversarial H-3: no cancel or withdraw | Resolved | FR-33, FR-35, FR-20, FR-59 |
| Adversarial H-4: async bounce, no resend | Resolved | FR-28, FR-56, NFR-20 |
| Adversarial H-5: no versioning / e-sign claim | Resolved | FR-29, Glossary "Version", addendum |
| Adversarial H-6: Profit overview untestable | Mostly resolved | FR-59, FR-20, UJ-6; residual: double count |
| Adversarial H-7: delete rules conflict | Resolved | FR-15, FR-25, FR-36, FR-45, FR-46, FR-9 |
| Adversarial H-8: Photo leak | Resolved | NFR-12 (link expiry still Later, OQ-18) |
| Adversarial H-9: Invoice bypasses Estimate, duplicate Jobs | Mostly resolved | FR-19, FR-37, FR-38; residual: Glossary cardinality, FR-19/FR-38 conflict |
| Adversarial H-10: blocking strands Customers | Resolved | FR-63, FR-64 |

**Adversarial v1 mediums and lows:** M-2, M-3, M-4, M-6, M-7, M-10 and M-11 are resolved. M-5 is resolved, though its double-count is a new v2 medium. M-1 is mostly resolved; recording cash in Read-only mode was deliberately not adopted and is raised as OQ-12. M-8 is mostly resolved; deleting an Address used by a future Visit is still undefined. M-9 is partly resolved: FR-7 adds in-app cancellation, and deletion and anonymisation are deferred to OQ-28. L-1 to L-6 are resolved.

## Mechanical notes
- IDs are contiguous and unique: FR-1–64, NFR-1–23, BR-1–18, UJ-1–7, SM-1–6, SM-C1–C4, OQ-1–29.
- All in-PRD references resolve. Every UJ step → FR reference is correct. FR-52 and FR-16 don't back-link to UJ-5 and UJ-6.
- Addendum: FR-25 and FR-35 should be FR-28 and FR-41; NFR-20 should be NFR-23.
- OQ-28 is never referenced inline. Add it to NFR-19 and BR-14.
- OQ "List #" repeats (6 for OQ-6 and OQ-7, 7 for OQ-3 and OQ-13). A footnote would say whether one list item was split.
- Assumptions Index: 95 inline tags, all indexed. One index row has no inline tag: BR-16 "USD assumed".
- Glossary drift: "paying users" vs "Paying Providers"; "draft Documents" vs Draft; "checkout session" undefined; "Payments log", "Profit overview" and "Calendar" have no Glossary entries; the superseded-link text differs across FR-29, UJ-2 and FR-42; Glossary "Profit" lacks "net of refunds"; FR-41 "at least" vs BR-13 "above" the gateway minimum.
- FR-63 (blocked links still show the Document) vs NFR-12 (Photos stop loading when blocked). Probably intended; state it.
- All required sections for a chain-top consumer PRD are present.

## Reviewer files
- `review-rubric-v2.md` (primary, v2)
- `review-rubric.md` (v1, superseded)
- `review-adversarial-general.md` (v1; not re-run on v2)
