# Epic 5 Context: Invoices

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Give the Provider a bill for every Job with as little typing as possible. An Invoice is created automatically as **Pending** when the Customer approves the Estimate. The Provider can also add one in a Job that has no Estimate, or from the Invoices tab of Estimates & Invoices. The Provider shares it with one link that they copy into any app. The Customer pays or rejects it from that link without signing in. Once Paid, the Invoice is locked. This epic sits between Estimates (Epic 4) and getting paid (Epic 8: simulated payment and Paid in cash). Its amount before tax feeds Job Profit (Epic 6), which is the product's main differentiator.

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

- **Statuses:** Pending, Rejected, Paid and Canceled. The MVP has no Draft, Sent, Void or Overdue status. The server enforces these transitions:
  - an Invoice is Pending when created;
  - Pending → Paid when the Customer pays on the simulated Payment page or the Provider taps Paid in cash;
  - Pending → Rejected when the Customer rejects it with a comment;
  - Rejected → Pending when the Provider revises it and saves;
  - Pending or Rejected → Canceled when the Job is canceled;
  - Canceled → Pending when the Job moves back to Active.
- **What can change:** only a Pending Invoice can be edited or deleted. A Paid Invoice can't be edited, deleted or canceled, and its screen has no buttons.
- **One Estimate and one Invoice per Job.** The Customer's name, address and phone come from the Job and can't be edited on the Invoice.
- **Ways to create an Invoice:**
  - automatically when the Estimate is approved, with the Estimate's items and tax; the Estimate is then locked;
  - **Add invoice** in a Job that has no Estimate and no Invoice; the Job's **Add estimate** then becomes inactive;
  - from the Invoices tab, by choosing an Active Job that has no Estimate and no Invoice;
  - never while the Estimate is Pending or Rejected, and never from a Customer card;
  - if the Invoice of an approved Estimate is deleted, **Add invoice** creates a new Pending Invoice at once from the approved Estimate.
- **Numbering:** each Provider has a sequence I-0001, I-0002 and so on. A number is given on Save and is never reused after a delete. The Invoice shows "Created MM/DD/YYYY · Due on receipt". Before Save, the form shows "Number and date after Save · Due on receipt".
- **Line items, tax and totals** work exactly as on Estimates:
  - items are picked from My Items, and only the quantity can change;
  - an Invoice has 1 to 20 Line items;
  - saved Line items are copies, so they and My Items never change each other;
  - tax applies to taxable lines only and is rounded half-up;
  - quantity must be > 0 and unit price ≥ $0;
  - amounts are in USD, with no discounts and no partial payments.
- **The link:**
  - **Generate link** turns into **Copy link**, which shows "Link copied." and "The link works until MM/DD/YYYY.";
  - the link works for 7 days; after that, Generate link makes the **same** link work for another 7 days;
  - Revise followed by Save also starts a new 7 days;
  - Paid and Rejected answers are always shown, with no time limit;
  - one link always shows the latest version;
  - the app sends nothing to the Customer.
- **Customer link security:**
  - tokens are random, with at least 128 bits;
  - there is no sign-in;
  - Pay and Reject are POSTs after an on-page confirmation;
  - link endpoints are rate-limited;
  - the Reject comment is required, up to 1,000 characters, and stored and shown as escaped plain text;
  - Private notes, Expenses and Profit are never exposed;
  - the page must work inside messaging and email apps.
- **Isolation:** another Provider's Invoice id returns not-found, and an automated test proves it.
- **Save failure and concurrency:**
  - if Save fails, the input stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**;
  - a stale Save is refused with "This was changed on another device. Reload to see the latest." and **Reload**.
- **Email:** the Provider is emailed when an Invoice is rejected (with the comment, as for Estimates) and when it is paid (Epic 8).
- **Performance (assumption, still open):** on 4G at p75, Provider screens should be usable within 3 s and Customer links within 2 s.
- **Out of the MVP:** Photos, copying an Invoice, sending by email, the "Pay directly" box, Void and the Payments log.

## Technical Decisions

- There is no architecture document, so mirror the Estimate implementation (Epic 4) wherever a story says "as on Estimates". This covers the Line item, tax and totals rules, the link token with its 7-day expiry and renewal, the Customer page states, the list tab and Choose job.
- The server enforces the status machine. It returns business error codes, and the client maps them to message texts. No message reveals system details.
- Job changes cascade to the Job's documents:
  - canceling a Job cancels an Invoice that isn't Paid;
  - moving a Job back to Active sets its Estimate and Invoice to Pending, and the earlier approval no longer counts;
  - after a Job moves back to Active, the link shows "This link has expired." until Generate link;
  - a Paid Invoice makes the Job Completed, and a Completed Job can't be canceled.
- Times are stored in UTC and shown in the Provider's time zone, on Customer pages too.
- The Payment page is simulated. A real gateway must be able to replace it later without changing the Invoice model.

## UX & Interaction Patterns

- **Invoice screen (Provider):**
  - the back link is "‹ Job" or "‹ Invoices", depending on where the Invoice was opened;
  - the title is "Invoice I-0001";
  - below come the status label, the company block (logo or initials, business name, phone, address), the Job title in bold, "Created … · Due on receipt" and the For card;
  - each item shows its S/M badge, "unit price × quantity" and Taxable / Not taxable;
  - then come Subtotal, the tax line and Total.
- **Actions by status:**
  - Pending: **Edit** in the header, **Paid in cash** (outlined, full width, under Total) and **Generate link** (then **Copy link**);
  - Rejected: the Customer's comment on top ("{Customer} asked: …") and only **Revise**;
  - Paid: a "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" row, and no buttons;
  - Canceled: no buttons.
- **Status chips:** Pending grey, Rejected amber, Paid green, Canceled red.
- **Invoice form:**
  - nothing is saved until **Save**, and there is no autosave;
  - Cancel after a change asks the same unsaved changes question as My Items;
  - each line has − / + and ×, and **Choose items** opens the multi-select Item picker with **Add new item**;
  - **Delete** (red outline) is under the totals, in the form only;
  - the delete pop-up "Delete this invoice?" has **Keep invoice** (filled, in focus) stacked above **Delete** (red);
  - the form mirrors the Estimate form, but the planning docs still call the Invoice editor a bottom sheet (a centred dialog on desktop), and its desktop look was left to this epic.
- **Invoices tab:**
  - cards are grouped by created date, newest first: "Today", "Yesterday", then for example "Wed, Nov 25";
  - each card shows the Job title in bold, the total with tax, the Customer, the address if there is one, "I-0003 · 11/23/2026", the status and ›;
  - "Search invoices" searches by Customer or job, with a count line and no total;
  - the empty state is "No invoices yet.";
  - **Add invoice** is pinned at the bottom.
- **Customer Invoice page:**
  - the company header has a tap-to-call phone;
  - a Pending Invoice shows **Reject** (outlined) next to **Pay $187.43** (filled), which opens the simulated Payment page;
  - after paying: "✓ Paid MM/DD/YYYY.";
  - after rejecting: "You rejected this invoice on MM/DD/YYYY.";
  - while the Job is Canceled: "This invoice was canceled.";
  - after 7 days, a delete, or the Job moving back to Active: "This link has expired.";
  - when the Provider changes the Invoice: "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**;
  - when the page can't load: "Couldn't load." with **Try again**;
  - the expired and canceled pages show no phone;
  - the page is a single column, at most 640 px wide.
- **General:** US formats ($1,234.56, MM/DD/YYYY), sentence case, tap targets of at least 48 px, and layouts that work at 200% zoom.

## Cross-Story Dependencies

- **Earlier epics:** Epic 5 builds on Epic 4 (Estimate approval, Line items, tax and totals, link tokens, Customer page states, the Estimates & Invoices screen, Choose job) and Epic 3 (the Job screen's Invoice part, Job status changes, one Estimate per Job).
- **Inside the epic:**
  - Story 5.1 is the base;
  - Stories 5.2 and 5.7 reuse the form from Story 5.8;
  - Story 5.4's link serves Stories 5.10 to 5.12;
  - Story 5.12 depends on Story 5.11.
- **Epic 8:**
  - Pay in Story 5.10 opens the simulated Payment page (Story 8.2);
  - Story 8.3 sets the Invoice to Paid, completes the Job and emails the Provider;
  - Story 8.9 adds **Paid in cash**, which also covers checks; a Rejected Invoice must be revised first.
- **Epic 6:** Job Profit uses the Invoice amount before tax; a Canceled Job's Profit uses the canceled Invoice.
- **Email:** the rejection email reuses the Estimate notification from Story 4.10.
