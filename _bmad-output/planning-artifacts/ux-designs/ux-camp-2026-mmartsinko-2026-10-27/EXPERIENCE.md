---
name: Solo Service Provider App (working title)
status: draft
created: '2026-10-27'
updated: '2026-10-27'
sources:
  - ../prd.md # version 2, FR-1..FR-64, UJ-1..UJ-7
  - ../prd-addendum.md
  - ../product-brief.md
  - ../raw notes.docx # 26 Oct 2026 discovery call
---

# Solo Service Provider App: experience spine

> How the product works: surfaces, flows, states, interactions and accessibility. How it looks lives in [DESIGN.md](DESIGN.md), and this file refers to its tokens as `{path.to.token}`. Product scope and rules live in the PRD. This file adds behaviour only and cites PRD IDs (FR, NFR, UJ, OQ).
>
> **"T 13:20"** is a timestamp in the client call. **`[ASSUMPTION]`** marks a UX decision the client hasn't confirmed; each one is indexed at the end. Glossary terms (Job, Visit, Version, Customer link…) follow PRD §3.

## Foundation

**Form factor:**
- A responsive web app, designed mobile-first (NFR-1, T 39:18, T 1:41:14).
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
   - Sending a Document feels like sending a message: one tap, then "Sent to Linda".
2. **Built for someone around 60 in a van** (T 1:21:49, T 16:35):
   - large text, large buttons, every icon labelled with words;
   - one main action per screen;
   - no hidden gestures, no hamburger menus, no jargon.
3. **As few steps as possible** (T 1:21:49, T 47:21):
   - Approved Estimate to sent Invoice takes at most 3 taps (NFR-17).
   - Forms ask only for what's needed now; everything else is optional and can be added later.

**UI system:** none named. The developers choose the front-end technology (T 39:18). `DESIGN.md` defines the tokens, and any component library must be restyled to match them `[ASSUMPTION]`.

## Information Architecture

### Provider app: navigation

**Navigation by screen size:**
- **Phone and tablet (< 1024 px):** a bottom tab bar with **five labelled tabs**. Each has an icon **and** a word; icons are never shown alone.
- **Desktop (≥ 1024 px):** the same five items in a left navigation rail.
- No hamburger menu and no drawer `[ASSUMPTION]`.

| Tab | Purpose | Main FRs |
|---|---|---|
| **Home** | What needs attention today, plus the New buttons | FR-56, FR-14, FR-26, FR-38 |
| **Calendar** | Month view with dots, and the Visits for a day | FR-60–FR-62 |
| **Jobs** | Jobs, Estimates and Invoices, in three segments | FR-24, FR-36, FR-45 |
| **Customers** | Customer list and Customer cards | FR-11–FR-15 |
| **Money** | Profit overview and Payments log | FR-55, FR-59 |

**Header (every Provider screen):**
- the screen title on the left;
- on the right, a **Notifications** bell with an unread count, and on Home only, a **Settings** button with a text label.

Settings isn't a tab, because it's visited rarely `[ASSUMPTION]`.

### Provider app: surfaces

| ID | Surface | Reached from | Purpose | PRD |
|---|---|---|---|---|
| P-01 | Sign up / Sign in / Reset password / Verify email | Landing page, email link | Get in | FR-1 |
| P-02 | Onboarding: one screen with two fields | After sign-up | Business name and phone, nothing else | FR-2 |
| P-03 | **Home** | App open; Home tab | The "needs attention" list, today's Visits, New buttons | FR-56, UJ-1–UJ-6 |
| P-04 | Notifications | Bell in the header | Every Notification, newest first; tap to open the Document or Job | FR-56 |
| P-05 | Calendar month | Calendar tab | Dots on days that have Visits | FR-60 |
| P-06 | Calendar day sheet | Tap a day | Visit cards in time order | FR-61, FR-62 |
| P-07 | Jobs hub: Jobs, Estimates and Invoices segments | Jobs tab | Lists, with a status filter | FR-24, FR-36, FR-45 |
| P-08 | **Job detail** | A Job row, a Visit card, a Notification | Customer, Visits, Estimate and Invoice compared, Expenses, Profit, status | FR-18–FR-23, FR-58 |
| P-09 | Visit sheet | Job detail → "Add visit" | Date, time window, type, Address, details | FR-22 |
| P-10 | Customers list | Customers tab | Search by name or phone; "New customer" | FR-12 |
| P-11 | Customer card | A Customer row | View and edit details, Addresses, On-site contact, Private notes; start a Job, Estimate or Invoice | FR-11, FR-13–FR-15 |
| P-12 | **Document editor** (Estimate or Invoice) | New Estimate or Invoice; Edit | Customer, items, tax, totals; Photos on Invoices | FR-26, FR-27, FR-37–FR-40, FR-44 |
| P-13 | Item picker sheet | Editor → "Add item" | Pick from the Catalog, or type a new item and save it | FR-17 |
| P-14 | **Document view** | After saving; from lists | What the Customer sees, plus the status timeline, Versions and next actions | FR-28–FR-36, FR-41–FR-46 |
| P-15 | Record payment sheet | Document view (Invoice) | Cash or Check, and a date | FR-51, FR-52 |
| P-16 | Expense sheet | Job detail → "Add expense" | Description, amount, date, Visit | FR-57 |
| P-17 | **Money** | Money tab | "This week" and "This month" Profit overview; Payments log | FR-55, FR-59 |
| P-18 | Settings | Home header → Settings | The list of settings screens below | — |
| P-18a | Business details | Settings | Name, phones, address, logo | FR-3, FR-4 |
| P-18b | My prices (Catalog) | Settings; also from the item picker | Catalog items | FR-16 |
| P-18c | Tax and time zone | Settings | Default tax %, time zone | FR-3 |
| P-18d | Get paid by card | Settings; prompts on Invoices | Connect the Payout account | FR-50 |
| P-18e | Subscription | Settings; Read-only banner | Plan, subscribe, cancel, card | FR-5–FR-8, FR-10 |
| P-18f | Account | Settings | Email, password, sign out | FR-1 |

### Customer pages

Open from a Customer link. One page per Version. No navigation.

| ID | Surface | Purpose | PRD |
|---|---|---|---|
| C-01 | **Estimate page** | Read the Estimate; **Approve**, or **Reject** with a comment | FR-30, FR-31, NFR-9 |
| C-02 | **Invoice page** | Read the Invoice and see its Photos; **Pay online**, or the "pay directly" message | FR-41, FR-47, FR-48 |
| C-03 | Payment gateway page | The gateway's hosted page; leaves our product and comes back | FR-47, NFR-10 |
| C-04 | Result and state pages | Approved, Rejected, Updated, Withdrawn, Cancelled, Invoice issued, Paid, Unavailable | FR-29, FR-33, FR-35, FR-37, FR-48, FR-63 |

### Closure check

Every PRD feature reaches a surface, and every surface is reached by a flow:

| Feature | Surfaces | Flow |
|---|---|---|
| 4.1 Account and profile | P-01, P-02, P-18a, P-18c, P-18f | Flow 1 |
| 4.2 Trial and Subscription | P-18e, plus the Read-only banner | Flow 7 |
| 4.3 Customers | P-10, P-11 | Flows 1 and 5 |
| 4.4 Catalog | P-13, P-18b | Flows 1 and 6 |
| 4.5 Jobs and Visits | P-07, P-08, P-09 | Flows 3 and 6 |
| 4.6 and 4.7 Documents | P-12, P-14, C-01, C-02 | Flows 1, 2 and 4 |
| 4.8 Payments | P-15, P-18d, C-02, C-03, P-17 | Flows 4 and 5 |
| 4.9 Notifications | P-03, P-04 | Flows 2 and 4 |
| 4.10 Expenses and Profit | P-16, P-08, P-17 | Flow 6 |
| 4.11 Calendar | P-05, P-06 | Flow 3 |
| 4.12 Admin | Internal tool, specified by this file only | — |

## Voice and Tone

The product's brand voice lives in DESIGN.md (Brand & Style). This section covers microcopy. **Write like a helpful neighbour texting, not like accounting software.**

| Do | Don't |
|---|---|
| "Sent to Linda." | "Estimate successfully dispatched" |
| "Linda approved your estimate: $150.00. Call her to pick a day." | "Status changed: APPROVED" |
| "Couldn't save. Check your signal and try again. Nothing you typed is lost." | "Error 500" / "Network error" |
| "Mark as paid: Cash / Check" | "Record manual payment transaction" |
| "This week you made $920.20." | "Net profit (period): 920.2" |
| Short sentences. One idea each. Name the person. | Jargon, abbreviations, all caps, exclamation marks. |

**UI words vs Glossary terms.** The PRD Glossary stays the contract for developers and data. On screen, the Provider sees plainer words `[ASSUMPTION]`:

| Glossary (PRD §3) | On screen |
|---|---|
| Line item | Item |
| Catalog | My prices |
| Customer link | link (for example, "Copy link") |
| Version | Version 2, shown only in the Document's history |
| Payout account | "Get paid by card" |
| Payment fee | Card fee |
| Read-only mode | "Your trial has ended" or "Your subscription has ended" |
| Private note | "Notes (only you see these)" |

**Customer pages:**
- The voice of the **Provider's business**, never the product's.
- Use the Provider's name in sentences: "Frank's Heating & Air sent you an estimate."
- Show amounts as $1,234.56, dates as Thu, Nov 6, and times as 8:00 AM–12:00 PM (NFR-6).

## Component Patterns

Behaviour only. The visual specs are in DESIGN.md (Components).

| Component | Where | Behaviour |
|---|---|---|
| **Attention card** | Home | One card per thing the Provider should act on, newest first: Estimate approved (→ schedule), Estimate rejected (→ revise), Invoice unpaid for more than 7 days, email not delivered, possible duplicate payment, Payout account restricted. Tapping it opens the Document or Job. A card disappears once its action is done `[ASSUMPTION]`. |
| **New buttons** | Home | Three full-width buttons: "New estimate", "New invoice", "New customer". There's no floating button; it's easy to miss `[ASSUMPTION]`. |
| **Sticky action bar** | P-12, P-14, P-08, C-01, C-02 | The one main action for the screen, pinned to the bottom within thumb reach. At most one primary and one secondary button. Anything else goes behind "More". |
| **"More" menu** | P-14, P-08 | A bottom sheet listing the less common actions in words: Resend, Withdraw, Cancel estimate, Void invoice, Undo payment, Copy, Delete draft. A destructive action asks for confirmation first. |
| **Status chip** | Lists, P-14, P-08 | Always a word plus a colour, never colour alone: Draft, Sent, Approved, Rejected, Paid, Void, Cancelled, Not delivered. |
| **Status timeline** | P-14 | A plain list of events: "Sent Oct 27, 4:12 PM · Rejected Oct 27, 6:40 PM: 'Can you do $150?' · Version 2 sent…". It doubles as the record of Versions (FR-29). |
| **Item row** | P-12 | Name, quantity with a −/+ stepper, unit price with a numeric keypad, and the amount. Tap the row to edit; a "Remove" text button is inside the row editor. **No swipe-to-delete.** |
| **Item picker** | P-13 | A search field on top, then the Catalog list. If the search matches nothing, the first row offers "Add 'Gutter cleaning' as a new item" with a price field and a "Save to My prices" checkbox, ticked by default. |
| **Totals block** | P-12, P-14, C-01, C-02 | Subtotal, tax (with its %), and the **Total** in the largest number style. Recalculated live as the Provider types. |
| **Photo strip** | P-12 (Invoice), C-02 | Two labelled slots, "Before" and "After", plus "Add more", up to 10 in total. Each slot offers **Take photo** (camera) and **Choose from phone**. The upload shows a progress ring, and a failed upload shows a retry button. |
| **Bottom sheet** | P-09, P-13, P-15, P-16 | Short forms of 4 fields or fewer slide up from the bottom. Longer forms get a full screen. Sheets never open on top of other sheets. |
| **Confirm dialog** | Destructive or irreversible actions | Says what will happen in plain words: "Cancel this estimate? Linda's link will say it was cancelled." The buttons are verbs, "Cancel estimate" and "Keep it", never "OK" and "Cancel". |
| **Banner** | Top of the content | Read-only mode, payment failed, email not verified, Payout account restricted. Each states the problem and has one action button. A banner can't be dismissed while the problem remains. |
| **Toast** | Bottom, above the action bar | A short confirmation such as "Sent to Linda." or "Saved.", visible for 4 seconds. **It never carries an action the user must take** `[ASSUMPTION]`. |
| **Visit card** | P-06, P-08 | Time window, Customer name, Address, type, Job title and status chip. Tapping it opens the Job (FR-62). |
| **Profit figure** | P-08, P-17 | Shows the money in, the money out, and the result: "Invoiced $150.00 · Costs $50.00 · Card fee $4.65 · **Profit $95.35**". A negative result shows a minus sign **and** the word "Loss" `[ASSUMPTION]`. |

## State Patterns

### Shared rules

- **Loading:**
  - Show a skeleton in the shape of the content after 300 ms; before that, show nothing.
  - Buttons show a spinner and stay disabled while working, which also prevents a double send or a double payment.
- **Saving failed:** what the Provider typed stays on screen. Show the banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with a **Try again** button (NFR-16). There's no offline mode (T 1:06:34).
- **Drafts:** Document drafts save automatically every few seconds and when the Provider leaves the screen. The header shows "Saved" or "Saving…" `[ASSUMPTION]`.
- **Changed elsewhere:** "This was changed on another device. Reload to see the latest." with a **Reload** button (NFR-21).
- **Read-only mode** (FR-9):
  - A banner on every screen: "Your trial has ended. Subscribe to keep working." with a **Subscribe** button.
  - Every create and edit button stays **visible but disabled**. Tapping it opens the same message, so nothing silently disappears `[ASSUMPTION]`.

### Provider surfaces

| Surface | Empty | Loading | Error | Success |
|---|---|---|---|---|
| P-03 Home | First run: "Welcome, Frank. Start with your first estimate." with the New buttons. Later: "Nothing needs you right now." | Skeleton cards | Couldn't load: Try again | Attention cards and today's Visits |
| P-04 Notifications | "No notifications yet. We'll tell you when a customer replies or pays." | Skeleton rows | Try again | List, unread rows in bold |
| P-05 Calendar | Month with no dots: "No visits this month. Add a visit from a job." | Month grid shown, dots fading in | Grid shown with "Couldn't load visits" and Try again | Dots on busy days |
| P-06 Day sheet | "No visits on Thu, Nov 6." | Skeleton cards | Try again | Visit cards |
| P-07 Jobs, Estimates, Invoices | "No jobs yet. New estimate" (and the same for the other segments) | Skeleton rows | Try again | Rows with status chips |
| P-08 Job detail | Sections with nothing yet show a one-line prompt: "No visits yet: Add visit", "No costs yet: Add expense" | Skeleton | Try again | All sections filled in |
| P-10 Customers | "No customers yet. Add your first customer." Search with no match: "No one called 'Lin'. Add 'Lin' as a new customer?" | Skeleton rows | Try again | List |
| P-12 Editor | A new Document has an empty item list with a large **Add item** button | — | Field errors under each field, in words | "Saved" in the header |
| P-14 Document view | — | Skeleton | Try again | Timeline and actions |
| P-17 Money | "No completed jobs this week yet. Completed jobs and their profit will show here." | Skeleton figures | Try again | Totals plus the Job list |
| P-18d Get paid by card | Not connected: an explanation and **Connect** | "Checking with the payment company…" | "The payment company needs more information." with **Continue** | "Connected. Customers can pay you by card." |

### Sending a Document (FR-28, FR-41)

| Situation | What the Provider sees |
|---|---|
| The Customer has no email | Send is disabled, with the line "Add Linda's email to send", which links to the Customer card. For an Invoice, **Mark as paid** stays available (Flow 5). |
| Email not verified | Banner: "Confirm your email to send documents." with **Resend confirmation** (FR-1). |
| Sending | The Send button shows a spinner and the label "Sending…". |
| Accepted | Toast "Sent to Linda.", chip **Sent**, and a timeline entry. |
| Refused by the email service | "Couldn't send: {reason}." The Document stays Draft. |
| Bounced later | Attention card plus a Notification: "Your estimate to Linda wasn't delivered. Check her email address." The chip shows **Not delivered**, and the next actions are **Fix email** and **Resend**. |
| Invoice without a Payout account | Before sending, a one-time note: "Linda will see your phone number to pay you directly. Want card payments? Set up in 2 minutes." The buttons are **Send anyway** and **Set up card payments** `[ASSUMPTION]`. |

### Customer pages

| State | C-01 Estimate page | C-02 Invoice page |
|---|---|---|
| Normal | The Document, with **Approve** and **Reject** | The Document and Photos, with **Pay $150.00** (or the "Pay {business} directly" box with a tappable phone number) |
| Loading | Skeleton, under 2 s (NFR-13) | Same |
| After the action | "You approved this estimate on Oct 27. Frank's Heating & Air will contact you to schedule." | "Paid on Nov 6. A receipt was emailed to you." |
| Rejected | "You asked for changes on Oct 27. Frank's Heating & Air will send an updated estimate." | — |
| Superseded (FR-29) | "This estimate was updated. Check your email for the latest version." No prices, no buttons. | "This invoice was updated. Check your email for the latest version." |
| Withdrawn, cancelled or void | "This estimate was withdrawn / cancelled. Questions? Call Frank's Heating & Air: (555) 010-2000." | "This invoice was cancelled. …" |
| Invoice issued (FR-37) | "An invoice was issued for this estimate. Check your email." | — |
| Provider blocked (FR-63) | The Document is read-only, with no buttons: "Contact Frank's Heating & Air directly." | Same; no payment possible |
| Payout account restricted | — | "Online payment isn't available right now. Please pay Frank's Heating & Air directly: (555) 010-2000." |
| Payment failed at the gateway | — | Back on C-02: "The payment didn't go through. You weren't charged. Try again or use another card." |
| Link not found | "This link isn't valid. Please check the email or contact the business that sent it." | Same |

## Interaction Primitives

- **Tap is the only required gesture.** Every action is a visible, labelled button. Swipes, long-presses and double-taps never hide an action `[ASSUMPTION]`. Pull-to-refresh is allowed as an extra, but every list also has a visible refresh.
- **Numbers:**
  - Amount fields open the numeric keypad (`inputmode="decimal"`) with a "$" prefix.
  - Quantity uses a −/+ stepper and can also be typed.
  - Phone fields open the phone keypad.
- **Dates and times:**
  - Native date pickers.
  - Time windows offer quick picks, **Morning 8–12**, **Afternoon 12–4** and **All day**, plus **Custom** with two native time pickers `[ASSUMPTION]`.
- **Photos:** "Take photo" opens the camera directly (`capture`). "Choose from phone" opens the gallery. Uploads continue while the Provider keeps editing.
- **Sending is a message:** after tapping Send, the screen shows the Document's chip changing to **Sent** with "Sent to Linda.". There's no extra "Are you sure?", because a sent Estimate can be withdrawn (FR-33).
- **Confirm only when it can't be undone** or the Customer will see it: cancel, void, delete draft, undo payment, cancel subscription. Customer pages confirm **Approve**, **Reject** and **Pay** with a second tap. That second tap is required anyway, so email scanners can't approve (NFR-9).
- **Back always works.** The browser Back button and the header ← return to the previous screen without losing typed data (drafts autosave).
- **Phone numbers and addresses are links:** tapping a phone number calls it; tapping an Address opens the phone's maps app `[ASSUMPTION]`.
- **Banned:**
  - hamburger menus;
  - icon-only buttons;
  - swipe-only actions;
  - carousels;
  - charts in the Profit overview (plain numbers only) `[ASSUMPTION]`;
  - badges or streaks that nag;
  - pop-ups on app open;
  - auto-playing tours.

## Accessibility Floor

The client asked for **no special accessibility features** (T 1:21:49). This floor is what simply makes the product usable for a 60-year-old on a phone outdoors (NFR-18), and it costs almost nothing. Visual contrast is in DESIGN.md.

- **Text size:** body text is 18 px (`{typography.body}`), and nothing is smaller than 16 px. The layout must still work at 200% browser zoom and with the phone's large-text setting, with no truncated buttons and no horizontal scrolling.
- **Tap targets:** at least 48 × 48 px, with 8 px between adjacent targets. That's above the PRD's 44 px minimum `[ASSUMPTION]`.
- **Labels:** every field has a visible label above it; placeholder text is never the only label. Every icon has a text label beside it, or an accessible name if it stands alone in the header (Bell: "Notifications, 2 unread").
- **Errors:** shown in words under the field, plus an icon and colour, never colour alone. The first error gets focus.
- **Status:** chips always contain the word. Profit uses a minus sign and the word "Loss", not only red.
- **Keyboard and screen readers:** basic support follows from using semantic HTML: buttons are `<button>`, links are `<a>`, and every form field has a `<label>`. Focus is visible (`{colors.focus-ring}`), the order follows reading order, and sheets and dialogs trap focus and return it when closed.
- **Motion:** only short transitions of 200 ms or less. If the device is set to reduce motion, there are none.
- **Time limits:** none on any Provider screen or Customer page.

## Responsive & Platform

| Width | Layout |
|---|---|
| 360–599 px (phone) | Single column, bottom tab bar, sticky action bar, sheets from the bottom |
| 600–1023 px (tablet) | Same as phone; content max width 640 px, centred |
| ≥ 1024 px (desktop) | Left rail navigation. **P-12 editor**: the form on the left, a live Customer preview on the right. **P-08 Job detail**: two columns (Visits and Expenses on the left; Estimate, Invoice and Profit on the right). Sheets become centred dialogs. |
| Customer pages, any width | Single column, max width 640 px, with the Provider's header on top. They must work in the Gmail and Outlook in-app browsers (NFR-3). |

- **Browsers:** the targets are in NFR-3, with QA on mobile first (NFR-1).
- **Sunlight:** a light theme only in v1, for maximum outdoor contrast. No dark mode `[ASSUMPTION]`.
- **Installing:** if the developers ship a PWA (NFR-2), an "Add to Home Screen" hint shows **once**, after the first sent Estimate, never on first open `[ASSUMPTION]`.

## Inspiration & Anti-patterns

- **From Invoice Simple:** the client likes how quickly an invoice is made and sent there (T 0:04). We keep that one-screen editor with a live preview of what the Customer will see.
- **From the Workiz calendar:** the client's own reference (T 1:02:40). A month grid with dots, then tap a day for its Visit cards. Nothing more.
- **From messaging apps (WhatsApp, iMessage):** the "Sent" feeling. The Customer page reads like a message, with one obvious reply button.
- **Rejected: Housecall Pro-style density.** Dashboards, side menus and many tabs. The client called these products too complex for solo providers (T 0:04, T 1:19:13).
- **Rejected: accounting-style screens.** Ledgers, charts and tax reports (T 29:34). Profit is three plain numbers and a result.
- **Rejected: onboarding tours and empty dashboards.** First run lands on Home with "Start with your first estimate."

## Key Flows

Protagonists and stories mirror the PRD's user journeys (PRD §2.4). Screen IDs refer to the Information Architecture.

### Flow 1: First estimate in the driveway (Frank, 58, HVAC, after inspecting Linda's AC; UJ-1)

1. Frank opens the link from the ad on his phone and goes to **P-01**: email and password. "Check your email." He taps the link in his inbox and comes back, signed in.
2. **P-02**: "Your business name" and "Your phone". **Continue**. That's all.
3. **P-03 Home** (first run): "Welcome, Frank. Start with your first estimate." He taps **New customer**.
4. **P-11**: Linda's name, email and address. In "Notes (only you see these)" he types "Dog in yard, side gate". **Save**, then **New estimate** from her card.
5. **P-12**: Linda is already filled in. **Add item** opens **P-13**; he types "Filter housing", $90, with "Save to My prices" ticked. He adds "Labor", $90. The Total reads **$180.00**.
6. He taps **Send to Linda** in the sticky bar.
7. **Climax:** the chip turns **Sent** and the toast reads "Sent to Linda." Frank puts the phone in his pocket, and the Estimate is waiting in Linda's inbox.

**Failure:** the email bounces. A Home attention card says "Your estimate to Linda wasn't delivered." Frank taps **Fix email**, corrects it and taps **Resend**.

### Flow 2: Linda asks for a lower price (Linda, homeowner, on her laptop; Frank in his van; UJ-2)

1. Linda opens the email "Frank's Heating & Air sent you an estimate" and taps **View estimate**, which opens **C-01**.
2. She sees Frank's logo, the items and **Total $180.00**. She taps **Reject**. A text box appears: "What would you like changed?" She types "Can you do $150?" and taps **Send to Frank** (the second, confirming tap).
3. Frank's phone gets the email, and his Home shows the card "Linda asked for changes: 'Can you do $150?'" He taps it and opens **P-14**, which shows Rejected and her comment.
4. **Edit**, which opens **P-12** with her comment pinned at the top. He changes Labor to $60 and taps **Send version 2**.
5. Linda's first link now says "This estimate was updated." She opens the new email and taps **Approve** and then **Yes, approve**.
6. **Climax:** Frank sees the card "Linda approved your estimate: $150.00. Call her to pick a day." with a **Call Linda** button.

### Flow 3: Scheduling the work (Frank, after the call; UJ-3)

1. From the attention card, Frank opens **P-08**, Linda's Job. He taps **Add visit**, which opens **P-09**.
2. He picks Thursday and **Morning 8–12**. The type is **Work visit** and the Address is Linda's home. **Save**. He changes the Job status to **Scheduled**.
3. On Thursday he opens **Calendar** (**P-05**). Thursday has a dot. He taps it and **P-06** shows "8:00 AM–12:00 PM · Linda Moore · 14 Oak St · Work visit · Scheduled".
4. **Climax:** he taps the card and he's in Linda's Job. No notepad needed. He taps **Start job**, which sets it to **In progress**.

### Flow 4: Invoice and online payment (Frank, in the driveway; Linda, on her sofa; UJ-4)

1. On **P-08**, the sticky bar shows **Create invoice** **(tap 1)**. It's a shortcut that creates the Invoice from the Job's Approved Estimate (FR-37), and it appears only when there is one.
2. **P-12** opens with the Estimate's items. Frank taps **Before** → **Take photo**, then **After** → **Take photo**.
3. He taps **Send invoice to Linda** **(tap 2)**. The toast reads "Sent to Linda."
4. Linda opens **C-02**: Frank's logo, the items, two Photos, and **Pay $150.00**. She taps it, and the gateway page (**C-03**) opens. She pays by card and returns to "Paid on Nov 6. A receipt was emailed to you."
5. **Climax:** Frank's phone shows "Linda paid $150.00." The Job is **Completed**, and the payment is in **Money → Payments**.

Taps from the Approved Estimate to the sent Invoice: 2, not counting Photos (NFR-17 allows at most 3).

### Flow 5: Paid by check at the door (Rosa, 61, lawn care; Mr. Doyle, 74, has no email; UJ-5)

1. Rosa taps **New invoice** on Home and picks Mr. Doyle. The app asks "Add to the open job 'Lawn – October'?" She taps **Yes**.
2. **P-12**: **Add item**, then "Mowing, $45" from My prices. The Send button reads "Add Mr. Doyle's email to send", and she ignores it.
3. Mr. Doyle hands her a check. She taps **Mark as paid**, which opens **P-15**: **Check**, today. **Save**.
4. **Climax:** the chip reads **Paid – Check**, the Job is **Completed**, and $45 shows in Money.

**Mistake:** she marked the wrong Invoice. She opens it, taps **More → Undo payment**, gives the reason "Wrong invoice", and the Invoice is back to Draft.

### Flow 6: Friday evening, did I make money? (Frank, on the sofa; UJ-6)

1. During the week, on Linda's Job, he taps **Add expense** (**P-16**) twice: "Filter housing $38" and "Gas $12".
2. Friday: he opens the **Money** tab (**P-17**). **This week** is selected.
3. He sees: "6 jobs completed · Invoiced $1,240.00 · Costs $310.00 · Card fees $9.80 · **You made $920.20**". Below it: "Costs on jobs not billed: $22.00".
4. He scrolls the job list, each with its profit. "Gutter cleaning – Pine St: $8.00".
5. **Climax:** he taps **Settings → My prices**, finds "Gutter cleaning" and raises the price.

### Flow 7: Trial ends; later, he cancels (Frank; UJ-7)

1. Day 15: every screen shows the banner "Your trial has ended. Subscribe to keep working." The buttons are still visible but disabled. Tapping one shows the same message.
2. He taps **Subscribe** and goes to **P-18e**, where he sees the price and pays. The banner disappears, and everything works again.
3. A year later: **Settings → Subscription → Cancel subscription → Yes, cancel**. "You can keep working until Dec 1. After that, you'll still see everything, but you can't add or change anything." That's 3 taps (FR-7).

**Failure:** the renewal payment fails. The banner reads "Your payment didn't go through. Update your card by Nov 13 to keep working." with **Update card**.

## Open UX questions

| # | Question | Blocks | PRD link |
|---|---|---|---|
| UX-1 | Does the client accept 5 bottom tabs, or prefer 4, with Calendar folded into Home? | Navigation | — |
| UX-2 | Should a Customer page show a small "Made with {product}" footer? It's free marketing, but the Provider's brand should lead. Excluded until decided. | C-01, C-02 | OQ-23 |
| UX-3 | Should Estimates allow photos of the problem? | P-12 | OQ-2 |
| UX-4 | Customers without email: is a "Copy link" button for the Provider to share by text needed in v1? It's the cheapest step toward "as easy as texting". | P-14 | OQ-3 |
| UX-5 | Does the Home "Invoice unpaid for more than 7 days" card count as a reminder the client didn't want? It goes to the Provider only, never to the Customer. | P-03 | OQ-26 |

## Assumptions index

| Where | Assumption |
|---|---|
| Foundation | Any component library is restyled to DESIGN.md tokens |
| Information Architecture | No hamburger or drawer; Settings reached from the Home header, not a tab |
| Voice and Tone | Plain on-screen words instead of Glossary terms |
| Component Patterns | Attention cards and when they disappear; New buttons with no floating button; a toast never carries a required action; "Loss" label |
| State Patterns | Draft autosave; Read-only mode shows disabled buttons; "Send anyway" note for Invoices without a Payout account |
| Interaction Primitives | Tap-only actions; time-window quick picks; tap to call or open maps; no charts |
| Accessibility Floor | 48 px tap targets |
| Responsive & Platform | Light theme only; PWA hint after the first sent Estimate |
