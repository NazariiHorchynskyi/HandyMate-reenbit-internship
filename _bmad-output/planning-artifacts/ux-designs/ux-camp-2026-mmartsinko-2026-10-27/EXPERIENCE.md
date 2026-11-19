---
name: HandyMate
status: draft
created: '2026-10-27'
updated: '2026-11-19'
sources:
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md # version 7, FR-1..FR-65, NFR-1..NFR-26, UJ-1..UJ-7; the copy at docs/discovery/27-10-26/prd.md is version 3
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
  - _bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md # Stories 2.4–2.5 approved by the client 2026-11-19; cited as "MI19 2.x §n"
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/addendum.md
  - _bmad-output/planning-artifacts/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md
  - docs/tnovik-module-4/EXPERIENCE.md # module-4 team spec; screens and flows kept are listed under Foundation
  - docs/discovery/27-10-26/raw notes.docx # 26 Oct 2026 discovery call
---

# HandyMate: experience spine

> How the product works: surfaces, flows, states, interactions and accessibility. How it looks lives in [DESIGN.md](DESIGN.md), and this file refers to its tokens as `{path.to.token}`. Product scope and rules live in the PRD. This file adds behaviour only and cites PRD IDs (FR, NFR, BR, UJ, OQ).
>
> **"T 13:20"** is a timestamp in the client call. **`[ASSUMPTION]`** marks a UX default written by the AI agent while drafting the documents, which the client hasn't stated; each one is indexed at the end. Glossary terms (Job, Visit, Version, Customer link…) follow PRD §3.

## Foundation

**Form factor:**
- A responsive web app, designed mobile-first (NFR-1, T 39:18, T 1:41:20).
- **The phone is the main device.** The Provider works on site, takes Photos and sends Documents from the phone (T 1:39:53). A desktop is secondary and is used for the same tasks, with more room.
- The design starts at **360 px** wide.
- No native app. Installing as a PWA is the developers' call (NFR-2).

**Two audiences, two surfaces:**

| Surface | Who | Entry | Login |
|---|---|---|---|
| **Provider app** | The Provider, about 60, not comfortable with technology (T 1:21:49) | Bookmark or home-screen icon | Yes |
| **Customer pages** | The Customer: homeowner, spouse, property manager (T 1:10:10) | A Customer link in an email | **Never** (T 1:43:24) |
| Admin tool | The client's staff | Internal URL | Separate, with two-factor authentication (FR-64) |

**The three design principles**, from what the client said about the users:
1. **"As easy as texting"** (client brief):
   - A Customer page is one screen, with one obvious button and nothing to sign up for.
   - Sending a Document feels like sending a message. One check of who it goes to, then "Sent".
2. **Built for someone around 60 in a van** (T 1:21:49, T 16:35):
   - large text, large buttons, every icon labelled with words;
   - one main action per screen;
   - no hidden gestures, no hamburger menus, no jargon.
3. **As few steps as possible** (T 1:21:49, T 47:21):
   - Approved Estimate to sent Invoice takes at most 3 taps (NFR-17).
   - Forms ask only for what's needed now; everything else is optional and can be added later.

**UI system:** none named. The developers choose the front-end technology (T 39:18). `DESIGN.md` defines the tokens, and any component library must be restyled to match them `[ASSUMPTION]`.

**Taken from the module-4 spec** (`docs/tnovik-module-4/EXPERIENCE.md`), by the user's decision on 10/28/2026. The rest of that spec wasn't adopted. Its terms are mapped to our PRD Glossary: Operator → Provider, Inspection → Estimate visit, Catalog → My Items on screen (MI19 2.4).

| Module-4 item | Here | Note |
|---|---|---|
| UX-1: bottom bar Jobs · Calendar · Customers · More | Navigation | Replaces our five tabs and the Money tab |
| UX-13, S-05: Jobs is the home screen | P-03 Jobs home | "Needs you" attention cards added on top |
| S-07 Estimate editor, S-09 Invoice editor | P-11, P-12 | Replace our shared Document editor |
| S-08 Estimates list in More | P-18 | An Invoices list (P-19) sits next to it for FR-45 |
| UX-2: "New Estimate" always at hand | P-03, P-10, P-18 sticky bars | — |
| UX-5: confirm before sending, showing the email | Send confirmation sheet | Replaces our "no Are you sure" rule |
| F-1: one end-to-end first-Job story | Flow 0 | Flows 1–7 stay, traced to UJ-1–UJ-7 |

## Information Architecture

### Provider app: navigation

**Navigation by screen size:**
- **Phone and tablet (< 1024 px):** a bottom tab bar with **four labelled tabs**. Each has an icon **and** a word; icons are never shown alone.
- **Desktop (≥ 1024 px):** the same four items in a left navigation rail.
- No hamburger menu and no drawer. The client accepted this structure (M05 D1).
- The active tab and the active sub-tab (for example the **Open** filter on Jobs) are highlighted, so the Provider always sees where they are (M05 00:19:04).

| Tab | Purpose | Main FRs |
|---|---|---|
| **Jobs** (home) | "Needs you" cards, then the Job list; **New Estimate** | FR-24, FR-56, FR-26 |
| **Calendar** | Month view with dots, and the Visits for a day | FR-60–FR-62 |
| **Customers** | Customer list and Customer cards; **New customer** | FR-11–FR-15 |
| **More** | Estimates, Invoices, Profit & payments; then settings | FR-36, FR-45, FR-55, FR-59, FR-3–FR-10, FR-16, FR-50 |

**Header (every Provider screen):** the screen title on the left (with ← Back on screens below a tab), and on the right the **Notifications** bell with an unread count (FR-56). Until notifications ship, tapping the bell shows "Coming soon" (M05 D2). Nothing else sits in the header.

**Depth:** every surface is at most two taps from a tab, plus sheets `[ASSUMPTION]`.

### Provider app: surfaces

| ID | Surface | Reached from | Purpose | PRD |
|---|---|---|---|---|
| P-01 | Sign up / Sign in / Reset password / Verify email | Landing page, email link | Get in | FR-1, FR-63 |
| P-02 | Onboarding: one screen with two fields | After sign-up | Business name and phone, nothing else; can be skipped | FR-2 |
| P-03 | **Jobs home** | App open; Jobs tab | "Needs you" cards; Job list with an Open / Completed / Cancelled filter; **New Estimate** | FR-24, FR-56, FR-26 |
| P-04 | Notifications | Bell in the header | Every Notification, newest first; tap to open the Document or Job | FR-56 |
| P-05 | Calendar month | Calendar tab | Dots on days that have Visits | FR-60 |
| P-06 | Calendar day sheet | Tap a day | Visit cards in time order | FR-61, FR-62 |
| P-07 | **Job detail** | A Job row, a Visit card, an attention card, a Notification | Customer, status, Visits, Estimate vs Invoice, Expenses, Profit | FR-18–FR-23, FR-25, FR-58 |
| P-08 | Visit sheet | Job detail → "Add visit"; a Visit row | Date, start and end time, type, Address, details | FR-22 |
| P-09 | Customers list | Customers tab | Search by name or phone; **New customer** | FR-12 |
| P-10 | Customer card | A Customer row; Customer picker → "New customer" | Details, Addresses, On-site contact, Private notes; start an Estimate, Invoice or Job | FR-11, FR-13–FR-15 |
| P-11 | **Estimate editor** | "New Estimate" (Jobs home, Customer card, Estimates list, Job detail); Edit; Copy | Customer, items, tax, totals; **Send to {Customer}** | FR-26, FR-27, FR-34, FR-40 |
| P-12 | **Invoice editor** | "Create Invoice" (Job detail, Approved Estimate); "New Invoice" (Customer card, Invoices list, Job detail); Edit; Copy | Customer, items, tax, totals, Photos; **Send Invoice to {Customer}** | FR-37–FR-40, FR-42, FR-44 |
| P-13 | Item picker sheet | Editor → "Add item" | Select one or several items from My Items, or add a new item and save it to My Items (MI19 2.5) | FR-17 |
| P-14 | **Document view** | After sending; from lists, Job detail, Notifications | What the Customer sees, plus the status timeline, Versions and the actions for its status | FR-28–FR-36, FR-41–FR-46, FR-53, FR-54 |
| P-16 | Expense sheet | Job detail → "Add expense" | Description, amount, date, Visit | FR-57 |
| P-17 | **More** | More tab | Two groups of rows: Lists and Settings | — |
| P-18 | Estimates list | More → Estimates | Every Estimate: number, Customer, total, date, status; **New Estimate** | FR-36 |
| P-19 | Invoices list | More → Invoices | Every Invoice: number, Customer, total, date, status; **New Invoice** | FR-45 |
| P-20 | **Profit & payments** | More → Profit & payments | **Profit:** This week / This month overview. **Payments:** the Payments log | FR-55, FR-59 |
| P-21 | Company profile | More | Business name, phones (one or two), address, email, logo (M05 slide 7, D3) | FR-3, FR-4 |
| P-22 | My Items (Catalog) | More | Catalog items; the Item picker has no link to My Items (MI19 2.5 §9) | FR-16 |
| P-23 | Tax and time zone | More | Tax settings and time zone | FR-3 |
| P-24 | Get paid by card | More; the note before sending an Invoice | Connect the Payout account | FR-50 |
| P-25 | Subscription | More; trial and Read-only banners; "Subscribe to continue" | Plan, subscribe, card, cancel | FR-5–FR-10 |
| P-26 | Account | More | Change password (current, new, new again), sign out (M05 slide 11). Changing the sign-in email is out of the MVP | FR-1 |

The surface IDs were renumbered in this update. The mapping is in the UX memlog.

### Customer pages

Open from a Customer link. One page per Version. No navigation. Every page and every Customer email ends with the support footer (FR-65).

| ID | Surface | Purpose | PRD |
|---|---|---|---|
| C-01 | **Estimate page** | Read the Estimate; **Approve**, or **Reject** with a comment | FR-30, FR-31, NFR-9 |
| C-02 | **Invoice page** | Read the Invoice and see its Photos; **Pay online**, or the "Pay directly" box | FR-41, FR-47, FR-48 |
| C-03 | Payment gateway page | The gateway's hosted page; leaves our product and comes back | FR-47, FR-49, NFR-10 |
| C-04 | Result and state pages | Message-only pages for every state after an action (State Patterns › Customer pages) | FR-29, FR-31, FR-33, FR-35, FR-37, FR-42, FR-43, FR-48, FR-63 |

### Admin tool

These are internal desktop pages in DESIGN.md's visual language. They're never seen by Providers or Customers.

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
| 4.2 Trial and Subscription | P-25, plus the trial and Read-only banners | Flow 7 |
| 4.3 Customers | P-09, P-10 | Flows 1 and 5 |
| 4.4 Catalog | P-13, P-22 | Flows 1 and 6 |
| 4.5 Jobs and Visits | P-03, P-07, P-08 | Flows 0, 2 and 3 |
| 4.6 Estimates | P-11, P-14, P-18, C-01, C-04 | Flows 0, 1 and 2 |
| 4.7 Invoices | P-12, P-14, P-19, C-02, C-04 | Flows 0, 4 and 5 |
| 4.8 Payments | P-24, C-02, C-03, P-20 | Flows 4 and 5 |
| 4.9 Notifications | P-03 cards, P-04 | Flows 1, 2 and 4 |
| 4.10 Expenses and Profit | P-16, P-07, P-20 | Flows 0 and 6 |
| 4.11 Calendar | P-05, P-06 | Flow 3 |
| 4.12 Administration | A-01–A-03; support footer on C-01–C-04 | Flow 8 |

## Voice and Tone

The product's brand voice lives in DESIGN.md (Brand & Style). This section covers microcopy. **Write like a helpful neighbour texting, not like accounting software.**

| Do | Don't |
|---|---|
| "Estimate E-0001 sent to linda@example.com, $180.00." | "Estimate successfully dispatched" |
| "Linda approved Estimate E-0001, $150.00. Schedule the work." | "Status changed: APPROVED" |
| "Couldn't save. Check your signal and try again. Nothing you typed is lost." | "Error 500" / "Network error" |
| "This week you made $920.20." | "Net profit (period): 920.2" |
| Short sentences. One idea each. Name the person. | Jargon, abbreviations, all caps, exclamation marks. |

**Formats** (NFR-6): amounts as **$1,234.56**, negatives as **−$45.00**, dates as **11/06/2026**, times as **8:00 AM–12:00 PM**. A weekday may be added in front ("Thu, 11/06/2026") `[ASSUMPTION]`. Document numbers are always shown: **E-0001**, **I-0001** (FR-40).

**UI words vs Glossary terms.** The PRD Glossary stays the contract for developers and data. On screen, the Provider sees plainer words where the Glossary word is jargon `[ASSUMPTION]`:

| Glossary (PRD §3) | On screen |
|---|---|
| Line item | Item |
| Catalog | My Items |
| Customer link | link (for example, "Open the link") |
| Version | "Version 2" in the timeline, and on the button "Send version 2" |
| Payout account | "Get paid by card" in More; "payment account" in sentences |
| Payment fee | Payment fee |
| Expense | Expense |
| Profit overview, Payments log | "Profit & payments", with the tabs "Profit" and "Payments" |
| Read-only mode | "Your trial has ended" or "Your subscription has ended"; blocked actions say "Subscribe to continue" (FR-9) |
| Private note | "Notes (only you see these)" |
| Company profile | Company profile |

**Customer pages:**
- The voice of the **Provider's business**, never the product's.
- Use the Provider's name in sentences: "Frank's Heating & Air sent you an estimate."
- The only product line is the support footer: "Problem with this document? Contact support@{product domain}." (FR-65).

## Component Patterns

Behaviour only. The visual specs are in DESIGN.md (Components).

| Component | Where | Behaviour |
|---|---|---|
| **Attention card ("Needs you")** | P-03, above the Job list | One card per FR-56 event the Provider should act on, newest first. Its one button depends on the event (list below the table). A card disappears once its action is done or the item is opened. The section is hidden when there are none. The Notifications list keeps everything `[ASSUMPTION]`. |
| **Sticky action bar** | P-03, P-07, P-09, P-10, P-11, P-12, P-14, P-18, P-19, C-01, C-02 | The one main action for the screen, pinned to the bottom within thumb reach. At most one primary and one secondary button. Anything else goes behind **More actions**. |
| **"More actions" sheet** | P-07, P-14 | A bottom sheet listing the less common actions in words. Which actions appear depends on the status (State Patterns › Document view). A destructive action asks for confirmation first. |
| **Status chip** | Lists, P-07, P-14, Visit cards | A word plus a colour family (DESIGN.md › Status chip). A marker or flag (Not delivered, Refunded, Disputed, Possible duplicate payment) shows as a second chip after the status. |
| **Job status control** | P-07, top | Opens a sheet with all five statuses; any status can go to any other (FR-20). Choosing **Completed** records the date and time, shown as "Completed 11/05/2026, 3:20 PM". Leaving Completed clears it. **Cancelled** asks: "Cancel this Job? Its visits stay on the calendar, greyed out." |
| **Status timeline** | P-14 | A plain list of events with dates: "Sent 10/27/2026, 4:12 PM · Rejected 10/27/2026, 6:40 PM: 'Can you do $150?' · Version 2 sent…". Each "Version n sent" row opens that Version read-only (FR-29). |
| **Version view** | From the timeline | The Version exactly as sent, with a neutral banner "Version 1 · sent 10/27/2026, 4:12 PM · read only". No actions. Back returns to P-14. |
| **Customer picker** | Top of P-11, P-12 | A search field with the Customer list under it. The first row is "New customer", which opens P-10 and returns with that Customer picked. Already filled in when the editor starts from a Customer card or a Job. |
| **"Add to open Job?" sheet** | After picking a Customer in a new Document outside a Job (FR-19) | Shown only when the Customer has an open Job with no Document of that type. "Add to the open Job 'Lawn – October'?" with **Add to this Job** (primary) and **Start a new Job** (secondary). For an Invoice, a Job whose Estimate is Sent isn't offered. With no match, a new Job is created silently, titled "{Customer name} – {date}" and editable on P-07 `[ASSUMPTION]`. |
| **Item row** | P-11, P-12 | Name, quantity with a −/+ stepper, unit price with a numeric keypad, and the amount. Tap the row to edit; a "Remove" text button is inside the row editor. **No swipe-to-delete.** Quantity must be more than 0, and the unit price $0 or more (BR-13). |
| **Item picker** | P-13 | A search field on top, then the My Items list. Rows look like My Items rows, with a round selection mark instead of the three-dot button. A tap selects or unselects an item; several items can be selected, and the selection is kept across searches. The bottom button is **Add N items** while anything is selected, otherwise **Add new item**, which opens an empty form with a "Save to My Items" checkbox, ticked by default (FR-17; MI19 2.5 §2–§5). |
| **Tax control** | P-11, P-12, above the totals | One line: "Sales tax 8.25% · Change". **Change** opens a sheet with the tax name and rate (0–100%, up to 3 decimal places; M05 slide 9) for this Document only. It's pre-filled from P-23 (FR-27). Each Line item row has a taxable / not taxable switch; tax is calculated on taxable items only and added on top. Which state a new Line item starts in is open (OQ-39). |
| **Totals block** | P-11, P-12, P-14, C-01, C-02 | Subtotal, tax (with its name and %), and the **Total**. Recalculated live as the Provider types. |
| **Photo slots** | P-12 | Two labelled slots, "Before" and "After", then "Add more", up to 10 in total (FR-39). Each slot offers **Take photo** (camera) and **Choose from phone**. An upload shows a progress ring and keeps going while the Provider edits. A failed upload shows "Didn't upload" and **Try again**. |
| **Send confirmation sheet** | Every Send (P-11, P-12, P-14) | Before anything is emailed: "Send Estimate E-0001?", the recipient's email, and the Total. Buttons: **Send** and **Not yet**. A Resend shows the same sheet with "Send again?" `[ASSUMPTION — module-4 UX-5]`. |
| **Bottom sheet** | P-06, P-08, P-13, P-16, pickers | Short forms of 4 fields or fewer slide up from the bottom. Longer forms get a full screen. Sheets never open on top of other sheets. |
| **Confirm dialog** | Destructive or irreversible actions | Says what will happen in plain words: "Cancel this Estimate? Linda's link will say it was cancelled." The buttons are verbs, such as "Cancel Estimate" and "Keep it", never "OK" and "Cancel". |
| **Banner** | Top of the content | Trial countdown, Read-only mode, payment failed, email not verified, Payout account restricted, couldn't save, an older Version, a cancelled Job. Each states the problem and has at most one action button. A banner can't be dismissed while the problem remains. |
| **Toast** | Bottom, above the action bar | A short confirmation such as "Saved." or "Estimate E-0001 sent to linda@example.com, $180.00.", visible for 6 seconds. **It never carries an action the user must take** `[ASSUMPTION]`. |
| **Visit card** | P-06, P-07 | Time window, Customer, Address, Visit type, Job title and the Job status chip (FR-61). Tapping it opens the Job (FR-62). Visits of Completed and Cancelled Jobs are greyed out. |
| **Estimate vs Invoice** | P-07 | With both Documents, it lists every Line item marked **Added**, **Removed** or **Changed**, with unchanged lines collapsed, and the total difference (FR-23). With one Document, that Document's items and Total are shown alone. Tapping a Document's title opens P-14. |
| **Profit figure** | P-07, each Job row on P-20 | "Invoiced $150.00 · Expenses $50.00 · Payment fees $4.65 · **Profit $95.35**", recalculated on every change. The other cases (Expected, Costs so far, Loss, after refunds) are in DESIGN.md › Profit figure (FR-58). |
| **Quoted comment** | P-11 (revising), P-14 | The Customer's rejection comment, pinned at the top: "Linda asked: 'Can you do $150?'" (FR-34). |
| **Notification row** | P-04 | The event in one sentence with the name, number and amount, plus the date and time. Unread rows are bold. Tapping opens the Document, Job or settings screen. |
| **"Subscribe to continue" sheet** | Any blocked action in Read-only mode | "Subscribe to continue. Your work is safe and your customers' links still work." with **Subscribe**, which opens P-25, and **Not now** (FR-9). |

**Attention card buttons, by event:**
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
- **Drafts:** Document drafts save automatically every few seconds and when the Provider leaves the screen. The header shows "Saved" or "Saving…" `[ASSUMPTION]`.
- **Changed elsewhere:** "This was changed on another device. Reload to see the latest." with a **Reload** button (NFR-21).
- **Session expired** (NFR-7): the next action opens P-01 with "Please sign in again. Your drafts are saved." After signing in, the Provider returns to the same screen.

### Trial, Subscription and Read-only mode

| State (PRD §6.2) | What the Provider sees |
|---|---|
| Trialing, days 1–10 | Nothing extra |
| Trialing, from day 11 (FR-5) | `banner-info` on the Jobs home and P-25: "4 days left in your trial." with **Subscribe** |
| Active | Nothing extra. P-25 shows the plan, the next billing date, the card and **Cancel subscription** |
| Active, cancelled | P-25: "Cancelled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** |
| Past due (FR-8) | `banner-warning` on every screen: "Payment failed, update your card by 11/13/2026 to keep working." with **Update card**. Full access continues for 7 days (BR-18). A Notification is also sent. |
| Expired: Read-only mode (FR-9) | `banner-neutral` on every screen: "Your trial has ended." or "Your subscription has ended.", with **Subscribe**. Everything stays visible. Every create, edit, send, delete and record button stays visible as a **blocked** button with a lock. Tapping one opens the "Subscribe to continue" sheet. Subscribe, change password and billing details still work. Customer links keep working (FR-9). |
| Back to Active (FR-10) | The banner disappears at once; toast "Welcome back. Everything works again." |

### Provider surfaces

| Surface | Empty | Loading | Error | Success |
|---|---|---|---|---|
| P-01 Sign in and sign up | — | Button spinner | Sign in, no account for the email: "We couldn't find an account with that email." Sign in, wrong password: "Email or password is incorrect.", without saying which part is wrong (FR-1; M12 D3, D4). Reset request: if the account exists, the "Check your email" screen; if not, only "We couldn't find an account with that email." and a **Create an account** link, and no email is sent (FR-1; M12 D4). Sign up and new password after a reset: the password is entered twice, and if the entries differ, "Passwords don't match." under **Confirm password** (M12 D1, D2; the same text as on P-26, M05 slide 11). Expired reset link: "This link has expired. Request a new one." Expired email confirmation link (5 to 60 minutes, set by the developers): the email isn't confirmed, and **Resend confirmation** sends a new link. Password breaks a rule: one error per broken rule, one per line: "Use at least 8 characters." / "Add a capital letter (A–Z)." / "Add a digit (0–9).", and the hint "At least 8 characters, with a capital letter and a digit." stays under the field (EM13 §1). Sign-up with an email that already has an account: "We couldn't create an account. If this is your email, sign in or reset your password." under the Email field (NFR-26; EM13 §2). Blocked account (FR-63): "This account is blocked. We've emailed you the reason and how to contact us." | Signed in, lands on P-03 |
| P-03 Jobs home | First run: "Welcome, Frank. Start with your first Estimate." with **New Estimate** and the text button "Add a customer first". Later, each filter has its own empty state: Open "No open Jobs yet" with "Start with an Estimate. Its Job shows up here as soon as you create it." (M05 slide 6), Completed "No completed Jobs yet.", Cancelled "No cancelled Jobs." (M05 00:15:36; Completed and Cancelled texts `[ASSUMPTION]`) | Skeleton cards and rows | Couldn't load: Try again | "Needs you" cards, then Job rows. Default filter: **Open** (FR-24) |
| P-04 Notifications | "No notifications yet. We'll tell you when a customer replies or pays." | Skeleton rows | Try again | List, unread rows in bold |
| P-05 Calendar | Month with no dots: "No visits this month. Add a visit from a Job." | Month grid shown, dots fading in | Grid shown with "Couldn't load visits" and Try again | Dots on busy days |
| P-06 Day sheet | "No visits on Thu, 11/06/2026." | Skeleton cards | Try again | Visit cards; past Jobs greyed out |
| P-07 Job detail | Sections with nothing yet show a one-line prompt: "No visits yet: Add visit", "No expenses yet: Add expense" | Skeleton | Try again | All sections filled in; actions by state (below) |
| P-08 Visit sheet | New Visit: today's date, Address preset to the Customer's first Address | — | End before start: "End time must be after the start." (FR-22) | Saved, back on P-07. An overlap shows a warning that doesn't block saving |
| P-09 Customers | "No customers yet. Add your first customer." Search with no match: "No one called 'Lin'. Add 'Lin' as a new customer?" | Skeleton rows | "Couldn't load. Check your signal and try again." and **Try again** (M12 slide 7) | List sorted A–Z by name; each row shows the phone, or the Address if there is no phone; search filters as you type from the first character (the same rule as everywhere in the app, MI19 2.4 §2.2), and a matching second phone is shown in the row (FR-12; M12 slide 7) |
| P-10 Customer card | New card: Name and Email are required and marked with an asterisk; phones (up to 3), Addresses (up to 3, labelled Home, Rental, Work or Other), On-site contact and Notes are optional (FR-11; M12 slides 5–6, D7) | Skeleton | "Add a customer name." / "Enter an email like name@example.com." / "Enter 10 digits." (M12 slide 6). A phone that already belongs to another Customer shows a short warning with options to open that Customer or save anyway (M12 D5) | Saved. **Delete customer** (in the card's edit mode) asks "Delete Linda Carter? This can't be undone." (M12 slide 8). From Epic 5, a Customer with a sent Estimate or Invoice can't be deleted: "Linda Carter has received an Estimate or Invoice and can't be deleted. You can archive instead." and **Archive customer**; archived Customers are hidden from the list and search and can be restored (FR-15; M12 D6, slide 9) |
| P-11 Estimate editor | Empty item list with a large **Add item** button | — | Field errors under each field, in words | "Saved" in the header |
| P-12 Invoice editor | The same, plus empty Before and After slots | Photo progress rings | Field errors; a failed Photo shows Try again | "Saved" in the header |
| P-13 Item picker | My Items is empty: "No items yet. Add your first item." with **Add new item**. Search with no match: "No items found." | — | The new item's form: save errors as on P-22 (MI19 2.5 §4, §5) | Selected rows are light blue with a check mark; **Add N items** adds them to the Estimate or Invoice, each as a new Line item (MI19 2.5 §2.1, §6) |
| P-14 Document view | — | Skeleton | Try again | Timeline and actions by status (below) |
| P-16 Expense sheet | Date: today | — | Amount must be more than $0 (FR-57) | Saved; Profit recalculated |
| P-18 Estimates, P-19 Invoices | "No Estimates yet." with **New Estimate** (or "No Invoices yet." with **New Invoice**) | Skeleton rows | Try again | Rows: number, Customer, total, date, status chip. Newest first |
| P-20 Profit & payments | Profit: "No completed Jobs this week yet. Completed Jobs and their profit will show here." Payments: "No payments yet." | Skeleton figures | Try again | Profit: the overview and Job list. Payments: the log, newest first |
| P-21 Company profile | New account: the email is pre-filled with the sign-up email (M05 D3); without a logo, the business initials are shown (M05 slide 7); the logo is a JPG or PNG of up to 1 MB (M12 D8) | Skeleton | "Add a business name." / "Add at least one phone number." (M05 slide 8) | "Saved." and a preview of the Document header (FR-4; M05 slide 8) |
| P-22 My Items | "No items yet. Add your first item." Search with no match: "No items found." | — | Errors in words under each invalid field; "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; "This was changed on another device. Reload to see the latest." with **Reload** (MI19 2.4 §3.2, §7) | List sorted A–Z with S / M badges; a saved item appears in its alphabetical position, no success notification (MI19 2.4 §2.1, §3.2) |
| P-23 Tax and time zone | No tax saved: no tax is applied to new Documents. Time zone detected from the phone settings; outside the U.S.: "Eastern Time is set by default. Please select the correct Time zone in Settings." (M05 slides 9–10) | Skeleton | None for the rate: the field doesn't accept letters, a value above 100% or a fourth decimal place (M05 slide 9) | "Saved." Choosing 0% clears the tax name (M05 slide 9) |
| P-24 Get paid by card | Not connected: an explanation and **Connect** | "Checking with the payment company…" | "The payment company needs more information." with **Continue** | "Connected. Customers can pay you by card." Restricted: `banner-warning` "Card payments are paused. The payment company needs something from you." with **Fix** |
| P-25 Subscription | (see the table above) | — | Card declined at the gateway: "The payment didn't go through. Try another card." | "Subscribed. Thank you." |
| P-26 Account | — | — | "Wrong current password." / "At least 8 characters, with a capital letter and a digit." / "Passwords don't match." / "The new password must be different from the current one." (M05 slide 11) | Password changed: "Saved."; the Provider stays signed in (FR-1; M05 slide 11) |

### Job detail: actions by state (P-07)

The sticky bar follows the Job's Documents. **Add visit** and **Add expense** are always text buttons inside their own sections. **More actions** holds: Edit Job title, Copy Estimate, and Delete Job, which is offered only when there's no sent Document and no Payment (FR-25).

| Situation | Primary | Secondary |
|---|---|---|
| No Estimate and no Invoice | New Estimate | New Invoice |
| Estimate Draft | Open Estimate | — |
| Estimate Sent, waiting | — (a line reads "Waiting for Linda's answer") | Open Estimate |
| Estimate Rejected | Revise Estimate | — |
| Estimate Approved, no Invoice | **Create Invoice** (FR-37) | Add visit |
| Estimate Cancelled, no Invoice | New Estimate | New Invoice |
| Invoice Draft | Open Invoice | — |
| Invoice Sent | Open Invoice | — |
| Invoice Paid | — | Open Invoice |
| Job Cancelled | — (banner "This Job is cancelled." The status control can reopen it) | — |

While the Estimate is Sent, "New Invoice" isn't offered. The Estimate section says why: "To invoice now, withdraw or cancel the Estimate first." (FR-38)

### Document view: actions by status (P-14)

**Estimate**

| Status | Primary | Secondary | More actions |
|---|---|---|---|
| Draft | Send to Linda (opens the send sheet) | Edit | Copy, Cancel Estimate, Delete draft |
| Sent | — (a line reads "Waiting for Linda's answer") | Withdraw to edit (FR-33) | Resend, Copy, Cancel Estimate |
| Sent + Not delivered | Fix email (opens the Customer card) | Resend | Withdraw to edit, Copy, Cancel Estimate |
| Rejected | Revise (opens P-11 with the comment pinned) | — | Copy, Cancel Estimate |
| Approved, no Invoice | Create Invoice | — | Copy, Cancel Estimate |
| Approved, Invoice exists | Open Invoice | — | Copy |
| Cancelled | — | Copy | — |

An Approved Estimate can't be edited (§6.2). **Copy** goes to a new Job, unless it was started inside a Job with no Estimate or a Cancelled one (FR-26). The toast says where: "Copied to a new Job for Linda."

**Invoice**

| Status | Primary | Secondary | More actions |
|---|---|---|---|
| Draft, Customer has email | Send Invoice to Linda | — | Edit, Copy, Void, Delete draft |
| Sent | Resend | — | Edit (confirm: "Linda's link will say the Invoice was updated." FR-42), Copy, Void |
| Sent + Not delivered | Fix email | Resend | Edit, Void |
| Paid, online | — | — | Copy. A line reads "Paid Invoices are locked. Refunds are made in your payment account." (FR-46) |
| Paid + Refunded, Partially refunded or Disputed | — | — | Copy. `banner-neutral` (or `banner-danger` for Disputed) names the event and the amount, with a link to the payment account (FR-53) |
| Paid + Possible duplicate payment | — | — | Copy. `banner-warning`: "Linda may have paid twice: $150.00 by card on 11/06/2026. Refund it in your payment account." with a link (FR-54) |
| Void | — | Copy | — |

Void is offered on Draft and Sent only (FR-43). **Delete draft** is offered on Drafts only (FR-36, FR-45).

### Sending a Document (FR-28, FR-41)

| Situation | What the Provider sees |
|---|---|
| Email not verified | Banner: "Confirm your email to send documents." with **Resend confirmation** (FR-1). |
| Business name or phone missing | Send is disabled: "Add your phone number to send" links to P-21 (FR-2). |
| Tap Send | The send confirmation sheet: number, email, Total. **Send** or **Not yet**. |
| Sending | The Send button shows a spinner and "Sending…". |
| Accepted | P-14 opens with the chip **Sent**, a timeline entry and the toast "Estimate E-0001 sent to linda@example.com, $180.00." |
| Refused by the email service | "Couldn't send: {reason}." The Document stays Draft. |
| Bounced later | An attention card and a Notification: "Your Estimate to Linda wasn't delivered. Check her email address." The **Not delivered** chip shows next to the status. Next actions: **Fix email** and **Resend**. |
| Invoice without a Payout account | Before the send sheet, once per Provider: "Linda will see your phone number to pay you directly. Want card payments? Set up in 2 minutes." The buttons are **Send anyway** and **Set up card payments** `[ASSUMPTION]`. |
| Invoice below the gateway minimum | The send sheet adds the line "This amount is too small for card payment. Linda will see your phone number to pay you directly." (FR-41) |

### Customer pages

Every state keeps the Provider's Document header and the support footer (FR-65).

| State | C-01 Estimate page | C-02 Invoice page |
|---|---|---|
| Normal | The Document, with **Approve** and **Reject** | The Document and Photos, with **Pay $150.00**. Without an active Payout account, or below the gateway minimum: the "Pay Frank's Heating & Air directly" box |
| Loading | Skeleton, under 2 s (NFR-13) | Same |
| Reject tapped | A required text box, "What would you like changed?", up to 1,000 characters, with a counter from 900. **Send to Frank** confirms (FR-31) | — |
| After the action | "You approved this estimate on 10/27/2026. Frank's Heating & Air will contact you to schedule." | "Paid on 11/05/2026. A receipt was emailed to you." (FR-48) |
| Rejected | "You asked for changes on 10/27/2026. Frank's Heating & Air will send an updated estimate." | — |
| Superseded (FR-29, FR-42) | "This estimate was updated. Check your email for the latest version." No prices, no buttons. | "This invoice was updated. Check your email for the latest version." |
| Withdrawn (FR-33) | "This estimate was withdrawn. Frank's Heating & Air may send a new one." | — |
| Cancelled or void (FR-35, FR-43) | "This estimate was cancelled. Questions? Call Frank's Heating & Air: (555) 010-2000." | "This invoice was cancelled. …" |
| Invoice issued (FR-37) | "An invoice was issued for this estimate. Check your email." | — |
| Provider blocked (FR-63) | The Document is read-only, with no buttons: "Contact Frank's Heating & Air directly." | Same; no payment possible |
| Payout account restricted | — | The "Pay directly" box replaces **Pay** |
| Payment failed at the gateway | — | Back on C-02: "The payment didn't go through. You weren't charged. Try again or use another card." |
| Photo no longer available (NFR-12) | — | The Photo slot shows "Photo no longer available" |
| Link not found | "This link isn't valid. Please check the email or contact the business that sent it." | Same |

## Interaction Primitives

- **Tap is the only required gesture.** Every action is a visible, labelled button. Swipes, long-presses and double-taps never hide an action `[ASSUMPTION]`. Pull-to-refresh is allowed as an extra, but every list also has a visible refresh.
- **Numbers:**
  - Amount fields open the numeric keypad (`inputmode="decimal"`) with a "$" prefix.
  - Quantity uses a −/+ stepper and can also be typed.
  - Phone fields open the phone keypad.
- **Dates and times:**
  - Native date pickers.
  - Visit times offer quick picks, **Morning 8–12**, **Afternoon 12–4** and **All day (8–5)**, plus **Custom** with two native time pickers `[ASSUMPTION]`.
- **Photos:** "Take photo" opens the camera directly (`capture`). "Choose from phone" opens the gallery. Uploads continue while the Provider keeps editing.
- **Send asks once.** Every Send and Resend shows the send confirmation sheet with the recipient's email and the Total, so a wrong address is caught before the Customer sees anything. After **Send**, the chip turns **Sent** and the toast confirms.
- **Confirm only when it can't be undone** or the Customer will see it: send, cancel, void, delete, edit a Sent Invoice, cancel a Job. Customer pages confirm **Approve**, **Reject** and **Pay** with a second tap, which also stops email scanners from acting (NFR-9).
- **Cancel subscription is undoable instead of confirmed.** One tap cancels, and P-25 offers **Keep my subscription** until the period ends. This keeps FR-7 at 3 taps: More → Subscription → Cancel subscription `[ASSUMPTION]`.
- **Back always works.** The browser Back button and the header ← return to the previous screen without losing typed data (drafts autosave).
- **Phone numbers and addresses are links:** tapping a phone number calls it; tapping an Address opens the phone's maps app `[ASSUMPTION]`.
- **Banned:**
  - hamburger menus;
  - icon-only buttons (except the three-dot button on My Items rows, MI19 2.4 §2.1);
  - swipe-only actions;
  - carousels;
  - charts in Profit & payments (plain numbers only) `[ASSUMPTION]`;
  - badges or streaks that nag;
  - pop-ups on app open;
  - auto-playing tours.

## Accessibility Floor

The client asked for **no special accessibility features** (T 1:21:49). This floor is what simply makes the product usable for a 60-year-old on a phone outdoors (NFR-18), and it costs almost nothing. Visual contrast is in DESIGN.md.

- **Text size:** body text is 18 px (`{typography.body}`), and nothing is smaller than 16 px. The layout must still work at 200% browser zoom and with the phone's large-text setting, with no truncated buttons and no horizontal scrolling.
- **Tap targets:** at least 48 × 48 px (`{spacing.tap-target}`), with 8 px between adjacent targets. That's above the PRD's 44 px minimum `[ASSUMPTION]`.
- **Labels:** every field has a visible label above it; placeholder text is never the only label. Required fields are marked with an asterisk (*), and optional fields carry no "(optional)" label (M05 D4). Every icon has a text label beside it, or an accessible name if it stands alone in the header (Bell: "Notifications, 2 unread").
- **Passwords:** every password field has an eye icon on the right to show or hide the password (M05 D6).
- **Pressed state:** every button visibly changes colour while tapped (`{colors.primary-pressed}` for primary buttons), so the Provider sees the tap registered (M05 00:18:44).
- **Errors:** shown in words under the field, plus an icon and colour, never colour alone. The first error gets focus.
- **Status:** chips always contain the word. Profit uses a minus sign and the word "Loss", not only red. Blocked buttons in Read-only mode say why when tapped and announce "blocked, subscribe to continue" to screen readers.
- **Keyboard and screen readers:** basic support follows from semantic HTML: buttons are `<button>`, links are `<a>`, and every form field has a `<label>`. Focus is visible (`{components.focus-indicator}`), the order follows reading order, and sheets and dialogs trap focus and return it when closed. Toasts are announced politely.
- **Motion:** only short transitions of 200 ms or less. If the device is set to reduce motion, there are none.
- **Time limits:** none on any Provider screen or Customer page. Toasts hold no actions, so missing one loses nothing.

## Responsive & Platform

| Width | Layout |
|---|---|
| 360–599 px (phone) | Single column, bottom tab bar, sticky action bar, sheets from the bottom. The comparison is a stacked list. |
| 600–1023 px (tablet) | Same as phone; content max width 640 px, centred |
| ≥ 1024 px (desktop) | Left nav rail with the four items. **P-11 and P-12 editors**: the form on the left, a live Customer preview on the right. **P-07 Job detail**: two columns, with Visits and Expenses on the left; Estimate vs Invoice and Profit on the right. The comparison shows Estimate and Invoice side by side. Sheets become centred dialogs. |
| Customer pages, any width | Single column, max width 640 px, with the Provider's header on top and the support footer at the bottom. They must work in the Gmail and Outlook in-app browsers (NFR-3). |

- **Browsers:** the targets are in NFR-3, with QA on mobile first (NFR-1).
- **Sunlight:** a light theme for now, for maximum outdoor contrast. The client asked for a dark theme that follows the phone's setting (M12 D9); its scope and timing are to be proposed by the team (OQ-43).
- **Installing:** if the developers ship a PWA (NFR-2), an "Add to Home Screen" hint shows **once**, after the first sent Estimate, never on first open. Push notifications are offered only after installing (FR-56) `[ASSUMPTION]`.

## Inspiration & Anti-patterns

- **From Invoice Simple:** the client likes how quickly an invoice is made and sent there (T 0:04). We keep that one-screen editor with a live preview of what the Customer will see, and its tax settings (BR-12).
- **From the Workiz calendar:** the client's own reference (T 1:02:40). A month grid with dots, then tap a day for its Visit cards. Nothing more.
- **From messaging apps (WhatsApp, iMessage):** the "Sent" feeling. The Customer page reads like a message, with one obvious reply button.
- **From the module-4 team's spec:** Jobs as the home screen, four tabs, separate Estimate and Invoice editors, an Estimates list in More, a check before sending, and one end-to-end story (see Foundation).
- **Rejected: Housecall Pro-style density.** Dashboards, side menus and many tabs. The client called these products too complex for solo providers (T 0:04, T 1:19:13).
- **Rejected: accounting-style screens.** Ledgers, charts and tax reports (T 29:34). Profit is three plain numbers and a result.
- **Rejected: onboarding tours and empty dashboards.** First run lands on the Jobs home with "Start with your first Estimate."

## Key Flows

Protagonists and stories mirror the PRD's user journeys (PRD §2.4). Screen IDs refer to the Information Architecture. Flow 0 is the whole story at a glance; Flows 1–7 are the detailed versions, one per UJ.

### Flow 0: Frank's first Job, from Estimate to profit (Frank, 58, HVAC; Linda, homeowner; UJ-1 to UJ-6)

1. **Customers** → **New customer** → Linda's card (**P-10**) → **New Estimate**. Linda is filled in on **P-11** (Flow 1).
2. **Add item** twice, Total $180.00 → **Send to Linda** → the sheet shows linda@example.com and $180.00 → **Send** (Flow 1).
3. Linda rejects with "Can you do $150?". Frank revises and sends version 2, and Linda approves (Flow 2).
4. On the **Jobs** home, the green card "Linda approved Estimate E-0001, $150.00. Schedule the work." → **P-07** → **Add visit** for Thursday morning (Flow 3).
5. Thursday: **Calendar** → the Visit card → the Job → status **In progress**. He logs the part and fuel with **Add expense** (Flows 3 and 6).
6. **Create Invoice** → Before and After photos → **Send Invoice to Linda** → **Send** (Flow 4).
7. Linda pays $150.00 by card from her sofa. The Invoice turns **Paid** and the Job **Completed** (Flow 4).
8. **Climax:** on Linda's Job, the Profit figure reads "Invoiced $150.00 · Expenses $50.00 · Payment fees $4.65 · **Profit $95.35**". For the first time, Frank knows what a Job made.

### Flow 1: First Estimate in the driveway (Frank, 58, HVAC, after inspecting Linda's AC; UJ-1)

1. Frank opens the link from the ad on his phone and goes to **P-01**: email and password. "Check your email." He taps the link in his inbox and comes back, signed in. The Trial starts (FR-5).
2. **P-02**: "Your business name" and "Your phone". **Continue** (or **Skip for now**, to fill them in later in the Company profile). His time zone is detected from his phone settings, and tax is left at 0% (FR-3; M05 slide 10).
3. **P-03 Jobs home** (first run): "Welcome, Frank. Start with your first Estimate." He taps **Customers**, then **New customer**.
4. **P-10**: Linda's name, email and home address. In "Notes (only you see these)" he types "Dog in yard, side gate". **Save**, then **New Estimate** in her card's sticky bar.
5. **P-11**: Linda is already filled in, and a new Job is created for her (FR-19). **Add item** opens **P-13**. He types "Filter housing", $90, with "Save to My Items" ticked. He adds "Labor", $90. The Total reads **$180.00**.
6. He taps **Send to Linda**. The sheet asks "Send Estimate E-0001?", showing linda@example.com and $180.00. He taps **Send**.
7. **Climax:** **P-14** shows the chip **Sent**, and the toast reads "Estimate E-0001 sent to linda@example.com, $180.00." Frank puts the phone in his pocket.

**Failure:** Frank mistyped the email, and it bounces. A red card on the Jobs home says "Your Estimate to Linda wasn't delivered." Frank taps **Fix email**, corrects it, and taps **Resend** → **Send**.

### Flow 2: Linda asks for a lower price (Linda, homeowner, on her laptop; Frank in his van; UJ-2)

1. Linda opens the email "Frank's Heating & Air sent you an estimate" and taps **View estimate**, which opens **C-01**.
2. She sees Frank's logo and phone, Estimate E-0001, the items and **Total $180.00**. She taps **Reject**. A text box appears: "What would you like changed?" She types "Can you do $150?" and taps **Send to Frank** (the second, confirming tap).
3. Frank gets the email and a Notification, and his Jobs home shows the amber card "Linda asked for changes: 'Can you do $150?'". He taps **Revise**.
4. **P-11** opens with her comment pinned at the top. He changes Labor to $60 and taps **Send version 2** → **Send**.
5. Linda's first link now says "This estimate was updated. Check your email for the latest version." She opens the new email and taps **Approve**, then **Yes, approve**.
6. **Climax:** Frank sees the green card "Linda approved Estimate E-0001, $150.00. Schedule the work."

**Failure:** Linda never responds. The Estimate stays **Sent** with "Waiting for Linda's answer", and no reminder goes out in v1 (UJ-2, OQ-26). Frank can call her from the Job, or **Withdraw to edit**.

### Flow 3: Scheduling the work (Frank, after the call; UJ-3)

1. From the card, Frank opens **P-07**, Linda's Job. He taps **Add visit**, which opens **P-08**.
2. He picks Thursday, 11/06/2026, and **Morning 8–12**. The type is **Work visit** and the Address is Linda's home. **Save**. With the status control, he sets the Job to **Scheduled**.
3. On Thursday he opens **Calendar** (**P-05**). Thursday has a dot. He taps it, and **P-06** shows "8:00 AM–12:00 PM · Linda Moore · 14 Oak St · Work visit · Scheduled".
4. **Climax:** he taps the card and he's in Linda's Job. No notepad needed. He sets it to **In progress**.

**Failure:** he enters 12:00 PM to 8:00 AM by mistake: "End time must be after the start." If another Visit overlaps, he sees a warning, but saving isn't blocked (FR-22).

### Flow 4: Invoice and online payment (Frank, in the driveway; Linda, on her sofa; UJ-4)

0. Last week, Frank connected his payment account: **More** → **Get paid by card** (**P-24**) → **Connect**, which ends with "Connected. Customers can pay you by card." (FR-50).
1. On **P-07** the sticky bar shows **Create Invoice** **(tap 1)**. It creates the Invoice from the Job's Approved Estimate (FR-37).
2. **P-12** opens with the Estimate's items. Frank taps **Before** → **Take photo**, then **After** → **Take photo**.
3. He taps **Send Invoice to Linda** **(tap 2)**, and then **Send** on the sheet **(tap 3)**. The toast reads "Invoice I-0001 sent to linda@example.com, $150.00."
4. Linda opens **C-02**: Frank's logo, the items, two Photos, "Due on receipt", and **Pay $150.00**. She taps it, then **Yes, pay**, and the gateway page (**C-03**) opens. She pays by card and returns to "Paid on 11/05/2026. A receipt was emailed to you."
5. **Climax:** Frank's Jobs home shows the green card "Linda paid Invoice I-0001, $150.00." The Job is **Completed**, and the payment is in **Profit & payments → Payments**.

Taps from the Approved Estimate to the sent Invoice: 3, not counting Photos. That's exactly NFR-17's limit, so no further step may be added to this path.

**Failure:** Linda's card is declined on the gateway page. She's back on C-02 with "The payment didn't go through. You weren't charged. Try again or use another card." Nothing changes for Frank until she pays.

### Flow 5: A regular Customer pays by link (Rosa, 61, lawn care; Mr. Doyle, 74; UJ-5)

1. On Mr. Doyle's Customer card (**P-10**), Rosa taps **New Invoice**, without an Estimate. The sheet asks "Add to the open Job 'Lawn – October'?" She taps **Add to this Job**.
2. **P-12**: **Add item**, then "Mowing, $45" from My Items. **Send Invoice to Mr. Doyle** → **Send**.
3. Mr. Doyle opens the email, and on **C-02** taps **Pay $45.00** and pays by card (FR-47, FR-48; T 57:49).
4. **Climax:** the chip reads **Paid**, followed by "Card · 11/05/2026". The Job is **Completed**, and $45.00 shows in Payments and Profit.

**Delay:** a week later Mr. Doyle still hasn't paid. Rosa opens the Invoice and taps **Resend** (FR-41).

### Flow 6: Friday evening, did I make money? (Frank, on the sofa; UJ-6)

1. During the week, on Linda's Job, he tapped **Add expense** (**P-16**) twice: "Filter housing $38" and "Fuel $12".
2. Friday: he opens Linda's Job. The Profit figure reads "Invoiced $150.00 · Expenses $50.00 · Payment fees $4.65 · **Profit $95.35**".
3. **More** → **Profit & payments** (**P-20**). **Profit** and **This week** are selected.
4. He sees "**This week you made $920.20**", then "6 Jobs completed · Invoiced $1,240.00 · Expenses $310.00 · Payment fees $9.80". Below that is a separate line: "Costs on unbilled Jobs: $22.00 (not included above)".
5. He scrolls the Job list, each with its Profit.
6. **Climax:** "Gutter cleaning – Pine St: $8.00". That Job made him $8.
7. **Resolution:** **More** → **My Items**, where he finds "Gutter cleaning" and raises the price.

**Edge:** a Job with Expenses but no Invoice shows "Costs so far: $22.00" on its Job detail. It isn't in the Job list; it counts only in the unbilled line (FR-58, FR-59).

### Flow 7: Trial ends; later, he cancels (Frank; UJ-7)

1. Day 11: the Jobs home shows "4 days left in your trial." with **Subscribe**. He ignores it.
2. Day 15: every screen shows "Your trial has ended." with **Subscribe**. Everything is still there. He taps the blocked **New Estimate**, and the sheet says "Subscribe to continue."
3. He taps **Subscribe** and goes to **P-25**, where he sees the price and pays. The banner disappears, and everything works again (FR-10).
4. A year later: **More** (1) → **Subscription** (2) → **Cancel subscription** (3). P-25 reads "Cancelled. You can keep working until 12/01/2026. After that you can still see everything, but not add or change anything." with **Keep my subscription** (FR-7).

**Failure:** the renewal payment fails. Frank gets a Notification, and every screen shows "Payment failed, update your card by 11/13/2026 to keep working." with **Update card**. After 7 days without a fix, the account switches to Read-only mode (FR-8).

### Flow 8: A complaint and a block (the client's support staff; FR-63–FR-65)

1. A Customer uses the support email in the footer of an Invoice page to report a fake Invoice.
2. Support signs in to **A-01** with a two-factor code, finds the Provider on **A-02** by business name, and opens **A-03**.
3. They tap **Block**, enter the reason, and confirm.
4. **Climax:** the Provider can no longer sign in and gets an email with the reason. Their Customer links show the Document read-only with "Contact {business name} directly", and open checkouts are cancelled. The audit log records who blocked the account, when and why.

## Open UX questions

| # | Question | Blocks | PRD link |
|---|---|---|---|
| UX-1 | **Closed:** the client accepted the four tabs, the header and no hamburger menu (M05 D1). The Jobs tab content, including the "Needs you" cards, will be presented at a later meeting. | Navigation | — |
| UX-2 | The support footer is required (FR-65). Should it name the product ("Sent with {product}"), or show the support email only? It's free marketing, but the Provider's brand should lead. Email only until decided. | C-01–C-04 | FR-65, OQ-23 |
| UX-3 | Should Estimates allow photos of the problem? | P-11 | OQ-2 |
| UX-4 | **Closed:** no "Copy link" action. Customer email is required, and Customers without email aren't added (team decision, OQ-3). | P-14 | OQ-3 |
| UX-6 | Cancelling the Subscription takes one tap with an undo, instead of a confirm dialog, to meet FR-7's 3 taps. Does the client accept that? | P-25 | FR-7 |
| UX-7 | The Customer card's history and call or message buttons wait for OQ-38. Until then, the card shows details only. | P-10 | OQ-38 |
| UX-8 | Phone preview "through the Customer's eyes" before sending waits for OQ-36. Desktop already shows a live preview. | P-11, P-12 | OQ-36 |
| UX-9 | Screen style: Option A (Flat, rows divided by lines) or Option B (Cards, each item in its own box)? Diana Lukashchuk sends written comments on the layouts first; once chosen, the same style is used on every screen (M05 open items, 00:15:36). | All screens | — |

UX-5 (a Home card for Invoices unpaid for more than 7 days) was dropped: FR-56 doesn't list that trigger, and OQ-26 rules out reminders in v1.

## Assumptions index

| Where | Assumption |
|---|---|
| Foundation | Any component library is restyled to DESIGN.md tokens |
| Information Architecture | Every surface at most two taps from a tab |
| Voice and Tone | Plain on-screen words instead of some Glossary terms; a weekday may go before a date |
| Component Patterns | Attention cards and when they disappear; send confirmation on every Send and Resend; default Job title "{Customer} – {date}"; a toast never carries a required action |
| State Patterns | Draft autosave; blocked buttons in Read-only mode; "Send anyway" note for Invoices without a Payout account |
| Interaction Primitives | Tap-only actions; Visit time quick picks; tap to call or open maps; cancel subscription with undo instead of a confirm; no charts |
| Accessibility Floor | 48 px tap targets |
| Responsive & Platform | Light theme for now, dark theme requested (M12 D9; OQ-43); PWA hint after the first sent Estimate; push only after installing |
