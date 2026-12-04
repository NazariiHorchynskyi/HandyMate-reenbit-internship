# Epic 4 Context: Estimates the Customer approves from a link

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider builds a priced Estimate inside a Job, generates a link, copies it and shares it outside the app (text, messenger, email). The Customer opens the link with no account and approves it, or rejects it with a comment. The Provider gets an email, can revise a rejected Estimate and share a new link. Approval creates a Draft Invoice on the Job (Epic 5). This is the first step of the estimate-to-invoice-to-profit flow that sets the product apart. No architecture document exists; technical decisions below come from requirements, BA answers and the agreed design notes. Several details are still open (see Cross-Story Dependencies).

## Stories

Story numbers follow the epics file. GitHub issues number the stories differently: there, Story 4.1 is "Estimate form from a Job", Story 4.2 is "Line items on an Estimate" (issue #245), and Story 4.5 is "One Estimate per Job" (Story 4.2 here). GitHub also has later stories such as 4.13 (Estimates list) and 4.14 (Jobs list flag); task ids like 4.5-T1 use the GitHub numbers.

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

- An Estimate is created only inside a Job, never from a Customer card or a list. A Job has at most one Estimate and one Invoice. The Customer's name, address and phone come from the Job and can't be edited on the Estimate.
- Line items: 1 to 20, picked from My Items (Item picker) or typed; a hand-typed item has "Save to My Items" ticked by default, and its Add new item form shows the same grey helper texts as My Items ("The name of your service or material.", "The price your customer pays."). Quantity is a whole number above 0, capped at 999 (BA decision); unit price $0.00 to $999,999.99; name rules match My Items. Errors show in words under the field. Edits on the Estimate never change My Items. One price option only: no photos, discounts or deposits.
- Numbering: sequential per Provider (E-0001, E-0002...), never reused, with an automatic issue date. The first save creates a Draft. Autosave shows "Saving..." then "Saved".
- Tax: pre-filled from the Provider's Tax settings, changeable per Document (name, rate 0-100%, up to 3 decimals, shown without extra zeros). Each line is taxable or not; tax applies to taxable lines only and is rounded half-up to the cent. Totals recalculate live. Saving with no tax rate is refused with a prompt. Unit tests are required for all, some and no taxable items.
- Statuses: Draft, Approved, Not approved (after a rejection), Canceled. No Sent status in the MVP. Canceling a Job cancels its Estimate; moving the Job back to Active returns it to Draft and voids any earlier approval. An Estimate can't be added to a Canceled or Completed Job. Only Drafts can be deleted; Canceled ones can't be edited or deleted.
- Customer link: random token of at least 128 bits, opens one version of one document, works 7 days, rate-limited endpoints. Never exposes Private notes, Expenses or Profit. Approve and Reject are POSTs after an on-page second tap, so link scanners can't answer. A rejection comment is required: plain text, up to 1,000 characters, counter from 900, stored and rendered escaped.
- The response record stores the version, date and time, IP address, browser and comment. No signature and no price or date proposals from the Customer.
- No email goes to Customers. The Provider gets an email on approve or reject (Customer, result, total, comment) from the product's verified domain. In-app notifications and push are unconfirmed and not built.
- The server refuses sharing for an account whose email isn't verified; exactly what is blocked is open.
- Save failures and conflicts: a failed save keeps the typed text with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**; a stale record is refused with "This was changed on another device. Reload to see the latest." and **Reload**.
- Isolation: another Provider's Estimate or Job returns not-found, proven by automated tests.
- Performance (4G, p75): editor usable within 3 s, Customer page within 2 s. The link must open in phone and desktop browsers and inside messaging and email apps.
- US formats (MM/DD/YYYY, USD), English only.

## Technical Decisions

- Provider endpoints are scoped to the signed-in Provider; Customer pages are public token-addressed endpoints with no sign-in.
- Customer data (name, first phone, Job address) is copied onto the Estimate when it is created; the company block (logo, business name, phones, address) is read live from the Company profile.
- One Estimate per Job is enforced by the server, not only the UI; a second create answers a conflict, and the form then reopens the existing Estimate.
- An Estimate can't be created on a Job that already has an Invoice (`job.invoiced` on `jobId`, handled by the form like a locked Job: back to the Job, with the text as a toast). Until Epic 5 the "has an Invoice" answer comes from a placeholder port that always says no; Epic 5 replaces it with a real, Provider-scoped query.
- Create checks keep a fixed order, pinned by tests: not-found, locked or completed Job, existing Estimate (conflict), existing Invoice, then Line item and tax checks. A refused create saves nothing and uses no number.
- The client decides whether to show **Add estimate** from the Job's status and its Estimate summary (from Epic 5 also its Invoice), with no extra flag in the Job response; the server stays the authority.
- Tax name and rate are copied from the Provider's Tax settings when the Estimate is saved; Subtotal, Tax and Total are stored on the Estimate (money as `decimal(13,2)`). The money and rounding rules live in the Domain and the client's live totals use the same test cases; the Job's Estimate summary reads the stored Total.
- Line item limits live in one place in the Domain and are also enforced by the validator, and the quantity by a database CHECK; any new error code must be published to the client with a text, and the typed client regenerated from the OpenAPI contract.
- The same item limits are proposed for Invoices later (to be confirmed).
- The Customer page uses the Provider's business voice and header (business name, tap-to-call phones, address), never the product logo; last line "Problem with this document? Contact support@{product domain}."
- Link messages: invalid "This link isn't valid. Please check the email or contact the business that sent it."; canceled "This estimate was canceled. Questions? Call {business}: {phone}."; after an answer, a final message with no buttons, for example "You approved this estimate on 10/27/2026. {Business} will contact you to schedule."
- Approval creates a Draft Invoice with the same lines and tax on the Job.
- Estimate status chip colours: Draft neutral, Approved success, Not approved warning, Canceled danger.
- Tasks are built tests first: one commit with the failing tests, then one with the code, `openapi.json` and the regenerated client.

## UX & Interaction Patterns

- The Estimate editor is a bottom sheet opened by **Add estimate** in the Estimate part of the Job screen; single column on phones, form plus live Customer preview at 1024 px and wider. Actions: **Preview**, **Generate link**.
- A Line item row looks like a My Items row: round S/M badge, bold name with price below, Taxable / Not taxable chip on the right. Quantity uses a -/+ stepper that can be typed and stops at 999; price uses a decimal keypad with "$". Remove is inside the row editor, never a swipe. Grey hint under the price: "Changes in this estimate are not transferred to My Items."
- On the Job screen the Estimate part shows one row (at least 64 px high, one button): number and date on the left, total over the status chip on the right, then ›; a tap opens the Document view. With no Estimate it shows "No estimate yet." and **Add estimate** only on an Active Job with no Estimate (and, from Epic 5, no Invoice). The Jobs list row shows no Estimate status or amount. Draft actions there: Preview, Generate link / Copy link, Edit, Delete draft; a timeline lists events with dates and rejection comments. The Generate link button shows a spinner and is disabled while working. Destructive actions confirm with side-by-side buttons.
- Customer page: on a 360 px phone with up to 3 lines the header, Total and main button show without scrolling; longer ones keep the main button in a sticky bar. **Approve** turns into **Yes, approve** in the same spot; **Reject** opens "What would you like changed?" with **Send to {first name}**.
- Revise opens the editor with the Customer's comment pinned at the top ("{first name} asked: '...'").
- The Estimates and Invoices screen lists both separately, newest first: number, Customer, total, date, status chip; empty texts "No estimates yet." / "No invoices yet."
- No button or link label has a "+" sign or plus icon, including **Add estimate** and **Add item**.
- The Jobs list row never shows the Estimate status or amount; the Job screen has no sticky bar.
- The Estimates and Invoices screen is no longer reached from the Jobs screen, and More has no Lists group; where it is reached from is open.
- Keep every flow to as few taps as possible: the user is non-technical and on a phone.

## Cross-Story Dependencies

- Epic 5 must add the Invoice to the Job response and to the **Add estimate** rule, and replace the placeholder Invoice check on create; otherwise a Job with an Invoice shows **Add estimate** and Save is refused.
- Deleting a Draft brings back the empty Estimate part and **Add estimate**.
- Depends on Epic 3 (Job screen Estimate part and its empty state, Job cancel and reactivate, Job delete guards), the Item picker from Epic 2, and Epic 1 (Company profile, Tax settings, email verification).
- The create and line item stories feed every later story; the item picker, row editor and totals build on the server limits.
- Story 4.6 feeds the Draft Invoice in Epic 5. Story 4.11 also lists Invoices and extends the Customer and Job delete guards.
- Story 4.8, Sent status, Withdraw, Copy and "Needs you" cards are out of the MVP or Release 2.
- Open questions: whether a Draft stays editable after its link is generated and what a Version is; what an expired or older link shows and whether a new link can be generated; editing an Approved Estimate; the status after a revision; what is blocked before email verification; whether 0% tax is valid and the missing-tax prompt text; the default taxable state of a new line; the Generate/Copy control wording; where the Estimates and Invoices screen is reached from; what "shared" means for delete guards; "Created" (as built) or "Issued" on the Estimate row, and "Draft" or "Pending" on its chip.
