# PRD Quality Review — Solo Service Provider App (prd-camp-2026-mmartsinko-2026-10-27), version 2 after fixes

*Third rubric pass, 2026-10-28. Reviews prd.md (frontmatter `version: 2`, FR-1 to FR-64) and addendum.md as they stand after the fixes logged in `.memlog.md` following review-rubric-v2.md. First checks whether the 8 medium v2 findings were fixed, then assesses the document from scratch.*

## Overall verdict
This is a strong chain-top PRD. The decisions, the lifecycle rules, the Profit arithmetic and the traceability all hold up. All 8 medium fixes from v2 landed correctly, and none of the new findings is critical or high. What's at risk now is mostly how downstream teams consume the open items, not the requirements themselves. 101 inline `[ASSUMPTION]` tags are fully indexed, but 62 of them have no OQ and so no owner. The 6 Data-model OQs give defaults but don't say what architecture should keep flexible if the client says otherwise. Moving the slices to fix the v2 delivery-order finding pushed "Send an Invoice" (FR-41) out of the first slice. UX and architecture can start now. The PRD shouldn't be frozen for the epics workflow until the 13 Data-model/Flow OQs are answered or explicitly accepted as defaults.

## Verification of the v2 medium fixes

| v2 medium finding | Landed? | Evidence in current text |
|---|---|---|
| Addendum cross-references broke in the renumbering | **Yes** | Addendum "Email delivery" now cites (FR-28, FR-41). "US legal topics" cites (NFR-23). Every other addendum reference resolves. |
| Glossary Job cardinality vs void and copy | **Yes** | Glossary "Job": "at most one Estimate that isn't Cancelled, at most one Invoice that isn't Void". FR-26: a copy goes onto a new Job "unless it was started inside a Job that has no Estimate or whose Estimate is Cancelled". |
| FR-59 double-counts a Completed Job with no Invoice | **Yes** | FR-59 bullet 3 is now limited to Jobs "**not** counted above". FR-58 and FR-59 both say a Completed Job with no Invoice counts $0 invoiced. (A related wording gap on the Job screen is a low finding below.) |
| FR-52 undo leaves the Job and the link undefined | **Yes** | FR-52 bullets: the Job returns to In progress and the completion date is cleared. A Sent Invoice gets a new checkout session. |
| FR-43 Void leaves the checkout open | **Yes** | FR-43: "Any open checkout is cancelled". FR-54 now also covers Void Invoices. |
| SM-1 counts Trial subscribers | **Yes** | SM-1 requires "at least one successful Subscription charge". |
| Delivery order puts online payment before the thesis | **Yes** | §8.1: slice 2 is now the thesis and slice 3 is online payment. |
| Slices don't contain what their journeys need | **Yes, with a regression** | Each slice now lists FR ranges. FR-55, FR-56 and FR-58 are in slice 1, and the Trial is "treated as always on". All 64 FRs appear exactly once. But FR-41 (Send an Invoice) ended up in slice 3, which is a new medium below. |

The v2 lows were partly fixed. Fixed: the FR-19/FR-38 conflict, the UJ-3 time window, the UJ-4 "Create invoice" location, the untagged inferences (now tagged and indexed), the BR-16 tag, and OQ-28 in NFR-19. Partly fixed: the §6.2 Subscription table, which now uses "Trial ends, FR-5" and "at the end of the paid period" but still has no cancellation-pending state. Not fixed: `[NOTE FOR PM]` at §8.1 and FR-9, the FR-44 pointer, renewal notices, Payout onboarding happening off-stage in UJ-4, and the glossary-drift items (see Mechanical notes).

## Decision-readiness — strong
Decisions read as decisions. §8.2 gives every exclusion a status and a reason. §10 Risk 5 does the uncomfortable revenue arithmetic ($3 × 1,500 ≈ $4,500 a month against a tens-of-thousands build). The §11 table types each OQ by what it blocks and names an owner. The one override of a reviewer is recorded honestly: OQ-12 asks whether a Read-only Provider may record cash, instead of the PRD quietly allowing it. The PRD is also honest that its personas aren't real users (§2.4 preamble) and that the bet is unvalidated (§1 thesis, Risk 1).

What's missing is how the open data-model questions should be handled while they're open. "Design and architecture can proceed on the `[ASSUMPTION]` defaults" (§11) works for UX. For architecture, it's an instruction to build on defaults with no guidance on which ones are expensive to reverse.

### Findings
- **[medium]** The Data-model OQs give defaults but don't say what to keep flexible if the client disagrees, and they're due at the wrong milestone (§11 header; OQ-1, OQ-4, OQ-5, OQ-9, OQ-21, OQ-24). §11 says "Data model means architecture can't finish without it", but the due date is "before the UX spec is signed off". Architecture usually runs alongside the UX work, so these answers arrive after the schema decisions. Some of the defaults are cheap to keep reversible if architecture knows to: Job → Documents as 1:N with a status filter (OQ-4), tax stored per Line item while the UI shows one rate (OQ-21), a nullable cost price on Catalog item (OQ-24), Profit derived at read time rather than stored (OQ-5). The PRD never says so. *Fix:* add a column to §11, "If the client says otherwise", or one line per Data-model OQ, naming what architecture should keep flexible. Make Data-model OQs due "before architecture sign-off".
- **[low]** There's still only one `[NOTE FOR PM]` (§8.2, about Versions). Two real tensions don't get one. FR-9 lets Customers pay online in Read-only mode but stops the Provider from recording the cash they're handed (OQ-12), which matters when 99.9% of jobs are paid in cash (BR-7). And the "treated as always on" Trial in slice 1 means the first three slices ship with no billing. *Fix:* add a `[NOTE FOR PM]` at FR-9 and one at §8.1. (Not fixed from v2.)

## Substance over theater — strong
Very little is furniture. Each persona drives behaviour. Mr. Doyle, with no email, forces FR-51. Linda's $150 counter-offer forces FR-29 and FR-34. The gutter-cleaning job that made $8 is the thesis in one line. The worked numbers reconcile: $150.00 − $50.00 − $4.65 = $95.35, and $1,240.00 − $310.00 − $9.80 = $920.20. The $4.65 fee matches the addendum's 2.9% + 30¢ on $150. NFRs carry product-specific bounds (360 px, 128-bit tokens, 3 s / 2 s at p75 on 4G, 2 MB Photos, 99.5%, 3 taps). The Vision is specific to this product: profit per job for a solo provider around 60 who is paid in cash. No findings here.

## Strategic coherence — adequate
The thesis is explicit, it's labelled as a bet (§1), and it's tested directly (SM-5, a 10-percentage-point retention lift for users of the Profit overview). The counter-metrics have alert levels, and the reordered delivery order now puts the thesis second. Three gaps keep this from strong. Each one is where the thesis meets the actual segment or the actual measurement.

### Findings
- **[medium]** The client defines the segment by repeat customers, but v1 has no way to handle repeat work (§2.1, UJ-5, FR-19, FR-22/OQ-10, Glossary "Job"). §2.1 quotes the client: the product is for operators who "**have regular, repeat customers**". In v1, each recurring job (weekly mowing, quarterly filters) needs a new Job, Visit and Invoice made by hand. Repeating Visits are deferred to OQ-10, which is typed Flow, not Data model. UJ-5 hides this. Rosa's Job is called "Lawn – October", which suggests a monthly container, but a Job allows only one Invoice that isn't Void, so the second mow in October needs a new Job. *Fix:* re-type OQ-10 as Data model, since recurrence affects the Job/Visit schema. Make UJ-5 honest (a per-mow Job, or a "Repeat last Job" action). Either add a minimal one-tap "Repeat Job" FR (copy the Job with its Line items and a new Visit), or record the gap as a Risk tied to §2.1.
- **[medium]** The Profit overview shows only the current week and the current month (FR-59). "For **this week** … and **this month**" gives no way to see last week or last month. On Monday morning, or on the 1st, the overview the thesis rests on is empty, and a Provider who reviews the month after it ends (the normal habit) can't. This also distorts SM-5, because users who open it early in a period see little. *Fix:* add previous/next period navigation, at minimum "last week" and "last month". Tag it under OQ-5, which already asks "Which periods?".
- **[medium]** No requirement covers measuring the success metrics (§9 SM-2 to SM-6, SM-C2, SM-C4). SM-5 needs "opened the Profit overview" events per Provider. SM-C4 needs tap counts. SM-6 and SM-C3 need email-send events per Customer. No FR or NFR asks for product analytics or event logging, and §7 doesn't exclude it, so the epics workflow won't create stories for it. The thesis test (SM-5) would then be unmeasurable at month 12. *Fix:* add an NFR (for example "Analytics: the events listed in §9 are recorded per Provider, with no Customer personal data"), or add a §9 line naming the events, so architecture sizes it.

## Done-ness clarity — adequate
Most FRs have testable consequences. FR-28: accepted means Sent, refused means Draft, a bounce means Not delivered. FR-29: exact superseded-link text. FR-31: 1,000 characters and a second tap. FR-47: one open checkout per Version. FR-52: Job and link revert. FR-59: Monday to Sunday, completion date, time zone, and an explicit "not counted above". §6.2 covers every transition. The remaining gaps are narrow edge rules that story writers will hit.

### Findings
- **[low]** For a Completed Job with no Invoice, the Job screen could show either of two things (FR-58). Bullet 1 says a Job "with Expenses but no Invoice" shows "Costs so far" instead of Profit. The next sentence says a Completed Job with no Invoice has Profit equal to minus its Expenses. A Completed Job matches both. *Fix:* "With Expenses but no Invoice, and not Completed, shows 'Costs so far'. Once Completed, shows Profit = −Expenses."
- **[low]** FR-52 depends on a fact the model doesn't record (FR-52, FR-20, FR-21). "If the Job was Completed by FR-21" means the system has to remember whether the completion was automatic or manual. The Job then always returns to In progress, even if it was Scheduled or Created before. *Fix:* say that the completion source is stored with the completion date, and accept In progress as the target on purpose (or say "its previous status").
- **[low]** A payment can arrive on an Invoice that's back in Draft (FR-42, FR-48, FR-54). If Edit cancels the checkout while the Customer is finishing payment, the gateway can still confirm. FR-54 covers only Invoices that are Paid or Void, and §6.2 allows Draft → Paid, so the Invoice could turn Paid at the old amount while showing the corrected Line items. *Fix:* extend FR-54 to "any payment on a checkout session that isn't the Invoice's current one": log it, flag it, notify the Provider, and don't change the status.
- **[low]** FR-40 doesn't say when a number is assigned. If it's assigned at creation, deleting a Draft (FR-36, FR-45) leaves a gap in the Invoice numbers. If it's assigned at the first send, Drafts have no number. *Fix:* state which, for example "assigned at first send; Drafts show 'Draft'".

## Scope honesty — strong
Omissions are explicit: §7 lists the non-goals with transcript citations, §8.2 gives each exclusion a status, FRs carry inline "Out of scope" lines (FR-3, FR-11, FR-16, FR-22, FR-27), and items not in v1 are linked to OQs (OQ-26, OQ-27). The open-items density is high: **101 inline `[ASSUMPTION]` tags, 29 OQs (6 Data model, 7 Flow), and 1 `[NOTE FOR PM]`**. For a draft that says design proceeds on the defaults, that's acceptable, and the tag-to-index roundtrip is complete. How well the density is managed for downstream use is a finding under Downstream usability. One output is neither in scope nor excluded.

### Findings
- **[medium]** PDF and printable Documents are silently missing (FR-28, FR-41, UJ-5, §2.2 Social JTBD). The words "PDF", "print" and "download" don't appear in requirements. A Customer can see a Document only through a Customer link. Mr. Doyle (UJ-5) has no email, so he can never get an Estimate or Invoice in any form, even on paper. The Provider can't attach a PDF for a customer's records or an insurance claim. This works against "look as professional as a bigger company", and UX and architecture will each guess. *Fix:* decide it. Add an FR such as "the Provider can download or print any Version as a PDF", or add "PDF or print | Not in v1 | …" to §8.2 and link it to OQ-3.
- **[low]** Renewal notices are still neither required nor excluded (addendum "Auto-renewing subscriptions", FR-6, FR-7). *Fix:* add a §8.2 row, "Renewal reminder emails | Pending Legal (NFR-23)". (Not fixed from v2.)

## Downstream usability — adequate
IDs are contiguous and unique: FR-1 to FR-64, NFR-1 to NFR-23, BR-1 to BR-18, UJ-1 to UJ-7, SM-1 to SM-6, SM-C1 to SM-C4, OQ-1 to OQ-29. No reference in prd.md or addendum.md points outside those ranges. FRs link back to their UJs, and each OQ lists what it affects. Every UJ has a named protagonist and its context inline. The Glossary is present and mostly followed. Two problems would mislead the downstream workflows: the assumption layer isn't triaged, and the delivery slices have a hole.

### Findings
- **[medium]** 62 of the 101 assumptions have no owner, and the index can't be sorted by who confirms what (§0, §11, §12). §0 says each `[ASSUMPTION]` must be confirmed by "the client or the named owner". §12 says "for confirmation by the owner named in §11". But only 39 tags cite an OQ. The other 62 (FR-1 password rules, FR-5 countdown, FR-15/FR-25 delete rules, FR-23 comparison layout, FR-29 old Versions, FR-42/FR-43/FR-46 Invoice lifecycle, FR-52 to FR-54 money edge cases, NFR-7 to NFR-21, and more) have no OQ and so no owner. They also mix two kinds of thing. Some are engineering defaults no client needs to confirm (salted hashes, 128-bit tokens, UTC storage). Others are client-visible business rules (7-day grace period, Paid Invoices locked, refunds only in the gateway). §12 has no OQ or owner column, so the BA can't build a client confirmation list from it, and architecture can't tell which defaults are likely to change. *Fix:* add "OQ" and "Owner" columns to §12. Re-tag the pure engineering defaults as `[TEAM DEFAULT]`, with no client confirmation needed. Group the client-visible rules that have no OQ under one new OQ, for example "OQ-30: confirm the money-handling edge rules in FR-42 to FR-54". That should bring the list the client must answer down to about 40 items under about 30 OQs.
- **[medium]** "Send an Invoice" (FR-41) is in slice 3, so slice 1's "Invoices" can't be emailed (§8.1). This came from fixing the v2 delivery-order finding. FR-41 covers both sending with Pay online and sending without it ("Pay {business name} directly"). All of it is in slice 3, "Getting paid online". So slice 1 can't email an Invoice to the cash or check Customers who have email, which is the main case under BR-7. NFR-17 (Approved Estimate → sent Invoice in at most 3 taps) can't be tested until slice 3. The "Sent" branches of FR-43 and FR-51, both in slice 1, can't be reached. Slice 1 also holds 43 of the 64 FRs but is labelled a "walking skeleton", and the UJ-6 numbers given for slice 2 include Payment fees that only exist after slice 3. *Fix:* split FR-41 across slices: send without Pay online in slice 1, the Pay online branch in slice 3. Rename slice 1, for example "Core paperwork loop". Note that UJ-6 shows $0 fees until slice 3. Clean up the slice-1 bullets (see Mechanical notes).

## Shape fit — strong
This is a consumer-style SaaS at the top of the chain (UX → architecture → epics), so journeys with named protagonists do real work. All seven have persona and context, an entry state and a climax, and most have an edge case. They cover the cash path with no email (UJ-5), scheduling (UJ-3), Profit (UJ-6) and the Subscription lifecycle (UJ-7). Admin rightly has no journey. The §5 NFR table and the §6 BR table fit the product without being overbuilt.

### Findings
- **[low]** Connecting the Payout account still happens off-stage (UJ-4 "Persona and context", FR-50). The gateway's identity checks are probably the hardest step for a 60-year-old user who isn't comfortable with technology, and no journey shows it or an abandoned attempt. *Fix:* add a UJ-4 edge case: "the gateway asks for his SSN and bank details; Frank gives up and the Invoice goes out without Pay online (FR-41)". (Not fixed from v2.)

## Mechanical notes

**ID continuity and cross-references**
- FR-1 to FR-64 are contiguous and match §0 and §8.1. Each FR is in exactly one §8.1 slice. NFR, BR, UJ, SM and OQ ranges are contiguous. No reference in prd.md or addendum.md is out of range.
- UJ → FR references were spot-checked and all resolve. The "Realises UJ-n" back-links are still missing on FR-52 (UJ-5 edge case) and FR-16 (UJ-6 resolution).
- FR-44 is still only a pointer ("Tax works as on Estimates (FR-27)"). Mark it "no separate stories" so the epics workflow skips it.
- "List #" values repeat (6 for OQ-6 and OQ-7, 7 for OQ-3 and OQ-13). That needs a footnote if one list item was split.

**Assumptions Index roundtrip**
- There are 101 inline tags (the 102nd match is §12's own header). Every inline tag is covered by a §12 row, and every §12 row has at least one inline tag. The BR-16 gap from v2 is closed.
- §12 is ordered by location and has no OQ or owner column (see the Downstream usability finding).
- §11 has 13 Data-model and Flow OQs (OQ-1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 21, 24), not 9. 11 are owned by the Client alone, and 2 (OQ-8, OQ-14) by Client + Team.

**Editorial residue introduced by the fixes (§8.1, slice 1)**
- "Customers list and card + additional notes abot customer;" has a typo ("abot") and an informal "+". "additional notes" should be the Glossary term "Private notes".
- "Jobs; item\catalog" has a stray backslash and doesn't use the Glossary term "Catalog".
- The slice-1 bullets don't mention Notifications (FR-56) or Payments (FR-51, FR-52), although the FR ranges include them.

**Glossary drift (low; carried over from v2 and still open)**
- "paying users" (§1, BR-15) vs "Paying Providers" (SM-1).
- The superseded-link text is "This document was updated…" in FR-29, "This estimate was updated…" in UJ-2, and "This invoice was updated" in FR-42. Define the per-type wording once, in FR-29.
- FR-41 says "at least the gateway's minimum", but BR-13 says "above the gateway's minimum".
- Glossary "Profit" leaves out "net of refunds", which FR-53 and FR-58 apply.
- "checkout session" and "open checkout" (FR-42, FR-43, FR-47, FR-48, FR-63) matter for architecture but aren't defined. "Payments log", "Profit overview" and "Calendar" are used as proper nouns but aren't in the Glossary.

**Consistency notes**
- FR-63 keeps a blocked Provider's links showing the Document read-only, but NFR-12 stops Photos loading "when … blocked". This is probably intentional, but neither text says so.
- §6.2 Subscription has no cancellation-pending state, so resubscribing after FR-7 cancel but before the period ends is undefined.
- The frontmatter still says `version: 2` and `updated: '2026-10-27'` after the post-review fixes. Readers of the copy in docs/discovery can't tell the fixed v2 from the reviewed v2. Bump the version to 2.1, or add a change note.

**Sections:** everything a chain-top consumer PRD needs is present: vision with thesis, glossary, UJs, FRs, NFRs, BRs with status tables and a permissions matrix, non-goals, scoped MVP with slices, metrics and counter-metrics, risks, typed OQs, and the Assumptions Index.
