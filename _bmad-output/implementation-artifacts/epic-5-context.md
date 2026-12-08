# Epic 5 Context: Invoices

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Give the Provider a bill for every Job with as little typing as possible. An Invoice appears automatically as **Pending** when the Customer approves the Estimate. The Provider can also add one in a Job that has no Estimate, or from the Invoices tab of Estimates & Invoices. It is shared by one link that the Provider copies into any app, and the Customer pays or rejects it from that link with no sign-in. Once Paid, the Invoice is locked. This epic sits between Estimates (Epic 4) and getting paid (Epic 8, simulated payment and cash). It also feeds the Job's Profit (Epic 6), the reason the product exists.

## Stories

- Story 5.1: Invoice created automatically when the Estimate is approved
- Story 5.2: Add an invoice in a Job without an Estimate
- Story 5.3: Before and After Photos on an Invoice (Out of the MVP, do not build)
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

- **Invoice statuses:** Pending, Rejected, Paid, Canceled. There is no Draft, Sent or Void in the MVP. The server enforces these transitions:
  - created as Pending;
  - Pending → Paid, when the Customer pays on the simulated Payment page or the Provider taps Paid in cash;
  - Pending → Rejected, when the Customer rejects with a comment;
  - Rejected → Pending, when the Provider revises and saves;
  - Pending or Rejected → Canceled, when the Job is canceled;
  - Canceled → Pending, when the Job is moved back to Active;
  - only a Pending Invoice can be deleted;
  - a Paid Invoice can't be edited, deleted or canceled, and its screen has no buttons.
- **One Estimate and one Invoice per Job.** The Invoice's Customer name, address and phone come from the Job and can't be edited on the Invoice.
- **Where an Invoice can be added:**
  - in a Job with no Estimate and no Invoice; once an Invoice is added this way, the Job's Add estimate is inactive;
  - from the Invoices tab, by choosing an Active Job with no Estimate and no Invoice;
  - never from a Customer card;
  - never directly when the Job's Estimate is Pending or Rejected;
  - after the Customer approves, the Estimate is locked. If that Invoice is deleted, **Add invoice** creates a new Pending Invoice at once with the approved Estimate's items and tax.
- **Numbering:** each Provider has their own sequence, I-0001, I-0002 and so on. The number is given on first Save and is never reused after a delete. The Invoice shows "Created MM/DD/YYYY" in the Provider's time zone and "Due on receipt". Before Save, the form shows "Number and date after Save · Due on receipt".
- **Line items, tax and totals work exactly as on Estimates:**
  - items are picked from My Items; only the quantity changes;
  - at most 20 Line items, and Save needs at least one;
  - saved items are copies, so changes to My Items never change them and editing them never changes My Items;
  - the tax name and rate come from Tax settings;
  - tax applies to taxable lines only, rounded half-up to the cent;
  - quantity must be > 0 and unit price ≥ $0;
  - amounts are in USD. There are no discounts and no partial payments.
- **Link:**
  - **Generate link** becomes **Copy link**, which shows the toast "Link copied." and the line "The link works until MM/DD/YYYY.";
  - the link works for 7 days from Generate link; after that, Generate link makes the **same** link work another 7 days;
  - Revise and Save starts a new 7 days;
  - Paid and Rejected answers are always shown, with no 7-day limit;
  - one link always shows the latest version;
  - the app sends nothing to the Customer.
- **Customer link security:**
  - random tokens of at least 128 bits;
  - no sign-in;
  - Pay and Reject need a POST after a confirmation on the page;
  - link endpoints are rate-limited;
  - the Reject comment is required, up to 1,000 characters, and stored and shown as escaped plain text;
  - Private notes, Expenses and Profit are never exposed;
  - the page must open inside messaging and email apps.
- **Isolation:** another Provider's Invoice id returns not-found. An automated test proves it.
- **Save failure:**
  - the input stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**;
  - if the record changed on another device, Save is refused with "This was changed on another device. Reload to see the latest." and **Reload**.
- **Email:** the Provider gets an email when an Invoice is rejected (with the comment, as for Estimates) and when it is paid (Epic 8).
- **Performance:** on 4G at p75, Provider screens are usable within 3 s and Customer links within 2 s. This target is still an open question.
- **Out of the MVP:** Photos, copying an Invoice, sending by email, the "Pay directly" box, Void, and the Payments log.

## Technical Decisions

- There is no architecture document. Follow the existing Clean Architecture server and the Angular client patterns, and mirror the Estimate implementation (Epic 4) wherever a story says "as on Estimates". The Invoice reuses the same Line item, tax and totals rules, the same link-token mechanism, and the same Customer page states.
- Status machines are enforced on the server. The back end returns business error codes and the front end maps them to message texts. No message reveals system details.
- Changing the Job cascades to its documents:
  - canceling a Job cancels an Invoice that isn't Paid;
  - moving a Job back to Active sets its Estimate and Invoice to Pending; the Estimate's earlier approval no longer counts, and the link shows "This link has expired." until the Provider taps Generate link;
  - a Paid Invoice makes the Job Completed, and a Completed Job can't be canceled.
- Concurrency uses optimistic checks, so a stale Save is refused rather than overwriting newer data.
- Event times are stored in UTC and shown in the Provider's time zone, on Customer links too.
- The Payment page is simulated (Epic 8). It must be replaceable by a real gateway later without changing the Invoice model.

## UX & Interaction Patterns

- **Invoice screen (Provider):**
  - "‹ Job" or "‹ Invoices" depending on where it was opened;
  - the title "Invoice I-0001", with **Edit** in the header while the Invoice is Pending;
  - the status label;
  - a company block: logo or initials, business name, phone and address;
  - the Job title, "Created … · Due on receipt", and the For card with the Customer's details;
  - items with the S/M badge, "unit price × quantity" and the Taxable or Not taxable label;
  - Subtotal, the tax line and Total.
- **Invoice screen actions by status:**
  - Pending: **Paid in cash** (outlined, under Total) and **Generate link**, then **Copy link**;
  - Rejected: the Customer's comment on top and only **Revise**;
  - Paid: a "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" row, and no buttons;
  - Canceled: no buttons.
- **Status chip colours:** Pending grey, Rejected amber, Paid green, Canceled red.
- **Invoice form:**
  - add and edit forms are bottom sheets that become a centred dialog on desktop; the Item picker, Add new item and Choose job replace the sheet's content instead of stacking a new sheet;
  - nothing is saved until Save, with no autosave;
  - Cancel after a change asks the same unsaved changes question as My Items;
  - **Delete** (red outline) is under the totals in the form only;
  - the delete confirmation is "Delete this invoice?" with **Keep invoice** (filled blue, in focus) stacked above **Delete** (red).
- **Invoices tab:**
  - cards are grouped by created date, newest first: "Today", "Yesterday", then for example "Wed, Nov 25";
  - each card shows the Job title in bold, the total at the top right, the Customer, the address if any, "I-0003 · 11/23/2026", the status label and ›;
  - "Search invoices" (Customer or job), with a count line and no total;
  - "No invoices yet." when empty;
  - **Add invoice** is pinned at the bottom;
  - everything else mirrors the Estimates tab.
- **Customer Invoice page:**
  - the company header has the phone as a tap-to-call link;
  - Pending: **Reject** (outlined) next to **Pay $187.43** (filled, with the total);
  - after paying: "✓ Paid MM/DD/YYYY." and no buttons;
  - after rejecting: "You rejected this invoice on MM/DD/YYYY." and no buttons;
  - "This invoice was canceled." while the Job is Canceled;
  - "This link has expired." after 7 days, after a delete, or after the Job moves back to Active;
  - "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**;
  - "Couldn't load." with **Try again**;
  - no phone on the expired and canceled pages.
- **General rules:** US formats ($1,234.56, MM/DD/YYYY), tap targets of at least 48 px, and layouts that work at 200% zoom with large text.

## Cross-Story Dependencies

- Epic 5 needs Epic 4: Estimate approval, Line items, tax and totals, the link-token infrastructure, the Customer page states, the Estimates tab and Choose job. It also needs Epic 3: the Job screen's Invoice part, Job status changes, and the one-Estimate-per-Job rules.
- Story 5.1 is the base of the epic. 5.2 and 5.7 reuse the form from 5.8. 5.4 provides the link used by 5.10 to 5.12. 5.9 covers adding the Invoice again after an approved Estimate. 5.12 depends on 5.11.
- Epic 8 builds on this epic:
  - Story 8.2, the simulated Payment page, is opened by Pay in 5.10;
  - Story 8.3 sets Paid, makes the Job Completed and emails the Provider;
  - Story 8.9 adds **Paid in cash** on every Pending Invoice; a Rejected Invoice must be revised first.
- Epic 6 builds on this epic: Job Profit uses the Invoice amount before tax.
- The rejection email reuses the Estimate notification from Story 4.10.
