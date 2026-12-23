---
status: final
stepsCompleted: [1, 2, 3, 4]
inputDocuments:
  - '_bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md' # version 9, 2026-11-23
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
  - '_bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md' # Stories 2.4–2.5 approved by the client 2026-11-19 (PDF My Items_2026.11.19.pdf); cited as "MI19 2.x §n"; its section "Note for Estimates and Invoices" is cited as "MI19 Note"
  - '_bmad-output/planning-artifacts/MVP Scope_2026.11.20.md' # MVP Scope v1.1, agreed with the client on 20 Nov 2026; cited as "MVP Scope v1.1 <feature row or section>"
  - '_bmad-output/planning-artifacts/Meeting with client_MVP_2026.11.21.md' # 20 Nov 2026 client meeting transcript; cited as "M20 mm:ss"
  - '_bmad-output/planning-artifacts/stories/Navigation_User_Story_2026.12.01.md' # Story 1.6 Navigation, 1 Dec 2026
  - '_bmad-output/planning-artifacts/stories/Epic4_Estimates_User_Stories_2026.11.30.md' # Epic 4 user stories, approved 1 Dec 2026; cited as "E4S 4.n"
  - '_bmad-output/planning-artifacts/#6_Client Meeting Pres_2026.12.04.pdf' # Invoices presentation approved at the client meeting of 4 Dec 2026; slides; cited as "D4 slide n"
  - '_bmad-output/planning-artifacts/#6_Client Meeting Notes_2026.12.04.md' # transcript of the client meeting of 4 Dec 2026; cited as "D4 mm:ss"
notes:
  - 'No architecture document exists. Agreed with the user on 10/28/2026 to proceed without it; stories that need a technical decision are tagged [NEEDS-ARCH].'
  - 'Inline [OQ-n] tags come from PRD §11 and mark requirements built on unconfirmed client answers.'
  - 'Updated 2026-11-03 per the client meeting of 30 Oct 2026 (Decisions_meeting_2026.10.30.md) and follow-up answers (#1 Additional answers.md, Tax settings_2026.11.02.md). [DEV DECISION] marks a choice left to the developers.'
  - 'Updated 2026-11-03 per #1 Additional answers.md: OQ-3 closed, OQ-24 withdrawn, OQ-39 notes.'
  - 'Updated 2026-11-06 per the client meeting of 5 Nov 2026 (#2_Decisions_meeting_2026.11.05.md, slides #2_Client Meeting_2026.11.05.pdf, transcript #2_Client meeting notes_2026.11.05.md): Epic 1 field rules, Company profile email, required-field asterisks, password show/hide, bell placeholder, tax 0–100%, time zone detection, refresh token revocation.'
  - 'Updated 2026-11-06 per the 26 Oct 2026 call (T 27:03, T 48:16, T 57:49, T 51:40): cash and check recording removed (FR51, FR52; Stories 5.5 and 5.6 removed, Payments log moved to Story 8.8, Epic 5 Stories renumbered), OQ-1 and OQ-28 withdrawn, OQ-42 added.'
  - 'Updated 2026-11-13 per the client meeting of 12 Nov 2026 (#3_Decisions_meeting_2026.11.12.md, slides #3_Client Meeting Pres_2026.11.12.pdf, transcript #3_Client Meeting Notes_2026.11.12.md) and Updated error messages_2026.11.13.md: Confirm password on sign-up and reset, sign-in and reset messages, account-not-found rule, sign-out and after-reset behaviour, logo up to 1 MB, Customer field rules with On-site contact, duplicate phone warning, Customer list rules, archive instead of delete, dark theme request (OQ-43), Story 1.2 AC2 and AC3 texts.'
  - 'Updated 2026-11-19 per the client-approved My Items stories (stories/My Items_Stories_2026.11.19.md, PDF My Items_2026.11.19.pdf): My prices renamed My Items; Type (Service / Material) with an S / M badge; three-dot menu; multi-select Item picker; destructive confirm dialog with side-by-side buttons; search from the first character app-wide (FR12, FR16, FR17, UX-DR8, UX-DR15, UX-DR20, UX-DR45, UX-DR46; Stories 2.2, 2.4, 2.5). Product name HandyMate agreed with the client on 2026-11-18.'
  - 'Updated 2026-11-23 per the client meeting of 20 Nov 2026 (Meeting with client_MVP_2026.11.21.md) and MVP Scope v1.1 (MVP Scope_2026.11.20.md): Home tab and Add job in the navigation (no Calendar tab); Jobs created only with Add job; Visits (date, time, purpose) moved into Epic 3 as Story 3.5 (was 7.1; Story 3.3 since 24 Nov 2026); Home with upcoming Visits (new Story 3.6; Story 3.8 since 24 Nov 2026); Job statuses Active / Completed / Canceled; Job list grouped by visit date with search; one screen for all Estimates and Invoices (Story 4.11; Story 5.6 merged into it); Estimates and Invoices created inside the Job and shared by a generated and copied link instead of email, no Sent status, up to 20 Line items, links work 7 days; Line items look like My Items rows (MI19 Note); Draft Invoice created automatically on approval; simulated Payment page and cash marking (new Story 8.9); Expenses with title and amount only; Profit = Invoiced before tax − Expenses, no Expected profit; sign-out of all other devices immediately after a password change or reset. Release 2: Subscription, Trial and Read-only mode, Admin, real card payments, Payout account, refunds and duplicates, month calendar, dark theme, Customer history, changing the account email, the Sent status. Out of the MVP: Photos, sending by email, Needs you cards, copying Documents, Estimate vs Invoice comparison, Pay directly box, Payments log, weekly and monthly Profit overview. US spelling "Canceled" everywhere. `[OPEN — OQ-n]` marks a detail still open in PRD §11 (OQ-44 to OQ-68).'
  - 'Updated 2026-11-24 per the Jobs stories of 24 Nov 2026 (Stories 1–7), the client decisions of 24 Nov 2026 (the Customer''s phone isn''t required; a Job has up to 5 Visits; the Estimates and Invoices button is removed from the Jobs screen) and the BA decision of 24 Nov 2026 on capital letters (sentence case for UI texts on the Provider''s screens; Active, Completed and Canceled always capitalised; the 6 Nov rule on capitalising Job, Estimate and Invoice revoked): Epic 3 rebuilt as Stories 3.1–3.8 (3.1 Add job & New Job form, 3.2 Choose or add a Customer, 3.3 Visits, 3.4 The Job screen, 3.5 Job statuses, 3.6 Edit or delete a Job, 3.7 Jobs list, 3.8 Home, was 3.6); Epics 4–6 aligned with the Job screen; OQ-44, OQ-52, OQ-53, OQ-69, OQ-70 and OQ-71 closed, OQ-49, OQ-62 and OQ-67 partly answered, OQ-72 to OQ-79 added; later the same day OQ-72 to OQ-78 were closed and OQ-80 was added and closed (BA decisions, 24 Nov 2026), OQ-79 stays open. Updated 2026-11-25 per the BA decisions of 25 Nov 2026: New job is a bottom sheet and Add visit / Edit visit replace its content; the no-match button "Add '{text}' as a new customer" without "+" on both Customer lists and only it fills the Name; duplicate phone from Choose customer: Choose {name} / Save anyway; a Visit may run past midnight ("(next day)"); text over a limit shows "This is too long. Please shorten it." on Save; the Job screen's data model and empty states are built with Epic 3; a Canceled Job's Profit uses the canceled Invoice. Cited as "(client decision, 24 Nov 2026)" and "(BA decision, 24 Nov 2026)".'
  - 'Updated 2026-12-01 per the Epic 4 user stories approved on 1 Dec 2026 (stories/Epic4_Estimates_User_Stories_2026.11.30.md, PDFs stories/Story4.N_Mockups_2026.12.01.pdf): Epic 4 replaced word for word by Stories 4.1–4.14 (Estimate form, Line items, Tax and totals, Edit and delete, One per Job, Estimate screen and link, Customer page, Approve, Reject, Email, Revise, Canceled with the Job, Estimates list, Add from the list); the Estimate status Draft is now Pending and Not approved is Rejected; FR26–FR36, FR40, FR45, UX-DR14, 17, 20, 38, 41–43, 48 and references in Epics 3 and 5 updated; FR33 not needed; old Story 4.8 out of the MVP; Story 5.6 is the Invoices tab.'
  - 'Updated 2026-12-01 per Story 1.6 (stories/Navigation_User_Story_2026.12.01.md): Story 1.6 replaced word for word; no notification bell; "‹ <previous screen>" in the header; More has Work (Estimates & Invoices, My Items) and Settings; FR68, UX-DR7, UX-DR8 and Story 3.7 updated.'
  - 'Updated 2026-12-07 per the Invoices presentation approved at the client meeting of 4 Dec 2026 (#6_Client Meeting Pres_2026.12.04.pdf, transcript #6_Client Meeting Notes_2026.12.04.md) and the BA decisions of 7 Dec 2026: Epic 5 rewritten (Stories 5.1, 5.2, 5.4, 5.5, 5.6 rewritten; 5.7–5.12 added; 5.3 unchanged, out of the MVP; the former Story 5.6 Compare the Estimate and the Invoice removed, BA decision, 7 Dec 2026, and Stories 5.7–5.13 renumbered 5.6–5.12); Invoice statuses Pending, Rejected, Paid, Canceled (no Draft); "Created" instead of "Issued"; three ways to create an Invoice; Customer reject and Revise; delete only a Pending Invoice; Paid in cash (Story 8.9) with a pop-up, also for checks; the Payment page kept; link states for Estimates and Invoices (Stories 4.7, 4.11, 4.12, 5.10); stacked delete pop-up (UX-DR15, Story 4.4 Keep estimate); "An invoice was issued for this estimate" and Open invoice removed; FR20, FR25, FR37, FR40–FR43, FR45, FR48, FR51, FR56, UX-DR11, UX-DR15, UX-DR28, UX-DR29, UX-DR40, UX-DR41, UX-DR43, Epic 3 and Epic 8 wording updated; OQ-48 and OQ-51 closed.'
  - 'Updated 2026-12-09: Epic 5 numbered as on the GitHub board: Story 5.3 Before and After Photos (out of the MVP, not on the board) moved to the end of Epic 5 as Story 5.12; Stories 5.4–5.12 are now 5.3–5.11, and all references to them updated (BA decision, 9 Dec 2026).'
  - 'Updated 2026-12-15 per the Notifications mockups approved by the client (App_Notifications_Mockups_2026.12.15.pdf, last client comment 15 Dec 2026): Story 6.7, FR56 and UX-DR34 — a red dot on the bell with no number; only new notifications, read when the list opens, cleared when the Provider leaves it; cards can''t be tapped; See all estimates & invoices pinned above the menu opens Estimates & Invoices as from More; red dots on the Estimates and Invoices tabs if there is time.'
  - 'Updated 2026-12-13 per the Epic 6 user stories (stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md, mockups stories/Epic6_Mockups_2026.12.11/), based on the plan reviewed with the client on 10 Dec 2026 and the BA decisions of 9–11 Dec 2026: Epic 6 replaced word for word (Stories 6.1–6.7; the weekly and monthly overview kept out of the MVP as Story 6.8); the Profit comes from the Invoice only; a Canceled Job has no Profit; Add expense disappears at 20 Expenses; emails to the Provider (with the job link) and in-app notifications (with the bell) moved to Epic 6; FR56–FR59, FR68, UX-DR7, UX-DR27, Stories 1.6, 3.4, 3.6, 3.7, 4.10, 5.10, 8.3 and 8.8 updated. The monthly Profit on Home is not part of this update.'
  - 'Updated 2026-12-18 per Job screen_Profit block_2026.12.18.pdf accepted by the BA: Totals block (UX-DR22) — the Total amount 22 px bold (title, was amount-large), the word Total 18 px bold, subtotal and tax rows regular; "Approved MM/DD/YYYY" instead of "Approved on" (UX-DR41, Story 4.6) and the date after Approved, Paid or Paid in cash regular, green; Profit figure (UX-DR27, Story 6.4) — Profit or Loss and the amount 22 px bold, Loss the same size in red; "Only you see the profit." a caption under the card, not a row in it.'
  - 'Updated 2026-12-18 per Job screen_Empty sections_2026.12.18.pdf accepted by the BA: on the Job screen the empty Estimate, Invoice, Expenses and Profit parts ("No estimate yet.", "No estimate." (a Job with an Invoice added with no Estimate), "No invoice yet.", "No expenses yet.", "The profit shows once this job has an invoice." and "Profit isn''t counted for a canceled job.") show their grey text in a white card like the other parts, vertically centred, with the Add link under the card (Stories 3.4, 5.2, 6.3, 6.4, 6.5; was: grey text with no card).'
  - 'Updated 2026-12-18 per Customer history_Mockups_2026.12.18.pdf and the BA decision of 18 Dec 2026: on the Jobs tab, Active, the band of Jobs whose Visits have all passed is named **Visits done** (was: Not paid, which isn''t true for a Job with no Invoice) and is as wide as the Job cards, with their rounded corners, in the warning tint (FR24, Stories 3.5, 3.7).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 1) and the BA decisions of 21 Dec 2026: one phone rule for the whole app (FR3, FR11, Stories 1.5, 1.7, 2.1): 10 digits, the area code and the exchange start with 2–9, spaces, ( ) - . and a leading +1 or 1 are removed, error "Enter a valid US phone number." (was: 10 digits without +1, "Enter 10 digits."); empty phone "Add your phone number." (was: "Add at least one phone number."); empty business name "Add your business name." (was: "Add a business name."); the business name is required on onboarding too (FR2, Story 1.5); OQ-56 closed: the "Confirm your email to send documents." banner and a missing business name or phone block nothing; OQ-58 closed: the "Your password was changed" email is also sent after a change under More › Account (agreed with the client); "Tax & Time zone" in Story 1.8; the errors "Enter an email like name@example.com." (Stories 1.2–1.4) and "Password is required." (Story 1.3); the 0% tax name hint (Story 1.8); the Email block on Account (Story 1.9).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 2) and the BA decisions of 21 Dec 2026: the characters allowed in a Customer name and Address, as built, with : and ; added to an Address (FR11, Story 2.1); archived Customers are on a separate screen opened by the link Archived (N), not a tab (FR15, Stories 2.2, 2.3); an empty Customers, My Items or Choose items list has no search field and no counter (Stories 2.2, 2.4, 2.5); no refresh control on the Customers list (Story 2.2); Delete customer is built (Story 2.3); Addresses are plain text in UX-DR46; the 20-item text in UX-DR20; every failed delete shows "Couldn''t delete. Check your signal and try again." (UX-DR38, Story 2.4).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 3) and the BA decisions of 21 Dec 2026: the Visit date and time are the app own dialogs "Select date" and "Select time", as built (UX-DR46, Story 3.3; BUG-014); the view-only Visit sheet, with a lock line: a past Visit, and a future Visit of a Completed or Canceled Job, which names the reason (Story 3.3); Back and a swipe down work as the close button on the Visit sheet; the line "It will be removed from this job." in Delete this visit?; the texts "Choose today or a later date." and "This visit is over and can''t be changed."; overlaps with the day before and the next day (FR22, UX-DR36, Story 3.3); the duplicate phone sentence "{name} already has this phone number." (FR11, Story 3.2); "pending documents" instead of "draft documents" in Delete job (FR25, Story 3.6); the Paid in <Month> card is out of the MVP (FR67, Story 3.8); on Choose customer, a counter as on Customers and the phone that matched the search (Story 3.2).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 4) and the BA decisions of 21 Dec 2026: FR34 says Save after Revise starts a new 7 days (Story 4.11); UX-DR21 is the tax line from Settings with no switch on a row and the "Set up tax rate" pop-up (OQ-47 closed); the header order in Story 4.1 matches Stories 4.6 and 4.7; the 999 quantity limit (Story 4.2); Save in Revise is active with no changes, and the toast "This estimate can''t be revised any more." (Story 4.11); the read-only link field when copying fails (Story 4.6); UX-DR16 describes Generate link and Copy link as built; the support footer (FR65, UX-DR31) is Release 2 (OQ-54 closed, option b); UX-DR29 describes the Approve pop-up and the Reject sheet as built; a new Estimate shows "Estimate" before Save (Story 4.1); a Pending or Rejected Estimate or Invoice shows the current Job and Customer data; an Approved Estimate, a Paid Invoice and a Canceled one keep them as they were (FR26, FR38, Stories 4.1, 4.6, 5.1, 5.9).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 1, #5) and the BA decision of 21 Dec 2026: no privacy policy or terms links in the MVP (Story 1.1, Additional requirements).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 5) and the BA decisions of 21 Dec 2026: the toast "This invoice can''t be revised any more." (Story 5.11); the Invoice form is a full screen with no live preview, as the Estimate form (UX-DR17); a cash mark can''t be undone, OQ-51 closed (FR52); the Payment page texts as built, OQ-62 closed for it (Story 8.2); Pay and Reject are inactive under the "just updated" banner (Story 5.9).'
  - 'Updated 2026-12-21 per Docs vs code report_2026.12.21.pdf (Epic 6) and the BA decisions of 21 Dec 2026: UX-DR34 moved from Could to Epic 6; the bell in UX-DR7; the sentences of the four emails as built (Story 6.6); NFR21 text as built, OQ-64 closed for it; "Couldn''t delete…" for a failed Delete expense (Story 6.2); no push and no install hint in the MVP, OQ-61 closed (UX-DR50); a Save refused because the Job changed on another device closes the expense sheet and reads the Job again (Story 6.1); FR32: no prompt to schedule the work; See all estimates & invoices is inactive while the Notifications list loads (Story 6.7).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: Release 2 Calendar with no Calendar tab and with the Visit purpose instead of the Visit type (FR61, Stories 7.2, 7.3); Story 4.10: the in-app notification stays when an email isn''t delivered.'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: Story 8.3 sends the email and the in-app notification of Stories 6.6 and 6.7, with no Needs you card.'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: one primary button per screen, except Choose items and Save on the Estimate and Invoice forms (UX-DR6).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: references fixed, FR20 in Story 3.5 and P-01 to P-28 in UX-DR39.'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: OQ-50 closed for Jobs, a Job with Pending Documents can be deleted also after Generate link (FR25).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: the Home header has the date and the notification bell (FR-66, Story 3.8, P-27).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: Home shows only Visits of Active Jobs, also in FR66 and P-27.'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: My Items is in the Work group of More (Story 2.4).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: NFR16 with the texts of the app ("Couldn''t save. Check your signal and try again. Nothing you typed is lost." and Try again).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: OQ-39 closed, a Line item is taxed when its item in My Items is Taxable, with no default (FR3, Story 1.8).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf: the toast is a white card with a soft shadow and a green check everywhere, as built (UX-DR14); "Profit in <Month>" on Home is Release 2 (Story 3.8).'
  - 'Updated 2026-12-22 per Docs_consistency_check_2026.12.21.pdf and the BA decisions of 22 Dec 2026: the notification bell on the tab screens in Stories 1.6 and 3.7; OQ-45 closed where it was still marked open; the Invoice form doesn''t autosave (UX-DR38); banners have one or two text-link actions and no older-Version banner (UX-DR13).'
  - 'Updated 2026-12-22 per the BA decisions on Docs vs code report_2026.12.21.pdf (Epic 2, #16): the texts not in the docs, written in: the Archive customer dialog and "Add a label." as built; the note on Archived customers, the On-site contact hint and the Save to My Items hint reworded (Stories 2.1, 2.3, 2.5, 4.2).'
  - 'Updated 2026-12-22 per the team''s answers to Docs vs code report_2026.12.21.pdf and the BA decisions of 22 Dec 2026: a logo over 1 MB is made smaller in the app first, and one still over 1 MB gets "This picture is too big. Please choose a smaller one." (FR3, Story 1.7); Customers, My Items and Choose items are sorted letters A–Z, then digits 0–9, then other characters (FR12, Stories 2.2, 2.4, 2.5); the version, IP and timeline of answers are out of the MVP scope (FR29, UX-DR24); notifications become read once the list is shown (FR56, Story 6.7); the stale OQ-48 markers removed: one link always shows the latest version, no Withdraw, no older-Version banner (FR42).'
  - 'Updated 2026-12-21 per the developers'' answer to Docs vs code report_2026.12.21.pdf (Epic 1, #13): a password is 8 to 128 characters; over 128 the text isn''t cut off, and "This is too long. Please shorten it." shows under the field on Sign up, Reset password and Change password (Stories 1.2, 1.4, 1.9), as UX-DR47 says for every field with a limit.'
---

# camp-2026-mmartsinko - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for camp-2026-mmartsinko (HandyMate; name agreed with the client on 2026-11-18), decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

## Requirements Inventory

### Functional Requirements

*Trace notation (BL-1): `T m:ss` = 26 Oct 2026 call timestamp; `TN Q-n` / `TN A-n` = module-4 team record of a client answer; `[ASSUMPTION]` = written by the AI agent while drafting the documents, not stated by the client; `M05 D-n` / `M05 slide n` / `M05 hh:mm:ss` = 5 Nov 2026 client meeting: decision, slide or transcript timestamp; `M12 D-n` / `M12 slide n` / `M12 hh:mm:ss` = 12 Nov 2026 client meeting: decision, slide or transcript timestamp; `EM13 §n` = section of Updated error messages_2026.11.13.md; `MI19 2.x §n` / `MI19 Note` = client-approved My Items stories of 19 Nov 2026 and their "Note for Estimates and Invoices"; `M20 mm:ss` = 20 Nov 2026 client meeting transcript timestamp; `MVP Scope v1.1 <row>` = feature row or section of MVP Scope v1.1, agreed with the client on 20 Nov 2026; `client decision, 24 Nov 2026` / `BA decision, 24 Nov 2026` = decisions taken with the Jobs stories of 24 Nov 2026; **Release 2** = agreed requirement postponed by MVP Scope v1.1 (Postponed Functionality), text kept; **Out of the MVP** = not in MVP Scope v1.1, text kept; `[OPEN — OQ-n]` = detail still open after MVP Scope v1.1 (PRD §11); `[ASSUMPTION — OQ-n]` = assumption covered by open question OQ-n (PRD §11); "Open: OQ-n" = undecided, not built in v1. Rules are carried verbatim from PRD v3 §4.*

**4.1 Account, onboarding and Company profile** (T 1:28:27, T 1:44:12; UJ-1)

FR1: A Provider can sign up with email and password, verify the email, sign in, sign out, reset a forgotten password and change their password. Email and password only, no Google, Apple or phone code (M30 D12).
- Password at least 8 characters, with at least one capital letter and one digit; special characters allowed, not required (M30 D2). At most 128 characters: a longer password isn't cut off while typing, and "This is too long. Please shorten it." shows under the field, as for every field with a limit (UX-DR47; BA decision, 21 Dec 2026, as built, developers' answer).
- Email confirmation link expires within 5 to 60 minutes; the developers set the value (M30 D5).
- Sign up and reset: the password is entered twice (Confirm password), and both entries must match (M12 D1, D2).
- Sign in: if no account exists for the email, "We couldn't find an account with that email."; if the password is wrong, "Email or password is incorrect.", without saying which part is wrong (M12 D3, D4; NFR26).
- Every password field has a show/hide toggle (M05 D6).
- Change password: current password, new password and the new password again; the new one must differ from the current one; the Provider stays signed in on this device (M05 slide 11).
- Out of scope: changing the account email (M30 D8); Release 2 (MVP Scope v1.1 Postponed Functionality).
- Reset link expires after 60 minutes. Reset request: if the account exists, "Check your email" and the reset email is sent; if not, "We couldn't find an account with that email." with a Create an account link, and no email is sent (M12 D4).
- Sign out ends the session on this device and in all its browser tabs; other devices stay signed in (M20 1:17–1:40; MVP Scope v1.1 Sign in, sign out and staying signed in). After a password change or reset, all other devices are signed out immediately (MVP Scope v1.1 Sign in, sign out and staying signed in; M20 0:51–1:09). After a reset, the email is marked verified and a "password changed" email is sent (M12 slide 2); the same "Your password was changed" email is also sent after a change under More › Account (agreed with the client; OQ-58 closed on 21 Dec 2026).
- Until the account email is verified, the banner "Confirm your email to send documents." is shown, but it blocks nothing: Documents can be created and their links generated (BA decision, 21 Dec 2026; OQ-56 closed; was: no Document can be sent until the account email is verified).

FR2: After sign-up, onboarding asks only for a business or brand name and at least one current phone number; everything else can be added later `[ASSUMPTION about the onboarding order]`. Both are required: the phone (T 1:28:27, T 1:44:12) and the business name, which is shown in the Document header (BA decision, 21 Dec 2026; was: only the phone is required).
- A missing business name or phone blocks nothing; there is no "Add your phone number to send" (BA decision, 21 Dec 2026; OQ-56 closed; was: no Document can be sent until both are filled in).
- Onboarding can be skipped; the details can be filled in later in the Company profile (M30 D7).

FR3: A Provider can edit the Company profile and settings:
- business or brand name, required: up to 30 characters; Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (M05 slides 7–8);
- one or two phone numbers, at least one required. The phone rule is the same for the whole app (FR11 and the On-site contact too): a US number of 10 digits whose area code and exchange (the 3 digits after it) start with 2–9; spaces, ( ) - . and a leading +1 or 1 are removed; a wrong number shows "Enter a valid US phone number." (T 1:28:27; M05 slides 7–8; BA decision, 21 Dec 2026, as built; was: 10 digits, without the +1 country code);
- address, optional: up to 100 characters, the same characters as the business name (T 1:44:12; M05 slide 7);
- email, optional: pre-filled with the sign-up email, editable (M05 D3);
- logo, optional: JPG or PNG, up to 1 MB (M05 slide 7; M12 D8); a bigger picture is first made smaller in the app and is accepted if it is then up to 1 MB; one that is still over 1 MB is refused with "This picture is too big. Please choose a smaller one." (BA decision, 22 Dec 2026, per the team's answer);
- Tax settings that pre-fill every new Document (T 29:34, T 43:06; TN Q-27): tax name (up to 30 characters; Latin letters, spaces and - . , ' & / ( ); no digits) and rate (0–100%, up to 3 decimal places, no extra zeros); both required; 0% clears the name (M05 slide 9); tax is added on top (TAX-1); a Line item is taxed when its item in My Items is Taxable: every item has a required Tax status, Taxable or Not taxable, with no default (MI19), and a Line item row has no switch (UX-DR21) (BA decision, 22 Dec 2026; OQ-39 closed; was: which Line items are taxed is set on the Document, FR27, TAX-2; OQ-39 may add a "new items taxable by default" setting); no "deducted" option (team decision);
- time zone, detected once from the phone settings at the first sign-in and editable; Eastern Time by default outside the U.S., with a message (M05 slide 10).
- Company profile changes apply to unsent and new Documents; sent Versions keep their details (FR29; M05 slide 8). Tax changes apply to new Documents (M05 slide 9). A time zone change leaves existing Visits and dates of sent Documents unchanged (M05 slide 10).
- Out of scope: license number (T 1:28:27).

FR4: Every Document shows the business name, logo if set (otherwise the business initials), phone numbers, address if set and email if set (T 1:28:27, T 1:44:12; M05 slide 7, D3). MVP Scope v1.1 Estimate card and Invoice card list the header as "provider name, phone number, address"; whether the logo and email stay `[OPEN — OQ-57]`.

**4.2 Trial, Subscription and access** (T 35:17, T 1:36:34; UJ-7) — **Release 2** (MVP Scope v1.1 Postponed Functionality: Subscription, Read-only mode; The goal: the MVP is a free pilot; M20 11:19). FR5 Trial while Subscription is Release 2 `[OPEN — OQ-55]`.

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
- name, required: one field for first and last name, up to 100 characters: any letters including accents, digits 0–9, spaces and . , ' " & / ( ) ! -, with at least one letter or digit (M12 slide 6; BA decision, 21 Dec 2026, as built);
- email, required (M12 D7; MVP Scope v1.1 Customer card);
- up to 3 phone numbers, optional, by the phone rule of FR3 (M12 slide 6; BA decision, 21 Dec 2026; was: exactly 10 digits without +1; a pasted +1 is removed);
- up to 3 Addresses, optional: up to 250 characters, the characters of the name plus # : ; (for example "Apt 4; gate code"), each with a label Home, Rental, Work or Other; Other is up to 20 characters, the same characters as an Address (T 1:10:10; M12 slide 6; BA decision, 21 Dec 2026: : and ; added; was: # allowed);
- On-site contact, optional: whoever meets the Provider on site, with a name and a phone that follow the Name and Phone rules (M12 slides 5–6, D7);
- Private notes, optional: up to 1,000 characters, with a counter from 900 (T 1:10:10; M12 slide 6).
- Required fields are marked with an asterisk (M12 slide 5).
- If a phone number already belongs to another Customer, a short warning lets the Provider open the existing Customer or save anyway (M12 D5). In the form opened from Choose customer, the warning has two buttons: **Choose {name}**, for example "Choose Linda Brown", which picks that existing Customer for the Job and returns to the New Job form, and **Save anyway**, which creates the new Customer; the warning sentence is "Linda Brown already has this phone number." (with the other Customer's name) (BA decision, 25 Nov 2026; sentence: BA decision, 21 Dec 2026, as built; was: the warning sentence isn't agreed yet).
- Documents are shared by a link the Provider copies and sends outside the app; sending by email is out of the MVP (MVP Scope v1.1 Send an estimate; M20 7:13).
- The Customer's history on the card is Release 2; the Jobs list shows it (MVP Scope v1.1 Customer card, Postponed Functionality). Open: call and message actions (OQ-38).
- Out of scope: importing phone contacts (T 49:25).

FR12: A Provider can list Customers, sorted by name: letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: sorted A–Z by name), and search them by part of a name or phone number as they type (M12 slide 7). Search starts from the first character; this rule is the same for search everywhere in the app (MI19 2.4 §2.2).

FR13: Private notes never appear on a Document, Version, email or Customer link `[ASSUMPTION — follows from "private"]`.

FR14: Removed (v9). A Job is created only with **Add job**, and Estimates and Invoices are created inside a Job (MVP Scope v1.1 App navigation, Job actions; M20 1:57, 6:12). Was: from a Customer card, a Provider can start a new Job, Estimate or Invoice with the Customer's details filled in (T 50:02, T 50:29). The ID stays reserved.

FR15: A Provider can delete a Customer after a confirmation only if the Customer has no Jobs, in any status; nothing else is deleted with it (BA decision, 17 Dec 2026; was: only if the Customer has no linked and shared Documents, which also deleted their remaining Jobs, Visits, draft Documents and Expenses; M12 slide 8; MVP Scope v1.1 Delete or archive a customer).
- From the Customer card, the Provider can archive any Customer after a confirmation, with or without Jobs (BA decision, 17 Dec 2026; closes OQ-50 for Customers). A Customer with at least one Job can only be archived. Archived Customers are hidden from the list and search, their Documents, Payments and links keep working, and they are listed on a separate Archived customers screen, opened by the link **Archived (N)** on the Customers screen, where the Provider can restore them (BA decision, 21 Dec 2026, as built; was: under a dedicated tab) (M12 D6, slide 9; MVP Scope v1.1 Customers management, Delete or archive a customer). An archived Customer can't be deleted (BA decision, 17 Dec 2026).

**4.4 Catalog** (T 41:04, T 42:33)

FR16: A Provider can create, edit and delete Catalog items in My Items, each with an Item name, a Unit price, a Type (Service / Material) and a Tax status (Taxable / Not taxable). The Catalog starts empty (T 42:33; MI19 2.4 §1).
- Editing or deleting a Catalog item doesn't change Line items in Estimates and Invoices already created (MI19 2.4 §1, §5).
- Item names don't have to be unique (MI19 2.4 §1).
- Out of scope: preloaded items (T 42:33), multiple catalogs (T 41:04), templates (T 47:21). The Provider sets each item's price; parts costs are logged as Expenses (FR57). OQ-24 withdrawn: not applicable (T 41:04, T 42:33).

FR17: While adding Line items, a Provider can select one or several Catalog items at once, or add a new item and save it to My Items in the same step (T 41:04; MI19 2.5 §1).

**4.5 Jobs and Visits** (T 1:57:01, T 1:58:34; UJ-1, UJ-3, UJ-5, UJ-6)

FR18: A Provider creates a Job only with **Add job** in the navigation (MVP Scope v1.1 App navigation, Job actions; M20 1:57). A Job has:
- a short description of the work;
- a Customer, picked from the Customer list or added with **Add customer** (BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**) (MVP Scope v1.1 Job card; M20 1:57). **Add customer** opens the existing Customer form, titled "New customer", with all its fields, rules and checks (name and email required, phone not required); the Customer is saved to Customers at once and stays even if the Job isn't saved; there is no "added by hand" Customer and no "Save to Customers" option (BA decision, 24 Nov 2026; phone: client decision, 24 Nov 2026);
- the Customer's name, email and phone (if the Customer has one), and the Job's address, pre-filled with the Customer's first Address (MVP Scope v1.1 Job card; M20 1:57; client decision, 24 Nov 2026);
- one to five Visits (FR22; client decision, 24 Nov 2026);
- at most one Estimate and one Invoice (MVP Scope v1.1 Job card; M20 7:13);
- Expenses and Profit (FR57, FR58).
- The Provider can update the visit time, the description, the address and the Expenses (MVP Scope v1.1 Job card, Job actions).

FR19: Removed (v9). Estimates and Invoices are created inside a Job; there's no automatic Job and no "Add to the open job?" prompt (MVP Scope v1.1 Job actions, Invoice management and actions; M20 6:12). One Estimate and one Invoice per Job (MVP Scope v1.1 Job card). The ID stays reserved.

FR20: A Job is **Active** when created. It becomes **Completed** automatically when its Invoice is Paid (FR21), and the Provider can set it to **Canceled** by hand. Canceling a Job cancels its Estimate and Invoice (MVP Scope v1.1 Job status, Estimate status, Invoice status; M20 5:43). There is no manual Completed; the payment date is recorded; a Completed Job can't be edited, deleted or canceled; a Canceled Job can be moved back to Active without a confirmation, and its Estimate and Invoice become Pending, so the earlier approval no longer counts; their links show "This link has expired." until the Provider taps Generate link, then the same link works 7 days again; the cancel date is recorded (BA decision, 24 Nov 2026; D4 slide 11; BA decision, 7 Dec 2026).

FR21: When a Job's Invoice becomes Paid, through the link or marked as paid in cash, the Job changes to Completed automatically (T 1:58:34; MVP Scope v1.1 Job status, Customer pays the invoice).
- Open: whether the app also asks "Is the job completed?" (OQ-33).

FR22: A Provider can add, edit and delete Visits on a Job; a Job can have several Visits (MVP Scope v1.1 Job card; M20 1:57). Each Visit has a date, a time and a purpose (MVP Scope v1.1 Job card; M20 1:57). A Job has at least one and up to 5 Visits (client decision, 24 Nov 2026). The time is a window, a start and an end time; a Visit uses the Job's address and has no address of its own (BA decision, 24 Nov 2026). A Visit may run past midnight as one Visit: if the end time is earlier than the start time, the end is on the next day, with no next-day mark on the Visit card or in the Visit form (BA decision, 30 Nov 2026); there's no End date field, and the end time can't equal the start time (BA decision, 25 Nov 2026).
- Was (PRD v8, replaced by the MVP Scope v1.1 fields): a start and end time on the same day (T 1:02:40); a type, Estimate visit or Work visit; an Address from the Customer card or a one-off address; optional details.
- Times are stored as local time in the Provider's time zone.
- Overlapping Visits: when another Visit that day, the day before or the next day (on any Job) overlaps the chosen time, a warning is shown under the time fields; saving is still allowed (BA decision, 21 Dec 2026, as built; was: that day only). Only today or a later date can be chosen. Visits of a Completed or Canceled Job and Visits with a past date are view only: they can't be changed or deleted, and a Completed or Canceled Job has no **Add visit** (BA decision, 24 Nov 2026). Visits of the same day are ordered by start time, earliest first (BA decision, 24 Nov 2026).
- Visits live only inside a Job (M20 20:03; MVP Scope v1.1 Job card). Open: add a Visit to the phone's calendar (OQ-34).
- Out of scope: calendar invites for the Customer (T 1:05:43), repeating Visits `[OQ-10]`.

FR23: The Job screen shows the Customer, the Visits, the Estimate and the Invoice (T 1:57:01), the Expenses, and Profit (FR58). Comparing the Estimate and the Invoice is removed (BA decision, 7 Dec 2026).

FR24: A Provider sees Jobs in three tabs, **Active**, **Completed** and **Canceled** (M20 5:24–5:40; MVP Scope v1.1 Job list view). Each row shows the Job description, the Customer, the address (hidden when the Job has none), the visit date and the purpose of that Visit on its own line; about 5 Jobs fit on one phone screen (a layout target) and the rest are seen by scrolling. There are no filters or other sorting (MVP Scope v1.1 Job list view; M20 1:57). A Job always has at least one Visit; the Active tab groups Jobs by their next Visit into Today, Tomorrow, Later this week, Next week and Upcoming (after next week), the week starting on Monday; Jobs whose Visits have all passed and that aren't paid go under a Visits done band (BA decision, 18 Dec 2026; Customer history_Mockups_2026.12.18.pdf; was: Not paid) by their last Visit date, most recent first; the Completed tab is sorted by payment date and the Canceled tab by cancel date, newest first; search matches the words typed, in any order, in the Job description, the Customer's name or the Job address, only in the open tab, the same as Choose job (BA decision, 20 Dec 2026; was: part of the Job description or of the Customer's name or phone, BA decision, 24 Nov 2026).
- The status of the linked Estimate and Invoice isn't shown on the Job row: Release 2 (MVP Scope v1.1 Postponed Functionality).

FR25: A Provider can delete a Job only if its Estimate and Invoice, if any, are Pending (BA decision, 7 Dec 2026; was: Drafts; MVP Scope v1.1 Job actions; M20 1:57, 5:43). This deletes its Visits, Pending Documents and Expenses, after a confirmation (BA decision, 21 Dec 2026; was: draft Documents). This also applies when a link was generated for the Pending Estimate or Invoice; after the delete, the link shows "This link has expired." (E4S 4.12; Story 5.8; BA decision, 22 Dec 2026; OQ-50 closed; was: whether a Pending Document whose link was generated still counts was open).

**4.6 Estimates** (T 44:08, T 1:32:28, T 1:35:20; UJ-1, UJ-2)

FR26: A Provider creates an Estimate inside a Job, or from the Estimates tab of Estimates & Invoices by choosing an Active Job with no Estimate and no Invoice (E4S 4.1, 4.14; M20 6:12; MVP Scope v1.1 Estimate management and actions). The Customer's name, address and phone are taken from the Job and can't be edited on the Estimate. While the Estimate is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now, so a fix the Provider makes shows at once; an **Approved** Estimate keeps them, the Job title included, as they were when the Customer approved it; a **Canceled** Estimate keeps them as they were when it was canceled with its Job, and an Approved one keeps its approval data; after **Move to Active** it is Pending again and shows the current data (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Estimate was created, and the Job title was always the current one). The Estimate form is a full screen laid out like the page the Customer will see, saved only with Save as **Pending**; there is no Preview and no autosave (E4S 4.1; BA decision, 30 Nov 2026).
- **Out of the MVP** (not in MVP Scope v1.1): creating from a Customer card (FR14 removed) and copying an earlier Estimate. Was: by copying any earlier Estimate; if the Customer of the copied Estimate is archived, the copy's Customer field is empty (M12 D6). A copy brings the Line items and tax, but not the status, comments or Customer links `[ASSUMPTION]`.

FR27: Line items are picked from the Catalog, several at once, with **Choose items**, or added with **Add new item** (FR17); the quantity is changed with − / +, and the name, unit price and tax status come from the item and aren't edited on the Document (E4S 4.2; BA decision, 30 Nov 2026). The tax name and rate come only from Tax settings (FR3) and can't be changed on the Document; the rate is fixed on the Estimate at Save (E4S 4.3; BA decision, 30 Nov 2026; was: changeable on this Document only, TAX-4). Estimates and Invoices work the same (TAX-3). The Document shows subtotal, tax (with its name) and total in USD:
- each Line item is marked taxable or not taxable (TAX-2);
- tax is calculated on the taxable Line items only and added on top (TAX-1);
- A new item has no default Tax status: the Provider picks Taxable or Not taxable in My Items (MI19; BA decision, 22 Dec 2026; OQ-39 closed; was: open, whether a new Line item is taxable by default);
- tax rounded half-up to the cent `[ASSUMPTION]` (BR-13);
- quantity > 0, unit price ≥ $0 `[ASSUMPTION]`; tax 0–100% (BR-13; M05 slide 9).
- up to 20 Line items per Estimate or Invoice (MVP Scope v1.1 Estimate management and actions; M20 6:32);
- each Line item shows its S / M Type mark and its taxable mark, also on the Customer's view (MVP Scope v1.1 Estimate card). In the editor, each Line item looks like a row in My Items: the round Type badge on the left, the Item name in bold with the price below it, and the tax status chip on the right (MI19 Note);
- a Line item added by hand can be saved to My Items; "Save to My Items" is ticked by default (MVP Scope v1.1 Estimate management and actions; M20 6:32; FR17);
- there is no separate Preview: the Estimate form and screen look like the page the Customer will see (E4S 4.1, 4.6; was: a Preview action);
- a Document with a Taxable Line item can't be saved while the tax rate in Settings isn't set up or is 0%: on **Save** the pop-up "Set up tax rate" with **Go to Settings** shows; with no Taxable item, 0% is fine and there's no tax line (E4S 4.3; BA decision, 30 Nov 2026; closes OQ-47).
- Out of scope: discounts (T 1:33:00; M20 6:32), deposits (T 48:16; M20 6:32), several price options (T 1:31:18; MVP Scope v1.1 Estimate management and actions), Photos on Estimates (T 44:08).

FR28: A Provider can generate the Estimate's Customer link and copy it, then share it outside the app in any way, for example by text message, a messenger or email (MVP Scope v1.1 Send an estimate; M20 7:13).
- Sending by email from the app is out of the MVP (MVP Scope v1.1 Send an estimate).
- There's no "Sent" status in the MVP: the app can't confirm the link was sent (Release 2, MVP Scope v1.1 Postponed Functionality).
- A link works for 7 days (MVP Scope v1.1 Revise and resend, Non-functional requirements); then it shows "This link has expired.", and the Provider taps **Generate link** again on the same Estimate: the same link works for another 7 days, with the same number and status (E4S 4.6, 4.7; BA decision, 7 Dec 2026; closes OQ-66 for Estimates).
- One link per Estimate always shows the latest version; an open page asks to refresh. **Copy link** shows the toast "Link copied." (E4S 4.6).
- An Estimate has no work date; the date is agreed outside the app and lives only on the Visit (T 1:01:54; TN Q-44).
- Open: notes field (OQ-35).
- Was (PRD v8): send to the Customer's email in one tap; Sent when the email service accepts it; bounce marks the Version Not delivered; Resend. These are out of the MVP with email sending.

FR29: One Customer link per Estimate always shows the latest version, also after edits and Revise; a page that is open shows "This estimate was just updated." with **Refresh**. The Customer's answer is recorded with its type (approved or rejected), the date and time and the comment; recording the version and the IP address, and a timeline of answers, are out of the MVP scope (BA decision, 22 Dec 2026, per the team's answer; was: recorded with the version and the date) (E4S 4.6, 4.7; BA decision, 26 Nov 2026; closes OQ-48 for Estimates; was: every send stores a Version and older links show "This document was updated").
- The Provider can view earlier Versions read-only `[ASSUMPTION]`.
- Each Customer response records the Version, date and time, IP address, browser and any comment `[ASSUMPTION]` (addendum: electronic acceptance).

FR30: Through the Customer link, the Customer sees the Version (Company profile, Line items, tax and total) on any phone or computer, with no account or login (T 1:43:24). The Customer block shows the Customer's name, address and phone (MVP Scope v1.1 Estimate card); whether the Customer's email stays `[OPEN — OQ-57]`. The link also opens inside messaging and email apps (MVP Scope v1.1 Non-functional requirements).

FR31: On the Customer link, the Customer can tap Approve, or Reject with a comment explaining what's wrong (T 21:33, T 1:35:20; MVP Scope v1.1 Estimate approval; M20 7:13). Each needs a second step: Approve asks "Approve this estimate?" with **Yes, approve** and **Not yet**; Reject opens a sheet where the comment is required (E4S 4.8, 4.9). The date and time of the answer are recorded (MVP Scope v1.1 Estimate approval). No signature or name entry (T 21:33).
- The rejection comment is required, plain text, up to 1,000 characters `[ASSUMPTION: the client said "we ask the customer to fill in the field"]`.
- After a response, the link shows the result and no buttons.
- No counter-offer field: the Customer can't propose a price or a Visit date (BR-19; T 1:33:00, T 1:01:54; TN Q-22, Q-36, Q-39, Q-44).

FR32: When a Customer approves or rejects, the Provider gets an email (FR56) with the Customer, the result, the total and any comment (MVP Scope v1.1 Email notifications). The approval email doesn't ask the Provider to schedule the work: it says the invoice is ready in the app (Story 6.6; BA decision, 21 Dec 2026, as built; was: an approval prompts them to schedule the work, T 1:01:54).

FR33: Not needed (1 Dec 2026): there's no Sent status, and a Pending Estimate is edited directly (E4S 4.4). The ID stays reserved. Was: withdraw a Sent Estimate back to Draft.

FR34: A Provider revises a Rejected Estimate with **Revise**: the form opens with the Customer's latest comment pinned on top; Save makes it **Pending** again with the same number, created date and link, and a new 7 days start for the link (BA decision, 21 Dec 2026, as built; was: the 7 days aren't extended); Cancel keeps it Rejected (E4S 4.11; M20 7:13; MVP Scope v1.1 Revise and resend; closes OQ-49).

FR35: An Estimate becomes **Canceled**, whatever its status, Approved too, when its Job is canceled; there's no separate action to cancel it. Its link shows "This estimate was canceled." When the Job is moved back to Active, the Estimate is **Pending** again and an earlier approval no longer counts (E4S 4.12; MVP Scope v1.1 Estimate status; M20 7:13).

FR36: More → **Estimates & Invoices** opens one screen with two tabs, Estimates and Invoices (E4S 4.13; closes OQ-79). The Estimates tab lists all the Provider's Estimates as cards grouped by the created date, newest first, with a status label; search by the Customer's name or the Job title; a line with how many there are (or how many are found), with no total; **Add estimate** at the bottom (E4S 4.14). Only a Pending Estimate can be deleted, from its form (E4S 4.4).
- Copying an Estimate is out of the MVP (not in MVP Scope v1.1).
- Note: extra work found after approval must not continue without approval (T 24:37). How it's approved is OQ-2; an Approved Estimate can't be edited, and the extra work goes into the Invoice, which can be edited (E4S 4.8; OQ-45 closed on 1 Dec 2026; was: editing an Approved Estimate, open under OQ-45).

**4.7 Invoices** (T 44:08, T 58:30, T 1:27:33; UJ-4, UJ-5)

FR37: When the Customer approves the Estimate, the app creates a **Pending** Invoice on the Job automatically, with the same Line items and tax; it can be edited, and the Estimate can't be edited any more (D4 slides 1, 6; MVP Scope v1.1 Estimate status, Invoice management and actions; M20 7:13). An Invoice can also be added in a Job without an Estimate, after which no Estimate can be added, or from the Invoices tab by choosing an Active Job with no Estimate and no Invoice; not from a Customer card (D4 slide 1; BA decision, 7 Dec 2026).

FR38: A Provider can create an Invoice directly in a Job, skipping the Estimate (MVP Scope v1.1 Invoice management and actions; M20 7:13). The Customer's name, address and phone are taken from the Job and can't be edited. While the Invoice is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now; a **Paid** Invoice keeps them, the Job title included, as they were when it was paid, online or in cash; a **Canceled** Invoice keeps them as they were when it was canceled with its Job; after **Move to Active** it is Pending again and shows the current data. So after the approval an Approved Estimate and a Pending Invoice can show different addresses: the Invoice isn't paid yet and must be correct (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Invoice was created, from the Estimate when there was one, and the Job title was always the current one). Line items, tax and totals work as on the Estimate (FR27) (MVP Scope v1.1 Invoice management and actions).
- An Invoice can't be added directly while the Estimate is Pending or Rejected, and an Estimate can't be added once the Job has an Invoice (agreed on 30 Nov 2026; E4S 4.5; closes OQ-60). Was: an Invoice can't be created on a Job whose Estimate is Sent.

FR39: **Out of the MVP** (MVP Scope v1.1 Invoice card: "Add photos – Out of scope"). A Provider can attach Photos to an Invoice from the camera or gallery, labelled Before or After (T 32:13, T 1:39:53).
- Up to 10 Photos per Invoice `[ASSUMPTION]`.
- The Customer sees the Photos on the Invoice's Customer link.

FR40: Every Document gets a sequential number per Provider, E-0001 for Estimates and I-0001 for Invoices; the number of a deleted Pending Estimate or Pending Invoice is never used again. An Estimate and an Invoice show "Created MM/DD/YYYY", the date it was first saved, in the Provider's time zone (E4S 4.1; D4 slides 5, 6). Invoices say "Due on receipt" (D4 slide 6; OQ-22 closed on 8 Dec 2026).

FR41: A Provider can generate the Invoice's Customer link, copy it and share it outside the app; sending by email is out of the MVP (MVP Scope v1.1 Send an invoice; M20 7:13). The link shows **Pay {total}**, for example "Pay $150.00", which opens the Payment page (FR47) (MVP Scope v1.1 Invoice (Customer's flow)). **Generate link** turns into **Copy link**, with "Link copied." and "The link works until MM/DD/YYYY." (D4 slide 6). A link works for 7 days from Generate link (MVP Scope v1.1 Non-functional requirements); Paid and Rejected answers are always shown, with no 7-day limit (Story 5.9; BA decision, 7 Dec 2026); after 7 days a Pending Invoice shows **Generate link** again, and a tap makes the same link work for another 7 days, with the same number and status (BA decision, 7 Dec 2026; closes OQ-66).
- **Out of the MVP:** the "Pay {business name} directly" box (not in MVP Scope v1.1). **Release 2:** the Payout account, Pay online through the gateway and the gateway's minimum charge (MVP Scope v1.1 Postponed Functionality). Was: if the Payout account is connected and active, the link offers Pay online; if not, the link says "Pay {business name} directly" with the Provider's phone `[ASSUMPTION — OQ-8]`; no Payment gateway step for the Provider (TN Q-54); Resend and bounce handling as in FR28; online payment only above the gateway's minimum charge (BR-13).

FR42: A Pending Invoice can be edited, also after its link was shared; it keeps its number and link, and the link shows the new version. The Customer can reject a Pending Invoice with a required comment; it becomes **Rejected**, and the Provider changes it with **Revise**: Save makes it Pending again with the same number and link and starts a new 7 days (D4 slides 2, 8, 9; BA decision, 7 Dec 2026; closes OQ-48). There's no Sent status (Release 2, MVP Scope v1.1 Postponed Functionality). Was: a Provider can tap Edit on a Sent Invoice: it returns to Draft, any open online checkout is canceled, the old link shows "This invoice was updated", and the corrected Invoice is sent as a new Version `[ASSUMPTION]`.

FR43: An Invoice becomes **Canceled** automatically when its Job is canceled; there's no separate Void action in the MVP (MVP Scope v1.1 Invoice status; M20 7:13). When the Job is moved back to Active, the Invoice becomes **Pending** (D4 slide 11).

FR44: Tax on Invoices works as on Estimates (FR27) (T 43:06, T 43:17; TN Q-27).

FR45: Invoices are shown on the Invoices tab of the same screen as Estimates (FR36); the tab is described in Epic 5 (Story 5.5). Only a **Pending** Invoice can be deleted, only in its form, after the pop-up "Delete this invoice?" with **Keep invoice** and **Delete**; a Rejected or Paid Invoice can't be deleted; after deleting, **Add invoice** creates a new Invoice with a new number (D4 slides 4, 5; was: only a Draft Invoice, MVP Scope v1.1 Job list view; FR46). Copying an Invoice is out of the MVP.

FR46: A Paid Invoice can't be edited, canceled or deleted (MVP Scope v1.1 Invoice management and actions; M20 7:13, 9:17). Refunds are Release 2 (MVP Scope v1.1 Postponed Functionality).

**4.8 Payments** (T 58:21, T 1:38:39; TN Q-78; UJ-4, UJ-5) — In the MVP the Customer pays on a simulated Payment page: no real money and no payment provider, but the full flow works, and Stripe can replace the page later. The Provider can mark an Invoice as paid in cash. Real card payments are Release 2 and the first priority if time allows (MVP Scope v1.1 Getting paid (simulated), Postponed Functionality; M20 9:51–11:19, 21:47, 22:08). The order of the rest of Release 2 `[OPEN — OQ-65]`.

FR47: **Pay {total}** on the Invoice link opens a simple Payment page with **Pay** and **Cancel**. **Pay** marks the Invoice Paid, completes the Job and emails the Provider. **Cancel** returns to the Invoice and changes nothing. The date and time of the payment are recorded (MVP Scope v1.1 Customer pays the invoice).
- **Release 2** (MVP Scope v1.1 Postponed Functionality: real card payments): from the Invoice's link, the Customer can pay the full amount on the Payment gateway's hosted page by card, with no account; card wallets where the gateway supports them `[ASSUMPTION — OQ-27: no bank transfer and no partial payments in v1]`; each Invoice Version has at most one open checkout session; it can be opened from several tabs without a second charge.

FR48: When the Customer taps Pay on the Payment page, or the Provider taps **Paid in cash**, the Invoice becomes Paid (MVP Scope v1.1 Invoice status); its link shows "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") with no buttons, and the Provider's Invoice screen shows a "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" row (D4 slides 7, 10).

FR49: **Release 2** (MVP Scope v1.1 Postponed Functionality: real card payments). After an online payment, the Customer gets a receipt from the Payment gateway (T 1:17:54).

FR50: **Release 2** (MVP Scope v1.1 Postponed Functionality: real card payments). A Provider can connect their own Payout account at the Payment gateway from settings, at any time. The gateway runs its own identity checks `[ASSUMPTION — OQ-8]`.
- If the gateway later restricts the account, links stop offering Pay online and the Provider gets a Notification.

FR51: Restored (v9). A Provider can mark an Invoice as paid in cash. It becomes Paid and the Job becomes Completed (MVP Scope v1.1 System users and use cases, Invoice status, Job status). **Paid in cash** is an outlined button under Total on every Pending Invoice, also after Generate link; a pop-up "Paid in cash?" with "Invoice I-0001 for Total $187.43", **Yes, paid** and **Cancel**; the payment date is the date of the tap; it also covers checks; it can't be undone: a Paid Invoice is locked (D4 slide 10; BA decision, 7 Dec 2026; closes OQ-51). (Removed on 6 Nov 2026 per T 27:03, T 48:16, T 57:49; brought back by MVP Scope v1.1.)

FR52: Removed (6 Nov 2026) together with FR51 (T 27:03, T 48:16, T 57:49). A cash mark can't be undone: a Paid Invoice is locked (client meeting #4, 4 Dec 2026, slide 10; OQ-51 closed on 2026-12-07; BA decision, 21 Dec 2026; was: whether a cash mark can be undone was open under OQ-51).

FR53: **Release 2** (MVP Scope v1.1 Postponed Functionality: refunds, disputes and duplicate payments). Refunds are issued from the Payment gateway's dashboard, not in the app. When the gateway reports a refund or dispute, the Invoice shows Refunded, Partially refunded or Disputed, and the Payments log adds a negative entry. Profit uses the net amount `[ASSUMPTION]`.

FR54: **Release 2** (MVP Scope v1.1 Postponed Functionality: refunds, disputes and duplicate payments). An online payment arriving on an Invoice that's already Paid or Void is still logged and the status doesn't change. The Invoice is flagged Possible duplicate payment and the Provider gets a Notification with a link to refund it in the gateway `[ASSUMPTION]`.

FR55: **Out of the MVP** (Payments log; not in MVP Scope v1.1). A Provider can see every Payment and refund in a list with date, Customer, Invoice number, amount, method (card) and Payment fee (T 1:38:39).
- Export of online Payments only through the gateway's own tools (T 1:38:39); the product builds no export (T 1:42:34).

**4.9 Notifications** (T 1:01:54; UJ-1, UJ-2, UJ-4)

FR56: The Provider gets an **email** and an **in-app notification** when the Customer approves or rejects an Estimate (with the comment), rejects an Invoice (with the comment) or pays an Invoice through the link (MVP Scope v1.1 Email notifications, In-app notifications; M20 13:37, 14:04–15:58; D4 slides 7, 8; Epic 6 stories, 11 Dec 2026).
- The email has one plain link, "Open the job in HandyMate", that opens the Job; after sign-in the same Job opens; the link holds no sign-in token (Story 6.6; BA decision, 11 Dec 2026; was: no button, Story 4.10).
- In-app notifications are listed on the Notifications screen opened from the bell in the header, which has a red dot while there are new ones; the list shows only the new notifications, they become read once the list is shown and disappear when the Provider leaves it; **See all estimates & invoices** on it opens Estimates & Invoices (Story 6.7; Notifications mockups approved by the client, 15 Dec 2026; was: a red unread badge, BA decision, 11 Dec 2026; before that a Could `[OPEN — OQ-59]`).
- No email and no notification for the Provider's own actions, such as Paid in cash, Cancel job, Delete or Revise (BA decision, 11 Dec 2026).
- The other triggers are Release 2 or no longer apply, because there's no emailing to Customers: a refund, dispute or possible duplicate payment is reported; an email to a Customer bounces; the Payout account is restricted; a Subscription renewal fails.
- Push notifications aren't in the MVP: the Provider gets the email and the in-app notification (BA decision, 21 Dec 2026, as built; OQ-61 closed; was: push notifications are also sent, only when the app is on the phone's home screen and notifications are allowed, TN A-12, open under OQ-61).

**4.10 Expenses and Profit** (T 16:35, T 20:32, T 1:14:48, T 1:16:40; UJ-6)

FR57: A Provider can add, edit and delete Expenses on a Job (T 1:16:52, T 1:57:01). Each has an Expense name (one line, up to 100 characters) and an Amount in USD, more than $0 and up to $999,999.99; a Job can have up to 20 Expenses (MVP Scope v1.1 Expenses on job; M20 11:33); at 20, **Add expense** disappears, as **Add visit** does at 5 Visits (BA decision, 10 Dec 2026; was: inactive with "A job can have up to 20 expenses.", 4 Dec 2026). No date and no Visit: the dates live in the Job. The Job screen shows the 3 newest Expenses and "Show all N expenses" (BA decision, 10 Dec 2026). Errors are worded and shown as in My Items (Story 6.1; BA decision, 11 Dec 2026).
- Not in v1: receipt photos, categories, and Expenses not tied to a Job (MVP Scope v1.1 Expenses on job; M20 11:33).
- Expenses belong to a Job (MVP Scope v1.1 Expenses on job; OQ-32 closed).

FR58: Once the Job has an Invoice in any status (Pending, Rejected or Paid), the Job screen shows:
- Invoice (before tax): the Invoice total without the sales tax;
- Expenses: the total of all the Job's Expenses, $0.00 when there are none;
- **Profit** = Invoice (before tax) − Expenses (MVP Scope v1.1 Job profit; M20 11:33); a negative result is shown as "Loss −$20.00" in red, with the word and the minus sign.
- The Profit comes from the Invoice only; an Estimate is never used, because it may never become an Invoice (client remark, 10 Dec 2026; was: from the Estimate while the Job has no Invoice, BA decision, 4 Dec 2026). With no Invoice, the Job screen shows only "The profit shows once this job has an invoice." (Story 6.4).
- A Canceled Job has no Profit: it shows only "Profit isn't counted for a canceled job."; its Expenses stay and can be changed; after Move to Active, the Profit is counted again from the Invoice (Story 6.5; BA decision, 11 Dec 2026; was: calculated from the canceled Invoice, BA decision, 25 Nov 2026).
- Profit is visible only to the Provider. There's no profit forecast, so there's no "Expected" label; the result is always "Profit" or "Loss" (MVP Scope v1.1 Job profit). All figures are recalculated on every change. Was: "Costs so far: ${Expenses}" instead of Profit `[ASSUMPTION — OQ-5]`.

FR59: **Out of the MVP** (weekly and monthly Profit overview; not in MVP Scope v1.1, which has only Job profit). For this week (Monday to Sunday) and this month, in the Provider's time zone, the Provider sees `[ASSUMPTION — OQ-5]`:
- Jobs Completed in the period, counted by completion date, each with all its Expenses whatever their date; a Completed Job with no Invoice counts $0 invoiced;
- the totals for those Jobs: invoiced, Expenses, Payment fees and Profit;
- a separate "Costs on unbilled jobs" line: Expenses dated in the period on Jobs not counted above that are Canceled or have no Invoice;
- the list of Jobs with their Profit.
- Profit and Expenses never appear on any Customer-facing page or email (T 1:16:40).

**4.11 Calendar** (T 1:02:40, T 1:01:54; UJ-3) — **Release 2.** The month calendar is postponed; upcoming Visits are shown on Home instead (FR66) (MVP Scope v1.1 Postponed Functionality; M20 19:39–21:24). The day view goes with it.

FR60: A Provider can see a month calendar with a dot on each day that has at least one Visit, and move between months (T 1:02:40).

FR61: Tapping a day lists its Visit cards in time order (T 1:02:40, T 1:58:34), each showing: time window, Customer, Address, purpose, Job title, Job status (BA decision, 22 Dec 2026; was: Visit type, removed: a Visit has a purpose, FR22).
- Visits of Completed and Canceled Jobs are greyed out `[ASSUMPTION]`.

FR62: Tapping a Visit card opens its Job (T 1:02:40). Tapping a Visit on Home opens its Job, with "‹ Home" to go back (Story 3.8; BA decision, 30 Nov 2026; closes OQ-67).

**4.12 Administration** (T 32:13, T 55:43) — **Release 2** (MVP Scope v1.1 Postponed Functionality: Admin tool; M20 17:42).

FR63: An Admin can block a Provider account, with a reason (T 32:13). When an account is blocked `[ASSUMPTION — OQ-11]`:
- the Provider can't sign in, and gets an email with the reason and a support contact;
- Customer links still show the Document read-only, with online payment, approval and rejection disabled and "Contact {business name} directly";
- open checkouts are canceled;
- Subscription billing stops.

FR64: An Admin can find a Provider by email or business name and unblock them `[ASSUMPTION — OQ-11]`. Admins:
- sign in separately, with two-factor authentication;
- have every block and unblock written to an audit log with who, when and why;
- can't see Private notes, Expenses or Profit.

FR65: Every Customer link and Customer email shows the product's support email, so a Customer can report a Provider. Complaints arrive there and lead to FR63 `[ASSUMPTION — OQ-11, OQ-19]` (TN A-23). Release 2, with the Admin tool: in the MVP Customer pages have no support footer, and there are no Customer emails (BA decision, 21 Dec 2026, as built; closes OQ-54, option b; was: whether the footer stays on Customer pages was open under OQ-54).

**4.13 Home and navigation** (M20 1:57; MVP Scope v1.1 Main page, App navigation)

FR66: Home is the first screen after opening the app. It lists the scheduled Visits for the next 3 days, including today (MVP Scope v1.1 Main page; M20 1:57, 20:03). Only Visits of Active Jobs are shown; the count and the empty state count only them (Story 3.8; BA decision, 22 Dec 2026; was: only in Story 3.8).

FR67: **Out of the MVP:** the card isn't built (BA decision, 21 Dec 2026; was: **Could.**). Home shows the sum of Invoices marked Paid this month, simulated and cash, with no validation (MVP Scope v1.1 Paid invoices total; M20 1:57). The period is the current calendar month, the total includes tax, and it is part of Story 3.8 (BA decision, 30 Nov 2026; closes OQ-68).

FR68: Large labelled tabs at the bottom on a phone, and a side bar on a computer (MVP Scope v1.1 App navigation; M20 1:57):
- Home, Jobs, **Add job** in the middle, Customers, More;
- More has two groups: Work (Estimates & Invoices, My Items) and Settings (Company profile, Tax & Time zone, Account);
- a Job can be created only from Add job;
- tabs appear as their screens are delivered;
- there is no hamburger menu, no side drawer and no Calendar tab (Story 1.6, 1 Dec 2026); the notification bell in the header of the tab screens comes with Story 6.7 (BA decision, 11 Dec 2026; was: no notification bell, Story 1.6).

### NonFunctional Requirements

NFR1: Platform — a responsive web app, mobile-first. Every Provider screen works from 360 px wide and on desktop. QA tests mobile screens first. (T 39:18, T 1:41:20; 360 px `[ASSUMPTION]`)
NFR2: Platform — no native app in v1; installing as a PWA is optional and up to the developers. (T 1:41:20)
NFR3: Browsers — the two latest major versions of Safari on iOS, Chrome on Android, and Chrome, Edge and Safari on desktop. Customer links also open inside messaging and email apps. (MVP Scope v1.1 Non-functional requirements)
NFR4: **Out of the MVP** with Photos (FR39). Devices — Photos can be taken with the camera or picked from the gallery from within the web app. (T 1:39:53)
NFR5: Language — English (US) only. (T 1:26:50)
NFR6: Market, currency, formats — nationwide US (T 13:20). USD only; amounts $1,234.56; dates MM/DD/YYYY; 12-hour times. Each Provider has a time zone (FR3). Event times stored in UTC and shown in the Provider's time zone, on Customer links too. (USD derived from the client's answer, T 13:20, T 28:52; formats a team decision; OQ-17)
NFR7: Security (accounts) — HTTPS only; passwords stored as salted hashes `[ASSUMPTION]`. Access token 1 hour, refreshed without the Provider noticing; refresh token 7 days, so after 7 days without activity the Provider signs in again (M30 D4). The refresh token is renewed with the access token, and earlier refresh tokens are revoked (M05 00:04:28–00:05:00).
NFR8: Security (isolation) — every request is checked against the signed-in Provider; a Provider can never read or change another Provider's data. Proven by an automated test. (MVP Scope v1.1 Non-functional requirements)
NFR9: Security (Customer links) — tokens random, ≥ 128 bits; each link opens one Version only; Approve, Reject and Pay need a POST after an on-page confirmation, never just opening the link; link endpoints rate-limited; Customer comments stored and shown as escaped plain text. A link works for 7 days. `[ASSUMPTION]`; expiry MVP Scope v1.1 Non-functional requirements; expired link: "This link has expired.", and Generate link makes the same link work for another 7 days (BA decision, 7 Dec 2026)
NFR10: **Release 2** with real card payments; the MVP's simulated Payment page takes no card data and no money (MVP Scope v1.1 Getting paid (simulated)). Security (payments) — card data never touches our servers; payment only on the gateway's hosted page; gateway events verified with the gateway's signature and processed only once. `[ASSUMPTION]`; addendum
NFR11: Privacy — Private notes, Expenses and Profit never exposed through any Customer link or email. (T 1:16:40 for Profit; Private notes `[ASSUMPTION]`)
NFR12: **Out of the MVP** with Photos (FR39). Privacy (Photos) — stored privately, served only through short-lived signed URLs issued after the Customer link or session is checked; EXIF and location stripped on the server; a Photo stops loading when its Version is superseded, voided or blocked. `[ASSUMPTION]`
NFR13: Performance — on 4G at the 75th percentile, Provider screens usable within 3 s and Customer links within 2 s. `[ASSUMPTION]`; not listed in MVP Scope v1.1 `[OPEN — OQ-64]`
NFR14: **Out of the MVP** with Photos (FR39). Performance (Photos) — compressed in the browser to ≤ 2 MB before upload; one Photo uploads within 10 s on 4G. `[ASSUMPTION]`
NFR15: Availability — 99.5% monthly uptime for Provider screens and Customer links; maintenance 1–5 AM US Eastern. (team decision; OQ-19); not listed in MVP Scope v1.1 `[OPEN — OQ-64]`
NFR16: Connectivity — no offline mode (T 1:06:34). If saving fails, what the Provider typed stays on screen with the red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**; where nothing is typed (Cancel job, Move to Active, Delete job), the banner is "Couldn't save. Check your signal and try again." A failed delete shows "Couldn't delete. Check your signal and try again." with **Try again** (BA decision, 22 Dec 2026, as built, as in PRD NFR-16; was: "Couldn't save, try again", message `[ASSUMPTION]`) (MVP Scope v1.1 Non-functional requirements)
NFR17: Usability — Customer actions feel "as easy as texting": one link, one tap, no login (client brief). Steps kept to a minimum for a Provider around 60 (T 1:21:49). Approved Estimate → sent Invoice takes at most 3 taps, not counting Photos. (3 taps `[ASSUMPTION]`) Now that the Invoice is created automatically `[OPEN — OQ-63]`.
NFR18: Accessibility — no special accessibility features and no voice features (T 1:21:49; TN Q-89). Layouts usable at 200% browser zoom and with the phone's large-text setting; buttons and tap targets ≥ 48 px. Full WCAG compliance not required; only an enlarged text size (M30 D9). (large text: the UX consultant, T 1:23:00; 48 px and 200% zoom MVP Scope v1.1 Non-functional requirements)
NFR19: Data retention — Documents, Payments and Customers accessible for at least 2 years, including in Read-only mode; nothing deleted automatically in v1. (T 51:40; "at least" `[ASSUMPTION]`; OQ-12)
NFR20: Email — system emails (email confirmation, password reset, notifications to the Provider) are sent from the product's own verified domain. The MVP sends no emails to Customers. (MVP Scope v1.1 Non-functional requirements, Send an estimate) Was: emails with a Customer link handed to the email service within 1 minute of the tap, with the Provider's business name as sender name; bounces tracked (FR28) `[ASSUMPTION]`.
NFR21: Concurrency — if a record changed on another device since it was opened, saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (BA decision, 21 Dec 2026, as built; OQ-64 closed for NFR21; was: "This was changed elsewhere, reload", an assumption not listed in MVP Scope v1.1, open under OQ-64)
NFR22: Maintainability — architecture planned up front for the agreed scope so later features don't need a rewrite; v1 stays single-user; a product for bigger businesses would be separate and only after the 1,500-paying-user goal. (T 1:24:42, T 36:35; TN Q-84)
NFR23: Legal — legal and regulatory compliance is owned by the client's legal department; review topics are in the addendum. (T 57:09)
NFR24: Scalability — plan the load for at least 1,500 paying Providers in the first year after launch. (TN Q-84; load target `[ASSUMPTION]` (TN A-33)); not listed in MVP Scope v1.1 `[OPEN — OQ-64]`
NFR25: Abuse limits — nothing is blocked before the email is verified, only the FR1 banner is shown (BA decision, 21 Dec 2026; OQ-56 closed; was: only the FR1 rule applies, no Document sent before the email is verified); further sending limits are open. `[OQ-37]`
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
- **Delivery order (MVP Scope v1.1):** Account and Customers done; then My Items, Jobs (with Visits and Home), Estimates, Invoices, simulated payment and cash, Expenses and Profit, email notifications. Subscription, Admin, card payments and Calendar are Release 2 (MVP Scope v1.1 Postponed Functionality); the Release 2 order `[OPEN — OQ-65]`. Was (PRD §8.1, suggested): (1) walking skeleton for UJ-1, UJ-2 with the Trial treated as always on; (2) the thesis: Visits, Calendar, Profit overview; (3) getting paid online (UJ-4, UJ-5); (4) running the business: Subscription, Read-only mode, Admin, support contact.
- **Status machines (PRD §6.2, v9)** must be enforced server-side (MVP Scope v1.1 Estimate status, Invoice status, Job status; M20 5:43, 7:13):
  - Estimate: Pending → Approved (the Customer approves); Pending → Rejected (the Customer rejects); Rejected → Pending (Revise and Save); any → Canceled (the Job is canceled); Approved creates a Pending Invoice; Canceled → Pending when the Job is moved back to Active (E4S 4.8, 4.9, 4.11, 4.12; was: Draft and Not approved); "Approved estimate becomes Draft after it was edited by provider (TBD)" against "An Approved Estimate can't be edited": an Approved Estimate can't be edited or deleted (E4S 4.4, 4.8; OQ-45 closed on 1 Dec 2026). Sent is Release 2.
  - Invoice: created **Pending** (D4 slides 1, 6); Pending → Paid (the Customer pays on the Payment page, or the Provider taps Paid in cash); Pending → Rejected (the Customer rejects); Rejected → Pending (Revise and Save); Pending or Rejected → Canceled (the Job is canceled); Canceled → Pending (the Job is moved back to Active); a Pending Invoice can be deleted; Paid can't be edited, deleted or canceled (D4 slides 4–11; was: Draft, Paid, Canceled). No Sent, no Void; the flags Refunded, Partially refunded, Disputed and Possible duplicate payment are Release 2; no Overdue.
  - Job: Active on creation; → Completed by the system when the Invoice is Paid, with the payment date; Active → Canceled by the Provider, with the cancel date; Canceled → Active by the Provider. No manual Completed; a Completed Job can't be edited, deleted or canceled (BA decision, 24 Nov 2026).
  - Subscription (Trialing, Active, Past due, Expired): Release 2.
- **Permissions (PRD §6.3):** Customer acts only via a link, including paying on the simulated Payment page and rejecting an Invoice; the Provider marks an Invoice paid in cash; the system sets Paid after the Payment page. Release 2: Provider actions blocked in Read-only mode; refund/dispute flags from gateway events; Admin can block, unblock and find but never see Profit, Expenses or Private notes.
- **Data model constraints:** exactly one Provider per account; exactly one Estimate and one Invoice per Job (MVP Scope v1.1 Job card); Versions are immutable snapshots; per-Provider sequential numbering E-0001 / I-0001; single-user model with no teams (NFR22, addendum). [OQ-4]
- **Payment gateway (addendum, BR-20):** Release 2 (Stripe to be studied if time allows, M20 21:47, 22:08; MVP Scope v1.1 Postponed Functionality). The MVP's Payment page is simulated and can be replaced by Stripe later without changing the rest (MVP Scope v1.1 Customer pays the invoice). third-party, not PayPal; connected-accounts model (e.g. Stripe Connect) so each Provider has their own Payout account with gateway KYC and money never passes through the product; hosted checkout keeps PCI scope minimal; one checkout session per Invoice Version, reused; verify webhook signatures and process each event once. Provider pays gateway fees (BR-5); our fee per Payment is $0 (BR-4); no fee pass-through in v1 [OQ-25]. [NEEDS-ARCH]
- **Subscription billing:** Release 2 (MVP Scope v1.1 Postponed Functionality). It can run on the same gateway's subscription features; one plan, price and period unknown (BR-3) [OQ-6]. [NEEDS-ARCH]
- **Transactional email service** with a verified sending domain (SPF, DKIM, DMARC) for system emails to the Provider only (confirmation, reset, notifications) (MVP Scope v1.1 Non-functional requirements: Email delivery). [NEEDS-ARCH]
- **Private file storage** for logos with signed URLs (Photos and their EXIF stripping, NFR12, are out of the MVP). [NEEDS-ARCH]
- **Admin tool:** Release 2 (MVP Scope v1.1 Postponed Functionality). It is a separate internal desktop surface with its own sign-in and 2FA, plus an audit log. [NEEDS-ARCH]
- **Legal deliverables owned by the client's legal department (NFR23):** privacy policy and terms; auto-renewal notices and easy online cancellation; electronic-acceptance evidence (FR29 response record); sales tax on the subscription. Auto-renewal notices, online cancellation and sales tax on the subscription are Release 2 with the Subscription. Product stories should leave placeholders/links for these. There are no privacy policy or terms links in the MVP (BA decision, 21 Dec 2026; was: placeholder links on the sign-up and Customer pages, Story 1.1).
- **Business rules to encode:** BR-13 amount limits (quantity > 0, unit price ≥ $0, tax 0–100%, half-up rounding); at most 20 Line items per Document; at most 20 Expenses per Job; links work 7 days (MVP Scope v1.1 Estimate management and actions, Expenses on job, Non-functional requirements); BR-18 7-day grace period (Release 2); BR-19 only the Provider changes prices and Visit dates; BR-9 no partial payments; BR-11 no discounts.
- **Metrics instrumentation (PRD §9):** SM-1 to SM-8 and SM-C1 to SM-C5 need events (sign-up, first Estimate sent, Estimate response, Invoice paid and method, Profit overview opened, Subscription charges, emails per Customer per Job). [NEEDS-ARCH for analytics tooling] Pilot signals for the MVP (MVP Scope v1.1 The goal): time from sign-up to the first Estimate sent (aim: under 15 minutes); share of sent Estimates the Customer approves or rejects; share of completed Jobs with at least one Expense logged. The signals on card payments and on the weekly and monthly Profit `[OPEN — OQ-46]`.

### UX Design Requirements

**Design tokens and foundations (DESIGN.md)**

UX-DR1: Implement the colour token set from DESIGN.md (surfaces, ink, borders, primary + pressed + tint, success/warning/danger/neutral + tints, focus ring, scrim) as CSS custom properties. Light theme only; the dark theme is Release 2 (M12 D9; MVP Scope v1.1 Postponed Functionality; M20 17:42).
UX-DR2: Implement typography tokens with the system font stack: headline 28/700, title 22/700, body 18/400, body-strong 18/600, label 16/600, meta 16/400, button 18/600, amount-large 32/700, amount 18/600, with tabular numerals on amounts. Nothing below 16 px; sentence case; tokens authored in px and built to rem (16 px = 1 rem) so large-text and 200% zoom scale.
UX-DR3: Implement the spacing scale (4/8/12/16/24/32/48), margins (16 phone / 32 desktop), tap target 48 px, control height 56 px, row min height 64 px, tab bar 64 px, rail 96 px, content max 640 px; radii sm 6 / md 10 / lg 16 / full.
UX-DR4: Shared formatters: amounts $1,234.56, negatives with a true minus "−$45.00", dates MM/DD/YYYY (optional weekday prefix), times 12-hour "8:00 AM–12:00 PM", month headings by name; Document numbers always shown.
UX-DR5: Two-tone focus indicator on every focusable element (2 px white gap + 3 px ink ring, following the element's radius).

**Components (DESIGN.md › Components, EXPERIENCE.md › Component Patterns)**

UX-DR6: Buttons — primary (blue, 56 px, full width on phone, ≤ 1 per screen, except on the Estimate and Invoice forms, where **Choose items** and **Save** are both filled blue, as on the approved mockups (E4S 4.1; BA decision, 22 Dec 2026, as built)), secondary (2 px blue border), text button (48 px), danger (red border, only in confirm dialogs), disabled (sunken fill + a one-line reason below it in meta), blocked (normal look + lock icon; tap opens "Subscribe to continue"; Release 2 with Read-only mode). Buttons are at least 48 px (MVP Scope v1.1 Non-functional requirements). Every button has a pressed state: it changes colour while tapped (M05 00:18:44); no button or link has a "+" sign or a plus icon in its label, including the Add actions (BA decision, 30 Nov 2026).
UX-DR7: Navigation — bottom tab bar (< 1024 px) and a side bar (≥ 1024 px) with five labelled items: Home, Jobs, Add job (in the middle; label "Add job", BA decision, 24 Nov 2026), Customers, More; a Job can be created only from Add job; there is no Calendar tab (MVP Scope v1.1 App navigation; M20 1:57); the notification bell in the header comes with Story 6.7 (BA decision, 11 Dec 2026). Tabs appear as their screens are delivered. The Add job item is a blue pill button in the middle of the bar (BA decision, 24 Nov 2026). The active tab and the active sub-tab are highlighted (M05 00:19:04). Header with the title; one level down, "‹ <previous screen>" on the left, for example "‹ Home", "‹ Jobs", "‹ More" or "‹ Estimates"; on the tab screens the notification bell sits on the right (Story 6.7; BA decision, 21 Dec 2026; was: no notification bell, Story 1.6, 1 Dec 2026). No hamburger or drawer (M05 D1). Every surface at most two taps from a tab.
UX-DR8: More menu (P-17) — two groups: **Work** (Estimates & Invoices, My Items) and **Settings** (Company profile, Tax & Time zone, Account); each row shows a blue line icon, its name and › on the right, with no hint under the name; a row opens its screen with "‹ More" (Story 1.6, 1 Dec 2026). Estimates & Invoices is one screen with two tabs, Estimates and Invoices, statuses as labels on the cards (Story 4.13). The Lists group is gone; the Profit overview and Payments log are out of the MVP. Get paid by card and Subscription are Release 2.
UX-DR9: Sticky action bar — pinned bottom bar with at most one primary and one secondary; other actions behind a "More actions" bottom sheet whose items depend on status.
UX-DR10: List row and Job row layouts (64 px min; name in body-strong, meta line, chevron on the right). The Job row shows the Job description, the Customer, the address, the visit date and, on its own line, the purpose of that Visit, with no Estimate or Invoice status and no three-dot button; Completed rows show a green "Paid MM/DD/YYYY" and Canceled rows a red "Canceled MM/DD/YYYY" instead of the visit (Story 3.7; BA decision, 24 Nov 2026) (FR24; MVP Scope v1.1 Job list view, Postponed Functionality). The Payments log row (refunds in ink with "−" and the word "Refund", never red) is out of the MVP.
UX-DR11: Status chip — word + one of five colour families, per the mapping table: Estimate Pending (grey) / Approved (green) / Rejected (amber) / Canceled (red) (E4S); Invoice Pending (grey) / Rejected (amber) / Paid (green) / Canceled (red) (D4 slides 6–11); Job Active / Completed / Canceled (MVP Scope v1.1 Estimate status, Invoice status, Job status). Active is light blue (Info family), Completed green, Canceled red (BA decision, 24 Nov 2026); The Version marker "Not delivered" is removed (no emailing); the Paid-Invoice flags are Release 2; the "Expected" label is removed (FR58). Payment method shown as meta text, not a chip: "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" under Total (FR48; OQ-51 closed on 2026-12-07; BA decision, 21 Dec 2026; was: how the cash method is shown was open under OQ-51).
UX-DR12: **Out of the MVP** (not in MVP Scope v1.1). Attention card ("Needs you") on Jobs home — one per actionable FR56 event, newest first, 4 px left edge in the event's family colour, one sentence and one text button (Schedule the work / Revise / Fix email / Open / Fix). Disappears once acted on or opened; section hidden when empty.
UX-DR13: Banners — info, warning, danger, neutral variants; one sentence and one or two actions, blue text links one under the other (DESIGN.md Banner actions, BA decision, 2 Dec 2026); not dismissible while the problem lasts (email not verified, couldn't save) (BA decision, 22 Dec 2026; was: one sentence + at most one button; also an older Version, which the MVP doesn't have: one link always shows the latest version, OQ-48 closed). A Canceled Job has no banner: its red Canceled chip shows the status (BA decision, 24 Nov 2026). Trial countdown, payment failed, Payout restricted and Read-only are Release 2.
UX-DR14: Toast — a white card with a soft shadow, full width, the text in bold at the left and in the middle of the card from top to bottom, a 24 px icon on the first line, above the action bar, 6 s, never carries an action, announced politely to screen readers; the same toast everywhere in the app. The icon: a green check when the action is done, a blue "i" when it wasn't done because something changed on another device, an amber "!" when there is no signal (DESIGN.md Toast; Toast design_For approval_2026.12.23.pdf, Toasts_All with recommendations_2026.12.23.pdf; BA decision, 23 Dec 2026; was: a green check icon before the text, left out where it doesn't fit; E4S 4.2, 4.6; BA decision, 22 Dec 2026, as built; before: dark ink block, 18 px white text; the white card only for the Estimate toasts "Saved to My Items." and "Link copied.", the app-wide toast not changed yet).
UX-DR15: Confirm dialog — title + one sentence + two verb buttons; used only for irreversible or Customer-visible actions. For destructive actions (delete, cancel) the two buttons are stacked, full width: the keep button on top (filled blue, in focus, for example "Keep item", "Keep estimate", "Keep invoice") and the action below it (white, red text and red border, for example "Delete") (D4 slide 4; BA decision, 7 Dec 2026; was: side by side, MI19 2.4 §5). Other confirmations: action on top, "Not yet" below.
UX-DR16: Removed from the MVP: Documents aren't emailed. Replaced by **Generate link** and **Copy link** on the Document (MVP Scope v1.1 Send an estimate, Send an invoice). **Generate link** makes a link that works for 7 days; then "The link works until MM/DD/YYYY." and **Copy link** show, and Copy link shows the toast "Link copied." (E4S 4.6; client meeting #4, 4 Dec 2026; BA decision, 21 Dec 2026, as built; was: the control and the "link copied" message open under OQ-62). Was: Send confirmation sheet on every Send and Resend: "Send estimate E-0001?" / "Send again?", recipient email in body-strong, Total in amount-large, Send + Not yet.
UX-DR17: Bottom sheet — add and edit forms are bottom sheets and lists are full screens (the team rule; BA decision, 25 Nov 2026; was: for forms of ≤ 4 fields), including the Customer form; the Estimate form (P-11) and the Invoice form (P-12) are full screens, and their pickers (Item picker, the New item form, Choose job) are bottom sheets over them (E4S 4.1; Story 5.2); on a computer the Invoice form, like the Estimate form, is one column in the middle, with no live preview (BA decision, 21 Dec 2026, as built; was: the Invoice editor is a bottom sheet, and how it looks on a computer is designed with Epic 5); New job is a bottom sheet; never stacked: the New visit and Edit visit sheets opened from New job replace the content of the same sheet, as the Item picker does, and after Save the New job form comes back with everything kept (BA decision, 25 Nov 2026); becomes a centred dialog on desktop; sheets and dialogs trap and return focus.
UX-DR18: Customer picker — the Choose customer screen, a full-screen list with search (BA decision, 25 Nov 2026); used on Add job (MVP Scope v1.1 Job card; M20 1:57); **Add customer** pinned at the bottom opens the existing Customer form (P-10), titled "New customer", and the new Customer is saved to Customers at once and chosen on the Job (Story 3.2; BA decision, 24 Nov 2026). When the search finds no one: "No one called 'Lin'." with no button; **Add customer** stays at the bottom and always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer", which filled in the Name with the search text); a phone that already belongs to another Customer shows a warning with **Choose {name}** and **Save anyway** (BA decision, 25 Nov 2026). When all the Provider's Customers are archived: "All your customers are archived.", as on P-09. When the chosen Customer is deleted meanwhile, **Save** on P-28 opens this screen again with the warning banner "This customer is no longer available. Choose another one." over the search field (Story 3.2; BA decision, 17 Dec 2026). After **Save** in the Customer form, P-28 opens with the new Customer chosen and no "Saved." message (BA decision, 25 Nov 2026). There is no "added by hand" Customer and no "Save to Customers" option. Was: first row "New customer" opens P-10 and returns with that Customer picked; prefilled when started from a Customer card or Job.
UX-DR19: Removed (FR19 removed; MVP Scope v1.1 Job actions). Was: "Add to open job?" sheet — Add to this job / Start a new job; silent new Job titled "{Customer name} – {date}" when no match.
UX-DR20: Item row and item picker (E4S 4.2) — on the Estimate form each Line item looks like a My Items row: the round S / M badge, the name in bold with the unit price under it and the tax label (Taxable: green text on a light green fill; Not taxable: grey text on a light grey fill; no outline; BA decision, 9 Dec 2026) under the price; a − / + stepper on the right (− inactive at 1) and a ✕ in the top-right corner above the stepper that removes the row; no row editor, no swipe, no price edit. **Choose items** opens the Item picker as a bottom sheet titled "Choose items": search, a full-width **Add new item** button under it (always shown), My Items A–Z with a square checkbox on each row (a ticked row is light blue with a blue border); **Cancel** and **Save** at the bottom, Save inactive until an item is ticked; Cancel, ✕ or a tap outside the sheet closes it with no "Discard changes?" (BA decision, 20 Dec 2026); ticked items are added in the order tapped. Add new item opens the My Items form as a bottom sheet with **Save to My Items** ticked, on its own light blue card with a bold label, ticked or not; after saving with it ticked, the toast "Saved to My Items.". At most 20 Line items: then Choose items is inactive with "An estimate can have up to 20 items.", and the picker shows the same "An estimate can have up to 20 items." (MVP Scope v1.1 Estimate management and actions; BA decision, 10 Dec 2026; was: "You can add N more items.").
UX-DR21: Tax line — the tax name and rate from Settings, for example "Sales tax (8.25%)", above Total; it can't be changed on the Document, only in More → Tax & Time zone. There's no switch on a Line item row: a Line item is taxed when its item is Taxable. With no Taxable item there's no tax line. A Document with a Taxable item can't be saved while the rate in Settings isn't set up or is 0%: on **Save** the pop-up "Set up tax rate" with **Go to Settings** shows (E4S 4.3; BA decision, 21 Dec 2026, as built; OQ-47 closed; was: one line "Sales tax 8.25% · Change"; a sheet with the tax name and rate for this Document only, pre-filled from P-23; a taxable / not taxable switch on each Line item row, TAX-2, TAX-4; the Document can't be saved without a tax rate, with a prompt to fill in the tax form, open under OQ-47).
UX-DR22: Totals block — subtle panel with subtotal and tax (name and %) in body, regular; the word Total 18 px bold and the Total amount 22 px bold (title); under Total "Approved", "Paid" or "Paid in cash" with the date, regular, green; recalculated live (Job screen_Profit block_2026.12.18.pdf; BA decision, 18 Dec 2026; was: Total in amount-large, "Approved on" and the date in bold).
UX-DR23: **Out of the MVP** (MVP Scope v1.1 Invoice card). Photo slots — Before and After 120 px dashed slots, "Add more" 3-column grid with "n of 10" counter, Take photo (camera capture) and Choose from phone; progress ring; "Didn't upload" + Try again; Replace/Remove when filled; uploads continue while editing; "Photo no longer available" placeholder.
UX-DR24: Status timeline and Version view on P-14 are out of the MVP scope (BA decision, 22 Dec 2026, per the team's answer; was: events with dates and rejection comments; each "Version n sent" opens that Version read-only with a neutral banner "Version 1 · sent … · read only" and no actions; without a Sent status, the timeline wording open under OQ-48).
UX-DR25: Quoted comment — amber block "Linda asked:" + plain-text comment, pinned in the Estimate editor when revising and on P-14.
UX-DR26: Removed (BA decision, 7 Dec 2026): the Estimate vs Invoice comparison.
UX-DR27: Profit figure — rows Invoice (before tax) and Expenses (MVP Scope v1.1 Job profit); result line: green "Profit" or red "Loss −$x" with word and minus, the word and the amount 22 px bold (title), the same size for Profit and Loss; under the card, as a caption, a lock icon and "Only you see the profit." (BA decision, 18 Dec 2026; was: the last row of the card); with no Invoice, no numbers, only "The profit shows once this job has an invoice."; a Canceled Job shows only "Profit isn't counted for a canceled job." (Stories 6.4, 6.5; client remark, 10 Dec 2026; BA decision, 11 Dec 2026; was: from the Estimate while there is no Invoice, 4 Dec 2026).
UX-DR28: Document header for Customer pages and Provider preview — logo (≤ 56 px) or 48 px initials monogram, business name, all phones (tap-to-call links on Customer pages only; plain text in the Provider preview), address, email if set (M05 D3), divider, Document title and number, "Created …" (+ "Due on receipt" on Invoices; D4 slides 6, 7), Customer block with the Customer's name, address and phone (MVP Scope v1.1 Estimate card, Invoice card). The Customer's email, and the Provider logo and email in the header `[OPEN — OQ-57]`.
UX-DR29: Customer action buttons — Approve and "Pay $150.00" as primary with amount; Reject as secondary. **Approve** opens the pop-up "Approve this estimate?" with **Yes, approve** and **Not yet**; **Reject** opens a bottom sheet "What would you like changed?" with a required comment and **Send** (E4S 4.8, 4.9; BA decision, 21 Dec 2026, as built; was: "Yes, approve" and "Send to Frank" replace the first tap in place); "Pay $150.00" opens the Payment page with Pay and Cancel (MVP Scope v1.1 Customer pays the invoice); on the Invoice page **Reject** (outlined) sits next to **Pay** (D4 slides 6–8).
UX-DR30: **Out of the MVP** (not in MVP Scope v1.1; every Invoice link has "Pay $150.00"). "Pay directly" box — subtle panel "Pay {business} directly", large tappable phone, Call secondary button.
UX-DR31: Support footer — "Problem with this document? Contact support@{product domain}." on every Customer page and email; the only place the product appears. Release 2, with the Admin tool: in the MVP Customer pages have no support footer (BA decision, 21 Dec 2026, as built; closes OQ-54, option b).
UX-DR32: **Release 2** (month calendar postponed, MVP Scope v1.1 Postponed Functionality). Calendar month and day — 7-column grid, cells ≥ 48 px, 8 px blue dot on busy days, today outlined, selected day tinted; Visit cards with time window in body-strong; past (Completed/Canceled Job) cards on subtle fill with ink-secondary text.
UX-DR33: Job status — the status chip on the Job card shows Active, Completed or Canceled; there is no status control: the Provider cancels an Active Job with **Cancel job** in the **…** menu, confirmed with "Cancel this job?" / "Its estimate and invoice will be canceled too." and **Keep job** / **Cancel job**, and moves a Canceled Job back with **Move to Active**, without a confirmation; Completed is set when the Invoice is Paid (MVP Scope v1.1 Job status; M20 5:43; Stories 3.5, 3.6; BA decision, 24 Nov 2026). Was: secondary-style button "Status: [chip] ›" opening a sheet of five radio rows.
UX-DR34: In-app notifications (Story 6.7). Notification card — one sentence with name, number, amount, the Job title and the time; for a rejection the start of the comment; only new notifications are listed and a card can't be tapped; **See all estimates & invoices** is pinned above the bottom menu (Notifications mockups approved by the client, 15 Dec 2026; was: a Could `[OPEN — OQ-59]`, unread rows bold, a tap opens the Document).
UX-DR35: **Release 2** (MVP Scope v1.1 Postponed Functionality). "Subscribe to continue" sheet — copy "Your work is safe and your customers' links still work." with Subscribe (opens P-25) and Not now.
UX-DR36: Overlap warning — inline warning banner under the Visit time fields when another Visit that day, the day before or the next day (on any Job) overlaps the chosen time, for example "You have another visit 10:00 AM–12:00 PM that day.", with "the day before" or "the next day" for the other days (BA decision, 21 Dec 2026, as built); doesn't block saving (BA decision, 24 Nov 2026).

**States and behaviour (EXPERIENCE.md › State Patterns)**

UX-DR37: Loading — nothing for the first 300 ms, then a content-shaped skeleton (no shimmer with reduced motion); working buttons show a spinner and stay disabled (prevents double send or pay).
UX-DR38: Save failure, autosave and concurrency — failed save keeps input with the danger banner and Try again; the Estimate and Invoice forms don't autosave: Save saves them, and Cancel or Back after a change asks the unsaved changes question as in My Items (E4S 4.1; Story 5.7; BA decision, 22 Dec 2026; was: Invoice drafts autosave every few seconds and on leave with "Saved"/"Saving…" in the header until Epic 5 aligns them); "changed on another device" banner with Reload; expired session returns to P-01 with "Please sign in again. Your drafts are saved." and back to the same screen. A failed delete, whatever is deleted, keeps the item and shows "Couldn't delete. Check your signal and try again." with **Try again** (BA decision, 21 Dec 2026).
UX-DR39: Empty, loading, error and success states for every Provider surface P-01 to P-28 (22 Dec 2026; was: P-01 to P-26) exactly as listed in the EXPERIENCE.md state table (e.g. Jobs with no active Jobs "No active jobs yet." / "Tap Add job to create one."; Home is now the first screen, and its first-run and empty texts are in Story 3.8). Every tab and sub-tab has its own empty state, e.g. Active, Completed and Canceled on Jobs (M05 00:15:36; M20 5:24–5:40; texts in Story 3.7).
UX-DR40: Job detail actions by state — the Job screen has no sticky action bar: **Add estimate**, **Add invoice** and **Add expense** are inside their parts, and the **…** menu holds **Edit**, **Delete job** (only when the Estimate is Pending and the Invoice is Pending, or they are missing), **Cancel job** and **Back to job** for an Active Job, **Move to Active** and **Back to job** for a Canceled Job, and nothing for a Completed Job, which has no **…** (Stories 3.4–3.6; BA decision, 24 Nov 2026; MVP Scope v1.1 Job actions, Job status, Invoice status). Was: sticky bar primary/secondary per the EXPERIENCE.md table, with Cancel job and Mark as paid in cash added. An Approved Estimate can't be edited, a Pending Estimate with a link is edited directly, and no Invoice is added directly while the Estimate is Pending or Rejected (E4S 4.4, 4.5, 4.8; closes OQ-45, OQ-48 and OQ-60 for Estimates).
UX-DR41: Estimate screen actions by status (E4S 4.6) — the screen looks like the Customer's page with the status label on top and the Job title under the number; Pending: **Edit** in the header and **Generate link**, then "The link works until MM/DD/YYYY." and **Copy link**; Approved: no buttons, an "Approved MM/DD/YYYY" row under Total (BA decision, 18 Dec 2026; was "Approved on"); Rejected: the Customer's comment on top and **Revise**; Canceled: no buttons. No Preview. Invoice screen (D4 slides 2, 6–11): Pending: **Edit** in the header, **Paid in cash** under Total and **Generate link**, then "The link works until MM/DD/YYYY." and **Copy link**; Rejected: the Customer's comment on top and **Revise**; Paid: a "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" row, no buttons; Canceled: no buttons (Stories 5.3, 5.10, 5.11, 8.9).
UX-DR42: Link states (E4S 4.6) — Generate link; the link works 7 days ("The link works until MM/DD/YYYY."); Copy link with the toast "Link copied."; after 7 days Generate link again. Removed: Sending…, accepted toast, refused "Couldn't send", bounce card, the "Send anyway / Set up card payments" note and the below-gateway-minimum line (no emailing; Release 2).
UX-DR43: Customer page states for the Estimate page (E4S 4.7–4.9) — normal with **Reject** and **Approve**; loading; the Approve pop-up ("Approve this estimate?", the number, business name and total, **Yes, approve** / **Not yet**); the Reject sheet ("What would you like changed?", required, up to 1,000 characters, **Send**); "You approved this estimate on MM/DD/YYYY." and "You rejected this estimate on MM/DD/YYYY." with no buttons; "This estimate was just updated." with **Refresh**; "This link has expired." (a Pending Estimate after 7 days from Generate link, a deleted Pending Estimate, or a Job moved back to Active until Generate link); answers are always shown, with no 7-day limit; "This estimate was canceled." while the Job is Canceled; "Couldn't load." with **Try again**. No phone on the expired and canceled pages (BA decision, 7 Dec 2026). Invoice page (Story 5.9): normal with **Reject** and **Pay {total}**; the Reject sheet as for the Estimate; "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") and "You rejected this invoice on MM/DD/YYYY." with no buttons; "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**; "This link has expired."; "This invoice was canceled." while the Job is Canceled (D4 slides 4–9, 11).
UX-DR44: **Release 2** (MVP Scope v1.1 Postponed Functionality). Trial, Subscription and Read-only presentation — nothing on days 1–10; info banner from day 11; P-25 states for Active, Active-canceled ("Keep my subscription"), Past due warning banner on every screen, Expired neutral banner with blocked buttons, "Welcome back" toast on return.
UX-DR45: Microcopy and UI words — the voice and tone rules and the Glossary → on-screen word mapping (Item, My Items, link, Home, Add job, "Notes" with "Only you see these notes.", etc.; Get paid by card is Release 2); Customer pages speak in the Provider business's voice.

**Interaction, accessibility and responsive**

UX-DR46: Interaction primitives — tap is the only required gesture; pull-to-refresh only as an extra with a visible refresh; decimal keypad with "$" for amounts, phone keypad for phones; the app's own date and time dialogs, the same on every phone and in any region: "Select date", a US calendar (Sunday first) where, for a Visit, only today or a later date can be chosen and past days are inactive (BA decision, 24 Nov 2026), and "Select time" with three wheels, Hour, Minute and AM/PM, each with **Cancel** and **OK**; the fields always show MM/DD/YYYY and the 12-hour time (BA decision, 25 Nov 2026; BUG-014; BA decision, 21 Dec 2026, as built; was: native date pickers and the phone's time picker, which look the way the phone is set up; before that, quick picks Morning 8–12, Afternoon 12–4, All day 8–5, Custom); phone numbers tap to call, and Addresses and emails are plain text (BA decision, 17 Dec 2026; was: Addresses open maps); Back never loses typed data. Banned: hamburger, icon-only buttons (except Back and the three-dot button on My Items rows, with accessible names; MI19 2.4 §2.1), swipe-only actions, carousels, charts in Profit & payments, nagging badges, pop-ups on open, auto tours.
UX-DR47: Accessibility floor — 18 px body, works at 200% zoom and large text without truncation or horizontal scroll; 48 × 48 px targets with 8 px gaps; visible labels above every field; required fields marked with an asterisk (*), no "(optional)" labels (M05 D4); every password field has a show/hide toggle (M05 D6); errors in words + icon + colour with focus on the first error; text over a field's length limit isn't cut off while typing: on **Save**, "This is too long. Please shorten it." shows under the field and nothing is saved, for every field with a limit, the same rule as everywhere in the app since bug #197 (BA decision, 25 Nov 2026); semantic HTML; logical focus order; motion ≤ 200 ms and none with reduced motion; no time limits.
UX-DR48: Responsive layouts — phone 360–599 single column; tablet 600–1023 same, centred max 640; desktop ≥ 1024 nav rail, P-11 is the same single column in the middle (E4S), P-12 is a bottom sheet (a centred dialog on a computer) and whether the live Customer preview stays beside it is designed with Epic 5 (was: P-11/P-12 form + live Customer preview), sheets; the Job screen layout on desktop is left to the developers (BA decision, 24 Nov 2026), sheets as centred dialogs; Customer pages single column max 640 at any width and working inside messaging and email apps (MVP Scope v1.1 Non-functional requirements).
UX-DR49: Customer page above-the-fold rule — on a 360 px phone, Document header, Total and the main button are visible together without scrolling for up to 3 Line items; longer Documents keep the main button in the sticky bar.
UX-DR50: Not in the MVP: there's no "Add to Home Screen" hint and no push; the app can still be installed from the browser (BA decision, 21 Dec 2026, as built; OQ-61 closed; was: PWA hint, only if a PWA ships, shown once after the first sent Estimate; push offered only after install; the trigger and push open under OQ-61).

### FR Coverage Map

FR1: Epic 1 - Sign up, verify email, sign in, reset password, change password
FR2: Epic 1 - Minimal onboarding: business name and phone
FR3: Epic 1 - Company profile, Tax settings, time zone
FR4: Epic 1 - Company profile on Documents (rendered by Epics 4 and 5)
FR5: Release 2 (Epic 9) - 14-day Trial and countdown `[OPEN — OQ-55]`
FR6: Release 2 (Epic 9) - Subscribe to the single plan
FR7: Release 2 (Epic 9) - Cancel the Subscription in ≤ 3 taps
FR8: Release 2 (Epic 9) - Failed renewal and 7-day grace period
FR9: Release 2 (Epic 9) - Read-only mode and "Subscribe to continue"
FR10: Release 2 (Epic 9) - Restore access on subscribing
FR11: Epic 2 - Create and edit a Customer card
FR12: Epic 2 - List and search Customers
FR13: Epic 2 - Private notes never customer-facing (re-verified in Epics 4 and 5)
FR14: Removed
FR15: Epic 2 - Delete or archive a Customer; archived Customers on a separate screen, opened by **Archived (N)**
FR16: Epic 2 - Manage My Items (Catalog items)
FR17: Epic 2 - Select items or add a new item while writing a Document (Item picker used by Epics 4 and 5)
FR18: Epic 3 - Add job: create and edit a Job (Stories 3.1, 3.2, 3.4, 3.6)
FR19: Removed
FR20: Epic 3 - Job status: Active, Canceled by hand, moved back to Active (Story 3.5)
FR21: Epic 8 - Job completes when the Invoice is Paid (Payment page or cash)
FR22: Epic 3 - Visits on a Job (Story 3.3, was 7.1)
FR23: Epic 3 - Job screen (Story 3.4)
FR24: Epic 3 - Job list with tabs, groups and search (Story 3.7)
FR25: Epic 3 - Delete a Job (Story 3.6)
FR26: Epic 4 - Estimate form from a Job or from the Estimates list (Stories 4.1, 4.14)
FR27: Epic 4 - Line items, tax and totals (Stories 4.2, 4.3)
FR28: Epic 4 - Generate and copy an Estimate link (Story 4.6)
FR29: Epic 4 - One link with the latest version (Stories 4.6, 4.7)
FR30: Epic 4 - Customer views an Estimate (Story 4.7)
FR31: Epic 4 - Customer approves or rejects (Stories 4.8, 4.9)
FR32: Epic 4 - Provider told about the response by email (Story 4.10)
FR33: Not needed (no Sent status; 1 Dec 2026)
FR34: Epic 4 - Revise a Rejected Estimate (Story 4.11)
FR35: Epic 4 - Estimate canceled with its Job (Story 4.12; Job cancel in Epic 3)
FR36: Epic 4 - Estimates tab of Estimates & Invoices in More (Stories 4.13, 4.14)
FR37: Epic 5 - Pending Invoice created automatically on approval
FR38: Epic 5 - Invoice created directly in a Job
FR39: Out of the MVP
FR40: Epic 4 - Estimate numbers E-0001; Epic 5 - Invoice numbers I-0001 and "Due on receipt"
FR41: Epic 5 - Generate and copy an Invoice link; Pay button
FR42: Epic 5 - Edit, reject and Revise an Invoice; one link always shows the latest version (Stories 5.7, 5.10, 5.11; OQ-48 closed on 2026-12-07; BA decision, 22 Dec 2026; was: open under OQ-48)
FR43: Epic 3/5 - Invoice canceled with the Job
FR44: Epic 5 - Tax on Invoices
FR45: Epic 5 - Invoices tab of Estimates & Invoices (Story 5.5)
FR46: Epic 5 - Paid Invoices are locked
FR47: Epic 8 - Simulated Payment page
FR48: Epic 8 - Paid status
FR49: Release 2 (Epic 8)
FR50: Release 2 (Epic 8)
FR51: Epic 8 - Mark an Invoice as paid in cash (Story 8.9)
FR52: Removed; a cash mark can't be undone (OQ-51 closed on 2026-12-07)
FR53: Release 2 (Epic 8)
FR54: Release 2 (Epic 8)
FR55: Out of the MVP (Story 8.8)
FR56: Epic 6 - email and in-app notification when the Customer approves or rejects an Estimate, rejects an Invoice or pays it (Stories 6.6, 6.7); renewal failure trigger Release 2 (Epic 9)
FR57: Epic 6 - Expenses (Stories 6.1–6.3)
FR58: Epic 6 - Job Profit (Stories 6.4, 6.5)
FR59: Out of the MVP (Story 6.8)
FR60: Release 2 (Epic 7)
FR61: Release 2 (Epic 7)
FR62: Release 2 (Epic 7); a Visit on Home opens its Job (Story 3.8)
FR63: Release 2 (Epic 10)
FR64: Release 2 (Epic 10)
FR65: Release 2 - Support contact on Customer links (BA decision, 21 Dec 2026; closes OQ-54; was: Epic 4)
FR66: Epic 3 - Home with upcoming Visits (Story 3.8)
FR67: Epic 3 - Home: Paid invoices total this month (out of the MVP; was: Could, Story 3.8)
FR68: Epic 1 - Navigation (Story 1.6)

**UX Design Requirements:**
- Epic 1: UX-DR1–DR9, DR13–DR17, DR37–DR39 (shared states), DR45–DR48
- Epic 2: UX-DR10 (list rows), DR18, DR20 (item picker)
- Epic 3: UX-DR10 (Job row), DR11, DR18 (Customer picker on Add job), DR33, DR36, DR40
- Epic 4: UX-DR20–DR22, DR24, DR25, DR28, DR29, DR31, DR41–DR43, DR49
- Epic 5: UX-DR41–DR43 (Invoice states)
- Epic 6: UX-DR27, DR34 (in-app notifications, Story 6.7; in the MVP since 11 Dec 2026; BA decision, 21 Dec 2026; was: a Could)
- Epic 8: DR29 (Pay button), DR43 (Payment page states)
- Out of the MVP: UX-DR12, DR16 (removed), DR19 (removed), DR23, DR30; DR26 removed
- Release 2: UX-DR6 (blocked button), DR32 (Epic 7), DR35, DR44 (Epic 9); Epic 10 Admin surfaces A-01 to A-03 in DESIGN.md's visual language
- Not in the MVP: UX-DR50 (the install hint and push; OQ-61 closed, BA decision, 21 Dec 2026)

**NFRs** are cross-cutting and land as acceptance criteria in the stories that touch them (e.g. NFR9 in Epic 4 Customer link stories, NFR21 in every edit story). NFR10 is Release 2 with real card payments; NFR4, NFR12 and NFR14 are out of the MVP with Photos.

## Epic List

Delivery follows MVP Scope v1.1 (agreed with the client on 20 Nov 2026). Epics 1–6 and Epic 8 are the MVP; Epic 7 (Calendar), Epics 9–10 and the stories marked Release 2 are Release 2 (MVP Scope v1.1 Postponed Functionality). Stories marked Out of the MVP are not in MVP Scope v1.1; their text is kept. Each epic builds only on earlier epics. Was (PRD §8.1): Epics 1–6 the walking skeleton (UJ-1, UJ-2; the Trial treated as always on), Epic 7 the thesis (UJ-3, UJ-6), Epic 8 getting paid online (UJ-4, UJ-5), Epics 9–10 running the business (UJ-7).

```
1 → 2 → 3 → 4 → 5 → 6
                  5 → 8
Release 2:  5 → 7 (Calendar)   1 → 9   4 → 10
```

### Epic 1: Account, onboarding and Company profile
A Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings and time zone, inside an app shell with the five-item navigation (Home, Jobs, Add job, Customers, More) and the DESIGN.md visual system. Story 1 sets up the project skeleton `[NEEDS-ARCH]`.
**FRs covered:** FR1, FR2, FR3, FR4, FR68

### Epic 2: Customers and My Items
A Provider can keep every Customer (email, phones, Addresses, On-site contact, private notes), find them quickly, archive or delete them, and build their own price list while working.
**FRs covered:** FR11, FR12, FR13, FR15, FR16, FR17

### Epic 3: Jobs: one place for each piece of work
A Provider can create a Job with Add job, choose or add its Customer, schedule one to five Visits, see the Customer, Visits, Estimate, Invoice, Expenses and Profit on one Job screen, cancel a Job or move it back to Active, edit or delete it, find Jobs in Active / Completed / Canceled tabs grouped by the next Visit, and see upcoming Visits on Home (MVP Scope v1.1 Home, Jobs; M20 1:57, 5:24–5:43; Jobs stories, 24 Nov 2026).
**FRs covered:** FR18, FR20, FR22, FR23 (Job detail screen), FR24, FR25, FR66, FR67 (out of the MVP)

### Epic 4: Estimates the Customer approves from a link
A Provider builds an Estimate for a Job or from the Estimates list, shares it with one link and gets the Customer's approval or rejection with a comment, with no sign-in for the Customer; then revises it with the same link, with the Provider notified by email (MVP Scope v1.1 Estimates; M20 6:12–7:13; E4S, 1 Dec 2026).
**FRs covered:** FR26, FR27, FR28, FR29, FR30, FR31, FR32, FR34, FR35, FR36, FR40 (Estimate numbers); FR65 (support footer) moved to Release 2 (BA decision, 21 Dec 2026); FR56 (email on approve/reject) moved to Epic 6

### Epic 5: Invoices
A Provider gets a Pending Invoice automatically when the Estimate is approved, adds one in a Job without an Estimate or from the Invoices tab, and shares it by link; the Customer pays or rejects it; a Paid Invoice is locked (D4; MVP Scope v1.1 Invoices; M20 7:13).
**FRs covered:** FR37, FR38, FR40 (Invoice numbers), FR41, FR43, FR44, FR46

### Epic 6: Expenses, Job Profit and notifications
A Provider can log what a Job cost and see its Profit, the product's reason to exist, and gets an email and an in-app notification when a Customer answers or pays. The this-week and this-month overview is out of the MVP (MVP Scope v1.1 Expenses on job, Job profit, Email notifications, In-app notifications; Epic 6 stories, 11 Dec 2026).
**FRs covered:** FR56, FR57, FR58; Out of the MVP: FR59

### Epic 7: Calendar — Release 2
**Release 2 (MVP Scope v1.1 Postponed Functionality: month calendar; M20 19:39–21:24).** A Provider can see Visits on a simple month and day calendar that opens the Job. Visits on a Job moved to Epic 3 (Story 3.3), and upcoming Visits are shown on Home (Story 3.8).
**FRs covered:** FR60, FR61, FR62 (Release 2)

### Epic 8: Getting paid (simulated)
The Customer pays from the Invoice link on a simulated Payment page, or the Provider marks a cash payment; the Invoice turns Paid, the Job Completed, and the Provider gets an email. Real card payments, Payout account, refunds and duplicates are Release 2 (MVP Scope v1.1 Getting paid (simulated), Postponed Functionality; M20 9:17–11:19).
**FRs covered:** FR21, FR47, FR48, FR51 (FR56, email on paid, moved to Epic 6); Release 2: FR49, FR50, FR53, FR54; Out of the MVP: FR55

### Epic 9: Trial, Subscription and Read-only mode — Release 2
**Release 2 (MVP Scope v1.1 Postponed Functionality).** A Provider gets a 14-day Trial, can subscribe, cancel or fix a failed renewal, and in Read-only mode still sees everything while Customer links keep working.
**FRs covered:** FR5, FR6, FR7, FR8, FR9, FR10, FR56 (renewal failure trigger)

### Epic 10: Admin: complaints and account blocking — Release 2
**Release 2 (MVP Scope v1.1 Postponed Functionality).** The client's support staff can sign in with two-factor authentication, find a Provider, and block or unblock them with a reason recorded in an audit log, which makes the support contact on Customer pages actionable.
**FRs covered:** FR63, FR64

## Epic 1: Account, onboarding and Company profile

A Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings and time zone, inside an app shell with the five-item navigation (Home, Jobs, Add job, Customers, More) and the DESIGN.md visual system. Story 1 sets up the project skeleton `[NEEDS-ARCH]`.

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
**And** only the light theme exists; the dark theme is Release 2 (M12 D9; MVP Scope v1.1 Postponed Functionality; M20 17:42)

**Given** shared formatting helpers
**When** they format 1234.5, −45, 2026-11-06 and 08:00–12:00
**Then** they return "$1,234.50", "−$45.00" (true minus sign), "11/06/2026" and "8:00 AM–12:00 PM" (UX-DR4, NFR6; OQ-17)
**And** unit tests cover these helpers

**Given** the UI copy
**When** any text is shown
**Then** it is English (US) only (NFR5, T 1:26:50)

**Given** production hosting
**When** it is set up
**Then** uptime monitoring targets 99.5% monthly for Provider screens and Customer links, with maintenance only 1–5 AM US Eastern (NFR15, team decision; `[OPEN — OQ-64]`)
**And** the back end returns business error codes and the front end maps them to message texts, so no message reveals system details (NFR26, M30 D6)
**And** the hosting and data design are sized for at least 1,500 paying Providers in the first year (NFR24, TN Q-84; load target `[ASSUMPTION]` (TN A-33))
**And** the data model is single-user (one Provider per account) and planned for the full agreed scope, so later epics extend it without a rewrite (NFR22; T 1:24:42, T 36:35; TN Q-84)
**And** the sign-up and Customer pages have no links to a privacy policy or terms: they aren't in the MVP (BA decision, 21 Dec 2026, as built; was: placeholder links for the privacy policy and terms supplied by the client's legal department, NFR23, T 57:09; addendum)

### Story 1.2: Sign up with email and password

As a Provider,
I want to create an account with my email and a password on my phone,
So that I can start using the app right away.

**Acceptance Criteria:**

**Given** I am on P-01 Sign up
**When** I enter a valid email, a password of at least 8 characters, with at least one capital letter and one digit, and the same password again in **Confirm password**, and tap **Create account**
**Then** my account is created, a verification email is sent, and I am signed in (FR1; M30 D2, D12; M12 D1)
**And** the account stores exactly one Provider (Glossary "Provider", T 36:35)
**And** my sign-up time is stored as the Trial start; the Trial is treated as always on until Epic 9 (FR5, PRD §8.1 `[ASSUMPTION]`); Epic 9 is Release 2, so whether the Trial start is still stored `[OPEN — OQ-55]`
**And** my time zone is detected from the phone settings and stored, as in Story 1.8 (FR3; M05 slide 10)

**Given** the password and **Confirm password** entries differ
**When** I tap **Create account**
**Then** no account is created and "Passwords don't match." is shown under **Confirm password**, in words, with an icon and colour (M12 D1; same text as Story 1.9)

**Given** I enter a password shorter than 8 characters, or without a capital letter or a digit
**When** I tap **Create account**
**Then** no account is created, and for each broken rule an error is shown in words under the password field, with an icon and colour: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)."; over 128 characters, "This is too long. Please shorten it." (BA decision, 21 Dec 2026, as built, developers' answer) (UX-DR47; M30 D2; EM13 §1)
**And** when several rules are broken, all their errors are shown, one per line
**And** the hint "At least 8 characters, with a capital letter and a digit." stays under the field
**And** focus moves to the first field with an error

**Given** I sign up with an email that already has an account
**When** I tap **Create account**
**Then** no account is created, and the error "We couldn't create an account. If this is your email, sign in or reset your password." is shown under the Email field, with an icon and colour (M30 D6; EM13 §2)
**And** the message doesn't say outright that the account exists

**Given** the email is empty or isn't a valid email address
**When** I tap **Create account**
**Then** no account is created and "Enter an email like name@example.com." is shown under the Email field, with an icon and colour (BA decision, 21 Dec 2026, as built)

**Given** the password is stored
**When** the database is inspected
**Then** only a salted hash is stored (NFR7 `[ASSUMPTION]`)

**Given** I haven't verified my email yet
**When** I am in the app
**Then** an info banner reads "Confirm your email to send documents." with **Resend confirmation** (EXPERIENCE.md Sending a Document; FR1; M12 slide 2; MVP Scope v1.1 Sign up and email confirmation); the banner blocks nothing (BA decision, 21 Dec 2026; OQ-56 closed)
**And** tapping the link in the verification email marks the email verified and removes the banner

**Given** a verification link older than its lifetime (5 to 60 minutes `[DEV DECISION — M30 D5]`)
**When** I open it
**Then** the email isn't verified and I can request a new link with **Resend confirmation**

**Given** the form
**When** it is rendered
**Then** every field has a visible label above it, both password fields have a show/hide toggle (an eye icon on the right) (M05 D6; M12 D1), controls are 56 px tall, tap targets are at least 48 × 48 px, and the primary button is full-width in the sticky action bar (UX-DR6, UX-DR9, UX-DR47; 48 px MVP Scope v1.1 Non-functional requirements)

### Story 1.3: Sign in, sign out and session handling

As a Provider,
I want to sign in and stay signed in on my phone,
So that I don't have to log in every time I open the app.

**Acceptance Criteria:**

**Given** I have an account
**When** I enter my email and password on P-01 and tap **Sign in**
**Then** I am signed in and land on Home, the first screen after opening the app (EXPERIENCE.md P-01 success; MVP Scope v1.1 Main page)
**And** Home becomes the first screen when Story 3.8 is delivered (MVP Scope v1.1 App navigation: "Tabs appear as their screens are delivered.")
**And** the password field has a show/hide toggle (an eye icon on the right) (M05 D6)

**Given** no account exists for the email I enter
**When** I tap **Sign in**
**Then** I see "We couldn't find an account with that email." and the password isn't checked (FR1; M12 D4)

**Given** an account exists for the email but the password is wrong
**When** I tap **Sign in**
**Then** I see "Email or password is incorrect." and the message doesn't say that the password is the wrong part (FR1; M12 D3)

**Given** the email is empty or isn't a valid email address, or the password is empty
**When** I tap **Sign in**
**Then** I am not signed in, and the error is shown under the field: "Enter an email like name@example.com." for the email, "Password is required." for the password (BA decision, 21 Dec 2026, as built)

**Given** I am signed in
**When** my access token (1 hour) expires while I'm active
**Then** it is refreshed without me noticing (NFR7, M30 D4)
**And** the refresh token is renewed together with it, and earlier refresh tokens are revoked, so a stolen older token can't get a new access token (NFR7; M05 00:04:28–00:05:00); how issued tokens are tracked `[DEV DECISION]`

**Given** I have been inactive for 7 days
**When** I take my next action
**Then** P-01 opens with "Please sign in again. Your drafts are saved." and after signing in I return to the same screen (NFR7, M30 D4; UX-DR38)

**Given** I am signed in
**When** any request reads or changes data
**Then** the server checks it against my Provider account, and a request for another Provider's record returns not-found (NFR8; MVP Scope v1.1 Non-functional requirements)
**And** an automated test proves one Provider cannot read another Provider's Company profile (MVP Scope v1.1 Non-functional requirements: "proven by an automated test")

**Given** I am signed in
**When** I tap **Sign out** on P-26 Account
**Then** my session on this device ends and I see P-01 (FR1; M05 slide 11)
**And** I am signed out in all browser tabs on this device, other devices stay signed in, and all refresh tokens of this sign-in are revoked (FR1; M12 slide 2; MVP Scope v1.1 Sign in, sign out and staying signed in; M20 1:17–1:40)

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

**Given** the email is empty or isn't a valid email address
**When** I request a reset
**Then** no email is sent and "Enter an email like name@example.com." is shown under the Email field (BA decision, 21 Dec 2026, as built)

**Given** I received a reset link
**When** I open it within 60 minutes and set a new password of 8 to 128 characters, with at least one capital letter and one digit, and enter it again in **Confirm password** (M30 D2; M12 D2)
**Then** my password is changed, I am signed in on this device and **Home** opens (FR1; M12 slide 2; FR66; BA decision, 20 Dec 2026)
**And** all my other devices are signed out immediately, my email is marked verified, and a "password changed" email is sent (FR1; M12 slide 2; MVP Scope v1.1 Sign in, sign out and staying signed in; M20 0:51–1:09); on its next action, another device shows P-01 with "Please sign in again. Your drafts are saved." and, after signing in, returns to the screen it was on, as in Story 1.3 (BA decision, 20 Dec 2026)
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
**Then** I see the error "Add your phone number." under the field, because a phone is required (FR2, T 1:28:27)
**And** a phone that breaks the phone rule of FR3 shows "Enter a valid US phone number." (BA decision, 21 Dec 2026)

**Given** I leave the business name empty
**When** I tap **Continue**
**Then** I see the error "Add your business name." under the field, because the business name is required too: it is shown in the Document header (FR2; BA decision, 21 Dec 2026; was: only the phone was required)

**Given** I enter both and tap **Continue**
**When** the save succeeds
**Then** I land on Home, the first screen after opening the app (MVP Scope v1.1 Main page); with no Jobs yet Home greets me with "Welcome," and the business name (Story 3.8) (was: the Jobs tab with "Welcome, {first name or business name}.", EXPERIENCE.md P-03 first run)
**And** Home becomes the first screen when Story 3.8 is delivered (MVP Scope v1.1 App navigation: "Tabs appear as their screens are delivered.")
**And** no tour or pop-up is shown (UX-DR46, EXPERIENCE.md Inspiration & Anti-patterns)

**Given** I tap **Skip for now**
**When** the screen closes
**Then** I land on Home, and I can add the business name and phone later in More → Company profile (FR2, M30 D7; MVP Scope v1.1 Main page, Short onboarding)
**And** Home becomes the first screen when Story 3.8 is delivered (MVP Scope v1.1 App navigation: "Tabs appear as their screens are delivered.")

**Given** the Provider has no business name or phone
**When** I create Documents and generate their links
**Then** nothing is blocked and there is no "Add your phone number to send"; until the profile is filled in, the Document header isn't shown and the Document starts with its number, and the Estimate and Invoice forms show "Your business name and logo appear after you add them in Company profile." in its place, as in Story 1.7 (FR2; BA decision, 21 Dec 2026; OQ-56 closed; header: BA decision, 23 Dec 2026; was: the account reported not ready, so send actions could be disabled with "Add your phone number to send")

### Story 1.6: App shell: navigation, header and More menu


As a Provider, I want one clear menu at the bottom of every screen, so that I can always get to my jobs, customers and settings and create a job in one tap.


**Acceptance Criteria:**

**Bottom bar**

- Given the Provider is signed in, then every main screen shows a bar fixed at the bottom with five labelled items, each an icon plus a word: **Home**, **Jobs**, **Add job**, **Customers**, **More**; the open one is blue and the others are gray.
- Given the bottom bar, when the Provider taps an item, then it changes colour while it is tapped.
- Given the bottom bar, when the Provider taps **Home**, then Home opens (Story 3.8).
- Given the bottom bar, when the Provider taps **Jobs**, then the Jobs list opens on the Active tab (Story 3.7).
- Given the bottom bar, when the Provider taps **Add job**, the blue pill button in the middle, then the New job form opens (Story 3.1).
- Given any screen, then it has no "create job" button of its own; a job is created only with **Add job**.
- Given the bottom bar, when the Provider taps **Customers**, then the list of all customers opens.
- Given a screen that scrolls, then the bar stays in place and is never covered by content.
- Given a screen that isn't delivered yet, then its item in the bar or its row on More isn't shown.

**More**

- Given the bottom bar, when the Provider taps **More**, then the More screen opens with two groups: **Work** (Estimates & Invoices, My Items) and **Settings** (Company profile, Tax & Time zone, Account).
- Given the More screen, then each row shows a blue line icon, its name and › on the right, with no hint under the name.
- Given the More screen, when the Provider taps a row, then its screen opens with "‹ More" on the left.
- Given the More screen, when the Provider taps **Estimates & Invoices**, then the screen opens with "‹ More", the title "Estimates & Invoices" and two tabs at the top, **Estimates** and **Invoices**; it opens on Estimates (Story 4.13). Statuses are shown as labels on the cards, not as tabs.

**Header**

- Given a main screen, then the header shows its title; Home shows today's date instead, for example "Tue, Dec 1" (Story 3.8).
- Given a screen one level down, then the header shows "‹ &lt;previous screen&gt;" on the left, for example "‹ Home", "‹ Jobs", "‹ More" or "‹ Estimates"; a tap on it returns there.
- Given any screen, then there is no hamburger menu, no side drawer and no Calendar tab; the tab screens have the notification bell on the right of the header (Story 6.7; BA decision, 22 Dec 2026; was: there is no notification bell, updated 11 Dec 2026: the bell on the tab screens comes with Story 6.7).
- Given the Provider has typed something on a screen and moved on, when they use the phone's or browser's Back, then the previous screen opens with what they typed still there.

**Screen states**

- Given any tab or sub-tab, then it has its own empty, loading and error states, for example Active, Completed and Canceled on Jobs; the open tab and sub-tab are highlighted.

**Ease of use**

- Given the bar and the More screen, then every item and row is at least 48 px high, so it is easy to tap.
- Given the keyboard, then focus is visible on every item and follows reading order.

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
**And** if it is empty, saving is refused with "Add your business name." (M05 slide 8; BA decision, 21 Dec 2026, as built; was: "Add a business name.")

**Given** a phone number
**When** I type it
**Then** it follows the phone rule of FR3: a US number of 10 digits whose area code and exchange (the 3 digits after it) start with 2–9; spaces, ( ) - . and a leading +1 or 1 are removed; a wrong number shows "Enter a valid US phone number." I can add a second number, but no more than two (FR3; M05 slides 7–8; BA decision, 21 Dec 2026; was: 10 digits only, without the +1 country code)
**And** the first phone can't be removed; if it is empty, saving is refused with "Add your phone number." (FR3, T 1:28:27; M05 slide 8; BA decision, 21 Dec 2026; was: if no phone number is left, "Add at least one phone number.")

**Given** the address
**When** I type it
**Then** it accepts up to 100 characters: Latin letters (A–Z), digits, spaces between words and . , ' " & / ( ) ! - (FR3; M05 slide 7)

**Given** the email field
**When** I open the Company profile for the first time
**Then** it is pre-filled with the email I signed up with; I can change it to another address, for example a separate email for Invoices, or clear it (FR3; M05 D3)

**Given** I upload a logo
**When** it is a JPG or PNG of up to 1 MB
**Then** it is stored and shown; a bigger picture is first made smaller in the app and is accepted if it is then up to 1 MB; one that is still over 1 MB is refused with "This picture is too big. Please choose a smaller one." (BA decision, 22 Dec 2026, per the team's answer; was: any other size is refused with the reason in words); any other type is refused with the reason in words (FR3; M05 slide 7; M12 D8)
**And** without a logo, the business initials are shown instead (FR4; M05 slide 7; UX-DR28)

**Given** I save successfully
**When** the save completes
**Then** a toast "Saved." shows for 6 seconds, carries no action, and is announced politely (UX-DR14 `[ASSUMPTION]`; M05 slide 8)
**And** a preview block shows the Company profile as it will appear on Documents: logo or initials monogram, business name, all phones, address and email if set (FR4; UX-DR28 partial; M05 slide 8)

**Given** I change the profile after sending Documents
**When** I look at those sent Documents later
**Then** they keep the details they were sent with; the changes apply to unsent and new Documents, because the details are taken when a Document is sent (FR3, FR29; M05 slide 8); without a Sent status, when the details are taken `[OPEN — OQ-48]`
**And** until the profile is filled in, I can still create Documents, but their header isn't shown: the Document starts with its number, and the Estimate and Invoice forms show "Your business name and logo appear after you add them in Company profile." in its place (FR4; M05 slide 8; BA decision, 23 Dec 2026; was: their header is empty)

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

**Given** I open More → Tax & Time zone (P-23)
**When** the screen loads
**Then** I can set the tax name (for example "Sales tax") and rate in percent (FR3, BR-12; T 29:34, T 43:06; TN Q-27)
**And** there is nothing else to set: tax is added on top (TAX-1), which items are taxed is chosen on each Document (TAX-2, Story 4.3), and there is no "deducted" option
**And** there's no "New items are taxable by default" setting: every item in My Items has a required Tax status with no default (MI19; BA decision, 22 Dec 2026; OQ-39 closed; was: Open: the answer to OQ-39 may add this setting here; note for the developers: plan the Tax settings data so this value can be added later without a rewrite, M30 00:07:51; the client's answer is needed before Story 4.3 starts)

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
**And** both fields are required to save; until the tax is saved, I can still create Estimates and Invoices, but no tax is applied or shown on them (M05 slide 9). an Estimate or Invoice with a Taxable item can't be saved while the rate isn't set up or is 0%: on **Save** the pop-up "Set up tax rate" with **Go to Settings** shows (E4S 4.3; BA decision, 21 Dec 2026; OQ-47 closed; was: MVP Scope v1.1 says an Estimate or Invoice can't be saved without a tax rate, and a notification prompts the Provider to fill in the tax form, open under OQ-47)

**Given** I used a tax and become tax-exempt
**When** I select 0%
**Then** the tax name is cleared and can't be filled in, with the hint "Tax name is unavailable when the tax rate is 0%." under it, and the tax line no longer appears on new Documents (M05 slide 9; hint agreed with the BAs, 16 Nov 2026)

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
**And** existing Visits and the dates of sent Documents stay unchanged; the new time zone applies to future Visits and to unsent and new Documents (FR3; M05 slide 10)
**And** the time zone name is shown only on this screen; Visit times elsewhere have no time zone label (M05 slide 10)

### Story 1.9: Account: change password

As a Provider,
I want to change my password,
So that I keep control of my account.

**Acceptance Criteria:**

**Given** I open More → Account (P-26)
**When** I change my password
**Then** I enter the current password, the new password and the new password again, and tap **Change password** (FR1; M05 slide 11)
**And** the new password must be 8 to 128 characters, with at least one capital Latin letter (A–Z) and one digit, and different from the current one (BA decision, 21 Dec 2026, as built, developers' answer; was: at least 8 characters) (FR1; M30 D2; M05 slide 11)
**And** every password field has a show/hide toggle (an eye icon on the right) (M05 D6)

**Given** an entry is wrong
**When** I tap **Change password**
**Then** I see the error under the field: "Wrong current password." if the current password is wrong; "At least 8 characters, with a capital letter and a digit." if the new one breaks the rules; "This is too long. Please shorten it." if it is over 128 characters (BA decision, 21 Dec 2026, as built, developers' answer); "Passwords don't match." if the two new entries differ; "The new password must be different from the current one." if it matches the current one (EXPERIENCE.md P-26; M05 slide 11)

**Given** the change succeeds
**When** it is saved
**Then** "Saved." appears and I stay signed in on this device (FR1; M05 slide 11)
**And** all my other devices are signed out immediately (FR1; MVP Scope v1.1 Sign in, sign out and staying signed in; M20 0:51–1:09); on its next action, another device shows P-01 with "Please sign in again. Your drafts are saved." and, after signing in, returns to the screen it was on, as in Story 1.3 (BA decision, 20 Dec 2026)
**And** a "Your password was changed" email is sent, the same as after a reset (MVP Scope v1.1 Forgotten and changed password; agreed with the client; OQ-58 closed on 21 Dec 2026)

**Given** P-26 Account
**When** it is shown
**Then** the sign-in email is shown first, under the label "Email", as text only; a long address wraps (BA decision, 21 Dec 2026, as built)
**And** there is no option to change the sign-in email: it is Release 2 (FR1, M30 D8; MVP Scope v1.1 Postponed Functionality)

## Epic 2: Customers and My Items

A Provider can keep every Customer (email, phones, Addresses, On-site contact, private notes), find them quickly, archive or delete them, and build their own price list while working. MVP Scope v1.1 marks the Customer features DONE and My Items PLANNED.

### Story 2.1: Create and edit a Customer card

As a Provider,
I want to save a customer with their email, phones, addresses, On-site contact and my private notes,
So that I stop keeping customers in my phone book and memory.

**Acceptance Criteria:**

**Given** I am signed in
**When** Epic 2 ships
**Then** the **Customers** tab appears in the tab bar and nav rail (UX-DR7; Story 1.6 rule)

**Given** I tap **Add customer**
**When** P-10 opens, titled "New customer"
**Then** Name and Email are required and marked with an asterisk (*); I can also add up to 3 phone numbers, up to 3 Addresses, an On-site contact and notes (FR11; T 1:10:10; M12 slide 5, D7; MVP Scope v1.1 Customer card)
**And** Name is one field for first and last name, up to 100 characters: any letters including accents such as José, digits 0–9, spaces and . , ' " & / ( ) ! -, with at least one letter or digit (FR11; M12 slide 6; BA decision, 21 Dec 2026, as built)
**And** a phone number follows the phone rule of FR3 (FR11; M12 slide 6; BA decision, 21 Dec 2026; was: exactly 10 digits without +1, and a pasted +1 is removed)
**And** each Address is up to 250 characters, the characters of the Name plus # : ;, with a label Home, Rental, Work or Other; Other is up to 20 characters, the same characters as an Address (FR11; M12 slide 6; BA decision, 21 Dec 2026: : and ; added; was: # allowed)
**And** with Other picked, a **Label** field shows; left empty, it shows "Add a label." (BA decision, 22 Dec 2026, as built)
**And** the On-site contact is whoever meets me on site, with a name and a phone that follow the Name and Phone rules (FR11; M12 slides 5–6, D7)
**And** under the On-site contact heading the hint reads "Fill in if someone else meets you there." (BA decision, 22 Dec 2026; was, in the app: "Whoever meets you there.")
**And** the notes field is labelled "Notes", with the lock line "Only you see these notes." under it, accepts up to 1,000 characters and shows a counter from 900 on the same line as the lock line, on the right (FR13; UX-DR45; M12 slide 6; lock line: BA decision, 23 Dec 2026; was: labelled "Notes (only you see these)")
**And** phone fields open the phone keypad (UX-DR46)

**Given** I leave Name or Email empty, or type an invalid email or phone number
**When** I tap **Save**
**Then** the error shows in words under the field and focus moves to it: "Add a customer name." for an empty Name, "Enter an email like name@example.com." for a wrong Email, "Enter a valid US phone number." for a wrong phone number (UX-DR47; M12 slide 6; BA decision, 21 Dec 2026, as built; was: "Enter 10 digits.")
**And** the text for an empty Email isn't on the slides; until agreed, the wrong-Email text is shown `[ASSUMPTION]`

**Given** I enter a phone number that already belongs to another Customer
**When** I save
**Then** a short warning shows, and I can open the existing Customer or save anyway (FR11; M12 D5)
**And** in the form opened from Choose customer (Story 3.2), the warning has **Choose {name}** and **Save anyway** instead (BA decision, 25 Nov 2026)

**Given** a saved Customer card
**When** I view it
**Then** each phone number is a tap-to-call link; an Address and the Email are plain text, not links (BA decision, 17 Dec 2026; was: each Address opens the phone's maps app, UX-DR46 `[ASSUMPTION]`)
**And** the header shows "‹ Customers" on the left and **Edit** on the right, with the Customer's name centred (DESIGN.md Navigation, Header)
**And** the details go in this order, each block in its own white card on the grey background: Phone (every number), Addresses (each under its label: Home, Rental, Work, or the Customer's own text for Other, without the word "Other"), Email, On-site contact (the name in bold, the phone as a tap-to-call link), Notes (the heading "Notes", and under the card the lock line "Only you see these notes.", as "Only you see the profit." under the Profit part) (BA decision, 17 Dec 2026; lock line: BA decision, 23 Dec 2026; was: a lock and "Notes · only you see these" as the heading)
**And** a block with nothing in it is hidden; Email is always shown (BA decision, 17 Dec 2026)
**And** when the card can't be read, it shows "Couldn't load. Check your signal and try again." with **Try again**, as the other screens (BA decision, 17 Dec 2026)
**And** there is no history of Documents: Customer history on the card is Release 2, and the Jobs list shows it (MVP Scope v1.1 Customer card, Postponed Functionality); no call or message action block (FR11 Open: OQ-38; UX-7)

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
**Then** I see "No customers yet. Add your first customer." with no search field and no counter, as the other empty lists, and **Add customer** in the sticky action bar; the **Archived (N)** link stays when there are archived Customers (EXPERIENCE.md P-09 empty; BA decision, 21 Dec 2026; BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**)

**Given** I have Customers
**When** the list loads
**Then** each row is at least 64 px tall with the name in body-strong and a meta line (first phone or first Address), and a chevron (UX-DR10)
**And** rows are sorted by name: letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: A–Z by name), and the meta line shows the phone number rather than the email; without a phone, the Address (FR12; M12 slide 7)

**Given** I type in the search field
**When** the text matches part of a name or a phone number
**Then** the list filters to matching Customers as I type, and if a second phone matches, the row shows that phone (FR12; M12 slide 7)
**And** archived Customers aren't in this list or its search; they are on a separate screen, opened by the link **Archived (N)** on the right of the counter line, or "Archived" with no number when the list failed to load (Story 2.3; BA decision, 21 Dec 2026, as built; was: under a dedicated tab) (FR15; MVP Scope v1.1 Delete or archive a customer)
**And** search starts from the first character, the same rule as everywhere in the app (FR12; MI19 2.4 §2.2)

**Given** my search matches no one, for example "Lin"
**When** the list is empty
**Then** I see "No one called 'Lin'." with no button; **Add customer** stays at the bottom (EXPERIENCE.md P-09 empty; BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer", BA decision, 25 Nov 2026)
**And** **Add customer** always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026)

**Given** the list is loading or fails
**When** I open the tab
**Then** I see the skeleton rule from Story 1.7 or "Couldn't load. Check your signal and try again." with **Try again**; there is no other refresh control (UX-DR37, UX-DR46; M12 slide 7; BA decision, 21 Dec 2026, as built; was: and a visible refresh control)

### Story 2.3: Delete or archive a Customer

As a Provider,
I want to delete a customer I added by mistake, or archive one I no longer work with,
So that my list stays clean without losing anything I've already shared.

Archive, Restore and Delete customer are built (MVP Scope v1.1 marks this feature DONE); the Delete rules below are from the BA decision of 17 Dec 2026 (BA decision, 21 Dec 2026; was: Delete customer is new work, it isn't in the app yet). Was: a Customer with no linked and shared Estimate or Invoice could be deleted together with their remaining Jobs, Visits, draft Documents and Expenses (MVP Scope v1.1 Delete or archive a customer; M12 slide 8).

**Acceptance Criteria:**

**Given** a Customer with no Jobs, in Edit customer
**When** the form opens
**Then** it has **Delete customer** (white, red text and border) above **Archive customer** (BA decision, 17 Dec 2026)

**Given** a Customer with at least one Job, in any status
**When** Edit customer opens
**Then** there is no **Delete customer**, only **Archive customer**, as **Delete job** is hidden on a Job that can't be deleted (Story 3.6; BA decision, 17 Dec 2026)

**Given** an archived Customer
**When** I open the card
**Then** there is no **Delete customer**, even with no Jobs (BA decision, 17 Dec 2026)

**Given** I tap **Delete customer**
**When** the confirm dialog opens
**Then** it asks "Delete Linda Carter? This can't be undone." with **Keep it** (blue, on top) and **Delete customer** (danger) (FR15; UX-DR15; M12 slide 8)

**Given** I confirm
**When** the delete is on its way
**Then** the button shows a spinner and nothing can be tapped or closed until the answer, as for **Archive customer** today (BA decision, 17 Dec 2026)

**Given** I confirm and the Customer has no Jobs
**When** the delete succeeds
**Then** the Customer is gone from the Customers list and search, nothing else is deleted, and no toast shows, as after Delete job (Story 3.6), Delete item, Delete estimate and Delete invoice (FR15; BA decision, 17 Dec 2026)

**Given** I confirm and there is no signal or the server fails
**When** the delete fails
**Then** the dialog closes, Edit customer stays with what was typed, and the banner "Couldn't delete. Check your signal and try again." with **Try again** shows at its top, the same text as Delete estimate and Delete invoice (BA decision, 17 Dec 2026)

**Given** a Job was added for this Customer on another device
**When** I confirm the delete
**Then** the Customer isn't deleted; the dialog closes, the warning banner "This customer has a job now and can't be deleted. You can archive instead." shows at the top of Edit customer with no button, and the Customer is read again: **Delete customer** is gone, **Archive customer** stays, as Delete job does (Story 3.6; BA decision, 17 Dec 2026)
**And** a change of the Customer's details on another device doesn't stop the delete: only Jobs do (BA decision, 17 Dec 2026)

**Given** the Customer was deleted on another device
**When** I confirm **Delete customer** or **Archive customer**, or tap **Save**, in Edit customer
**Then** the form closes by itself, with no banner, and the card shows "This customer no longer exists.", as Edit job does when the Job was deleted (BA decision, 17 Dec 2026; was, for Archive and Save: the form stayed open with the banner "This customer no longer exists.")

**Given** a Customer card
**When** I tap **Archive customer**
**Then** a dialog asks "Archive Linda Carter?" (the Customer's saved name) with "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers." and **Archive customer**; with unsaved changes in the form it also says "Changes you haven't saved will be lost." (BA decision, 22 Dec 2026, as built)

**Given** a Customer card
**When** I tap **Archive customer** and confirm
**Then** the Customer is archived: hidden from the Customer list and search, while their Jobs, Documents, Payments and links keep working (FR15; M12 D6, slide 9; MVP Scope v1.1 Customers management, Delete or archive a customer)
**And** any Customer can be archived, with or without Jobs (BA decision, 17 Dec 2026; closes OQ-50 for Customers)
**And** the Customers list opens with the Customer gone and listed under Archived, with no toast (BA decision, 17 Dec 2026; was: the toast "Linda Carter archived.")

**Given** I have archived Customers
**When** I open the Customers tab
**Then** I can view them on the Archived customers screen, opened by the link **Archived (N)** on the Customers screen (BA decision, 21 Dec 2026, as built; was: under a dedicated tab), and reactivate any of them with **Restore**, which brings them back to the list and search (FR15; M12 D6, slide 9; MVP Scope v1.1 Delete or archive a customer)
**And** under the list of archived Customers the note reads "Archived customers stay on their past jobs, estimates and invoices. Restore a customer to add new jobs for them." (BA decision, 22 Dec 2026; was, in the app: "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again.")
**And** with no archived Customers, the screen shows "No archived customers yet." and "When you archive a customer, they show up here. You can restore them anytime.", with no search field and no counter, as the other empty lists (EXPERIENCE.md "Empty states and 'yet'"; BUG-030, BA decision, 17 Dec 2026; was: "No archived customers." under the search field)
**And** when a search there finds no one, the counter shows "0 archived customers found", with the word archived, as the counter without a search ("1 archived customer") (BA decision, 16 Dec 2026)

**Given** an archived Customer's card, opened from Archived
**When** I view it
**Then** the header shows "‹ Archived" and nothing on the right, with no **Edit** and no bell (the bell is only on the tab screens, Story 6.7; BA decision, 18 Dec 2026; was: the bell instead of **Edit**), and the grey banner "This customer is archived." with **Restore** shows above the details (BA decision, 17 Dec 2026; as built from the Story 2.3 mockup)
**And** **Restore** brings the Customer back to the list and search: the banner goes, **Edit** comes back and the toast "Linda Carter restored." shows (BA decision, 17 Dec 2026)
**And** when Restore fails for no signal or a server error, the red banner "Couldn't save. Check your signal and try again." with **Try again** shows above the grey one (BA decision, 17 Dec 2026)

### Story 2.4: My Items: manage catalog items

As a Provider,
I want to manage a list of my services, materials and parts with their unit prices and tax statuses,
So that I don't have to re-enter item details every time I create an Estimate or Invoice.

**Acceptance Criteria:**

**Given** I open More → My Items (P-22)
**When** I have no items
**Then** I see "No items yet. Add your first item." with no Search field and no counter, as the other empty lists, and no preloaded items (BA decision, 21 Dec 2026; FR16; T 42:33; MI19 2.4 §2.3)
**And** the More menu shows "My Items" in the **Work** group, under Estimates & Invoices (UX-DR8; Story 1.6; MI19 2.4 §2; BA decision, 22 Dec 2026; was: under Settings)

**Given** I have items
**When** the My Items screen loads
**Then** I see a Search field at the top, the list of my items below it, and an **Add item** button (FR16; MI19 2.4 §2.1–§2.2; BUG-029, agreed with the client, 17 Dec 2026; was: **Add new item**)
**And** each row shows, from left to right: a round Type badge (**S** for Service, **M** for Material), the Item name, the Unit price, the Tax status, and a three-dot button (⋮) on the right (MI19 2.4 §2.1)
**And** items are sorted by Item name: letters A–Z first, then names that start with a digit 0–9 (for example "3/4" pipe"), then names that start with another character (for example "#2 filter"), case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: names that start with a digit or a symbol are listed after Z, at the end of the list, MI19 2.4 §2.1)

**Given** I type in the Search field
**When** the text matches an Item name
**Then** the list filters as I type, starting from the first character; the match is by Item name, partial, case-insensitive, and several words can match the name in any order (FR12; MI19 2.4 §2.2)
**And** under the Search field a counter shows how many items there are, for example "12 items", and during a search how many are found, for example "1 item found" or "0 items found", as on the Estimates tab (Story 4.13) (BA decision, 16 Dec 2026)
**And** if nothing matches, I see "No items found for 'Lin'." (with the words typed in straight quotes; was: "No items found.", BA decision, 16 Dec 2026) and **Add item** stays available; clearing the Search field shows the full list again (MI19 2.4 §2.2)

**Given** I tap **Add item**
**When** the New item form opens (BUG-029, agreed with the client, 17 Dec 2026; was: the Add new item form)
**Then** it has four required fields, all empty with nothing selected: Item name, Unit price, Type (Service / Material) and Tax status (Taxable / Not taxable); Type is between Unit price and Tax status (FR16; MI19 2.4 §3.1)
**And** Item name is single-line text up to 100 characters, any characters allowed, Enter doesn't start a new line, leading and trailing spaces are trimmed, and an empty or spaces-only name is not allowed (MI19 2.4 §3.1)
**And** item names don't have to be unique: the catalog can contain several items with the same name (FR16; MI19 2.4 §1)
**And** Unit price is in USD with a "$" prefix and the decimal keypad, from 0 to 999,999.99 with up to 2 decimal places; zero is allowed, an empty value is not (UX-DR46; MI19 2.4 §3.1)
**And** the Unit price field accepts digits and one decimal point only; a keystroke that would make the value invalid (a letter, a minus sign, a third decimal place, or a value above 999,999.99) is ignored, so no error message is needed (MI19 2.4 §3.1)
**And** while I type, the thousands separator is added automatically (1234.5 is shown as 1,234.5); when I leave the field, the value is completed to 2 decimal places (1,234.50); amounts are always displayed like $1,234.56, for example 80 → $80.00, 0 → $0.00 (NFR6, UX-DR4; MI19 2.4 §3.1)
**And** Type and Tax status are radio buttons; I must explicitly select one option of each before saving (MI19 2.4 §3.1)
**And** grey helper texts are shown under the fields in the New item form only: "The name of your service or material." under Item name and "The price your customer pays." under Unit price (MI19 2.4 §3.1)

**Given** the New item or Edit item form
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

**Given** I confirm **Delete** and there is no signal or the server fails
**When** the delete fails
**Then** the item isn't deleted and "Couldn't delete. Check your signal and try again." shows with **Try again**, the same text as for every failed delete (UX-DR38; BA decision, 21 Dec 2026)

**Given** an item is already used as a Line item in Estimates or Invoices
**When** I edit or delete it in My Items
**Then** all documents already created keep the Line item with the old name, price and tax status, for example Estimate E-0007 still shows "AC repair, $150.00" after "AC repair" is deleted (FR16; MI19 2.4 §1, §5)
**And** a deleted item disappears from the My Items list and from the Item picker, so it can't be added to new documents (MI19 2.4 §5)

**Given** I changed something in the New item or Edit item form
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
**Then** it shows a Search field at the top, labelled "Search items", with the hint "Item name", as on the My Items screen (BA decision, 16 Dec 2026), a full-width **Add new item** button right under it (it stays **Add new item**, not **Add item** as on My Items: where items are chosen, "new" tells it apart from choosing an item from the list; BA decision, 20 Dec 2026), my My Items list below, and **Cancel** and **Save** at the bottom (FR17; UX-DR20; E4S 4.2; was: one button at the bottom, MI19 2.5 §2)
**And** the rows are sorted as on the My Items screen (letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive; BA decision, 22 Dec 2026, per the team's answer; was: sorted A–Z) and look the same as on the My Items screen (S/M badge, Item name, Unit price, Tax status), but instead of the three-dot button each row has a square checkbox on the right; with an empty Search field, all items are shown (UX-DR20; E4S 4.2; was: a round selection mark, MI19 2.5 §2)

**Given** My Items is empty
**When** the Item picker opens
**Then** it shows "No items yet. Add your first item." and **Add new item**, with no Search field and no counter, as the other empty lists (MI19 2.5 §3; BA decision, 21 Dec 2026)

**Given** I type in the Search field
**When** the text matches an Item name
**Then** the same search rules as on the My Items screen apply: by Item name, partial, case-insensitive, several words in any order, updated as I type, starting from the first character (FR12; MI19 2.5 §3)
**And** a counter shows how many items there are and how many are found, as on the My Items screen (Story 2.4) (BA decision, 16 Dec 2026)
**And** if nothing matches, I see "No items found for 'Lin'." (was: "No items found.", BA decision, 16 Dec 2026); **Add new item** is always shown: whether the Search field is empty or not, whether items are found or not, and whether items are selected or not (UX-DR20; E4S 4.2; was: shown only while no item is selected, MI19 2.5 §3)

**Given** the Item picker list
**When** I tap a row
**Then** the item is selected: the row turns light blue with a blue border and its checkbox is ticked; another tap unselects it (FR17; UX-DR20; MI19 2.5 §2.1)
**And** I can select several items at once, and items selected before a new search stay selected, even when they are not shown in the current results (MI19 2.5 §2.1)
**And** **Save** is inactive until at least one item is selected, also after I unselect all items (UX-DR20; E4S 4.2; was: an **Add N items** button that replaced **Add new item**, MI19 2.5 §2.1)

**Given** I tap **Save** in the Item picker
**When** the Item picker closes
**Then** I return to the Estimate or Invoice, and each item appears there as a separate new Line item with its Item name, Unit price, Type and Tax status, and the same round S/M Type badge on the left as in My Items (FR17; MI19 2.5 §6)
**And** selected items are added in the order I selected them (MI19 2.5 §6)
**And** an item that is already in the Estimate or Invoice stays in the list, grey, and can't be selected again; ✕ on its Line item makes it available again; for more of it, the Provider uses + on its row (BA decision, 2 Dec 2026; was: selected again as another Line item, MI19 2.5 §6)

**Given** the Item picker, with or without selected items
**When** I tap **Add new item**, including when My Items is empty or similar items are found
**Then** an empty form opens with Item name, Unit price, Type (Service / Material), Tax status (Taxable / Not taxable) and a **Save to My Items** checkbox, ticked by default, that I can untick, with the hint "Uncheck if you need this item only once." under it (FR17, T 41:04; UX-DR20; MI19 2.5 §4; BA decision, 22 Dec 2026; was, in the app: "Uncheck for a one-time item")
**And** Item name and Unit price follow the same field rules as in My Items, with the helper texts "The name of your service or material." and "The price your customer pays." under them; Type and Tax status have no option selected by default and I must select one of each (MI19 2.5 §4)
**And** the same save behaviour as in My Items applies: if a field is empty or invalid, nothing is saved, an error is shown in words under each invalid field, and focus moves to the first field with an error (MI19 2.5 §4)
**And** the "Discard changes?" rule from Story 2.4 applies to this form (MI19 2.5 §4)
**And** after the new item is saved, the Item picker comes back with the items selected before still selected and the new item selected too; I tap **Save** to add them to the Estimate or Invoice (E4S 4.2; was: first **Add N items**, then open the Item picker again for **Add new item**, MI19 2.5 §4)

**Given** I save the new item
**When** **Save to My Items** is ticked
**Then** the item is saved to My Items, the toast "Saved to My Items." shows for 6 seconds, and the item is added to the current Estimate or Invoice as a Line item when I tap **Save** in the Item picker; it stays in My Items even if I later remove this Line item or delete the Estimate or Invoice (FR17; UX-DR20; E4S 4.2; MI19 2.5 §5)
**And** if saving to My Items fails or the data changed on another device, the save-error rules from Story 2.4 apply (NFR16, NFR21; MI19 2.5 §5)

**Given** I save the new item
**When** **Save to My Items** is unticked
**Then** there is no toast, the item is not saved to My Items, and it is added only to the current Estimate or Invoice as a Line item when I tap **Save** in the Item picker (FR17; E4S 4.2; MI19 2.5 §5)

**Given** the Item picker is open, with or without selected items
**When** I tap **Cancel** or ✕, or tap outside the sheet
**Then** I return to the Estimate or Invoice at once, with no "Discard changes?": nothing is added or changed, the selection is not kept, and a new item saved with **Save to My Items** unticked is lost too (BA decision, 20 Dec 2026; E4S 4.2; was: close with ✕, MI19 2.5 §7)

**Given** a catalog item and a Line item made from it
**When** either one is changed
**Then** the other doesn't change automatically (FR16, FR17; MI19 2.5 §8)

**Given** the Item picker
**When** it is built
**Then** catalog items can't be edited in the picker and there is no link to open My Items from it; My Items is managed from More → My Items (MI19 2.5 §9)

## Epic 3: Jobs: one place for each piece of work

A Provider can create a Job with Add job, choose or add its Customer, schedule one to five Visits, see the Customer, Visits, Estimate, Invoice, Expenses and Profit on one Job screen, cancel a Job or move it back to Active, edit or delete it, find Jobs in Active / Completed / Canceled tabs grouped by the next Visit, and see upcoming Visits on Home (MVP Scope v1.1 Home, Jobs; M20 1:57, 5:24–5:43). Stories 3.1–3.7 follow the Jobs stories of 24 Nov 2026 (BA decision, 24 Nov 2026; client decisions, 24 Nov 2026: the Customer's phone isn't required, a Job has up to 5 Visits, and the Estimates and Invoices button is removed from the Jobs screen). UI texts on the Provider's screens use sentence case; Active, Completed and Canceled always start with a capital (BA decision, 24 Nov 2026).

### Story 3.1: Add job & New Job form

As a Provider,
I want to create a Job with one tap from any screen,
So that each piece of work has one place instead of a note in the van.

**Acceptance Criteria:**

**Given** any screen with the bottom bar
**When** it is shown
**Then** the bar shows Home, Jobs, **Add job**, Customers and More; Add job is a blue pill button in the middle (FR68; UX-DR7; MVP Scope v1.1 App navigation; M20 1:57; label and look: BA decision, 24 Nov 2026)
**And** items appear as their screens are delivered (MVP Scope v1.1 App navigation)

**Given** any screen with the bottom bar
**When** I tap **Add job**
**Then** the New Job form opens as a bottom sheet (FR18, FR68; MVP Scope v1.1 App navigation, Job actions; M20 1:57; bottom sheet: BA decision, 25 Nov 2026)
**And** the Jobs screen has no New Job button: Add job is the only way to create a Job (FR18; MVP Scope v1.1 Job actions)

**Given** there is no signal and the New Job form can't be loaded
**When** I tap **Add job**
**Then** the sheet doesn't open and the toast "Couldn't open. Check your signal and try again." shows with the amber "!" icon on the screen where I tapped; I tap **Add job** again (UX-DR14; BA decision, 23 Dec 2026, as built)

**Given** the New Job form
**When** it opens
**Then** it has the title "New job", ✕ at the top right, **Cancel** and **Save** at the bottom (Cancel: BA decision, 25 Nov 2026), and four parts from top to bottom: Customer *, Address, Job description *, Visits * (FR18; UX-DR47; BA decision, 24 Nov 2026)
**And** the Customer row shows the grey hint "Choose customer" and ›; a tap opens the Choose customer screen (Story 3.2) (UX-DR18)

**Given** I have chosen a Customer
**When** the form shows it
**Then** the Customer row shows the name in bold and the email in grey, plus the Customer's first phone if there is one (BA decision, 25 Nov 2026; phone not required: client decision, 24 Nov 2026; BA decision, 24 Nov 2026)
**And** a tap on the row opens Choose customer again to change the Customer

**Given** I choose a Customer, for the first time or to change the Customer
**When** the form comes back
**Then** the Address is replaced with the Customer's first Address; if the Customer has no Address, the field is cleared (FR18; MVP Scope v1.1 Job card; M20 1:57; on a change: BA decision, 30 Nov 2026; was: changing the Customer kept the Address, BA decision, 24 Nov 2026)
**And** an Address typed or changed by hand before that is replaced too; nothing else in the form changes (BA decision, 30 Nov 2026)

**Given** the Address field
**When** I change it
**Then** only this Job's address changes; the Customer's Addresses don't change (FR18; MVP Scope v1.1 Job card; BA decision, 24 Nov 2026)
**And** the Address isn't required (BA decision, 24 Nov 2026)
**And** the Address follows the rules of a Customer's Address: up to 250 characters, the same characters allowed (# included); the limit is checked on **Save**, and a longer text shows "This is too long. Please shorten it." under the field (BA decision, 25 Nov 2026)

**Given** the Job description field
**When** I type in it
**Then** it takes one line of up to 100 characters, any characters; Enter doesn't start a new line; spaces at the start and the end are removed (FR18; BA decision, 24 Nov 2026)
**And** the limit is checked on **Save**: typing isn't cut off, and if the text is longer than 100 characters, "This is too long. Please shorten it." shows under the field and nothing is saved (UX-DR47; BA decision, 25 Nov 2026)

**Given** the Visits part
**When** the form opens
**Then** it shows **Add visit**; at least one Visit is required, up to 5 Visits per Job; after the fifth Visit, **Add visit** is hidden (Story 3.3) (FR22; client decision, 24 Nov 2026)

**Given** the New Job form
**When** required fields are still empty
**Then** **Save** is always active (BA decision, 24 Nov 2026)

**Given** the Customer, the Job description or a Visit is missing, or the Job description is spaces only
**When** I tap **Save**
**Then** the Job isn't saved, a short message is shown under each such field, and focus moves to the first field with an error (UX-DR47; BA decision, 24 Nov 2026)
**And** the messages are: no Customer, "Choose a customer."; no Job description (or spaces only), "Add a job description."; no Visit, "Add at least one visit." (BA decision, 24 Nov 2026)

**Given** all required fields are filled in
**When** I tap **Save**
**Then** the Job is created with the status **Active** and today's creation date, the Job screen opens (Story 3.4), and no success notification is shown (FR20; MVP Scope v1.1 Job status; M20 5:43; BA decision, 24 Nov 2026)

**Given** I made changes on the form
**When** I tap ✕ or **Cancel**
**Then** "Discard changes?" is shown with **Keep editing** (blue) and **Discard** (white, red text and border) (UX-DR15; MI19 2.4 §6; BA decision, 24 Nov 2026)
**And** **Discard** closes the form and no Job is created; a Customer created with **Add customer** stays in Customers (Story 3.2)
**And** **Keep editing** returns me to the form with everything kept

**Given** I made no changes on the form
**When** I tap ✕
**Then** the form closes at once, without a question (BA decision, 24 Nov 2026)

**Given** there is no signal
**When** I tap **Save**
**Then** what I entered stays on the form with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16, T 1:06:34; MVP Scope v1.1 Non-functional requirements; UX-DR38)

**Given** a saved Job
**When** it is stored
**Then** it belongs to one Customer of one Provider (Glossary "Job", T 1:57:01; NFR8)
**And** from then on the Customer can't be deleted, only archived (Story 2.3; BA decision, 17 Dec 2026; was: the Customer delete guard from Story 2.3 included the Customer's Jobs in what gets deleted)
**And** another Provider requesting it gets not-found (NFR8; MVP Scope v1.1 Non-functional requirements)

### Story 3.2: Choose or add a Customer for a Job

As a Provider,
I want to pick a Customer from my list, or add a new one without leaving the New Job form,
So that I never type the same Customer twice.

**Acceptance Criteria:**

**Given** the New Job form
**When** I tap the Customer row
**Then** the Choose customer screen opens as a full-screen list (BA decision, 25 Nov 2026) with "‹ New job" on the left, the title "Choose customer", a search field at the top and **Add customer** pinned at the bottom (UX-DR18; BA decision, 24 Nov 2026; BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**)

**Given** the Choose customer screen
**When** it loads
**Then** it lists my Customers A–Z by name, the same order as on the Customers screen; archived Customers aren't shown (FR12, FR15; Story 2.2)
**And** each row shows the name in bold, the email, the Customer's first phone if there is one, or, when the search matches another of their phones, that phone, as on the Customers screen (BA decision, 25 Nov 2026; matched phone: BA decision, 21 Dec 2026, as built), and › on the right (BA decision, 24 Nov 2026; phone not required: client decision, 24 Nov 2026)
**And** it shows only my own Customers (NFR8)
**And** its loading and error states are the same as on the Customers screen: skeleton rows while loading; on failure "Couldn't load. Check your signal and try again." with **Try again** (BA decision, 24 Nov 2026)

**Given** the list
**When** I tap a Customer
**Then** the New Job form opens with this Customer chosen (Story 3.1)

**Given** the Choose customer screen
**When** I tap "‹ New job"
**Then** the New Job form opens and nothing changes

**Given** the search field
**When** I type part of a name or a phone
**Then** the list is filtered as I type, from the first character; a Customer without a phone is found by the name (FR12; MI19 2.4 §2.2; BA decision, 24 Nov 2026)
**And** when I clear the field, the full list is shown again
**And** the search matches only the name and the phone, the same as on the Customers screen; the email isn't searched (BA decision, 24 Nov 2026)
**And** a counter under the search field, as on the Customers screen: "9 customers", and during a search "2 customers found" or "0 customers found"; an empty list has no counter (BA decision, 21 Dec 2026, as built)

**Given** I have no Customers
**When** the screen opens
**Then** there is no search field; in the center: "No customers yet." and, below it, "Add your first customer."; **Add customer** is at the bottom (EXPERIENCE.md P-09 empty; BA decision, 24 Nov 2026)

**Given** all my Customers are archived
**When** the screen opens
**Then** there is no search field; in the center: "All your customers are archived.", the same text as on the Customers screen; **Add customer** is at the bottom (BA decision, 25 Nov 2026)

**Given** the search finds no one, for example "Lin"
**When** the list is empty
**Then** the search field keeps "Lin"; right under the field, in bold, as on the Customers screen: "No one called 'Lin'." (was: in the center, BA decision, 16 Dec 2026), with no button; **Add customer** is at the bottom (BA decision, 24 Nov 2026; BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer", which opened the Customer form with the Name filled in, BA decision, 25 Nov 2026)

**Given** the Choose customer screen
**When** I scroll or search
**Then** **Add customer** is always visible; the button has no "+" sign (BA decision, 24 Nov 2026)

**Given** I tap **Add customer**
**When** the Customer form opens, titled "New customer"
**Then** it is the existing Customer form (P-10, Story 2.1) with all its fields, rules and checks: Name *, Email *, Phone (not required, up to 3), Address with labels (up to 3), On-site contact, Notes (FR11; M12 slide 6; phone not required: client decision, 24 Nov 2026; BA decision, 24 Nov 2026)
**And** the form opens empty, even if I typed text in the search field (BUG-029, agreed with the client, 17 Dec 2026)
**And** there is no Customer "added by hand" on the Job and no "Save to Customers" option (BA decision, 24 Nov 2026)

**Given** the Customer form
**When** I save it
**Then** the Customer is saved to Customers at once, and the New Job form opens with this Customer chosen (BA decision, 24 Nov 2026)
**And** no "Saved." message is shown: the chosen Customer on the New Job form shows that it was saved (BA decision, 25 Nov 2026)

**Given** the Customer form opened from Choose customer
**When** I enter a phone number that already belongs to another Customer, for example Linda Brown, and save
**Then** a warning shows with two buttons: **Choose Linda Brown**, which picks that existing Customer for the Job and returns to the New Job form, and **Save anyway**, which creates the new Customer (FR11; BA decision, 25 Nov 2026)
**And** the warning sentence is "Linda Brown already has this phone number." (with the other Customer's name) (BA decision, 25 Nov 2026; sentence: BA decision, 21 Dec 2026, as built; was: the warning sentence isn't agreed yet)
**And** when there is no signal and **Choose Linda Brown** can't load that Customer, the form stays open with the warning and everything I typed, and the toast "Couldn't load. Check your signal and try again." shows with the amber "!" icon; I tap **Choose Linda Brown** again (UX-DR14; BA decision, 23 Dec 2026, as built)

**Given** a Customer created with **Add customer**
**When** I then close the New Job form without **Save**
**Then** the Job isn't created, but the Customer stays in Customers (BA decision, 24 Nov 2026)

**Given** the Customer form
**When** I close it without saving
**Then** the Choose customer screen opens again and nothing is created

**Given** a Customer is chosen on the New Job form and meanwhile it is deleted (for example on another device)
**When** I tap **Save**
**Then** the Job isn't saved, the Customer is cleared and the Choose customer screen opens again with a fresh list, in which that Customer isn't shown (BA decision, 17 Dec 2026)
**And** the warning banner "This customer is no longer available. Choose another one." shows over the search field, with no button; it stays until I choose a Customer or close the screen (BA decision, 17 Dec 2026; was: the same text in red under the Customer row, with the Customer still chosen)
**And** the Address, the Job description and the Visits stay as I entered them

### Story 3.3: Visits on a Job

Moved from Story 7.1 (MVP Scope v1.1 Job card; M20 20:03: Visits live in the Job, and the month calendar is Release 2).

As a Provider,
I want to schedule one or several visits on a Job,
So that I stop forgetting appointments.

**Acceptance Criteria:**

**Given** the New Job form or the Job screen
**When** the Visits part renders
**Then** it lists the Job's Visits by date, earliest first, with **Add visit** below the list (FR22; MVP Scope v1.1 Job card; BA decision, 24 Nov 2026)
**And** Visits of the same day are ordered by start time, earliest first (BA decision, 24 Nov 2026)

**Given** a Visit card
**When** it renders
**Then** the first line shows the date and the time window in bold, for example "11/30/2026, 9:00 AM–10:00 AM": always the date, never "Today" or "Tomorrow", also for today's Visit; the purpose is in grey below it, and › is on the right; the card is the same on the Job screen and on the New Job form (FR22; UX-DR4; BA decision, 30 Nov 2026; was: the day in blue on the left, the start and end time below it, a thin vertical line and the purpose in bold, BA decision, 25 Nov 2026)
**And** a long purpose wraps onto more lines and is never cut off (BA decision, 25 Nov 2026)
**And** a Visit that runs past midnight is one Visit: when its end time is earlier than its start time, the end is on the next day, and the card shows the time window as usual, for example "12/01/2026, 10:00 PM–1:00 AM", with no next-day mark (FR22; BA decision, 25 Nov 2026; no mark: BA decision, 30 Nov 2026)

**Given** I tap **Add visit**
**When** the "New visit" sheet (P-08) opens (BUG-029, agreed with the client, 17 Dec 2026; was: "Add visit")
**Then** it has ✕, **Cancel** and **Save** (Cancel: BA decision, 25 Nov 2026) and four fields: Date, Start time, End time, Purpose (FR22; MVP Scope v1.1 Job card; M20 1:57; time window: BA decision, 24 Nov 2026)
**And** Date is today by default, and the fields always show the date as MM/DD/YYYY and the times in the 12-hour format, for example "11/25/2026" and "8:00 AM"; a tap opens the app's own dialog, the same on every phone and in any region: "Select date" with a US calendar (Sunday first) and "Select time" with three wheels, Hour (1–12), Minute (00–59) and AM/PM, each with **Cancel** and **OK** (BUG-014; BA decision, 21 Dec 2026, as built; was: the phone's own date or time picker, which looks the way the phone is set up, without AM/PM on a 24-hour phone); there's no End date field: an end time earlier than the start time is on the next day (UX-DR46; NFR6; next day: BA decision, 25 Nov 2026)
**And** Purpose is free text of up to 100 characters on one line; spaces at the start and the end are removed (BA decision, 24 Nov 2026)
**And** the Purpose limit is checked on **Save**: typing isn't cut off, and if the text is longer than 100 characters, "This is too long. Please shorten it." shows under the field and the Visit isn't saved (UX-DR47; BA decision, 25 Nov 2026)

**Given** the New Job form
**When** I tap **Add visit** or a Visit card
**Then** the New visit or Edit visit sheet doesn't open on top of the New Job sheet: it replaces the content of the same sheet, as the Item picker does; sheets never open on top of other sheets (UX-DR17; BA decision, 25 Nov 2026)
**And** after **Save** or Cancel, the New Job form comes back with everything kept (BA decision, 25 Nov 2026)
**And** Back and a swipe down from the sheet title work as ✕: with changes, "Discard changes?" first; without changes, the sheet closes at once; Back first closes an open date or time dialog (BA decision, 21 Dec 2026, as built; was: how Back, ✕ and swiping work on the replaced content isn't decided yet)
**And** only today or a later date can be chosen; past days are inactive in the date picker (BA decision, 24 Nov 2026)

**Given** the Visit form
**When** a field is empty, or the end time equals the start time, and I tap **Save**
**Then** the Visit isn't saved and a short message is shown under the field: all four fields are required (BA decision, 24 Nov 2026)
**And** the messages are: no date, "Choose a date."; no start time, "Choose a start time."; no end time, "Choose an end time."; the end equal to the start, "End time must be after the start."; no purpose, "Add a purpose." (BA decision, 24 Nov 2026; end equal to the start: BA decision, 25 Nov 2026)
**And** an end time earlier than the start time isn't an error: the Visit ends on the next day (FR22; BA decision, 25 Nov 2026)
**And** a Visit whose date and times are already over isn't saved, with "Choose today or a later date." under Date; an Edit visit sheet whose Visit became over while it was open shows the red banner "This visit is over and can't be changed." (BA decision, 21 Dec 2026, as built)

**Given** a valid Visit
**When** I tap **Save**
**Then** the sheet closes and the Visit is shown in the Visits part of the New Job form or of the Job screen; on the New Job form, the New Job form comes back in the same sheet; no success notification is shown (BA decision, 24 Nov 2026; same sheet: BA decision, 25 Nov 2026)
**And** its time is stored as local time in my time zone (FR22; NFR6)
**And** it appears on Home when it falls in the next 3 days (Story 3.8; FR66)

**Given** a Job
**When** it has 5 Visits
**Then** **Add visit** is hidden: a Job can't have more than 5 Visits (client decision, 24 Nov 2026)
**And** the New Job form needs at least one Visit to save the Job (Story 3.1)

**Given** a Visit card
**When** I tap it
**Then** the "Edit visit" sheet opens filled in with the current date, start time, end time and purpose; the same rules apply, and after **Save** the changes are shown (FR22; BA decision, 24 Nov 2026)
**And** Edit visit and Delete visit apply only to Visits dated today or later in an Active Job or on the New job form (BA decision, 24 Nov 2026)

**Given** the Job has more than one Visit
**When** the Edit visit sheet opens
**Then** it shows **Delete visit** (white, red text and border) above **Save** (FR22; BA decision, 24 Nov 2026)
**And** for the last Visit, **Delete visit** is hidden: the last Visit can only be changed

**Given** I tap **Delete visit**
**When** "Delete this visit?" is shown with the line "It will be removed from this job.", **Keep visit** (blue) and **Delete** (white, red text and border) (line: BA decision, 21 Dec 2026, as built)
**Then** **Delete** deletes the Visit and the Visits part is shown without it; **Keep visit** changes nothing; no success notification is shown (FR22; UX-DR15; BA decision, 24 Nov 2026)

**Given** I made changes in the New visit or Edit visit sheet
**When** I tap ✕ or **Cancel**
**Then** "Discard changes?" is shown with **Keep editing** and **Discard**; without changes, the sheet closes at once (UX-DR15; MI19 2.4 §6; BA decision, 24 Nov 2026; Cancel: BA decision, 25 Nov 2026)
**And** on the New Job form, **Cancel** returns to the New Job form with everything kept (BA decision, 25 Nov 2026)

**Given** a Visit
**When** it is stored
**Then** it uses the Job's address and has no address of its own; times are in my time zone (FR22; NFR6; BA decision, 24 Nov 2026)
**And** it always belongs to a Job: there are no Visits without a Job (M20 20:03; MVP Scope v1.1 Job card)
**And** a Customer can never set or change a Visit (BR-19; T 1:01:54)

**Given** another Visit overlaps the chosen time, on that day, the day before or the next day
**When** I pick the time
**Then** a warning is shown under the time fields, for example "You have another visit 10:00 AM–12:00 PM that day."; for a Visit of the day before or the next day it says "the day before" or "the next day" instead of "that day" (BA decision, 21 Dec 2026, as built); this counts Visits on any Job, and saving is still allowed (UX-DR36; BA decision, 24 Nov 2026)

**Given** a Completed or Canceled Job
**When** I look at its Visits
**Then** they are view only: there's no **Add visit**, and its Visits can't be changed or deleted (BA decision, 24 Nov 2026)
**And** a Visit that isn't over yet opens view only, as a Visit with a past date below, but the line with a lock names the reason: "This job is completed. Its visits can't be changed." for a Completed Job, "This job is canceled. Its visits can't be changed." for a Canceled Job (BA decision, 21 Dec 2026)

**Given** a Visit with a past date
**When** I tap it
**Then** it opens view only: the title "Visit", the date, the time window and the purpose as text, the line with a lock "This visit is over. It can't be changed." and **Close**, without **Save** and without **Delete visit**; ✕, **Close** and Back close it at once; it can't be changed or deleted (BA decision, 24 Nov 2026; the sheet: BA decision, 21 Dec 2026, as built)

**Given** scope limits
**When** Visits are built
**Then** there are no repeating Visits, no calendar invites to Customers and no "add to my phone's calendar" (FR22 out of scope: T 1:05:43, `[OQ-10]`; Open: OQ-34)
**And** Expenses have no Visit picker: an Expense has only a title and an amount (FR57; MVP Scope v1.1 Expenses on job)

**Given** there is no signal
**When** I save a Visit on the Job screen
**Then** what I entered stays in the sheet with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16, T 1:06:34; MVP Scope v1.1 Non-functional requirements; UX-DR38)

**Given** the Visit was changed on another device since I opened it
**When** I save it on the Job screen
**Then** saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR21; UX-DR38)
**And** on the New Job form neither case applies to a Visit: its **Save** sends nothing, and the Visits are sent with the Job when I tap **Save** on the New Job form (BA decision, 25 Nov 2026)

**Given** another Provider's Visit
**When** it is requested
**Then** it returns not-found (NFR8; MVP Scope v1.1 Non-functional requirements)

### Story 3.4: The Job screen

As a Provider,
I want to see everything about a Job on one screen,
So that I always know where each piece of work stands and what it made.

**Acceptance Criteria:**

**Given** a Job
**When** I save the New Job form or tap the Job in the Jobs list
**Then** the Job screen (P-07) opens with "‹ Jobs" on the left, the title "Job" in the center and **…** on the right (Story 3.6); a Completed Job has no **…** (BA decision, 24 Nov 2026)
**And** it shows, from top to bottom: the Job card, Customer, Visits, Estimate, Invoice, Expenses and Profit (FR18, FR23; MVP Scope v1.1 Job card; T 1:57:01; order: BA decision, 24 Nov 2026)
**And** a Job has at most one Estimate and one Invoice (FR18; MVP Scope v1.1 Job card; M20 7:13)

**Given** the Job card
**When** it renders
**Then** it shows the Job description in bold, wrapped and never cut off, and below a line: "Created MM/DD/YYYY" on the left and the Job status chip on the right (Story 3.5) (UX-DR11; BA decision, 24 Nov 2026)

**Given** the Job is Canceled
**When** the Job screen renders
**Then** there is no "This job is canceled" banner; the red Canceled chip shows the status (BA decision, 24 Nov 2026)

**Given** the Customer part
**When** it renders
**Then** it shows the Customer's name in bold, the Customer's first phone if there is one (BA decision, 25 Nov 2026), the email, and the address of the Job; if the Job has no address, the address line isn't shown (FR18; MVP Scope v1.1 Job card; phone not required: client decision, 24 Nov 2026; BA decision, 24 Nov 2026)
**And** when the Customer has a phone, tapping it starts a call (UX-DR46)

**Given** the Visits part
**When** it renders
**Then** it shows the Job's Visits and **Add visit** as described in Story 3.3

**Given** the Job has no Estimate
**When** the Estimate part renders
**Then** it shows "No estimate yet." in a white card like the other parts of the Job screen, grey text, vertically centred, and **Add estimate** under the card (Story 4.1) (FR26; BA decision, 24 Nov 2026; card: Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card)

**Given** the Job has an Estimate
**When** the Estimate part renders
**Then** it shows "Estimate E-0001", "Created MM/DD/YYYY", the total and the status chip (Pending, Approved, Rejected or Canceled), and › on the right; a tap opens the Estimate (Epic 4) (FR40; UX-DR11; BA decision, 24 Nov 2026)

**Given** the Job has no Invoice
**When** the Invoice part renders
**Then** it shows "No invoice yet." in a white card like the other parts of the Job screen, grey text, vertically centred, and **Add invoice** under the card (Story 5.2) (FR38; BA decision, 24 Nov 2026; card: Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card)

**Given** the Job has an Invoice
**When** the Invoice part renders
**Then** it shows "Invoice I-0001", "Created MM/DD/YYYY", the total and the status chip (Pending, Rejected, Paid or Canceled), and › on the right; a tap opens the Invoice (Epic 5) (FR40; UX-DR11; BA decision, 24 Nov 2026)

**Given** the Job has no Expenses
**When** the Expenses part renders
**Then** it shows "No expenses yet." in a white card like the other parts of the Job screen, grey text, vertically centred, as "No estimate yet." and "No invoice yet.", and **Add expense** under the card, a text link on the left as **Add visit** (Story 6.3) (FR57; BA decision, 10 Dec 2026; card: Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card, BA decision, 15 Dec 2026)

**Given** the Job has Expenses
**When** the Expenses part renders
**Then** it shows each Expense with its name and amount and ›, the Total of all Expenses, and **Add expense** under the card; with more than 3 Expenses only the 3 newest show with "Show all N expenses"; a Job has up to 20 Expenses, and at 20, **Add expense** disappears (Story 6.3) (FR57; MVP Scope v1.1 Expenses on job; M20 11:33; BA decision, 10 Dec 2026)

**Given** the Job is Active, Completed or Canceled
**When** the Expenses part renders
**Then** **Add expense** is shown, and the Profit is recalculated after each change, except for a Canceled Job, which has no Profit (Story 6.5; BA decision, 18 Dec 2026) (FR57, FR58; MVP Scope v1.1 Job profit; BA decision, 24 Nov 2026)

**Given** the Job has no Invoice
**When** the Profit part renders
**Then** the Profit isn't calculated and the part shows only "The profit shows once this job has an invoice." in a white card like the other parts of the Job screen, grey text, vertically centred; an Estimate is never used (Story 6.4) (FR58; client remark, 10 Dec 2026; card: Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card)

**Given** the Job has an Invoice
**When** the Profit part renders
**Then** it shows "Invoice (before tax)" with the Invoice total before tax, in any Invoice status, "Expenses" with the Total of Expenses, and the Profit in green, the word and the amount 22 px bold; under the card, as a caption, a lock icon and "Only you see the profit.", as on the Customer card notes (BA decision, 25 Nov 2026; caption under the card: BA decision, 18 Dec 2026) (FR58, NFR11; MVP Scope v1.1 Job profit; M20 11:33; UX-DR27; BA decision, 24 Nov 2026)
**And** when the Expenses are larger than the Invoice total before tax, the result is shown as "Loss −$20.00" in red, with the word and the minus sign (UX-DR27; DESIGN.md Colors "Avoid colour as the only signal")
**And** when the Job is Canceled, the part shows only "Profit isn't counted for a canceled job.", in the same card as the other empty parts (BA decision, 18 Dec 2026; was: grey text with no card); after Move to Active the Profit is counted again from the Invoice (Story 6.5) (FR58; BA decision, 11 Dec 2026)

**Given** the Estimate, the Invoice and Expenses
**When** I want to add them
**Then** they can be added only after the Job is created, on the Job screen (FR26, FR38, FR57; MVP Scope v1.1 Job actions; M20 6:12; BA decision, 24 Nov 2026)
**And** the Job's data model and the empty states of the Estimate, Invoice, Expenses and Profit parts ("No estimate yet.", "No invoice yet.", "No expenses yet." and the Profit hint) are built now, with Epic 3; the forms come with Epics 4–6 (Stories 4.2, 5.2, 6.1, 6.2; the Profit part, Stories 6.4, 6.5) (BA decision, 25 Nov 2026)
**And** whether **Add estimate**, **Add invoice** and **Add expense** are shown before their forms exist is left to the developers (BA decision, 25 Nov 2026)

**Given** another Provider's Job
**When** it is requested
**Then** it returns not-found (NFR8; MVP Scope v1.1 Non-functional requirements)

### Story 3.5: Job statuses: Active, Completed, Canceled

As a Provider,
I want each Job to show whether it is active, completed or canceled, and to cancel a Job or bring it back,
So that my list reflects where each Job really is.

**Acceptance Criteria:**

**Given** a Job
**When** its status is shown
**Then** it has one of three statuses: **Active**, **Completed** or **Canceled**; there are no other statuses (FR20; MVP Scope v1.1 Job status; M20 5:24–5:43)

**Given** a new Job
**When** it is saved
**Then** its status is **Active** (FR20; MVP Scope v1.1 Job status; M20 5:43)

**Given** an Active Job
**When** its Invoice becomes Paid: the Customer pays through the link, or I mark a cash payment (Epic 8)
**Then** the Job becomes **Completed** automatically and moves to the Completed tab (FR21; MVP Scope v1.1 Job status; M20 5:43)
**And** the date of the payment is recorded (FR47; BA decision, 24 Nov 2026)

**Given** a Job
**When** I look for a way to complete it
**Then** I can't mark it as Completed by hand (BA decision, 24 Nov 2026)

**Given** a Completed Job
**When** I open it
**Then** it can't be edited, deleted or canceled: the Job screen has no **…** button (Story 3.6) (FR20; BA decision, 24 Nov 2026; reference fixed on 22 Dec 2026, was: FR46)

**Given** an Active Job
**When** I tap **…**
**Then** the menu shows **Cancel job** (white, red text and border) (FR20; MVP Scope v1.1 Job status; BA decision, 24 Nov 2026)
**And** when the Job can still be deleted (no Estimate and no Invoice, or only a Pending Estimate and/or a Pending Invoice, Story 3.6), the menu shows both **Delete job** and **Cancel job**, and I choose (FR25; MVP Scope v1.1 Job actions)

**Given** I tap **Cancel job**
**When** the dialog is shown
**Then** it reads "Cancel this job?" and "Its estimate and invoice will be canceled too.", with **Keep job** (blue) and **Cancel job** (white, red text and border) (UX-DR15; BA decision, 24 Nov 2026)
**And** **Keep job** changes nothing

**Given** the dialog
**When** I tap **Cancel job**
**Then** the Job becomes **Canceled** and moves to the Canceled tab, its Estimate and Invoice become Canceled automatically, and the cancel date is recorded; no success notification is shown (FR20, FR35, FR43; MVP Scope v1.1 Job status, Estimate status, Invoice status; M20 7:13; cancel date: BA decision, 24 Nov 2026)
**And** the Customer gets nothing: no email and no message (NFR20; BA decision, 24 Nov 2026)

**Given** a Canceled Job
**When** I tap **…**
**Then** the menu shows only **Move to Active** and **Back to job**: a Canceled Job can't be edited or deleted, only moved back to Active (BA decision, 24 Nov 2026)

**Given** a Canceled Job
**When** I tap **Move to Active**
**Then** at once, without a confirmation, the Job becomes **Active**, its Estimate becomes **Pending** and its Invoice **Pending**: the Customer's earlier approval no longer counts; the links show "This link has expired." until I tap **Generate link**, then the same link works 7 days again (D4 slide 11; BA decision, 7 Dec 2026) (BA decision, 24 Nov 2026)
**And** it returns to the Active tab, in the group of its next Visit, or under **Visits done** if all its Visits have passed (Story 3.7) (BA decision, 18 Dec 2026; was: Not paid)
**And** the cancel date is cleared; if the Job is canceled again, the new date is recorded (BA decision, 25 Nov 2026)

**Given** I tap **Cancel job** in the dialog or **Move to Active**
**When** there is no signal
**Then** the status doesn't change, and "Couldn't save. Check your signal and try again." shows with **Try again** (UX-DR38; BA decision, 25 Nov 2026)

**Given** I tap **Cancel job** in the dialog or **Move to Active**
**When** the Job was changed on another device since I opened it
**Then** the status doesn't change, and "This was changed on another device. Reload to see the latest." shows with **Reload** (NFR21 `[ASSUMPTION]`; UX-DR38; BA decision, 25 Nov 2026)

**Given** a Job is canceled or moved back to Active
**When** the status changes
**Then** its Visits and Expenses stay as they were (BA decision, 24 Nov 2026)

**Given** a status chip
**When** it renders
**Then** it shows the word and a colour: Active light blue (Info family), Completed green, Canceled red; the colour is never the only signal (UX-DR11; DESIGN.md Colors "Avoid colour as the only signal"; BA decision, 24 Nov 2026)
**And** on the Job screen, the chip is on the Job card, to the right of "Created MM/DD/YYYY" (Story 3.4)
**And** in the Jobs list, rows in the Active tab have no status chip; rows in the Completed tab show a green "Paid MM/DD/YYYY", and rows in the Canceled tab a red "Canceled MM/DD/YYYY" (Story 3.7)

**Given** statuses are implemented
**When** the status list is defined
**Then** the statuses and their colours are defined in one place, so they can change without touching every screen (FR20)

### Story 3.6: Edit or delete a Job

As a Provider,
I want to fix a Job's description or address, or delete a Job I created by mistake,
So that my Jobs stay accurate.

**Acceptance Criteria:**

**Given** an Active Job
**When** I tap **…** at the top right
**Then** a bottom sheet opens with the Job description at the top and: **Edit** (blue), **Delete job** (white, red text and border; only when allowed), **Cancel job** (white, red text and border; Story 3.5) and **Back to job** (outlined) (UX-DR17; MVP Scope v1.1 Job actions; BA decision, 24 Nov 2026)

**Given** a Canceled Job
**When** I tap **…**
**Then** the menu shows only **Move to Active** and **Back to job** (Story 3.5): a Canceled Job can't be edited or deleted

**Given** a Completed Job
**When** it opens
**Then** the Job screen has no **…** button: a Completed Job can't be edited, deleted or canceled (Story 3.5)

**Given** the menu
**When** I tap **Back to job**, tap outside the menu or swipe it down
**Then** the menu closes and nothing changes (MI19 2.4 §2.4; BA decision, 24 Nov 2026)

**Given** the Jobs list
**When** it renders
**Then** Job rows have no **…** button: to change or delete a Job, I open it first (BA decision, 24 Nov 2026)

**Given** the menu of an Active Job
**When** I tap **Edit**
**Then** the "Edit" sheet opens with ✕, **Cancel** and **Save** (Cancel: BA decision, 25 Nov 2026) and two fields filled in with the current values: **Job description *** and **Address** (FR18; MVP Scope v1.1 Job actions; BA decision, 24 Nov 2026)
**And** the fields follow the same rules as on the New Job form (Story 3.1): the Job description is one line of up to 100 characters, checked on **Save** with "This is too long. Please shorten it." (BA decision, 25 Nov 2026), and can't be empty or spaces only; the Address isn't required and changes only this Job
**And** the Customer can't be changed; Visits are changed on the Visit itself (Story 3.3) and Expenses on the Expense itself (Story 6.2)

**Given** valid values
**When** I tap **Save**
**Then** the sheet closes and the Job screen shows the new values; no success notification is shown (BA decision, 24 Nov 2026)

**Given** changes in the Edit sheet
**When** I tap ✕ or **Cancel**
**Then** "Discard changes?" is shown with **Keep editing** and **Discard**; without changes, the sheet closes at once (UX-DR15; MI19 2.4 §6; BA decision, 24 Nov 2026)

**Given** an Active Job with no Estimate and no Invoice, or only a Pending Estimate and/or a Pending Invoice
**When** I open the menu
**Then** **Delete job** is shown, next to **Cancel job**; I choose (FR25; MVP Scope v1.1 Job actions; M20 1:57, 5:43)
**And** this guard is the same single check used by Story 2.3, extended per Job
**And** a Job whose Estimate is Pending can be deleted even if a link was generated; the link then shows "This link has expired." (E4S 4.12; closes OQ-50 for this case)

**Given** the Job has an Estimate that isn't Pending or an Invoice that isn't Pending, for example Approved, Rejected or Paid
**When** I open the menu
**Then** **Delete job** is hidden and the Job can't be deleted (FR25; MVP Scope v1.1 Job actions)

**Given** I tap **Delete job**
**When** the dialog is shown
**Then** it has **Keep job** (blue) and **Delete job** (white, red text and border), and its text depends on what the Job has: nothing: "Delete this job?"; only Pending documents: "Delete this job? Its pending documents will be deleted too."; only Expenses: "Delete this job? Its expenses will be deleted too."; Pending documents and Expenses: "Delete this job? Its pending documents and expenses will be deleted too." (UX-DR15; BA decision, 24 Nov 2026; "pending": BA decision, 21 Dec 2026; was: "draft documents")

**Given** the dialog
**When** I tap **Delete job**
**Then** the Job, its Visits, its Pending documents and its Expenses are deleted and the Jobs list opens; no success notification is shown (FR25; MVP Scope v1.1 Job actions; M20 1:57, 5:43)
**And** **Keep job** changes nothing

**Given** a Job is deleted
**When** I open Customers
**Then** its Customer is still there, also a Customer created with **Add customer** on the New Job form (BA decision, 24 Nov 2026)

**Given** there is no signal
**When** I save the Edit sheet
**Then** what I typed stays with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16, T 1:06:34; MVP Scope v1.1 Non-functional requirements; UX-DR38)

**Given** the Job was changed on another device since I opened it
**When** I save
**Then** saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR21; UX-DR38)

### Story 3.7: Jobs list: tabs, groups and search

As a Provider,
I want to see my Jobs grouped by the next visit date and find one quickly,
So that I see what's on my plate this week and which Jobs have all their visits done but aren't paid yet.

**Acceptance Criteria:**

**Given** I tap **Jobs** in the bottom bar
**When** P-03 opens
**Then** it has the title "Jobs", the tabs **Active**, **Completed** and **Canceled** (an underline under the selected one) and a search field labelled "Search jobs" with the hint "Job, customer or address" (BA decision, 20 Dec 2026; was: "Job, customer or phone"); there is no New Job button; the notification bell sits on the right of the header (Story 6.7; BA decision, 22 Dec 2026; was: there is no notification bell until Story 6.7, Story 1.6) (FR24; MVP Scope v1.1 Job list view; M20 5:24–5:40; BA decision, 24 Nov 2026)
**And** the **Active** tab is selected (BA decision, 24 Nov 2026)
**And** there is no button to the screen with all Estimates and Invoices (client decision, 24 Nov 2026); it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79)
**And** Home, not the Jobs list, is the first screen after opening the app (Story 3.8; MVP Scope v1.1 Main page)

**Given** a row in the Active tab
**When** it renders
**Then** it shows the Job description in bold, the Customer's name, the address, the visit date (MM/DD/YYYY) and, on its own line, the purpose of that Visit, and › on the right; if the Job has no address, the address line isn't shown (FR24; UX-DR10; MVP Scope v1.1 Job list view; purpose line: BA decision, 24 Nov 2026)
**And** a long purpose takes one line and ends with "…"; the other texts wrap and are never cut off
**And** the status of the Job's Estimate and Invoice isn't shown on the row: Release 2 (MVP Scope v1.1 Postponed Functionality)

**Given** a row
**When** I tap it
**Then** the Job screen opens (Story 3.4)

**Given** the Active tab
**When** the list renders
**Then** Jobs are grouped by the date of their next Visit: **Today**, **Tomorrow**, **Later this week**, **Next week**, **Upcoming** (after next week), in this order, each with a heading; inside a group the nearest dates are at the top (FR24; MVP Scope v1.1 Job list view; M20 1:57; Upcoming: BA decision, 24 Nov 2026)
**And** the week starts on Monday: "Later this week" ends on Sunday, "Next week" is the following Monday to Sunday (BA decision, 24 Nov 2026)
**And** there are no filters and no other sorting (MVP Scope v1.1 Job list view)

**Given** an Active Job whose Visits have all passed and which isn't paid yet, also a Job without an Invoice
**When** the Active tab renders
**Then** it is shown at the bottom of the Active tab under a **Visits done** band, with the date and purpose of its last Visit; the most recent date is at the top (BA decision, 24 Nov 2026; band name (BA decision, 18 Dec 2026; Customer history_Mockups_2026.12.18.pdf; was: Not paid))
**And** the band is as wide as the Job cards, with the same rounded corners, in the warning tint, with "Visits done" in bold (BA decision, 18 Dec 2026; was: a strip across the whole column)

**Given** the Completed tab
**When** it renders
**Then** it shows Jobs whose Invoice is paid, sorted by payment date, newest first; each row shows a green "Paid MM/DD/YYYY" instead of the visit date and purpose (Story 3.5; BA decision, 24 Nov 2026)

**Given** the Canceled tab
**When** it renders
**Then** it shows canceled Jobs, sorted by cancel date, newest first; each row shows a red "Canceled MM/DD/YYYY" instead of the visit date and purpose (Story 3.5; BA decision, 24 Nov 2026)

**Given** a phone screen
**When** the list renders
**Then** about 5 Jobs fit on one screen and the rest are seen by scrolling; this is a layout target (MVP Scope v1.1 Job list view; BA decision, 24 Nov 2026)

**Given** the search field
**When** I type words from the Job description, the Customer's name or the Job address, in any order
**Then** the list of the open tab updates as I type, from the first character; the same rule as in Choose job (Story 4.14); the search looks only in the open tab (Active, Completed or Canceled) (FR12, FR24; MI19 2.4 §2.2; MVP Scope v1.1 Job list view; tab: BA decision, 24 Nov 2026; fields and word order: BA decision, 20 Dec 2026; was: the Job description or the Customer's name or phone)
**And** clearing the field shows the full list of that tab again
**And** under the search field a counter shows how many Jobs the open tab has, for example "8 jobs", and during a search how many are found, for example "1 job found" or "0 jobs found", as on the Estimates tab (Story 4.13) (BA decision, 16 Dec 2026)

**Given** a tab has no Jobs
**When** it is selected
**Then** it shows its own empty state (UX-DR39): no Active Jobs: "No active jobs yet." and "Tap Add job to create one."; no Completed Jobs: "No completed jobs yet." and "Paid jobs show up here."; no Canceled Jobs: "No canceled jobs yet." and "Jobs you cancel show up here." (BA decision, 24 Nov 2026; "yet": BA decision, 1 Dec 2026; the second line: BA decision, 22 Dec 2026)

**Given** the search finds nothing, for example "gutter"
**When** the list is empty
**Then** "No jobs found for 'gutter'." is shown, with no second line (BA decision, 24 Nov 2026; no "Check the spelling.": BA decision, 1 Dec 2026)

**Given** a 4G connection
**When** I open the Jobs list
**Then** it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`; `[OPEN — OQ-64]`)

**Given** the phone's large-text setting or 200% browser zoom
**When** Job rows render
**Then** text wraps without being cut off and without sideways scrolling, and each Job row is at least 64 px tall (NFR18; UX-DR10, UX-DR47; MVP Scope v1.1 Non-functional requirements)

**Given** the Jobs list
**When** it loads
**Then** it shows only my own Jobs (NFR8; MVP Scope v1.1 Non-functional requirements)

### Story 3.8: Home: upcoming visits

Was Story 3.6 (renumbered on 24 Nov 2026).

**User story**

As a Provider, I want the app to open on my visits for today and the next two days, so that I see where I need to be as soon as I open it.

**Acceptance criteria**

- Given the Provider is signed in, when they open the app, then Home is the first screen they see and Home is active in the bottom bar.
- Given Home, then the header shows today's date instead of a title, as a short weekday and date, for example "Mon, Nov 23", in the Provider's time zone, and the notification bell on the right (Story 6.7; BA decision, 22 Dec 2026; was: only today's date).
- Given the company profile has a business name, then above the visits Home shows "Here's what's next," with the business name under it; a long name wraps to at most 2 lines and is then cut with "…".
- Given no business name is set, then the greeting is "Here's what's next" alone.
- Given the Provider has no jobs yet, then the greeting is "Welcome," with the business name under it, or just "Welcome" if no name is set.
- Given the Provider has visits **of Active jobs** today, tomorrow or the day after tomorrow, then Home lists them under the heading "Visits in the next 3 days" one under another, nearest first; the days follow the Provider's time zone from Settings, not the phone's.
- Given a visit's end time has passed, then Home doesn't show it; a visit that is going on now is still shown.
- **Given a visit belongs to a job that is Completed or Canceled, then Home doesn't show it.**
- Given there are more visits than fit on the screen, then Home shows as many full cards as fit without scrolling (usually 4 on an ordinary phone); no card is cut off and at least one is always shown. The number is worked out again on rotation, with large text in the phone settings, and when the Paid card appears.
- Given visits are shown, then next to the heading Home shows how many visits are on the screen out of all the visits **of Active jobs** in the next 3 days, for example "4 of 5"; when all of them fit, both numbers are the same, for example "3 of 3".
- Given there are no visits in the next 3 days, then the heading has no count.
- Given a visit card, then it shows on the left the day ("Today", "Tomorrow" or "Wed, Nov 25") and the time ("8:00 AM–12:00 PM"), and on the right the visit purpose, "customer name · address" and the job name; a thin vertical line separates the two sides, and the card has no arrow; the purpose and "customer name · address" are shown in full and wrap onto more lines, and the job name takes one line, a longer one cut with "…".
- Given a visit whose end time is earlier than its start time, then it ends the next day, and the card shows the time with no next-day mark, for example "10:00 PM–1:00 AM" (BA decision, 30 Nov 2026).
- Given a visit that started yesterday and is still going on after midnight, then the card shows "Overnight" on the left instead of the day, with its time, for example "10:00 PM–1:00 AM", and it is first in the list (BA decision, 1 Dec 2026).
- Given a visit on Home, when the Provider taps it, then the Job screen of that visit opens (Story 3.4) with "‹ Home" on the left, which returns to Home.
- Given Home, when the Provider taps See all jobs under the list, then the Jobs list opens on the Active tab (Story 3.7). The button is light blue, as wide as the cards, with space above it, so a visit is never opened by mistake.
- Given the Provider has jobs but no visits **of Active jobs** in the next 3 days, then Home shows "No visits in the next 3 days." and "Tap Add job below to plan one.", with See all jobs under them.
- Given the Provider has no jobs at all, then Home shows "No jobs yet." and "Tap Add job below to create your first one."; See all jobs isn't shown.
- Given Home can't load because there is no internet, then it shows only today's date and "Couldn't load.", "Check your signal and try again." and a Try again button, with no greeting and no Paid card; a tap on Try again reloads Home.
- Given Home, then it has no button for creating a job; a job is created only with Add job in the bottom bar (Story 1.6).
- Given Home, then it shows only the signed-in Provider's own visits and invoices, never another Provider's.
- Given Home, then it shows no calendar and no weekly or monthly profit; "Profit in <Month>" with its month screen, discussed on 10 Dec 2026, is Release 2 (BA decision, 22 Dec 2026).
- (Out of the MVP: not built; BA decision, 21 Dec 2026; was: Could) Given invoices paid in the current calendar month, online or marked paid in cash, then a "Paid in &lt;Month&gt;" card at the bottom, above the bar, shows their total with tax and the number of those invoices, for example "3 invoices".
- (Out of the MVP; was: Could) Given nothing has been paid this month yet, then the card shows "$0.00" and "No invoices paid yet this month."; the total starts again from $0.00 on the 1st of each month.

## Epic 4: Estimates the Customer approves from a link

A Provider builds an Estimate for a Job, shares it with a link and gets the Customer's approval or rejection with a comment, with no sign-in for the Customer (MVP Scope v1.1 Estimates; M20 6:12–7:13). The stories below are the Epic 4 user stories approved on 1 Dec 2026 (E4S), word for word; their mockups are in stories/Story4.N_Mockups_2026.12.01.pdf.

### Story 4.1: Estimate form from a Job

As a Provider, I want to create an Estimate right from the Job, so that I can price the work on my phone in a couple of minutes.

**Acceptance Criteria:**

- Given the Estimate part of a Job with no Estimate, showing "No estimate yet." (Story 3.4), when the Provider taps **Add estimate**, then the Estimate form opens on a full screen with "‹ Job" on the left and "New estimate" as the title.
- Given the form, then it is a full screen, never a bottom sheet; pickers inside it (Item picker, the New item form, Choose job) open as bottom sheets over it.
- Given the form, then it is laid out like the page the Customer will see, top to bottom: the company block from Company profile: logo or initials, business name, phone and address; "Estimate E-0001", "Created MM/DD/YYYY" and the Job title in bold, in this order, as on the Estimate screen and the Customer's page (Stories 4.6, 4.7; BA decision, 21 Dec 2026; was: "Estimate" with the number, the Job title under it in bold, and the created date); the **For** card with the Customer's name, address and phone; the items, then **Choose items** (Story 4.2); the totals: Subtotal, the tax line and Total (Story 4.3); **Cancel** and **Save** side by side, fixed at the bottom.
- Given a new Estimate that isn't saved yet, then "Estimate" is shown with "Number and date after Save" under it, instead of the number and date, as "Invoice" on a new Invoice (BA decision, 21 Dec 2026; was: only "Number and date after Save").
- Given a new Estimate with no items, then the form looks like a blank printed form: two empty grey rows ("Item", "$0.00 × 0"), totals $0.00, **Choose items** filled blue, and **Save** inactive.
- Given the form opened from a Job, then the Customer's name, address and phone come from the Job and can't be changed on the Estimate; there is no Customer picker.
- Given a saved Estimate, then while the Estimate is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now, so a fix the Provider makes shows at once; an **Approved** Estimate keeps them, the Job title included, as they were when the Customer approved it; a **Canceled** Estimate keeps them as they were when it was canceled with its Job, and an Approved one keeps its approval data; after **Move to Active** it is Pending again and shows the current data (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Estimate was created, and the Job title was always the current one).
- Given the form has at least one Line item, then **Save** is active; when the Provider taps it, then the Estimate is saved as **Pending**.
- Given a new Estimate is saved for the first time, then it gets the next number of this Provider, E-0001, E-0002 and so on, and the created date in the Provider's time zone.
- Given a Pending Estimate was deleted, then its number is never used again, so gaps in the numbers are fine.
- Given a new Estimate opened from a Job is saved, then the Estimate screen opens (Story 4.6) with "‹ Job", the Pending label and **Generate link**; the Customer gets nothing until the Provider shares the link.
- Given the Provider has changed something, when they tap **Cancel** or "‹ Job", then the same unsaved changes question as in My Items is shown (Story 2.4, section 6); with no changes the form just closes.
- Given saving fails, then what the Provider entered stays on the screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**.

### Story 4.2: Line items on an Estimate

As a Provider, I want to add items from My Items or new ones and change their quantity, so that the Estimate lists exactly the work and parts for this Job.

**Acceptance Criteria:**

- Given the form, when the Provider taps **Choose items**, then the Item picker opens as a bottom sheet over the form with the title "Choose items" (Story 2.5).
- Given the Item picker, then it shows the search field, right under it a full-width **Add new item** button, always shown and easy to tap, then My Items A–Z, each row with a square checkbox; **Cancel** and **Save** are at the bottom.
- Given the Item picker, when the Provider taps a row, then its checkbox is ticked and the row turns light blue with a blue border; another tap unticks it. Selected items stay selected after a new search.
- Given nothing is ticked, then **Save** is inactive; it becomes active as soon as at least one item is ticked.
- Given items are ticked, when the Provider taps **Save**, then the picker closes and the items are added to the form.
- Given the Item picker, when the Provider taps **Cancel** or ✕, then the picker closes and nothing is added.
- Given items are added from the picker, then each becomes a separate Line item, in the order they were tapped. An item already on the Estimate stays in the picker, grey, and can't be ticked; ✕ on its row makes it available again; for more of it, the Provider uses + on the row (BA decision, 2 Dec 2026; was: the same item can be added again as one more Line item).
- Given the Item picker, when the Provider taps **Add new item**, then the New item form opens as a bottom sheet, the same form as in My Items (BUG-029, agreed with the client, 17 Dec 2026; was: titled "Add new item"), with **Save to My Items** ticked.
- Given the New item form, then **Save to My Items** sits on its own light blue card with a bold label and the hint "Uncheck if you need this item only once." under it (BA decision, 22 Dec 2026; was, in the app: "Uncheck for a one-time item"), whether it is ticked or not, so it doesn't blend in with the fields; a tap anywhere on the card ticks or unticks it.
- Given a new item is saved, then the Item picker comes back with the items ticked before still ticked and the new item ticked too, and the Provider taps **Save** to add them to the form; if Save to My Items is ticked, the new item is also saved to My Items; two items in My Items may have the same name with different prices.
- Given Save to My Items was ticked, when the new item is saved, then a toast "Saved to My Items." shows above the buttons for 6 seconds: a white card with a soft shadow, a green check icon and the text in bold, with no button; it is announced politely to screen readers.
- Given a Line item, then its row looks like a row in My Items: the round Type badge (**S** or **M**) on the left; the Item name in bold with the unit price under it; under the price the tax label, **Taxable** in green text on a light green fill or **Not taxable** in grey text on a light grey fill, with no outline (BA decision, 9 Dec 2026).
- Given a Line item, then on the right it has a − / + quantity stepper, and a ✕ in the top-right corner, above the stepper, so it isn't tapped by mistake when changing the quantity.
- Given a Line item, when the Provider taps + or −, then the quantity changes by 1 and the totals update at once; the quantity can't go below 1.
- Given a Line item with a quantity of 999, then + is inactive and "You can add up to 999 of one item." shows under the row (BA decision, 21 Dec 2026, as built).
- Given a Line item, when the Provider taps ✕, then the row is removed and the totals update; nothing is saved until **Save**, so **Cancel** brings it back.
- Given a Line item, then its name, unit price and tax status come from the item and aren't edited in the row; for another price the Provider adds a new item with Save to My Items unticked.
- Given Line items, then changing or removing them never changes My Items, and changes in My Items never change saved Line items.
- Given the Estimate has 20 Line items, then **Choose items** is inactive and "An estimate can have up to 20 items." is shown under it.
- Given the Item picker, when a selection would take the Estimate over 20 Line items, then the extra item isn't selected and the sheet shows "An estimate can have up to 20 items." (BA decision, 10 Dec 2026; was: "You can add N more items.")
- Given the Item picker, when the ticked items together with the Line items already on the Estimate reach 20, then **Add new item** is inactive.

### Story 4.3: Tax and totals on an Estimate

As a Provider, I want the tax and totals worked out for me from my Settings, so that the Customer sees a correct price without me doing the maths.

**Acceptance Criteria:**

- Given the form, then the tax line shows the tax name and rate from Settings, for example "Sales tax (8.25%)", and can't be changed on the Estimate; the name and rate are changed only in More → Tax & Time zone.
- Given Line items, then Subtotal is the sum of quantity × unit price of all Line items.
- Given Line items, then the tax is the rate × the sum of the **Taxable** Line items only, rounded half-up to the cent.
- Given Line items, then Total = Subtotal + tax; all three update as soon as an item is added, removed or its quantity changes.
- Given no Line item is Taxable, then the Estimate has no tax line, on the form and on the Customer's page.
- Given the Estimate has a Taxable Line item and the tax rate in Settings isn't set up or is 0%, when the Provider taps **Save**, then the Estimate isn't saved and a pop-up shows "Set up tax rate", "This estimate has taxable items, but your tax rate isn't set up yet." and one button, **Go to Settings**.
- Given the pop-up, when the Provider taps **Go to Settings**, then Tax & Time zone opens with "‹ Estimate" on the left; after saving the rate, "‹ Estimate" returns to the form with everything entered still there.
- Given a rate of 0% in Settings, then Estimates with no Taxable items save as usual.
- Given an Estimate is saved, then its tax rate is fixed on it; a later change in Settings changes a Pending Estimate only after the next Edit and Save, and never changes an Approved Estimate.

### Story 4.4: Edit and delete a Pending Estimate

As a Provider, I want to change or delete a Pending Estimate, so that I can fix mistakes before the Customer answers.

**Acceptance Criteria:**

- Given a Pending Estimate, then the Estimate screen shows **Edit** on the right of the header; when the Provider taps it, then the same form opens (Story 4.1) with the saved items and with the title "Estimate E-0001".
- Given the edit form opened from the Estimate screen, then the header shows "‹ Estimate" on the left, and a tap on it returns to the Estimate screen, with the unsaved changes question first when something has changed (Story 1.6; BUG-030, BA decision, 17 Dec 2026)
- Given the edit form, then **Save** is active only when it has at least one Line item and something has changed: the Line items, or the tax in Settings when the Estimate has a Taxable Line item (Story 4.3).
- Given the Estimate was changed on another device since the edit form opened, when the Provider taps **Save**, then the shared "changed on another device" behaviour from Story 1.7 applies (NFR21).
- Given the edit form is open and meanwhile the Customer approves or rejects the Estimate, or it is canceled, when the Provider taps **Save** or **Reload**, then the change isn't saved, the Estimate screen opens with its new status and the toast "This estimate can't be changed any more." shows with the blue "i" icon (BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026; was: the screen opened with no message).
- Given the form of a saved Pending Estimate, then it has **Delete**, a full-width button with a red outline, above Cancel and Save.
- Given a saved Pending Estimate is changed and saved, then the Estimate screen opens; the Estimate keeps its number, its created date and its link; the link shows the new version (Story 4.7).
- Given a Pending Estimate, when the Provider taps **Delete**, then a pop-up asks "Delete this estimate?" with **Keep estimate** first (filled blue, in focus) and **Delete** below it (white, red text and red border) (UX-DR15; BA decision, 7 Dec 2026; was: **Delete** and **Cancel**).
- Given the pop-up, when the Provider taps **Delete**, then the Estimate is deleted and the Provider returns to where they opened it from: the Job, which shows "No estimate yet." again, or the Estimates list.
- Given a deleted Pending Estimate that had a link, when the Customer opens the link, then they see "This link has expired." (Story 4.7).
- Given an Estimate that is Approved, Rejected or Canceled, then it has no **Edit** and no **Delete**; a Rejected one is changed only with **Revise** (Story 4.11).

### Story 4.5: One Estimate per Job

As a Provider, I want each Job to have one Estimate, so that the Job, its Estimate and its Invoice always stay together.

**Acceptance Criteria:**

- Given an **Active** Job with no Estimate and no Invoice, then the Estimate part of the Job shows "No estimate yet." and **Add estimate** (Story 4.1).
- Given a Job that has an Estimate, then the Estimate part shows one row: "Estimate E-0001", "Created MM/DD/YYYY", the total with tax, the status label and › on the right; **Add estimate** isn't shown.
- Given the Estimate row on the Job, when the Provider taps it, then the Estimate screen opens with "‹ Job".
- Given a Job that already has an Invoice, then **Add estimate** isn't shown: an Estimate can't be added after the Invoice.
- Given the Provider has opened the Estimate form from the Job and meanwhile the Job gets an Estimate or an Invoice (for example on another device), when they tap **Save** or **Reload**, then the Estimate isn't saved, the form closes and the Job shows the toast "This job already has an estimate." or "This job already has an invoice." with the blue "i" icon, as the Invoice form in Story 5.2 (BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026; was: with an Estimate, that Estimate opened with no message).
- Given the Provider has opened the Estimate form from the Job and meanwhile the Job is deleted (for example on another device), when they tap **Save** or **Reload**, then the Estimate isn't saved, the form closes and the Job screen shows "This job no longer exists.", as the Invoice form in Story 5.2 (BA decision, 16 Dec 2026; was: the "Couldn't save" banner with **Try again**).
- Given the Job's Pending Estimate is deleted, then the Job shows "No estimate yet." and **Add estimate** again.

### Story 4.6: Estimate screen and the link

As a Provider, I want to see my Estimate the way the Customer will see it and get a link to send, so that I can share it by text or email in one tap.

**Acceptance Criteria:**

- Given an Estimate, then its screen shows the status label on top and then the same page the Customer sees: the company block, "Estimate E-0001", "Created MM/DD/YYYY", the Job title in bold, the For card, the items with S/M and the tax label, Subtotal, tax and Total. There is no separate Preview.
- Given the Provider changes the Job title or address on the Job, or the Customer's name or first phone on the Customer's card, then a Pending or Rejected Estimate shows the new values on its screen and on the Customer's page; an Approved or Canceled Estimate doesn't change (BA decision, 21 Dec 2026).
- Given the Estimate screen, then the header shows "‹ Job" or "‹ Estimates", depending on where it was opened, and "Estimate E-0001" as the title.
- Given a Pending Estimate with no link yet, then **Generate link** is at the bottom.
- Given **Generate link**, when the Provider taps it, then a link is created that works for 7 days; the bottom then shows "The link works until MM/DD/YYYY." and **Copy link**.
- Given **Copy link**, when the Provider taps it, then the link is copied and the same toast "Link copied." shows above the buttons for 6 seconds; the Provider sends the link themselves by text, email or a messenger. The app doesn't send anything to the Customer.
- Given the phone doesn't let the app copy the link, when the Provider taps **Copy link**, then "Press and hold the link to copy it." and the whole link in a read-only field show right under the Estimate, so the Provider can copy it with the phone's own menu (BA decision, 21 Dec 2026, as built).
- Given an Estimate has a link, then it is one link for this Estimate: it always shows the latest version, also after changes and after Revise.
- Given 7 days have passed since **Generate link**, then the link stops working and the Pending Estimate shows **Generate link** again; a tap makes the same link work for another 7 days, and the number and status stay the same (BA decision, 7 Dec 2026; was: "the new link works for another 7 days").
- Given an Approved Estimate, then the screen has no buttons and shows an "Approved MM/DD/YYYY" row under Total, the word and the date regular, in green (BA decision, 18 Dec 2026; was "Approved on").
- Given a Rejected Estimate, then the screen shows the Customer's comment on top, for example "Linda asked: "Can you do $150?"", and **Revise** at the bottom (Story 4.11).
- Given a Canceled Estimate, then the screen has no buttons.

### Story 4.7: Customer opens the Estimate link

As a Customer, I want to open the Estimate from the link I got, so that I can see the price without creating an account.

**Acceptance Criteria:**

- Given a working link, when the Customer opens it, then the Estimate page opens with no sign-in and no account.
- Given the Estimate page, then it shows, top to bottom: the company block: logo or initials, business name, the phone as a link that starts a call, and the address; "Estimate E-0001", "Created MM/DD/YYYY" and the Job title in bold; the For card with the Customer's name, address and phone; the items, each with its S or M badge, name, "unit price × quantity" and the Taxable or Not taxable label; Subtotal, the tax line (only when something is taxable) and Total.
- Given a Pending Estimate, then **Reject** (outlined) and **Approve** (filled blue) are at the bottom (Stories 4.8, 4.9).
- Given an Estimate the Customer already answered, then the page shows the answer and no buttons (Stories 4.8, 4.9).
- Given the Provider changed the Estimate while the page is open, then a banner shows "This estimate was just updated." and "Refresh the page to see the latest version." with **Refresh**; a tap shows the latest version.
- Given a Pending Estimate, then its link works 7 days from **Generate link**; after that, or if the Pending Estimate was deleted, the page shows only "This link has expired." (BA decision, 7 Dec 2026; was: "Given the link is older than 7 days").
- Given an Approved or Rejected Estimate, then the answer, "✓ You approved this estimate on MM/DD/YYYY." or "You rejected this estimate on MM/DD/YYYY.", is always shown, with no 7-day limit, and with no buttons (BA decision, 7 Dec 2026).
- Given the Estimate is Canceled, then the page shows only "This estimate was canceled." while the Job is Canceled.
- Given the Job is moved back to Active, then the page shows "This link has expired." until the Provider taps **Generate link** (Story 4.12) (BA decision, 7 Dec 2026).
- Given the page can't load, then it shows "Couldn't load.", "Check your signal and try again." and **Try again**.

### Story 4.8: Customer approves the Estimate

As a Customer, I want to approve the Estimate in two taps, so that the work can go ahead.

**Acceptance Criteria:**

- Given a Pending Estimate on the Estimate page, when the Customer taps **Approve**, then a pop-up asks "Approve this estimate?" with the number, the business name and the total, and **Yes, approve** and **Not yet**.
- Given the pop-up, when the Customer taps **Not yet**, then nothing changes.
- Given the pop-up, when the Customer taps **Yes, approve**, then the Estimate becomes **Approved** and the page shows "✓ You approved this estimate on MM/DD/YYYY." with no buttons.
- Given the Estimate is Approved, then the Provider's Estimate screen shows the Approved label and the "Approved MM/DD/YYYY" row, with no buttons, and the Job's Estimate row shows the Approved label.
- Given the Estimate is Approved, then a **Pending** Invoice with the same items and tax is created on the Job automatically (Story 5.1).
- Given the Estimate is Approved, then the Provider gets an email (Story 4.10).
- Given an Approved Estimate, then it can't be edited or deleted; extra work found later is added to the Invoice, which can be edited.

### Story 4.9: Customer rejects the Estimate

As a Customer, I want to reject the Estimate and say what to change, so that the Provider can send me a better one.

**Acceptance Criteria:**

- Given a Pending Estimate on the Estimate page, when the Customer taps **Reject**, then a bottom sheet opens with "What would you like changed?", ✕, a text field, "Required · up to 1,000 characters" and **Send**.
- Given the sheet, then **Send** is active only when the field has text; over 1,000 characters, **Send** shows "This is too long. Please shorten it." under the field and nothing is sent.
- Given the sheet, when the Customer taps ✕, then the sheet closes and nothing changes.
- Given the sheet, when the Customer taps **Send**, then the Estimate becomes **Rejected** and the page shows "You rejected this estimate on MM/DD/YYYY." with no buttons.
- Given the Estimate is Rejected, then the Provider's Estimate screen shows the Rejected label, the comment on top, for example "Linda asked: "Can you do $150?"", and **Revise**; the Job's Estimate row shows the Rejected label.
- Given the Estimate is Rejected, then the Provider gets an email with the comment (Story 4.10).

### Story 4.10: Email to the Provider when the Customer answers

As a Provider, I want an email when the Customer approves or rejects, so that I know at once without opening the app.

**Acceptance Criteria:**

- Given the Customer approves, then the Provider gets an email at their account email with the subject "Linda Brown approved estimate E-0001" and, in the text, the Job title, the total with tax and the date.
- Given the Customer rejects, then the email has the subject "Linda Brown rejected estimate E-0001" and, in the text, the Job title, the total, the date and the Customer's comment.
- Given an email, then its text, look and the link "Open the job in HandyMate" follow Story 6.6, and an in-app notification is created (Story 6.7) (BA decision, 11 Dec 2026; was: no button, the Provider opens the app themselves).
- Given an email isn't delivered, then the in-app notification is still there (Story 6.7); nothing else happens in the MVP (bounced emails are Release 2) (BA decision, 22 Dec 2026; was: nothing else happens in the MVP).

### Story 4.11: Revise a Rejected Estimate

As a Provider, I want to change a Rejected Estimate and share it again, so that the Customer can approve the new price.

**Acceptance Criteria:**

- Given a Rejected Estimate, when the Provider taps **Revise**, then the form opens (Story 4.1) with the Customer's comment pinned on top, for example "Linda asked: "Can you do $150?"".
- Given the form opened with Revise, when the Provider taps **Save**, then the Estimate becomes **Pending** again, with the same number, the same created date and the same link.
- Given the form opened with Revise, when the Provider taps **Cancel**, then the Estimate stays **Rejected**.
- Given the form opened with Revise, then **Save** is active as soon as the form has a Line item, even with no changes, so the Provider can share the same Estimate again (BA decision, 21 Dec 2026, as built).
- Given the Estimate is no longer Rejected when the Provider taps **Save** in Revise, then the form closes to the Estimate screen and the toast "This estimate can't be revised any more." shows with the blue "i" icon (BA decision, 21 Dec 2026, as built; icon: BA decision, 23 Dec 2026).
- Given the form opened with Revise, then the header shows "‹ Estimate" on the left, and a tap on it returns to the Estimate screen, as in Story 4.4 (Story 1.6; BUG-030, BA decision, 17 Dec 2026)
- Given a revised Pending Estimate, then its link shows the new version with **Approve** and **Reject** again; a page that is open asks to refresh (Story 4.7).
- Given the form opened with Revise, when the Provider taps **Save**, then a new 7 days start; there's no need to tap **Generate link** again (BA decision, 7 Dec 2026; was: "the link's 7 days aren't extended; only Generate link starts a new 7 days").
- Given the Customer rejects again, then only the latest comment is shown, on the Estimate screen and pinned in Revise.

### Story 4.12: Estimate canceled with its Job

As a Provider, I want the Estimate to be canceled when I cancel the Job, so that the Customer never acts on something out of date.

**Acceptance Criteria:**

- Given an Active Job whose Estimate isn't Pending, when the Provider taps **…**, then the menu shows the Job title on top, **Edit**, **Cancel job** and **Back to job**; **Delete job** isn't shown (Stories 3.5, 3.6).
- Given a Job with an Estimate, when the Provider cancels the Job and confirms "Cancel this job?" / "Its estimate and invoice will be canceled too." (Story 3.5), then the Estimate becomes **Canceled**, whatever its status, Approved too; its Invoice becomes Canceled too (Epic 5).
- Given there is no separate action to cancel an Estimate, then an Estimate is canceled only with its Job.
- Given a Canceled Estimate, then it has no Edit, no Delete and no link buttons; its link shows "This estimate was canceled." (Story 4.7).
- Given a Canceled Job is moved back to Active, then the Estimate becomes **Pending** again; an earlier approval no longer counts, and the Customer has to approve again.
- Given the Job is moved back to Active, then the Estimate's link shows "This link has expired." until the Provider taps **Generate link**; then the same link works 7 days again, and the number stays the same (BA decision, 7 Dec 2026).
- Given a Job becomes Completed, then its Estimate's status doesn't change.
- Given a Job whose Estimate is Pending is deleted with **Delete job** (Story 3.6), then the Estimate is deleted with it; if a link was generated for it, the link shows "This link has expired." (Story 4.7).

### Story 4.13: Estimates list in Estimates & Invoices

As a Provider, I want to see all my Estimates in one list, so that I can find any of them without opening each Job.

**Acceptance Criteria:**

- Given More, when the Provider taps **Estimates & Invoices** (Story 1.6), then the screen opens with "‹ More", the title "Estimates & Invoices" and two tabs at the top, **Estimates** and **Invoices**; it opens on Estimates. The Invoices tab is described in Epic 5.
- Given the Estimates tab, then it lists all the Provider's Estimates of every status, each as its own card, grouped by the created date, newest first.
- Given the groups, then each has a heading: "Today", "Yesterday", then the weekday and date, for example "Wed, Nov 25".
- Given an Estimate card, then it shows the Job title in bold, which wraps; the total with tax at the top right; the Customer's name; the address, hidden when the Job has none; the number and created date, for example "E-0047 · 11/30/2026"; the status label; and › on the right.
- Given a card, when the Provider taps it, then the Estimate screen opens with "‹ Estimates" (Story 4.6); it looks the same and has the same actions as when opened from the Job.
- Given the tab, then a "Search estimates" field with a magnifier and the hint "Customer or job" is above the list, and under it a line with how many Estimates there are, for example "6 estimates", with no total.
- Given the Provider types in the search, then the list shows the Estimates whose Customer's name or Job title contains the words typed, in any order and in any case; the number isn't searched; there are no filters.
- Given a search, then the line shows how many are found, for example "1 estimate found".
- Given the search finds nothing, then the line shows "0 estimates found" and the list shows "No estimates found for 'gazebo'." (straight quotes: BA decision, 2 Dec 2026)
- Given the Provider has no Estimates, then the tab shows "No estimates yet." and "Tap Add estimate to create one.", with no line of how many there are (BA decision, 22 Dec 2026; was: "0 estimates").
- Given the tab, then **Add estimate** is pinned at the bottom (Story 4.14).

### Story 4.14: Add an Estimate from the Estimates list

As a Provider, I want to add an Estimate from the Estimates list and choose its Job there, so that I don't have to find the Job first.

**Acceptance Criteria:**

- Given the Estimates tab, when the Provider taps **Add estimate**, then the Estimate form (Story 4.1) opens with "‹ Estimates" and a **Job \*** field on top showing "Choose job ›"; the For card says "For: Customer's data appears after Job is chosen."
- Given the Job field, when the Provider taps it, then **Choose job** opens as a bottom sheet over the form, with a "Search jobs" field and the jobs as cards.
- Given Choose job, then it lists only the Provider's **Active** jobs that have **no Estimate and no Invoice**, by created date, newest first.
- Given a job card, then it shows the Job title in bold, the Customer's name, the address, and "Next visit MM/DD/YYYY · purpose" when the Job has a visit.
- Given the Provider types in the search, then the list shows jobs whose title, Customer's name or address contains the words typed (the same rule as the Jobs search, Story 3.7; BA decision, 20 Dec 2026).
- Given Choose job, then under the search field a counter shows how many jobs there are and how many are found, for example "5 jobs", "1 job found" or "0 jobs found", as on the Estimates tab (BA decision, 16 Dec 2026).
- Given the search finds nothing, then the sheet shows "No jobs found for 'gutter'." and "Jobs that already have an estimate or an invoice aren't shown." (BA decision, 2 Dec 2026)
- Given Choose job opens and no Active job is left without an Estimate and an Invoice (for example the last one got an Estimate on another device after the form opened), then the sheet shows, with no search field and no counter, the `jobs` icon in a grey circle, "No jobs without an estimate or an invoice." and "Create a new job first.", the same texts as the message after **Add estimate** (BA decision, 22 Dec 2026).
- Given Choose job, when the Provider taps a job, then the sheet closes, the Job field shows only the Job title, the Job title appears under "Estimate" in bold, and the For card fills with that Job's Customer: name, address and phone.
- Given a job is chosen, when the Provider taps the Job field again, then Choose job opens and another job can be chosen; the items stay.
- Given the form opened from the list, then **Save** is active only when a Job is chosen and there is at least one Line item.
- Given the Estimate is saved, then the Estimates list opens with the new Estimate on top; the Estimate belongs to the chosen Job, shows on that Job's screen, and the Job no longer appears in Choose job.
- Given a Job is chosen and meanwhile it gets an Estimate or an Invoice, or is canceled, completed or deleted (for example on another device), when the Provider taps **Save**, then the Estimate isn't saved, the Job field is cleared, Choose job opens again and the toast "That job can't take an estimate any more. Choose another job." shows with the blue "i" icon; the Line items stay (BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026).
- Given there is no Active job without an Estimate and an Invoice, when the Provider taps **Add estimate**, then the form doesn't open and a message shows "No jobs without an estimate or an invoice." and "Create a new job first." with one **OK** button.

**Not in the MVP** (were in this epic before 1 Dec 2026): bounced emails and Resend (was Story 4.8: nothing is emailed to the Customer); Withdraw to edit (there's no Sent status, and a Pending Estimate is edited directly); copying an Estimate.

## Epic 5: Invoices

A Provider gets an Invoice in one of three ways: automatically when the Customer approves the Estimate, with **Add invoice** in a Job without an Estimate, or from the Invoices tab of Estimates & Invoices. The Invoice is **Pending** at once and is shared by link; the Customer pays or rejects it from the link, or the Provider marks it paid in cash; a Paid Invoice is locked (D4 slides 1–11; D4 10:05–24:03; MVP Scope v1.1 Invoices). Invoice statuses: **Pending**, **Rejected**, **Paid**, **Canceled** (D4 slides 6–11).

### Story 5.1: Invoice created automatically when the Estimate is approved

As a Provider, I want the Invoice to be ready as soon as the Customer approves the Estimate, so that I can bill without retyping anything.

**Acceptance Criteria:**

- Given the Customer approves the Estimate, then the app creates an Invoice on the same Job automatically, with the Estimate's items and tax; there is no Create invoice tap (D4 slides 1, 6; D4 10:48–11:00, 14:50; FR37).
- Given the new Invoice, then it is **Pending** at once and gets the next number of this Provider, I-0001, I-0002 and so on, and the created date; it shows "Created MM/DD/YYYY · Due on receipt" (D4 slide 6; FR40).
- Given the Invoice exists, then the Estimate can't be edited any more (D4 slide 6); if the Job already has an Invoice when the Customer approves the Estimate again, no new Invoice is created (Story 5.4; BA decision, 8 Dec 2026).
- Given the Job screen, then the Invoice part shows "Invoice I-0001", "Created MM/DD/YYYY", the total and the Pending label, and › on the right; a tap opens the Invoice screen (Story 5.3) (D4 slide 6; Story 3.4).
- Given a Job, then it has one Estimate and one Invoice; the Invoice's Customer name, address and phone come from the Job and can't be edited on the Invoice (D4 slide 6; FR18, FR38).
- Given an Invoice, then while the Invoice is **Pending** or **Rejected**, it shows the Job title and address from the Job and the Customer's name and first phone from the Customer's card as they are now; a **Paid** Invoice keeps them, the Job title included, as they were when it was paid, online or in cash; a **Canceled** Invoice keeps them as they were when it was canceled with its Job; after **Move to Active** it is Pending again and shows the current data. So after the approval an Approved Estimate and a Pending Invoice can show different addresses: the Invoice isn't paid yet and must be correct (BA decision, 21 Dec 2026; was: the Customer's data was copied when the Invoice was created, from the Estimate when there was one, and the Job title was always the current one).
- Given Line items on the Invoice, then they look and work as on the Estimate (Story 4.2): changing or removing them never changes My Items, and changes in My Items never change saved Line items; there is no hint about it on the screen (D4 slide 3; BA decision, 7 Dec 2026).
- Given the tax and totals, then they work exactly as on Estimates (Story 4.3); the pop-up "Set up tax rate" says "This invoice has taxable items, but your tax rate isn't set up yet." (FR27, FR44).
- Given the Invoice, then it has no Photos: they are out of the MVP (FR39; MVP Scope v1.1 Invoice card).
- Given saving fails, then what the Provider entered stays on the screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again**; if the record changed on another device, saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR16; NFR21 `[ASSUMPTION]`; UX-DR38).
- Given another Provider's Invoice id, when it is requested, then it returns not-found (NFR8).
- Given a 4G connection, when the Provider opens the Invoice form, then it is usable within 3 s at p75 (NFR13 `[ASSUMPTION]`; `[OPEN — OQ-64]`).

### Story 5.2: Add an invoice in a Job without an Estimate

As a Provider, I want to invoice directly in the Job, skipping the Estimate, so that quick and repeat Jobs don't need an Estimate first.

**Acceptance Criteria:**

- Given an **Active** Job with no Estimate and no Invoice, then its Invoice part shows "No invoice yet." and **Add invoice** (D4 slide 1; Story 3.4).
- Given the Provider taps **Add invoice**, then the Invoice form opens on a full screen with "‹ Job" and the title "New invoice" (as Story 4.1; Story 5.7) with the Customer and the Job description taken from the Job; they can't be changed on the Invoice and there is no Customer picker (as Story 4.1); "Number and date after Save · Due on receipt" is shown until Save (D4 slide 1; D4 11:07, 12:32).
- Given a new Invoice with no items, then the form looks as in Story 4.1: two empty grey rows ("Item", "$0.00 × 0"), totals $0.00, **Choose items** filled blue, and **Save** inactive.
- Given the Provider saves the new Invoice, then the Invoice is **Pending**, gets the next number and the created date, and shows in the Job's Invoice part; the Invoice screen opens (Story 5.3) with "‹ Job", the Pending label and **Generate link**; the Customer gets nothing until the Provider shares the link (as Story 4.1) (D4 slide 1).
- Given the Job has an Invoice added this way, then its Estimate part shows "No estimate." in a white card with grey text, as the other empty parts of the Job screen (BA decision, 18 Dec 2026; was: grey text with no card), **Add estimate** isn't shown and no Estimate can be added, as for Estimates in Story 4.5 (D4 slide 1; agreed on 30 Nov 2026; BA decision, 8 Dec 2026; E4S 4.5).
- Given an Estimate that is Pending or Rejected, then no Invoice can be added directly to its Job: the Invoice part shows "No invoice yet." and **Add invoice** isn't shown; the Invoice is created when the Estimate is approved (Story 5.1) (agreed on 30 Nov 2026; BA decision, 8 Dec 2026; E4S 4.5).
- Given the Provider has opened the Invoice form from the Job and meanwhile the Job gets an Estimate or an Invoice (for example on another device), when they tap **Save** or **Reload**, then the Invoice isn't saved, the form closes and the Job shows the toast "This job already has an estimate." or "This job already has an invoice." with the blue "i" icon, as the Estimate form in Story 4.5 (BA decision, 8 Dec 2026; BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026).
- Given the Provider has opened the Invoice form from the Job and meanwhile the Job is deleted (for example on another device), when they tap **Save** or **Reload**, then the Invoice isn't saved, the form closes and the Job screen shows "This job no longer exists.", as the Estimate form in Story 4.5 (BA decision, 16 Dec 2026).
- Given a Job that already has an Invoice, then a second Invoice can't be added: **Add invoice** isn't shown (FR18).
- Given where an Invoice can be started, then it is only in a Job or from the Invoices tab (Story 5.6); not from a Customer card (D4 slide 1; BA decision, 7 Dec 2026).

### Story 5.3: Invoice screen, Generate link and Copy link

As a Provider, I want to see the Invoice as the Customer will see it and share its link, so that the Customer can pay from any app.

**Acceptance Criteria:**

- Given a Pending Invoice, then the Invoice screen shows, top to bottom: "‹ Job" (or "‹ Invoices" from the list), the title "Invoice I-0001" and **Edit** on the right of the header; the Pending label; the company block: logo or initials, business name, phone and address; "Invoice I-0001", "Created MM/DD/YYYY · Due on receipt" and the Job title in bold; the For card with the Customer's name, address and phone; the items, each with its S or M badge, name, "unit price × quantity" and the Taxable or Not taxable label; Subtotal, the tax line and Total; **Paid in cash** (outlined, full width) under Total (Story 8.9); **Generate link** (filled blue) at the bottom (D4 slides 2, 6, 10).
- Given the Provider taps **Generate link**, then **Copy link** replaces it, with the line "The link works until MM/DD/YYYY." above it, as on the Estimate screen; a tap on **Copy link** copies the link and shows the toast "Link copied." (D4 slide 6; BA decision, 8 Dec 2026).
- Given the link, then it works for 7 days from **Generate link**; the Provider shares it in any app: text, email or messenger; the app sends nothing to the Customer and there is no Sent status (D4 slide 6; FR41, FR42).
- Given the link is generated, then **Paid in cash** stays under Total: it is on every Pending Invoice, with or without a link (BA decision, 7 Dec 2026).
- Given the link, then the link rules of Story 4.7 apply: no sign-in and no account, a token, opening inside messaging and email apps, no Private notes, Expenses or Profit (NFR3, NFR9, NFR11); what the page shows by status is in Story 5.9.
- Given 7 days have passed since **Generate link**, then the link stops working and the Pending Invoice shows **Generate link** again; a tap makes the same link work for another 7 days, and the number and status stay the same, as for Estimates (Story 4.6) (BA decision, 7 Dec 2026; closes OQ-66).

**Out of the MVP (not in MVP Scope v1.1) — kept from the earlier version:**

- The "Pay directly" box ("Pay Frank's Heating & Air directly" with the phone as a large tap-to-call link and a **Call** button) and the once-per-Provider note "Linda will see your phone number to pay you directly. Want card payments? Set up in 2 minutes." with **Send anyway** (FR41 `[ASSUMPTION — OQ-8]`; UX-DR30, UX-DR42).
- Photos on C-02, bounces and Resend (FR39; MVP Scope v1.1 Invoice card, Send an invoice).
- Sending by email: **Send invoice to {Customer}** and **Send** store a Version, the status becomes Sent, and the toast reads "Invoice I-0001 sent to linda@example.com, $150.00."; from an Approved Estimate, Create invoice → Send invoice → Send is exactly 3 taps (FR41; NFR17 `[ASSUMPTION]`; `[OPEN — OQ-63]`); bounces, the "Fix email" card and Resend as in the former Story 4.8 (FR41, FR28, FR56).

### Story 5.4: Paid Invoice locked; Invoice canceled with its Job and back to Active

As a Provider, I want a paid Invoice to stay as it was paid, and the Invoice to follow the Job when I cancel it or bring it back, so that the Customer always sees the right bill.

**Acceptance Criteria:**

- Given a Paid Invoice, then it can't be edited, canceled or deleted, and its screen has no buttons (D4 slides 7, 10; FR46).
- Given a Job with an Invoice that isn't Paid, when the Provider cancels the Job (Story 3.5), then the Invoice becomes **Canceled** automatically; there is no separate Void action (FR43; MVP Scope v1.1 Invoice status).
- Given a Job whose Invoice is Paid, then the Job is Completed and can't be canceled (Story 3.5).
- Given a Canceled Job, when the Provider taps **…** and then **Move to Active**, then, with no pop-up, the Job becomes **Active** and its Estimate and Invoice become **Pending**; the Estimate's earlier approval no longer counts (D4 slide 11; D4 23:09–23:45; Story 3.5).
- Given the Job is back to Active, then the Invoice's link shows "This link has expired." until the Provider taps **Generate link**; then the **same link** works again for 7 days, and the number stays the same (D4 slide 11).
- Given the Job is back to Active and already has an Invoice, then the Estimate no longer changes the Invoice: when the Customer approves the Estimate again, no new Invoice is created; when they reject it, the Invoice stays Pending; the Invoice can be paid whatever the Estimate's status (BA decision, 8 Dec 2026).
- Given the Job has an Invoice and its Estimate is Pending or Rejected, then the Estimate screen has no **Edit** or **Revise** and shows under the header the grey line "To change this estimate, delete the invoice first."; after the Invoice is deleted (Story 5.8), **Edit** or **Revise** is back (BA decision, 8 Dec 2026).

**Out of the MVP (MVP Scope v1.1 Invoice status: "Canceled – automatically when job is manually moved to Canceled") — kept from the earlier version:**

- Given a Draft or Sent Invoice, when the Provider taps Void and confirms, then it becomes Void, its link shows "This invoice was canceled. …", and the Job can get a new Invoice (FR43 `[ASSUMPTION]`; UX-DR43).
- Given a Paid or Void Invoice, then Void isn't offered on Paid; a Void Invoice offers only Copy (FR43, FR46; UX-DR41).

### Story 5.5: Invoices list in Estimates & Invoices

As a Provider, I want to see all my Invoices in one list, so that I can find any of them without opening each Job.

**Acceptance Criteria:**

- Given Estimates & Invoices (Story 4.13), when the Provider taps the **Invoices** tab, then it lists all the Provider's Invoices of every status, each as its own card (D4 slide 1).
- Given the tab, then the cards are grouped by the created date, newest first, with the headings "Today", "Yesterday", then the weekday and date, for example "Wed, Nov 25", as on the Estimates tab (Story 4.13; BA decision, 7 Dec 2026).
- Given an Invoice card, then it shows the Job title in bold, which wraps; the total with tax at the top right; the Customer's name; the address, hidden when the Job has none; the number and created date, for example "I-0003 · 11/23/2026"; the status label; and › on the right (D4 slide 1).
- Given a card, when the Provider taps it, then the Invoice screen opens with "‹ Invoices" (Story 5.3); it looks the same and has the same actions as when opened from the Job.
- Given the tab, then a "Search invoices" field with a magnifier and the hint "Customer or job" is above the list, and under it a line with how many Invoices there are, for example "3 invoices", with no total (D4 slide 1).
- Given a search, then it works as on the Estimates tab (Story 4.13): the Customer's name or Job title, any order and case, "1 invoice found", "0 invoices found" and "No invoices found for 'gazebo'." (D4 17:23–18:03).
- Given the Provider has no Invoices, then the tab shows "No invoices yet." and "Tap Add invoice to create one.", with no line of how many there are (as Story 4.13; BA decision, 22 Dec 2026; was: "0 invoices").
- Given the tab, then **Add invoice** is pinned at the bottom (Story 5.6) (D4 slide 1).
- Copying an Invoice is out of the MVP.

### Story 5.6: Add an invoice from the Invoices list

As a Provider, I want to add an Invoice from the Invoices list and choose its Job there, so that I don't have to find the Job first.

**Acceptance Criteria:**

- Given the Invoices tab, when the Provider taps **Add invoice**, then the form "New invoice" opens with "‹ Invoices" and a **Job \*** field on top showing "Choose job ›"; "Number and date after Save · Due on receipt"; the For card says "For: Customer's data appears after Job is chosen."; two empty grey rows ("Item", "$0.00 × 0"), as in Story 4.1 (BA decision, 9 Dec 2026); totals $0.00, **Choose items** filled blue and **Save** inactive (D4 slide 1).
- Given the Job field, when the Provider taps it, then **Choose job** opens and lists only the Provider's **Active** jobs that have **no Estimate and no Invoice** (D4 17:23–17:44).
- Given a job is chosen, then the Customer's name, address and phone and the Job description are filled in, and the other fields are ready to be filled (D4 17:44–18:03).
- Given Choose job, its search, "no match" message, changing the job and the message when there is no job to choose, then they work as in Story 4.14, with the same texts (D4 17:23–18:03 "the same flow as we have for the estimates").
- Given the form opened from the Invoices list, then **Save** is active only when a Job is chosen and there is at least one Line item, as in Story 4.14.
- Given a Job is chosen and meanwhile it gets an Estimate or an Invoice, or is canceled, completed or deleted (for example on another device), when the Provider taps **Save**, then the Invoice isn't saved, the Job field is cleared, Choose job opens again and the toast "That job can't take an invoice any more. Choose another job." shows with the blue "i" icon; the Line items stay, as in Story 4.14 (BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026).
- Given the Invoice is saved, then the Invoices list opens with the new Invoice on top; it is **Pending**, belongs to the chosen Job, shows on that Job's screen, and that Job's Estimate part shows "No estimate." with no **Add estimate**, as Story 5.2 (D4 slide 1).

### Story 5.7: Edit a Pending Invoice, choose and add items

As a Provider, I want to change a Pending Invoice and its items, so that the bill matches the work done.

**Acceptance Criteria:**

- Given a Pending Invoice, when the Provider taps **Edit** in the header, then the Invoice form opens with the title "Invoice I-0001" and the saved items (as Story 4.4; BA decision, 8 Dec 2026); each line has − / + for the quantity and × to remove it; **Choose items** opens the Item picker; **Delete**, a full-width button with a red outline, is under the totals (Story 5.8); **Cancel** and **Save** are at the bottom (D4 slide 2).
- Given the edit form opened from the Invoice screen, then the header shows "‹ Invoice" on the left, and a tap on it returns to the Invoice screen, as in Story 4.4 (Story 1.6; BUG-030, BA decision, 17 Dec 2026)
- Given the Item picker, then it is a bottom sheet "Choose items" with "Search items", **Add new item** and My Items A–Z; a tap selects an item and a tap again unselects it; several items can be selected at once; **Save** adds each one as a new line; an item already on the Invoice is grey and can't be selected again, as Story 4.2 (D4 slide 2; as Story 4.2; BA decision, 2 Dec 2026).
- Given a Line item, then only the quantity changes; the name, price and tax come from My Items (D4 slide 2; FR27).
- Given an Invoice, then it has up to 20 Line items; nothing is saved until **Save** (D4 slide 2).
- Given the Invoice has 20 Line items, then **Choose items** is inactive and "An invoice can have up to 20 items." is shown under it; in the Item picker, a selection that would take the Invoice over 20 Line items isn't selected and the sheet shows "An invoice can have up to 20 items." (as Story 4.2; BA decision, 10 Dec 2026).
- Given the Item picker, when the Provider taps **Add new item**, then the same form as in My Items opens with **Save to My Items** ticked; the same name with another price is fine; for another price on this Invoice only, the Provider unticks Save to My Items; when it is ticked, the toast "Saved to My Items." shows (D4 slide 3; as Story 4.2).
- Given Line items, then changing or removing them never changes My Items (D4 slide 3; Story 4.2).
- Given the edit form, then **Save** is active as in Story 4.4.
- Given the Invoice was changed on another device since the edit form opened, when the Provider taps **Save**, then the shared "changed on another device" behaviour from Story 1.7 applies (NFR21).
- Given the edit form is open and meanwhile the Customer pays or rejects the Invoice, or it is marked paid in cash or canceled, when the Provider taps **Save** or **Reload**, then the change isn't saved, the Invoice screen opens with its new status and the toast "This invoice can't be changed any more." shows with the blue "i" icon, as in Story 4.4 (BA decision, 16 Dec 2026; icon: BA decision, 23 Dec 2026; was: the screen opened with no message).
- Given the Provider has changed something, when they tap **Cancel**, then the same unsaved changes question as in My Items is shown (Story 4.1).
- Given the Invoice is saved, then the Invoice screen opens; the Invoice stays **Pending**, with the new total, the same number and the same link; the link shows the new version (D4 slides 2, 3, 9).

### Story 5.8: Delete a Pending Invoice and add it again

As a Provider, I want to delete a Pending Invoice and make a new one, so that I can start the bill again.

**Acceptance Criteria:**

- Given a Pending Invoice, then **Delete** is only in its form (Story 5.7); a Rejected or Paid Invoice can't be deleted (D4 slide 4).
- Given the Provider taps **Delete**, then a pop-up asks "Delete this invoice?" with **Keep invoice** first (filled blue, in focus) and **Delete** below it (white, red text and red border) (D4 slide 4; UX-DR15).
- Given the pop-up, when the Provider taps **Keep invoice**, then nothing changes.
- Given the pop-up, when the Provider taps **Delete**, then the Invoice is deleted and the Provider returns to where they opened it from: the Job, which shows "No invoice yet." again, or the Invoices list (D4 slides 4, 5).
- Given a deleted Invoice that had a link, when the Customer opens the link, then they see "This link has expired." (D4 slide 4).
- Given the Job's Estimate is Approved and its Invoice was deleted, then the Invoice part shows "No invoice yet." and **Add invoice** again; a tap creates a new **Pending** Invoice at once with the approved Estimate's items and tax, with nothing to type again (D4 slide 5; D4 13:37–15:36).
- Given the new Invoice, then it gets a new number, for example I-0002; the number of a deleted Invoice is never used again (D4 slide 5; FR40).
- Given the Estimate, then it stays locked: it is approved. Then the Invoice works as usual: Edit, Generate link or Paid in cash (D4 slide 5).

### Story 5.9: Customer opens the Invoice link and pays

As a Customer, I want to open the Invoice from the link and pay it, so that I don't need to arrange another meeting to pay.

**Acceptance Criteria:**

- Given a working link, when the Customer opens it, then the Invoice page opens with no sign-in and no account (D4 slide 6).
- Given the Invoice page, then it shows, top to bottom: the company block: logo or initials, business name, the phone as a link that starts a call, and the address; "Invoice I-0001", "Created MM/DD/YYYY · Due on receipt" and the Job title in bold; the For card with the Customer's name, address and phone; the items, each with its S or M badge, name, "unit price × quantity" and the Taxable or Not taxable label; Subtotal, the tax line and Total (D4 slides 6, 7).
- Given a Pending or Rejected Invoice, then its page shows the current Job title and address and the Customer's current name and first phone; after it is paid, the page keeps them as they were at the payment (Story 5.1; BA decision, 21 Dec 2026).
- Given the items, then the S badge is amber and the M badge is blue, as in My Items and on the Invoice form; Taxable is green text on a light green fill and Not taxable is grey text on a light grey fill, with no outline (BA decision, 9 Dec 2026).
- Given a Pending Invoice, then **Reject** (outlined) and **Pay $187.43** (filled blue, with the total) are at the bottom (D4 slides 6, 7).
- Given the Customer taps **Pay $187.43**, then the simulated Payment page opens (Story 8.2); after **Pay** there, the Invoice becomes **Paid** and the page shows "✓ You paid this invoice on MM/DD/YYYY." (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") with no buttons (D4 slide 7; D4 19:25–19:49; BA decision, 7 Dec 2026).
- Given the Invoice is Paid, then the Provider's Invoice screen shows the Paid label and a "Paid MM/DD/YYYY" row under Total, with no buttons; the Job becomes **Completed**; the Provider gets an email (Story 8.3) (D4 slide 7).
- Given the link states (BA decision, 7 Dec 2026, the same as Estimates, Story 4.7):
  - Pending: the link works 7 days from **Generate link**; after that, or if the Invoice was deleted, the page shows only "This link has expired.";
  - Paid: the answer is always shown, with no 7-day limit: "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY."), with no buttons;
  - Rejected: the answer is always shown: "You rejected this invoice on MM/DD/YYYY.", with no buttons;
  - Canceled: the page shows "This invoice was canceled." while the Job is Canceled;
  - after Revise: Pending again, with the same number and link, and Save starts a new 7 days (Story 5.11);
  - the Job back to Active: "This link has expired." until the Provider taps **Generate link**; then the same link works 7 days again, with the same number (Story 5.4).
- Given the Provider changed the Invoice while the page is open, then a banner shows "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**; a tap shows the latest version (D4 slide 9). While the banner shows, and while Refresh reads, **Pay** and **Reject** are inactive, so the Customer never pays or rejects an old version (BA decision, 21 Dec 2026; the code has only **Pay** inactive).
- Given the page can't load, then it shows "Couldn't load.", "Check your signal and try again." and **Try again** (as Story 4.7).

### Story 5.10: Customer rejects the Invoice

As a Customer, I want to reject the Invoice and say what to change, so that the Provider can correct it.

**Acceptance Criteria:**

- Given a Pending Invoice on the Invoice page, when the Customer taps **Reject**, then a bottom sheet opens with "What would you like changed?", ✕, a text field, "Required · up to 1,000 characters" and **Send**; it works as in Story 4.9 (D4 slide 8).
- Given the sheet, when the Customer taps **Send**, then the Invoice becomes **Rejected** and the page shows "You rejected this invoice on MM/DD/YYYY." with no buttons (D4 slide 8; D4 18:58–20:45).
- Given a Rejected Invoice, then the Provider's Invoice screen shows the comment on top, for example "Linda asked: "Can you do $170?"", the Rejected label and only **Revise** (D4 slide 8).
- Given the Invoice is Rejected, then the Provider gets an email with the comment and an in-app notification (Stories 6.6, 6.7) (D4 slide 8; FR56).
- Given the Job's Invoice part, then it shows the Rejected label.

### Story 5.11: Revise a Rejected Invoice

As a Provider, I want to change a Rejected Invoice and have the Customer see it at the same link, so that the Customer can pay the corrected bill.

**Acceptance Criteria:**

- Given a Rejected Invoice, when the Provider taps **Revise**, then the Invoice form opens (Story 5.7) with the Customer's comment pinned on top (D4 slide 9; D4 21:25 "all the same process as we described before for the estimates").
- Given the form opened with Revise, then **Save** is active when it has at least one Line item, as Story 4.1, also with no changes (BA decision, 7 Dec 2026).
- Given the form opened with Revise, when the Provider taps **Save**, then the Invoice is **Pending** again, with the same number and the **same link**; Save starts a new 7 days, so there is nothing to send again and the screen shows **Copy link** (D4 slide 9; D4 21:30–21:48).
- Given the form opened with Revise, when the Provider taps **Cancel**, then the Invoice stays **Rejected**.
- Given the Invoice is no longer Rejected when the Provider taps **Save** in Revise, then the form closes to the Invoice screen and the toast "This invoice can't be revised any more." shows with the blue "i" icon, as Story 4.11 (BA decision, 21 Dec 2026, as built; icon: BA decision, 23 Dec 2026).
- Given the form opened with Revise, then the header shows "‹ Invoice" on the left, and a tap on it returns to the Invoice screen, as in Story 5.7 (Story 1.6; BUG-030, BA decision, 17 Dec 2026)
- Given the Customer's page is open, then it shows "This invoice was just updated. Refresh the page to see the latest version." with **Refresh**; after a tap, the latest version with **Reject** and **Pay** (D4 slide 9; D4 21:58–22:19).
- Given one link, then it always shows the latest version (D4 slide 9).
- Given the Customer rejects again, then only the latest comment is shown, on the Invoice screen and pinned in Revise (as Story 4.11).
- Given a Rejected Invoice the Customer then pays in cash, then the Provider taps **Revise** and **Save**, and the Pending Invoice can be marked with **Paid in cash** (Story 8.9) (BA decision, 7 Dec 2026).

### Story 5.12: Before and After Photos on an Invoice — Out of the MVP (MVP Scope v1.1)

Out of the MVP: MVP Scope v1.1 Invoice card says "Add photos – Out of scope". The text is kept.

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

## Epic 6: Expenses, Job Profit and notifications

A Provider can log what a Job cost and see its Profit, the product's reason to exist, and gets an email and an in-app notification when a Customer answers or pays. Stories 6.1–6.7 are the Epic 6 user stories of 11 Dec 2026 word for word (stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md; mockups stories/Epic6_Mockups_2026.12.11/), based on the plan reviewed with the client on 10 Dec 2026. The monthly Profit on Home is not part of Epic 6 (Story 3.8). The this-week and this-month overview is out of the MVP (Story 6.8).

### Story 6.1: Add an expense to a Job

As a Provider, I want to note what a Job cost me, like a part or fuel, so that I know what the Job really made.

**Acceptance Criteria:**

- Given the Expenses part of a Job (Story 6.3), when the Provider taps **Add expense**, then the "New expense" sheet opens as a bottom sheet over the Job: the title "New expense" on the left, ✕ on the right, no grab bar and a line under the title, as the New visit sheet (BUG-029, agreed with the client, 17 Dec 2026; was: "Add expense").
- Given the sheet, then it has exactly two fields, both required and marked with an asterisk: **Expense name \*** and **Amount \***, and **Cancel** and **Save** side by side at the bottom. There is no date, no Visit, no receipt photo and no category.
- Given Expense name on New expense, then the grey hint under it reads "What you paid for, like mulch or fuel."
- Given Amount on New expense, then the grey hint under it reads "The amount you paid, including tax."
- Given Expense name, then it is one line of up to 100 characters, any characters; spaces at the start and end are removed on Save.
- Given the 100-character limit, then it is checked on **Save**, as for the Customer name, the Job description and the Visit purpose: typing and pasting aren't cut off, and a longer name shows the error below and isn't saved.
- Given Amount, then it shows "$" and opens the number keypad; it takes up to $999,999.99 with 2 decimals; a letter, a minus sign, a third decimal or a value above $999,999.99 can't be typed, so no message is needed for them.
- Given the Provider taps **Save** and a field is wrong, then the error shows under that field in place of its hint, as in My Items: regular red text with a red ⓘ before it; the field gets a red border, and nothing is saved:
  - Expense name empty or only spaces: "Add an expense name.";
  - Expense name over 100 characters: "This is too long. Please shorten it.";
  - Expense name with a line break: "Keep the expense name on one line.";
  - Amount empty or $0.00: "Enter an amount more than $0."
- Given an error is shown, then it updates while the Provider types and goes away once the field is right; **Save** stays active, as in My Items.
- Given both fields are right, when the Provider taps **Save**, then the sheet closes, the new expense is added at the bottom of the Expenses list, and the Total and the Profit change at once (Stories 6.3, 6.4). No message is shown.
- Given the Provider has typed something, when they tap **Cancel** or ✕, then "Discard changes?" / "Your changes will be lost." asks with **Keep editing** (blue, first) and **Discard** (white, red text and border), as in My Items; with nothing typed the sheet just closes.
- Given the Job is Active, Completed or Canceled, then expenses can be added (up to 20, Story 6.3).
- Given saving fails, then a red banner shows at the top of the sheet, as in My Items: a red ⓘ, "Couldn't save. Check your signal and try again. Nothing you typed is lost." and the **Try again** link inside the banner; what the Provider typed stays on the sheet.
- Given Save can't be done because the Job changed on another device (it already has 20 expenses there, or the Job or the expense was deleted), then the sheet closes and the Job screen reads the Job again, with no extra message, as the Visit sheet does: **Add expense** is gone at 20, a deleted expense is no longer in the list, and a deleted Job shows "This job no longer exists."; this also applies to Edit expense (Story 6.2) (BA decision, 21 Dec 2026, as built).
- Given any Customer page, link or email, then no expense ever appears.
- Given another Provider's Job or expense id, when it is requested, then it returns not-found.

### Story 6.2: Edit and delete an expense

As a Provider, I want to fix or remove an expense, so that the Job's cost stays right.

**Acceptance Criteria:**

- Given an expense row on the Job (Story 6.3), when the Provider taps it, then the "Edit expense" sheet opens with the same two fields filled in, with no grey hints, and **Delete** under the fields: a full-width button with a red outline.
- Given Edit expense, then the field rules and errors are the same as on New expense (Story 6.1).
- Given the Provider changes a field and taps **Save**, then the sheet closes and the row, the Total and the Profit change at once. No message is shown.
- Given the Provider has changed something, when they tap **Cancel** or ✕, then the same "Discard changes?" question as in Story 6.1 is shown; with no change the sheet just closes.
- Given the Provider taps **Delete**, then a pop-up asks "Delete this expense?" with the line "It will be removed from this job." (as for a Visit), and **Keep expense** (blue, first, in focus) and **Delete** (white, red text and border) under it.
- Given the pop-up, when the Provider taps **Keep expense**, then nothing changes and the Edit expense sheet stays open.
- Given the pop-up, when the Provider taps **Delete**, then the expense is deleted, the sheet closes, and the list, the Total and the Profit change at once.
- Given the delete fails, then the expense isn't deleted and "Couldn't delete. Check your signal and try again." shows with **Try again**, the same text as for every failed delete (UX-DR38; BA decision, 21 Dec 2026).
- Given the Job is Active, Completed or Canceled, then its expenses can be edited and deleted.
- Given a Job is deleted (Story 3.6), then its expenses are deleted with it.

### Story 6.3: Expenses on the Job screen

As a Provider, I want to see a Job's expenses and their total without a long list, so that the Job screen stays short on my phone.

**Acceptance Criteria:**

- Given the Job screen (Story 3.4), then it has the part "Expenses" after the Invoice part and before the Profit part.
- Given a Job with no expenses, then the part shows "No expenses yet." in a white card like the other parts of the Job screen, grey text, vertically centred, as "No estimate yet." and "No invoice yet." (Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card, BA decision, 15 Dec 2026), and **Add expense** under the card: a text link on the left, as **Add visit**.
- Given a Job with expenses, then each expense is a row with its name on the left and the amount with › on the right; the rows are in the order they were added, the newest at the bottom; the last row is **Total**, the sum of all the expenses; **Add expense** is under the card.
- Given a Job with more than 3 expenses, then only the 3 newest rows are shown, and under them the row "Show all N expenses ⌄", for example "Show all 8 expenses ⌄"; the Total still counts all of them.
- Given "Show all N expenses", when the Provider taps it, then the whole list opens in place on the Job screen and the row reads "Show fewer ⌃"; a tap on it folds the list back to 3 rows.
- Given a Job with 20 expenses, then **Add expense** disappears, as **Add visit** does at 5 Visits, with no extra message; the expenses can still be edited and deleted, and after a Delete **Add expense** is back.
- Given amounts, then they use US format: "$1,240.00".

### Story 6.4: Job Profit

As a Provider, I want each Job to show what it made after my expenses, so that I finally know whether the Job was worth it.

**Acceptance Criteria:**

- Given the Job screen, then it has the part "Profit" after Expenses.
- Given the Job has an invoice in any status, Pending, Rejected or Paid, then the Profit part shows:
  - "Invoice (before tax)" with the invoice subtotal, which is the invoice total without the sales tax;
  - "Expenses" with the total of all the Job's expenses, $0.00 when there are none;
  - the result: "Profit $120.00" in green, or, when the expenses are bigger than the invoice before tax, "Loss −$20.00" in red, always with the word and the minus sign; the word and the amount 22 px bold, the same size for Profit and Loss;
  - under the card, not in it, a caption: a lock icon and "Only you see the profit." (BA decision, 18 Dec 2026).
- Given the Job has no invoice, whether it has nothing yet, only an estimate or only expenses, then the Profit part shows only the line "The profit shows once this job has an invoice." with no numbers, in a white card like the other parts of the Job screen, grey text, vertically centred (Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card). The estimate is never used for the Profit.
- Given the Job has no expenses but has an invoice, then the Profit equals the invoice before tax.
- Given the invoice or an expense is saved, added or deleted, then the Profit changes at once.
- Given the invoice is Paid, then the Profit stays and still changes when expenses are added, edited or deleted later.
- Given the result, then there is no "Expected" label and no forecast: the word is always "Profit" or "Loss".
- Given an invoice of a Job is deleted (Story 5.8 in the Epic 5 stories), then the Profit part goes back to "The profit shows once this job has an invoice." until a new invoice appears.
- Given any Customer page, link or email, then the Profit never appears.

### Story 6.5: Profit of a canceled Job and after Move to Active

As a Provider, I want a canceled Job not to show a profit it will never make, and to get the Profit back if I bring the Job back, so that the numbers are always real.

**Acceptance Criteria:**

- Given a Canceled Job, then the Profit part shows only the line "Profit isn't counted for a canceled job.", with no numbers, no Profit and no Loss, in the same white card with grey text as the other empty parts (BA decision, 18 Dec 2026; was: grey text with no card).
- Given a Canceled Job, then its expenses stay on the Job and can be added, edited and deleted (Stories 6.1, 6.2); they don't count anywhere.
- Given a Canceled Job is moved back to Active (Story 3.5), then its estimate and invoice become Pending, and the Profit is counted again from the invoice with all the expenses, as in Story 6.4; nothing is typed again.
- Given the Job is back to Active and the Provider deletes its invoice to change the estimate ("To change this estimate, delete the invoice first.", Story 5.4 in the Epic 5 stories), then the Profit part shows "The profit shows once this job has an invoice."
- Given the Customer then approves the estimate and a new invoice is created with a new number (Story 5.1 in the Epic 5 stories), then the Profit is counted from the new invoice.

### Story 6.6: Emails to the Provider

As a Provider, I want an email when a customer answers or pays, so that I know at once without opening the app.

**Acceptance Criteria:**

- Given one of these customer actions, then the Provider gets one email right after it:
  - the Customer approves an estimate: subject "Linda Brown approved estimate E-0001";
  - the Customer rejects an estimate: subject "Linda Brown rejected estimate E-0001";
  - the Customer rejects an invoice: subject "Linda Brown rejected invoice I-0001";
  - the Customer pays an invoice through the link: subject "Linda Brown paid invoice I-0001".
- Given the subject, then it uses the Customer's full name as saved on the document (BA decision, 15 Dec 2026; was: as saved in Customers) and the document number.
- Given the email, then it is sent from "HandyMate" to the Provider's account email.
- Given the event, then the sentence of the email and the line before the link are (BA decision, 21 Dec 2026, as built; was: examples only):
  | Event | Sentence | Line before the link |
  |---|---|---|
  | Estimate approved | "Linda Brown approved estimate E-0001. The invoice is ready in the app." | "See the estimate and the invoice in the job:" |
  | Estimate rejected | "Linda Brown rejected estimate E-0001 and asked for a change." | "Revise the estimate in the job:" |
  | Invoice rejected | "Linda Brown rejected invoice I-0001 and asked for a change." | "Revise the invoice in the job:" |
  | Invoice paid | "Linda Brown paid invoice I-0001. The job is now Completed." | "See the job and its profit:" |
- Given the email body, then it has, top to bottom:
  - "Hello,";
  - one sentence on what happened, for example "Linda Brown approved estimate E-0001. The invoice is ready in the app." or "Linda Brown paid invoice I-0001. The job is now Completed.";
  - a box with Job (the Job title), Customer, Total (with tax) and the date of the answer or payment ("Approved", "Rejected" or "Paid" with MM/DD/YYYY in the Provider's time zone), and for a rejection the Customer's comment;
  - what to do next, for example "Revise the estimate in the job:", and under it the link **Open the job in HandyMate**;
  - the sign-off "Thanks," and "The HandyMate team";
  - nothing after the sign-off (BA decision, 15 Dec 2026; was: a small line at the end: "You get this email because Frank's Heating & Air uses HandyMate.", with the business name from Company profile).
- Given the link **Open the job in HandyMate**, when the Provider taps it, then the Job screen of that Job opens:
  - if the Provider isn't signed in, the sign-in screen opens first, and after signing in the same Job opens, not Home;
  - if the Job was deleted, the Job screen shows "This job no longer exists.", as in Stories 4.5 and 5.2;
  - the link holds only the address of the Job, never a sign-in token, so a forwarded email doesn't open the account.
- Given the email, then the link is plain text, not a button, and it is the only link in the email.
- Given the Provider's own actions, such as Paid in cash, Cancel job, Delete or Revise, then no email is sent.
- Given any of these events, then the Customer gets no email: the Customer only ever gets links.
- Given the email can't be sent, then the customer's action is still saved, and the in-app notification (Story 6.7) is still created.

### Story 6.7: Notifications in the app

As a Provider, I want to see in the app what my customers did, so that I don't miss an answer or a payment even if I don't check my email.

**Acceptance Criteria:**

- Given one of the four events in Story 6.6, then a notification is created for the Provider at the same moment as the email.
- Given the bell in the header of a tab screen (Home, Jobs, Customers, More; Story 1.6), when there are new notifications, then a red dot shows on the bell, with no number; with no new notifications, there is no dot (Notifications mockups approved by the client, 15 Dec 2026; was: a red badge with the number, "9+" above 9).
- Given the bell, when the Provider taps it, then the "Notifications" screen opens with "‹ <previous screen>" on the left (it replaces today's "Coming soon" message).
- Given the Notifications screen, then it lists only the new notifications, newest first, each as a card with:
  - one sentence, for example "Linda Brown approved estimate E-0001 · $187.43";
  - the Job title under it;
  - for a rejection, the start of the Customer's comment on one line, cut with "…", in straight quotes as on the Estimate and Invoice screens (EXPERIENCE.md "Quotes"; BUG-035, 18 Dec 2026);
  - the time: "Today, 9:14 AM", "Yesterday, 6:40 PM", then "11/21/2026, 9:14 AM", in the Provider's time zone.
- Given the list is shown on the screen, then all its notifications become read at once and the red dot on the bell goes away; a list that failed to load marks nothing read (Notifications mockups approved by the client, 15 Dec 2026; BA decision, 22 Dec 2026, per the team's answer; was: when the list opens).
- Given a card, then it can't be tapped: it is only shown in the list (Notifications mockups approved by the client, 15 Dec 2026; was: a tap opens the estimate or invoice).
- Given the Provider leaves Notifications in any way (See all estimates & invoices, Back, a tab at the bottom, closing the app), then the read notifications disappear and the next time the list shows only the notifications that came after (Notifications mockups approved by the client, 15 Dec 2026).
- Given no new notifications, then the screen shows a bell icon, "No new notifications." and "We'll tell you when a customer replies or pays." (Notifications mockups approved by the client, 15 Dec 2026; was: "No notifications yet.").
- Given the list can't load, then it shows "Couldn't load.", "Check your signal and try again." and **Try again**, outlined, as on the other lists.
- Given the Notifications screen, then **See all estimates & invoices**, a light blue button across the screen as See all jobs on Home, is pinned above the bottom menu: the list scrolls under it; it is there with new notifications, with none and when the list can't load, because Estimates & Invoices has no direct way from Home (Notifications mockups approved by the client, 15 Dec 2026).
- Given the Provider taps **See all estimates & invoices**, then Estimates & Invoices opens on the Estimates tab, the same screen as from More: "‹ More" on top and More highlighted at the bottom; it isn't a separate screen and there is no way back to Notifications (Notifications mockups approved by the client, 15 Dec 2026).
- Given the Notifications list is still loading, then **See all estimates & invoices** is inactive, so no notification is marked read before the Provider sees it; it works again once the list, the empty state or the error shows (BA decision, 21 Dec 2026, as built).
- Given a document whose status changed to Approved, Rejected or Paid (the same events as the notifications), then a red dot shows on its tab, Estimates or Invoices, each separately; the dot goes away once the Provider opens that tab and comes back only with a new change; there is no dot on More at the bottom or in the More menu (Notifications mockups approved by the client, 15 Dec 2026; built, 23 Dec 2026; was: if there is time).
- Given the Provider's own actions, then no notification is created (as in Story 6.6).
- Given another Provider's notifications, then they are never shown.

### Story 6.8: Profit overview for this week and this month — Out of the MVP (MVP Scope v1.1)

Out of the MVP: MVP Scope v1.1 has only Job profit ("Profit is calculated automatically in specific job") and no weekly or monthly overview. The pilot signal about opening the weekly and monthly Profit `[OPEN — OQ-46]`. The text is kept.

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
**Then** it shows the headline "This week you made $920.20", then "6 jobs completed · Invoiced $1,240.00 · Expenses $310.00 · Payment fees $9.80" (FR59 `[ASSUMPTION — OQ-5]`; EXPERIENCE.md Flow 6; UX-DR45)
**And** it counts Jobs **Completed** in the period by their completion date, each with all its Expenses whatever their date; a Completed Job with no Invoice counts $0 invoiced (FR59 `[ASSUMPTION — OQ-5]`)
**And** a week runs Monday to Sunday and both periods use my time zone (FR59 `[ASSUMPTION]`; NFR6)

**Given** Expenses dated in the period on Jobs not counted above that are Canceled or have no Invoice
**When** the overview renders
**Then** they show as a separate line "Costs on unbilled jobs: $22.00 (not included above)" (FR59 `[ASSUMPTION — OQ-5]`)

**Given** the list of counted Jobs
**When** I scroll
**Then** each row shows the Customer, Job title and its Profit, for example "Gutter cleaning – Pine St: $8.00", and tapping opens P-07 (FR59; UX-DR27)

**Given** no Job was completed in the period
**When** the tab loads
**Then** I see "No completed jobs this week yet. Completed jobs and their profit will show here." (EXPERIENCE.md P-20 empty)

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

## Epic 7: Calendar — Release 2

**Release 2 (MVP Scope v1.1 Postponed Functionality: the month calendar is replaced by the simpler Upcoming visits list on the main page; M20 19:39–21:24).** A Provider can see Visits on a simple month and day calendar that opens the Job. Visits on a Job moved to Epic 3 (Story 3.3), and upcoming Visits are shown on Home (Story 3.8). The day view goes with the month view.

### Story 7.1: Add, edit and delete Visits on a Job — moved to Story 3.3

Moved to Epic 3 as Story 3.5, now Story 3.3 (MVP Scope v1.1 Job card; M20 20:03).

### Story 7.2: Calendar month view — Release 2 (MVP Scope v1.1 Postponed)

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
**Then** I see "No visits this month. Add a visit from a job." (EXPERIENCE.md P-05 empty)

**Given** the Visits fail to load
**When** the grid is shown
**Then** it shows "Couldn't load visits" with **Try again** (EXPERIENCE.md P-05 error)

**Given** a 4G connection
**When** I open the Calendar (where it opens from is decided in Release 2; there's no Calendar tab, Story 1.6; BA decision, 22 Dec 2026; was: the Calendar tab)
**Then** the month grid is usable within 3 s at p75; the grid renders first and the dots fade in when Visits arrive (NFR13 `[ASSUMPTION]`; EXPERIENCE.md P-05 loading)
**And** only the shown month's Visits are fetched

**Given** the reference
**When** the calendar is designed
**Then** it stays "not like Google": no week view, no drag-and-drop, only month and day (T 1:02:40; EXPERIENCE.md Inspiration, Workiz)

### Story 7.3: Calendar day view and opening the Job — Release 2 (MVP Scope v1.1 Postponed)

As a Provider,
I want to tap a day and see its visits in order, then jump to the Job,
So that my day is planned without the notepad.

**Acceptance Criteria:**

**Given** P-05
**When** I tap a day
**Then** the P-06 day sheet lists that day's Visit cards in time order, each with the time window in body-strong, then the Customer, Address, purpose and Job title, and the Job status chip (BA decision, 22 Dec 2026; was: Visit type) (FR61; T 1:02:40, T 1:58:34; UX-DR32); the time is a window with a start and an end time (Story 3.3; BA decision, 24 Nov 2026)

**Given** a Visit whose Job is Completed or Canceled
**When** it is listed
**Then** its card is greyed out (subtle fill, ink-secondary text) and the chip still shows its word (FR61 `[ASSUMPTION]`; UX-DR32)

**Given** a day with no Visits
**When** I tap it
**Then** the sheet reads "No visits on Thu, 11/05/2026." (EXPERIENCE.md P-06 empty)

**Given** a Visit card
**When** I tap it
**Then** P-07 for its Job opens (FR62, T 1:02:40)

**Given** the day sheet is loading for more than 300 ms or fails
**When** I tap a day
**Then** skeleton cards show, or "Couldn't load" with **Try again** (UX-DR37; EXPERIENCE.md P-06)

**Given** the phone's large-text setting or 200% browser zoom
**When** the day sheet shows Visit cards
**Then** text wraps without truncation or horizontal scroll, and each card stays a tap target of at least 48 × 48 px (NFR18 `[ASSUMPTION]`; UX-DR47)

## Epic 8: Getting paid (simulated)

The Customer pays from the Invoice link on a simulated Payment page, or the Provider marks a cash payment; the Invoice turns Paid, the Job Completed, and the Provider gets an email. Real card payments, Payout account, refunds and duplicates are Release 2, and real card payments are the first priority if time allows (MVP Scope v1.1 Getting paid (simulated), Postponed Functionality; M20 9:17–11:19, 21:47, 22:08). Was: "Getting paid online": a Provider connects their own Payout account so Customers pay by card from the Invoice link; payments, refunds, disputes and duplicate payments flow back automatically.

### Story 8.1: Connect a Payout account ("Get paid by card") — Release 2 (MVP Scope v1.1 Postponed)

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

**Given** the first-send note from Story 5.3
**When** I have no Payout account
**Then** it now also offers **Set up card payments**, which opens P-24 (UX-DR42 `[ASSUMPTION]`)

**Given** any gateway credentials or account ids
**When** they are stored
**Then** no card data is ever stored or handled by our servers (NFR10 `[ASSUMPTION]`)

### Story 8.2: Customer pays the Invoice on the Payment page (simulated)

As a Customer,
I want to pay the Invoice from the link,
So that I don't have to arrange another meeting to pay.

**Acceptance Criteria:**

**Given** C-02 for a Pending Invoice
**When** I tap **Pay $150.00**
**Then** a simple Payment page opens with **Pay** and **Cancel** (FR47; UX-DR29; MVP Scope v1.1 Customer pays the invoice, Invoice (Customer's flow))
**And** the page shows the title "Payment"; a card with the business name, "Invoice I-0001 · <Job title>", "Amount to pay" and the amount, and the lines "This is a test payment." and "No real money is charged."; **Cancel** and **Pay** at the bottom; if the payment fails, a red banner "Couldn't pay." "Check your signal and try again." shows on top and **Pay** becomes **Try again** (BA decision, 21 Dec 2026, as built; OQ-62 closed for the Payment page; was: the page's texts and look were open under OQ-62)

**Given** the Payment page
**When** I tap **Pay**
**Then** the Invoice becomes Paid, the Job becomes Completed and the Provider gets an email (Story 8.3) (FR47, FR48, FR21; MVP Scope v1.1 Customer pays the invoice)
**And** the date and time of the payment are recorded (FR47; MVP Scope v1.1 Customer pays the invoice)
**And** Pay is a form submission (POST), never a result of just opening the link (NFR9 `[ASSUMPTION]`)

**Given** the Payment page
**When** I tap **Cancel**
**Then** I return to the Invoice and nothing changes (FR47; UX-DR43; MVP Scope v1.1 Customer pays the invoice)

**Given** a Paid Invoice
**When** I open its link again
**Then** it shows "✓ You paid this invoice on 11/05/2026.", or "✓ You paid this invoice in cash on 11/05/2026." after **Paid in cash** (BA decision, 22 Dec 2026; was: "✓ Paid 11/05/2026.") with no buttons, always, with no 7-day limit (FR48; UX-DR43; D4 slide 7; BA decision, 7 Dec 2026)

**Given** the simulated payment
**When** it is built
**Then** no real money moves, no payment provider is used and no card data is asked for; the full user flow works as in a real app, and the Payment page can later be replaced by Stripe without changing the rest (MVP Scope v1.1 Customer pays the invoice; NFR10)

**Release 2 (MVP Scope v1.1 Postponed Functionality: real card payments).** The criteria below are kept from the earlier version for Release 2.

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

### Story 8.3: Invoice Paid: Job Completed and email to the Provider

As a Provider,
I want a payment to mark the Invoice paid and complete the Job by itself,
So that my records update without me doing anything.

**Acceptance Criteria:**

**Given** the Customer taps **Pay** on the Payment page (Story 8.2), or I tap **Paid in cash** (Story 8.9)
**When** the payment is recorded
**Then** the Invoice becomes Paid; its link shows "✓ You paid this invoice on MM/DD/YYYY." (paid online) or "✓ You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") with no buttons, and my Invoice screen shows a "Paid MM/DD/YYYY" row under Total, or "Paid in cash MM/DD/YYYY" (FR48; MVP Scope v1.1 Invoice status; D4 slides 7, 10)
**And** the Job changes to Completed automatically, moves to the Completed tab with the payment date, and can no longer be edited, deleted or canceled (FR21, T 1:58:34; MVP Scope v1.1 Job status; Story 3.5)
**And** the Paid Invoice can't be edited, canceled or deleted (FR46; Story 5.4)

**Given** the Invoice is paid through the link
**When** it is processed
**Then** I get an email "Linda Brown paid invoice I-0001" and an in-app notification, as in Stories 6.6 and 6.7 (FR56; MVP Scope v1.1 Email notifications, In-app notifications, Customer pays the invoice; M20 13:37, 15:58; BA decision, 11 Dec 2026)
**And** the Job Profit includes the Invoice (FR58)

**Given** a Paid Invoice on P-14
**When** it renders
**Then** it shows the Paid label and has no buttons: no Edit, Cancel or Delete (FR46; UX-DR41; D4 slides 7, 10)

**Release 2 (MVP Scope v1.1 Postponed Functionality: real card payments).** The criteria below are kept from the earlier version for Release 2; the Payments log and the Profit overview are out of the MVP, and the "Needs you" card is out of the MVP.

**Given** the gateway sends a payment-succeeded event
**When** our server receives it
**Then** the event's signature is verified, and an event already processed is ignored, so each event is processed exactly once (NFR10 `[ASSUMPTION]`; addendum)
**And** an automated test replays the same event twice and checks that one Payment exists

**Given** a verified event for the amount of the paid checkout session
**When** it is processed
**Then** the Invoice becomes Paid, every other open checkout for it is canceled, and its link shows "Paid on {date}" (FR48 `[ASSUMPTION]`)
**And** the Job changes to Completed with the completion date recorded (FR21, T 1:58:34)
**And** the Customer gets the gateway's receipt (FR49, T 1:17:54)

**Given** the Payment is stored
**When** I open the Payments log
**Then** it shows method **Card** and "Fee $4.65" from the gateway (FR55, T 1:38:39; BR-5, T 1:09:19; our fee is $0, BR-4, T 1:07:40)
**And** the Job Profit and Profit overview include the Payment fee (FR58, FR59 `[ASSUMPTION — OQ-5]`)

**Given** the Invoice is paid online
**When** it is processed
**Then** I get the email "Linda Brown paid invoice I-0001" and the in-app notification, as in Stories 6.6 and 6.7 (FR56; BA decision, 22 Dec 2026; was: a Notification and email "Linda paid Invoice I-0001, $150.00." and a green "Needs you" card with **Open**, FR56 `[ASSUMPTION — OQ-13]`, UX-DR12)

**Given** a Paid online Invoice on P-14
**When** it renders
**Then** the line reads "Paid invoices are locked. Refunds are made in your payment account." and only Copy is in More actions (FR46 `[ASSUMPTION]`; UX-DR41)

### Story 8.4: Checkouts follow Invoice changes — Release 2 (MVP Scope v1.1 Postponed)

As a Customer,
I want an old payment page to stop working when the Invoice changes,
So that I never pay the wrong amount.

**Acceptance Criteria:**

**Given** a Sent Invoice with an open checkout session
**When** the Provider taps Edit (FR42) or Void (FR43)
**Then** the open checkout session is canceled at the gateway before the status changes (FR42, FR43 `[ASSUMPTION]`)

**Given** a canceled checkout
**When** the Customer tries to complete it
**Then** no charge is taken; a payment the gateway still reports for a non-open Invoice is never applied as a second payment (FR48, FR54 `[ASSUMPTION]`)

### Story 8.5: Payout account restricted — Release 2 (MVP Scope v1.1 Postponed)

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

### Story 8.6: Refunds and disputes — Release 2 (MVP Scope v1.1 Postponed)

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

### Story 8.7: Possible duplicate payment — Release 2 (MVP Scope v1.1 Postponed)

As a Provider,
I want to be warned when a customer paid twice,
So that I can refund them before they complain.

**Acceptance Criteria:**

**Given** an Invoice already Paid or Void
**When** an online payment for it arrives
**Then** the Payment is still logged, the Invoice status doesn't change, and it is flagged **Possible duplicate payment** (FR54 `[ASSUMPTION]`; UX-DR11)
**And** I get a Notification and an amber "Needs you" card with **Open** (FR56; UX-DR12)
**And** P-14 shows the warning banner "Linda may have paid twice: $150.00 by card on 11/06/2026. Refund it in your payment account." with a link (FR54; UX-DR41)

### Story 8.8: Payments log — Out of the MVP (MVP Scope v1.1)

Out of the MVP: the Payments log is not in MVP Scope v1.1. The text is kept.

As a Provider,
I want one list of every payment I've received online,
So that I can see who paid what and how.

**Acceptance Criteria:**

**Given** More → Profit & payments (P-20)
**When** I select the **Payments** tab
**Then** every Payment and refund is listed newest first: line 1 Customer and Invoice number; line 2 date, method "Card" and the Payment fee; amount on the right; refunds as "−$45.00" in ink with "Refund", never red (FR55, T 1:38:39; UX-DR10)
**And** with none: "No payments yet." (EXPERIENCE.md P-20 empty)
**And** the **Payments** tab is added next to the Profit tab from Story 6.8 (UX-DR8)

**Given** the log
**When** I look for an export
**Then** there is none in the product (FR55; T 1:38:39, T 1:42:34)

### Story 8.9: Mark an Invoice as paid in cash

As a Provider, I want to mark an Invoice as paid when the Customer pays me in cash or by check, so that the Job is completed and its Profit is right.

**Acceptance Criteria:**

- Given a Pending Invoice, with or without a link, then **Paid in cash**, an outlined full-width button, is under Total (D4 slides 6, 10; BA decision, 7 Dec 2026).
- Given the Provider taps **Paid in cash**, then a pop-up asks "Paid in cash?" with "Invoice I-0001 for Total $187.43", **Yes, paid** and **Cancel** (D4 slide 10).
- Given the pop-up, when the Provider taps **Cancel**, then nothing changes.
- Given the pop-up, when the Provider taps **Yes, paid**, then the Invoice becomes **Paid**, with a "Paid in cash MM/DD/YYYY" row under Total, the date of the tap, and no buttons; the Job becomes **Completed** (D4 slide 10; D4 22:23–23:04; FR51, FR48, FR21).
- Given a Paid Invoice, then it is locked as in Story 5.4 and the mark can't be undone (D4 slide 10).
- Given the Customer pays by check, then the Provider uses the same **Paid in cash**; there is no separate check action (BA decision, 7 Dec 2026).
- Given a Rejected Invoice the Customer then pays, then the Provider taps **Revise** and **Save** first (Story 5.11) (BA decision, 7 Dec 2026).
- Given the Paid invoices total on Home, then it counts the Invoice (Story 3.8; out of the MVP, BA decision, 21 Dec 2026; was: Could) (FR67; MVP Scope v1.1 Paid invoices total).

## Epic 9: Trial, Subscription and Read-only mode — Release 2

**Release 2 (MVP Scope v1.1 Postponed Functionality: Subscription and paying for the app; Read-only mode after the trial; M20 11:19, 17:42).** The MVP is a free pilot (MVP Scope v1.1 The goal). Trial `[OPEN — OQ-55]`.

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
**Then** it is canceled in exactly 3 taps with no confirm dialog (FR7 `[ASSUMPTION]`; UX-DR44; open as UX-6)
**And** P-25 shows "Canceled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** (EXPERIENCE.md Trial table)

**Given** I tap **Keep my subscription** before the period ends
**When** it is saved
**Then** the cancellation is undone and renewal continues (EXPERIENCE.md Interaction Primitives `[ASSUMPTION]`)

**Given** the paid period ends after canceling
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

## Epic 10: Admin: complaints and account blocking — Release 2

**Release 2 (MVP Scope v1.1 Postponed Functionality: Admin tool; M20 17:42).**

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
**Then** every open checkout session is canceled at the gateway and Subscription billing stops (FR63 `[ASSUMPTION — OQ-11]`)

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
