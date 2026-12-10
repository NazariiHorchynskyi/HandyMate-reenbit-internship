# Epic 4 Context: Estimates the Customer approves from a link

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider builds an Estimate for a Job (from the Job or from the Estimates list), shares it with one link, and gets the Customer's approval or rejection with a comment. The Customer needs no sign-in, and the app emails the Provider when the Customer answers. A Rejected Estimate is revised and shared again through the same link. This is the first document a Customer sees and the step before the Invoice. Approving an Estimate creates the Invoice automatically, so the whole "price the job, get a yes" flow has to stay as easy as replying to a text for a Provider of about 60 working on a phone.

## Stories

- Story 4.1: Estimate form from a Job
- Story 4.2: Line items on an Estimate
- Story 4.3: Tax and totals on an Estimate
- Story 4.4: Edit and delete a Pending Estimate
- Story 4.5: One Estimate per Job
- Story 4.6: Estimate screen and the link
- Story 4.7: Customer opens the Estimate link
- Story 4.8: Customer approves the Estimate
- Story 4.9: Customer rejects the Estimate
- Story 4.10: Email to the Provider when the Customer answers
- Story 4.11: Revise a Rejected Estimate
- Story 4.12: Estimate canceled with its Job
- Story 4.13: Estimates list in Estimates & Invoices
- Story 4.14: Add an Estimate from the Estimates list

## Requirements & Constraints

- A Job has at most one Estimate. No Estimate can be added once the Job has an Invoice. From the list, only Active Jobs with no Estimate and no Invoice can be chosen.
- The Customer's name, address and phone come from the Job and can't be edited on the Estimate.
- The Estimate is saved only with an explicit Save, as **Pending**. There is no autosave, no draft and no Preview.
- Each Provider has their own sequential numbers: E-0001, E-0002, and so on. A deleted number is never reused, so gaps are fine. The "Created" date is the first save, in the Provider's time zone.
- Line items: 1 to 20 per Estimate. Quantity is an integer of at least 1. Name, unit price and tax status are copied from the item and can't be edited in the row. Line items and My Items never affect each other after the copy.
- Subtotal is the sum of quantity × unit price. Tax is the rate × the sum of the Taxable lines only, rounded half-up to the cent. Total is Subtotal + tax. With no Taxable lines there is no tax line. The tax name and rate come only from Settings and are fixed on the Estimate when it is saved. An Estimate with Taxable lines can't be saved while the rate is unset or 0%.
- Only a Pending Estimate can be edited or deleted. A Rejected one changes only through Revise. Approved and Canceled Estimates are read-only.
- Link: one per Estimate, and it always shows the latest version. It works 7 days from Generate link. After that, Generate link makes the same link work another 7 days. Saving a Revise also starts a new 7 days. Approved and Rejected answers stay visible on the link with no 7-day limit. A deleted Estimate, or a Job moved back to Active, shows "This link has expired." until the Provider generates the link again.
- The app never sends anything to the Customer. The Provider copies the link and shares it themselves.
- The Customer must confirm Approve with a second step. Reject needs a comment of 1 to 1,000 characters. The date and time of the answer are recorded.
- When the Customer approves or rejects, the Provider gets an email at their account email: the Customer's name, the result and the estimate number in the subject, and the Job title, total and date in the body, plus the comment on a rejection. The email has no button. Bounced emails are ignored in the MVP.
- Customer pages show the support contact footer (whether it stays is still an open question). Private notes, Expenses and Profit never appear on Customer pages.
- US formats throughout (USD $1,234.56, MM/DD/YYYY), and customer pages show times in the Provider's time zone. A failed save keeps what was typed and shows "Couldn't save. Check your signal and try again. Nothing you typed is lost." with Try again.
- Not in the MVP: emailing Estimates, Resend or bounce handling, a Sent status, Withdraw, and copying an Estimate.

## Technical Decisions

- The Estimate status machine is enforced on the server:
  - Pending → Approved when the Customer approves; this also creates a Pending Invoice with the same items and tax.
  - Pending → Rejected when the Customer rejects.
  - Rejected → Pending on Revise and Save.
  - Any status → Canceled when the Job is canceled.
  - Canceled → Pending when the Job is moved back to Active; the earlier approval no longer counts.
  - Job Completed doesn't change the Estimate's status.
- Every Provider endpoint is scoped to the signed-in Provider, and an automated test proves isolation.
- Customer-link tokens are random and at least 128 bits. Opening a link never changes state: Approve and Reject are POSTs after an on-page confirmation. Link endpoints are rate-limited. Customer comments are stored and shown as escaped plain text.
- Event times are stored in UTC and shown in the Provider's time zone.
- The back end returns business error codes, the front end maps them to message texts, and no message reveals system details.
- Business limits are enforced on the server too: at most 20 Line items, quantity of at least 1, unit price of at least $0, and tax from 0 to 100%. There are no discounts.
- Provider emails go through the transactional email service from the product's verified domain (Mailpit locally).
- Deleting a Job whose Estimate is Pending deletes the Estimate as well.

## UX & Interaction Patterns

- The Estimate form is a full screen, never a sheet. Its pickers (Item picker, Add new item, Choose job) open as bottom sheets over it, which become centred dialogs on desktop. The form is laid out like the Customer's page: company block, "Estimate" with number, Job title and date, the For card, items, totals, then Cancel and Save fixed at the bottom. Before the first save it shows "Number and date after Save".
- Cancel or Back after a change asks the same unsaved-changes question as My Items.
- The Estimate screen shows the status label plus the Customer's view. Actions by status:
  - Pending: Edit in the header and Generate link, then "The link works until MM/DD/YYYY." and Copy link.
  - Approved: an "Approved on" row and no buttons.
  - Rejected: the comment pinned on top and Revise.
  - Canceled: no buttons.
- Back labels depend on where the screen was opened: "‹ Job" or "‹ Estimates".
- Status chips: Pending grey, Approved green, Rejected amber, Canceled red.
- Toasts ("Link copied.", "Saved to My Items.") show for 6 s above the buttons as a white card with a green check, are announced politely to screen readers, and never carry an action.
- The delete confirmation stacks its buttons: Keep estimate on top (filled blue, in focus) and Delete below it (red outline). The Approve confirmation offers Yes, approve and Not yet.
- Customer page states:
  - normal, with Reject (outlined) and Approve (filled)
  - answered, with no buttons
  - "This estimate was just updated." with Refresh
  - "This link has expired."
  - "This estimate was canceled."
  - "Couldn't load." with Try again
  
  The page is a single column, at most 640 px wide, and works inside messaging and email apps. On a 360 px phone, the header, Total and the main button fit on screen together for up to 3 items.
- The Estimates list groups cards by created date (Today, Yesterday, "Wed, Nov 25"). Search matches the Customer's name or the Job title, all words in any order, case-insensitive. A count line sits above the cards, and Add estimate is pinned at the bottom.
- Accessibility: tap targets of at least 48 px, an 18 px body font, layouts that work at 200% zoom, and no "+" in button labels.

## Cross-Story Dependencies

- From other epics:
  - Company profile, Tax settings and time zone (Epic 1)
  - My Items, the Add new item form and the Item picker (Epic 2)
  - the Job screen with its Estimate part, Job cancel and Move to Active, and Delete job (Epic 3)
  - the More menu and app shell (Epic 1)
- Approving an Estimate creates the Invoice (Epic 5, Story 5.1). An existing Invoice hides Add estimate, and the Invoices tab shares the Estimates & Invoices screen.
- Inside the epic:
  - Stories 4.1–4.3 build the shared form, and Stories 4.4, 4.11 and 4.14 reuse it.
  - Story 4.6 (the link) comes before the Customer page stories (4.7–4.9).
  - Story 4.10 depends on 4.8 and 4.9, and Story 4.11 on 4.9.
  - Story 4.12 relies on the Job status changes from Epic 3.
  - Story 4.14 extends Story 4.13's list and the Story 4.1 form with the Job field and Choose job.
