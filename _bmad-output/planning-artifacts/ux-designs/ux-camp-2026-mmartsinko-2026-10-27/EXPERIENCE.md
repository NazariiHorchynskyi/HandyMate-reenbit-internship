---
name: HandyMate
status: draft
created: '2026-10-27'
updated: '2026-12-22'
sources:
  - _bmad-output/planning-artifacts/stories/Epic4_Estimates_User_Stories_2026.11.30.md # Epic 4 user stories, approved 1 Dec 2026; cited as "E4S 4.n"
  - _bmad-output/planning-artifacts/stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md # Epic 6 user stories, 11 Dec 2026 (Expenses, Job Profit, notifications); cited as "Epic 6 stories, 11 Dec 2026"; mockups in stories/Epic6_Mockups_2026.12.11/
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md # version 9, FR-1..FR-68, NFR-1..NFR-26, UJ-1..UJ-7; the copy at docs/discovery/27-10-26/prd.md is version 3
  - _bmad-output/planning-artifacts/Decisions_meeting_2026.10.30.md # 30 Oct 2026 client meeting
  - _bmad-output/planning-artifacts/#1 Additional answers.md # follow-up answers and team decisions after 30 Oct
  - _bmad-output/planning-artifacts/Tax settings_2026.11.02.md # client's written tax answers
  - _bmad-output/planning-artifacts/#2_Decisions_meeting_2026.11.05.md # 5 Nov 2026 client meeting; cited as "M05 D-n"
  - _bmad-output/planning-artifacts/#2_Client Meeting_2026.11.05.pdf # slides shown on 5 Nov 2026; cited as "M05 slide n"
  - _bmad-output/planning-artifacts/#2_Client meeting notes_2026.11.05.md # 5 Nov 2026 transcript; cited as "M05 hh:mm:ss"
  - _bmad-output/planning-artifacts/#3_Decisions_meeting_2026.11.12.md # 12 Nov 2026 client meeting; cited as "M12 D-n"
  - _bmad-output/planning-artifacts/#3_Client Meeting Pres_2026.11.12.pdf # slides shown on 12 Nov 2026; cited as "M12 slide n"
  - _bmad-output/planning-artifacts/#3_Client Meeting Notes_2026.11.12.md # 12 Nov 2026 transcript; cited as "M12 hh:mm:ss"
  - _bmad-output/planning-artifacts/Updated error messages_2026.11.13.md # QA findings on Story 1.2; cited as "EM13 §n"
  - _bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md # Stories 2.4–2.5 approved by the client 2026-11-19; cited as "MI19 2.x §n"; its "Note for Estimates and Invoices" is cited as "MI19 Note"
  - _bmad-output/planning-artifacts/MVP Scope_2026.11.20.md # MVP Scope v1.1, agreed with the client on 20 Nov 2026; cited as "MVP Scope v1.1 <row or section>"
  - _bmad-output/planning-artifacts/Meeting with client_MVP_2026.11.21.md # 20 Nov 2026 client meeting transcript; cited as "M20 mm:ss"
  - _bmad-output/planning-artifacts/#6_Client Meeting Pres_2026.12.04.pdf # Invoices slides approved at the 4 Dec 2026 client meeting; cited as "client meeting #4, 4 Dec 2026"
  - _bmad-output/planning-artifacts/#6_Client Meeting Notes_2026.12.04.md # 4 Dec 2026 transcript
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/addendum.md
  - _bmad-output/planning-artifacts/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md
  - docs/tnovik-module-4/EXPERIENCE.md # module-4 team spec; screens and flows kept are listed under Foundation
  - docs/discovery/27-10-26/raw notes.docx # 26 Oct 2026 discovery call
---

# HandyMate: experience spine

> How the product works: surfaces, flows, states, interactions and accessibility. How it looks lives in [DESIGN.md](DESIGN.md), and this file refers to its tokens as `{path.to.token}`. Product scope and rules live in the PRD. This file adds behaviour only and cites PRD IDs (FR, NFR, BR, UJ, OQ).
>
> **"T 13:20"** is a timestamp in the client call. **`[ASSUMPTION]`** marks a UX default written by the AI agent while drafting the documents, which the client hasn't stated; each one is indexed at the end. Glossary terms (Job, Visit, Version, Customer link…) follow PRD §3.
>
> **Release 2** and **Out of the MVP** mark what MVP Scope v1.1 moves out of the first release; those parts are kept here for later. **`[OPEN — OQ-xx]`** marks a point the sources leave open; the question is in PRD §11.

## Foundation

**Form factor:**
- A responsive web app, designed mobile-first (NFR-1, T 39:18, T 1:41:20).
- **The phone is the main device.** The Provider works on site and shares Documents from the phone (T 1:39:53). A desktop is secondary and is used for the same tasks, with more room. Photos are out of the MVP (MVP Scope v1.1 Invoice card).
- The design starts at **360 px** wide.
- No native app. Installing as a PWA is the developers' call (NFR-2).

**Two audiences, two surfaces:**

| Surface | Who | Entry | Login |
|---|---|---|---|
| **Provider app** | The Provider, about 60, not comfortable with technology (T 1:21:49) | Bookmark or home-screen icon | Yes |
| **Customer pages** | The Customer: homeowner, spouse, property manager (T 1:10:10) | A Customer link the Provider shares in any app (text, messenger, email) (M20 7:13) | **Never** (T 1:43:24) |
| Admin tool | The client's staff | Internal URL | Separate, with two-factor authentication (FR-64). Release 2 (MVP Scope v1.1 Postponed Functionality) |

**The three design principles**, from what the client said about the users:
1. **"As easy as texting"** (client brief):
   - A Customer page is one screen, with one obvious button and nothing to sign up for.
   - Sharing a Document is like sharing any link: generate it, copy it, paste it into a message (MVP Scope v1.1 Send an estimate).
2. **Built for someone around 60 in a van** (T 1:21:49, T 16:35):
   - large text, large buttons, every icon labelled with words;
   - one main action per screen;
   - no hidden gestures, no hamburger menus, no jargon.
3. **As few steps as possible** (T 1:21:49, T 47:21):
   - Approved Estimate to sent Invoice takes at most 3 taps (NFR-17). The Invoice is now created automatically on approval (MVP Scope v1.1 Invoice management and actions), so how this rule reads is open `[OPEN — OQ-63]`.
   - Forms ask only for what's needed now; everything else is optional and can be added later.

**UI system:** none named. The developers choose the front-end technology (T 39:18). `DESIGN.md` defines the tokens, and any component library must be restyled to match them `[ASSUMPTION]`.

**Taken from the module-4 spec** (`docs/tnovik-module-4/EXPERIENCE.md`), by the user's decision on 10/28/2026. The rest of that spec wasn't adopted. Its terms are mapped to our PRD Glossary: Operator → Provider, Inspection → Estimate visit, Catalog → My Items on screen (MI19 2.4).

| Module-4 item | Here | Note |
|---|---|---|
| UX-1: bottom bar Jobs · Calendar · Customers · More | Navigation | Replaced by Home · Jobs · Add job · Customers · More (MVP Scope v1.1 App navigation) |
| UX-13, S-05: Jobs is the home screen | P-03 Jobs list | Replaced: Home (P-27) is the first screen (MVP Scope v1.1 Main page) |
| S-07 Estimate editor, S-09 Invoice editor | P-11, P-12 | Replace our shared Document editor |
| S-08 Estimates list in More | P-18 | Replaced: one Estimates and Invoices screen (MVP Scope v1.1 Job list view). It's no longer reached from the Jobs list (client decision, 24 Nov 2026); it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79) |
| UX-2: "New Estimate" always at hand | P-07 | Replaced: Estimates are created inside a Job (MVP Scope v1.1 Job actions; M20 6:12) |
| UX-5: confirm before sending, showing the email | Send confirmation sheet | Obsolete: Documents aren't emailed (MVP Scope v1.1 Send an estimate) |
| F-1: one end-to-end first-Job story | Flow 0 | Flows 1–7 stay, traced to UJ-1–UJ-7 |

## Information Architecture

### Provider app: navigation

**Navigation by screen size** (MVP Scope v1.1 App navigation; M20 1:57):
- **Phone and tablet (< 1024 px):** a bottom tab bar with **five labelled items**: Home, Jobs, **Add job** (in the middle), Customers, More. Each has an icon **and** a word; icons are never shown alone. Add job is a blue pill button with the label "Add job" (BA decision, 24 Nov 2026).
- **Desktop (≥ 1024 px):** the same items in a side bar.
- Tabs appear as their screens are delivered (MVP Scope v1.1 App navigation).
- No hamburger menu and no drawer. The client accepted this (M05 D1).
- The active tab and the active sub-tab (for example the **Active** tab on Jobs) are highlighted, so the Provider always sees where they are (M05 00:19:04).

| Tab | Purpose | Main FRs |
|---|---|---|
| **Home** | The first screen after opening the app: scheduled Visits for the next 3 days, today included; "Paid in <Month>" is out of the MVP (BA decision, 21 Dec 2026; was: Could); "Profit in <Month>" with its month screen, discussed on 10 Dec 2026, is Release 2 (BA decision, 22 Dec 2026) | FR-66, FR-67 |
| **Jobs** | Job list: Active / Completed / Canceled tabs, Active Jobs grouped by the date of their next Visit, search in the open tab. No link to the Estimates and Invoices screen (client decision, 24 Nov 2026); it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79) | FR-24 |
| **Add job** | Opens the New Job form; the only way to create a Job | FR-18, FR-68 |
| **Customers** | Customer list and Customer cards; **Add customer** | FR-11–FR-15 |
| **More** | Two groups: **Work** (Estimates & Invoices, My Items) and **Settings** (Company profile, Tax & Time zone, Account); each row a blue line icon, its name and ›, no hint (Story 1.6) | FR-1, FR-3, FR-4, FR-16, FR-36 |
| **Calendar** (Release 2) | Postponed (MVP Scope v1.1 Postponed Functionality: Month calendar). There's no Calendar tab in the MVP; upcoming Visits are on Home | FR-60–FR-62 |

**Header (every Provider screen):** the screen title on the left; Home shows today's date instead, for example "Tue, Dec 1". One level down, "‹ <previous screen>" on the left, for example "‹ Home", "‹ Jobs", "‹ More" or "‹ Estimates" (Story 1.6). On the Job screen, "‹ Jobs" sits on the left, the title "Job" in the center and **…** on the right; forms have ✕ at the top right (BA decision, 24 Nov 2026). On the tab screens (Home, Jobs, Customers, More) the notification bell sits on the right, with a red dot, no number, while there are new notifications; it opens P-04 (Epic 6 stories, 11 Dec 2026; red dot: Notifications mockups approved by the client, 15 Dec 2026). Nothing else sits in the header: there is no hamburger menu, no side drawer and no Calendar tab (Story 1.6, 1 Dec 2026; was: no notification bell, Story 1.6).

**Depth:** every surface is at most two taps from a tab, plus sheets `[ASSUMPTION]`.

### Provider app: surfaces

| ID | Surface | Reached from | Purpose | PRD |
|---|---|---|---|---|
| P-01 | Sign up / Sign in / Reset password / Verify email | Landing page, email link | Get in | FR-1, FR-63 |
| P-02 | Onboarding: one screen with two fields | After sign-up | Business name and phone, nothing else; both are required (BA decision, 21 Dec 2026); can be skipped | FR-2 |
| P-03 | **Jobs list** | Jobs tab | Title "Jobs", tabs **Active** (selected on open), **Completed** and **Canceled** with an underline under the selected one, and a search field; no New Job button, no **…** on rows; the notification bell on the right of the header (Epic 6 stories, 11 Dec 2026; was: no bell, Story 1.6); and no Estimates and Invoices entry (client decision, 24 Nov 2026); it is in More → **Estimates & Invoices** (E4S 4.13; closes OQ-79). **Active:** Jobs grouped by the date of their next Visit: Today, Tomorrow, Later this week, Next week, Upcoming (after next week), nearest first; the week starts on Monday. Jobs whose Visits have all passed and that aren't paid (also without an Invoice) sit at the bottom under a **Visits done** band (BA decision, 18 Dec 2026; was: Not paid), with their last Visit, most recent first. **Completed:** by payment date, newest first. **Canceled:** by cancel date, newest first. **Row:** the Job description in bold, the Customer's name, the address (the line is hidden when the Job has none), the visit date and, on its own line, the purpose of that Visit (one line, ending with "…" when long), and ›; Completed rows show a green "Paid MM/DD/YYYY" and Canceled rows a red "Canceled MM/DD/YYYY" instead of the visit date and purpose. About 5 Jobs on a phone screen is a layout target; the rest by scrolling. **Search:** the words typed, in any order, in the Job description, the Customer's name or the Job address, as the Provider types, only in the open tab, the same as Choose job (MVP Scope v1.1 Job list view; M20 1:57, 5:24–5:40; BA decision, 24 Nov 2026; fields and word order: BA decision, 20 Dec 2026; was: the Job description or the Customer's name or phone) | FR-24 |
| P-04 | Notifications | The bell in the header of a tab screen, with a red dot (no number) while there are new ones | Only the new Notifications, newest first, as cards: one sentence ("Linda Brown approved estimate E-0001 · $187.43"), the Job title and the time; for a rejection the start of the comment. They become read once the list is shown, and a list that failed to load marks nothing read (BA decision, 22 Dec 2026, per the team's answer; was: when the list opens); they disappear when the Provider leaves it; a card can't be tapped. **See all estimates & invoices** is pinned above the bottom menu and opens Estimates & Invoices as from More ("‹ More") (Notifications mockups approved by the client, 15 Dec 2026). The header shows "‹ <tab>" and the bar marks the tab whose bell was tapped; with none, Home (BA decision, 21 Dec 2026, as built) | FR-56 |
| P-05 | Calendar month. **Release 2** (MVP Scope v1.1 Postponed Functionality) | Decided in Release 2: there's no Calendar tab (BA decision, 22 Dec 2026; was: Calendar tab) | Dots on days that have Visits | FR-60 |
| P-06 | Calendar day sheet. **Release 2** (MVP Scope v1.1 Postponed Functionality) | Tap a day | Visit cards in time order | FR-61, FR-62 |
| P-07 | **Job detail** (the Job screen) | A Job row; Save on P-28; a Visit on Home (with "‹ Home" to go back; BA decision, 30 Nov 2026) | From top to bottom: the Job card (the Job description in bold, never cut off; "Created MM/DD/YYYY" and the Job status chip), Customer (name in bold, the Customer's first phone if there is one (BA decision, 25 Nov 2026), the email, and the Job's address; the address line is hidden when the Job has none), Visits, Estimate, Invoice, Expenses and Profit. **Add visit**, **Add estimate**, **Add invoice** and **Add expense** sit inside their own parts; there's no sticky action bar. The **…** menu at the top right holds the actions by status; a Completed Job has no **…** (actions by status, below). The Estimate and Expenses are added only here, after the Job is created; an Invoice is added here or from the Invoices tab of P-18 (client meeting #4, 4 Dec 2026). When the Invoice was added without an Estimate, the Estimate part shows "No estimate." in a white card with grey text, as the other empty parts of the Job screen (BA decision, 18 Dec 2026; was: grey text with no card), and **Add estimate** isn't shown (client meeting #4, 4 Dec 2026; BA decision, 8 Dec 2026). A Canceled Job has no banner: the red Canceled chip shows the status (MVP Scope v1.1 Job card, Job actions; BA decision, 24 Nov 2026) | FR-18, FR-20–FR-22, FR-25, FR-58 |
| P-08 | Visit sheet ("New visit", "Edit visit"; BUG-029, agreed with the client, 17 Dec 2026; was: "Add visit") | **Add visit** on P-07 or P-28; a Visit card | ✕ at the top, **Cancel** and **Save** at the bottom (Cancel: BA decision, 25 Nov 2026). Date (today by default), Start time, End time (not equal to the start; an end time earlier than the start time is on the next day, with no mark under End time (BA decision, 30 Nov 2026); there's no End date field; the fields always show MM/DD/YYYY and the 12-hour time, for example "11/25/2026" and "8:00 AM", and a tap opens the app's own dialog, the same on every phone and in any region: "Select date" with a US calendar (Sunday first) and "Select time" with three wheels, Hour (1–12), Minute (00–59) and AM/PM, each with **Cancel** and **OK** (BA decision, 25 Nov 2026; BUG-014; BA decision, 21 Dec 2026, as built; was: the phone's own picker, which looks the way the phone is set up)) and Purpose (up to 100 characters, one line; over the limit, "This is too long. Please shorten it." on **Save**); all four required (next day and length check: BA decision, 25 Nov 2026). Opened from P-28, it doesn't open on top of the New job sheet: it replaces the content of the same sheet, as the Item picker does, and after **Save** or **Cancel** the New job form comes back with everything kept; ✕ or **Cancel** after changes asks "Discard changes?" first; Back and a swipe down from the sheet title work as ✕ (BA decision, 21 Dec 2026, as built; was: not decided yet) (BA decision, 25 Nov 2026). A Visit uses the Job's address and has no address of its own. A Job has at least 1 and up to 5 Visits; **Add visit** is hidden at 5 (client decision, 24 Nov 2026). Edit visit shows **Delete visit** only when the Job has more than one Visit: the last Visit can only be changed. **Delete visit** asks "Delete this visit?" with the line "It will be removed from this job.", **Keep visit** and **Delete** (line: BA decision, 21 Dec 2026, as built) (MVP Scope v1.1 Job card; BA decision, 24 Nov 2026). Only today or a later date can be chosen. A Visit with a past date opens view only: the title "Visit", the values as text, the line with a lock "This visit is over. It can't be changed." and **Close**, without **Save** and without **Delete visit** (the sheet: BA decision, 21 Dec 2026, as built); the Visits of a Completed or Canceled Job are view only and the Job has no **Add visit**; a Visit there that isn't over yet shows a line with a lock that names the reason: "This job is completed. Its visits can't be changed." or "This job is canceled. Its visits can't be changed." (BA decision, 21 Dec 2026). Edit visit and Delete visit apply only to Visits dated today or later in an Active Job or on the New job form (BA decision, 24 Nov 2026) | FR-22 |
| P-09 | Customers list | Customers tab | Search by name or phone; **Add customer** | FR-12 |
| P-10 | Customer card | A Customer row; Choose customer → **Add customer** (P-28) | Adding and editing open as a bottom sheet (BA decision, 25 Nov 2026). Details (name and email required; the phone isn't required (client decision, 24 Nov 2026)), Addresses, On-site contact, Private notes; archive (any Customer); **Delete customer**, above **Archive customer**, only for a Customer with no Jobs that isn't archived (BA decision, 17 Dec 2026). Opened from Choose customer, it's the same form with all its fields, rules and checks; the form is titled "New customer" and **Add customer** always opens it empty (BUG-029, agreed with the client, 17 Dec 2026; was: "Add '{text}' as a new customer" filled in the Name with the search text, BA decision, 25 Nov 2026); a phone that already belongs to another Customer shows a warning with **Choose {name}** and **Save anyway** (BA decision, 25 Nov 2026); on Save the Customer is saved to Customers at once and the New Job form opens with this Customer chosen (BA decision, 24 Nov 2026) | FR-11, FR-13, FR-15 |
| P-11 | **Estimate form** | **Add estimate** in the Estimate part of Job detail; **Add estimate** on the Estimates tab (with a Job field); Edit; Revise | A full screen with "‹ Job" or "‹ Estimates" for a new Estimate, and "‹ Estimate" for Edit and Revise, which return to the Estimate screen ("‹ Invoice" on P-12; BUG-030, BA decision, 17 Dec 2026), laid out like the Customer's page: the company block, "Estimate" with the number, "Created MM/DD/YYYY" ("Number and date after Save" before the first Save) and the Job title, the For card (from the Job, not editable), items (up to 20) and **Choose items**, tax, totals; **Delete** for a saved Pending Estimate; **Cancel** and **Save** at the bottom. No Preview, no autosave (E4S 4.1–4.4, 4.11, 4.14) | FR-26, FR-27, FR-34, FR-40 |
| P-12 | **Invoice form** | **Add invoice** in the Invoice part of Job detail; **Add invoice** on the Invoices tab of P-18 (with a **Job \*** field "Choose job ›"; Choose job lists only Active jobs with no Estimate and no Invoice, as for Estimates); **Edit** on a Pending Invoice; **Revise** on a Rejected Invoice (client meeting #4, 4 Dec 2026) | The same form as the Estimate form (P-11), with **Cancel** and **Save**; nothing is saved until **Save**. Customer and Job description from the Job, not editable; items (up to 20) with − / + for the quantity and × to remove; **Choose items** opens the item picker (P-13), with **Add new item** (the same form as in My Items, "Save to My Items" ticked); name, price and tax come from the item; tax and totals. **Save** is active with at least one Line item, also with no changes (BA decision, 7 Dec 2026). **Delete** (red outline) only in the form of a Pending Invoice (client meeting #4, 4 Dec 2026). The Invoice created when the Customer approves the Estimate is Pending at once and opens on P-14 | FR-37, FR-38, FR-40, FR-44, FR-45 |
| P-13 | Item picker sheet | P-11 → **Choose items** | "Choose items": search, **Add new item** (full width, always shown), My Items A–Z with square checkboxes; **Cancel** and **Save** (inactive until an item is ticked). A saved new item brings the Provider back to the picker with the earlier ticks kept and the new item ticked; **Add new item** is inactive once the ticked items and the Line items reach 20 (E4S 4.2) | FR-17 |
| P-14 | **Estimate and Invoice screen** (BA decision, 22 Dec 2026; was: Estimate screen) | After Save; the Estimate row on Job detail; a card on P-18 | Looks like the Customer's page, with the status label on top and the Job title under the number; the actions for its status (below). No Preview (E4S 4.6) | FR-28–FR-36, FR-41–FR-46 |
| P-16 | Expense sheet ("New expense", "Edit expense"; BUG-029, agreed with the client, 17 Dec 2026) | **Add expense** under the Expenses card of Job detail; an Expense row (Edit expense) | A bottom sheet, the title on the left and ✕ on the right, no grab bar: **Expense name \*** and **Amount \***, **Cancel** and **Save**; Edit expense adds **Delete** ("Delete this expense?" / "It will be removed from this job.", **Keep expense** and **Delete**). Grey hints on Add only: "What you paid for, like mulch or fuel." and "The amount you paid, including tax." Up to 20 Expenses per Job: at 20, **Add expense** disappears. The Expenses part lists each Expense with its name, amount and ›, the 3 newest when there are more ("Show all N expenses"), then the Total. Expenses can be added on Active, Completed and Canceled Jobs, and the Profit changes at once (Epic 6 stories, 11 Dec 2026) | FR-57 |
| P-17 | **More** | More tab | Work (Estimates & Invoices, My Items) and Settings (Company profile, Tax & Time zone, Account); a row opens its screen with "‹ More" (Story 1.6) | — |
| P-18 | **Estimates & Invoices** | More → Work (E4S 4.13) | One screen with two tabs, Estimates and Invoices. Estimates: cards grouped by the created date, newest first, status labels, search by Customer or Job, a count line, **Add estimate** at the bottom (E4S 4.13, 4.14). Invoices: Epic 5 | FR-36, FR-45 |
| P-19 | Invoices list: merged into P-18 (MVP Scope v1.1 Job list view). The ID stays reserved | — | — | FR-45 |
| P-20 | Profit & payments. **Out of the MVP** (MVP Scope v1.1): the weekly and monthly Profit and the Payments log aren't in the scope; each Job's Profit is on P-07 | More → Profit & payments | **Profit:** This week / This month overview. **Payments:** the Payments log | FR-55, FR-59 |
| P-21 | Company profile | More | Business name, phones (one or two), address, email, logo (M05 slide 7, D3) | FR-3, FR-4 |
| P-22 | My Items (Catalog) | More | Catalog items; the Item picker has no link to My Items (MI19 2.5 §9) | FR-16 |
| P-23 | Tax & Time zone | More | Tax settings and time zone | FR-3 |
| P-24 | Get paid by card. **Release 2** (MVP Scope v1.1 Postponed Functionality) | More; the note before sending an Invoice | Connect the Payout account | FR-50 |
| P-25 | Subscription. **Release 2** (MVP Scope v1.1 Postponed Functionality) | More; trial and Read-only banners; "Subscribe to continue" | Plan, subscribe, card, cancel | FR-5–FR-10 |
| P-26 | Account | More | The sign-in email, as text only (BA decision, 21 Dec 2026, as built); change password (current, new, new again), sign out on this device only (M05 slide 11; MVP Scope v1.1 Sign in, sign out and staying signed in). Changing the sign-in email is Release 2 (MVP Scope v1.1 Postponed Functionality) | FR-1 |
| P-27 | **Home** | App open; Home tab | Header: today's date instead of a title, for example "Mon, Nov 23", and the notification bell on the right (Story 6.7; BA decision, 22 Dec 2026; was: today's date only). Greeting "Here's what's next," with the business name under it (up to 2 lines, then cut with "…"; BA decision, 30 Nov 2026; was: one line), or alone with no name; "Welcome," when there are no Jobs yet. "Visits in the next 3 days" with the count, for example "4 of 5"; only Visits of Active Jobs are shown and counted, also for the empty state (Story 3.8; BA decision, 22 Dec 2026): as many full Visit cards as fit without scrolling (usually 4, at least one, none cut off; worked out again on rotation, with large text and when the Paid card appears), nearest first; Visits that have ended are hidden. **See all jobs** under the list (light blue, as wide as the cards, with space above it) opens P-03 on the Active tab. No button for creating a Job, no calendar, no Profit. **Out of the MVP** (BA decision, 21 Dec 2026; was: Could): a "Paid in <Month>" card at the bottom, above the bar: the total with tax and the number of Invoices, for example "3 invoices" (MVP Scope v1.1 Main page, Paid invoices total; M20 1:57, 20:03; BA decision, 30 Nov 2026) | FR-66, FR-67 |
| P-28 | **New Job** | Add job | A bottom sheet (BA decision, 25 Nov 2026: lists are full screens; add and edit forms are bottom sheets). Title "New job", ✕ at the top right, **Cancel** and **Save** at the bottom (Cancel: BA decision, 25 Nov 2026), and four parts from top to bottom: **Customer \***, **Address**, **Job description \***, **Visits \***. **Customer:** the row shows the grey hint "Choose customer" and ›, and opens the Choose customer screen, where the Provider picks a Customer or taps **Add customer** (P-10); once chosen, the row shows the name in bold, the email in grey and the Customer's first phone if there is one (BA decision, 25 Nov 2026), and a tap changes the Customer. **Address:** filled in with the Customer's first Address each time a Customer is chosen, also when the Customer is changed (cleared if the Customer has none; an Address typed by hand before that is replaced) (BA decision, 30 Nov 2026); not required; changes only this Job; up to 250 characters with the same characters as a Customer's Address, over the limit "This is too long. Please shorten it." on **Save** (BA decision, 25 Nov 2026). **Job description:** one line of up to 100 characters; over the limit, "This is too long. Please shorten it." on **Save** (BA decision, 25 Nov 2026). **Visits:** at least 1, up to 5 (P-08). **Save** is always active, also while required fields are empty. ✕ or **Cancel** after changes asks "Discard changes?" with **Keep editing** and **Discard**; without changes, the form closes at once. A Customer created with **Add customer** stays in Customers even if the Job isn't saved (MVP Scope v1.1 Job card; M20 1:57; client decision, 24 Nov 2026; BA decision, 24 Nov 2026) | FR-18, FR-22 |

The surface IDs were renumbered in this update. The mapping is in the UX memlog. Version 9 adds P-27 and P-28 and merges P-19 into P-18.

### Customer pages

Open from a Customer link. One link always shows the latest version (E4S 4.6, 4.7; client meeting #4, 4 Dec 2026; OQ-48 closed; BA decision, 21 Dec 2026; was: one page per Version). No navigation. A link works for 7 days from Generate link; on an expired Pending Document, Generate link makes the same link work for another 7 days (MVP Scope v1.1 Revise and resend; BA decision, 7 Dec 2026), and it also opens inside messaging and email apps (MVP Scope v1.1 Non-functional requirements). There's no support footer in the MVP: it is Release 2, with the Admin tool (FR-65; BA decision, 21 Dec 2026; closes OQ-54; was: every page ends with the support footer). There are no Customer emails in the MVP (MVP Scope v1.1 Send an estimate).

| ID | Surface | Purpose | PRD |
|---|---|---|---|
| C-01 | **Estimate page** | Read the Estimate; **Approve**, or **Reject** with a comment | FR-30, FR-31, NFR-9 |
| C-02 | **Invoice page** | Read the Invoice; **Reject** with a comment, or **Pay {total}**, which opens the Payment page (MVP Scope v1.1 Invoice (Customer's flow); client meeting #4, 4 Dec 2026; Payment page kept: BA decision, 7 Dec 2026) | FR-41, FR-47, FR-48 |
| C-03 | Payment page (simulated) | **Pay** and **Cancel**. **Pay** marks the Invoice Paid; **Cancel** returns to C-02 and changes nothing. No real money (MVP Scope v1.1 Customer pays the invoice). The page shows the title "Payment"; a card with the business name, "Invoice I-0001 · <Job title>", "Amount to pay" and the amount, and the lines "This is a test payment." and "No real money is charged."; **Cancel** and **Pay** at the bottom; if the payment fails, a red banner "Couldn't pay." "Check your signal and try again." shows on top and **Pay** becomes **Try again** (Story 8.2; BA decision, 21 Dec 2026, as built; was: look and texts open under OQ-62) | FR-47 |
| C-04 | Result and state pages | Message-only pages for every state after an action (State Patterns › Customer pages) | FR-29, FR-31, FR-35, FR-37, FR-43, FR-48; FR-33 is not needed: there's no Withdraw (OQ-48 closed) |

### Admin tool

**Release 2** (MVP Scope v1.1 Postponed Functionality). These are internal desktop pages in DESIGN.md's visual language. They're never seen by Providers or Customers.

| ID | Surface | Purpose | PRD |
|---|---|---|---|
| A-01 | Admin sign-in | Email, password and a two-factor code | FR-64 |
| A-02 | Find a Provider | Search by email or business name; results list with status (Active or Blocked) | FR-64 |
| A-03 | Provider record | Business name, email, Subscription state; **Block** or **Unblock** with a required reason; the audit log of who, when and why. No Private notes, Expenses or Profit. | FR-63, FR-64 |

### Closure check

Every PRD feature reaches a surface, and every surface is reached by a flow:

| Feature | Surfaces | Flow |
|---|---|---|
| 4.1 Account and profile | P-01, P-02, P-21, P-23, P-26 | Flow 1 |
| 4.2 Trial and Subscription | Release 2: P-25, plus the trial and Read-only banners | Flow 7 |
| 4.3 Customers | P-09, P-10 | Flows 1 and 5 |
| 4.4 Catalog | P-13, P-22 | Flows 1 and 6 |
| 4.5 Jobs and Visits | P-03, P-07, P-08, P-27, P-28 | Flows 0, 1, 2, 3 and 5 |
| 4.6 Estimates | P-11, P-14, P-18, C-01, C-04 | Flows 0, 1 and 2 |
| 4.7 Invoices | P-12, P-14, P-18, C-02, C-04 | Flows 0, 4 and 5 |
| 4.8 Payments | P-14 (cash; BA decision, 22 Dec 2026; was: P-12), C-02, C-03 (simulated) | Flows 4 and 5 |
| 4.9 Notifications | Email; P-04 | Flows 2 and 4 |
| 4.10 Expenses and Profit | P-16, P-07 | Flows 0 and 6 |
| 4.11 Calendar | Release 2: P-05, P-06 | — |
| 4.12 Administration | Release 2: A-01–A-03; support footer on C-01–C-04 | Flow 8 |
| 4.13 Home and navigation | P-27; the tab bar | Flows 1 and 3 |

## Voice and Tone

The product's brand voice lives in DESIGN.md (Brand & Style). This section covers microcopy. **Write like a helpful neighbour texting, not like accounting software.**

| Do | Don't |
|---|---|
| "Estimate E-0001 sent to linda@example.com, $180.00." Out of the MVP: Documents aren't emailed; the link-copied text is "Link copied." (E4S 4.6; OQ-62 answered for it on 2026-12-07) | "Estimate successfully dispatched" |
| "Linda Brown approved estimate E-0001. The invoice is ready in the app." (Story 6.6; BA decision, 21 Dec 2026: no prompt to schedule the work; was: "Linda approved Estimate E-0001, $150.00. Schedule the work.") | "Status changed: APPROVED" |
| "Couldn't save. Check your signal and try again. Nothing you typed is lost." | "Error 500" / "Network error" |
| "Couldn't delete. Check your signal and try again.", for every failed delete (BA decision, 21 Dec 2026) | "Delete failed" / "Couldn't save." |
| "This week you made $920.20." Out of the MVP with the weekly Profit (MVP Scope v1.1) | "Net profit (period): 920.2" |
| Short sentences. One idea each. Name the person. | Jargon, abbreviations, all caps, exclamation marks. |

**Empty states and "yet"** (BA decision, 1 Dec 2026): an empty list says "No … yet.", for example "No customers yet.", "No active jobs yet.", "No canceled jobs yet."; "yet" means "there is nothing here now, but there will be". Search with no match and texts bound to a time span don't take "yet": "No items found for 'Lin'.", "No one called 'Lin'.", "No jobs found for 'gutter'.", "No visits in the next 3 days.". A list with nothing in it at all has no search field and no counter: Customers (its **Archived (N)** link stays), Archived customers, My Items, Choose customer and Choose items (BA decision, 21 Dec 2026).

**Search with no match** (BA decisions, 1 and 2 Dec 2026): when a search finds nothing, the list area shows one line that says nothing was found:
- for Jobs, Estimates and Invoices the line names what was searched for and repeats the words typed, in straight quotes: "No jobs found for 'gutter'.", "No estimates found for 'gazebo'.", "No invoices found for 'gazebo'.";
- no icon above it: the search field already has one;
- no "Check the spelling." or other hint under it; the only exception is a line that says why some items are not in the list, as on Choose job: "No jobs found for 'gutter'." and "Jobs that already have an estimate or an invoice aren't shown.";
- where the screen offers an action instead, it stays, for example **Add item** on My Items and **Add new item** on Choose items (there "new" tells it apart from choosing an item from the list; BA decision, 20 Dec 2026); Customers and Choose customer have no button under the line, as **Add customer** is always at the bottom (BUG-029, agreed with the client, 17 Dec 2026).

**Quotes** (BA decision, 2 Dec 2026): on-screen texts use straight quotes, 'gutter' and "gutter", never curly ones ‘gutter’ or “gutter”; for example "No jobs found for 'gutter'.", "No one called 'Lin'.".

**Formats** (NFR-6): amounts as **$1,234.56**, negatives as **−$45.00**, dates as **11/06/2026**, times as **8:00 AM–12:00 PM**. A weekday may be added in front ("Thu, 11/05/2026") `[ASSUMPTION]`. Document numbers are always shown: **E-0001**, **I-0001** (FR-40).

**UI words vs Glossary terms.** The PRD Glossary stays the contract for developers and data. On screen, the Provider sees plainer words where the Glossary word is jargon `[ASSUMPTION]`:

| Glossary (PRD §3) | On screen |
|---|---|
| Line item | Item |
| Catalog | My Items |
| Customer link | link (for example, "Open the link") |
| Version | Not used in the MVP: one link always shows the latest version, and versions are out of the MVP scope (BA decision, 22 Dec 2026; was: "Version 2" in the timeline, and on the button "Send version 2", open under OQ-48) |
| Payout account | "Get paid by card" in More; "payment account" in sentences. Release 2 |
| Payment fee | Payment fee. Release 2 |
| Expense | Expense |
| Profit overview, Payments log | "Profit & payments", with the tabs "Profit" and "Payments". Out of the MVP (MVP Scope v1.1) |
| Read-only mode | "Your trial has ended" or "Your subscription has ended"; blocked actions say "Subscribe to continue" (FR-9). Release 2 |
| Private note | The field "Notes" in the New customer and Edit customer forms (BA decision, 22 Dec 2026; BUG-029; was: the Add and Edit customer form), with the lock line "Only you see these notes." under it; the heading "Notes" on the Customer card, with the same lock line under the card (BA decision, 23 Dec 2026; was: "Notes (only you see these)" in the forms and a lock and "Notes · only you see these" on the Customer card) |
| Company profile | Company profile |

**Customer pages:**
- The voice of the **Provider's business**, never the product's.
- Use the Provider's name in sentences: "Frank's Heating & Air sent you an estimate."
- There's no product line in the MVP: the support footer "Problem with this document? Contact support@{product domain}." is Release 2 (FR-65; BA decision, 21 Dec 2026; closes OQ-54; was: the only product line is the support footer).

## Component Patterns

Behaviour only. The visual specs are in DESIGN.md (Components).

| Component | Where | Behaviour |
|---|---|---|
| **Attention card ("Needs you")** | **Out of the MVP** (MVP Scope v1.1: not in the scope). Was: P-03, above the Job list | One card per FR-56 event the Provider should act on, newest first. Its one button depends on the event (list below the table). A card disappears once its action is done or the item is opened. The section is hidden when there are none. The Notifications list keeps everything `[ASSUMPTION]`. |
| **Sticky action bar** | P-09, P-10 (New customer and Edit customer, BA decision, 22 Dec 2026, BUG-029, was: Add and Edit customer; the Customer card has none, its action is **Edit** in the header: BA decision, 17 Dec 2026), P-11, P-12, P-14, P-28 (**Save**), C-01, C-02 | The one main action for the screen, pinned to the bottom within thumb reach. At most one primary and one secondary button. Anything else goes behind **More actions**. P-03 has no main action (Add job is in the tab bar), and P-07 has none: its actions sit inside its parts and in the **…** menu (BA decision, 24 Nov 2026). |
| **"More actions" sheet** | P-14 | A bottom sheet listing the less common actions in words. Which actions appear depends on the status (State Patterns › Document view). A destructive action asks for confirmation first. On P-07 the **…** menu takes its place. |
| **Status chip** | P-07 (the Job card, the Estimate and Invoice parts), P-14, P-18 | A word plus a colour family (DESIGN.md › Status chip). Job: **Active** light blue, **Completed** green, **Canceled** red; Estimate: Pending (grey), Approved (green), Rejected (amber), Canceled (red); Invoice: Pending (grey), Rejected (amber), Paid (green), Canceled (red) (client meeting #4, 4 Dec 2026). On P-07 the Job chip sits on the Job card, to the right of "Created MM/DD/YYYY". On P-03, Active rows have no chip; Completed rows show a green "Paid MM/DD/YYYY" and Canceled rows a red "Canceled MM/DD/YYYY". The colour is never the only signal, and the statuses and their colours are defined in one place (BA decision, 24 Nov 2026). A marker or flag shows as a second chip after the status. The markers and flags (Not delivered, Refunded, Disputed, Possible duplicate payment) are Release 2 or no longer apply (MVP Scope v1.1 Postponed Functionality, Send an estimate). The status of the Estimate and Invoice on the Job row is Release 2 (MVP Scope v1.1 Postponed Functionality). |
| **… menu (Job)** | P-07, top right | Replaces the Job status control. A bottom sheet with the Job description at the top and the actions for the Job's status: Active: **Edit**, **Delete job** (only when allowed), **Cancel job**, **Back to job**; Canceled: **Move to Active**, **Back to job**; a Completed Job has no **…** button. **Back to job**, a tap outside or a swipe down closes it and changes nothing. Job rows on P-03 have no **…**. There's no manual Completed: a Job becomes Completed when its Invoice is Paid (FR-20, FR-21; MVP Scope v1.1 Job status; BA decision, 24 Nov 2026). Details in State Patterns › Job detail. |
| **Status timeline** | **Out of the MVP scope** (BA decision, 22 Dec 2026, per the team's answer); was: P-14 | A plain list of events with dates: "Sent 10/27/2026, 4:12 PM · Rejected 10/27/2026, 6:40 PM: 'Can you do $150?' · Version 2 sent…". Each "Version n sent" row opens that Version read-only (FR-29). There's no Sent status in the MVP (OQ-48 closed; the timeline is out of the MVP scope). |
| **Version view** | **Out of the MVP scope**, with the Status timeline (BA decision, 22 Dec 2026, per the team's answer); was: from the timeline | The Version exactly as sent, with a neutral banner "Version 1 · sent 10/27/2026, 4:12 PM · read only". No actions. Back returns to P-14. (OQ-48 closed; out of the MVP scope.) |
| **Customer picker** (the Choose customer screen) | P-28 New Job | A full-screen list (BA decision, 25 Nov 2026). "‹ New job" on the left, the title "Choose customer", a search field at the top and **Add customer** pinned at the bottom, always visible, without a "+" sign (BUG-029, agreed with the client, 17 Dec 2026; was: **New customer**). The list shows the Provider's Customers A–Z by name, as on P-09, without archived Customers; each row has the name in bold, the email, the phone if there is one, and ›. A tap on a Customer returns to P-28 with it chosen; "‹ New job" returns and changes nothing. The search filters by part of a name or a phone as the Provider types, from the first character, the same as on P-09; the email isn't searched (BA decision, 24 Nov 2026). When the search finds no one: "No one called 'Lin'." with no button; **Add customer** stays at the bottom and always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer", BA decision, 25 Nov 2026). **Add customer** opens the Customer form (P-10), titled "New customer", with all its fields, rules and checks; a phone that already belongs to another Customer shows a warning with **Choose {name}**, for example "Choose Linda Brown", which picks that Customer for the Job and returns to P-28, and **Save anyway**, which creates the new Customer; the warning sentence is "Linda Brown already has this phone number." (with the other Customer's name) (BA decision, 25 Nov 2026; sentence: BA decision, 21 Dec 2026, as built); on Save the Customer is saved to Customers at once and P-28 opens with it chosen, with no "Saved." message (BA decision, 25 Nov 2026); closing the form without saving returns here and creates nothing. When the chosen Customer is deleted meanwhile, **Save** on P-28 opens this screen again: the Customer is cleared, the list is read again, and the warning banner "This customer is no longer available. Choose another one." shows over the search field, with no button, until a Customer is chosen or the screen is closed (BA decision, 17 Dec 2026). There's no "added by hand / Save to Customers" variant (MVP Scope v1.1 Job card; BA decision, 24 Nov 2026). |
| **"Add to open Job?" sheet** | — | **Removed** (FR-19 removed). A Job is created only with **Add job**, and Estimates and Invoices are created inside a Job (MVP Scope v1.1 App navigation, Job actions; M20 6:12). |
| **Item row** | P-11, P-12 | Looks like a My Items row: the round S / M Type badge on the left, the item name in bold with the price below it, and the tax status chip, Taxable or Not taxable, on the right (MI19 Note). On the right a − / + quantity stepper, and a ✕ in the top-right corner, above the stepper, removes the row. There's no row editor: the name, unit price and tax status come from the item and aren't changed in the row. The quantity is 1–999; at 999, + is inactive and "You can add up to 999 of one item." shows under the row. No line total is shown. **No swipe-to-delete.** (E4S 4.2; UX-DR20; BA decision, 21 Dec 2026, as built; was: where the quantity and the line amount sit in this row is open, OQ-62; tap the row to edit: quantity with a −/+ stepper, unit price with a numeric keypad; a "Remove" text button is inside the row editor; quantity more than 0, unit price $0 or more, BR-13.) There's no hint under the price: only the quantity changes in the row (Stories 4.2, 5.1, 5.7; BA decision, 22 Dec 2026, as built; was: when the Provider changes a Line item, a grey hint under its price reads "Changes in this estimate are not transferred to My Items.", in an Invoice "Changes in this invoice are not transferred to My Items.", MI19 Note). At most 20 items per Document (MVP Scope v1.1 Estimate management and actions, Invoice management and actions). |
| **Item picker** | P-13 | "Choose items": a search field on top, a full-width **Add new item** button under it (always shown), then the My Items list A–Z. Rows look like My Items rows, with a square checkbox instead of the three-dot button. A tap selects or unselects an item; several items can be selected, and the selection is kept across searches. **Cancel** and **Save** at the bottom; **Save** is inactive until an item is selected and adds the selected items in the order tapped; **Cancel**, ✕ and a tap outside the sheet add nothing and don't keep the selection, with no "Discard changes?"; a new item saved without "Save to My Items" is lost too (BA decision, 20 Dec 2026). **Add new item** opens an empty form with a "Save to My Items" checkbox, ticked by default; after the new item is saved, the picker comes back with the new item selected and the earlier selection kept (FR-17; UX-DR20; E4S 4.2; was: a round selection mark and one bottom button, **Add N items** or **Add new item**, MI19 2.5 §2–§5). The form shows grey helper texts under the fields, as in My Items: "The name of your service or material." under Item name and "The price your customer pays." under Unit price (MI19 Note). |
| **Tax line** | P-11, P-12, above Total | The tax name and rate from P-23, for example "Sales tax (8.25%)"; it can't be changed on the Document, only in More → Tax & Time zone. There's no switch on a Line item row: a Line item is taxed when its item is Taxable. Tax is calculated on Taxable items only, rounded half-up to the cent, and added on top; with no Taxable item there's no tax line. A Document with a Taxable item can't be saved while the rate isn't set up or is 0%: on **Save** the pop-up "Set up tax rate" with **Go to Settings** (E4S 4.3; BA decision, 21 Dec 2026, as built; OQ-47 closed; was: **Tax control**, one line "Sales tax 8.25% · Change" with a Change sheet for this Document only, pre-filled from P-23; a taxable / not taxable switch on each Line item row, OQ-39; the Document can't be saved without a tax rate, open under OQ-47). |
| **Totals block** | P-11, P-12, P-14, C-01, C-02 | Subtotal, tax (with its name and %), and the **Total**. Recalculated live as the Provider types. Under Total on an Approved Estimate "Approved MM/DD/YYYY", on a Paid Invoice "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" (BA decision, 18 Dec 2026; was: "Approved on"). The look is in DESIGN.md › Totals block. |
| **Photo slots** | **Out of the MVP** (MVP Scope v1.1 Invoice card: "Add photos – Out of scope"). Was: P-12 | Two labelled slots, "Before" and "After", then "Add more", up to 10 in total (FR-39). Each slot offers **Take photo** (camera) and **Choose from phone**. An upload shows a progress ring and keeps going while the Provider edits. A failed upload shows "Didn't upload" and **Try again**. |
| **Send confirmation sheet** | **Out of the MVP**: Documents aren't emailed (MVP Scope v1.1 Send an estimate, Send an invoice) | Before anything is emailed: "Send Estimate E-0001?", the recipient's email, and the Total. Buttons: **Send** and **Not yet**. A Resend shows the same sheet with "Send again?" `[ASSUMPTION — module-4 UX-5]`. |
| **Generate link / Copy link** | P-11, P-12, P-14 | The Provider taps **Generate link**, then copies the link and shares it outside the app in any way, for example WhatsApp, Messenger or email (MVP Scope v1.1 Send an estimate, Send an invoice; M20 7:13). There's no Sent status (Release 2). After **Generate link**, the line "The link works until MM/DD/YYYY." and **Copy link** show; Copy link shows the toast "Link copied." for 6 seconds. If the phone doesn't let the app copy, "Press and hold the link to copy it." and the whole link in a read-only field show under the Document (E4S 4.6; BA decision, 21 Dec 2026, as built; was: the look of the control and the link-copied message are open, OQ-62). |
| **Paid in cash** | P-14 (Invoice) | A full-width outlined button under Total on every Pending Invoice, also after **Generate link** (BA decision, 7 Dec 2026). A tap opens the pop-up "Paid in cash?" with "Invoice I-0001 for Total $187.43", **Yes, paid** and **Cancel**; **Yes, paid** makes the Invoice Paid with a "Paid in cash MM/DD/YYYY" row (the date of the tap), and the Job becomes Completed. It is also used for a check; there's no undo: a Paid Invoice is locked (client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026). |
| **Bottom sheet** | P-08, P-10 (add and edit), P-11, P-12, P-13, P-16, P-28, the **…** menu and the Edit sheet on P-07, pickers | Add and edit forms slide up from the bottom as bottom sheets, New job (P-28) included; the Estimate form (P-11) is the exception: a full screen, with its pickers as bottom sheets over it (E4S 4.1); lists, such as Choose customer, are full screens (the team rule; BA decision, 25 Nov 2026). Sheets never open on top of other sheets: the New visit and Edit visit sheets opened from New job replace the content of the same sheet, as the Item picker does, and after **Save** the New job form comes back with everything kept (BA decision, 25 Nov 2026). Was: short forms of 4 fields or fewer slide up from the bottom; longer forms get a full screen. |
| **Confirm dialog** | Destructive or irreversible actions | Says what will happen in plain words: "Cancel this job?" and "Its estimate and invoice will be canceled too." (BA decision, 24 Nov 2026). The buttons are verbs, such as **Keep job** and **Cancel job**, never "OK" and "Cancel". |
| **Banner** | Top of the content | Email not verified, couldn't save. There's no older-Version banner: one link always shows the latest version (BA decision, 22 Dec 2026; OQ-48 closed; was: an older Version). A canceled Job has no banner: its red Canceled chip shows the status (BA decision, 24 Nov 2026). Release 2: trial countdown, Read-only mode, payment failed, Payout account restricted (MVP Scope v1.1 Postponed Functionality). Each states the problem and has at most one action button. A banner can't be dismissed while the problem remains. |
| **Toast** | Bottom, above the action bar | A short message after one tap, visible for 6 seconds: a white card with a soft shadow, bold text and an icon (DESIGN.md Toast). The green check when the action is done ("Saved.", "Link copied."); the blue "i" when it wasn't done because something changed on another device ("This job already has an estimate."); the amber "!" when there is no signal ("Couldn't open. Check your signal and try again."). When the screen or the form can't go on, a banner shows instead (DESIGN.md Banner or toast; BA decision, 23 Dec 2026; was: the white card only for the Estimate toasts, the app-wide toast not changed yet). **It never carries an action the user must take** `[ASSUMPTION]`. |
| **Visit card** | P-27 Home, P-07, P-28 | **Two layouts** (BA decision, 30 Nov 2026; was: one card for all three places, BA decision, 25 Nov 2026). **On P-07 and P-28:** the date and the time window in bold on the first line, for example "11/30/2026, 9:00 AM–10:00 AM": always the date, never "Today" or "Tomorrow", also for today's Visit; the purpose in grey below it, wrapping and never cut off; › at the far right. A Visit that ends the next day has no mark, for example "12/01/2026, 10:00 PM–1:00 AM" (BA decision, 30 Nov 2026). **On Home:** on the left, the day in blue ("Today", "Tomorrow", or the weekday and date, for example "Wed, Nov 25") and the time window, for example "8:00 AM–12:00 PM"; a thin vertical line; on the right, the purpose in bold, then "Customer name · address" in grey, for example "Linda Brown · 14 Oak St, Austin", then the Job name in blue bold; no › (BA decision, 30 Nov 2026; was: › at the far right, BA decision, 25 Nov 2026); the purpose and the "Customer name · address" line are shown in full and wrap; the Job name takes one line and a longer one ends with "…" (BA decision, 25 Nov 2026). A Visit that ends the next day has no mark there either, for example "10:00 PM–1:00 AM" (BA decision, 30 Nov 2026). A Visit that started the day before and is still going on after midnight shows "Overnight" on the left instead of the day, with its time, for example "10:00 PM–1:00 AM", and is first in the list (BA decision, 1 Dec 2026). On P-07 and P-28 the cards are listed by date, earliest first, and Visits of the same day by start time, earliest first (BA decision, 24 Nov 2026); a tap opens the Edit visit sheet (P-08). On Home a tap opens the Job (P-07) with "‹ Home" on the left, which returns to Home (FR-62; BA decision, 30 Nov 2026). Greying out the Visits of Completed and Canceled Jobs came with the day view (FR-61) and is Release 2. |
| **Job group headings** | P-03, Active tab | Today, Tomorrow, Later this week, Next week, Upcoming (after next week), in this order, with the nearest dates at the top; the week starts on Monday. Then the **Visits done** band at the bottom (BA decision, 18 Dec 2026; was: Not paid) for Jobs whose Visits have all passed and that aren't paid, most recent last Visit first (MVP Scope v1.1 Job list view; BA decision, 24 Nov 2026). A heading is 16 px, semibold, dark text, with no fill and no line; the **Visits done** band is as wide as the Job cards, with their rounded corners and the warning tint, "Visits done" in bold (DESIGN.md Job group headings; Story 3.7; BA decision, 21 Dec 2026, as built; OQ-62 closed for the headings; was: their look is open). |
| **Estimate vs Invoice** | **Out of the MVP** (MVP Scope v1.1: not in the scope). Was: P-07 | With both Documents, it lists every Line item marked **Added**, **Removed** or **Changed**, with unchanged lines collapsed, and the total difference (FR-23). With one Document, that Document's items and Total are shown alone. Tapping a Document's title opens P-14. |
| **Profit figure** | P-07 | "Invoice (before tax) $150.00 · Expenses $50.00 · **Profit $100.00**", the Profit in green, with a lock icon and "Only you see the profit." as a caption under the card, as on the Customer card notes (MVP Scope v1.1 Job profit; lock: BA decision, 25 Nov 2026; caption under the card: BA decision, 18 Dec 2026), recalculated after every change. The Profit comes from the Invoice only, in any status; without an Invoice the part shows only "The profit shows once this job has an invoice." (client remark, 10 Dec 2026). When the Expenses are larger than the Invoice total before tax: "Loss −$20.00" in red, with the word and the minus sign. A Canceled Job shows only "Profit isn't counted for a canceled job."; after Move to Active the Profit is counted again from the Invoice (Epic 6 stories, 11 Dec 2026). The look is in DESIGN.md › Profit figure (FR-58). |
| **Quoted comment** | P-11 (revising), P-14 | The Customer's rejection comment, pinned at the top: "Linda asked: "Can you do $150?"", in straight quotes (FR-34; BUG-030, BA decision, 17 Dec 2026). |
| **Notification card** | P-04 | The event in one sentence with the Customer, the Document number and the amount, the Job title and the time ("Today, 9:14 AM"); for a rejection the start of the comment, cut with "…", in straight quotes as the Quoted comment (BUG-035, 18 Dec 2026). Only new notifications are listed, so there is no read or unread look; a card can't be tapped (Notifications mockups approved by the client, 15 Dec 2026). |
| **"Subscribe to continue" sheet** | **Release 2** (MVP Scope v1.1 Postponed Functionality). Any blocked action in Read-only mode | "Subscribe to continue. Your work is safe and your customers' links still work." with **Subscribe**, which opens P-25, and **Not now** (FR-9). |

**Attention card buttons, by event** (out of the MVP, with the attention cards):
- Estimate approved: **Schedule the work** opens the Job.
- Estimate rejected: **Revise** opens the Estimate editor.
- Email not delivered: **Fix email** opens the Customer card.
- Invoice paid online: **Open** opens the Invoice.
- Refund, dispute or possible duplicate payment: **Open** opens the Invoice, whose banner links to the payment account.
- Payout account restricted: **Fix** opens P-24.

## State Patterns

### Shared rules

- **Loading:**
  - Show a skeleton in the shape of the content after 300 ms; before that, show nothing.
  - Buttons show a spinner and stay disabled while working, which also prevents a double send or a double payment.
- **Saving failed:** what the Provider typed stays on screen. Show the banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with a **Try again** button (NFR-16). There's no offline mode (T 1:06:34).
- **Deleting failed:** whatever is deleted, it stays, and "Couldn't delete. Check your signal and try again." shows with **Try again** (BA decision, 21 Dec 2026).
- **Drafts:** the Estimate form (P-11) doesn't save by itself: **Save** saves it, and **Cancel** or Back after a change asks the unsaved changes question as in My Items (E4S 4.1). The Invoice form (P-12) works the same way: nothing is saved until **Save** (client meeting #4, 4 Dec 2026).
- **Changed elsewhere:** "This was changed on another device. Reload to see the latest." with a **Reload** button (NFR-21).
- **Session expired** (NFR-7): the next action opens P-01 with "Please sign in again. Your drafts are saved." After signing in, the Provider returns to the same screen.

### Trial, Subscription and Read-only mode

**Release 2** (MVP Scope v1.1 Postponed Functionality). Whether the Trial start is still stored is open `[OPEN — OQ-55]`.

| State (PRD §6.2) | What the Provider sees |
|---|---|
| Trialing, days 1–10 | Nothing extra |
| Trialing, from day 11 (FR-5) | `banner-info` on Home and P-25: "4 days left in your trial." with **Subscribe** |
| Active | Nothing extra. P-25 shows the plan, the next billing date, the card and **Cancel subscription** |
| Active, canceled | P-25: "Canceled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** |
| Past due (FR-8) | `banner-warning` on every screen: "Payment failed, update your card by 11/13/2026 to keep working." with **Update card**. Full access continues for 7 days (BR-18). A Notification is also sent. |
| Expired: Read-only mode (FR-9) | `banner-neutral` on every screen: "Your trial has ended." or "Your subscription has ended.", with **Subscribe**. Everything stays visible. Every create, edit, send, delete and record button stays visible as a **blocked** button with a lock. Tapping one opens the "Subscribe to continue" sheet. Subscribe, change password and billing details still work. Customer links keep working (FR-9). |
| Back to Active (FR-10) | The banner disappears at once; toast "Welcome back. Everything works again." |

### Provider surfaces

| Surface | Empty | Loading | Error | Success |
|---|---|---|---|---|
| P-01 Sign in and sign up | — | Button spinner | Sign in, no account for the email: "We couldn't find an account with that email." Sign in, wrong password: "Email or password is incorrect.", without saying which part is wrong (FR-1; M12 D3, D4). Reset request: if the account exists, the "Check your email" screen; if not, only "We couldn't find an account with that email." and a **Create an account** link, and no email is sent (FR-1; M12 D4). Sign up and new password after a reset: the password is entered twice, and if the entries differ, "Passwords don't match." under **Confirm password** (M12 D1, D2; the same text as on P-26, M05 slide 11). Expired reset link: "This link has expired. Request a new one." Expired email confirmation link (5 to 60 minutes, set by the developers): the email isn't confirmed, and **Resend confirmation** sends a new link. Password breaks a rule: one error per broken rule, one per line: "Use at least 8 characters." / "Add a capital letter (A–Z)." / "Add a digit (0–9)." / over 128 characters, "This is too long. Please shorten it." (BA decision, 21 Dec 2026, as built, developers' answer), and the hint "At least 8 characters, with a capital letter and a digit." stays under the field (EM13 §1). Sign-up with an email that already has an account: "We couldn't create an account. If this is your email, sign in or reset your password." under the Email field (NFR-26; EM13 §2). Email empty or not valid (sign up, sign in, reset request): "Enter an email like name@example.com." Sign in with an empty password: "Password is required." (BA decision, 21 Dec 2026, as built). Blocked account (FR-63, Release 2): "This account is blocked. We've emailed you the reason and how to contact us." | Signed in, lands on P-27 Home (MVP Scope v1.1 Main page) |
| P-03 Jobs list | Each tab has its own empty state (M05 00:15:36). Active: "No active jobs yet." and "Tap Add job to create one."; Completed: "No completed jobs yet." and "Paid jobs show up here."; Canceled: "No canceled jobs yet." ("yet": BA decision, 1 Dec 2026) and "Jobs you cancel show up here." (BA decision, 22 Dec 2026) Search with no match, for example "gutter": "No jobs found for 'gutter'." (BA decision, 24 Nov 2026; no "Check the spelling.": BA decision, 1 Dec 2026) | Skeleton rows | Couldn't load: Try again | Active: Job rows grouped Today, Tomorrow, Later this week, Next week, Upcoming, nearest first, then the **Visits done** band; Completed and Canceled: newest first (MVP Scope v1.1 Job list view; BA decision, 24 Nov 2026). Default tab: **Active** (FR-24). With large text or 200% zoom, text wraps and each row is at least 64 px tall |
| P-04 Notifications | A bell icon, "No new notifications." and "We'll tell you when a customer replies or pays."; **See all estimates & invoices** stays pinned above the menu | Skeleton rows; **See all estimates & invoices** is inactive until the list shows, so nothing is marked read unseen (BA decision, 21 Dec 2026, as built) | "Couldn't load.", "Check your signal and try again." and **Try again**; **See all estimates & invoices** stays | List of the new notifications as cards (Notifications mockups approved by the client, 15 Dec 2026) |
| P-05 Calendar (Release 2) | Month with no dots: "No visits this month. Add a visit from a job." | Month grid shown, dots fading in | Grid shown with "Couldn't load visits" and Try again | Dots on busy days |
| P-06 Day sheet (Release 2) | "No visits on Thu, 11/05/2026." | Skeleton cards | Try again | Visit cards; past Jobs greyed out |
| P-07 Job detail | Parts with nothing yet show a line in a white card, grey, and their button under the card: "No estimate yet." with **Add estimate**, "No invoice yet." with **Add invoice**, "No expenses yet." with **Add expense**. Profit without an Invoice: "The profit shows once this job has an invoice." (client remark, 10 Dec 2026), and on a Canceled Job "Profit isn't counted for a canceled job.", in the same card (card: Job screen_Empty sections_2026.12.18.pdf, BA decision, 18 Dec 2026; was: grey text with no card). Visits are never empty: a Job always has at least one (BA decision, 24 Nov 2026). These empty states and the Job's data model are built now, with Epic 3; the forms come with Epics 4–6, and whether **Add estimate**, **Add invoice** and **Add expense** are shown before their forms exist is left to the developers (BA decision, 25 Nov 2026) | Left to the developers (BA decision, 24 Nov 2026) | Left to the developers (BA decision, 24 Nov 2026) | All parts filled in; actions by status (below) |
| P-08 Visit sheet | New Visit: today's date. The Visit uses the Job's address (BA decision, 24 Nov 2026). Only today or a later date can be chosen; past days are inactive in the date picker. A Visit with a past date opens view only, without **Save** and without **Delete visit**. Visits of a Completed or Canceled Job are view only: no **Add visit**, no changes, no delete (BA decision, 24 Nov 2026) | — | A field is empty, or the end time equals the start (an earlier end time is on the next day: BA decision, 25 Nov 2026): the Visit isn't saved, and a short message shows under the field: "Choose a date.", "Choose a start time.", "Choose an end time.", "End time must be after the start.", "Add a purpose." (FR-22; BA decision, 24 Nov 2026). A purpose over 100 characters: "This is too long. Please shorten it.", and the Visit isn't saved (BA decision, 25 Nov 2026). A Visit already over: "Choose today or a later date." under Date; a Visit that became over while Edit visit was open: "This visit is over and can't be changed." (BA decision, 21 Dec 2026, as built). On the Job screen (P-07): no signal: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; changed on another device: "This was changed on another device. Reload to see the latest." with **Reload**. On the New job form these don't apply: a Visit's **Save** sends nothing, and the Visits are sent with the Job (BA decision, 25 Nov 2026) | Saved: the sheet closes, the Visit shows on P-07 or P-28, no success notification. Another Visit that day, the day before or the next day (on any Job) overlaps the chosen time: a warning under the time fields, for example "You have another visit 10:00 AM–12:00 PM that day.", with "the day before" or "the next day" for the other days (BA decision, 21 Dec 2026, as built); saving is still allowed (BA decision, 24 Nov 2026) |
| P-09 Customers | "No customers yet. Add your first customer.", with no search field and no counter (BA decision, 21 Dec 2026). Search with no match: "No one called 'Lin'." with no button; **Add customer** stays at the bottom and always opens an empty form (BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer", BA decision, 25 Nov 2026). **Archived (N)**, a link on the right of the counter line, opens the separate Archived customers screen (BA decision, 21 Dec 2026, as built; was: an **Archived** tab); with nothing archived: "No archived customers yet." and "When you archive a customer, they show up here. You can restore them anytime.", with no search field and no counter (BUG-030, BA decision, 17 Dec 2026) | Skeleton rows | "Couldn't load. Check your signal and try again." and **Try again** (M12 slide 7) | List sorted by name: letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: A–Z); each row shows the phone, or the Address if there is no phone; search filters as you type from the first character (the same rule as everywhere in the app, MI19 2.4 §2.2), and a matching second phone is shown in the row (FR-12; M12 slide 7). Archived Customers are under a separate **Archived** tab (MVP Scope v1.1 Delete or archive a customer) |
| P-10 Customer card | New card: Name and Email are required and marked with an asterisk; phones (up to 3), Addresses (up to 3, labelled Home, Rental, Work or Other), On-site contact and Notes are optional (FR-11; M12 slides 5–6, D7; the phone isn't required: client decision, 24 Nov 2026) | Skeleton | "Add a customer name." / "Enter an email like name@example.com." / "Enter a valid US phone number." / "Add a label." for an empty **Label** of an Other Address (BA decision, 22 Dec 2026, as built). The On-site contact hint: "Fill in if someone else meets you there." (BA decision, 22 Dec 2026; was, in the app: "Whoever meets you there.") (M12 slide 6; one phone rule for the whole app, FR-3; BA decision, 21 Dec 2026; was: "Enter 10 digits."). A phone that already belongs to another Customer shows a short warning with options to open that Customer or save anyway (M12 D5); opened from Choose customer, the warning has **Choose {name}** and **Save anyway** (BA decision, 25 Nov 2026) | Saved. **Delete customer** (in the card's edit mode, white with red text and border, above **Archive customer**) is shown only for a Customer with no Jobs that isn't archived; a Customer with at least one Job, in any status, has only **Archive customer** (BA decision, 17 Dec 2026; was: a Customer with linked and shared Documents couldn't be deleted). It asks "Delete Linda Carter? This can't be undone." with **Keep it** and **Delete customer** (M12 slide 8); while it's on its way, a spinner on the button and nothing can be tapped or closed. After the delete, the Customers list opens with the Customer gone; nothing else is deleted. No signal: the dialog closes and Edit customer shows "Couldn't delete. Check your signal and try again." with **Try again**. A Job added meanwhile on another device: the warning banner "This customer has a job now and can't be deleted. You can archive instead.", and **Delete customer** is gone. The Customer deleted meanwhile on another device (for Delete, Archive or Save): the form closes and the card shows "This customer no longer exists." The Provider can archive any Customer from the card after a confirmation: a dialog asks "Archive Linda Carter?" (the Customer's saved name) with "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers." and **Archive customer**; with unsaved changes in the form it also says "Changes you haven't saved will be lost." (BA decision, 22 Dec 2026, as built). Archived Customers are hidden from the list and search, are listed on the separate Archived customers screen, opened by **Archived (N)** on P-09 (BA decision, 21 Dec 2026, as built; was: under the **Archived** tab), and can be restored; under the list the note "Archived customers stay on their past jobs, estimates and invoices. Restore a customer to add new jobs for them." (BA decision, 22 Dec 2026; was, in the app: "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again."); an archived Customer's card shows the grey banner "This customer is archived." with **Restore** and no **Edit** (BA decision, 17 Dec 2026). No toast after archiving or deleting (BA decision, 17 Dec 2026; was: "Linda Carter archived."). (FR-15; M12 D6, slide 9; MVP Scope v1.1 Customers management, Delete or archive a customer) |
| P-11 Estimate form | A blank printed form: two empty grey rows ("Item", "$0.00 × 0"), totals $0.00, **Choose items** filled blue, **Save** inactive (E4S 4.1) | — | "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**. A Taxable item with no tax rate: on Save the pop-up "Set up tax rate" with **Go to Settings** (E4S 4.3) | Saved as Pending E-0001 with "Created MM/DD/YYYY"; P-14 opens with **Generate link** (E4S 4.1) |
| P-12 Invoice form | As P-11: a blank printed form with two empty grey rows ("Item", "$0.00 × 0"), "Invoice" with "Number and date after Save · Due on receipt", totals $0.00, **Choose items** filled blue, **Save** inactive. (The Before and After Photo slots are out of the MVP.) (Story 5.2; BA decision, 21 Dec 2026, as built; was: an empty item list with a large **Add item** button) | — | As P-11: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; a Taxable item with no tax rate: on Save the pop-up "Set up tax rate" with **Go to Settings** (was: field errors, as on P-11) | Saved as Pending I-0001 with "Created MM/DD/YYYY · Due on receipt"; the Invoice screen opens in place of the form, with **Generate link** and **Paid in cash** (Story 5.2; was: "Saved" in the header) |
| P-13 Item picker | My Items is empty: "No items yet. Add your first item." with **Add new item**, and no search field and no counter (BA decision, 21 Dec 2026). Search with no match: "No items found for 'Lin'." (was: "No items found.", BA decision, 16 Dec 2026) | — | The new item's form: save errors as on P-22 (MI19 2.5 §4, §5). Over 20 items: "An estimate can have up to 20 items." (BA decision, 10 Dec 2026; was: "You can add N more items."); at 20, **Add new item** is inactive (E4S 4.2) | Ticked rows are light blue with a blue border; **Save** adds them in the order tapped. A saved new item comes back to the picker ticked, with the earlier ticks kept. A new item saved with Save to My Items ticked: the toast "Saved to My Items." (E4S 4.2) |
| P-14 Document view | — | Skeleton | Try again | Actions by status (below); no timeline in the MVP (BA decision, 22 Dec 2026, per the team's answer; was: Timeline and actions by status) |
| P-16 Expense sheet | Add: both fields empty, with their grey hints; no date (MVP Scope v1.1 Expenses on job) | — | After Save, in red with ⓘ in the hint's place, as in My Items: "Add an expense name.", "This is too long. Please shorten it.", "Keep the expense name on one line.", "Enter an amount more than $0."; a failed save: the red "Couldn't save. Check your signal and try again. Nothing you typed is lost." banner at the top with **Try again** (Epic 6 stories, 11 Dec 2026) | Saved with no message; the row, the Total of Expenses and the Profit change at once (Epic 6 stories, 11 Dec 2026) |
| P-18 Estimates & Invoices | "No estimates yet." and "Tap Add estimate to create one."; search with no match: "No estimates found for 'gazebo'.". Choose job (from **Add estimate** or **Add invoice**) with no job left to choose: the `jobs` icon, "No jobs without an estimate or an invoice." and "Create a new job first.", with no search field and no counter, the same texts as the message after **Add estimate** (E4S 4.14; BA decision, 22 Dec 2026) | Skeleton cards | Try again | Estimates tab: cards grouped by created date ("Today", "Yesterday", "Wed, Nov 25"), newest first; the line "6 estimates" or "1 estimate found", and no line when there are no Estimates at all (E4S 4.13; no line: BA decision, 22 Dec 2026; was: "0 estimates"). Invoices tab: the same, with "Search invoices" (hint "Customer or job"), "3 invoices", cards with the Job title, total, Customer, address, "I-0003 · 11/23/2026" and the status chip, and **Add invoice** pinned at the bottom (client meeting #4, 4 Dec 2026; date groups: BA decision, 7 Dec 2026) |
| P-20 Profit & payments (out of the MVP) | Profit: "No completed jobs this week yet. Completed jobs and their profit will show here." Payments: "No payments yet." | Skeleton figures | Try again | Profit: the overview and Job list. Payments: the log, newest first |
| P-21 Company profile | New account: the email is pre-filled with the sign-up email (M05 D3); without a logo, the business initials are shown (M05 slide 7); the logo is a JPG or PNG of up to 1 MB (M12 D8); a bigger picture is first made smaller in the app and is accepted if it is then up to 1 MB; one that is still over 1 MB is refused with "This picture is too big. Please choose a smaller one." (BA decision, 22 Dec 2026, per the team's answer) | Skeleton | "Add your business name." / "Add your phone number." / "Enter a valid US phone number." (M05 slide 8; BA decision, 21 Dec 2026, as built; was: "Add a business name." / "Add at least one phone number.") | "Saved." and a preview of the Document header (FR-4; M05 slide 8) |
| P-22 My Items | "No items yet. Add your first item.", with no search field and no counter (BA decision, 21 Dec 2026). Search with no match: "No items found for 'Lin'." (was: "No items found.", BA decision, 16 Dec 2026) | — | Errors in words under each invalid field; "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; "This was changed on another device. Reload to see the latest." with **Reload** (MI19 2.4 §3.2, §7) | List sorted by name: letters A–Z first, then names that start with a digit 0–9, then names that start with another character, case-insensitive (BA decision, 22 Dec 2026, per the team's answer; was: A–Z), with S / M badges; a saved item appears in its alphabetical position, no success notification (MI19 2.4 §2.1, §3.2) |
| P-23 Tax & Time zone | No tax saved: no tax is applied to new Documents (M05 slide 9). A Document with a Taxable item can't be saved while the rate isn't set up or is 0%: the pop-up "Set up tax rate" with **Go to Settings** (E4S 4.3; OQ-47 closed). Time zone detected from the phone settings; outside the U.S.: "Eastern Time is set by default. Please select the correct Time zone in Settings." (M05 slides 9–10) | Skeleton | None for the rate: the field doesn't accept letters, a value above 100% or a fourth decimal place (M05 slide 9) | "Saved." Choosing 0% clears the tax name and disables it, with the hint "Tax name is unavailable when the tax rate is 0%." (M05 slide 9; hint agreed with the BAs, 16 Nov 2026) |
| P-24 Get paid by card (Release 2) | Not connected: an explanation and **Connect** | "Checking with the payment company…" | "The payment company needs more information." with **Continue** | "Connected. Customers can pay you by card." Restricted: `banner-warning` "Card payments are paused. The payment company needs something from you." with **Fix** |
| P-25 Subscription (Release 2) | (see the table above) | — | Card declined at the gateway: "The payment didn't go through. Try another card." | "Subscribed. Thank you." |
| P-26 Account | — | — | "Wrong current password." / "At least 8 characters, with a capital letter and a digit." / "This is too long. Please shorten it." for a new password over 128 characters (BA decision, 21 Dec 2026, as built, developers' answer) / "Passwords don't match." / "The new password must be different from the current one." (M05 slide 11) | Password changed: "Saved."; the Provider stays signed in on this device, and all other devices are signed out immediately (FR-1; M05 slide 11; MVP Scope v1.1 Sign in, sign out and staying signed in; M20 0:51–1:09) |
| P-27 Home | No Jobs at all: greeting "Welcome," (with the business name, or alone), "No jobs yet." and "Tap Add job below to create your first one.", no **See all jobs**. Jobs but no Visits in the next 3 days: "No visits in the next 3 days." and "Tap Add job below to plan one.", with **See all jobs**; the heading has no count. Paid card (Could) with nothing paid this month: "$0.00" and "No invoices paid yet this month." (BA decision, 30 Nov 2026) | Skeleton | No internet: only today's date, "Couldn't load.", "Check your signal and try again." and **Try again**, which reloads Home; no greeting and no Paid card (BA decision, 30 Nov 2026) | Visits for the next 3 days, today included, with the count, for example "4 of 5" (FR-66); "Paid in <Month>", out of the MVP (BA decision, 21 Dec 2026; was: Could) (FR-67) |
| P-28 New Job | The Customer row shows "Choose customer"; the address is pre-filled with the Customer's first Address once one is chosen (MVP Scope v1.1 Job card). Choose customer has a counter under the search field, as on the Customers screen: "9 customers", and during a search "2 customers found" or "0 customers found", and a row shows the phone the search matched, as on P-09 (BA decision, 21 Dec 2026, as built). Choose customer with no Customers: no search field, "No customers yet." and "Add your first customer."; search with no match, for example "Lin": "No one called 'Lin'." with no button; **Add customer** stays at the bottom (BA decision, 24 Nov 2026; BUG-029, agreed with the client, 17 Dec 2026; was: the button "Add 'Lin' as a new customer"); all Customers archived: no search field, "All your customers are archived.", as on P-09, and **Add customer** at the bottom (BA decision, 25 Nov 2026) | Choose customer list: skeleton rows, as on P-09 (BA decision, 24 Nov 2026) | **Save** is always active. With the Customer, the Job description or a Visit missing, or a description of spaces only, the Job isn't saved, a short message shows under each such field and focus moves to the first one: "Choose a customer.", "Add a job description.", "Add at least one visit." (BA decision, 24 Nov 2026). No signal: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**. The chosen Customer deleted meanwhile: Choose customer opens again with the warning banner "This customer is no longer available. Choose another one." (BA decision, 17 Dec 2026; was: the same text in red under the Customer row). Choose customer list errors: "Couldn't load. Check your signal and try again." with **Try again**, as on P-09 (BA decision, 24 Nov 2026) | Saved: the Job is **Active**, with today's creation date; the Job screen (P-07) opens; no success notification (BA decision, 24 Nov 2026) |

### Job detail: actions by status (P-07)

The Job screen has no sticky action bar. Its actions sit in two places (BA decision, 24 Nov 2026):
- **Inside the parts:** **Add visit** in Visits (hidden at 5 Visits), **Add estimate** under the "No estimate yet." card, **Add invoice** under the "No invoice yet." card, and **Add expense** under the Expenses card (also on Completed and Canceled Jobs; it disappears at 20 Expenses, Epic 6 stories, 11 Dec 2026). An existing Estimate or Invoice is a row with "Estimate E-0001" with "Created MM/DD/YYYY" or "Invoice I-0001" with "Created MM/DD/YYYY", the total, the status chip and ›; a tap opens it (P-14). Estimate chips: Pending, Approved, Rejected or Canceled (E4S 4.5); Invoice chips: Pending, Rejected, Paid or Canceled (client meeting #4, 4 Dec 2026).
- **The … menu** at the top right: a bottom sheet with the Job description at the top and the actions for the Job's status.

| Job status | … menu |
|---|---|
| Active | **Edit** (blue), **Delete job** (only when allowed, below), **Cancel job**, **Back to job** (outlined). Delete job and Cancel job are white with a red text and border |
| Canceled | **Move to Active** and **Back to job** only: a Canceled Job can't be edited or deleted |
| Completed | No **…** button: a Completed Job can't be edited, deleted or canceled |

**Back to job**, a tap outside the menu or a swipe down closes it and changes nothing. Job rows on P-03 have no **…**: the Provider opens the Job first.

**Edit** opens the "Edit" sheet with ✕, **Cancel** and **Save** (Cancel: BA decision, 25 Nov 2026) and two fields filled in: **Job description \*** and **Address**, with the same rules as on P-28. The Customer can't be changed; Visits are changed on the Visit and Expenses on the Expense. After **Save** the Job screen shows the new values, with no success notification. ✕ or **Cancel** after changes asks "Discard changes?" with **Keep editing** and **Discard**. No signal and changed-on-another-device follow the shared rules (BA decision, 24 Nov 2026).

**Delete job** is shown only for an Active Job with no Estimate and no Invoice, or only a Pending Estimate and/or a Pending Invoice; with an Estimate or an Invoice that isn't Pending it's hidden (FR-25; MVP Scope v1.1 Job actions). A generated link doesn't stop the delete; the link then shows "This link has expired." (BA decision, 22 Dec 2026; OQ-50 closed). The dialog has **Keep job** (blue) and **Delete job** (white, red text and border), and its text depends on what the Job has: nothing: "Delete this job?"; only Pending documents: "Delete this job? Its pending documents will be deleted too."; only Expenses: "Delete this job? Its expenses will be deleted too."; both: "Delete this job? Its pending documents and expenses will be deleted too." (BA decision, 21 Dec 2026; was: Draft, "draft documents") **Delete job** deletes the Job, its Visits, its Pending documents and its Expenses, and opens the Jobs list; the Customer stays in Customers, also one created with **Add customer** on P-28. No success notification (BA decision, 24 Nov 2026).

**Cancel job** asks "Cancel this job?" and "Its estimate and invoice will be canceled too." with **Keep job** (blue) and **Cancel job** (white, red text and border). **Cancel job** makes the Job **Canceled** and moves it to the Canceled tab; its Estimate and Invoice become Canceled, and the cancel date is recorded. The Customer gets nothing: no email and no message. No success notification. There's no "This job is canceled" banner: the red Canceled chip shows the status (BA decision, 24 Nov 2026).

**Move to Active** works at once, without a confirmation: the Job becomes **Active**, its Estimate and its Invoice become **Pending**, so the Customer's earlier approval no longer counts. Their old links show "This link has expired." until the Provider taps **Generate link**; then the same link works for 7 days again, with the same number (client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026). The Job returns to the Active tab, in the group of its next Visit, or under **Visits done** if all its Visits have passed (BA decision, 24 Nov 2026; name: BA decision, 18 Dec 2026). The cancel date is cleared, and a new one is recorded if the Job is canceled again. If **Cancel job** or **Move to Active** fails, the status doesn't change: no signal: "Couldn't save. Check your signal and try again." with **Try again**; changed on another device: "This was changed on another device. Reload to see the latest." with **Reload** (BA decision, 25 Nov 2026).

**Completed** is never set by hand: an Active Job becomes Completed when its Invoice is Paid (by the link or a cash payment), moves to the Completed tab, and the payment date is recorded (FR-20, FR-21; MVP Scope v1.1 Job status; BA decision, 24 Nov 2026). Canceling a Job or moving it back to Active leaves its Visits and Expenses as they were. Copy Estimate is out of the MVP (MVP Scope v1.1: not in the scope).

There's no Sent status in the MVP (Release 2, MVP Scope v1.1 Postponed Functionality). The Invoice is created on approval (FR-37), and an Estimate is canceled only with its Job (MVP Scope v1.1 Estimate status). **Add invoice** is shown on an Active Job when it has no Invoice and its Estimate isn't Pending or Rejected (BA decision, 22 Dec 2026: "on an Active Job" added); **Add estimate** isn't shown once the Job has an Invoice (agreed on 30 Nov 2026; E4S 4.5; closes OQ-60).

### Document view: actions by status (P-14)

**Estimate**

| Status | Primary | Secondary | More actions |
|---|---|---|---|
| Pending | Generate link, then Copy link ("Link copied.") | Edit (header) | Delete (in the form, after "Delete this estimate?") |
| Rejected | Revise (opens P-11 with the latest comment pinned); Save makes it Pending again | — | — |
| Approved | — (an "Approved MM/DD/YYYY" row under Total; BA decision, 18 Dec 2026, was "Approved on") | — | — |
| Canceled | — | — | — |

An Approved Estimate can't be edited or deleted; extra work goes into the Invoice (E4S 4.8). Sent, Sent + Not delivered and Withdraw are gone: there's no Sent status and no emailing in the MVP (MVP Scope v1.1 Postponed Functionality, Send an estimate); there's no Withdraw (E4S 4.4; OQ-48 closed on 2026-12-01; was: Withdraw is open). **Copy** and **Cancel estimate** are out of the MVP: Copy isn't in the scope, and an Estimate is canceled only with its Job (MVP Scope v1.1 Estimate status).

**Invoice**

| Status | Primary | Secondary | More actions |
|---|---|---|---|
| Pending | Generate link, then Copy link ("Link copied." and "The link works until MM/DD/YYYY.") | Paid in cash (under Total, also after Generate link); Edit (header) | Delete (in the form, after "Delete this invoice?") |
| Rejected | Revise (opens P-12 with the latest comment pinned, for example "Linda asked: "Can you do $170?""); Save makes it Pending again | — | — |
| Paid | — (a "Paid MM/DD/YYYY" or "Paid in cash MM/DD/YYYY" row under Total) | — | — |
| Canceled | — | — | — |

There's no Void action: an Invoice is canceled automatically when its Job is canceled (FR-43; MVP Scope v1.1 Invoice status). A Paid Invoice can't be edited, deleted or canceled (MVP Scope v1.1 Invoice management and actions; client meeting #4, 4 Dec 2026). Only a Pending Invoice can be deleted, only in its form; the pop-up "Delete this invoice?" has **Keep invoice** and **Delete**. After the delete, the old link shows "This link has expired."; on a Job with an Approved Estimate, **Add invoice** shows again and creates a new Pending Invoice at once with the Estimate's items and tax, with a new number; the old number isn't used again (client meeting #4, 4 Dec 2026). After Revise and Save, the Invoice is Pending again, with the same number and the same link, and a new 7 days start; nothing needs to be shared again (client meeting #4, 4 Dec 2026). The Sent and Not delivered rows are gone (no Sent status, no emailing); the refund, dispute and duplicate-payment rows are Release 2 (MVP Scope v1.1 Postponed Functionality). Copy is out of the MVP.

### Sharing a Document (FR-28, FR-41)

| Situation | What the Provider sees |
|---|---|
| Email not verified | Banner: "Confirm your email to send documents." with **Resend confirmation** (FR-1). It blocks nothing (BA decision, 21 Dec 2026; OQ-56 closed). |
| Business name or phone missing | Nothing is blocked and there is no "Add your phone number to send"; until the Company profile is filled in, the Document header isn't shown and the Document starts with its number, and the Estimate and Invoice forms show "Your business name and logo appear after you add them in Company profile." in its place (FR-2; BA decision, 21 Dec 2026; OQ-56 closed; header: BA decision, 23 Dec 2026; was: "Add your phone number to send" linked to P-21). |
| Tap Generate link | **Copy link** replaces **Generate link**, with the line "The link works until MM/DD/YYYY." (MVP Scope v1.1 Send an estimate, Send an invoice; E4S 4.6; client meeting #4, 4 Dec 2026). |
| Tap Copy link | The link is copied, and the toast "Link copied." shows (E4S 4.6; client meeting #4, 4 Dec 2026). The Provider pastes the link into any app. The status stays as it was: there's no Sent status (Release 2). |

Out of the MVP, because nothing is emailed: the send confirmation sheet, "Sending…", the "sent to" toast, "Couldn't send" and the bounce handling. Release 2: the "Send anyway" note for Invoices without a Payout account and the gateway-minimum line (MVP Scope v1.1 Postponed Functionality).

### Customer pages

Every state keeps the Provider's Document header. There's no support footer in the MVP (FR-65 is Release 2; BA decision, 21 Dec 2026; closes OQ-54; was: and the support footer).

| State | C-01 Estimate page | C-02 Invoice page |
|---|---|---|
| Normal | The Document, with **Approve** and **Reject** | The Document, with **Reject** and **Pay $150.00**, which opens the Payment page (MVP Scope v1.1 Invoice (Customer's flow); client meeting #4, 4 Dec 2026) |
| Loading | Skeleton, under 2 s (NFR-13) | Same |
| Approve tapped | A pop-up "Approve this estimate?" with the number, business name and total; **Yes, approve** / **Not yet** (E4S 4.8) | — |
| Reject tapped | A bottom sheet "What would you like changed?", required, up to 1,000 characters; **Send** is active only with text (E4S 4.9) | Same (client meeting #4, 4 Dec 2026) |
| Payment page (C-03) | — | **Pay** → "✓ You paid this invoice on MM/DD/YYYY." (BA decision, 22 Dec 2026; was: "✓ Paid MM/DD/YYYY.") on C-02; **Cancel** → back to C-02, nothing changes (MVP Scope v1.1 Customer pays the invoice). The page's texts are in C-03 (Story 8.2; BA decision, 21 Dec 2026, as built; was: open under OQ-62) |
| After the action | "✓ You approved this estimate on 10/27/2026." No buttons; always shown, with no 7-day limit (E4S 4.8; BA decision, 7 Dec 2026) | "✓ You paid this invoice on 11/05/2026.", or "✓ You paid this invoice in cash on 11/05/2026." after **Paid in cash** (BA decision, 22 Dec 2026; was: "✓ Paid 11/05/2026.") No buttons; always shown (client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026) |
| Rejected | "You rejected this estimate on 10/27/2026." No buttons; always shown (E4S 4.9; BA decision, 7 Dec 2026) | "You rejected this invoice on 11/22/2026." No buttons; always shown (client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026) |
| Updated while open (FR-29) | "This estimate was just updated." "Refresh the page to see the latest version." with **Refresh** (E4S 4.7) | "This invoice was just updated." "Refresh the page to see the latest version." with **Refresh** (client meeting #4, 4 Dec 2026); **Pay** and **Reject** are inactive until **Refresh** (BA decision, 21 Dec 2026) |
| Canceled (FR-35, FR-43) | "This estimate was canceled." while the Job is Canceled. No phone (E4S 4.7; BA decision, 7 Dec 2026) | "This invoice was canceled." while the Job is Canceled (BA decision, 7 Dec 2026) |
| Link expired | A Pending document only: 7 days after **Generate link**, after the delete, or after the Job is moved back to Active until **Generate link**: "This link has expired." No phone. Save after **Revise** starts a new 7 days (E4S 4.7; client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026) | Same (client meeting #4, 4 Dec 2026); after 7 days Generate link makes the same link work for another 7 days (BA decision, 7 Dec 2026) |
| Provider blocked (FR-63). Release 2 | The Document is read-only, with no buttons: "Contact Frank's Heating & Air directly." | Same; no payment possible |
| Payout account restricted. Release 2 | — | The "Pay directly" box replaces **Pay** |
| Payment failed at the gateway. Release 2 | — | Back on C-02: "The payment didn't go through. You weren't charged. Try again or use another card." |
| Photo no longer available (NFR-12). Out of the MVP | — | The Photo slot shows "Photo no longer available" |
| Link not found | "This link has expired.": an unknown, deleted or expired link shows the same card, with nothing else (BA decision, 22 Dec 2026, as built; OQ-62 closed for this page; was: "This link isn't valid. Please check the email or contact the business that sent it.", open under OQ-62) | Same |

## Interaction Primitives

- **Tap is the only required gesture.** Every action is a visible, labelled button. Swipes, long-presses and double-taps never hide an action `[ASSUMPTION]`. Pull-to-refresh is allowed as an extra, but every list also has a visible refresh.
- **Numbers:**
  - Amount fields open the numeric keypad (`inputmode="decimal"`) with a "$" prefix.
  - Quantity uses a −/+ stepper and can also be typed.
  - Phone fields open the phone keypad.
- **Dates and times:**
  - The app's own date and time dialogs, the same on every phone: "Select date" with a US calendar and "Select time" with Hour, Minute and AM/PM wheels (BA decision, 21 Dec 2026, as built; BUG-014; was: native date pickers and the phone's time picker).
  - A Visit time is a window: **Start time** and **End time** in the 12-hour format, and the date shows as MM/DD/YYYY (BA decision, 24 Nov 2026).
- **Photos:** out of the MVP (MVP Scope v1.1 Invoice card). Was: "Take photo" opens the camera directly (`capture`). "Choose from phone" opens the gallery. Uploads continue while the Provider keeps editing.
- **Share by link.** The Provider taps **Generate link**, then **Copy**, and pastes it into any app (MVP Scope v1.1 Send an estimate).
- **Confirm only when it can't be undone** or the Customer will see it: cancel a Job, delete, **Paid in cash** ("Paid in cash?" with **Yes, paid** and **Cancel**; client meeting #4, 4 Dec 2026). **Move to Active** on a Canceled Job works without a confirmation (BA decision, 24 Nov 2026). Customer pages confirm **Approve** and **Reject** with a second tap, which also stops email scanners from acting (NFR-9); **Pay** opens the Payment page with **Pay** and **Cancel** (MVP Scope v1.1 Customer pays the invoice).
- **Cancel subscription** (Release 2) **is undoable instead of confirmed.** One tap cancels, and P-25 offers **Keep my subscription** until the period ends. This keeps FR-7 at 3 taps: More → Subscription → Cancel subscription `[ASSUMPTION]`.
- **Back always works.** The browser Back button and the header ← return to the previous screen; on a form with changes they first ask the unsaved changes question, as in My Items, so typed data isn't lost by accident; nothing autosaves (BA decision, 22 Dec 2026; was: without losing typed data (drafts autosave)).
- **Phone numbers are links:** tapping a phone number calls it. An Address and an Email are plain text, not links (BA decision, 17 Dec 2026; was: tapping an Address opens the phone's maps app `[ASSUMPTION]`).
- **Banned:**
  - hamburger menus;
  - icon-only buttons (except the three-dot button on My Items rows, MI19 2.4 §2.1, the **…** button on the Job screen and ✕ on forms and sheets, BA decision, 24 Nov 2026);
  - swipe-only actions;
  - carousels;
  - charts in Profit & payments (plain numbers only) `[ASSUMPTION]`;
  - badges or streaks that nag;
  - pop-ups on app open;
  - auto-playing tours.

## Accessibility Floor

The client asked for **no special accessibility features** (T 1:21:49). This floor is what simply makes the product usable for a 60-year-old on a phone outdoors (NFR-18), and it costs almost nothing. Visual contrast is in DESIGN.md.

- **Text size:** body text is 18 px (`{typography.body}`), and nothing is smaller than 16 px. The layout must still work at 200% browser zoom and with the phone's large-text setting, with no truncated buttons and no horizontal scrolling.
- **Tap targets:** at least 48 × 48 px (`{spacing.tap-target}`), with 8 px between adjacent targets (MVP Scope v1.1 Non-functional requirements: buttons at least 48 px).
- **Labels:** every field has a visible label above it; placeholder text is never the only label. Required fields are marked with an asterisk (*), and optional fields carry no "(optional)" label (M05 D4). Every icon has a text label beside it, or an accessible name if it stands alone in the header (the bell: "Notifications", or "Notifications, new" while the red dot shows, with no number; Notifications mockups approved by the client, 15 Dec 2026; was: "Notifications, 2 unread").
- **Passwords:** every password field has an eye icon on the right to show or hide the password (M05 D6).
- **Pressed state:** every button visibly changes colour while tapped (`{colors.primary-pressed}` for primary buttons), so the Provider sees the tap registered (M05 00:18:44).
- **Errors:** shown in words under the field, plus an icon and colour, never colour alone. The first error gets focus.
- **Status:** chips always contain the word. Profit uses a minus sign and the word "Loss", not only red. Blocked buttons in Read-only mode (Release 2) say why when tapped and announce "blocked, subscribe to continue" to screen readers.
- **Keyboard and screen readers:** basic support follows from semantic HTML: buttons are `<button>`, links are `<a>`, and every form field has a `<label>`. Focus is visible (`{components.focus-indicator}`), the order follows reading order, and sheets and dialogs trap focus and return it when closed. Toasts are announced politely.
- **Motion:** only short transitions of 200 ms or less. If the device is set to reduce motion, there are none.
- **Time limits:** none on any Provider screen or Customer page. Toasts hold no actions, so missing one loses nothing.

## Responsive & Platform

| Width | Layout |
|---|---|
| 360–599 px (phone) | Single column, bottom tab bar, sticky action bar, sheets from the bottom. |
| 600–1023 px (tablet) | Same as phone; content max width 640 px, centred |
| ≥ 1024 px (desktop) | Side bar with the five items. **P-11 Estimate form**: a full screen, shown on a computer as the same single column in the middle (E4S). **P-12 Invoice form**: the same as P-11, a full screen shown on a computer as the same single column in the middle, with no live preview (Story 5.2; BA decision, 21 Dec 2026, as built; was: a bottom sheet now, BA decision, 25 Nov 2026, a centred dialog on a computer; the live preview is designed with Epic 5). **P-07 Job detail**: left to the developers (BA decision, 24 Nov 2026). Sheets become centred dialogs. |
| Customer pages, any width | Single column, max width 640 px, with the Provider's header on top; there's no support footer in the MVP (BA decision, 21 Dec 2026; was: and the support footer at the bottom). They must work in messaging and email apps (NFR-3). |

- **Browsers:** the targets are in NFR-3, with QA on mobile first (NFR-1).
- **Sunlight:** a light theme, for maximum outdoor contrast. The dark theme the client asked for (M12 D9) is Release 2 (MVP Scope v1.1 Postponed Functionality; M20 17:42).
- **Installing:** the app can be installed from the browser (NFR-2), but there's no "Add to Home Screen" hint and no push notifications in the MVP (BA decision, 21 Dec 2026, as built; OQ-61 closed; was: a hint once after the first sent Estimate, push offered only after installing, both open under OQ-61).

## Inspiration & Anti-patterns

- **From Invoice Simple:** the client likes how quickly an invoice is made and sent there (T 0:04). We keep that one-screen form, laid out like the page the Customer will see, so there's no separate preview, and its tax settings (BR-12) (E4S 4.1; BA decision, 21 Dec 2026; was: that one-screen editor with a live preview of what the Customer will see).
- **From the Workiz calendar:** the client's own reference (T 1:02:40). A month grid with dots, then tap a day for its Visit cards. Nothing more. Release 2, with the month calendar.
- **From messaging apps (WhatsApp, iMessage):** the "Sent" feeling. The Customer page reads like a message, with one obvious reply button.
- **From the module-4 team's spec:** separate Estimate and Invoice editors and one end-to-end story (see Foundation). Its Jobs home screen, four tabs, Estimates list in More and check before sending were replaced in version 9 (MVP Scope v1.1).
- **Rejected: Housecall Pro-style density.** Dashboards, side menus and many tabs. The client called these products too complex for solo providers (T 0:04, T 1:19:13).
- **Rejected: accounting-style screens.** Ledgers, charts and tax reports (T 29:34). Profit is two plain numbers and a result.
- **Rejected: onboarding tours and empty dashboards.** First run lands on Home, which says "Welcome," and "No jobs yet." (BA decision, 30 Nov 2026).

## Key Flows

Protagonists and stories mirror the PRD's user journeys (PRD §2.4). Screen IDs refer to the Information Architecture. Flow 0 is the whole story at a glance; Flows 1–7 are the detailed versions, one per UJ. Version 9 rewrote Flows 0–6 to follow MVP Scope v1.1; Flows 7 and 8 are Release 2.

### Flow 0: Frank's first Job, from Estimate to profit (Frank, 58, HVAC; Linda, homeowner; UJ-1 to UJ-6)

1. **Add job** → **P-28**: Linda as the Customer, added with **Add customer**, her address pre-filled, a short description and a Visit → **Save** → **P-07** (Flow 1).
2. **Add estimate** → **P-11**: Linda's details come from the Job. **Add item** twice, Total $180.00 → **Generate link** → **Copy**, and he sends the link to Linda in a text message (Flow 1).
3. Linda rejects with "Can you do $150?". Frank revises and shares a new link, and Linda approves (Flow 2).
4. Frank gets an email, and the app creates a Pending Invoice on the Job with the same items (Flow 2).
5. Thursday: **Home** lists the Visit → the Job (Flow 3). He logs the part and fuel with **Add expense** (Flow 6).
6. He opens the Invoice → **Generate link** → **Copy**, and sends it to Linda (Flow 4).
7. Linda taps **Pay $150.00**, then **Pay** on the Payment page. The Invoice turns **Paid** and the Job **Completed** (Flow 4).
8. **Climax:** on Linda's Job, the Profit figure reads "Invoice (before tax) $150.00 · Expenses $50.00 · **Profit $100.00**". For the first time, Frank knows what a Job made.

### Flow 1: First Estimate in the driveway (Frank, 58, HVAC, after inspecting Linda's AC; UJ-1)

1. Frank opens the link from the ad on his phone and goes to **P-01**: email and password. He taps **Create account** and is signed in at once; a banner asks him to confirm his email, and it blocks nothing (Story 1.2; BA decision, 22 Dec 2026, per the team's answer; was: "Check your email." He taps the link in his inbox and comes back, signed in). Whether a Trial starts here is open `[OPEN — OQ-55]`.
2. **P-02**: "Your business name" and "Your phone". **Continue** (or **Skip for now**, to fill them in later in the Company profile). His time zone is detected from his phone settings, and tax is left at 0% (FR-3; M05 slide 10).
3. **P-27 Home** (first run: "Welcome,", "No jobs yet." and "Tap Add job below to create your first one."). He taps **Add job**.
4. **P-28**: he taps "Choose customer", then **Add customer**. The Customer form opens; he types Linda's name, email, phone and address and saves. Linda is saved to Customers at once, and the New Job form shows her, with her address pre-filled. He types a short description of the work and adds a Visit: date, start and end time, and purpose. **Save**, and **P-07** opens.
5. **Add estimate** → **P-11**: Linda's name, address and phone come from the Job and can't be edited. **Choose items** opens **P-13**. He types "Filter housing", $90, with "Save to My Items" ticked. He adds "Labor", $90. The Total reads **$180.00**. An Estimate with a Taxable item saves only when the tax rate in Settings is above 0%; otherwise **Save** shows "Set up tax rate" with **Go to Settings** (E4S 4.3; OQ-47 closed).
6. He taps **Save**: the Estimate screen shows E-0001 the way Linda will see it, with **Generate link**; he taps it, then **Copy link**. He pastes the link into a text message to Linda.
7. **Climax:** the Estimate is shared. It stays **Pending**, because there's no Sent status in the MVP (E4S 4.1; MVP Scope v1.1 Postponed Functionality). Frank puts the phone in his pocket.

**Failure:** Linda doesn't open the link within 7 days, and it stops working (MVP Scope v1.1 Revise and resend). She sees "This link has expired."; Frank taps **Generate link** on the Estimate, and the same link works for another 7 days (E4S 4.6; BA decision, 7 Dec 2026).

### Flow 2: Linda asks for a lower price (Linda, homeowner, on her laptop; Frank in his van; UJ-2)

1. Linda opens Frank's text message and taps the link, which opens **C-01**.
2. She sees Frank's business name, phone and address `[OPEN — OQ-57]`, Estimate E-0001, the items with their S / M and taxable marks, and **Total $180.00** (MVP Scope v1.1 Estimate card). She taps **Reject**. A bottom sheet opens: "What would you like changed?" She types "Can you do $150?" and taps **Send** (E4S 4.9; BA decision, 21 Dec 2026, as built; was: a text box appears, and she taps **Send to Frank**, the second, confirming tap).
3. Frank gets an email with her comment (MVP Scope v1.1 Email notifications). He opens the Job from the **Jobs** tab (**P-03**), then the Estimate, and taps **Revise**.
4. **P-11** opens with her comment pinned at the top. He changes Labor to $60 and taps **Save**: the Estimate is Pending again, with the same number and the same link, which shows the new version; Save starts a new 7 days, so there's nothing to send again (E4S 4.11; BA decision, 7 Dec 2026; M20 7:13).
5. Linda opens the same link. If the page is still open, a banner shows "This estimate was just updated." with **Refresh** (E4S 4.7). She sees the new total and taps **Approve**, then **Yes, approve**.
6. **Climax:** Frank gets an email that Linda approved, and the app creates a Pending Invoice on the Job with the same items (MVP Scope v1.1 Estimate status, Email notifications; client meeting #4, 4 Dec 2026).

**Failure:** Linda never responds. The Estimate stays as it was, and no reminder goes out in v1 (UJ-2, OQ-26). Frank can call her from the Job.

### Flow 3: Scheduling the work (Frank, after the approval; UJ-3)

1. Frank opens Linda's Job (**P-07**). He taps **Add visit**, which opens **P-08**.
2. He picks Thursday, 11/05/2026, a start and end time, 8:00 AM–12:00 PM, and the purpose (MVP Scope v1.1 Job card; BA decision, 24 Nov 2026). **Save**. The Job stays **Active** (MVP Scope v1.1 Job status).
3. On Thursday he opens the app, and **Home** (**P-27**) lists the Visit among the Visits for the next 3 days (MVP Scope v1.1 Main page).
4. **Climax:** he taps the Visit and he's in Linda's Job; "‹ Home" takes him back. No notepad needed.

**Failure:** he sets an end time equal to the start, and the Visit isn't saved (an earlier end time is on the next day: BA decision, 25 Nov 2026); "End time must be after the start." shows under the field. An overlapping Visit shows a warning under the time fields, and saving is still allowed (FR-22) (BA decision, 24 Nov 2026).

### Flow 4: Invoice and payment by link (Frank, in the driveway; Linda, on her sofa; UJ-4)

1. When Linda approved, the app created a Pending Invoice on the Job with the Estimate's items (FR-37; client meeting #4, 4 Dec 2026). On **P-07**, Frank taps the Invoice in the Invoice part, and the Invoice screen (**P-14**) opens.
2. He taps **Generate link** and **Copy link**, and sends the link to Linda.
3. Linda opens **C-02**: Frank's business details, the items and **Pay $150.00**. She taps it, and the Payment page (**C-03**) opens with **Pay** and **Cancel**. She taps **Pay** (MVP Scope v1.1 Customer pays the invoice). C-02 then reads "✓ You paid this invoice on 11/05/2026."
4. **Climax:** the Invoice is **Paid**, the Job is **Completed**, and Frank gets an email (MVP Scope v1.1 Customer pays the invoice, Email notifications).

The tap count for NFR-17 is open now that the Invoice is created automatically `[OPEN — OQ-63]`.

**Failure:** Linda taps **Cancel** on the Payment page. She's back on C-02, and nothing changes for Frank until she pays (MVP Scope v1.1 Customer pays the invoice).

### Flow 5: A regular Customer pays (Rosa, 61, lawn care; Mr. Doyle, 74; UJ-5)

1. Rosa taps **Add job** (**P-28**) and picks Mr. Doyle on the Choose customer screen. She types the description and adds a Visit. **Save**, and **P-07** opens.
2. She taps **Add invoice**, without an Estimate (MVP Scope v1.1 Invoice management and actions). **P-12**: **Choose items**, then "Mowing, $45" from My Items, and **Save**: the Invoice is Pending, and **Add estimate** isn't shown on the Job any more (client meeting #4, 4 Dec 2026; BA decision, 21 Dec 2026, as built; was: greyed out). **Generate link** → **Copy link**, and she sends the link to Mr. Doyle.
3. Mr. Doyle opens **C-02**, taps **Pay $45.00**, then **Pay** on the Payment page (FR-47, FR-48; T 57:49).
4. **Climax:** the chip reads **Paid**. The Job is **Completed**, and $45.00 counts in the Job's Profit. The Invoice shows a "Paid MM/DD/YYYY" row (client meeting #4, 4 Dec 2026).

**Cash:** Mr. Doyle pays Rosa $45.00 in cash instead. She opens the Invoice and taps **Paid in cash**, then **Yes, paid** in the pop-up. The Invoice becomes **Paid** with a "Paid in cash MM/DD/YYYY" row, and the Job **Completed** (MVP Scope v1.1 Invoice status, Job status; client meeting #4, 4 Dec 2026).

**Delay:** a week later Mr. Doyle still hasn't paid, and the link has stopped working after 7 days (MVP Scope v1.1 Revise and resend). Mr. Doyle sees "This link has expired."; Rosa taps **Generate link** on the Invoice, and the same link works for another 7 days (BA decision, 7 Dec 2026).

### Flow 6: Friday evening, did Linda's Job make money? (Frank, on the sofa; UJ-6)

1. During the week, on Linda's Job, he tapped **Add expense** (**P-16**) twice: "Filter housing $38" and "Fuel $12", each an Expense name and an amount (MVP Scope v1.1 Expenses on job).
2. Friday: he opens Linda's Job. The Profit figure reads "Invoice (before tax) $150.00 · Expenses $50.00 · **Profit $100.00**" (MVP Scope v1.1 Job profit).
3. **Climax:** he opens another Job, "Gutter cleaning – Pine St". Its Profit reads $8.00. That Job made him $8.
4. **Resolution:** **More** → **My Items**, where he finds "Gutter cleaning" and raises the price.

The weekly overview ("This week you made…", **More** → **Profit & payments**) is out of the MVP (MVP Scope v1.1).

**Edge:** a Job with Expenses but no Invoice shows no Profit; its Profit part reads "The profit shows once this job has an invoice." (FR-58; client remark, 10 Dec 2026). When the Expenses are larger than the Invoice total before tax, it reads "Loss −$20.00" in red. A Canceled Job reads "Profit isn't counted for a canceled job." (Epic 6 stories, 11 Dec 2026).

### Flow 7: Trial ends; later, he cancels (Frank; UJ-7)

**Release 2** (MVP Scope v1.1 Postponed Functionality).

1. Day 11: Home shows "4 days left in your trial." with **Subscribe**. He ignores it.
2. Day 15: every screen shows "Your trial has ended." with **Subscribe**. Everything is still there. He taps the blocked **Add estimate**, and the sheet says "Subscribe to continue."
3. He taps **Subscribe** and goes to **P-25**, where he sees the price and pays. The banner disappears, and everything works again (FR-10).
4. A year later: **More** (1) → **Subscription** (2) → **Cancel subscription** (3). P-25 reads "Canceled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** (FR-7).

**Failure:** the renewal payment fails. Frank gets a Notification, and every screen shows "Payment failed, update your card by 11/13/2026 to keep working." with **Update card**. After 7 days without a fix, the account switches to Read-only mode (FR-8).

### Flow 8: A complaint and a block (the client's support staff; FR-63–FR-65)

**Release 2** (MVP Scope v1.1 Postponed Functionality).

1. A Customer uses the support email in the footer of an Invoice page to report a fake Invoice.
2. Support signs in to **A-01** with a two-factor code, finds the Provider on **A-02** by business name, and opens **A-03**.
3. They tap **Block**, enter the reason, and confirm.
4. **Climax:** the Provider can no longer sign in and gets an email with the reason. Their Customer links show the Document read-only with "Contact {business name} directly", and open checkouts are canceled. The audit log records who blocked the account, when and why.

## Open UX questions

| # | Question | Blocks | PRD link |
|---|---|---|---|
| UX-1 | **Superseded:** navigation is Home, Jobs, Add job, Customers, More (MVP Scope v1.1 App navigation; M20 1:57); no hamburger (M05 D1). | Navigation | FR-68 |
| UX-2 | The support footer is required (FR-65). Should it name the product ("Sent with {product}"), or show the support email only? It's free marketing, but the Provider's brand should lead. Email only until decided. | C-01–C-04 | FR-65, OQ-23, OQ-54 |
| UX-3 | Should Estimates allow photos of the problem? Photos are out of the MVP (MVP Scope v1.1 Invoice card). | P-11 | OQ-2 |
| UX-4 | **Reversed:** Documents are shared by a generated, copied link (MVP Scope v1.1 Send an estimate). | P-14 | OQ-3 |
| UX-6 | Canceling the Subscription takes one tap with an undo, instead of a confirm dialog, to meet FR-7's 3 taps. Does the client accept that? Release 2. | P-25 | FR-7 |
| UX-7 | The Customer card's history is Release 2 (MVP Scope v1.1 Postponed Functionality). Call or message buttons wait for OQ-38. Until then, the card shows details only. | P-10 | OQ-38 |
| UX-8 | **Closed:** Preview action (MVP Scope v1.1 Estimate management and actions). **Changed on 2026-11-30** (E4S 4.1, 4.6; recorded on 22 Dec 2026): there's no separate Preview; the form and the Estimate or Invoice screen look like the Customer's page. | P-11, P-12 | OQ-36 |
| UX-9 | **Closed:** Option B (Cards, each item in its own box) on every screen, as DESIGN.md and the app (BA decision, 17 Dec 2026; was: Option A (Flat, rows divided by lines) or Option B (Cards)?, M05 open items, 00:15:36). | All screens | — |

UX-5 (a Home card for Invoices unpaid for more than 7 days) was dropped: FR-56 doesn't list that trigger, and OQ-26 rules out reminders in v1.

## Assumptions index

| Where | Assumption |
|---|---|
| Foundation | Any component library is restyled to DESIGN.md tokens |
| Information Architecture | Every surface at most two taps from a tab |
| Voice and Tone | Plain on-screen words instead of some Glossary terms; a weekday may go before a date |
| Component Patterns | Attention cards and when they disappear (out of the MVP); a toast never carries a required action |
| State Patterns | Blocked buttons in Read-only mode (Release 2) (BA decision, 22 Dec 2026: nothing autosaves; was: Draft autosave) |
| Interaction Primitives | Tap-only actions; tap to call; an Address isn't a link (BA decision, 17 Dec 2026); cancel subscription with undo instead of a confirm (Release 2); no charts |
| Responsive & Platform | No install hint and no push in the MVP (OQ-61 closed, 21 Dec 2026; was: PWA hint after the first sent Estimate; push only after installing) |
