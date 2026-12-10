# Epic 5 Context: Invoices

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Give the Provider a bill for every Job with as little typing as possible. An Invoice appears automatically as **Pending** when the Customer approves the Estimate. The Provider can also add one in a Job that has no Estimate, or from the Invoices tab of Estimates & Invoices. It is shared by one link that the Provider copies into any app, and the Customer pays or rejects it from that link with no sign-in. Once Paid, the Invoice is locked. The epic sits between Estimates (Epic 4) and getting paid (Epic 8, simulated payment and cash), and feeds Job Profit (Epic 6). No architecture document exists, so the gap is covered by mirroring Epic 4.

## Stories

- Story 5.1: Invoice created automatically when the Estimate is approved
- Story 5.2: Add an invoice in a Job without an Estimate
- Story 5.3: Before and After Photos on an Invoice (out of the MVP, do not build)
- Story 5.4: Invoice screen, Generate link and Copy link
- Story 5.5: Paid Invoice locked; Invoice canceled with its Job and back to Active
- Story 5.6: Invoices list in Estimates & Invoices
- Story 5.7: Add an invoice from the Invoices list
- Story 5.8: Edit a Pending Invoice, choose and add items
- Story 5.9: Delete a Pending Invoice and add it again
- Story 5.10: Customer opens the Invoice link and pays
- Story 5.11: Customer rejects the Invoice
- Story 5.12: Revise a Rejected Invoice

## Requirements & Constraints

- **Statuses:** Pending, Rejected, Paid, Canceled (no Draft, Sent or Void). Server-enforced transitions:
  - created as Pending;
  - Pending to Paid (Customer pays on the simulated page, or Provider taps Paid in cash);
  - Pending to Rejected (Customer comment);
  - Rejected to Pending (Provider revises and saves);
  - Pending or Rejected to Canceled (Job canceled);
  - Canceled to Pending (Job moved back to Active);
  - only Pending can be deleted; Paid can't be edited, deleted or canceled and has no buttons.
- **One Estimate and one Invoice per Job.** Customer name, address and phone come from the Job and aren't editable on the Invoice.
- **Where an Invoice can be added:**
  - in an Active Job with no Estimate and no Invoice (the Job's Estimate part then shows "No estimate." and no Estimate can be added);
  - from the Invoices tab, choosing such a Job; never from a Customer card;
  - never directly when the Estimate is Pending or Rejected;
  - if the Job gets an Estimate while the form is open, Save is refused, the form closes and the Job shows the toast "This job already has an estimate.";
  - after approval, if the Invoice is deleted, **Add invoice** creates a new Pending Invoice at once from the approved Estimate's items and tax.
- **Estimate and Invoice coupling:**
  - once an Invoice exists the Estimate can't be edited; a Pending or Rejected Estimate shows "To change this estimate, delete the invoice first." and no Edit or Revise, which return after the Invoice is deleted;
  - when the Job already has an Invoice, a repeated Estimate approval creates no new Invoice and a rejection leaves the Invoice Pending; the Invoice can be paid whatever the Estimate's status.
- **Numbering:** per-Provider sequence I-0001, I-0002; given on first Save, never reused after delete. Shows "Created MM/DD/YYYY · Due on receipt" (Provider's time zone); before Save "Number and date after Save · Due on receipt".
- **Line items, tax, totals work as on Estimates:** picked from My Items; only quantity changes; up to 20 lines, at least 1 to Save; saved lines are copies (My Items and Invoice never change each other); tax name and rate from Tax settings, taxable lines only, rounded half-up to the cent; quantity > 0, price >= $0; USD; no discounts, no partial payments; no Photos.
- **Link:** **Generate link** becomes **Copy link** (toast "Link copied.", line "The link works until MM/DD/YYYY."). It works 7 days; after that Generate link revives the **same** link for another 7 days. Revise and Save starts a new 7 days. Paid and Rejected answers have no time limit. One link always shows the latest version. The app sends nothing to the Customer.
- **Customer link security:** random tokens of at least 128 bits, no sign-in, Pay and Reject by POST after on-page confirmation, rate-limited endpoints, Reject comment required up to 1,000 characters stored and shown as escaped plain text, never expose Private notes, Expenses or Profit, page opens inside messaging and email apps.
- **Isolation:** another Provider's Invoice id returns not-found; an automated test proves it.
- **Save failure:** input stays with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**; a stale record is refused with "This was changed on another device. Reload to see the latest." and **Reload**.
- **Email:** the Provider is emailed on rejection (with the comment, as for Estimates) and on payment (Epic 8).
- **Performance:** on 4G at p75, Provider screens usable within 3 s and Customer links within 2 s (open question).
- **Out of the MVP:** Photos, copying an Invoice, sending by email, "Pay directly" box, Void, Payments log.

## Technical Decisions

- Mirror the Estimate implementation (Epic 4) wherever a story says "as on Estimates": same Line item, tax and totals rules, link-token mechanism and Customer page states. Back end returns business error codes; the front end maps them to texts that reveal no system details.
- Job changes cascade to documents:
  - canceling a Job cancels a non-Paid Invoice;
  - moving a Job back to Active sets Estimate and Invoice to Pending, the Estimate's earlier approval no longer counts, and the link says "This link has expired." until Generate link is tapped;
  - a Paid Invoice makes the Job Completed, and a Completed Job can't be canceled.
- Optimistic concurrency: a stale Save is refused. Times are stored in UTC and shown in the Provider's time zone, including on Customer links.
- The Payment page is simulated and must be replaceable by a real gateway without changing the Invoice model.

## UX & Interaction Patterns

- **Provider Invoice screen:** "‹ Job" or "‹ Invoices" per entry point; title "Invoice I-0001" with **Edit** while Pending; status label; company block (logo or initials, name, phone, address); Job title, created line, For card; items with S/M badge, "unit price × quantity", Taxable or Not taxable; Subtotal, tax, Total.
- **Actions by status:**
  - Pending: **Paid in cash** (outlined, under Total, with or without a link) and **Generate link** then **Copy link**;
  - Rejected: Customer comment on top ("{Customer} asked: …"), only **Revise**;
  - Paid: "Paid MM/DD/YYYY" (or "Paid in cash") row, no buttons;
  - Canceled: no buttons.
- **Chips:** Pending grey, Rejected amber, Paid green, Canceled red.
- **Form:** bottom sheet, centred dialog on desktop; Item picker, Add new item and Choose job replace the sheet's content. Each line has − / + and ×; **Choose items** opens the multi-select Item picker with **Add new item**. The form mirrors the Estimate form; the planning docs still call it a bottom sheet, and its desktop look was left to this epic. No autosave; Cancel after a change asks the My Items unsaved-changes question. **Delete** (red outline) sits under the totals in the form only; confirmation "Delete this invoice?" with **Keep invoice** (filled, focused) above **Delete** (red). Revise opens the form with the Customer's comment pinned and Save active even with no changes.
- **Invoices tab:** cards grouped by created date newest first ("Today", "Yesterday", "Wed, Nov 25"); card shows bold Job title, total top right, Customer, address if any, "I-0003 · 11/23/2026", status, ›. "Search invoices" (Customer or job) with a "3 invoices" count and no total; empty state "No invoices yet."; **Add invoice** pinned at the bottom. New invoice form has a **Job \*** field "Choose job ›", listing only Active Jobs with no Estimate and no Invoice, same flow as Estimates.
- **Customer page:**
  - company header with tap-to-call phone;
  - Pending: **Reject** (outlined) and **Pay $187.43** (filled, with total);
  - Reject opens a sheet "What would you like changed?";
  - after pay: "✓ Paid MM/DD/YYYY."; after reject: "You rejected this invoice on MM/DD/YYYY."; both with no buttons;
  - "This invoice was canceled." while the Job is Canceled;
  - "This link has expired." after 7 days, after a delete, or after the Job returns to Active;
  - updated banner "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**;
  - load failure "Couldn't load." with **Try again**;
  - no phone on expired and canceled pages;
  - a single column, at most 640 px wide.
- **General:** US formats ($1,234.56, MM/DD/YYYY), sentence case, tap targets at least 48 px, layouts work at 200% zoom.

## Cross-Story Dependencies

- Needs Epic 4 (Estimate approval, Line items, tax and totals, link tokens, Customer page states, Estimates tab, Choose job) and Epic 3 (Job screen's Invoice part, Job status changes, one-Estimate-per-Job rules).
- 5.1 is the base. 5.2 and 5.7 reuse the form from 5.8. 5.4 provides the link used by 5.10 to 5.12. 5.9 re-adds an Invoice after an approved Estimate. 5.12 depends on 5.11. 5.5 constrains Estimate behaviour (5.1, Epic 4).
- Epic 8 builds on this: 8.2 simulated Payment page opened by Pay in 5.10; 8.3 sets Paid, completes the Job and emails the Provider; 8.9 adds **Paid in cash** on every Pending Invoice (a Rejected one must be revised first).
- Epic 6: Job Profit uses the Invoice amount before tax; a Canceled Job's Profit uses the canceled Invoice. The rejection email reuses the Estimate notification (Story 4.10).
