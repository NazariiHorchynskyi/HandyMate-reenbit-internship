# Spine Pair Review — camp-2026-mmartsinko

## Overall verdict
The pair works as a contract for the happy paths. All seven UJs have flows, every `{token}` reference resolves, every colour is a hex value, every text/background pair passes AA, and the Customer-page states are exemplary. It is not yet clean to source-extract. The `sources` frontmatter resolves from neither copy. The status vocabulary (Job statuses, payment flags) and the per-status behaviour of Document view and Job detail are not committed. About half the components exist in only one spine. The four key-screen mocks are orphaned. Fix the critical and high items before architecture or story-dev consume the pair.

## 1. Flow coverage — adequate
Checked UJ-1..UJ-7 (PRD §2.4) against Key Flows 1–7 for a named protagonist, numbered steps, a climax beat and a failure path. Also checked FR-1..FR-64 against the IA closure check and the flows. All seven UJs map 1:1 to a flow (protagonists match: Frank 58, Linda, Rosa 61, Mr. Doyle 74), every flow has numbered steps and a **Climax**, and Flows 1, 5 and 7 have failure or mistake paths.

### Findings
- **high** Flow 7 claims FR-7's "no more than 3 taps" but lists 4 (Settings → Subscription → Cancel subscription → Yes, cancel), and Settings itself is reachable only from the Home header (EXPERIENCE.md Key Flows › Flow 7 step 3; IA › Header). A story built to this flow fails FR-7 acceptance. *Fix:* state where the tap count starts and make the path meet it (e.g. "Cancel subscription" directly on P-18, confirm as tap 3), or log a PRD change request.
- **medium** Flows 2, 3, 4 and 6 have no failure or edge path, although the sources give one each. UJ-2's edge: Linda never responds, the Estimate stays Sent, no reminder. Flow 3: FR-22's overlapping-Visit warning and end-before-start. Flow 4: gateway payment failure, Payout account not connected. Flow 6: a Job with Expenses but no Invoice ("Costs so far", FR-58) (Key Flows 2, 3, 4, 6). *Fix:* add a one-line **Failure** to each, pointing at the state row it lands in.
- **medium** The closure check overclaims. P-04, P-07, P-10, P-18a, P-18c, P-18d and P-18f are mapped to flows that never visit them: "4.1 → Flow 1", but Flow 1 touches only P-01/P-02. P-18d is in no flow, although UJ-4's entry state is "connected his Payout account" (IA › Closure check). *Fix:* correct the Flow column, and add a short flow for connecting the Payout account (FR-50), since it gates UJ-4.
- **medium** Admin (FR-63, FR-64) has no IA, states or flow. The closure check says "Internal tool, specified by this file only", but the file specifies nothing beyond one Foundation table row (Foundation › Two audiences; IA › Closure check row 4.12). *Fix:* either state "outside UX scope pending OQ-11, developer-default admin UI", or add a minimal surface list (find, block with reason, unblock, audit log) plus the blocked-Provider sign-in state on P-01.
- **medium** Flow 6's climax "taps Settings → My prices" starts from the Money tab, but Settings is reachable only from the Home header (Flow 6 step 5; IA › Header). *Fix:* route through Home, or make Settings reachable from every header (and update DESIGN Layout's top-corner rule to match).
- **low** Flow 6 skips UJ-6 step 2 (Job Profit on P-08: invoiced $150.00, Expenses $50.00, fee $4.65, Profit $95.35), so no flow exercises FR-58 on P-08 (Flow 6). *Fix:* add the step.
- **low** Flow titles paraphrase the UJ titles (e.g. "First estimate in the driveway" vs "Frank sets up and sends his first Estimate before leaving the driveway"). The UJ IDs keep them traceable (Key Flows headings). *Fix:* optionally append the verbatim UJ title.

## 2. Token completeness — adequate
Extracted 21 colour tokens, 10 typography entries, 4 radii, 11 spacing tokens and 16 component entries, plus 44 distinct `{path.to.token}` references (42 in DESIGN.md, `{typography.body}` and `{colors.focus-ring}` in EXPERIENCE.md). Every reference resolves and every colour is a hex value. The spine declares light-only and defends it (EXPERIENCE Responsive › Sunlight; DESIGN Do's and Don'ts), so no dark pairs are required. I computed WCAG ratios for the load-bearing text pairs. All are ≥ 4.5:1 (lowest: success on success-tint, 4.74:1; white on primary 6.09:1; warning on warning-tint 5.41:1; neutral-chip on neutral-tint 5.24:1).

### Findings
- **high** The focus ring `#F5A524` fails non-text contrast (3:1): 2.04:1 on surface-base, 1.87:1 on surface-subtle, 2.98:1 on primary. The prose claims it is "visible on both white and blue" (DESIGN.md Colors › Focus ring; EXPERIENCE Accessibility Floor › Keyboard references `{colors.focus-ring}`). *Fix:* use a two-tone ring (e.g. 2 px ink-primary inside a 2 px white offset) or a colour ≥ 3:1 against all three surfaces, and tokenize the width.
- **medium** Read-only-mode buttons are "visible but disabled", but tapping them opens the subscribe message, so they are operable controls. Rendered as disabled (ink-disabled on surface-sunken) they reach only 2.65:1, below 4.5:1 and outside WCAG's inactive-control exemption (DESIGN Components › Primary button, disabled; EXPERIENCE State Patterns › Read-only mode). *Fix:* define a separate "blocked" appearance with AA contrast (e.g. ink-secondary label plus a lock icon and word), distinct from truly disabled.
- **medium** The status-chip and banner tokens are composite strings (`'{colors.success} on {colors.success-tint}'`) that a resolver can't flatten. `attention-card.accent-edge`, `button-primary.width` and `photo-slot.size` hold prose in token slots (DESIGN.md frontmatter `components`). *Fix:* split each variant into an object (`status-chip-paid: { text: '{colors.success}', background: '{colors.success-tint}' }`) and move the prose to the body.
- **medium** Values the prose relies on have no token: disabled-button fill and text, the sticky-bar shadow `0 -2px 8px rgba(20,23,28,0.08)`, the scrim rgba, the 3 px focus-ring width, the 56 px control height (repeated 4×), 64 px rows and tab bar, the 48 px monogram, 56 px logo, 8 px calendar dot and 24 px icon (DESIGN Elevation & Depth, Components, frontmatter). *Fix:* add `size` / `shadow` tokens (e.g. `size.control: 56px`, `shadow.sticky`) and reference them.
- **low** The contrast target is a blanket claim ("Every text and background pair meets WCAG AA") with no table of pairs, and the focus-ring miss suggests nobody checked it (DESIGN Colors ¶1). *Fix:* add a table of 6–8 load-bearing pairs with their ratios, including non-text pairs (focus ring, input border `border-strong` 4.74:1).
- **low** The prose says "All sizes are in rem", but every token is in px and no root size is stated (DESIGN Typography › Rules). *Fix:* add "values are px at a 16 px root; implement as rem".
- **low** `typography.font-family` is a family-only pseudo-role, none of the other roles carries `fontFamily`, and the `fontWeight` values are unquoted numbers, unlike the spec examples (DESIGN frontmatter `typography`). *Fix:* add `fontFamily` to each role (or a note that all roles inherit it), and quote the weights.

## 3. Component coverage — thin
Extracted 16 rows from EXPERIENCE Component Patterns, 16 items from DESIGN Components prose and 16 DESIGN frontmatter component entries, plus components named in IA, State Patterns, flows and mocks. In both spines with real rules: Attention card, Status chip, Totals block, Banner, Profit figure, Sticky action bar and Bottom sheet (the last two via frontmatter and Layout).

### Findings
- **high** The status-chip vocabulary (Draft, Sent, Approved, Rejected, Paid, Void, Cancelled, Not delivered) has no Job status (Created, Scheduled, In progress, Completed, Cancelled), no Paid-Invoice flag (Refunded, Partially refunded, Disputed, Possible duplicate payment), and no "Paid – Check" or "Expected" variant. Yet Visit cards, P-07 Jobs rows and P-08 all show status chips (DESIGN frontmatter `status-chip`; EXPERIENCE Component Patterns › Status chip, Visit card; Flow 3, Flow 5; PRD §6.2). Developers will invent colours. *Fix:* add one table mapping status or flag → on-screen word → token pair, covering the Estimate, Invoice and Job states and the payment flags.
- **high** The FR-23 Estimate-vs-Invoice comparison (side by side; Added, Removed and Changed markers; total difference) has no component in either spine. P-08 says only "Estimate and Invoice compared", and a 360 px phone rules out a naive side-by-side layout (IA › P-08; Responsive & Platform). *Fix:* add a "Comparison view" row to both spines, covering the phone layout (stacked diff list), markers as word plus colour, and the desktop two-column layout.
- **medium** These components have behaviour but no visual spec: Toast, Confirm dialog, Status timeline, Item row (including the −/+ stepper), Item picker, "More" menu, Visit card and New buttons (EXPERIENCE Component Patterns; nothing in DESIGN Components). *Fix:* add DESIGN rows. Most can be one line reusing the bottom-sheet, card, list-row and button tokens.
- **medium** These components have a visual spec but no behaviour row: Customer action buttons, Calendar month (month-to-month navigation, FR-60), Document header, Input, Tab bar and List row (DESIGN Components). Customer action buttons carry the NFR-9 second-tap pattern, whose confirm labels ("Yes, approve", "Send to Frank", the Pay confirm) appear only in flows and mocks. *Fix:* add EXPERIENCE rows, at least for Customer action buttons and Calendar month.
- **medium** Some components are used but defined in neither spine:
  - the segmented control (P-07's three segments; P-17's This week/This month and Profit/Payments, hinted only by `surface-sunken`);
  - the desktop navigation rail;
  - the header with the Notifications bell and unread-count badge;
  - a Customer picker (Flow 5: "picks Mr. Doyle");
  - a Job-status control (Flow 3: "changes the Job status");
  - the P-07 status filter;
  - the skeleton;
  - the upload progress ring;
  - the Payments-log row (FR-55: method, fee, negative reversal and refund entries);
  - the "Add to the open job?" prompt.

  (EXPERIENCE IA, Flows 3 and 5, Component Patterns › Photo strip; DESIGN Colors › Surfaces, Shapes.) *Fix:* add a row for each to both spines.
- **medium** New buttons conflict with DESIGN's "One blue primary button per screen, in the sticky bar". EXPERIENCE puts three full-width buttons on Home with no variant. The mock resolves it (all secondary normally; "New estimate" primary on first run), but neither spine states that rule (EXPERIENCE Component Patterns › New buttons; DESIGN Do's and Don'ts row 1; `.working/key-home.html`). *Fix:* write the variant rule into both spines.
- **low** Component names drift: "Photo strip" (EXPERIENCE) vs "Photo slot" (DESIGN); "Record payment sheet" (IA P-15) vs "Mark as paid" (Voice, flows, mocks); "Calendar day sheet" (IA P-06) vs "Day sheet" (State Patterns); "Item picker sheet" vs "Item picker". *Fix:* choose one name per component and use it in every section of both files.

## 4. State coverage — thin
Walked P-01..P-18f and C-01..C-04 for empty, cold-load, error, offline, focus, permission/read-only, and the product states in PRD §6.2. These parts are strong: the shared rules (300 ms skeleton, save failed with typed data kept, changed elsewhere, Read-only mode), the "Sending a Document" table, and the Customer-page table (superseded, withdrawn/cancelled/void, invoice issued, Provider blocked, Payout account restricted, payment failed, link not found). The no-offline stance is explicit (NFR-16), and focus handling is covered in the Accessibility Floor.

### Findings
- **high** P-14 Document view has no per-status spec. For each status (Draft, Sent, Not delivered, Approved, Rejected, Cancelled, Void, Paid locked per FR-46, Paid by manual payment with Undo, Refunded, Disputed, Possible duplicate) the spine must say which sticky-bar primary/secondary and which "More" items appear, and how an older Version is shown read-only (FR-29). Today the P-14 row reads only "— / Skeleton / Try again / Timeline and actions", and the "More" menu lists actions with no availability rules (State Patterns › Provider surfaces; Component Patterns › "More" menu). *Fix:* add a status × actions table for Estimate and for Invoice, mirroring PRD §6.2's transitions.
- **high** The P-08 Job detail sticky-bar action by Job state is not committed. The flows put "Add visit", "Start job" and "Create invoice" there at different times (Flow 3 steps 1 and 4; Flow 4 step 1), but the "one main action" rule needs a decision table. The Profit-figure states "Expected" (unpaid Invoice), "Costs so far" (no Invoice) and the Cancelled Job are also missing (FR-58; Component Patterns › Profit figure). *Fix:* add a Job status → primary action table and the Profit-figure state rows.
- **medium** Subscription states have no P-18e rows and no banner spec: Trialing with the days-left countdown from day 11 (FR-5), Active, Past due/grace, cancelled-until-period-end and Expired. DESIGN names an amber "Trial ending" state that EXPERIENCE never defines (State Patterns; DESIGN Colors › Warning amber). *Fix:* add P-18e rows and a trial-ending banner row.
- **medium** No states for:
  - P-01: wrong password, expired reset link (FR-1), blocked account (FR-63);
  - P-02: phone required;
  - P-09: end before start, overlapping Visit warning (FR-22);
  - P-11: delete blocked by a sent Document (FR-15);
  - P-15 and P-16: validation (amount > $0);
  - P-18a: logo over 5 MB (FR-3).

  (State Patterns › Provider surfaces.) *Fix:* add a row for each, most one line.
- **medium** The Read-only copy diverges from the PRD. FR-9 says "Every blocked action shows 'Subscribe to continue'"; EXPERIENCE uses "Your trial has ended. Subscribe to keep working." for both the banner and blocked taps, and never gives the "Your subscription has ended" variant listed in its own UI-words table (State Patterns › Read-only mode; Voice and Tone › UI words; Flow 7 step 1). *Fix:* use the PRD string for blocked actions, or tag the change `[ASSUMPTION]` superseding FR-9; add the subscription-ended copy.
- **low** These states are unstated:
  - C-01: reject-comment validation (required, ≤ 1,000 characters, FR-31);
  - C-02: total below the gateway minimum, so no Pay online (FR-41);
  - C-03: the Customer abandons checkout;
  - P-06: greyed-out Visits of Completed and Cancelled Jobs (FR-61);
  - P-07: Completed and Cancelled hidden by default, and filter-no-match (FR-24);
  - P-12: an Approved Estimate can't be edited (§6.2);
  - session expiry mid-edit (NFR-7).

  *Fix:* add a row for each.
- **low** The Accessibility Floor doesn't say how status changes reach screen readers: toast "Sent to Linda.", Saved/Saving…, upload progress, and the chip changing to Sent (Accessibility Floor; Component Patterns › Toast). *Fix:* add "announced through a polite live region".

## 5. Visual reference coverage — thin
`mockups/` and `wireframes/` don't exist and `imports/` is empty. `.working/` holds `key-home.html` (P-03), `key-invoice-editor.html` (P-12, Flows 4 and 5), `key-money.html` (P-17, Flow 6) and `key-customer-estimate.html` (C-01, Flow 2). Each mock's header comment cites the spine sections it implements, and every mock uses DESIGN's hex values exactly. The links run one way only.

### Findings
- **high** All four mocks are orphans:
  - neither spine links any of them;
  - neither spine states that it wins on conflict;
  - they sit in a scratch-named `.working/` folder;
  - the `docs/discovery/27-10-26/` copy, which is what downstream readers get, has no mocks at all.

  (A search of both spines for "key-" and ".working" finds nothing.) *Fix:* move the mocks to `mockups/`, and add an inline "→ Composition reference: `mockups/key-…html`. Spine wins on conflict." line at IA P-03, P-12, P-17 and C-01. Ship them with the docs copy.
- **medium** The Money mock's annotation makes the job list (which sums to $942.20) match "You made $920.20" by subtracting the $22.00 "Costs on jobs not billed". That contradicts FR-59, which keeps that line separate from the totals of the counted Jobs, and the spine never says which reading is right (`.working/key-money.html` header comment; EXPERIENCE Flow 6 step 3). *Fix:* state in Component Patterns › Profit figure that the headline Profit equals the sum of the listed Jobs, and correct the mock's job figures.
- **low** The mocks carry decisions the spines don't: the amount in the Approve label ("Approve $180.00", vs Flow 2's "Approve"), Mark as paid becoming primary when Send is blocked, the New-button variants, a "Today's visits" section on Home, and the Profit/Payments segmented control (`.working/*.html`). *Fix:* move each decision into the spine when linking the mocks.

## 6. Bloat & overspecification — strong
The pair is lean. Narrative appears only in flow climaxes. DESIGN's editorial voice stays in Brand & Style. Tables are used where they work, and the invented sections (Closure check, Open UX questions, Assumptions index) are all decision-bearing.

### Findings
- **low** The DESIGN Typography table restates each size and weight already in the frontmatter ("28/700"), and the Components prose restates the 56 px, 64 px and 120 px literals: two sources of truth that will drift (DESIGN Typography, Components). *Fix:* refer to tokens only in the prose.
- **low** EXPERIENCE Foundation restates the PRD's persona and principles. It's defensible because each principle is tied to a rule, but the persona lines duplicate DESIGN Brand & Style (Foundation › Two audiences, principles). *Fix:* optional trim to rule-bearing lines.

## 7. Inheritance discipline — thin
Checked that `sources` resolves, that UJ and requirement names and IDs match the sources, the Glossary mapping, component-name consistency, and EXPERIENCE→DESIGN token references. FR, NFR, UJ and OQ IDs are cited throughout and match the PRD. Both EXPERIENCE token references (`{typography.body}`, `{colors.focus-ring}`) resolve to DESIGN tokens by name.

### Findings
- **critical** The `sources:` frontmatter resolves from neither copy (EXPERIENCE.md frontmatter lines 6–10):
  - `../prd.md` doesn't resolve from either copy.
  - `../prd-addendum.md`: the real file is `addendum.md`.
  - `../product-brief.md`: the real file is `brief.md`.
  - `../raw notes.docx` doesn't resolve from either copy.

  A consumer can't source-extract from the frontmatter. DESIGN.md has no `sources` at all. *Fix:* use location-independent paths, as the examples do: `{planning_artifacts}/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md`, `.../addendum.md`, `{planning_artifacts}/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md`, and `docs/discovery/27-10-26/raw notes.docx`. Add the same `sources` to DESIGN.md.
- **high** The date format contradicts the requirement it cites. EXPERIENCE says "dates as Thu, Nov 6 … (NFR-6)", but NFR-6 says MM/DD/YYYY and UJ-4 shows "Paid on 11/05/2026". All Customer-page state copy follows the spine's format (Voice and Tone › Customer pages; State Patterns › Customer pages). *Fix:* follow NFR-6, or tag the friendlier format `[ASSUMPTION]` superseding NFR-6, log it in the Assumptions index, and raise a PRD change.
- **medium** The Glossary → on-screen words mapping is incomplete. Expense → "Costs", Record payment (FR-51) → "Mark as paid", Company profile → "Business details" and Profit overview → "Money" are all used but not mapped. "Version 2, shown only in the Document's history" is contradicted by the button "Send version 2" (Voice and Tone › UI words; Flow 2 step 4; IA P-15, P-18a). *Fix:* complete the table and settle the Version label.
- **low** PRD microcopy is rewritten without a tag, and Document numbers are dropped. UJ-1's "Estimate #E-0001 sent to linda@…, $180.00" becomes "Sent to Linda."; UJ-2's "Linda approved Estimate #E-0001, $150.00. Schedule the work" loses the number. FR-40's E-/I- numbering appears nowhere in EXPERIENCE (Flows 1–2; Voice and Tone). *Fix:* decide where Document numbers show (list rows, P-14 header, Notifications), and tag the copy rewrites.
- **low** DESIGN treats "Not delivered", "Payment failed" and "Trial ending" as status-like states, but in the PRD, Not delivered is a Version flag (FR-28), not a §6.2 status, and the other two are not statuses at all (DESIGN Colors; frontmatter `status-chip.not-delivered`). *Fix:* in the status table proposed in §3, mark each entry as a status or a flag.

## 8. Shape fit — strong
DESIGN.md has all eight canonical sections, in order: Brand & Style → Colors → Typography → Layout & Spacing → Elevation & Depth → Shapes → Components → Do's and Don'ts. EXPERIENCE.md has all eight required defaults (Foundation, Information Architecture, Voice and Tone, Component Patterns, State Patterns, Interaction Primitives, Accessibility Floor, Key Flows). Responsive & Platform is present and triggered (two surfaces plus desktop). Inspiration & Anti-patterns earns its place with client-cited references and rejections. The invented Closure check, Open UX questions (UX-1..UX-5 linked to OQs) and Assumptions index all serve downstream readers. The only shape gap, the Admin surface with no owning section, is covered under §1.

### Findings
- None beyond those already reported.

## Mechanical notes
- **Sources / copies:** `cmp` confirms the W copies and the `docs/discovery/27-10-26/` copies are byte-identical. That docs folder also holds `prd.md` (byte-identical to the PRD), `brief.md` (byte-identical to `briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md`) and `raw notes.docx`, but no addendum and no mocks. So even the docs copy's sources would be sibling paths (`prd.md`), not `../`.
- **Memlog drift:** `.memlog.md` says the spines were "copied to docs/discovery/27-10-26/ux". The real location is `docs/discovery/27-10-26/`, with no `ux/` folder. The "4 key-screen mocks dispatched" exist only in `.working/`.
- **Frontmatter completeness:** EXPERIENCE has name, status, created, updated and sources. DESIGN has name, description, status, created, updated and all token groups, but no `sources`.
- **Mermaid:** none in either file; nothing to validate.
- **Placeholder syntax:** the microcopy placeholders `{reason}`, `{business}`, `{business name}` and `{product}` reuse the token-reference brace syntax. They contain no dot, so a strict `{a.b}` resolver ignores them, but a looser one won't. `{path.to.token}` in the EXPERIENCE intro is a literal example. Suggest `‹reason›` for microcopy slots.
- **Name inconsistencies:** Photo strip / Photo slot; Record payment sheet / Mark as paid; Calendar day sheet / Day sheet; Item picker sheet / Item picker; "Profit overview" (IA, Interaction Primitives) / "Money" (tab); "Costs on jobs not billed" (Flow 6) / "Costs on unbilled Jobs" (PRD FR-59), which needs a UI-words entry.
- **Internal contradictions:**
  - Flow 5 step 2 says "The Send button reads 'Add Mr. Doyle's email to send'", but the State table, DESIGN and the mock put that reason on a line below a disabled button labelled "Send invoice to …".
  - DESIGN Layout says "Nothing important sits only in the top corners, except Back and the Notifications bell", but EXPERIENCE puts the Settings button in the Home header's top-right.
  - Interaction Primitives says to confirm "when it can't be undone or the Customer will see it", yet Send, which the Customer sees, is explicitly unconfirmed, and Withdraw is unspecified. Reword the rule as an explicit list of confirmed actions.
  - The DESIGN attention-card edge colours leave "possible duplicate payment" and "Payout account restricted" unassigned, though EXPERIENCE lists both as attention cards.
- **Cross-references that resolve:** `[DESIGN.md](DESIGN.md)` resolves from both copies. All P-xx and C-xx IDs cited in flows and states exist in the IA. The OQ links in Open UX questions (OQ-2, OQ-3, OQ-23, OQ-26) exist in PRD §11.
