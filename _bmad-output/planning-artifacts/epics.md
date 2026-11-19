---
status: final
stepsCompleted: [1, 2, 3, 4]
inputDocuments:
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md' # version 6, 2026-11-06
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/addendum.md'
  - '_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/DESIGN.md' # from commit 18bf9d6 "merge"
  - '_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/EXPERIENCE.md' # updated 2026-11-03
  - '_bmad-output/planning-artifacts/Decisions_meeting_2026.10.30.md' # cited as "M30 D-n"
  - '_bmad-output/planning-artifacts/#1 Additional answers.md' # cited by OQ number
  - '_bmad-output/planning-artifacts/Tax settings_2026.11.02.md' # cited as "TAX-n"
  - '_bmad-output/planning-artifacts/#2_Decisions_meeting_2026.11.05.md' # cited as "M05 D-n"
  - '_bmad-output/planning-artifacts/#2_Client Meeting_2026.11.05.pdf' # slides; cited as "M05 slide n"
  - '_bmad-output/planning-artifacts/#2_Client meeting notes_2026.11.05.md' # transcript; cited as "M05 hh:mm:ss"
  - '_bmad-output/planning-artifacts/#3_Decisions_meeting_2026.11.12.md' # cited as "M12 D-n"
  - '_bmad-output/planning-artifacts/#3_Client Meeting Pres_2026.11.12.pdf' # slides; cited as "M12 slide n"
  - '_bmad-output/planning-artifacts/#3_Client Meeting Notes_2026.11.12.md' # transcript; cited as "M12 hh:mm:ss"
  - '_bmad-output/planning-artifacts/Updated error messages_2026.11.13.md' # QA findings on Story 1.2; cited as "EM13 §n"
  - '_bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md' # Stories 2.4–2.5 approved by the client 2026-11-19 (PDF My Items_2026.11.19.pdf); cited as "MI19 2.x §n"
notes:
  - 'No architecture document exists. Agreed with the user on 10/28/2026 to proceed without it; stories that need a technical decision are tagged [NEEDS-ARCH].'
  - 'Inline [OQ-n] tags come from PRD §11 and mark requirements built on unconfirmed client answers.'
  - 'Updated 2026-11-03 per the client meeting of 30 Oct 2026 (Decisions_meeting_2026.10.30.md) and follow-up answers (#1 Additional answers.md, Tax settings_2026.11.02.md). [DEV DECISION] marks a choice left to the developers.'
  - 'Updated 2026-11-03 per #1 Additional answers.md: OQ-3 closed, OQ-24 withdrawn, OQ-39 notes.'
  - 'Updated 2026-11-06 per the client meeting of 5 Nov 2026 (#2_Decisions_meeting_2026.11.05.md, slides #2_Client Meeting_2026.11.05.pdf, transcript #2_Client meeting notes_2026.11.05.md): Epic 1 field rules, Company profile email, required-field asterisks, password show/hide, bell placeholder, tax 0–100%, time zone detection, refresh token revocation.'
  - 'Updated 2026-11-06 per the 26 Oct 2026 call (T 27:03, T 48:16, T 57:49, T 51:40): cash and check recording removed (FR51, FR52; Stories 5.5 and 5.6 removed, Payments log moved to Story 8.8, Epic 5 Stories renumbered), OQ-1 and OQ-28 withdrawn, OQ-42 added.'
  - 'Updated 2026-11-13 per the client meeting of 12 Nov 2026 (#3_Decisions_meeting_2026.11.12.md, slides #3_Client Meeting Pres_2026.11.12.pdf, transcript #3_Client Meeting Notes_2026.11.12.md) and Updated error messages_2026.11.13.md: Confirm password on sign-up and reset, sign-in and reset messages, account-not-found rule, sign-out and after-reset behaviour, logo up to 1 MB, Customer field rules with On-site contact, duplicate phone warning, Customer list rules, archive instead of delete, dark theme request (OQ-43), Story 1.2 AC2 and AC3 texts.'
  - 'Updated 2026-11-19 per the client-approved My Items stories (stories/My Items_Stories_2026.11.19.md, PDF My Items_2026.11.19.pdf): My prices renamed My Items; Type (Service / Material) with an S / M badge; three-dot menu; multi-select Item picker; destructive confirm dialog with side-by-side buttons; search from the first character app-wide (FR12, FR16, FR17, UX-DR8, UX-DR15, UX-DR20, UX-DR45, UX-DR46; Stories 2.2, 2.4, 2.5). Product name HandyMate agreed with the client on 2026-11-18.'
---

# camp-2026-mmartsinko - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for camp-2026-mmartsinko (HandyMate; name agreed with the client on 2026-11-18), decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

## Requirements Inventory

### Functional Requirements

*Trace notation (BL-1): `T m:ss` = 26 Oct 2026 call timestamp; `TN Q-n` / `TN A-n` = module-4 team record of a client answer; `[ASSUMPTION]` = written by the AI agent while drafting the documents, not stated by the client; `M05 D-n` / `M05 slide n` / `M05 hh:mm:ss` = 5 Nov 2026 client meeting: decision, slide or transcript timestamp; `M12 D-n` / `M12 slide n` / `M12 hh:mm:ss` = 12 Nov 2026 client meeting: decision, slide or transcript timestamp; `EM13 §n` = section of Updated error messages_2026.11.13.md; `[ASSUMPTION — OQ-n]` = assumption covered by open question OQ-n (PRD §11); "Open: OQ-n" = undecided, not built in v1. Rules are carried verbatim from PRD v3 §4.*

**4.1 Account, onboarding and Company profile** (T 1:28:27, T 1:44:12; UJ-1)

FR1: A Provider can sign up with email and password, verify the email, sign in, sign out, reset a forgotten password and change their password. Email and password only, no Google, Apple or phone code (M30 D12).
- Password at least 8 characters, with at least one capital letter and one digit; special characters allowed, not required (M30 D2).
- Email confirmation link expires within 5 to 60 minutes; the developers set the value (M30 D5).
- Sign up and reset: the password is entered twice (Confirm password), and both entries must match (M12 D1, D2).
- Sign in: if no account exists for the email, "We couldn't find an account with that email."; if the password is wrong, "Email or password is incorrect.", without saying which part is wrong (M12 D3, D4; NFR26).
- Every password field has a show/hide toggle (M05 D6).
- Change password: current password, new password and the new password again; the new one must differ from the current one; the Provider stays signed in (M05 slide 11).
- Out of scope: changing the account email (M30 D8).
- Reset link expires after 60 minutes. Reset request: if the account exists, "Check your email" and the reset email is sent; if not, "We couldn't find an account with that email." with a Create an account link, and no email is sent (M12 D4).
- Sign out ends the session on this device and in all its browser tabs; other devices stay signed in. After a reset, other sessions end, the email is marked verified and a "password changed" email is sent (M12 slide 2).
- No Document can be sent until the account email is verified `[ASSUMPTION]`.

FR2: After sign-up, onboarding asks only for a business or brand name and at least one current phone number; everything else can be added later `[ASSUMPTION about the onboarding order]`. The phone is required (T 1:28:27, T 1:44:12).
- No Document can be sent until both are filled in.
- Onboarding can be skipped; the details can be filled in later in the Company profile (M30 D7).

FR3: A Provider can edit the Company profile and settings:
- business or brand name, required: up to 30 characters; Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (M05 slides 7–8);
- one or two phone numbers, at least one required: 10 digits, without the +1 country code (T 1:28:27; M05 slides 7–8);
- address, optional: up to 100 characters, the same characters as the business name (T 1:44:12; M05 slide 7);
- email, optional: pre-filled with the sign-up email, editable (M05 D3);
- logo, optional: JPG or PNG, up to 1 MB (M05 slide 7; M12 D8);
- Tax settings that pre-fill every new Document (T 29:34, T 43:06; TN Q-27): tax name (up to 30 characters; Latin letters, spaces and - . , ' & / ( ); no digits) and rate (0–100%, up to 3 decimal places, no extra zeros); both required; 0% clears the name (M05 slide 9); tax is added on top (TAX-1); which Line items are taxed is set on the Document (FR27, TAX-2); no "deducted" option (team decision). OQ-39 may add a "new items taxable by default" setting;
- time zone, detected once from the phone settings at the first sign-in and editable; Eastern Time by default outside the U.S., with a message (M05 slide 10).
- Company profile changes apply to unsent and new Documents; sent Versions keep their details (FR29; M05 slide 8). Tax changes apply to new Documents (M05 slide 9). A time zone change leaves existing Visits and dates of sent Documents unchanged (M05 slide 10).
- Out of scope: license number (T 1:28:27).

FR4: Every Document shows the business name, logo if set (otherwise the business initials), phone numbers, address if set and email if set (T 1:28:27, T 1:44:12; M05 slide 7, D3).

**4.2 Trial, Subscription and access** (T 35:17, T 1:36:34; UJ-7)

FR5: Every new account gets a 14-day Trial with full access, starting at sign-up (T 35:17; BR-2). No payment details are asked `[ASSUMPTION — OQ-7]`.
- The Trial ends 14 × 24 hours after sign-up.
- From day 11 the app shows the days left `[ASSUMPTION]`.

FR6: A Provider can buy the single Subscription plan in the app, during or after the Trial (T 1:36:34). Price and billing period per BR-3 `[OQ-6]`.
- Subscribing during the Trial doesn't shorten it; billing starts when the Trial ends `[ASSUMPTION]`.

FR7: A Provider can cancel the Subscription in no more than 3 taps. Access continues to the end of the paid period, then the account switches to Read-only mode `[ASSUMPTION]`.

FR8: If a renewal payment fails, the Provider sees a "Payment failed, update your card" banner and gets a Notification. After a 7-day grace period the account switches to Read-only mode `[ASSUMPTION]` (BR-18).

FR9: In Read-only mode the Provider can sign in and view everything; they can't create, edit, send, delete or record anything for Customers, Catalog items, Jobs, Visits, Documents, Payments or Expenses (T 52:45).
- They can subscribe and change password and billing details `[ASSUMPTION]`.
- Every blocked action shows "Subscribe to continue".
- Customer links already sent keep working: Customers can still view, approve, reject and pay `[ASSUMPTION — OQ-12]`.

FR10: When a Read-only Provider subscribes, full access returns at once with all data intact (T 52:45).

**4.3 Customers** (T 49:25, T 1:10:10; UJ-1, UJ-5)

FR11: A Provider can create and edit a Customer card (T 1:10:10) with:
- name, required: one field for first and last name, up to 100 characters, any letters including accents (M12 slide 6);
- email, required: Documents are sent only by email, and Customers without email aren't added (team decision, OQ-3; M12 D7);
- up to 3 phone numbers, optional: exactly 10 digits without +1; a pasted +1 is removed (M12 slide 6);
- up to 3 Addresses, optional: up to 250 characters, # allowed, each with a label Home, Rental, Work or Other; Other is up to 20 characters (T 1:10:10; M12 slide 6);
- On-site contact, optional: whoever meets the Provider on site, with a name and a phone that follow the Name and Phone rules (M12 slides 5–6, D7);
- Private notes, optional: up to 1,000 characters, with a counter from 900 (T 1:10:10; M12 slide 6).
- Required fields are marked with an asterisk (M12 slide 5).
- If a phone number already belongs to another Customer, a short warning lets the Provider open the existing Customer or save anyway (M12 D5).
- Documents are emailed to the Customer's email (T 1:27:33, M30 00:03:33).
- Open: Customer history and call or message actions on the card (OQ-38).
- Out of scope: importing phone contacts (T 49:25).

FR12: A Provider can list Customers, sorted A–Z by name, and search them by part of a name or phone number as they type (M12 slide 7). Search starts from the first character; this rule is the same for search everywhere in the app (MI19 2.4 §2.2).

FR13: Private notes never appear on a Document, Version, email or Customer link `[ASSUMPTION — follows from "private"]`.

FR14: From a Customer card, a Provider can start a new Job, Estimate or Invoice with the Customer's details filled in (T 50:02, T 50:29).

FR15: A Provider can delete a Customer card after a confirmation; this also deletes their remaining Jobs, Visits, draft Documents and Expenses. A Customer with a sent Estimate or Invoice can't be deleted: the Provider can archive them instead, which hides them from the list and search while their Documents, Payments and links keep working, and can restore them later. The archive flow is agreed in detail when Invoices are planned (M12 D6, slides 8–9).

**4.4 Catalog** (T 41:04, T 42:33)

FR16: A Provider can create, edit and delete Catalog items in My Items, each with an Item name, a Unit price, a Type (Service / Material) and a Tax status (Taxable / Not taxable). The Catalog starts empty (T 42:33; MI19 2.4 §1).
- Editing or deleting a Catalog item doesn't change Line items in Estimates and Invoices already created (MI19 2.4 §1, §5).
- Item names don't have to be unique (MI19 2.4 §1).
- Out of scope: preloaded items (T 42:33), multiple catalogs (T 41:04), templates (T 47:21). The Provider sets each item's price; parts costs are logged as Expenses (FR57). OQ-24 withdrawn: not applicable (T 41:04, T 42:33).

FR17: While adding Line items, a Provider can select one or several Catalog items at once, or add a new item and save it to My Items in the same step (T 41:04; MI19 2.5 §1).

**4.5 Jobs and Visits** (T 1:57:01, T 1:58:34; UJ-1, UJ-3, UJ-5, UJ-6)

FR18: A Provider can create a Job for a Customer and edit its title and details (T 1:57:01).

FR19: Creating an Estimate or Invoice outside a Job puts it on a Job automatically `[ASSUMPTION — OQ-4]`.
- If the Customer has an open Job (not Completed or Cancelled) with no Document of that type, the app first asks "Add to the open Job '{title}'?". For an Invoice, a Job whose Estimate is Sent isn't offered (FR38). Otherwise a new Job in status Created is made `[ASSUMPTION — OQ-4]`.
- At most one non-Cancelled Estimate and one non-Void Invoice per Job `[ASSUMPTION — OQ-4]`.

FR20: A Provider can set a Job's status by hand: Created, Scheduled, In progress, Completed (T 1:58:34) or Cancelled `[ASSUMPTION — OQ-9]`. Any status can go to any other (T 1:58:34).
- Each move to Completed records a completion date and time; moving away from Completed clears it `[ASSUMPTION]`.
- Open: Joist-style statuses Active / Complete instead (OQ-30).

FR21: When a Job's Invoice becomes Paid, the Job changes to Completed automatically (T 1:58:34).
- Open: whether the app also asks "Is the Job completed?" (OQ-33).

FR22: A Provider can add, edit and delete Visits on a Job. Each Visit has:
- a date;
- a start and end time on the same day, with the end after the start (T 1:02:40);
- a type: Estimate visit or Work visit;
- an Address from the Customer card, or a one-off address;
- optional details.
- Times are stored as local time in the Provider's time zone.
- Overlapping Visits are allowed and shown with a warning `[ASSUMPTION]`.
- Open: Visit without a Job (OQ-31); add a Visit to the phone's calendar (OQ-34).
- Out of scope: calendar invites for the Customer (T 1:05:43), repeating Visits `[OQ-10]`.

FR23: The Job screen shows the Customer, the Visits, the Estimate and the Invoice so the Provider can compare them (T 1:57:01), the Expenses, and Profit (FR58). Comparison rules `[ASSUMPTION — layout]`:
- Estimate and Invoice side by side;
- each Invoice Line item copied from the Estimate keeps a link to its source line;
- lines marked Added, Removed or Changed (quantity or price), with the difference in total;
- with only one Document, it's shown alone.

FR24: A Provider can list Jobs filtered by status; Completed and Cancelled Jobs are hidden by default `[ASSUMPTION]`.
- Each row shows the Customer, Job title, status and amount: the Invoice total, or the Estimate total if there's no Invoice yet `[ASSUMPTION]` (TN A-15).

FR25: A Provider can delete a Job only if it has no sent Document and no Payment. This deletes its Visits, draft Documents and Expenses, after a confirmation `[ASSUMPTION — OQ-42]`.

**4.6 Estimates** (T 44:08, T 1:32:28, T 1:35:20; UJ-1, UJ-2)

FR26: A Provider can create an Estimate (T 44:08, T 47:21, T 50:29): from scratch; from a Customer card; by copying any earlier Estimate. If the Customer of the copied Estimate is archived, the copy's Customer field is empty (M12 D6).
- A copy brings the Line items and tax, but not the status, comments or Customer links. It goes onto a new Job unless started inside a Job that has no Estimate or whose Estimate is Cancelled `[ASSUMPTION]`.

FR27: Each Line item is picked from the Catalog or typed in, with quantity and unit price editable on the Document. Tax name and rate are pre-filled from Tax settings (FR3) and changeable on this Document only (T 43:06, T 43:17; TAX-4); Estimates and Invoices work the same (TAX-3). The Document shows subtotal, tax (with its name) and total in USD:
- each Line item is marked taxable or not taxable (TAX-2);
- tax is calculated on the taxable Line items only and added on top (TAX-1);
- Open: whether a new Line item is taxable by default (OQ-39);
- tax rounded half-up to the cent `[ASSUMPTION]` (BR-13);
- quantity > 0, unit price ≥ $0 `[ASSUMPTION]`; tax 0–100% (BR-13; M05 slide 9).
- Out of scope: discounts (T 1:33:00), deposits (T 48:16), several price options (T 1:31:18), Photos on Estimates (T 44:08).

FR28: A Provider can send an Estimate to the Customer's email in one tap. This creates a Version, and the email carries a Customer link to it (T 1:27:33, T 1:32:28, M30 00:03:33).
- When the email service accepts the message, the status becomes Sent. If it refuses, the status stays Draft and the reason is shown.
- A later bounce marks the Version Not delivered and sends a Notification (FR56).
- Resend emails the same Customer link to the Customer's current email without creating a new Version.
- An Estimate has no work date; the date is agreed outside the app and lives only on the Visit (T 1:01:54; TN Q-44).
- Open: validity period and notes field (OQ-35); preview "through the Customer's eyes" (OQ-36).

FR29: Every send of a Document stores an unchanged Version (Line items, tax, totals, Company profile, Customer name, email and Address). The Customer link points to that Version. When a newer Version is sent, older links show "This document was updated. Check your email for the latest version", with no prices and no action buttons `[ASSUMPTION]`.
- The Provider can view earlier Versions read-only `[ASSUMPTION]`.
- Each Customer response records the Version, date and time, IP address, browser and any comment `[ASSUMPTION]` (addendum: electronic acceptance).

FR30: Through the Customer link, the Customer sees the Version (Company profile, Line items, tax and total) on any phone or computer, with no account or login (T 1:43:24).

FR31: On the Customer link, the Customer can tap Approve, or Reject with a comment explaining what's wrong (T 21:33, T 1:35:20). Each needs a second confirmation tap. No signature or name entry (T 21:33).
- The rejection comment is required, plain text, up to 1,000 characters `[ASSUMPTION: the client said "we ask the customer to fill in the field"]`.
- After a response, the link shows the result and no buttons.
- No counter-offer field: the Customer can't propose a price or a Visit date (BR-19; T 1:33:00, T 1:01:54; TN Q-22, Q-36, Q-39, Q-44).

FR32: When a Customer approves or rejects, the Provider gets a Notification (FR56) with the Customer, the result, the total and any comment. An approval prompts them to schedule the work (T 1:01:54).

FR33: Before the Customer responds, a Provider can withdraw a Sent Estimate. It returns to Draft and its link shows "This estimate was withdrawn" `[ASSUMPTION]`.

FR34: A Provider can edit a Rejected Estimate, with the Customer's comment shown, and send it as a new Version (T 1:33:00). It becomes Sent.

FR35: A Provider can cancel a Draft, Sent, Rejected or Approved Estimate. Its link shows "This estimate was cancelled". A cancelled Estimate can still be copied `[ASSUMPTION — OQ-9]`.

FR36: A Provider can list Estimates with number, Customer, total, date and status; from the list they can copy any Estimate and delete Drafts (T 44:08).
- Note: extra work found after approval must not continue without approval (T 24:37). How it's approved is OQ-2; until then the Provider cancels (FR35) or copies the Approved Estimate and sends the copy.

**4.7 Invoices** (T 44:08, T 58:30, T 1:27:33; UJ-4, UJ-5)

FR37: From an Approved Estimate, the Provider can create the Job's Invoice in one tap, copying the Line items and tax, which stay editable.
- Once an Invoice exists, the Estimate's link shows "An invoice was issued for this estimate", with no buttons `[ASSUMPTION]`.

FR38: A Provider can create an Invoice from scratch or from a Customer card (T 50:02) `[ASSUMPTION — OQ-4]`.
- An Invoice can't be created on a Job whose Estimate is Sent; the Provider must first wait for a response, withdraw it or cancel it.

FR39: A Provider can attach Photos to an Invoice from the camera or gallery, labelled Before or After (T 32:13, T 1:39:53).
- Up to 10 Photos per Invoice `[ASSUMPTION]`.
- The Customer sees the Photos on the Invoice's Customer link.

FR40: Every Document gets a sequential number per Provider, E-0001 for Estimates and I-0001 for Invoices, and an issue date. Invoices say "Due on receipt" `[ASSUMPTION — OQ-22]`.

FR41: A Provider can email an Invoice in one tap. This creates a Version, and the email carries a Customer link (T 57:49, T 1:27:33).
- If the Payout account is connected and active, the link offers Pay online. If not, the Invoice is still sent and the link says "Pay {business name} directly" with the Provider's phone `[ASSUMPTION — OQ-8]`. An Invoice paid directly isn't marked Paid in the app; the Provider can complete the Job by hand (FR20) `[ASSUMPTION — OQ-8]`.
- No Payment gateway step for the Provider: tap Send and the app sets up the online payment (TN Q-54).
- Resend and bounce handling as in FR28.
- Online payment is offered only when the total is at least the gateway's minimum charge (BR-13).

FR42: A Provider can tap Edit on a Sent Invoice: it returns to Draft, any open online checkout is cancelled, the old link shows "This invoice was updated", and the corrected Invoice is sent as a new Version `[ASSUMPTION]`.

FR43: A Provider can void a Draft or Sent Invoice. Open checkouts are cancelled, the link shows "This invoice was cancelled", and the Job can get a new Invoice `[ASSUMPTION]`.

FR44: Tax on Invoices works as on Estimates (FR27) (T 43:06, T 43:17; TN Q-27).

FR45: A Provider can list Invoices with number, Customer, total, date and status; from the list they can copy any Invoice and delete Drafts (T 44:08).

FR46: A Paid Invoice can't be edited, voided or deleted. Refunds come from the Payment gateway (FR53) `[ASSUMPTION]`.

**4.8 Payments** (T 58:21, T 1:38:39; TN Q-78; UJ-4, UJ-5)

FR47: From the Invoice's link, the Customer can pay the full amount on the Payment gateway's hosted page by card, with no account. Card wallets are included where the gateway supports them `[ASSUMPTION — OQ-27: no bank transfer and no partial payments in v1]`.
- Each Invoice Version has at most one open checkout session; it can be opened from several tabs without a second charge.

FR48: When the gateway confirms payment for the amount of the paid checkout session, the Invoice becomes Paid. Every checkout still open for it is cancelled, and its link shows "Paid on {date}" with no payment option `[ASSUMPTION]`.

FR49: After an online payment, the Customer gets a receipt from the Payment gateway (T 1:17:54).

FR50: A Provider can connect their own Payout account at the Payment gateway from settings, at any time. The gateway runs its own identity checks `[ASSUMPTION — OQ-8]`.
- If the gateway later restricts the account, links stop offering Pay online and the Provider gets a Notification.

FR51: Removed (6 Nov 2026). The client described cash and check as today's offline process; the app takes payment online by link (T 27:03, T 48:16, T 57:49).

FR52: Removed (6 Nov 2026) together with FR51 (T 27:03, T 48:16, T 57:49).

FR53: Refunds are issued from the Payment gateway's dashboard, not in the app. When the gateway reports a refund or dispute, the Invoice shows Refunded, Partially refunded or Disputed, and the Payments log adds a negative entry. Profit uses the net amount `[ASSUMPTION]`.

FR54: An online payment arriving on an Invoice that's already Paid or Void is still logged and the status doesn't change. The Invoice is flagged Possible duplicate payment and the Provider gets a Notification with a link to refund it in the gateway `[ASSUMPTION]`.

FR55: A Provider can see every Payment and refund in a list with date, Customer, Invoice number, amount, method (card) and Payment fee (T 1:38:39).
- Export of online Payments only through the gateway's own tools (T 1:38:39); the product builds no export (T 1:42:34).

**4.9 Notifications** (T 1:01:54; UJ-1, UJ-2, UJ-4)

FR56: The Provider gets a Notification in the app's notification list, with an unread badge, and by email `[ASSUMPTION — OQ-13]`, when:
- an Estimate is approved or rejected;
- an Invoice is paid online;
- a refund, dispute or possible duplicate payment is reported;
- an email to a Customer bounces;
- the Payout account is restricted;
- a Subscription renewal fails.
- Push notifications are also sent, only when the app is on the phone's home screen and notifications are allowed; in-app and email remain the guaranteed channels `[ASSUMPTION]` (TN A-12).

**4.10 Expenses and Profit** (T 16:35, T 20:32, T 1:14:48, T 1:16:40; UJ-6)

FR57: A Provider can add, edit and delete Expenses on a Job. Each has a description, an amount in USD (> $0), a date and, optionally, a Visit (T 1:16:52, T 1:57:01).
- Not in v1: receipt photos, categories, and Expenses not tied to a Job `[ASSUMPTION — OQ-15, OQ-5]`.
- Open: Expenses linked to the Invoice instead of the Job (OQ-32).

FR58: The Job screen shows `[ASSUMPTION — OQ-5]`: the Invoice total excluding tax, net of refunds; total Expenses; total Payment fees; Profit. All recalculated on every change.
- With Expenses but no Invoice: "Costs so far: ${Expenses}" instead of Profit. A Completed Job with no Invoice counts $0 invoiced, so its Profit is minus its Expenses.
- Profit counts the Invoice whether paid or not; an unpaid Invoice's Profit is labelled "Expected" `[ASSUMPTION]`.

FR59: For this week (Monday to Sunday) and this month, in the Provider's time zone, the Provider sees `[ASSUMPTION — OQ-5]`:
- Jobs Completed in the period, counted by completion date, each with all its Expenses whatever their date; a Completed Job with no Invoice counts $0 invoiced;
- the totals for those Jobs: invoiced, Expenses, Payment fees and Profit;
- a separate "Costs on unbilled Jobs" line: Expenses dated in the period on Jobs not counted above that are Cancelled or have no Invoice;
- the list of Jobs with their Profit.
- Profit and Expenses never appear on any Customer-facing page or email (T 1:16:40).

**4.11 Calendar** (T 1:02:40, T 1:01:54; UJ-3)

FR60: A Provider can see a month calendar with a dot on each day that has at least one Visit, and move between months (T 1:02:40).

FR61: Tapping a day lists its Visit cards in time order (T 1:02:40, T 1:58:34), each showing: time window, Customer, Address, Visit type, Job title, Job status.
- Visits of Completed and Cancelled Jobs are greyed out `[ASSUMPTION]`.

FR62: Tapping a Visit card opens its Job (T 1:02:40).

**4.12 Administration** (T 32:13, T 55:43)

FR63: An Admin can block a Provider account, with a reason (T 32:13). When an account is blocked `[ASSUMPTION — OQ-11]`:
- the Provider can't sign in, and gets an email with the reason and a support contact;
- Customer links still show the Document read-only, with online payment, approval and rejection disabled and "Contact {business name} directly";
- open checkouts are cancelled;
- Subscription billing stops.

FR64: An Admin can find a Provider by email or business name and unblock them `[ASSUMPTION — OQ-11]`. Admins:
- sign in separately, with two-factor authentication;
- have every block and unblock written to an audit log with who, when and why;
- can't see Private notes, Expenses or Profit.

FR65: Every Customer link and Customer email shows the product's support email, so a Customer can report a Provider. Complaints arrive there and lead to FR63 `[ASSUMPTION — OQ-11, OQ-19]` (TN A-23).

### NonFunctional Requirements

NFR1: Platform — a responsive web app, mobile-first. Every Provider screen works from 360 px wide and on desktop. QA tests mobile screens first. (T 39:18, T 1:41:20; 360 px `[ASSUMPTION]`)
NFR2: Platform — no native app in v1; installing as a PWA is optional and up to the developers. (T 1:41:20)
NFR3: Browsers — the two latest major versions of Safari on iOS, Chrome on Android, and Chrome, Edge and Safari on desktop. Customer links also work in the Gmail and Outlook mobile in-app browsers. `[ASSUMPTION — OQ-16]`
NFR4: Devices — Photos can be taken with the camera or picked from the gallery from within the web app. (T 1:39:53)
NFR5: Language — English (US) only. (T 1:26:50)
NFR6: Market, currency, formats — nationwide US (T 13:20). USD only; amounts $1,234.56; dates MM/DD/YYYY; 12-hour times. Each Provider has a time zone (FR3). Event times stored in UTC and shown in the Provider's time zone, on Customer links too. (USD derived from the client's answer, T 13:20, T 28:52; formats a team decision; OQ-17)
NFR7: Security (accounts) — HTTPS only; passwords stored as salted hashes `[ASSUMPTION]`. Access token 1 hour, refreshed without the Provider noticing; refresh token 7 days, so after 7 days without activity the Provider signs in again (M30 D4). The refresh token is renewed with the access token, and earlier refresh tokens are revoked (M05 00:04:28–00:05:00).
NFR8: Security (isolation) — every request is checked against the signed-in Provider; a Provider can never read or change another Provider's data. `[ASSUMPTION]`
NFR9: Security (Customer links) — tokens random, ≥ 128 bits; each link opens one Version only; Approve, Reject and Pay need a POST after an on-page confirmation, never just opening the link; link endpoints rate-limited; Customer comments stored and shown as escaped plain text. `[ASSUMPTION — OQ-18 on expiry]`
NFR10: Security (payments) — card data never touches our servers; payment only on the gateway's hosted page; gateway events verified with the gateway's signature and processed only once. `[ASSUMPTION]`; addendum
NFR11: Privacy — Private notes, Expenses and Profit never exposed through any Customer link or email. (T 1:16:40 for Profit; Private notes `[ASSUMPTION]`)
NFR12: Privacy (Photos) — stored privately, served only through short-lived signed URLs issued after the Customer link or session is checked; EXIF and location stripped on the server; a Photo stops loading when its Version is superseded, voided or blocked. `[ASSUMPTION]`
NFR13: Performance — on 4G at the 75th percentile, Provider screens usable within 3 s and Customer links within 2 s. `[ASSUMPTION]`
NFR14: Performance (Photos) — compressed in the browser to ≤ 2 MB before upload; one Photo uploads within 10 s on 4G. `[ASSUMPTION]`
NFR15: Availability — 99.5% monthly uptime for Provider screens and Customer links; maintenance 1–5 AM US Eastern. (team decision; OQ-19)
NFR16: Connectivity — no offline mode (T 1:06:34). If saving fails, what the Provider typed stays on screen with "Couldn't save, try again". (message `[ASSUMPTION]`)
NFR17: Usability — Customer actions feel "as easy as texting": one link, one tap, no login (client brief). Steps kept to a minimum for a Provider around 60 (T 1:21:49). Approved Estimate → sent Invoice takes at most 3 taps, not counting Photos. (3 taps `[ASSUMPTION]`)
NFR18: Accessibility — no special accessibility features and no voice features (T 1:21:49; TN Q-89). Layouts usable at 200% browser zoom and with the phone's large-text setting; tap targets ≥ 44 × 44 px. Full WCAG compliance not required; only an enlarged text size (M30 D9). (large text: Diana Lukashchuk, T 1:23:00; 200% zoom and 44 px `[ASSUMPTION]`)
NFR19: Data retention — Documents, Payments and Customers accessible for at least 2 years, including in Read-only mode; nothing deleted automatically in v1. (T 51:40; "at least" `[ASSUMPTION]`; OQ-12)
NFR20: Email — emails with a Customer link handed to the email service within 1 minute of the tap; sent from a verified domain with the Provider's business name as sender name; bounces tracked (FR28). `[ASSUMPTION]`
NFR21: Concurrency — if a record changed on another device since it was opened, saving is refused with "This was changed elsewhere, reload". `[ASSUMPTION]`
NFR22: Maintainability — architecture planned up front for the agreed scope so later features don't need a rewrite; v1 stays single-user; a product for bigger businesses would be separate and only after the 1,500-paying-user goal. (T 1:24:42, T 36:35; TN Q-84)
NFR23: Legal — legal and regulatory compliance is owned by the client's legal department; review topics are in the addendum. (T 57:09)
NFR24: Scalability — plan the load for at least 1,500 paying Providers in the first year after launch. (TN Q-84; load target `[ASSUMPTION]` (TN A-33))
NFR25: Abuse limits — only the FR1 rule applies (no Document sent before the email is verified); further sending limits are open. `[OQ-37]`
NFR26: Error messages — no message reveals system details; the one exception is that Sign in and Forgot password say when no account exists for the entered email (FR1; M12 D4). Each message tells the user what to do next. The back end returns business error codes; the front end maps them to message texts. (M30 D6; M12 D4)

### Additional Requirements

**Backlog rule (applies to every epic and story in this document):**

- **BL-1: Every story has acceptance criteria, and every rule traces to a client answer or is marked as an assumption.**
  - No story is complete without Given/When/Then acceptance criteria.
  - Every business rule inside an acceptance criterion carries its source: a call timestamp (`T 1:58:34`), a module-4 client answer (`TN Q-27`), or a UX contract reference that itself cites one.
  - A rule the client did not state is marked `[ASSUMPTION]`, or `[ASSUMPTION — OQ-n]` when an open question covers it, exactly as in the PRD §12 assumptions index and the EXPERIENCE.md assumptions index.
  - A rule with neither a source nor an assumption marker is a defect in the backlog and must be fixed before the story is ready for development.

**No architecture document.** There is no architecture spine. The items below come from the PRD's business rules, status model and permissions, and from the addendum (which is explicitly *context, not requirements*). Stories needing a technical decision are tagged `[NEEDS-ARCH]`.

- **Starter template: none specified.** Epic 1 Story 1 must set up the project skeleton (repo, front end, back end, database, hosting, CI) on a stack still to be chosen by the team [NEEDS-ARCH].
- **Delivery order (PRD §8.1, suggested):** (1) walking skeleton for UJ-1, UJ-2 with the Trial treated as always on; (2) the thesis: Visits, Calendar, Profit overview; (3) getting paid online (UJ-4, UJ-5); (4) running the business: Subscription, Read-only mode, Admin, support contact.
- **Status machines (PRD §6.2)** must be enforced server-side: Estimate (Draft, Sent, Approved, Rejected, Cancelled), Invoice (Draft, Sent, Paid, Void, with flags Refunded, Partially refunded, Disputed, Possible duplicate payment; no Overdue), Job (any → any by hand; → Completed by system on Paid), Subscription (Trialing, Active, Past due, Expired). An Approved Estimate can't be edited.
- **Permissions (PRD §6.3):** Provider actions blocked in Read-only mode; Customer acts only via a link; system sets Paid and refund/dispute flags from gateway events; Admin can block, unblock and find but never see Profit, Expenses or Private notes.
- **Data model constraints:** exactly one Provider per account; at most one non-Cancelled Estimate and one non-Void Invoice per Job; Invoice Line items keep a link to their source Estimate line (FR23); Versions are immutable snapshots; per-Provider sequential numbering E-0001 / I-0001; single-user model with no teams (NFR22, addendum). [OQ-4]
- **Payment gateway (addendum, BR-20):** third-party, not PayPal; connected-accounts model (e.g. Stripe Connect) so each Provider has their own Payout account with gateway KYC and money never passes through the product; hosted checkout keeps PCI scope minimal; one checkout session per Invoice Version, reused; verify webhook signatures and process each event once. Provider pays gateway fees (BR-5); our fee per Payment is $0 (BR-4); no fee pass-through in v1 [OQ-25]. [NEEDS-ARCH]
- **Subscription billing** can run on the same gateway's subscription features; one plan, price and period unknown (BR-3) [OQ-6]. [NEEDS-ARCH]
- **Transactional email service** with a verified sending domain (SPF, DKIM, DMARC), Provider's business name as sender name, and bounce tracking via webhooks. [NEEDS-ARCH]
- **Private file storage** for logos and Photos with signed URLs and server-side EXIF stripping (NFR12). [NEEDS-ARCH]
- **Admin tool** is a separate internal desktop surface with its own sign-in and 2FA, plus an audit log. [NEEDS-ARCH]
- **Legal deliverables owned by the client's legal department (NFR23):** privacy policy and terms; auto-renewal notices and easy online cancellation; electronic-acceptance evidence (FR29 response record); sales tax on the subscription. Product stories should leave placeholders/links for these.
- **Business rules to encode:** BR-13 amount limits (quantity > 0, unit price ≥ $0, tax 0–100%, half-up rounding, online payment only above gateway minimum); BR-18 7-day grace period; BR-19 only the Provider changes prices and Visit dates; BR-9 no partial payments; BR-11 no discounts.
- **Metrics instrumentation (PRD §9):** SM-1 to SM-8 and SM-C1 to SM-C5 need events (sign-up, first Estimate sent, Estimate response, Invoice paid and method, Profit overview opened, Subscription charges, emails per Customer per Job). [NEEDS-ARCH for analytics tooling]

### UX Design Requirements

**Design tokens and foundations (DESIGN.md)**

UX-DR1: Implement the colour token set from DESIGN.md (surfaces, ink, borders, primary + pressed + tint, success/warning/danger/neutral + tints, focus ring, scrim) as CSS custom properties. Light theme only for now; the client asked for a dark theme that follows the phone's setting, with scope and timing to be proposed by the team (M12 D9; OQ-43).
UX-DR2: Implement typography tokens with the system font stack: headline 28/700, title 22/700, body 18/400, body-strong 18/600, label 16/600, meta 16/400, button 18/600, amount-large 32/700, amount 18/600, with tabular numerals on amounts. Nothing below 16 px; sentence case; tokens authored in px and built to rem (16 px = 1 rem) so large-text and 200% zoom scale.
UX-DR3: Implement the spacing scale (4/8/12/16/24/32/48), margins (16 phone / 32 desktop), tap target 48 px, control height 56 px, row min height 64 px, tab bar 64 px, rail 96 px, content max 640 px; radii sm 6 / md 10 / lg 16 / full.
UX-DR4: Shared formatters: amounts $1,234.56, negatives with a true minus "−$45.00", dates MM/DD/YYYY (optional weekday prefix), times 12-hour "8:00 AM–12:00 PM", month headings by name; Document numbers always shown.
UX-DR5: Two-tone focus indicator on every focusable element (2 px white gap + 3 px ink ring, following the element's radius).

**Components (DESIGN.md › Components, EXPERIENCE.md › Component Patterns)**

UX-DR6: Buttons — primary (blue, 56 px, full width on phone, ≤ 1 per screen), secondary (2 px blue border), text button (48 px), danger (red border, only in confirm dialogs), disabled (sunken fill + a one-line reason below it in meta), blocked (normal look + lock icon; tap opens "Subscribe to continue"). Every button has a pressed state: it changes colour while tapped (M05 00:18:44).
UX-DR7: Navigation — bottom tab bar (< 1024 px) and left nav rail (≥ 1024 px) with four labelled items: Jobs, Calendar, Customers, More. The active tab and the active sub-tab are highlighted (M05 00:19:04). Header with title (+ Back below a tab) and Notifications bell with count badge ("9+" above nine); until notifications ship, tapping the bell shows "Coming soon" (M05 D2). No hamburger or drawer (M05 D1). Every surface at most two taps from a tab.
UX-DR8: More menu (P-17) — list rows in two groups: Lists (Estimates, Invoices, Profit & payments) and Settings (Company profile, My Items, Tax and time zone, Get paid by card, Subscription, Account).
UX-DR9: Sticky action bar — pinned bottom bar with at most one primary and one secondary; other actions behind a "More actions" bottom sheet whose items depend on status.
UX-DR10: List row, Job row and Payments log row layouts (64 px min; name in body-strong, meta line, amount + chip + chevron on the right; refunds in ink with "−" and the word "Refund", never red).
UX-DR11: Status chip — word + one of five colour families, per the mapping table for Estimate, Invoice, Job, Version marker, Paid-Invoice flags and the "Expected" label; marker/flag shown as a second chip after the status. Payment method shown as meta text, not a chip.
UX-DR12: Attention card ("Needs you") on Jobs home — one per actionable FR56 event, newest first, 4 px left edge in the event's family colour, one sentence and one text button (Schedule the work / Revise / Fix email / Open / Fix). Disappears once acted on or opened; section hidden when empty.
UX-DR13: Banners — info, warning, danger, neutral variants; one sentence + at most one button; not dismissible while the problem lasts (trial countdown, email not verified, payment failed, Payout restricted, couldn't save, Read-only, older Version, cancelled Job).
UX-DR14: Toast — dark ink block, 18 px white text, above the action bar, 6 s, never carries an action, announced politely to screen readers.
UX-DR15: Confirm dialog — title + one sentence + two verb buttons; used only for irreversible or Customer-visible actions. For destructive actions (delete, cancel) the two buttons sit side by side: the keep button on the left (filled blue, for example "Keep item") and the action on the right (white, red text and red border, for example "Delete") (MI19 2.4 §5, mockups). Other confirmations: action on top, "Not yet" below.
UX-DR16: Send confirmation sheet — on every Send and Resend: "Send Estimate E-0001?" / "Send again?", recipient email in body-strong, Total in amount-large, Send + Not yet.
UX-DR17: Bottom sheet — for forms of ≤ 4 fields; never stacked; becomes a centred dialog on desktop; sheets and dialogs trap and return focus.
UX-DR18: Customer picker — search with list; first row "New customer" opens P-10 and returns with that Customer picked; prefilled when started from a Customer card or Job.
UX-DR19: "Add to open Job?" sheet (FR19) — Add to this Job / Start a new Job; silent new Job titled "{Customer name} – {date}" when no match.
UX-DR20: Item row and item picker — row with name, −/+ quantity stepper, unit price with decimal keypad and "$" prefix, amount; tap to edit, Remove inside the row editor, no swipe-to-delete. Picker: search + My Items list; rows look like My Items rows with a round selection mark instead of the three-dot button; a tap selects or unselects, several items at once; the bottom button is "Add N items" while anything is selected, otherwise "Add new item", which opens an empty form with "Save to My Items" ticked by default (MI19 2.5 §2–§5).
UX-DR21: Tax control — one line "Sales tax 8.25% · Change"; sheet with the tax name and rate (0–100%, M05 slide 9) for this Document only, pre-filled from P-23; each Line item row has a taxable / not taxable switch (TAX-2, TAX-4).
UX-DR22: Totals block — subtle panel with subtotal, tax (name and %), Total in amount-large, recalculated live.
UX-DR23: Photo slots — Before and After 120 px dashed slots, "Add more" 3-column grid with "n of 10" counter, Take photo (camera capture) and Choose from phone; progress ring; "Didn't upload" + Try again; Replace/Remove when filled; uploads continue while editing; "Photo no longer available" placeholder.
UX-DR24: Status timeline and Version view on P-14 — events with dates and rejection comments; each "Version n sent" opens that Version read-only with a neutral banner "Version 1 · sent … · read only" and no actions.
UX-DR25: Quoted comment — amber block "Linda asked:" + plain-text comment, pinned in the Estimate editor when revising and on P-14.
UX-DR26: Estimate vs Invoice comparison (FR23) — phone: stacked rows "Estimate $90.00 → Invoice $120.00", chips Added/Removed (struck through)/Changed, unchanged lines collapsed into "n items unchanged", final difference row; desktop: two columns.
UX-DR27: Profit figure — rows Invoiced (or "Invoiced, after refunds"), Expenses, Payment fees; result line per case: green "Profit", red "Loss −$x" with word and minus, ink "Expected profit" + Expected chip, "Costs so far" with no result line, Completed-with-no-Invoice as Loss.
UX-DR28: Document header for Customer pages and Provider preview — logo (≤ 56 px) or 48 px initials monogram, business name, all phones as tap-to-call links, address, email if set (M05 D3), divider, Document title and number, "Issued …" (+ "Due on receipt" on Invoices), Customer block.
UX-DR29: Customer action buttons — Approve and "Pay $150.00" as primary with amount; Reject as secondary; the confirming button ("Yes, approve", "Yes, pay", "Send to Frank") replaces the first in place.
UX-DR30: "Pay directly" box — subtle panel "Pay {business} directly", large tappable phone, Call secondary button.
UX-DR31: Support footer — "Problem with this document? Contact support@{product domain}." on every Customer page and email; the only place the product appears.
UX-DR32: Calendar month and day — 7-column grid, cells ≥ 48 px, 8 px blue dot on busy days, today outlined, selected day tinted; Visit cards with time window in body-strong; past (Completed/Cancelled Job) cards on subtle fill with ink-secondary text.
UX-DR33: Job status control — secondary-style button "Status: [chip] ›" opening a sheet of five radio rows; Completed shows "Completed {date}, {time}"; Cancelled asks for confirmation.
UX-DR34: Notification row — one sentence with name, number, amount, plus date-time; unread rows bold; tap opens the Document, Job or settings screen.
UX-DR35: "Subscribe to continue" sheet — copy "Your work is safe and your customers' links still work." with Subscribe (opens P-25) and Not now.
UX-DR36: Overlap warning — inline warning banner under the Visit time fields; doesn't block saving.

**States and behaviour (EXPERIENCE.md › State Patterns)**

UX-DR37: Loading — nothing for the first 300 ms, then a content-shaped skeleton (no shimmer with reduced motion); working buttons show a spinner and stay disabled (prevents double send or pay).
UX-DR38: Save failure, autosave and concurrency — failed save keeps input with the danger banner and Try again; Document drafts autosave every few seconds and on leave with "Saved"/"Saving…" in the header; "changed on another device" banner with Reload; expired session returns to P-01 with "Please sign in again. Your drafts are saved." and back to the same screen.
UX-DR39: Empty, loading, error and success states for every Provider surface P-01 to P-26 exactly as listed in the EXPERIENCE.md state table (e.g. Jobs home first run "Welcome, {name}. Start with your first Estimate."). Every tab and sub-tab has its own empty state, e.g. Open, Completed and Canceled on Jobs (M05 00:15:36).
UX-DR40: Job detail actions by state — sticky bar primary/secondary per the EXPERIENCE.md table (no documents, Estimate Draft/Sent/Rejected/Approved/Cancelled, Invoice Draft/Sent/Paid, Job Cancelled); More actions: Edit Job title, Copy Estimate, Delete Job (only when allowed); "To invoice now, withdraw or cancel the Estimate first." while Estimate is Sent.
UX-DR41: Document view actions by status — Estimate and Invoice primary/secondary/More actions per the EXPERIENCE.md tables, including Not delivered, Paid online, refund/dispute/duplicate banners.
UX-DR42: Sending states — email not verified banner, business name or phone missing (disabled + link to P-21), Sending…, accepted toast, refused "Couldn't send: {reason}", bounce card; once-per-Provider "Send anyway / Set up card payments" note for Invoices without a Payout account; below-gateway-minimum line.
UX-DR43: Customer page states for C-01/C-02/C-04 — normal, loading, reject comment box (counter from 900), after action, rejected, superseded, withdrawn, cancelled/void, Invoice issued, Provider blocked, Payout restricted, payment failed, Photo unavailable, link not found; all keep the Provider header and support footer.
UX-DR44: Trial, Subscription and Read-only presentation — nothing on days 1–10; info banner from day 11; P-25 states for Active, Active-cancelled ("Keep my subscription"), Past due warning banner on every screen, Expired neutral banner with blocked buttons, "Welcome back" toast on return.
UX-DR45: Microcopy and UI words — the voice and tone rules and the Glossary → on-screen word mapping (Item, My Items, link, Get paid by card, "Notes (only you see these)", etc.); Customer pages speak in the Provider business's voice.

**Interaction, accessibility and responsive**

UX-DR46: Interaction primitives — tap is the only required gesture; pull-to-refresh only as an extra with a visible refresh; decimal keypad with "$" for amounts, phone keypad for phones; native date pickers; Visit time quick picks (Morning 8–12, Afternoon 12–4, All day 8–5, Custom); phone numbers tap to call and Addresses open maps; Back never loses typed data. Banned: hamburger, icon-only buttons (except Back, bell and the three-dot button on My Items rows, with accessible names; MI19 2.4 §2.1), swipe-only actions, carousels, charts in Profit & payments, nagging badges, pop-ups on open, auto tours.
UX-DR47: Accessibility floor — 18 px body, works at 200% zoom and large text without truncation or horizontal scroll; 48 × 48 px targets with 8 px gaps; visible labels above every field; required fields marked with an asterisk (*), no "(optional)" labels (M05 D4); every password field has a show/hide toggle (M05 D6); errors in words + icon + colour with focus on the first error; semantic HTML; logical focus order; motion ≤ 200 ms and none with reduced motion; no time limits.
UX-DR48: Responsive layouts — phone 360–599 single column; tablet 600–1023 same, centred max 640; desktop ≥ 1024 nav rail, P-11/P-12 form + live Customer preview, P-07 two columns, comparison side by side, sheets as centred dialogs; Customer pages single column max 640 at any width and working in Gmail/Outlook in-app browsers.
UX-DR49: Customer page above-the-fold rule — on a 360 px phone, Document header, Total and the main button are visible together without scrolling for up to 3 Line items; longer Documents keep the main button in the sticky bar.
UX-DR50: PWA hint (only if a PWA ships) — "Add to Home Screen" shown once after the first sent Estimate; push offered only after install.

### FR Coverage Map

FR1: Epic 1 - Sign up, verify email, sign in, reset password, change password
FR2: Epic 1 - Minimal onboarding: business name and phone
FR3: Epic 1 - Company profile, Tax settings, time zone
FR4: Epic 1 - Company profile on Documents (rendered by Epics 4 and 5)
FR5: Epic 9 - 14-day Trial and countdown (treated as always on until Epic 9)
FR6: Epic 9 - Subscribe to the single plan
FR7: Epic 9 - Cancel the Subscription in ≤ 3 taps
FR8: Epic 9 - Failed renewal and 7-day grace period
FR9: Epic 9 - Read-only mode and "Subscribe to continue"
FR10: Epic 9 - Restore access on subscribing
FR11: Epic 2 - Create and edit a Customer card
FR12: Epic 2 - List and search Customers
FR13: Epic 2 - Private notes never customer-facing (re-verified in Epics 4 and 5)
FR14: Epic 3 - "New Job" on the Customer card; Epic 4 - "New Estimate"; Epic 5 - "New Invoice" (Customer card itself in Epic 2)
FR15: Epic 2 - Delete a Customer (guard rules completed as Documents and Payments arrive)
FR16: Epic 2 - Manage My Items (Catalog items)
FR17: Epic 2 - Select items or add a new item while writing a Document (Item picker used by Epics 4 and 5)
FR18: Epic 3 - Create and edit a Job
FR19: Epic 4 - Jobs created with Documents and "Add to open Job?" (Invoice case in Epic 5)
FR20: Epic 3 - Change Job status by hand
FR21: Epic 8 - Job completes when the Invoice is paid online
FR22: Epic 7 - Visits on a Job
FR23: Epic 3 - Job overview skeleton; Epic 5 - Estimate vs Invoice comparison
FR24: Epic 3 - Job list on the Jobs home
FR25: Epic 3 - Delete a Job
FR26: Epic 4 - Create an Estimate (scratch, Customer card, copy)
FR27: Epic 4 - Line items, tax and totals
FR28: Epic 4 - Send and resend an Estimate; bounce handling
FR29: Epic 4 - Versions and response records
FR30: Epic 4 - Customer views an Estimate
FR31: Epic 4 - Customer approves or rejects
FR32: Epic 4 - Provider told about the response
FR33: Epic 4 - Withdraw a Sent Estimate
FR34: Epic 4 - Revise and resend a Rejected Estimate
FR35: Epic 4 - Cancel an Estimate
FR36: Epic 4 - Estimate list
FR37: Epic 5 - Create an Invoice from an Approved Estimate
FR38: Epic 5 - Create an Invoice without an Estimate
FR39: Epic 5 - Attach Before and After Photos
FR40: Epic 4 - Estimate numbers E-0001; Epic 5 - Invoice numbers I-0001 and "Due on receipt"
FR41: Epic 5 - Send an Invoice with "Pay directly"; Epic 8 - Pay online option
FR42: Epic 5 - Correct a Sent Invoice (checkout cancellation added in Epic 8)
FR43: Epic 5 - Void an Invoice (checkout cancellation added in Epic 8)
FR44: Epic 5 - Tax on Invoices
FR45: Epic 5 - Invoice list
FR46: Epic 5 - Paid Invoices are locked
FR47: Epic 8 - Customer pays online on the hosted page
FR48: Epic 8 - Paid status from the gateway; no second payment
FR49: Epic 8 - Gateway receipt
FR50: Epic 8 - Connect a Payout account; restriction handling
FR51: Removed
FR52: Removed
FR53: Epic 8 - Refunds and disputes
FR54: Epic 8 - Duplicate payment flag
FR55: Epic 8 - Payments log
FR56: Epic 4 - Notification list, badge, email, approve/reject/bounce triggers; Epic 8 - payment, refund, dispute, duplicate, restriction triggers; Epic 9 - renewal failure trigger
FR57: Epic 6 - Log Expenses
FR58: Epic 6 - Job Profit
FR59: Epic 6 - Profit overview (week and month)
FR60: Epic 7 - Calendar month view
FR61: Epic 7 - Calendar day view
FR62: Epic 7 - Open a Job from a Visit
FR63: Epic 10 - Block a Provider
FR64: Epic 10 - Unblock and find Providers; Admin 2FA and audit log
FR65: Epic 4 - Support contact on Customer links and emails

**UX Design Requirements:**
- Epic 1: UX-DR1–DR9, DR13–DR17, DR37–DR39 (shared states), DR45–DR48
- Epic 2: UX-DR10 (list rows), DR18, DR20 (item picker)
- Epic 3: UX-DR11, DR12 (card shell), DR33, DR40
- Epic 4: UX-DR12 (approve, reject, bounce cards), DR19, DR20–DR22, DR24, DR25, DR28, DR29, DR31, DR34, DR41–DR43, DR49
- Epic 5: UX-DR23, DR26, DR30, DR41–DR43 (Invoice states)
- Epic 6: UX-DR27
- Epic 7: UX-DR32, DR36
- Epic 8: UX-DR12 (payment cards), DR43 (payment states)
- Epic 9: UX-DR6 (blocked button), DR35, DR44
- Epic 10: Admin surfaces A-01 to A-03 in DESIGN.md's visual language
- Optional, if a PWA ships: UX-DR50 (Epic 1 or a later polish story)

**NFRs** are cross-cutting and land as acceptance criteria in the stories that touch them (e.g. NFR9 in Epic 4 Customer link stories, NFR10 in Epic 8, NFR12 and NFR14 in Epic 5 Photo stories, NFR21 in every edit story).

## Epic List

Delivery follows PRD §8.1: Epics 1–6 are the walking skeleton (UJ-1, UJ-2; the Trial is treated as always on), Epic 7 completes the thesis (UJ-3, UJ-6), Epic 8 is getting paid online (UJ-4, UJ-5), Epics 9–10 run the business (UJ-7). Each epic builds only on earlier epics.

```
1 → 2 → 3 → 4 → 5 → 6
                  5 → 7   (can run in parallel with 6)
                  5 → 8
1 → 9
4 → 10
```

### Epic 1: Account, onboarding and Company profile
A Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings and time zone, inside an app shell with the four-tab navigation and the DESIGN.md visual system. Story 1 sets up the project skeleton `[NEEDS-ARCH]`.
**FRs covered:** FR1, FR2, FR3, FR4

### Epic 2: Customers and My Items
A Provider can keep every Customer (email, phones, Addresses, On-site contact, private notes), find them quickly, and build their own price list while working.
**FRs covered:** FR11, FR12, FR13, FR14, FR15, FR16, FR17

### Epic 3: Jobs: one place for each piece of work
A Provider can open a Job for a Customer, move it through its statuses by hand, see open work on the Jobs home, and delete Jobs that have nothing sent.
**FRs covered:** FR18, FR20, FR23 (Job overview skeleton), FR24, FR25

### Epic 4: Estimates the Customer approves from a link
A Provider can build a priced Estimate, send it by email in one tap, and get the Customer's approval or rejection with a comment from a no-login link; then revise, withdraw, cancel or copy it, with every sent Version kept and the Provider notified in the app and by email.
**FRs covered:** FR19, FR26, FR27, FR28, FR29, FR30, FR31, FR32, FR33, FR34, FR35, FR36, FR40 (Estimate numbers), FR56 (notification list and approve/reject/bounce triggers), FR65

### Epic 5: Invoices
A Provider can turn an Approved Estimate into an Invoice in at most 3 taps, or invoice directly, add Before and After Photos, send it with "Pay directly", and compare Estimate and Invoice.
**FRs covered:** FR23 (comparison), FR37, FR38, FR39, FR40 (Invoice numbers), FR41 (send without online payment), FR42, FR43, FR44, FR45, FR46

### Epic 6: Expenses and Profit
A Provider can log what a Job cost and see its Profit, plus a this-week and this-month overview of what they actually made: the product's reason to exist.
**FRs covered:** FR57, FR58, FR59

### Epic 7: Visits and Calendar
A Provider can schedule Estimate and Work visits on a Job and see them on a simple month and day calendar that opens the Job.
**FRs covered:** FR22, FR60, FR61, FR62

### Epic 8: Getting paid online
A Provider can connect their own Payout account so Customers pay by card from the Invoice link; payments, refunds, disputes and duplicate payments flow back automatically and update the Invoice, Job, Payments log and Profit.
**FRs covered:** FR21, FR41 (Pay online), FR47, FR48, FR49, FR50, FR53, FR54, FR55, FR56 (payment and restriction triggers)

### Epic 9: Trial, Subscription and Read-only mode
A Provider gets a 14-day Trial, can subscribe, cancel or fix a failed renewal, and in Read-only mode still sees everything while Customer links keep working.
**FRs covered:** FR5, FR6, FR7, FR8, FR9, FR10, FR56 (renewal failure trigger)

### Epic 10: Admin: complaints and account blocking
The client's support staff can sign in with two-factor authentication, find a Provider, and block or unblock them with a reason recorded in an audit log, which makes the support contact on Customer pages actionable.
**FRs covered:** FR63, FR64

## Epic 1: Account, onboarding and Company profile

A Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings and time zone, inside an app shell with the four-tab navigation and the DESIGN.md visual system. Story 1 sets up the project skeleton `[NEEDS-ARCH]`.

### Story 1.1: Project skeleton with the visual system, deployed

As a Provider,
I want the app to open fast and readably on my phone over HTTPS,
So that every later screen is built on a working, deployed foundation with the agreed look.

**Acceptance Criteria:**

**Given** the team has chosen the stack and hosting `[NEEDS-ARCH]` (the developers choose; OQ-23)
**When** the skeleton is merged to main
**Then** CI builds, runs tests and deploys it to a staging URL served over HTTPS only (NFR7 `[ASSUMPTION]`)
**And** opening the staging URL on a 360 px wide phone shows a single placeholder screen with no horizontal scroll (NFR1, T 39:18, T 1:41:20; 360 px `[ASSUMPTION]`)

**Given** the DESIGN.md token set
**When** the skeleton is built
**Then** colours, typography, spacing, radii and the focus indicator exist as shared tokens exactly as in DESIGN.md frontmatter (UX-DR1, UX-DR2, UX-DR3, UX-DR5)
**And** type tokens are authored in px and emitted as rem (16 px = 1 rem), so the phone's large-text setting and 200% zoom scale the placeholder screen without truncation (UX-DR2, NFR18 `[ASSUMPTION]`)
**And** only the light theme exists for now; the client asked for a dark theme that follows the phone's setting, and its scope and timing are to be proposed by the team (M12 D9; OQ-43)

**Given** shared formatting helpers
**When** they format 1234.5, −45, 2026-11-06 and 08:00–12:00
**Then** they return "$1,234.50", "−$45.00" (true minus sign), "11/06/2026" and "8:00 AM–12:00 PM" (UX-DR4, NFR6; OQ-17)
**And** unit tests cover these helpers

**Given** the UI copy
**When** any text is shown
**Then** it is English (US) only (NFR5, T 1:26:50)

**Given** production hosting
**When** it is set up
**Then** uptime monitoring targets 99.5% monthly for Provider screens and Customer links, with maintenance only 1–5 AM US Eastern (NFR15, team decision)
**And** the back end returns business error codes and the front end maps them to message texts, so no message reveals system details (NFR26, M30 D6)
**And** the hosting and data design are sized for at least 1,500 paying Providers in the first year (NFR24, TN Q-84; load target `[ASSUMPTION]` (TN A-33))
**And** the data model is single-user (one Provider per account) and planned for the full agreed scope, so later epics extend it without a rewrite (NFR22; T 1:24:42, T 36:35; TN Q-84)
**And** the sign-up and Customer pages have placeholder links for the privacy policy and terms supplied by the client's legal department (NFR23, T 57:09; addendum)

### Story 1.2: Sign up with email and password

As a Provider,
I want to create an account with my email and a password on my phone,
So that I can start using the app right away.

**Acceptance Criteria:**

**Given** I am on P-01 Sign up
**When** I enter a valid email, a password of at least 8 characters, with at least one capital letter and one digit, and the same password again in **Confirm password**, and tap **Create account**
**Then** my account is created, a verification email is sent, and I am signed in (FR1; M30 D2, D12; M12 D1)
**And** the account stores exactly one Provider (Glossary "Provider", T 36:35)
**And** my sign-up time is stored as the Trial start; the Trial is treated as always on until Epic 9 (FR5, PRD §8.1 `[ASSUMPTION]`)
**And** my time zone is detected from the phone settings and stored, as in Story 1.8 (FR3; M05 slide 10)

**Given** the password and **Confirm password** entries differ
**When** I tap **Create account**
**Then** no account is created and "Passwords don't match." is shown under **Confirm password**, in words, with an icon and colour (M12 D1; same text as Story 1.9)

**Given** I enter a password shorter than 8 characters, or without a capital letter or a digit
**When** I tap **Create account**
**Then** no account is created, and for each broken rule an error is shown in words under the password field, with an icon and colour: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)." (UX-DR47; M30 D2; EM13 §1)
**And** when several rules are broken, all their errors are shown, one per line
**And** the hint "At least 8 characters, with a capital letter and a digit." stays under the field
**And** focus moves to the first field with an error

**Given** I sign up with an email that already has an account
**When** I tap **Create account**
**Then** no account is created, and the error "We couldn't create an account. If this is your email, sign in or reset your password." is shown under the Email field, with an icon and colour (M30 D6; EM13 §2)
**And** the message doesn't say outright that the account exists

**Given** the password is stored
**When** the database is inspected
**Then** only a salted hash is stored (NFR7 `[ASSUMPTION]`)

**Given** I haven't verified my email yet
**When** I am in the app
**Then** an info banner reads "Confirm your email to send documents." with **Resend confirmation** (EXPERIENCE.md Sending a Document; FR1; M12 slide 2)
**And** tapping the link in the verification email marks the email verified and removes the banner

**Given** a verification link older than its lifetime (5 to 60 minutes `[DEV DECISION — M30 D5]`)
**When** I open it
**Then** the email isn't verified and I can request a new link with **Resend confirmation**

**Given** the form
**When** it is rendered
**Then** every field has a visible label above it, both password fields have a show/hide toggle (an eye icon on the right) (M05 D6; M12 D1), controls are 56 px tall, tap targets are at least 48 × 48 px, and the primary button is full-width in the sticky action bar (UX-DR6, UX-DR9, UX-DR47; 48 px `[ASSUMPTION]`)

### Story 1.3: Sign in, sign out and session handling

As a Provider,
I want to sign in and stay signed in on my phone,
So that I don't have to log in every time I open the app.

**Acceptance Criteria:**

**Given** I have an account
**When** I enter my email and password on P-01 and tap **Sign in**
**Then** I am signed in and land on the app home (EXPERIENCE.md P-01 success)
**And** the password field has a show/hide toggle (an eye icon on the right) (M05 D6)

**Given** no account exists for the email I enter
**When** I tap **Sign in**
**Then** I see "We couldn't find an account with that email." and the password isn't checked (FR1; M12 D4)

**Given** an account exists for the email but the password is wrong
**When** I tap **Sign in**
**Then** I see "Email or password is incorrect." and the message doesn't say that the password is the wrong part (FR1; M12 D3)

**Given** I am signed in
**When** my access token (1 hour) expires while I'm active
**Then** it is refreshed without me noticing (NFR7, M30 D4)
**And** the refresh token is renewed together with it, and earlier refresh tokens are revoked, so a stolen older token can't get a new access token (NFR7; M05 00:04:28–00:05:00); how issued tokens are tracked `[DEV DECISION]`

**Given** I have been inactive for 7 days
**When** I take my next action
**Then** P-01 opens with "Please sign in again. Your drafts are saved." and after signing in I return to the same screen (NFR7, M30 D4; UX-DR38)

**Given** I am signed in
**When** any request reads or changes data
**Then** the server checks it against my Provider account, and a request for another Provider's record returns not-found (NFR8 `[ASSUMPTION]`)
**And** an automated test proves one Provider cannot read another Provider's Company profile

**Given** I am signed in
**When** I tap **Sign out** on P-26 Account
**Then** my session on this device ends and I see P-01 (FR1; M05 slide 11)
**And** I am signed out in all browser tabs on this device, other devices stay signed in, and all refresh tokens of this sign-in are revoked (FR1; M12 slide 2)

### Story 1.4: Reset a forgotten password

As a Provider,
I want to reset my password from my email,
So that I can get back into my account if I forget it.

**Week 1:** guaranteed scope, built right after sign-up on the same email service (M30 D3).

**Acceptance Criteria:**

**Given** I am on P-01 and an account exists for the email I enter
**When** I request a reset
**Then** the "Check your email" screen opens and the reset email is sent (FR1; M12 D4)

**Given** no account exists for the email I enter
**When** I request a reset
**Then** I see only "We couldn't find an account with that email." and a **Create an account** link, and no email is sent (FR1; M12 D4)

**Given** I received a reset link
**When** I open it within 60 minutes and set a new password of at least 8 characters, with at least one capital letter and one digit, and enter it again in **Confirm password** (M30 D2; M12 D2)
**Then** my password is changed and I am signed in on this device (FR1; M12 slide 2)
**And** my other sessions end, my email is marked verified, and a "password changed" email is sent (FR1; M12 slide 2)
**And** both password fields have a show/hide toggle (an eye icon on the right) (M05 D6)

**Given** the two new password entries differ
**When** I save the new password
**Then** the password isn't changed and "Passwords don't match." is shown under **Confirm password** (M12 D2; same text as Story 1.9)

**Given** a reset link older than 60 minutes, or already used
**When** I open it
**Then** I see "This link has expired. Request a new one." (EXPERIENCE.md P-01 error; FR1 `[ASSUMPTION]`)

### Story 1.5: Minimal onboarding: business name and phone

As a new Provider,
I want to be asked only for my business name and phone,
So that I can get to my first Estimate in minutes.

**Acceptance Criteria:**

**Given** I have just signed up
**When** I land on P-02 Onboarding
**Then** it is one screen with two fields only: "Your business name" and "Your phone", **Continue** and **Skip for now** (FR2; T 1:28:27, T 1:44:12; skip M30 D7)
**And** tax is left at 0% and the time zone is pre-set from the phone settings (FR3; M05 slides 9–10; EXPERIENCE.md Flow 1)

**Given** I leave the phone empty
**When** I tap **Continue**
**Then** I see the error "Add your phone number" under the field, because a phone is required (FR2, T 1:28:27)

**Given** I enter both and tap **Continue**
**When** the save succeeds
**Then** I land on the Jobs tab, which shows "Welcome, {first name or business name}." (EXPERIENCE.md P-03 first run; the "New Estimate" button arrives with Epic 4)
**And** no tour or pop-up is shown (UX-DR46, EXPERIENCE.md Inspiration & Anti-patterns)

**Given** I tap **Skip for now**
**When** the screen closes
**Then** I land on the Jobs tab, and I can add the business name and phone later in More → Company profile (FR2, M30 D7)

**Given** the Provider has no business name or phone
**When** the account is checked for "ready to send"
**Then** it reports not ready, so later send actions can be disabled with "Add your phone number to send" (FR2; EXPERIENCE.md Sending a Document)

### Story 1.6: App shell: navigation, header and More menu

As a Provider,
I want clear labelled tabs and one menu for lists and settings,
So that I can always find my way without hidden menus.

**Acceptance Criteria:**

**Given** I am signed in on a screen narrower than 1024 px
**When** any Provider screen is shown
**Then** a 64 px bottom tab bar shows labelled items, each an icon plus a word: Jobs, Calendar, Customers, More; the active one is blue (UX-DR7; EXPERIENCE.md Information Architecture; structure accepted by the client, M05 D1)
**And** a tab appears only once its surface exists: Jobs and More now; Customers with Epic 2; Calendar with Epic 7 `[ASSUMPTION — keeps each epic standalone]`

**Given** a screen 1024 px or wider
**When** any Provider screen is shown
**Then** the same items show in a 96 px left nav rail, and sheets become centred dialogs (UX-DR7, UX-DR48)

**Given** any Provider screen
**When** the header renders
**Then** it shows the screen title on the left (with ← Back below a tab level) and nothing else except the Notifications bell on the right (UX-DR7; M05 D1)
**And** until notifications ship, tapping the bell shows "Coming soon"; the bell becomes live in Epic 4 (M05 D2)
**And** there is no hamburger menu or drawer (EXPERIENCE.md IA; M05 D1)

**Given** I tap **More**
**When** P-17 opens
**Then** it lists, under the heading "Settings": Company profile, Tax and time zone, Account; other rows appear as their epics ship (UX-DR8)

**Given** I use the browser Back button or the header ←
**When** I go back
**Then** I return to the previous screen without losing typed data (UX-DR46)

**Given** the shell
**When** it is checked with the keyboard
**Then** focus is visible on every control with the two-tone ring, follows reading order, and the bell slot has an accessible name (UX-DR5, UX-DR47)

**Given** every Provider surface built in this and later epics
**When** it is implemented
**Then** its empty, loading, error and success states match the EXPERIENCE.md Provider surfaces table (UX-DR39)
**And** every tab and sub-tab has its own empty state, e.g. Open, Completed and Canceled on Jobs (UX-DR39; M05 00:15:36)
**And** the active tab and the active sub-tab are highlighted, and every button changes colour while tapped (UX-DR6, UX-DR7; M05 00:18:44, 00:19:04)

### Story 1.7: Edit the Company profile

As a Provider,
I want to edit my business name, phones, address and logo,
So that my documents look professional and customers can reach me.

**Acceptance Criteria:**

**Given** I open More → Company profile (P-21)
**When** the screen loads
**Then** I can edit the business or brand name, one or two phone numbers, an optional address, an optional email and an optional logo (FR3; T 1:28:27, T 1:44:12; M05 slide 7, D3)
**And** the required fields, Business name and Phone number, are marked with an asterisk (*); optional fields have no "(optional)" label (UX-DR47; M05 D4)
**And** there is no license number field (FR3, T 1:28:27)

**Given** the business name
**When** I type it
**Then** it accepts up to 30 characters: Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - ; it can be my company name or my own name (FR3; M05 slides 7–8)
**And** if it is empty, saving is refused with "Add a business name." (M05 slide 8)

**Given** a phone number
**When** I type it
**Then** it accepts 10 digits only, without the +1 country code, and I can add a second number, but no more than two (FR3; M05 slides 7–8)
**And** if no phone number is left, saving is refused with "Add at least one phone number." (FR3, T 1:28:27; M05 slide 8)

**Given** the address
**When** I type it
**Then** it accepts up to 100 characters: Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (FR3; M05 slide 7)

**Given** the email field
**When** I open the Company profile for the first time
**Then** it is pre-filled with the email I signed up with; I can change it to another address, for example a separate email for Invoices, or clear it (FR3; M05 D3)

**Given** I upload a logo
**When** it is a JPG or PNG of up to 1 MB
**Then** it is stored and shown; any other type or size is refused with the reason in words (FR3; M05 slide 7; M12 D8)
**And** without a logo, the business initials are shown instead (FR4; M05 slide 7; UX-DR28)

**Given** I save successfully
**When** the save completes
**Then** a toast "Saved." shows for 6 seconds, carries no action, and is announced politely (UX-DR14 `[ASSUMPTION]`; M05 slide 8)
**And** a preview block shows the Company profile as it will appear on Documents: logo or initials monogram, business name, all phones, address and email if set (FR4; UX-DR28 partial; M05 slide 8)

**Given** I change the profile after sending Documents
**When** I look at those sent Documents later
**Then** they keep the details they were sent with; the changes apply to unsent and new Documents, because the details are taken when a Document is sent (FR3, FR29; M05 slide 8)
**And** until the profile is filled in, I can still create Documents, but their header is empty (FR4; M05 slide 8)

**Given** the network fails while saving
**When** the save is attempted
**Then** what I typed stays on screen with the danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16, T 1:06:34; message `[ASSUMPTION]`; UX-DR13, UX-DR38)

**Given** the profile was changed on another device since I opened it
**When** I save
**Then** saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR21 `[ASSUMPTION]`; UX-DR38)

**Given** the screen is loading for more than 300 ms
**When** data hasn't arrived
**Then** a content-shaped skeleton shows; before 300 ms nothing shows (UX-DR37)

### Story 1.8: Tax settings and time zone

As a Provider,
I want to set my tax name and rate, and my time zone,
So that every new document is pre-filled correctly and times show in my local time.

**Acceptance Criteria:**

**Given** I open More → Tax and time zone (P-23)
**When** the screen loads
**Then** I can set the tax name (for example "Sales tax") and rate in percent (FR3, BR-12; T 29:34, T 43:06; TN Q-27)
**And** there is nothing else to set: tax is added on top (TAX-1), which items are taxed is chosen on each Document (TAX-2, Story 4.3), and there is no "deducted" option
**And** Open: the answer to OQ-39 may add one setting here, "New items are taxable by default". Note for the developers: plan the Tax settings data so this value can be added later without a rewrite (M30 00:07:51); the client's answer is needed before Story 4.3 starts

**Given** the tax name
**When** I type it
**Then** it accepts up to 30 characters: Latin letters (A–Z), spaces between words and - . , ' & / ( ); digits are not allowed (FR3; M05 slide 9)

**Given** the tax rate
**When** I type it
**Then** it accepts digits and one decimal point only, from 0% to 100%, with up to 3 decimal places, and it is shown without extra zeros: 8%, 8.5%, 8.875% (FR3, BR-13; M05 slide 9)
**And** the field doesn't accept a value above 100% or a fourth decimal place: a keystroke that would cause either is ignored, so no error message is needed (BR-13; M05 slide 9)

**Given** I fill in both the tax name and the rate
**When** I save
**Then** the tax is applied automatically to all new Estimates and Invoices (FR3; M05 slide 9)
**And** both fields are required to save; until the tax is saved, I can still create Estimates and Invoices, but no tax is applied or shown on them (M05 slide 9)

**Given** I used a tax and become tax-exempt
**When** I select 0%
**Then** the tax name is cleared and can't be filled in, and the tax line no longer appears on new Documents (M05 slide 9)

**Given** I change tax settings
**When** I look at Documents created or sent before the change
**Then** they keep their original tax; only new Documents use the new settings (FR3, FR29; M05 slide 9)

**Given** I sign in to the app for the first time
**When** my time zone is set
**Then** it is detected once from my phone settings (usually my business location), without asking for location access, and it doesn't change when I travel (FR3; M05 slide 10)
**And** if I sign in for the first time outside the U.S., Eastern Time is set and I see "Eastern Time is set by default. Please select the correct Time zone in Settings." (FR3; M05 slide 10)

**Given** I change the time zone
**When** I save
**Then** it is stored; every event time is stored in UTC and shown in this time zone, and daylight saving time switches automatically (NFR6; FR3; M05 slide 10)
**And** existing calendar Visits and the dates of sent Documents stay unchanged; the new time zone applies to future Visits and to unsent and new Documents (FR3; M05 slide 10)
**And** the time zone name is shown only on this screen; Visit times elsewhere have no time zone label (M05 slide 10)

### Story 1.9: Account: change password

As a Provider,
I want to change my password,
So that I keep control of my account.

**Acceptance Criteria:**

**Given** I open More → Account (P-26)
**When** I change my password
**Then** I enter the current password, the new password and the new password again, and tap **Change password** (FR1; M05 slide 11)
**And** the new password must be at least 8 characters, with at least one capital Latin letter (A–Z) and one digit, and different from the current one (FR1; M30 D2; M05 slide 11)
**And** every password field has a show/hide toggle (an eye icon on the right) (M05 D6)

**Given** an entry is wrong
**When** I tap **Change password**
**Then** I see the error under the field: "Wrong current password." if the current password is wrong; "At least 8 characters, with a capital letter and a digit." if the new one breaks the rules; "Passwords don't match." if the two new entries differ; "The new password must be different from the current one." if it matches the current one (EXPERIENCE.md P-26; M05 slide 11)

**Given** the change succeeds
**When** it is saved
**Then** "Saved." appears and I stay signed in (FR1; M05 slide 11)

**Given** P-26 Account
**When** it is shown
**Then** there is no option to change the sign-in email: it is out of the MVP (FR1, M30 D8)

## Epic 2: Customers and My Items

A Provider can keep every Customer (email, phones, Addresses, On-site contact, private notes), find them quickly, and build their own price list while working.

### Story 2.1: Create and edit a Customer card

As a Provider,
I want to save a customer with their email, phones, addresses, On-site contact and my private notes,
So that I stop keeping customers in my phone book and memory.

**Acceptance Criteria:**

**Given** I am signed in
**When** Epic 2 ships
**Then** the **Customers** tab appears in the tab bar and nav rail (UX-DR7; Story 1.6 rule)

**Given** I tap **New customer**
**When** P-10 opens
**Then** Name and Email are required and marked with an asterisk (*); I can also add up to 3 phone numbers, up to 3 Addresses, an On-site contact and notes (FR11; T 1:10:10; email required: team decision, OQ-3; M12 slide 5, D7)
**And** Name is one field for first and last name, up to 100 characters, any letters including accents such as José (FR11; M12 slide 6)
**And** a phone number is exactly 10 digits without +1, and a pasted +1 is removed (FR11; M12 slide 6)
**And** each Address is up to 250 characters, # allowed, with a label Home, Rental, Work or Other; Other is up to 20 characters (FR11; M12 slide 6)
**And** the On-site contact is whoever meets me on site, with a name and a phone that follow the Name and Phone rules (FR11; M12 slides 5–6, D7)
**And** the notes field is labelled "Notes (only you see these)", accepts up to 1,000 characters and shows a counter from 900 (FR13; UX-DR45; M12 slide 6)
**And** phone fields open the phone keypad (UX-DR46)

**Given** I leave Name or Email empty, or type an invalid email or phone number
**When** I tap **Save**
**Then** the error shows in words under the field and focus moves to it: "Add a customer name." for an empty Name, "Enter an email like name@example.com." for a wrong Email, "Enter 10 digits." for a wrong phone number (UX-DR47; M12 slide 6)
**And** the text for an empty Email isn't on the slides; until agreed, the wrong-Email text is shown `[ASSUMPTION]`

**Given** I enter a phone number that already belongs to another Customer
**When** I save
**Then** a short warning shows, and I can open the existing Customer or save anyway (FR11; M12 D5)

**Given** a saved Customer card
**When** I view it
**Then** each phone number is a tap-to-call link and each Address opens the phone's maps app (UX-DR46 `[ASSUMPTION]`)
**And** there is no history of Documents and no call or message action block yet (FR11 Open: OQ-38; UX-7)

**Given** I edit and save a card
**When** the save fails or the card changed on another device
**Then** the shared "Couldn't save" and "changed on another device" behaviours from Story 1.7 apply (NFR16, NFR21 `[ASSUMPTION]`)

**Given** the Customer data model
**When** it is defined
**Then** each Customer belongs to exactly one Provider and is invisible to every other Provider (Glossary "Customer"; NFR8 `[ASSUMPTION]`)
**And** Private notes are stored in a field that is excluded by design from any Document, Version, email or Customer-link payload (FR13 `[ASSUMPTION — follows from "private"]`, NFR11)

**Given** importing phone contacts
**When** the card is built
**Then** no import option exists (FR11 out of scope, T 49:25)

### Story 2.2: Customer list and search

As a Provider,
I want to see my customers and find one by name or phone,
So that I can open the right card in seconds on site.

**Acceptance Criteria:**

**Given** I open the Customers tab (P-09)
**When** I have no Customers
**Then** I see "No customers yet. Add your first customer." with **New customer** in the sticky action bar (EXPERIENCE.md P-09 empty)

**Given** I have Customers
**When** the list loads
**Then** each row is at least 64 px tall with the name in body-strong and a meta line (first phone or first Address), and a chevron (UX-DR10)
**And** rows are sorted A–Z by name, and the meta line shows the phone number rather than the email; without a phone, the Address (FR12; M12 slide 7)

**Given** I type in the search field
**When** the text matches part of a name or a phone number
**Then** the list filters to matching Customers as I type, and if a second phone matches, the row shows that phone (FR12; M12 slide 7)
**And** search starts from the first character, the same rule as everywhere in the app (FR12; MI19 2.4 §2.2)

**Given** my search matches no one, for example "Lin"
**When** the list is empty
**Then** I see "No one called 'Lin'. Add 'Lin' as a new customer?" and tapping it opens P-10 with Name pre-filled (EXPERIENCE.md P-09 empty)

**Given** the list is loading or fails
**When** I open the tab
**Then** I see the skeleton rule from Story 1.7 or "Couldn't load. Check your signal and try again." with **Try again**, and a visible refresh control (UX-DR37, UX-DR46; M12 slide 7)

### Story 2.3: Delete a Customer

As a Provider,
I want to delete a customer I added by mistake,
So that my list stays clean without losing anything I've already sent.

**Acceptance Criteria:**

**Given** a Customer card in edit mode
**When** I tap **Delete customer**
**Then** a confirm dialog asks "Delete Linda Carter? This can't be undone." with **Delete customer** (danger) and **Keep it** (FR15; UX-DR15; M12 slide 8)

**Given** I confirm
**When** the Customer has no sent Estimate or Invoice
**Then** the Customer and all their remaining Jobs, Visits, draft Documents and Expenses are deleted (FR15; M12 slide 8)
**And** in this epic nothing else is linked to a Customer yet, so deleting only asks for confirmation (M12 slide 8)

**Given** a Customer has a sent Estimate or Invoice (from Epic 5)
**When** I tap **Delete customer**
**Then** deleting is blocked with "Linda Carter has received an Estimate or Invoice and can't be deleted. You can archive instead." and **Archive customer** (FR15; M12 D6, slide 9)
**And** an archived Customer is hidden from the list and search, their Documents, Payments and links keep working, and **Restore** brings them back (FR15; M12 D6, slide 9)
**And** the guard is implemented as one check that later epics extend as Documents and Payments are added; the exact archive flow is agreed when Invoices are planned (M12 D6)

### Story 2.4: My Items: manage catalog items

As a Provider,
I want to manage a list of my services, materials and parts with their unit prices and tax statuses,
So that I don't have to re-enter item details every time I create an Estimate or Invoice.

**Acceptance Criteria:**

**Given** I open More → My Items (P-22)
**When** I have no items
**Then** I see "No items yet. Add your first item." and no preloaded items (FR16; T 42:33; MI19 2.4 §2.3)
**And** the More menu now shows "My Items" under Settings (UX-DR8; MI19 2.4 §2)

**Given** I have items
**When** the My Items screen loads
**Then** I see a Search field at the top, the list of my items below it, and an **Add new item** button (FR16; MI19 2.4 §2.1–§2.2)
**And** each row shows, from left to right: a round Type badge (**S** for Service, **M** for Material), the Item name, the Unit price, the Tax status, and a three-dot button (⋮) on the right (MI19 2.4 §2.1)
**And** items are sorted A–Z by Item name, case-insensitive; names that start with a digit or a symbol (for example "3/4" pipe" or "#2 filter") are listed after Z, at the end of the list (MI19 2.4 §2.1)

**Given** I type in the Search field
**When** the text matches an Item name
**Then** the list filters as I type, starting from the first character; the match is by Item name, partial, case-insensitive, and several words can match the name in any order (FR12; MI19 2.4 §2.2)
**And** if nothing matches, I see "No items found." and **Add new item** stays available; clearing the Search field shows the full list again (MI19 2.4 §2.2)

**Given** I tap **Add new item**
**When** the Add new item form opens
**Then** it has four required fields, all empty with nothing selected: Item name, Unit price, Type (Service / Material) and Tax status (Taxable / Not taxable); Type is between Unit price and Tax status (FR16; MI19 2.4 §3.1)
**And** Item name is single-line text up to 100 characters, any characters allowed, Enter doesn't start a new line, leading and trailing spaces are trimmed, and an empty or spaces-only name is not allowed (MI19 2.4 §3.1)
**And** item names don't have to be unique: the catalog can contain several items with the same name (FR16; MI19 2.4 §1)
**And** Unit price is in USD with a "$" prefix and the decimal keypad, from 0 to 999,999.99 with up to 2 decimal places; zero is allowed, an empty value is not (UX-DR46; MI19 2.4 §3.1)
**And** the Unit price field accepts digits and one decimal point only; a keystroke that would make the value invalid (a letter, a minus sign, a third decimal place, or a value above 999,999.99) is ignored, so no error message is needed (MI19 2.4 §3.1)
**And** while I type, the thousands separator is added automatically (1234.5 is shown as 1,234.5); when I leave the field, the value is completed to 2 decimal places (1,234.50); amounts are always displayed like $1,234.56, for example 80 → $80.00, 0 → $0.00 (NFR6, UX-DR4; MI19 2.4 §3.1)
**And** Type and Tax status are radio buttons; I must explicitly select one option of each before saving (MI19 2.4 §3.1)
**And** grey helper texts are shown under the fields in the Add new item form only: "The name of your service or material." under Item name and "The price your customer pays." under Unit price (MI19 2.4 §3.1)

**Given** the Add new item or Edit item form
**When** I tap **Save**, which is always active
**Then** if a field is empty or invalid, the item is not saved, an error is shown in words under each invalid field, and focus moves to the first field with an error (MI19 2.4 §3.2)
**And** if all fields are valid, the item is saved, the form closes, I stay on the My Items screen, the item appears in its alphabetical position, and no success notification is shown (MI19 2.4 §3.2, §4)

**Given** an item in the list
**When** I tap its row
**Then** the row is highlighted while I press it, and the Edit item form opens (MI19 2.4 §2.1, §4)

**Given** an item in the list
**When** I tap its three-dot button
**Then** the item menu opens as a bottom sheet with the item name at the top, **Edit** (filled blue, white text) and **Delete item** (white background, red text and red border), and no other buttons (MI19 2.4 §2.4)
**And** **Edit** opens the Edit item form, **Delete item** starts deletion with confirmation, and tapping outside the menu or swiping it down closes it without changes (MI19 2.4 §2.4)

**Given** the Edit item form opens
**When** I look at it
**Then** the current Item name, Unit price, Type and Tax status are pre-filled and I can change any of them; the same field rules and save behaviour apply as when adding an item (FR16; MI19 2.4 §4)
**And** instead of the helper text, a grey hint is shown under Unit price: "Changes in My Items are not transferred to estimates and invoices already created." (MI19 2.4 §3.1, §4)
**And** a **Delete item** button (white background, red text and red border) is at the bottom of the form (MI19 2.4 §5)

**Given** I tap **Delete item** in the item menu or in the Edit item form
**When** the confirm dialog opens
**Then** it asks, for example, "Delete AC repair?" with the line "Documents already created keep this line." and two buttons: **Keep item** (filled blue, white text) and **Delete** (white background, red text and red border) (UX-DR15; MI19 2.4 §5)
**And** **Delete** removes the item from My Items and returns me to the My Items screen; **Keep item** leaves the item unchanged; no success notification is shown (MI19 2.4 §5)

**Given** an item is already used as a Line item in Estimates or Invoices
**When** I edit or delete it in My Items
**Then** all documents already created keep the Line item with the old name, price and tax status, for example Estimate E-0007 still shows "AC repair, $150.00" after "AC repair" is deleted (FR16; MI19 2.4 §1, §5)
**And** a deleted item disappears from the My Items list and from the Item picker, so it can't be added to new documents (MI19 2.4 §5)

**Given** I changed something in the Add new item or Edit item form
**When** I try to close the form without saving
**Then** a "Discard changes?" dialog shows with **Discard** (close the form and lose the changes) and **Keep editing** (return to the form); if I changed nothing, the form closes without confirmation (MI19 2.4 §6)

**Given** the catalog
**When** it is built
**Then** there is exactly one My Items catalog per Provider, empty by default, with no templates and no multiple catalogs; the Provider creates and manages their own items, and parts purchase costs are logged as Expenses (FR16 out of scope; T 41:04, T 42:33, T 47:21; FR57; MI19 2.4 §1, 2.5 §9)

**Given** saving fails or the item changed on another device since I opened it
**When** I save
**Then** what I typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**, or saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR16, T 1:06:34; NFR21; UX-DR38; MI19 2.4 §7)

**Given** another Provider's catalog item id
**When** it is requested
**Then** it returns not-found (NFR8; MI19 2.4 §7)

### Story 2.5: Item picker

As a Provider,
I want to select existing items from My Items or add a new item while creating or editing an Estimate or Invoice,
So that I can quickly add services, materials and parts to my documents.

**Acceptance Criteria:**

**Given** an Estimate or Invoice (new or being edited) opens the Item picker sheet (P-13)
**When** it opens
**Then** it shows a Search field at the top, my My Items list below it, and one button at the bottom (FR17; UX-DR20; MI19 2.5 §2)
**And** the rows are sorted and look the same as on the My Items screen (S/M badge, Item name, Unit price, Tax status), but instead of the three-dot button each row has a round selection mark on the right; with an empty Search field, all items are shown (MI19 2.5 §2)

**Given** My Items is empty
**When** the Item picker opens
**Then** it shows "No items yet. Add your first item." and **Add new item** (MI19 2.5 §3)

**Given** I type in the Search field
**When** the text matches an Item name
**Then** the same search rules as on the My Items screen apply: by Item name, partial, case-insensitive, several words in any order, updated as I type, starting from the first character (FR12; MI19 2.5 §3)
**And** if nothing matches, I see "No items found."; while no item is selected, **Add new item** is shown whether the Search field is empty or not and whether items are found or not (MI19 2.5 §3)

**Given** the Item picker list
**When** I tap a row
**Then** the item is selected: the row turns light blue with a blue border and the round mark shows a check mark; another tap unselects it (FR17; MI19 2.5 §2.1)
**And** I can select several items at once, and items selected before a new search stay selected, even when they are not shown in the current results (MI19 2.5 §2.1)
**And** while at least one item is selected, the button at the bottom is **Add N items** (filled blue), for example "Add 1 item", "Add 3 items", and **Add new item** is not shown; while no item is selected, the button is **Add new item** (outlined), also after I unselect all items (MI19 2.5 §2.1)

**Given** I tap **Add N items**, or successfully add a new item
**When** the Item picker closes
**Then** I return to the Estimate or Invoice, and each item appears there as a separate new Line item with its Item name, Unit price, Type and Tax status, and the same round S/M Type badge on the left as in My Items (FR17; MI19 2.5 §6)
**And** selected items are added in the order I selected them (MI19 2.5 §6)
**And** an item that is already in the Estimate or Invoice can be selected again and is added as another Line item (MI19 2.5 §6)

**Given** no item is selected
**When** I tap **Add new item**, including when My Items is empty or similar items are found
**Then** an empty form opens with Item name, Unit price, Type (Service / Material), Tax status (Taxable / Not taxable) and a **Save to My Items** checkbox, ticked by default, that I can untick (FR17, T 41:04; UX-DR20; MI19 2.5 §4)
**And** Item name and Unit price follow the same field rules as in My Items, with the helper texts "The name of your service or material." and "The price your customer pays." under them; Type and Tax status have no option selected by default and I must select one of each (MI19 2.5 §4)
**And** the same save behaviour as in My Items applies: if a field is empty or invalid, nothing is saved, an error is shown in words under each invalid field, and focus moves to the first field with an error (MI19 2.5 §4)
**And** the "Discard changes?" rule from Story 2.4 applies to this form (MI19 2.5 §4)
**And** to add selected items and a new item, I first tap **Add N items**, then open the Item picker again from the Estimate or Invoice and tap **Add new item** (MI19 2.5 §4)

**Given** I save the new item
**When** **Save to My Items** is ticked
**Then** the item is saved to My Items and also added to the current Estimate or Invoice as a Line item; it stays in My Items even if I later remove this Line item or delete the Estimate or Invoice (FR17; MI19 2.5 §5)
**And** if saving to My Items fails or the data changed on another device, the save-error rules from Story 2.4 apply (NFR16, NFR21; MI19 2.5 §5)

**Given** I save the new item
**When** **Save to My Items** is unticked
**Then** the item is added only to the current Estimate or Invoice as a Line item and is not saved to My Items (FR17; MI19 2.5 §5)

**Given** the Item picker is open, with or without selected items
**When** I close it with ✕
**Then** I return to the Estimate or Invoice, nothing is added or changed, and the selection is not kept (MI19 2.5 §7)

**Given** a catalog item and a Line item made from it
**When** either one is changed
**Then** the other doesn't change automatically (FR16, FR17; MI19 2.5 §8)

**Given** the Item picker
**When** it is built
**Then** catalog items can't be edited in the picker and there is no link to open My Items from it; My Items is managed from More → My Items (MI19 2.5 §9)

## Epic 3: Jobs: one place for each piece of work

A Provider can open a Job for a Customer, move it through its statuses by hand, see open work on the Jobs home, and delete Jobs that have nothing sent.

### Story 3.1: Create a Job and see its detail screen

As a Provider,
I want to open a Job for a customer and see it on one screen,
So that each piece of work has one place instead of a note in the van.

**Acceptance Criteria:**

**Given** I am on a Customer card (P-10)
**When** I tap **New Job**
**Then** a Job is created for that Customer in status Created, titled "{Customer name} – {date}", and P-07 Job detail opens (FR14, FR18; T 1:57:01, T 50:02; status Created T 1:58:34; default title `[ASSUMPTION]`)

**Given** P-07 Job detail
**When** it renders
**Then** it shows the Customer (name, tap-to-call phone, Address), the Job title and details, and the Job status chip at the top (FR23 skeleton; UX-DR11)
**And** sections for Visits, Estimate and Invoice, Expenses and Profit are added to this screen by Epics 4–7; this story renders only what exists (FR23 `[ASSUMPTION — layout]`)
**And** on ≥ 1024 px it uses the two-column layout from EXPERIENCE.md (UX-DR48)

**Given** I open More actions → Edit Job title
**When** I change the title or details and save
**Then** the change is saved, with the shared save-failure and concurrency behaviours (FR18; NFR16, NFR21 `[ASSUMPTION]`)

**Given** the Job data model
**When** it is defined
**Then** each Job belongs to exactly one Customer of one Provider (Glossary "Job", T 1:57:01; NFR8 `[ASSUMPTION]`)
**And** the Customer delete guard from Story 2.3 now includes the Customer's Jobs in what gets deleted

**Given** another Provider's Job id
**When** it is requested
**Then** it returns not-found (NFR8 `[ASSUMPTION]`)

### Story 3.2: Change a Job's status by hand

As a Provider,
I want to set a Job to Scheduled, In progress, Completed or Cancelled myself,
So that my list reflects where each Job really is.

**Acceptance Criteria:**

**Given** P-07
**When** I tap the status control ("Status: [chip] ›")
**Then** a bottom sheet lists Created, Scheduled, In progress, Completed and Cancelled as radio rows with their chips (UX-DR33; FR20, T 1:58:34; Cancelled `[ASSUMPTION — OQ-9]`)

**Given** any current status
**When** I pick any other status
**Then** the Job moves to it; any status can go to any other (FR20, T 1:58:34; §6.2 Job)

**Given** I pick Completed
**When** the change is saved
**Then** the completion date and time are recorded and shown as "Completed 11/05/2026, 3:20 PM" in my time zone (FR20 `[ASSUMPTION]`; UX-DR4, NFR6)
**And** moving the Job away from Completed clears the completion date (FR20 `[ASSUMPTION]`)

**Given** I pick Cancelled
**When** I confirm "Cancel this Job? Its visits stay on the calendar, greyed out."
**Then** the Job is Cancelled and P-07 shows the neutral banner "This Job is cancelled."; the status control can reopen it (EXPERIENCE.md Job status control and Job detail actions; UX-DR13, UX-DR40)

**Given** status chips
**When** they render anywhere
**Then** they use the word plus family from DESIGN.md: Created and Cancelled neutral, Scheduled and In progress info, Completed success (UX-DR11 `[ASSUMPTION — family mapping]`)

**Given** OQ-30 may replace these statuses with Active / Complete
**When** statuses are implemented
**Then** the status list is defined in one place so it can change without touching every screen (FR20 Open: OQ-30)

### Story 3.3: Jobs home with the Job list

As a Provider,
I want the app to open on my list of open Jobs,
So that I see what's on my plate as soon as I open it.

**Acceptance Criteria:**

**Given** I open the app or tap **Jobs**
**When** P-03 loads
**Then** the title uses the headline style and the list shows Jobs filtered to **Open** by default; Completed and Cancelled are hidden by default (FR24 `[ASSUMPTION]`; EXPERIENCE.md P-03, from module-4 UX-13)

**Given** the segmented filter **Open / Completed / Cancelled**
**When** I switch it
**Then** the list shows only Jobs in that group (FR24; DESIGN.md segmented-control)

**Given** a Job row
**When** it renders
**Then** line 1 is the Customer, line 2 the Job title, and on the right the amount and the status chip (FR24; UX-DR10)
**And** the amount is the Invoice total, else the Estimate total, else empty; until Epics 4 and 5 there is no amount (FR24 `[ASSUMPTION]` (TN A-15))

**Given** I have no Jobs at all
**When** P-03 loads
**Then** I see the first-run welcome from Story 1.5 with the text button "Add a customer first" (EXPERIENCE.md P-03 empty)

**Given** a filter has no Jobs
**When** it is selected
**Then** I see "No open Jobs yet" (or the matching group) (EXPERIENCE.md P-03 empty)

**Given** I tap a row
**When** it opens
**Then** P-07 for that Job opens (EXPERIENCE.md P-07 "Reached from a Job row")

**Given** a 4G connection
**When** I open the Jobs home
**Then** it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`)

**Given** the phone's large-text setting or 200% browser zoom
**When** Job rows render
**Then** text wraps without truncation or horizontal scroll and each row stays at least 64 px tall (NFR18 `[ASSUMPTION]`; UX-DR10, UX-DR47)

### Story 3.4: Delete a Job

As a Provider,
I want to delete a Job I created by mistake,
So that my Job list stays accurate.

**Acceptance Criteria:**

**Given** P-07
**When** I open **More actions**
**Then** a bottom sheet lists Edit Job title and Delete Job in words (UX-DR9; EXPERIENCE.md Job detail actions)

**Given** the Job has no sent Document and no Payment
**When** I tap Delete Job and confirm "Delete this Job? Its visits, draft documents and expenses will be deleted too."
**Then** the Job and its Visits, draft Documents and Expenses are deleted and I return to P-03 (FR25 `[ASSUMPTION — OQ-42]`; UX-DR15)

**Given** the Job has a sent Document or a Payment
**When** I open More actions
**Then** Delete Job is not offered (FR25 `[ASSUMPTION — OQ-42]`; EXPERIENCE.md Job detail actions)
**And** this guard is the same single check used by Story 2.3, extended per Job
**And** Open: what the Provider may delete himself is a question for the client (OQ-42)

## Epic 4: Estimates the Customer approves from a link

A Provider can build a priced Estimate, send it by email in one tap, and get the Customer's approval or rejection with a comment from a no-login link; then revise, withdraw, cancel or copy it, with every sent Version kept and the Provider notified in the app and by email.

### Story 4.1: Estimate editor: Customer and items

As a Provider,
I want to start an Estimate and add items from My prices or by typing,
So that I can price a Job on my phone in a couple of minutes.

**Acceptance Criteria:**

**Given** the Jobs home, a Customer card, or the Estimate section of a Job
**When** I tap **New Estimate**
**Then** P-11 Estimate editor opens; from a Customer card or Job the Customer is already filled in (FR26, FR14; T 44:08, T 50:29; EXPERIENCE.md P-11, from module-4 UX-2)
**And** the Jobs home first-run screen now shows **New Estimate** in the sticky action bar (EXPERIENCE.md P-03 empty)

**Given** the editor starts without a Customer
**When** it opens
**Then** the Customer picker shows a search field and the list, with "New customer" as the first row; creating one returns with it picked (UX-DR18)

**Given** an empty item list
**When** I tap the large **Add item** button
**Then** the Item picker from Story 2.5 opens, and the chosen or new item becomes a Line item with its name and unit price (FR27, FR17; T 41:04)

**Given** a Line item row
**When** I edit it
**Then** quantity uses a −/+ stepper that can also be typed, unit price uses the decimal keypad with "$", and the amount updates live; Remove is inside the row editor, never a swipe (UX-DR20; FR27)
**And** quantity ≤ 0 or unit price < $0 is refused in words under the field (FR27, BR-13 `[ASSUMPTION]`)

**Given** the new Estimate
**When** it is first saved
**Then** it gets the next sequential per-Provider number E-0001, E-0002… and an issue date (FR40 `[ASSUMPTION — OQ-22]`)
**And** it is a Draft (§6.2 Estimate `[ASSUMPTION — OQ-9]`)

**Given** I am editing
**When** a few seconds pass or I leave the screen
**Then** the draft saves automatically and the header shows "Saving…" then "Saved" (UX-DR38 `[ASSUMPTION]`)

**Given** a phone screen
**When** the editor renders
**Then** it is a single column; on ≥ 1024 px the form is on the left and a live Customer preview on the right (UX-DR48; EXPERIENCE.md Inspiration, Invoice Simple T 0:04)
**And** there are no Photos, discounts, deposits or extra price options on the Estimate (FR27 out of scope; T 44:08, T 1:33:00, T 48:16, T 1:31:18)

**Given** saving fails or the record changed on another device since I opened it
**When** I save
**Then** what I typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**, or saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR16, T 1:06:34; NFR21 `[ASSUMPTION]`; UX-DR38)

**Given** another Provider's Estimate id
**When** it is requested
**Then** it returns not-found (NFR8 `[ASSUMPTION]`)

**Given** a 4G connection
**When** I open the Estimate editor
**Then** it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`)

### Story 4.2: Estimates always belong to a Job

As a Provider,
I want each new Estimate to land on the right Job automatically,
So that I never have to set up a Job before quoting.

**Acceptance Criteria:**

**Given** I start an Estimate outside a Job and pick a Customer
**When** that Customer has an open Job (not Completed or Cancelled) with no Estimate
**Then** the sheet "Add to the open Job '{title}'?" offers **Add to this Job** (primary) and **Start a new Job** (secondary) (FR19 `[ASSUMPTION — OQ-4]`; UX-DR19)

**Given** no such Job exists, or I tap Start a new Job
**When** the Estimate is saved
**Then** a new Job in status Created titled "{Customer name} – {date}" is created and the Estimate is put on it (FR19 `[ASSUMPTION — OQ-4]`; title `[ASSUMPTION]`)

**Given** a Job
**When** I try to add a second Estimate while it has one that isn't Cancelled
**Then** it isn't allowed; a Job has at most one non-Cancelled Estimate (Glossary "Job" `[ASSUMPTION — OQ-4]`)

**Given** P-07 Job detail
**When** the Job has an Estimate
**Then** an Estimate section shows its number, total and status chip, and tapping the title opens P-14 (FR23; EXPERIENCE.md Estimate vs Invoice, one Document)
**And** the sticky bar follows the EXPERIENCE.md table: no Documents → **New Estimate**; Estimate Draft → **Open Estimate**; Estimate Cancelled → **New Estimate** (UX-DR40)
**And** the Job row on P-03 shows the Estimate total as its amount (FR24 `[ASSUMPTION]` (TN A-15))

### Story 4.3: Tax and totals on an Estimate

As a Provider,
I want tax pre-filled from my settings and the totals calculated for me,
So that my numbers are right without doing maths on site.

**Acceptance Criteria:**

**Given** a new Estimate
**When** it opens
**Then** the tax control shows one line such as "Sales tax 8.25% · Change", pre-filled from P-23 (FR27, FR3; T 43:06, T 43:17; TN Q-27; tax on Estimates TAX-3; UX-DR21)

**Given** I tap **Change**
**When** the sheet opens
**Then** I can change the tax name and rate (0–100%, up to 3 decimal places) for this Document only (FR27; TAX-4; BR-13; M05 slide 9)

**Given** a Line item
**When** I add or edit it
**Then** it has a taxable / not taxable mark I can switch (FR27, TAX-2)
**And** Open: whether a new Line item starts as taxable or not taxable (OQ-39). The answer is needed before this story starts; if the Provider chooses the default, the setting goes into Story 1.8

**Given** tax at 10%, "Labor, 2 hours" $80.00 not taxable and "Filter" $20.00 taxable
**When** the totals block renders
**Then** it shows Subtotal $100.00, Sales tax (10% on $20.00) $2.00, Total $102.00, recalculated live as I type (FR27; TAX-1, TAX-2; UX-DR22)

**Given** tax at 8.25% and two taxable items $90.00 + $90.00
**When** the totals block renders
**Then** it shows Subtotal $180.00, Sales tax (8.25%) $14.85, Total $194.85 (FR27; UX-DR22)

**Given** any tax amount with a fraction of a cent
**When** it is calculated
**Then** it is rounded half-up to the cent, with unit tests for documents with all, some and no taxable items (FR27, BR-13 `[ASSUMPTION]`)

### Story 4.4: Send an Estimate by email

As a Provider,
I want to send an Estimate to my customer in one tap after checking who it goes to,
So that it feels like sending a text, with no wrong address.

**Acceptance Criteria:**

**Given** a Draft Estimate whose Customer has an email, my email is verified, and my business name and phone are set
**When** I tap **Send to {Customer}**
**Then** the send confirmation sheet shows "Send Estimate E-0001?", the recipient email in body-strong and the Total in amount-large, with **Send** and **Not yet** (FR28; UX-DR16, from module-4 UX-5)

**Given** I tap **Send**
**When** the email service accepts the message
**Then** an unchanged Version is stored (Line items, tax, totals, Company profile, Customer name, email and Address), the status becomes **Sent**, P-14 opens with the Sent chip and a timeline entry, and the toast reads "Estimate E-0001 sent to linda@example.com, $180.00." (FR28, FR29 `[ASSUMPTION]`; UX-DR42; Estimate emailing `[ASSUMPTION — OQ-3]`, T 1:27:33)
**And** the email is handed to the email service within 1 minute, from a verified domain, with my business name as the sender name (NFR20 `[ASSUMPTION]`)
**And** the email's link opens that Version and carries no Private notes (FR13, NFR11)

**Given** the email service refuses the message
**When** I tap Send
**Then** I see "Couldn't send: {reason}." and the Estimate stays Draft (FR28; UX-DR42)

**Given** my email isn't verified, or my business name or phone is missing
**When** I view the Draft
**Then** Send is disabled with "Confirm your email to send documents." or "Add your phone number to send" linking to the right screen (FR1, FR2 `[ASSUMPTION]`; UX-DR42)

**Given** the Send button is working
**When** I tap it again
**Then** nothing happens: the button shows a spinner and "Sending…" and stays disabled (UX-DR37)

**Given** P-14 Document view for an Estimate
**When** it renders for Draft or Sent
**Then** the actions follow the EXPERIENCE.md table: Draft → **Send to Linda** / Edit / More: Copy, Cancel Estimate, Delete draft; Sent → "Waiting for Linda's answer" / Withdraw to edit / More: Resend, Copy, Cancel Estimate (UX-DR41)
**And** no work date is asked for or shown on the Estimate (FR28; T 1:01:54; TN Q-44)
**And** the delete guard from Stories 2.3 and 3.4 now counts this sent Estimate

**Given** an account whose email isn't verified
**When** it tries to send any Document through the API
**Then** the server refuses it; no other sending limits apply in v1 (NFR25; FR1 `[ASSUMPTION]`; further limits `[OQ-37]`)

**Given** the developers ship a PWA
**When** I send my first Estimate
**Then** an "Add to Home Screen" hint shows once, never on first open, and push is offered only after installing (UX-DR50 `[ASSUMPTION]`; NFR2, T 1:41:20)

### Story 4.5: Customer opens the Estimate link

As a Customer,
I want to open the Estimate from the email on any device without logging in,
So that I can read it as easily as a text message.

**Acceptance Criteria:**

**Given** a sent Estimate
**When** its link token is generated
**Then** it is random with at least 128 bits and opens exactly one Version (NFR9 `[ASSUMPTION — OQ-18 on expiry]`)
**And** link endpoints are rate-limited (NFR9)

**Given** I open the link on a phone, a computer, or inside the Gmail or Outlook mobile app
**When** C-01 loads
**Then** I see, without an account or login, the Document header (logo or monogram, business name, all phones as tap-to-call links, address if set, "Estimate E-0001", "Issued 10/27/2026", "For Linda Moore" with email and Address), the Line items, tax and the Total (FR30, FR4; T 1:43:24; UX-DR28; NFR3 `[ASSUMPTION — OQ-16]`)
**And** it loads within 2 s on 4G at p75 (NFR13 `[ASSUMPTION]`)
**And** it shows no Private notes, Expenses or Profit (FR13, NFR11)
**And** it uses the Provider business's voice and never shows our product logo (EXPERIENCE.md Voice and Tone; DESIGN.md Brand & Style `[ASSUMPTION]`)

**Given** any Customer page or Customer email
**When** it renders
**Then** the last line is "Problem with this document? Contact support@{product domain}." (FR65 `[ASSUMPTION — OQ-11, OQ-19]` (TN A-23); UX-DR31, open as UX-2)

**Given** a 360 px phone and an Estimate with up to 3 Line items
**When** C-01 loads
**Then** the header, the Total and the main button are visible without scrolling; longer Estimates keep the main button in the sticky bar (UX-DR49 `[ASSUMPTION]`)

**Given** a link that doesn't exist
**When** it is opened
**Then** I see "This link isn't valid. Please check the email or contact the business that sent it." (UX-DR43)

### Story 4.6: Customer approves or rejects the Estimate

As a Customer,
I want to approve the Estimate, or reject it and say what I'd like changed,
So that I can reply in one tap without a phone call.

**Acceptance Criteria:**

**Given** C-01 for a Sent Estimate
**When** I tap **Approve**
**Then** **Yes, approve** replaces it in the same spot, and only that second tap approves (FR31; T 21:33; UX-DR29)
**And** approval is a form submission (POST), never a result of just opening the link, so email scanners can't approve (NFR9 `[ASSUMPTION]`)
**And** there is no signature or name entry (FR31, T 21:33)

**Given** I tap **Reject**
**When** the comment box "What would you like changed?" appears
**Then** a comment is required, plain text, up to 1,000 characters with a counter from 900, and **Send to Frank** confirms (FR31 `[ASSUMPTION: the client said "we ask the customer to fill in the field"]`; T 1:35:20; UX-DR43)
**And** the comment is stored and shown as escaped plain text (NFR9)

**Given** I approved or rejected
**When** the page reloads or I open the link again
**Then** it shows "You approved this estimate on 10/27/2026. Frank's Heating & Air will contact you to schedule." or "You asked for changes on 10/27/2026. Frank's Heating & Air will send an updated estimate.", with no buttons (FR31; UX-DR43)

**Given** a response
**When** it is stored
**Then** the Estimate becomes Approved or Rejected, and the response record holds the Version, date and time, IP address, browser and any comment (FR29 `[ASSUMPTION]`; §6.2 Estimate; addendum "Electronic acceptance")

**Given** C-01
**When** it renders
**Then** there is no field to propose a price or a date (FR31, BR-19; T 1:33:00, T 1:01:54; TN Q-22, Q-36, Q-39, Q-44)

**Given** an Approved Estimate
**When** I, the Provider, open it
**Then** it can't be edited; P-14 shows "Approved" and the More actions Copy and Cancel Estimate (§6.2 Estimate; UX-DR41)

### Story 4.7: Notifications and "Needs you" cards

As a Provider,
I want to be told in the app and by email when a customer approves or rejects,
So that I can act right away, like scheduling the work.

**Acceptance Criteria:**

**Given** a Customer approves or rejects
**When** the response is stored
**Then** a Notification is created with the Customer, result, total and any comment, and an email is sent to me (FR32, FR56 `[ASSUMPTION — OQ-13]`; T 1:01:54)

**Given** the header
**When** I have unread Notifications
**Then** the bell shows a count badge ("9+" above nine) and its accessible name is "Notifications, {n} unread" (FR56; UX-DR7, UX-DR47)

**Given** I tap the bell
**When** P-04 opens
**Then** Notifications are listed newest first; unread rows are bold; each row is one sentence with the name, number and amount, plus date and time; tapping opens the Document or Job (FR56; UX-DR34)
**And** with none: "No notifications yet. We'll tell you when a customer replies or pays." (EXPERIENCE.md P-04 empty)

**Given** an actionable event
**When** I open the Jobs home
**Then** a "Needs you" section above the list shows one attention card per event, newest first: approved → green edge, "Linda approved Estimate E-0001, $150.00. Schedule the work." with **Schedule the work** opening the Job; rejected → amber edge, "Linda asked for changes: 'Can you do $150?'" with **Revise** opening P-11 (UX-DR12 `[ASSUMPTION]`)
**And** a card disappears once its action is done or the item is opened; the section is hidden when empty; P-04 keeps everything (UX-DR12 `[ASSUMPTION]`)

**Given** push notifications
**When** the app is installed to the home screen and I allowed notifications
**Then** the same events are pushed as well; in-app and email stay the guaranteed channels (FR56 `[ASSUMPTION]` (TN A-12); NFR2)

### Story 4.8: Bounced emails and Resend

As a Provider,
I want to know when an Estimate email didn't arrive and fix it,
So that a typo in an email address doesn't cost me the Job.

**Acceptance Criteria:**

**Given** a sent Estimate email bounces
**When** the email service reports it
**Then** the Version is marked **Not delivered** (danger chip next to the status), a Notification and email go to me, and a red "Needs you" card reads "Your Estimate to Linda wasn't delivered. Check her email address." with **Fix email** opening the Customer card (FR28, FR56; UX-DR11, UX-DR12, UX-DR42)

**Given** a Sent + Not delivered Estimate on P-14
**When** it renders
**Then** the actions are **Fix email** / **Resend** / More: Withdraw to edit, Copy, Cancel Estimate (UX-DR41)

**Given** I tap **Resend**
**When** the "Send again?" sheet shows the Customer's current email and I tap Send
**Then** the same Customer link is emailed again to the current email, without a new Version (FR28; UX-DR16 `[ASSUMPTION — module-4 UX-5]`)

### Story 4.9: Revise a Rejected Estimate and send a new Version

As a Provider,
I want to change a rejected Estimate with the customer's comment in front of me and send version 2,
So that I can answer a price objection quickly.

**Acceptance Criteria:**

**Given** a Rejected Estimate
**When** I tap **Revise** (P-14, P-07 or the attention card)
**Then** P-11 opens with the quoted comment pinned at the top: "Linda asked: 'Can you do $150?'" (FR34, T 1:33:00; UX-DR25)

**Given** I change items and tap **Send version 2** → **Send**
**When** the email is accepted
**Then** a new Version is stored and the Estimate becomes Sent (FR34; §6.2 Estimate)
**And** the older link now shows "This estimate was updated. Check your email for the latest version." with no prices and no buttons (FR29 `[ASSUMPTION]`; UX-DR43)

**Given** P-14
**When** I look at the status timeline
**Then** it lists events with dates, for example "Sent 10/27/2026, 4:12 PM · Rejected 10/27/2026, 6:40 PM: 'Can you do $150?' · Version 2 sent…" (UX-DR24)
**And** tapping "Version n sent" opens that Version exactly as sent, read only, with the neutral banner "Version 1 · sent 10/27/2026, 4:12 PM · read only" and no actions (FR29 `[ASSUMPTION]`; UX-DR24)

### Story 4.10: Withdraw or cancel an Estimate

As a Provider,
I want to take back an Estimate before the customer answers, or cancel it when the Job is off,
So that the customer never acts on something out of date.

**Acceptance Criteria:**

**Given** a Sent Estimate with no response
**When** I tap **Withdraw to edit**
**Then** it returns to Draft and its link shows "This estimate was withdrawn. Frank's Heating & Air may send a new one." (FR33 `[ASSUMPTION]`; UX-DR43)

**Given** a Draft, Sent, Rejected or Approved Estimate
**When** I tap Cancel Estimate and confirm "Cancel this Estimate? Linda's link will say it was cancelled."
**Then** it becomes Cancelled and its link shows "This estimate was cancelled. Questions? Call Frank's Heating & Air: (555) 010-2000." (FR35 `[ASSUMPTION — OQ-9]`; UX-DR15, UX-DR43)
**And** the Job can now get a new Estimate (Glossary "Job" `[ASSUMPTION — OQ-4]`)

**Given** a Cancelled Estimate on P-14
**When** it renders
**Then** the only action is **Copy** (FR35; UX-DR41)

**Given** extra work is found after approval
**When** the Provider needs re-approval
**Then** the supported path is to cancel or copy the Approved Estimate and send the copy, until OQ-2 is answered (FR36 note, T 24:37; OQ-2)

### Story 4.11: Estimates list, copy and delete drafts

As a Provider,
I want to see all my Estimates and copy an old one,
So that repeat Jobs take seconds.

**Acceptance Criteria:**

**Given** More → Estimates (P-18)
**When** it loads
**Then** rows show number, Customer, total, date and status chip, newest first, with **New Estimate** in the sticky bar; with none: "No Estimates yet." (FR36, T 44:08; UX-DR10; EXPERIENCE.md P-18, from module-4 S-08)
**And** the More menu shows "Estimates" under Lists (UX-DR8)

**Given** any Estimate, including a Cancelled one
**When** I tap **Copy**
**Then** a new Draft is created with the Line items and tax but no status, comments or Customer links (FR26 `[ASSUMPTION]`)
**And** it goes onto a new Job, unless I started it inside a Job that has no Estimate or a Cancelled one; the toast says where, for example "Copied to a new Job for Linda." (FR26 `[ASSUMPTION]`; EXPERIENCE.md Document view)
**And** if the Customer of the copied Estimate is archived, the Customer field of the copy is empty (FR26; M12 D6)

**Given** a Draft Estimate
**When** I tap **Delete draft** and confirm
**Then** it is deleted; Sent, Approved, Rejected and Cancelled Estimates can't be deleted (FR36; UX-DR15)

## Epic 5: Invoices

A Provider can turn an Approved Estimate into an Invoice in at most 3 taps, or invoice directly, add Before and After Photos, send it with "Pay directly", and compare Estimate and Invoice.

### Story 5.1: Create an Invoice from an Approved Estimate

As a Provider,
I want to turn the approved Estimate into an Invoice in one tap,
So that I can bill from the driveway without retyping anything.

**Acceptance Criteria:**

**Given** a Job whose Estimate is Approved and has no Invoice
**When** I tap **Create Invoice** on P-07 or P-14
**Then** a Draft Invoice is created on the same Job with the Estimate's Line items and tax copied in, and P-12 Invoice editor opens with them editable (FR37; UX-DR40, UX-DR41)
**And** each copied Line item keeps a link to its source Estimate line (FR23 `[ASSUMPTION — layout]`)

**Given** the new Invoice
**When** it is first saved
**Then** it gets the next per-Provider number I-0001, I-0002…, an issue date, and shows "Due on receipt" (FR40 `[ASSUMPTION — OQ-22]`)
**And** tax and totals work exactly as on Estimates, reusing Story 4.3 (FR44; T 43:06, T 43:17; TN Q-27)

**Given** an Invoice now exists for the Estimate
**When** the Customer opens the Estimate's link
**Then** it shows "An invoice was issued for this estimate. Check your email." with no buttons (FR37 `[ASSUMPTION]`; UX-DR43)
**And** P-14 for that Estimate shows **Open Invoice** as primary and Copy in More actions (UX-DR41)

**Given** P-12 on phone or desktop
**When** it renders
**Then** it follows the same editor, item, autosave and live-preview rules as P-11 (UX-DR20, UX-DR22, UX-DR38, UX-DR48; EXPERIENCE.md P-12, from module-4 S-09)

**Given** saving fails or the record changed on another device since I opened it
**When** I save
**Then** what I typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**, or saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR16, T 1:06:34; NFR21 `[ASSUMPTION]`; UX-DR38)

**Given** another Provider's Invoice id
**When** it is requested
**Then** it returns not-found (NFR8 `[ASSUMPTION]`)

**Given** a 4G connection
**When** I open the Invoice editor
**Then** it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`)

### Story 5.2: Create an Invoice without an Estimate

As a Provider,
I want to invoice a regular customer directly,
So that quick and repeat Jobs don't need an Estimate first.

**Acceptance Criteria:**

**Given** a Customer card, the Jobs home, or a Job with no Invoice
**When** I tap **New Invoice**
**Then** P-12 opens with the Customer filled in where known (FR38, FR14; T 50:02 `[ASSUMPTION — OQ-4]`)

**Given** I start it outside a Job
**When** the Customer has an open Job with no Invoice and whose Estimate isn't Sent
**Then** the sheet "Add to the open Job '{title}'?" is shown; otherwise a new Job in status Created is created silently (FR19 `[ASSUMPTION — OQ-4]`; UX-DR19)

**Given** a Job whose Estimate is Sent
**When** I look at P-07
**Then** "New Invoice" isn't offered and the Estimate section says "To invoice now, withdraw or cancel the Estimate first." (FR38; UX-DR40)

**Given** a Job
**When** I try to add an Invoice while it has one that isn't Void
**Then** it isn't allowed; a Job has at most one non-Void Invoice (Glossary "Job" `[ASSUMPTION — OQ-4]`)

**Given** P-07
**When** the Job has an Invoice
**Then** the Invoice section shows number, total and status chip, the sticky bar follows the EXPERIENCE.md table (Invoice Draft → Open Invoice; Sent → Open Invoice; Paid → Open Invoice), and the Job row amount is the Invoice total (FR23, FR24 `[ASSUMPTION]`; UX-DR40)

### Story 5.3: Before and After Photos on an Invoice

As a Provider,
I want to add before and after photos from my phone to the Invoice,
So that the customer sees the work I did.

**Acceptance Criteria:**

**Given** P-12
**When** it renders
**Then** it shows two labelled 120 px slots, "Before" and "After", each with **Take photo** (opens the camera directly) and **Choose from phone** (gallery), then **Add more** with a counter "n of 10" (FR39; T 32:13, T 1:39:53; NFR4; UX-DR23)

**Given** I already have 10 Photos
**When** I look at Add more
**Then** it is not available (FR39 `[ASSUMPTION]`)

**Given** I pick a Photo
**When** it uploads
**Then** it is compressed in the browser to at most 2 MB, uploads within 10 s on 4G, shows a progress ring, and I can keep editing meanwhile (NFR14 `[ASSUMPTION]`; UX-DR23)
**And** a failed upload shows "Didn't upload" with **Try again**

**Given** a stored Photo
**When** it is saved on the server
**Then** EXIF and location metadata are stripped, it is stored privately, and it is served only through short-lived signed URLs issued after the session or Customer link is checked (NFR12 `[ASSUMPTION]`) `[NEEDS-ARCH]`

**Given** a filled slot
**When** I tap it
**Then** I can **Replace** or **Remove** the Photo (UX-DR23)

### Story 5.4: Send an Invoice with "Pay directly"

As a Provider,
I want to email the Invoice and show the customer how to pay me,
So that I get paid even without card payments set up.

**Acceptance Criteria:**

**Given** a Draft Invoice whose Customer has an email
**When** I tap **Send Invoice to {Customer}** and then **Send** on the sheet
**Then** a Version is stored, the status becomes Sent, and the toast reads "Invoice I-0001 sent to linda@example.com, $150.00." (FR41; T 57:49, T 1:27:33; UX-DR16)
**And** from an Approved Estimate, Create Invoice → Send Invoice → Send is exactly 3 taps, not counting Photos (NFR17 `[ASSUMPTION]`; EXPERIENCE.md Flow 4)

**Given** no Payout account is connected (always true until Epic 8)
**When** I send for the first time
**Then** a note shows once per Provider: "Linda will see your phone number to pay you directly. Want card payments? Set up in 2 minutes." with **Send anyway** (FR41 `[ASSUMPTION — OQ-8]`; UX-DR42 `[ASSUMPTION]`; "Set up card payments" is added in Epic 8)

**Given** the Customer opens the Invoice link (C-02)
**When** it loads
**Then** it shows the Document header with "Due on receipt", the Line items, totals, the Photos as a 2-column grid with their labels, and the box "Pay Frank's Heating & Air directly" with the phone as a large tap-to-call link and a **Call** button (FR41 `[ASSUMPTION — OQ-8]`, FR39; UX-DR28, UX-DR30)
**And** the link rules from Story 4.5 apply: token, rate limit, no login, 2 s load, support footer, no Private notes, Expenses or Profit (NFR9, NFR13, FR65, NFR11)

**Given** a bounce or a Resend
**When** it happens on an Invoice
**Then** Not delivered, the Notification, the "Fix email" card and Resend work as in Story 4.8 (FR41, FR28, FR56)

### Story 5.5: Correct or void a Sent Invoice

As a Provider,
I want to fix a sent Invoice or cancel it,
So that the customer always sees the right bill.

**Acceptance Criteria:**

**Given** a Sent Invoice
**When** I tap More actions → Edit and confirm "Linda's link will say the Invoice was updated."
**Then** the Invoice returns to Draft, and the old link shows "This invoice was updated. Check your email for the latest version." (FR42 `[ASSUMPTION]`; UX-DR41, UX-DR43)
**And** sending it again stores a new Version (FR29)

**Given** a Draft or Sent Invoice
**When** I tap Void and confirm
**Then** it becomes Void, its link shows "This invoice was cancelled. …", and the Job can get a new Invoice (FR43 `[ASSUMPTION]`; UX-DR43)

**Given** a Paid or Void Invoice
**When** I look at its actions
**Then** Void isn't offered on Paid; a Void Invoice offers only Copy (FR43, FR46; UX-DR41)

### Story 5.6: Compare the Estimate and the Invoice on the Job

As a Provider,
I want to see what changed between my Estimate and my Invoice,
So that I know exactly why the final bill differs.

**Acceptance Criteria:**

**Given** a Job with both an Estimate and an Invoice on a phone
**When** P-07 renders
**Then** a stacked list shows each Line item with "Estimate $90.00 → Invoice $120.00" (old value in ink-secondary) and a chip: **Added**, **Removed** (name struck through) or **Changed** (quantity or price) (FR23, T 1:57:01 `[ASSUMPTION — layout]`; UX-DR26)
**And** unchanged lines collapse into "3 items unchanged", which expands on tap
**And** the last row is the difference: "Invoice is $30.00 more than the Estimate"

**Given** the same Job on ≥ 1024 px
**When** P-07 renders
**Then** Estimate and Invoice are side by side with the chips between them (FR23; UX-DR26, UX-DR48)

**Given** only one Document exists
**When** P-07 renders
**Then** that Document's items and Total show alone (FR23)

### Story 5.7: Invoices list, copy and delete drafts

As a Provider,
I want to see all my Invoices and copy an old one,
So that billing a repeat customer is quick.

**Acceptance Criteria:**

**Given** More → Invoices (P-19)
**When** it loads
**Then** rows show number, Customer, total, date and status chip, newest first, with **New Invoice** in the sticky bar; with none: "No Invoices yet." (FR45, T 44:08; UX-DR10)
**And** the More menu shows "Invoices" under Lists (UX-DR8)

**Given** any Invoice
**When** I tap **Copy**
**Then** a new Draft Invoice with the same Line items and tax is created (FR45)

**Given** a Draft Invoice
**When** I tap **Delete draft** and confirm
**Then** it is deleted; other statuses can't be deleted (FR45; FR46 `[ASSUMPTION]`)
**And** the delete guards from Stories 2.3 and 3.4 now count sent Invoices and Payments

## Epic 6: Expenses and Profit

A Provider can log what a Job cost and see its Profit, plus a this-week and this-month overview of what they actually made: the product's reason to exist.

### Story 6.1: Log Expenses on a Job

As a Provider,
I want to note what I spent on a Job, like a part or fuel,
So that I know what the Job really cost me.

**Acceptance Criteria:**

**Given** P-07 Job detail
**When** the Job has no Expenses
**Then** the Expenses section shows "No expenses yet: Add expense" (EXPERIENCE.md P-07 empty)

**Given** I tap **Add expense**
**When** the P-16 sheet opens
**Then** it asks for a description, an amount in USD with the decimal keypad and "$", and a date (today by default) (FR57; T 1:16:52, T 1:57:01; UX-DR17, UX-DR46)
**And** an amount of $0 or less is refused with "Amount must be more than $0" (FR57; EXPERIENCE.md P-16 error)

**Given** saved Expenses
**When** I tap one
**Then** I can edit or delete it; delete asks for confirmation (FR57; UX-DR15)

**Given** the Expense model
**When** it is defined
**Then** every Expense belongs to exactly one Job and has an optional Visit reference; the Visit picker is added to the sheet in Epic 7 (FR57; Glossary "Expense")
**And** there are no receipt photos, no categories and no Expenses outside a Job (FR57 `[ASSUMPTION — OQ-15, OQ-5]`; Open: OQ-32)

**Given** any Customer-facing page or email
**When** it renders
**Then** no Expense ever appears (FR59, NFR11; T 1:16:40)

**Given** saving fails or the record changed on another device since I opened it
**When** I save
**Then** what I typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**, or saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR16, T 1:06:34; NFR21 `[ASSUMPTION]`; UX-DR38)

**Given** another Provider's Expense id
**When** it is requested
**Then** it returns not-found (NFR8 `[ASSUMPTION]`)

### Story 6.2: Job Profit

As a Provider,
I want each Job to show what I invoiced, what I spent and what I made,
So that I finally know whether a Job made money.

**Acceptance Criteria:**

**Given** a Job with a Paid Invoice of $150.00 including no tax and Expenses of $50.00
**When** P-07 renders
**Then** the Profit figure shows "Invoiced $150.00 · Expenses $50.00 · Payment fees $0.00" and the result "Profit $100.00" in green, large (FR58 `[ASSUMPTION — OQ-5]`; Glossary "Profit"; UX-DR27)
**And** "Invoiced" is the Invoice total **excluding tax** (FR58 `[ASSUMPTION — OQ-5]`)
**And** Payment fees are $0.00 until card payments arrive in Epic 8 (FR58; BR-5)

**Given** the result is negative
**When** P-07 renders
**Then** it shows "Loss −$20.00" in red with the word and the minus sign (UX-DR27; DESIGN.md Colors "Avoid colour as the only signal")

**Given** the Invoice isn't Paid yet
**When** P-07 renders
**Then** the result reads "Expected profit $95.35" in ink with an **Expected** chip (FR58 `[ASSUMPTION]`; UX-DR27)

**Given** the Job has Expenses but no Invoice
**When** P-07 renders
**Then** it shows "Costs so far: $50.00" and no result line (FR58 `[ASSUMPTION — OQ-5]`; UX-DR27)

**Given** a Completed Job with no Invoice
**When** P-07 renders
**Then** it shows "Invoiced $0.00" and the result as a Loss of its Expenses (FR58 `[ASSUMPTION — OQ-5]`; UX-DR27)

**Given** any change to Line items, tax, Payment or Expenses
**When** P-07 is shown again
**Then** all figures are recalculated (FR58)
**And** the calculation lives in one tested function so OQ-5 answers change it in one place

### Story 6.3: Profit overview for this week and this month

As a Provider,
I want to see on Friday evening what I made this week and this month,
So that I can raise prices on Jobs that don't pay.

**Acceptance Criteria:**

**Given** More → Profit & payments (P-20)
**When** I open it
**Then** the **Profit** tab and **This week** are selected; a segmented control switches This week / This month (FR59; UX-DR8; DESIGN.md segmented-control)
**And** the More menu shows "Profit & payments" under Lists; the **Payments** tab is added in Epic 8 (UX-DR8)

**Given** a period
**When** the overview loads
**Then** it shows the headline "This week you made $920.20", then "6 Jobs completed · Invoiced $1,240.00 · Expenses $310.00 · Payment fees $9.80" (FR59 `[ASSUMPTION — OQ-5]`; EXPERIENCE.md Flow 6; UX-DR45)
**And** it counts Jobs **Completed** in the period by their completion date, each with all its Expenses whatever their date; a Completed Job with no Invoice counts $0 invoiced (FR59 `[ASSUMPTION — OQ-5]`)
**And** a week runs Monday to Sunday and both periods use my time zone (FR59 `[ASSUMPTION]`; NFR6)

**Given** Expenses dated in the period on Jobs not counted above that are Cancelled or have no Invoice
**When** the overview renders
**Then** they show as a separate line "Costs on unbilled Jobs: $22.00 (not included above)" (FR59 `[ASSUMPTION — OQ-5]`)

**Given** the list of counted Jobs
**When** I scroll
**Then** each row shows the Customer, Job title and its Profit, for example "Gutter cleaning – Pine St: $8.00", and tapping opens P-07 (FR59; UX-DR27)

**Given** no Job was completed in the period
**When** the tab loads
**Then** I see "No completed Jobs this week yet. Completed Jobs and their profit will show here." (EXPERIENCE.md P-20 empty)

**Given** the Profit tab
**When** it renders
**Then** it uses plain numbers only, with no charts, sparklines or gauges (UX-DR46 `[ASSUMPTION]`; DESIGN.md Do's and Don'ts)

**Given** SM-5 (Profit drives retention)
**When** I open the Profit overview
**Then** an analytics event "profit_overview_opened" is recorded (PRD §9 SM-5 `[ASSUMPTION]`) `[NEEDS-ARCH]`

**Given** a 4G connection
**When** I open Profit & payments
**Then** it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`)

**Given** a Provider in a time zone other than US Eastern
**When** a Job is completed at 11:30 PM local time on Sunday
**Then** it counts in that week, not the next one (FR59; NFR6)

## Epic 7: Visits and Calendar

A Provider can schedule Estimate and Work visits on a Job and see them on a simple month and day calendar that opens the Job.

### Story 7.1: Add, edit and delete Visits on a Job

As a Provider,
I want to put a visit with a date and time window on a Job,
So that I stop forgetting appointments.

**Acceptance Criteria:**

**Given** P-07 Job detail
**When** the Job has no Visits
**Then** the Visits section shows "No visits yet: Add visit" (EXPERIENCE.md P-07 empty)
**And** when the Estimate is Approved and there's no Invoice, **Add visit** is also the sticky bar secondary (UX-DR40)

**Given** I tap **Add visit**
**When** the P-08 sheet opens
**Then** it asks for a date (native picker, today by default), a time window, a type (Estimate visit or Work visit), an Address (preset to the Customer's first Address, with the other Addresses or a one-off address to choose) and optional details (FR22; T 1:02:40; UX-DR46)
**And** the time window offers **Morning 8–12**, **Afternoon 12–4**, **All day (8–5)** and **Custom** with two native time pickers (UX-DR46 `[ASSUMPTION]`)

**Given** a custom end time that isn't after the start, for example 12:00 PM to 8:00 AM
**When** I save
**Then** saving is refused with "End time must be after the start." (FR22, T 1:02:40; EXPERIENCE.md P-08 error)
**And** start and end are always on the same day (FR22)

**Given** another Visit overlaps the chosen time that day
**When** I pick the time
**Then** an inline warning shows under the time fields, "You have another visit 9:00 AM–10:00 AM that day.", and saving is still allowed (FR22 `[ASSUMPTION]`; UX-DR36)

**Given** a saved Visit
**When** it is stored
**Then** its times are stored as local time in my time zone (FR22; NFR6)
**And** it appears in the Job's Visits section as a Visit card; tapping it reopens P-08 to edit or delete it with confirmation (FR22; UX-DR15)

**Given** the Expense sheet from Story 6.1
**When** the Job has Visits
**Then** it now offers an optional Visit picker (FR57)

**Given** scope limits
**When** Visits are built
**Then** there are no repeating Visits, no calendar invites to Customers, no Visits without a Job, and no "add to my phone's calendar" (FR22 out of scope: T 1:05:43, `[OQ-10]`; Open: OQ-31, OQ-34)
**And** a Customer can never set or change a Visit date (BR-19; T 1:01:54)

**Given** I save a Visit
**When** the network fails
**Then** what I entered stays in the sheet with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16, T 1:06:34; message `[ASSUMPTION]`; UX-DR38)

**Given** the Visit was changed on another device since I opened it
**When** I save
**Then** saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR21 `[ASSUMPTION]`; UX-DR38)

**Given** another Provider's Visit id
**When** it is requested
**Then** it returns not-found (NFR8 `[ASSUMPTION]`)

### Story 7.2: Calendar month view

As a Provider,
I want a simple month calendar that shows which days have visits,
So that I can see my busy days at a glance.

**Acceptance Criteria:**

**Given** I am signed in
**When** Epic 7 ships
**Then** the **Calendar** tab appears in the tab bar and nav rail (UX-DR7; Story 1.6 rule)

**Given** P-05
**When** it loads
**Then** it shows the current month with the month name heading ("November 2026"), a 7-column grid of day cells at least 48 px, an 8 px blue dot under each day with at least one Visit, today outlined in blue, and the selected day tinted (FR60, T 1:02:40; UX-DR32, UX-DR4)

**Given** I tap the previous or next month control
**When** the month changes
**Then** the grid and dots update (FR60)

**Given** a month with no Visits
**When** it loads
**Then** I see "No visits this month. Add a visit from a Job." (EXPERIENCE.md P-05 empty)

**Given** the Visits fail to load
**When** the grid is shown
**Then** it shows "Couldn't load visits" with **Try again** (EXPERIENCE.md P-05 error)

**Given** a 4G connection
**When** I open the Calendar tab
**Then** the month grid is usable within 3 s at p75; the grid renders first and the dots fade in when Visits arrive (NFR13 `[ASSUMPTION]`; EXPERIENCE.md P-05 loading)
**And** only the shown month's Visits are fetched

**Given** the reference
**When** the calendar is designed
**Then** it stays "not like Google": no week view, no drag-and-drop, only month and day (T 1:02:40; EXPERIENCE.md Inspiration, Workiz)

### Story 7.3: Calendar day view and opening the Job

As a Provider,
I want to tap a day and see its visits in order, then jump to the Job,
So that my day is planned without the notepad.

**Acceptance Criteria:**

**Given** P-05
**When** I tap a day
**Then** the P-06 day sheet lists that day's Visit cards in time order, each with the time window in body-strong, then the Customer, Address, Visit type and Job title, and the Job status chip (FR61; T 1:02:40, T 1:58:34; UX-DR32)

**Given** a Visit whose Job is Completed or Cancelled
**When** it is listed
**Then** its card is greyed out (subtle fill, ink-secondary text) and the chip still shows its word (FR61 `[ASSUMPTION]`; UX-DR32)

**Given** a day with no Visits
**When** I tap it
**Then** the sheet reads "No visits on Thu, 11/06/2026." (EXPERIENCE.md P-06 empty)

**Given** a Visit card
**When** I tap it
**Then** P-07 for its Job opens (FR62, T 1:02:40)

**Given** the day sheet is loading for more than 300 ms or fails
**When** I tap a day
**Then** skeleton cards show, or "Couldn't load" with **Try again** (UX-DR37; EXPERIENCE.md P-06)

**Given** the phone's large-text setting or 200% browser zoom
**When** the day sheet shows Visit cards
**Then** text wraps without truncation or horizontal scroll, and each card stays a tap target of at least 48 × 48 px (NFR18 `[ASSUMPTION]`; UX-DR47)

## Epic 8: Getting paid online

A Provider can connect their own Payout account so Customers pay by card from the Invoice link; payments, refunds, disputes and duplicate payments flow back automatically and update the Invoice, Job, Payments log and Profit.

### Story 8.1: Connect a Payout account ("Get paid by card")

As a Provider,
I want to connect my own payment account,
So that customers can pay me by card and the money goes straight to me.

**Acceptance Criteria:**

**Given** the team has chosen a third-party Payment gateway with connected accounts, not PayPal
**When** this story starts
**Then** the choice is recorded `[NEEDS-ARCH]` (BR-20; T 58:21; TN Q-54, Q-78; addendum "Payment gateway")

**Given** More → Get paid by card (P-24) with no account connected
**When** it loads
**Then** it explains card payments in one or two sentences and offers **Connect** (FR50 `[ASSUMPTION — OQ-8]`; EXPERIENCE.md P-24 empty)
**And** the More menu shows "Get paid by card" under Settings (UX-DR8)

**Given** I tap Connect
**When** the gateway's own onboarding and identity checks run
**Then** P-24 shows "Checking with the payment company…", then either "Connected. Customers can pay you by card." or "The payment company needs more information." with **Continue** (FR50; EXPERIENCE.md P-24)
**And** I can connect at any time, not only during onboarding (FR50 `[ASSUMPTION — OQ-8]`)

**Given** the first-send note from Story 5.4
**When** I have no Payout account
**Then** it now also offers **Set up card payments**, which opens P-24 (UX-DR42 `[ASSUMPTION]`)

**Given** any gateway credentials or account ids
**When** they are stored
**Then** no card data is ever stored or handled by our servers (NFR10 `[ASSUMPTION]`)

### Story 8.2: Customer pays the Invoice online

As a Customer,
I want to pay the Invoice by card from the link,
So that I don't have to arrange another meeting to pay.

**Acceptance Criteria:**

**Given** the Provider's Payout account is connected and active, and the Invoice total is at least the gateway's minimum charge
**When** the Invoice is sent
**Then** C-02 shows a primary **Pay $150.00** instead of the "Pay directly" box (FR41 `[ASSUMPTION — OQ-8]`; BR-13; UX-DR29)
**And** sending needed no gateway step from the Provider (FR41; TN Q-54)

**Given** the total is below the gateway minimum
**When** I tap Send as the Provider
**Then** the send sheet adds "This amount is too small for card payment. Linda will see your phone number to pay you directly." and C-02 shows the "Pay directly" box (FR41; UX-DR42)

**Given** I tap **Pay $150.00** then **Yes, pay**
**When** the confirmation is submitted as a POST
**Then** I am taken to the gateway's hosted page (C-03) to pay the full amount by card, or a card wallet where supported, with no account (FR47 `[ASSUMPTION — OQ-27]`; NFR9, NFR10 `[ASSUMPTION]`)
**And** there is no bank transfer and no partial payment option (FR47, BR-9 `[ASSUMPTION — OQ-27]`)

**Given** an Invoice Version
**When** checkout is opened from several browser tabs
**Then** they reuse the same single open checkout session and only one charge is possible (FR47; addendum)

**Given** my card is declined on the gateway page
**When** I return to C-02
**Then** I see "The payment didn't go through. You weren't charged. Try again or use another card." and nothing changes for the Provider (UX-DR43; EXPERIENCE.md Flow 4)

**Given** I return from a successful payment
**When** C-02 loads
**Then** it shows "Paid on 11/05/2026. A receipt was emailed to you." with no payment option (FR48, FR49 `[ASSUMPTION]`; UX-DR43)

### Story 8.3: Card payment confirmed: Invoice Paid, fees and notification

As a Provider,
I want a card payment to mark the Invoice paid and complete the Job by itself,
So that my records update without me doing anything.

**Acceptance Criteria:**

**Given** the gateway sends a payment-succeeded event
**When** our server receives it
**Then** the event's signature is verified, and an event already processed is ignored, so each event is processed exactly once (NFR10 `[ASSUMPTION]`; addendum)
**And** an automated test replays the same event twice and checks that one Payment exists

**Given** a verified event for the amount of the paid checkout session
**When** it is processed
**Then** the Invoice becomes Paid, every other open checkout for it is cancelled, and its link shows "Paid on {date}" (FR48 `[ASSUMPTION]`)
**And** the Job changes to Completed with the completion date recorded (FR21, T 1:58:34)
**And** the Customer gets the gateway's receipt (FR49, T 1:17:54)

**Given** the Payment is stored
**When** I open the Payments log
**Then** it shows method **Card** and "Fee $4.65" from the gateway (FR55, T 1:38:39; BR-5, T 1:09:19; our fee is $0, BR-4, T 1:07:40)
**And** the Job Profit and Profit overview include the Payment fee (FR58, FR59 `[ASSUMPTION — OQ-5]`)

**Given** the Invoice is paid online
**When** it is processed
**Then** I get a Notification and email "Linda paid Invoice I-0001, $150.00." and a green "Needs you" card with **Open** (FR56 `[ASSUMPTION — OQ-13]`; UX-DR12)

**Given** a Paid online Invoice on P-14
**When** it renders
**Then** the line reads "Paid Invoices are locked. Refunds are made in your payment account." and only Copy is in More actions (FR46 `[ASSUMPTION]`; UX-DR41)

### Story 8.4: Checkouts follow Invoice changes

As a Customer,
I want an old payment page to stop working when the Invoice changes,
So that I never pay the wrong amount.

**Acceptance Criteria:**

**Given** a Sent Invoice with an open checkout session
**When** the Provider taps Edit (FR42) or Void (FR43)
**Then** the open checkout session is cancelled at the gateway before the status changes (FR42, FR43 `[ASSUMPTION]`)

**Given** a cancelled checkout
**When** the Customer tries to complete it
**Then** no charge is taken; a payment the gateway still reports for a non-open Invoice is never applied as a second payment (FR48, FR54 `[ASSUMPTION]`)

### Story 8.5: Payout account restricted

As a Provider,
I want to know at once when card payments are paused,
So that I can fix it before customers can't pay.

**Acceptance Criteria:**

**Given** the gateway reports my Payout account as restricted
**When** the event is processed (signature verified, once only)
**Then** Invoice links stop offering Pay online and show the "Pay directly" box instead (FR50 `[ASSUMPTION — OQ-8]`; UX-DR43; NFR10)
**And** I get a Notification and email, and an amber "Needs you" card with **Fix** opening P-24 (FR56; UX-DR12)
**And** P-24 shows the warning banner "Card payments are paused. The payment company needs something from you." with **Fix** (EXPERIENCE.md P-24; UX-DR13)

**Given** the restriction is lifted
**When** the gateway reports it
**Then** Pay online returns on Sent Invoices and the banner disappears (FR50)

### Story 8.6: Refunds and disputes

As a Provider,
I want refunds and disputes from the payment company to show on the Invoice and in my numbers,
So that my profit is never overstated.

**Acceptance Criteria:**

**Given** I refund a payment in the gateway's dashboard (not in the app)
**When** the gateway reports a full or partial refund
**Then** the Invoice gets the flag **Refunded** or **Partially refunded** next to Paid, the Payments log adds a negative entry "−$45.00" in ink with "Refund", and Profit uses the net amount ("Invoiced, after refunds") (FR53 `[ASSUMPTION]`; UX-DR10, UX-DR11, UX-DR27)

**Given** the gateway reports a dispute
**When** it is processed
**Then** the Invoice gets the **Disputed** flag, P-14 shows a danger banner naming the event and amount with a link to the payment account, and I get a Notification and a red "Needs you" card (FR53, FR56 `[ASSUMPTION]`; UX-DR12, UX-DR41)

**Given** any of these events
**When** it is received
**Then** it is signature-verified and processed exactly once (NFR10 `[ASSUMPTION]`)

### Story 8.7: Possible duplicate payment

As a Provider,
I want to be warned when a customer paid twice,
So that I can refund them before they complain.

**Acceptance Criteria:**

**Given** an Invoice already Paid or Void
**When** an online payment for it arrives
**Then** the Payment is still logged, the Invoice status doesn't change, and it is flagged **Possible duplicate payment** (FR54 `[ASSUMPTION]`; UX-DR11)
**And** I get a Notification and an amber "Needs you" card with **Open** (FR56; UX-DR12)
**And** P-14 shows the warning banner "Linda may have paid twice: $150.00 by card on 11/06/2026. Refund it in your payment account." with a link (FR54; UX-DR41)

### Story 8.8: Payments log

As a Provider,
I want one list of every payment I've received online,
So that I can see who paid what and how.

**Acceptance Criteria:**

**Given** More → Profit & payments (P-20)
**When** I select the **Payments** tab
**Then** every Payment and refund is listed newest first: line 1 Customer and Invoice number; line 2 date, method "Card" and the Payment fee; amount on the right; refunds as "−$45.00" in ink with "Refund", never red (FR55, T 1:38:39; UX-DR10)
**And** with none: "No payments yet." (EXPERIENCE.md P-20 empty)
**And** the **Payments** tab is added next to the Profit tab from Story 6.3 (UX-DR8)

**Given** the log
**When** I look for an export
**Then** there is none in the product (FR55; T 1:38:39, T 1:42:34)

## Epic 9: Trial, Subscription and Read-only mode

A Provider gets a 14-day Trial, can subscribe, cancel or fix a failed renewal, and in Read-only mode still sees everything while Customer links keep working.

### Story 9.1: Trial countdown and Read-only mode when it ends

As a Provider,
I want to know how long my trial has left and still see all my work after it ends,
So that I'm never surprised and never lose anything.

**Acceptance Criteria:**

**Given** my account was created at time T
**When** 14 × 24 hours have passed
**Then** my Subscription state moves from Trialing to Expired and the account is in Read-only mode (FR5, T 35:17, BR-2; §6.2 Subscription `[ASSUMPTION]`)
**And** accounts created before this story keep their original sign-up time as the Trial start (Story 1.2)

**Given** days 1–10 of the Trial
**When** I use the app
**Then** nothing about the Trial is shown (EXPERIENCE.md Trial table)

**Given** day 11 or later of the Trial
**When** I open the Jobs home or P-25
**Then** an info banner shows "4 days left in your trial." with **Subscribe** (FR5 `[ASSUMPTION]`; UX-DR44)

**Given** Read-only mode
**When** I open any screen
**Then** a neutral banner shows "Your trial has ended." (or "Your subscription has ended.") with **Subscribe**, and I can see everything (FR9, T 52:45; UX-DR44)
**And** every create, edit, send, delete and record button for Customers, Catalog items, Jobs, Visits, Documents, Payments and Expenses stays visible with its normal contrast plus a lock icon (FR9; UX-DR6 blocked button `[ASSUMPTION]`)
**And** tapping one opens the sheet "Subscribe to continue. Your work is safe and your customers' links still work." with **Subscribe** and **Not now** (FR9; UX-DR35)
**And** a screen reader announces those buttons as "blocked, subscribe to continue" (UX-DR47)

**Given** Read-only mode
**When** the server receives any blocked write
**Then** it is refused server-side, not only hidden in the UI (FR9; PRD §6.3)
**And** subscribing, changing my password and billing details still work (FR9 `[ASSUMPTION]`)

**Given** Read-only mode
**When** a Customer opens a link I already sent
**Then** they can still view, approve, reject and pay (FR9 `[ASSUMPTION — OQ-12]`)

**Given** Read-only mode
**When** I look at Documents, Payments and Customers
**Then** all of them stay accessible; nothing is deleted automatically (NFR19, T 51:40 `[ASSUMPTION about "at least"]`; OQ-12)

### Story 9.2: Subscribe and restore access

As a Provider,
I want to subscribe to the one plan from the app,
So that I can keep working without interruption.

**Acceptance Criteria:**

**Given** the subscription billing provider is chosen
**When** this story starts
**Then** the choice is recorded; the addendum suggests the same gateway's subscription features `[NEEDS-ARCH]`

**Given** More → Subscription (P-25), a trial banner, or the "Subscribe to continue" sheet
**When** I tap **Subscribe**
**Then** P-25 shows the single plan with its price and billing period, and I pay on the gateway's page (FR6, T 1:36:34; price and period `[OQ-6]`, BR-3; NFR10)
**And** the More menu shows "Subscription" under Settings (UX-DR8)

**Given** I subscribe during the Trial
**When** payment details are saved
**Then** the Trial isn't shortened and billing starts when it ends (FR6 `[ASSUMPTION]`)

**Given** I subscribe from Read-only mode
**When** the payment succeeds
**Then** full access returns at once with all data intact, the banner disappears, and the toast reads "Welcome back. Everything works again." (FR10, T 52:45; UX-DR44)

**Given** my card is declined
**When** I subscribe
**Then** P-25 shows "The payment didn't go through. Try another card." (EXPERIENCE.md P-25 error)

**Given** SM-1 and SM-2
**When** a Subscription charge succeeds
**Then** an analytics event records it, so paying Providers and trial-to-paid conversion can be counted (PRD §9 SM-1, SM-2) `[NEEDS-ARCH]`

### Story 9.3: Cancel the Subscription

As a Provider,
I want to cancel in a few taps and keep working until the period ends,
So that leaving is easy and fair.

**Acceptance Criteria:**

**Given** an Active Subscription
**When** I tap More → Subscription → **Cancel subscription**
**Then** it is cancelled in exactly 3 taps with no confirm dialog (FR7 `[ASSUMPTION]`; UX-DR44; open as UX-6)
**And** P-25 shows "Cancelled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** (EXPERIENCE.md Trial table)

**Given** I tap **Keep my subscription** before the period ends
**When** it is saved
**Then** the cancellation is undone and renewal continues (EXPERIENCE.md Interaction Primitives `[ASSUMPTION]`)

**Given** the paid period ends after cancelling
**When** the date passes
**Then** the account switches to Read-only mode as in Story 9.1 (FR7 `[ASSUMPTION]`)

### Story 9.4: Failed renewal and grace period

As a Provider,
I want to be told clearly when my renewal payment fails and have time to fix it,
So that a card problem doesn't stop my work.

**Acceptance Criteria:**

**Given** an Active Subscription
**When** the renewal payment fails
**Then** the state becomes Past due, a warning banner on every screen reads "Payment failed, update your card by 11/13/2026 to keep working." with **Update card**, and I get a Notification and email (FR8 `[ASSUMPTION]`; FR56; UX-DR44)
**And** full access continues for 7 days (BR-18 `[ASSUMPTION]`; §6.2 Subscription)

**Given** I update my card within 7 days
**When** the payment succeeds
**Then** the state returns to Active and the banner disappears (§6.2 Subscription)

**Given** 7 days pass without a successful payment
**When** the grace period ends
**Then** the account switches to Read-only mode as in Story 9.1 (FR8 `[ASSUMPTION]`)

**Given** billing events from the gateway
**When** they are received
**Then** they are signature-verified and processed exactly once (NFR10 `[ASSUMPTION]`)

## Epic 10: Admin: complaints and account blocking

The client's support staff can sign in with two-factor authentication, find a Provider, and block or unblock them with a reason recorded in an audit log, which makes the support contact on Customer pages actionable.

### Story 10.1: Admin sign-in with two-factor authentication

As a member of the client's support staff,
I want a separate, secure sign-in to an internal admin tool,
So that only authorised staff can act on Provider accounts.

**Acceptance Criteria:**

**Given** OQ-11 may answer "a script with an audit log is enough"
**When** this epic starts
**Then** the client's answer is checked first; this epic builds the screens A-01 to A-03 by default (FR63, FR64 `[ASSUMPTION — OQ-11]`)

**Given** an Admin account created by the team (no self sign-up)
**When** I open the internal Admin URL (A-01)
**Then** I sign in with email, password and a two-factor code; Provider accounts can't sign in here and Admin accounts can't sign in to the Provider app (FR64 `[ASSUMPTION — OQ-11]`; EXPERIENCE.md A-01) `[NEEDS-ARCH]`

**Given** a wrong password or code
**When** I submit
**Then** sign-in is refused without saying which part was wrong (`[ASSUMPTION]`, same rule as P-01; NFR7)

**Given** the Admin tool
**When** it renders
**Then** it is a desktop page in DESIGN.md's visual language and is never linked from Provider or Customer pages (EXPERIENCE.md Admin tool)

### Story 10.2: Find a Provider

As a support staff member,
I want to find a Provider by email or business name,
So that I can act on a complaint quickly.

**Acceptance Criteria:**

**Given** I am signed in to the Admin tool
**When** I search on A-02 by email or business name
**Then** matching Providers are listed with business name, email and status (Active or Blocked) (FR64 `[ASSUMPTION — OQ-11]`; EXPERIENCE.md A-02)

**Given** I open a Provider (A-03)
**When** the record loads
**Then** it shows business name, email, Subscription state and the audit log, and never shows Private notes, Expenses or Profit (FR64 `[ASSUMPTION]`; PRD §6.3; EXPERIENCE.md A-03)
**And** the server never returns those fields to any Admin request (NFR11)

### Story 10.3: Block a Provider

As a support staff member,
I want to block a Provider who is the subject of a valid complaint,
So that they can't keep using the product to bill customers.

**Acceptance Criteria:**

**Given** A-03 for an Active Provider
**When** I tap **Block**, enter a required reason and confirm
**Then** the account is Blocked and the audit log records who, when and why (FR63, T 32:13, T 55:43; FR64 `[ASSUMPTION — OQ-11]`)

**Given** a Blocked Provider
**When** they try to sign in
**Then** they see "This account is blocked. We've emailed you the reason and how to contact us." and an email with the reason and a support contact has been sent (FR63 `[ASSUMPTION — OQ-11]`; EXPERIENCE.md P-01 error)
**And** any active session is ended

**Given** a Blocked Provider's Customer links
**When** a Customer opens one
**Then** the Document is shown read-only with no Approve, Reject or Pay, and "Contact {business name} directly." (FR63 `[ASSUMPTION — OQ-11]`; UX-DR43)
**And** Photos on those links stop loading (NFR12 `[ASSUMPTION]`)

**Given** the block
**When** it takes effect
**Then** every open checkout session is cancelled at the gateway and Subscription billing stops (FR63 `[ASSUMPTION — OQ-11]`)

### Story 10.4: Unblock a Provider

As a support staff member,
I want to unblock a Provider when a complaint is resolved,
So that a legitimate business can get back to work.

**Acceptance Criteria:**

**Given** A-03 for a Blocked Provider
**When** I tap **Unblock**, enter a required reason and confirm
**Then** the Provider can sign in again, their Customer links work as before, and the audit log records who, when and why (FR64 `[ASSUMPTION — OQ-11]`)

**Given** the Provider's Subscription stopped while blocked
**When** they sign in after unblocking
**Then** their Subscription state decides access as in Epic 9: if it isn't Active, they are in Read-only mode and can subscribe (FR9, FR10 `[ASSUMPTION]`)
