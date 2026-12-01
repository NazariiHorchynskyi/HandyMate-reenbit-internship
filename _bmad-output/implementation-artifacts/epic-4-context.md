# Epic 4 Context: Estimates the Customer approves from a link

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider builds a priced Estimate inside a Job, generates and copies a link, and shares it outside the app (text, messenger, email). The Customer opens the link with no account, then approves it or rejects it with a comment. The Provider is told by email, can revise a rejected Estimate and share a new link. Approval also creates a Draft Invoice (Epic 5). No architecture document exists; technical decisions below come from requirements and the project's tech stack. Several details are still open (see Cross-Story Dependencies).

## Stories

- Story 4.1: Estimate editor inside a Job: Customer and items
- Story 4.2: One Estimate per Job
- Story 4.3: Tax and totals on an Estimate
- Story 4.4: Generate and copy the Estimate link
- Story 4.5: Customer opens the Estimate link
- Story 4.6: Customer approves or rejects the Estimate
- Story 4.7: Email to the Provider when the Customer answers
- Story 4.8: Bounced emails and Resend (out of the MVP)
- Story 4.9: Revise a Rejected Estimate and share a new link
- Story 4.10: Estimate canceled with its Job; withdraw
- Story 4.11: Estimates and Invoices screen and deleting drafts

## Requirements & Constraints

- An Estimate is created only inside a Job (never from a Customer card or a list). A Job has at most one Estimate and one Invoice. Customer name, address and phone come from the Job and are not editable on the Estimate.
- Line items: up to 20, picked from My Items (multi-select picker) or typed; a hand-typed item has "Save to My Items" ticked by default. Quantity > 0, unit price >= $0, refused in words under the field. Edits on the Estimate never change My Items. One price option only; no photos, discounts or deposits.
- Numbering: sequential per Provider (E-0001, ...) with an auto issue date; first save creates a Draft. Autosave shows "Saving..." then "Saved".
- Tax: pre-filled from the Provider's Tax settings and changeable per Document (name, rate 0-100%, up to 3 decimals). Each line is taxable or not; tax is added on top of the taxable lines only and rounded half-up to the cent. Totals recalculate live. Saving with no tax rate is refused with a prompt. Unit tests are required for all, some and no taxable items.
- Statuses: Draft, Approved, Not approved (after rejection), Canceled. There is no Sent status in the MVP. Canceling a Job cancels its Estimate; moving the Job back to Active returns the Estimate to Draft and voids the earlier approval. Only Drafts can be deleted; Canceled ones cannot be edited or deleted.
- Customer link: random token of at least 128 bits, opens one version of one document, works 7 days, endpoints rate-limited. It never exposes Private notes, Expenses or Profit. Approve and Reject are POSTs after an on-page second confirmation, so link scanners cannot answer. Comments are required on rejection, plain text up to 1,000 characters (counter from 900), stored and rendered escaped.
- A response record stores the version, date and time, IP address, browser and comment. No signature, no price or date proposals from the Customer.
- No email goes to Customers. The Provider gets an email on approve or reject (customer, result, total, comment) from the product's verified domain. In-app notifications and push are unconfirmed and not built yet.
- The server refuses sending/sharing for an account whose email is unverified; exactly what is blocked is open.
- Concurrency and save failures: a stale record is refused with "This was changed on another device. Reload to see the latest." with Reload; a failed save keeps the typed text with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and Try again.
- Isolation: another Provider's Estimate id returns not-found, proven by an automated test.
- Performance targets (4G, p75): editor usable within 3 s, Customer page within 2 s. Browsers: two latest majors of Safari iOS, Chrome Android and Chrome, Edge, Safari desktop; the link must also open in messaging and email apps.
- US formats: dates MM/DD/YYYY, USD. English only.

## Technical Decisions

- Customer pages are public, token-addressed endpoints with no sign-in; Provider endpoints are scoped to the signed-in Provider.
- The Customer page shows the Provider's business voice and header (business name, tap-to-call phones, address), never the product logo; footer line "Problem with this document? Contact support@{product domain}."
- Invalid link message: "This link isn't valid. Please check the email or contact the business that sent it." Canceled link: "This estimate was canceled. Questions? Call {business}: {phone}."
- After a response the link shows a final message with no buttons, for example "You approved this estimate on 10/27/2026. {Business} will contact you to schedule."
- Approval creates a Draft Invoice with the same lines and tax on the Job (Story 5.1).
- The generated typed client comes from the OpenAPI contract; regenerate it after API changes.

## UX & Interaction Patterns

- P-11 Estimate editor is a bottom sheet opened by **Add estimate** in the Job's Estimate part; single column on phones, form plus live Customer preview at 1024 px and wider. Actions: **Preview**, **Generate link**.
- Line item row looks like a My Items row: round S/M badge, bold name with price below, taxable chip on the right. Quantity uses a -/+ stepper that can be typed; price uses a decimal keypad with "$". Remove is inside the row editor, never a swipe. The Add new item form shows grey helper texts under its fields.
- P-14 Document view: Draft actions are Preview, Generate link / Copy link, Edit, Delete draft; timeline lists events with dates and rejection comments. Generate link button shows a spinner and is disabled while working. Destructive actions confirm with side-by-side buttons.
- C-01 Customer page: on a 360 px phone with up to 3 lines the header, Total and main button show without scrolling; longer ones keep the main button in a sticky bar. **Approve** becomes **Yes, approve** in the same spot; **Reject** opens "What would you like changed?" with **Send to {first name}**.
- Revise: P-11 opens with the Customer's comment pinned at top ("{first name} asked: '...'").
- The Estimates and Invoices screen lists both separately, newest first, rows with number, Customer, total, date and status chip; empty text "No estimates yet." / "No invoices yet."
- Keep every flow as few taps as possible; the user is non-technical and on a phone.

## Cross-Story Dependencies

- Depends on Epic 3 (Job screen Estimate part with its empty state, Job cancel and reactivate, Job delete guards), Story 2.5 (Item picker), Epic 1 (Company profile and Tax settings, email verification).
- Story 4.6 feeds Story 5.1 (Draft Invoice on approval); Story 4.11 also lists Invoices (Epic 5) and extends the delete guards of Stories 2.3 and 3.6.
- Story 4.8 and the "Sent", Withdraw and Copy parts are out of the MVP or Release 2.
- Open questions that block or shape details: whether the Draft stays editable after link generation and what a Version is; what an expired or older link shows and whether a new link can be generated; editing an Approved Estimate; the status after a revision; what is blocked before email verification; whether 0% tax is valid and the missing-tax prompt text; the default taxable state of a new line; the Generate/Copy control wording; where the Estimates and Invoices screen is reached from; the "shared" meaning for delete guards.
