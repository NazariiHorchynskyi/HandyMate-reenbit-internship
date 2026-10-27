---
title: 'Reconciliation: PRD vs discovery documents (27-10-26)'
created: '2026-10-27'
prd: 'prd.md, addendum.md (this folder)'
inputs:
  - 'docs/discovery/27-10-26/product-brief.md (Brief)'
  - 'docs/discovery/27-10-26/app-requirements-structured.md (Struct)'
  - 'docs/discovery/27-10-26/app-requirements-summary.md (Summary, S:n = line)'
  - 'docs/discovery/27-10-26/open-questions.md (List #n)'
---

# Reconciliation: PRD vs discovery documents

The PRD was not edited. Each finding gives the PRD location, the input and its location, the gap, and a suggested fix.

**Totals: 28 findings.** 16 are dropped, contradicted or weakened requirements (A), 8 are missing open questions (B) and 4 are feature-status contradictions (C). By severity: 4 High, 13 Medium and 11 Low.

**Overall:** the PRD is faithful to the inputs on the core flow. All 13 questions in open-questions.md are in PRD §11. The gaps are mostly in three places:
- open questions from the "before the build" tier of the structured doc's §12 that were dropped;
- a few places where the PRD settles something the inputs left open without tagging it `[ASSUMPTION]`;
- context that was demoted to the addendum or left out (maintainability, the nationwide market, "as easy as texting").

---

## A. Requirements, rules, scope items and risks that the PRD drops, contradicts or weakens

### A1. Maintainability requirement demoted to "not a requirement" (High)
- **PRD:** addendum, "Lessons the client shared" (the addendum's header says "None of it is a requirement"). The PRD's §5 NFR table has no maintainability item.
- **Input:** Struct §6 NFR-11 says: "Maintainability: plan the architecture from the start. The client criticises competitors that grew from a simple MVP into messy enterprise products" (T 1:24:42).
- **Gap:** the client stated this as a non-functional requirement, and the structured doc lists it as one. The PRD moves it to non-binding context, so architecture can ignore it.
- **Fix:** add NFR-21 (Maintainability) with T 1:24:42, for example: "The architecture is designed up front for planned growth of features; v1 stays single-user (addendum)." Keep the addendum note as background.

### A2. Nationwide US market missing (Medium)
- **PRD:** §1 Vision, §5 (NFR-5 and NFR-6) and §6.1 say nothing about the market. NFR-6 mentions a per-Provider time zone, but not why one is needed.
- **Input:** Struct NFR-07 says "the whole USA, not tied to any state. Advertising is planned nationwide" (T 13:20). The Brief's "Success measure and constraints" says "Market: the whole USA, with nationwide advertising". Summary line 14 says the same.
- **Gap:** this constraint drives multi-time-zone support, state-by-state tax differences (OQ-21) and state-law exposure (risk 5). Without it, someone could plan a single-state launch.
- **Fix:** add a market line to §1 or as NFR-0, "USA nationwide, not tied to any state (T 13:20)". Cross-reference it from NFR-6, OQ-21 and risk 5.

### A3. "As easy as texting" feel dropped (Medium)
- **PRD:** §1 Vision, NFR-16 and risk 3 ("Email only").
- **Input:** Brief risk 3 says "Email only vs 'as easy as texting'. The original brief describes a deal that lives in text messages." Struct C-02 says the brief requires that it "feel 'as easy as texting'".
- **Gap:** this is the client's original qualitative bar for how the product should feel. The PRD keeps only the email-delivery side of it. The tone and feel target is gone from Vision and Usability, and risk 3 doesn't mention the conflict with texting.
- **Fix:** add a design principle to §1 or NFR-16: "Each Customer interaction should feel as easy as replying to a text: one link, one tap, no login (client brief)". Restate risk 3 as the conflict between that bar and email-only delivery.

### A4. "Narrower differentiator" risk dropped (Medium)
- **PRD:** §10 Risks lists 5 risks. §1 says "We win on profit per job plus simplicity", and §8.2 has a `[NOTE FOR PM]`.
- **Input:** Brief risk 4 says "Our differentiator is narrower than the research suggested… What's left… is profit per job, simplicity, and jobs plus a calendar at a low price. Competitors already offer jobs and calendars, though at a higher price."
- **Gap:** the risk that competitors already cover jobs and calendars is dropped from §10. "At a low price" is also missing from the PRD's thesis, so the competitive case doesn't connect to the unresolved price (risk 4 and OQ-6).
- **Fix:** add risk 6, "Differentiator is narrow: competitors already offer jobs and calendars; our edge is profit per job, simplicity and low price". Add "low price" to the §1 thesis and link it to OQ-6.

### A5. No way to edit or delete a Job (Medium)
- **PRD:** FR-16 (create a Job), FR-18 (status only) and FR-13 (a Customer can't be deleted while a Job is linked).
- **Input:** Struct FR-22 says "Let the provider create, view, edit and delete jobs".
- **Gap:** the PRD has no FR to edit a Job's title or details or to delete a Job. Together with FR-13, this means a Customer who ever had a Job can never be deleted. A Job created by mistake, for example by FR-17's automatic creation, can't be removed.
- **Fix:** extend FR-16 with "edit title and details; delete a Job that has no Sent or Paid documents `[ASSUMPTION]`", or add a new FR.

### A6. Copying from the Invoice list dropped (Low)
- **PRD:** FR-38 (Invoice list).
- **Input:** Struct FR-15 says "List estimates and invoices with amount and date. A new document can be copied from the list" (T 44:08).
- **Gap:** the PRD allows copying Estimates only (FR-30), not Invoices. That matters for repeat jobs invoiced without an Estimate (FR-32, OQ-4, OQ-10).
- **Fix:** add "copy any Invoice" to FR-38, or note that it was deliberately excluded and cite the reason.

### A7. Payer vs recipient of the work dropped (Medium)
- **PRD:** Glossary "Customer" and "Customer card", FR-9, and FR-25/FR-35 (who receives the email).
- **Input:** Struct US-07 says "The person who receives the work may differ from the person who pays" (T 24:37, T 1:10:10). Struct OQ-18 asks: "a separate contact person and payer? Business customers' PO number or billing address?" The Brief's secondary actor includes a property manager.
- **Gap:** the PRD models one email per Customer and gives no way to send the Invoice to a payer who isn't the on-site contact. This directly affects the property-manager case. The question isn't in §11 either (see B-table).
- **Fix:** add an OQ: "Separate contact and payer per Customer, or per Job? PO number or billing address for business Customers?" Until it's answered, record an `[ASSUMPTION]` in FR-9 that there is one email per Customer card.

### A8. Gateway fee pass-through hardened into a rule (Medium)
- **PRD:** BR-5 says fees are "paid by the Provider, at the gateway's standard rates". The addendum says "Surcharging: not in scope (BR-5)".
- **Input:** Struct BR-03 says "Whether the fee can be passed to the customer depends on the gateway" (T 1:08:25, T 1:09:19). Struct OQ-30 asks "Can providers pass the card fee to the customer? Some states ban surcharges."
- **Gap:** the client left pass-through open and dependent on the gateway. The PRD drops T 1:08:25 and treats "no surcharging" as decided, and OQ-30 is missing from §11.
- **Fix:** restore the "depends on the gateway" nuance in BR-5 with T 1:08:25. Add an OQ about fee pass-through and state surcharge bans, owned by legal (NFR-20). In the addendum, change "not in scope" to "not decided".

### A9. Partial payments closed without a source (Medium)
- **PRD:** FR-39 says "Partial payments are not supported (T 48:16)". §8.2 says "Deposits, partial payments, discounts | Rejected".
- **Input:** Brief, Rejected list: deposits and discounts only, not partial payments. Struct OQ-16 asks "What happens with failed payments, refunds and partial payments?" as an open question. T 48:16 is about deposits and paying on completion.
- **Gap:** the PRD presents its own decision as the client's rejection and cites a timestamp that doesn't cover it.
- **Fix:** tag FR-39's bullet `[ASSUMPTION]`, move partial payments out of the §8.2 "Rejected" row (or say "Not supported, assumed"), and link it to the new failed-payments and refunds OQ (B1).

### A10. Tax on Estimates stated as fact (Medium)
- **PRD:** FR-24 says an Estimate "also has one tax percentage set by the Provider (T 43:17)". BR-11 says "One percentage per document".
- **Input:** Struct FR-18 puts tax under Invoices. Struct OQ-13 asks "one rate per invoice or per line? Does it appear on estimates? Is there a default in settings?" and is a "Must answer before the UX spec" question. List #8 asks about one rate per provider.
- **Gap:** "tax on Estimates" and "per document" are assumptions without the `[ASSUMPTION]` tag. Whether there's a default tax rate in settings isn't addressed at all. PRD OQ-21 covers only the labor vs materials question.
- **Fix:** tag FR-24's tax clause and BR-11 `[ASSUMPTION — OQ-21]`. Add to OQ-21 "on Estimates too? default rate in settings?" and raise its priority (see B6).

### A11. Approval evidence and Estimate versions: addendum claim not backed by the PRD (High)
- **PRD:** addendum, "Electronic acceptance" ("Our Estimate status history supports this"). FR-29 edits the Rejected Estimate in place. FR-25 records only the time sent. The §8.2 `[NOTE FOR PM]` puts version history out of scope.
- **Input:** Struct OQ-04 asks "Are earlier versions of a revised estimate kept?" Struct BR-10 says "no legal claim" for approval. Brief risk 4 says version history was the research's main opportunity.
- **Gap:**
  - No FR records the approval or rejection timestamp, the version approved, or a status history. The addendum's ESIGN/UETA argument depends on these being kept.
  - FR-29 overwrites the content the Customer rejected.
  - PRD OQ-4 drops the "versions kept?" sub-question. Struct BR-10's "no legal claim" isn't mentioned either.
- **Fix:** either add an FR, "Record each Customer response with timestamp and an immutable snapshot of the Estimate version shown", or remove the addendum's claim. Add "Are earlier versions kept?" back into OQ-4.

### A12. "No automatic reminders" stated without a source; unpaid-invoice reminders not asked (Low)
- **PRD:** UJ-2 edge case says "there are no automatic reminders in v1".
- **Input:** Struct OQ-31 asks "Should unpaid invoices get reminders?" (meeting-script question F5, which the client didn't answer). The Brief defers only "Reminders to book the next service".
- **Gap:** "No reminders for unanswered Estimates or unpaid Invoices" is the PRD's own decision, not the client's. The deferred re-service reminders are a different feature.
- **Fix:** tag the UJ-2 sentence `[ASSUMPTION]` and add an OQ for reminders on Estimates and unpaid Invoices. SM-C3 already guards against too many emails.

### A13. No requirement to notify the Provider of a Payment (Medium)
- **PRD:** FR-28 covers approve and reject only. OQ-13 mentions "approval, rejection and payment". In UJ-4, Frank learns about the payment only from the Payments log.
- **Input:** List #7 asks "How should the provider be notified about approval, rejection and payment?" Brief pain: "Getting paid needs an in-person meeting".
- **Gap:** OQ-13 asks about payment notification but no FR exists for it, so it can't be designed or tested.
- **Fix:** add an FR, "Provider is notified when an Invoice is paid online (channel per OQ-13)" `[ASSUMPTION]`, or state explicitly in FR-28 that payment notification is out of scope.

### A14. Personas and trade focus differ from the inputs (Low)
- **PRD:** §1 trade list and UJ-1 to UJ-6 (all HVAC, "Frank").
- **Input:** Struct US-02 says "The main focus is handymen and outdoor work (gardeners, tree trimming, clearing land)… The client doesn't know which group will adopt it first". The Brief's trades include tree trimming, land clearing and electrical.
- **Gap:** every journey uses an HVAC technician, though the client's stated main focus is handymen and outdoor work. The PRD also drops "unknown which trade adopts first", which affects risk 1.
- **Fix:** add at least one non-HVAC variant, for example a gardener in UJ-5 or a handyman in UJ-1. Restore the full trade list and the "first adopters unknown" note in §1 or risk 1.

### A15. Smaller pieces of context dropped (Low)
- **PRD:** §1, §5 and §9.
- **Input:**
  - Struct NFR-02 / Summary line 25: "Testing starts with mobile screens."
  - Struct BG-08: "after reaching the goal, collect feedback and decide whether to continue".
  - Struct CON-06 / Brief: "Contacts: the client and their operations assistant" (T 1:00:00).
  - Struct US-03 / Brief: "too many regular customers for a phone book, too little income for a CRM" (T 1:19:13).
- **Gap:** none of these is a requirement on its own, but together they tell QA, stakeholders and design where the product sits in the market and what happens after SM-1.
- **Fix:** add "mobile screens first" to NFR-1 for QA. Add the decision point after SM-1 and the approvers (operations assistant) to §9 or §0. Add the phone-book vs CRM line to §2.

### A16. The customer's "what did I pay in March" pain dropped (Low)
- **PRD:** §7 "Not a customer portal".
- **Input:** Struct C-03, from the client brief: "if I want to check what I paid for in March, I'm scrolling through messages". It's left as an open contradiction with "Customers keep their own receipts" (T 1:17:54).
- **Gap:** the PRD resolves it silently by relying on gateway receipts. Struct C-03 asks whether that is enough.
- **Fix:** add one line to §7 or risk 3: "Gateway receipts are assumed to answer the customer's payment-history need (C-03)". Optionally add a Low OQ.

---

## B. Open questions not represented in PRD §11

**Coverage:** all 13 questions in open-questions.md are in §11. Of the structured doc's 37 (OQ-01 to OQ-37), 22 are fully covered, 6 are partly covered and 9 are missing.

| Struct OQ | PRD | Status |
|---|---|---|
| 01, 02, 03, 05, 06, 08, 09, 10, 11, 14, 15, 17, 21, 22, 23, 24, 25, 28, 33, 34 | OQ-1, 2, 3, 5, 5, 4, 9, 13, 8, 14, 22, 15, 11, 17, 23, 23, 16, 20, 23, 19 | Covered |
| 19 (private notes) | FR-11 `[ASSUMPTION]`, §12 | Covered through the assumptions index; acceptable |
| 12 (subscription; day 15) | OQ-6, OQ-7, FR-5, FR-7 | Covered, except "how it's paid" (see B8) |
| 04 | OQ-4 | Partial: "earlier versions kept?" dropped (A11) |
| 07 | OQ-10 | Partial: repeat **billing** narrowed to repeating Visits (B5) |
| 13 | OQ-21 | Partial: "on estimates?" and "default in settings?" dropped (A10) |
| 18 | OQ-3 | Partial: email only; contact vs payer and PO number dropped (A7) |
| 20 | OQ-12 | Partial: account and data deletion dropped (B3) |
| 26 | OQ-18 | Partial: "rules for protecting customer data" dropped (B7) |
| 16 | — | **Missing** (B1) |
| 27 | — (NFR-12 assumption only) | **Missing** as an OQ (B7) |
| 29 | — (risk 5 only) | **Missing** (B4) |
| 30 | — | **Missing** (A8) |
| 31 | — | **Missing** (A12) |
| 32 | — | **Missing** (B2) |
| 35, 36, 37 | — | **Missing**, low impact (B8) |

### B1. Failed payments and refunds (Struct OQ-16) (High)
- **PRD:** FR-36, §6.2 Invoice transitions, FR-20, FR-42 and FR-46.
- **Input:** Struct OQ-16 ("before the build"): "What happens with failed payments, refunds and partial payments?" It also appears in the meeting script's written follow-up.
- **Gap:** the PRD's Invoice states are one-way: Paid is final and locked, and the Job is auto-Completed. A refund or chargeback after Paid has no state, so the Payments log and Profit stay wrong, and the Job stays Completed. This also ties to the chargeback part of OQ-8.
- **Fix:** add an OQ (Blocking for architecture): "Failed payment, refund and chargeback handling: Invoice status, Payments log entry, effect on Profit and the Job status".

### B2. Markup on parts and cost vs selling price (Struct OQ-32) (High)
- **PRD:** FR-14 (one default unit price), FR-45 to FR-47 and the glossary entry for "Profit".
- **Input:** Struct OQ-32: "Do providers add a markup on parts, and should the catalogue store cost and selling price separately? This matters for profit."
- **Gap:** this goes to the thesis feature. If Providers mark up parts, Profit depends on entering the part's cost separately as an Expense, which risks double entry or missed costs. The question isn't in §11.
- **Fix:** add an OQ (Blocking, next to OQ-5): "Markup on parts: store a cost price on Catalog items so Expenses are filled in automatically, or log Expenses by hand only?"

### B3. Account and data deletion (Struct OQ-20) (Medium)
- **PRD:** OQ-12, NFR-18 and §7 ("Not a data-export tool").
- **Input:** Struct OQ-20: "Can a provider delete their account and data? (Privacy laws.)" The addendum's privacy row names state privacy laws.
- **Gap:** OQ-12 covers retention only. Deletion requests under state privacy laws such as CCPA may be required, and they conflict with the client's preference for "never delete" (BR-12).
- **Fix:** add the deletion sub-question to OQ-12 and raise its priority to "Shapes scope", with legal as owner (NFR-20).

### B4. License numbers in states that require them (Struct OQ-29 and C-09) (Medium)
- **PRD:** FR-3 out-of-scope note, §8.2 "License number | Rejected", risk 5 and the addendum's legal table.
- **Input:** Struct OQ-29 and C-09: "Can the client's legal department confirm it's acceptable to leave it out, or should there be an optional field?"
- **Gap:** the PRD notes the risk but has no question in §11. As a result, nobody is asked to decide on an optional field, which would be a cheap way to reduce the risk.
- **Fix:** add an OQ for legal: "Leave out the license number entirely, or offer an optional field on the Company profile?" Link it to FR-3.

### B5. Repeat billing narrowed to repeating Visits (Struct OQ-07, Brief question 6) (Medium)
- **PRD:** OQ-10 asks only "Are repeating Visits needed…?"
- **Input:** Struct OQ-07: "Is repeat billing needed, or is each visit a new estimate or invoice?" Brief question 6: "Is repeat billing needed for regular lawn, pool and cleaning customers?" List #9 asks about recurring visits.
- **Gap:** both the Brief and the structured doc frame this as a billing question that affects the Job model (one Invoice per Job) and Invoice creation. The PRD keeps only the calendar side.
- **Fix:** widen OQ-10 to "repeating Visits **and/or** repeat Invoices (a new Job per occurrence?)". Add FR-32 and the Glossary "Job" to "Affects".

### B6. Priority downgrades compared with the inputs (Low/Medium)
- **PRD:** §11 marks OQ-10 and OQ-21 "Shapes scope".
- **Input:** Struct OQ-07 (repeating work) and OQ-13 (tax) are in "Must answer before the UX spec". Brief question 6 is in "Questions to settle before the UX spec and architecture".
- **Gap:** the PRD lowers both without explaining why. The tax answer changes the totals calculation on every document, and repeat work changes the Job model.
- **Fix:** mark OQ-10 and OQ-21 **Blocking**, or add a one-line reason for the lower priority.

### B7. Data-protection rules and performance expectations (Struct OQ-26, OQ-27) (Low)
- **PRD:** OQ-18 asks only about link expiry. NFR-12 is an `[ASSUMPTION]` with no OQ.
- **Input:** Struct OQ-26 asks for "Any rules for protecting customer data?" Struct OQ-27 asks for "Performance expectations on a mobile network."
- **Fix:** add "and any data-protection rules" to OQ-18. Link NFR-12 to a new performance OQ, or to OQ-19 by widening it to "uptime and performance".

### B8. Questions with little impact on the PRD (Struct OQ-35, OQ-36, OQ-37; OQ-12 "how it's paid") (Low)
- **Input:**
  - OQ-35: how many target operators exist, and has the client done their own competitor research?
  - OQ-36: who approves the MVP for release, and is there a preferred launch window?
  - OQ-37: company size in the brief vs on the call.
  - OQ-12: how the subscription is paid.
- **Gap:** OQ-35 bears on whether SM-1 (1,500 paying users) is realistic and on risk 1. OQ-36 bears on BR-15. OQ-37 is safe to drop. "How it's paid" is mostly covered by the addendum's gateway subscription billing.
- **Fix:** add OQ-35 (market size) and OQ-36 (release approver) as "Later". Leave out OQ-37.

---

## C. Contradictions with the Brief's feature statuses

### C1. PWA: Deferred in the Brief, "Optional" in the PRD (Medium)
- **PRD:** NFR-2 says "Installing as a PWA is optional and up to the developers". §8.2 says "Installable app (PWA) | Optional".
- **Input:** the Brief's MVP features table lists "Installable app (PWA) | **Deferred**" and counts it among the 7 deferred items. Struct §8 puts it under "Later (backlog)". The Summary, line 25, says "optional and up to the developers".
- **Gap:** the inputs disagree with each other, and the PRD follows the Summary over the Brief. Whether developers may build it in v1 (Optional) or not (Deferred) changes the sprint scope.
- **Fix:** pick one status and align the Brief or the PRD. If the PRD keeps "Optional", note that it differs from the Brief on purpose.

### C2. Partial payments marked "Rejected" though the Brief doesn't reject them
- See **A9**. It's counted there, not here.

### C3. Automatic Job completion: "can" became "must" (Low)
- **PRD:** FR-20 says "the Job changes to Completed automatically". §6.2 says "any → Completed (System)".
- **Input:** the Brief (Confirmed) says "Completed **can** be set automatically when the invoice is paid". Struct FR-25 and BR-13 say the same.
- **Gap:** the PRD makes it mandatory. Because FR-37 marks cash and check payments Paid, recording cash also auto-completes the Job, which OQ-1 hasn't settled.
- **Fix:** keep the auto-complete but tag it `[ASSUMPTION — OQ-1]` for manual Payments, or make it a confirmable prompt.

### C4. Special accessibility features: out of scope in the Brief, added in NFR-17 (Low)
- **PRD:** NFR-17 asks for 200% zoom, the phone's large-text setting and 44 × 44 px tap targets.
- **Input:** the Brief's "Out of scope" includes "Special accessibility features beyond keeping the app simple" (T 1:21:49). Struct NFR-05 says the team suggested **only** checking larger font sizes.
- **Gap:** the PRD goes beyond the team's own suggestion. It's tagged `[ASSUMPTION]`, but it reads as scope the client ruled out.
- **Fix:** present NFR-17 as part of "simple for a 60-year-old" (NFR-16) rather than as accessibility features, and list the 200% zoom and tap-target items in §12 as additions needing client confirmation.

### C5. §8.2 out-of-scope table is incomplete; license verification status differs between inputs (Low)
- **PRD:** the §8.2 table.
- **Input:** the Brief's Rejected list includes "Customer accounts, portal or payment history" and "Calendar invites". The PRD covers them in §7 and FR-19 but not in the §8.2 table. Struct §8 puts license verification in **backlog** ("no sense for the pilot", T 55:43), while the Brief has it **Rejected**. The PRD follows the Brief in §7.
- **Gap:** §8.2 isn't the complete list of everything rejected and deferred, and the license-verification status differs between the two inputs.
- **Fix:** add the two missing Rejected rows to §8.2, and add a note on license verification: "Rejected for v1; Struct lists it as backlog."
