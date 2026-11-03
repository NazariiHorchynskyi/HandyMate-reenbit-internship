# Additional answers #1

**Sources:**
- Client call 26 Oct 2026, transcript in [raw notes.docx](../../docs/discovery/27-10-26/raw%20notes.docx). `T m:ss` = timestamp in that call.
- Client meeting 30 Oct 2026, transcript in [Kick-off notes_2026.10.30.md](Kick-off%20notes_2026.10.30.md). `M30 hh:mm:ss` = timestamp in that meeting.
- Client's written answers to the "Tax settings" questions, 2 Nov 2026, in [Tax settings_2026.11.02.md](Tax%20settings_2026.11.02.md). `TAX-n` = question number in that document.

---

## OQ-29 — License numbers on Documents

**Question:** Do Documents (Estimates and Invoices) need to show the Provider's license number in states that require it? Should the product collect or verify Provider licenses?

**Answer (client, call 26 Oct 2026):** No. License numbers are not shown on Documents, and Provider licenses are not collected or verified.

- Licenses are skipped because they can't be verified, or only slowly and at high cost (T 1:28:27).
- Not every Provider holds a license. For example, someone trimming bushes probably doesn't have one (T 54:00).
- Verifying licenses through a third-party service was considered and rejected for the pilot: such services are paid and would make the product much more complex (T 55:43).
- Legal questions, including state requirements for license numbers on Documents, are owned by the client's legal department (T 57:09).

**Status:** Closed.

**Impact:**
- FR-3 / Story 1.7 (Company profile): no license field. Out of scope: license number on Documents, license verification (T 1:28:27).
- Business data shown on Documents: business name (own name or a brand name), logo if any, current contact phone numbers, address (T 1:28:27).

---

## OQ-17 — Currency and formats

**Question:** Confirm USD only and US formats (amounts as $1,234.56, dates as MM/DD/YYYY, 12-hour time).

**Answer:**
- **Currency — USD only.** Derived from the client's answer: the product targets the US market only, nationwide, with no specific state (T 13:20, T 28:52). All amounts discussed were in dollars: jobs up to $500 (T 48:16), the subscription price "three-three dollars a month" (T 1:52:32).
- **Formats — team decision.** US formats are the standard choice for a US-only product: amounts as $1,234.56, dates as MM/DD/YYYY, 12-hour time. Not discussed with the client.

**Status:** Closed. Currency is derived from the client's answer; formats are a team decision.

**Impact:**
- NFR-6, Stories 1.1 and 1.8: replace `[ASSUMPTION — OQ-17]` with the trace above.
- No currency field on Documents; amount, date and time formats are defined once for the whole app.

---

## OQ-14 — Sign-in method

**Question:** Sign-in method: email and password, Google or Apple, or a phone code?

**Answer (client, meeting 30 Oct 2026):** Email and password only. No Google, Apple or phone code sign-in. Also recorded as D12 in [Decisions_meeting_2026.10.30.md](Decisions_meeting_2026.10.30.md).

- The team presented the backlog: "operators sign up with just e-mail address and password" (M30 00:02:28).
- The client confirmed the backlog: "I believe everything is captured correctly here" (M30 00:05:44).
- The client then set the password rules, which applies only to email and password sign-in (M30 00:10:11).

**Status:** Closed.

**Impact:**
- FR-1, Stories 1.2 and 1.9: replace `[ASSUMPTION — OQ-14]` with the trace above.

---

## OQ-19 — Uptime and support channel

**Question:** What uptime is expected, and what is the support channel for Providers?

**Origin:** not raised by the client and not on the team's question list. Added while drafting the PRD: the uptime part covers the default in NFR-15; the support channel part came from the PRD review, which found that a blocked Provider has no channel to appeal (FR-63).

**Answer:** the question mixes two topics with different owners, so it is split.

- **Uptime — team decision.** 99.5% monthly uptime for Provider screens and Customer links; maintenance only 1–5 AM US Eastern. This is a technical decision and doesn't need the client. Not discussed with the client.
- **Support channel for Providers — still open, moved to Epic 10.** It concerns who handles Provider requests and complaints, which is the client's staff (FR-63). The question goes to the client; it doesn't affect Epic 1 or week 1.

**Status:** Uptime closed (team decision). Support channel open, moved to Epic 10.

**Impact:**
- NFR-15, Story 1.1: replace `[ASSUMPTION — OQ-19]` with "team decision".
- FR-63, Epic 10: keep the support channel as an open question for the client.

---

## OQ-23 — Product name, hosting and back-end stack

**Question:** Product name, and any hosting or back-end stack preferences.

**Answer:** the question is split by owner.

- **Stack and hosting — team decision.** Chosen by the developers at the architecture session, the first step of the week 1 plan (M30 00:07:25). The client stated no preferences on either call. After the session, the team tells the client which services were chosen and the expected monthly cost.
- **Product name — open, not part of Epic 1.** No Epic 1 story needs it: in `epics.md` the name appears only as the "working title" in the overview. It is needed before the pilot launch, for Customer emails and links (Epic 4 onwards), the domain and the app's branding. Until then the team uses the working title, kept in one place in the settings so it can be replaced in one step.

**Status:** Stack and hosting closed in Epic 1 (team decision, `[NEEDS-ARCH]`). Product name open, cross-cutting; needed before the pilot.

**Impact:**
- Story 1.1: OQ-23 is covered by `[NEEDS-ARCH]`; nothing is needed from the client.
- Product name: ask the client as a general project question, not as an Epic 1 question.

---

## OQ-21 — Tax settings

**Question:** Tax works "as in Invoice Simple" (TN Q-27): confirm the "deducted" option and how it's calculated. With tax per Line item, does each line get its own rate, or only a taxable yes/no? Is tax shown on Estimates too?

**Background (call 26 Oct 2026):** the Provider sets the tax rate himself, as a default in the settings, and is responsible for his taxes (T 29:34, T 42:33, T 43:17). No accounting or tax reports (T 29:34). The client didn't remember how Invoice Simple implements tax (T 43:06), so the details were sent as written questions.

**Answer (client, written, 2 Nov 2026, [Tax settings_2026.11.02.md](Tax%20settings_2026.11.02.md)):**

| # | Question | Answer |
|---|---|---|
| TAX-1 | How is tax added to the total? | **a)** Tax on top of the price, shown on a separate line (Subtotal $100.00, Tax 10% $10.00, Total $110.00) |
| TAX-2 | Is tax applied to the whole document, or per item? | **b)** Each item is marked taxable / not taxable, using the one rate from settings (e.g. labor not taxable, parts taxable) |
| TAX-3 | Is tax shown on Estimates too? | **a)** Yes, Estimates and Invoices are calculated the same way |
| TAX-4 | Can the Provider change the tax on a single document? | **a)** Yes, the Provider can change it on a specific document |

**"Deducted" option — removed (team decision).** The client never mentioned it; it came from the Invoice Simple analysis. Invoice Simple's help doesn't explain how it's calculated, and it is typically used for withholding tax, which US customers paying for small jobs don't apply. It was not put to the client.

**Status:** Closed.

**Impact:**
- FR-3, BR-12, Story 1.8 (Tax settings): one tax name and rate; tax is added on top. Remove "on the total / per item", "added on top / included in prices" and "deducted" as settings, and the `[ASSUMPTION — OQ-21]` tag.
- FR-27, Stories 4.1 and 4.3 (Estimate editor, tax and totals): each Line item has a taxable / not taxable mark; tax is calculated only on taxable items, on Estimates and Invoices alike.
- Catalog items (Story 2.4): consider storing a default taxable / not taxable mark per item, so labor and parts are pre-filled correctly. Not decided yet.
- The rate from settings is pre-filled on every new document and can be changed on that document; sent documents keep their tax (FR-29).

---

## OQ-3 — Sending Documents and Customers' email (Epic 2)

**Question:** Are Estimates emailed too? What about Customers with no email: SMS, or a link the Provider shares? When the payer and the On-site contact differ, who gets the links?

**Answer:** the question has three parts.

- **Estimates and Invoices are sent by email — closed (client).**
  - Documents are sent to the Customer's email (T 1:27:33).
  - The Provider sends the Estimate and the Customer approves or rejects it inside the app (T 1:32:28, T 1:33:00).
  - The team presented "create an estimate … and send it by e-mail with one tap. Customer can open the link without creating an account and approve or reject the estimate" (M30 00:03:33), and the client confirmed the backlog (M30 00:05:44).
  - The PRD note "the client confirmed email for Invoices only" read T 1:27:33 too literally and is wrong.
- **Customers with no email — closed (team decision).** The client never said that Customers have no email; the question came from the AI-drafted persona "Mr. Doyle, no email" in the PRD. Decision: a Provider doesn't add Customers without email to the app, so no SMS or "Copy link" sending is needed.
- **Payer and On-site contact differ — closed (client).** The client said the person who orders and pays and the person who receives the work can differ, for example a spouse or a company's manager, and answered it in the same breath: the Customer card needs a notes field and several addresses (T 1:10:10). So there is no separate On-site contact field: the Provider writes such a person in the notes and adds the work address as another Address. Documents go to the Customer's email. The On-site contact field and the "who gets the links" question were added while drafting the PRD (`app-requirements-structured.md` OQ-18 → PRD FR-11 `[ASSUMPTION — OQ-3]`).

**Customer email is required — team decision.** Email is the only way to send Documents, so a Customer card needs it. The client's list at T 1:10:10 (notes, several addresses, contact numbers) named what matters in addition to the basics, not the full list of fields. The PRD made email optional `[ASSUMPTION — OQ-3]` because of the "no email" persona; that reason no longer applies.

- **Required fields:** name and email.
- **Optional fields:** phone numbers, addresses, notes.

**Status:** Closed. Sending by email closed (client). Customers without email closed (team decision). Email required (team decision). No On-site contact field (client, T 1:10:10).

**Impact:**
- FR-11, Story 2.1: email becomes required; remove "email optional `[ASSUMPTION — OQ-3]`".
- FR-28, Story 4.4: replace "`[ASSUMPTION — OQ-3: the client confirmed email for Invoices only]`" with the trace above.
- The Send button no longer needs a "no email" state ("Add Mr. Doyle's email to send"), and the "Copy link" idea (EXPERIENCE.md UX-4) is dropped.
- The UJ-5 / Flow 5 persona "Mr. Doyle, no email" needs reworking: he pays by check at the door, but has an email.
- FR-11, Glossary, Story 2.1, P-10: remove the On-site contact field (see `sprint-change-proposal-2026-11-03-2.md`).

---

## OQ-24 — Cost price and markup on parts (Epic 2)

**Question:** Do Providers add a markup on parts? Should a Catalog item store a cost price as well as a selling price, so Profit counts parts?

**Answer:** withdrawn as not applicable. This is neither a client answer nor a team decision: the question isn't a requirement.

- The client already said the Provider keeps their own list of services and parts and sets the prices (T 41:04, T 42:33).
- What the Provider spends on parts is logged as Expenses on the Job (FR-57), and Profit counts it.

**Origin:** the markup line in `Initial client meeting script.md` (D7) was never asked on the 26 Oct call. The cost-price part was added while drafting the requirements (`app-requirements-structured.md` OQ-32 → PRD OQ-24).

**Status:** Withdrawn.

**Impact:**
- FR-16, Story 2.4: no cost-price field; remove the `[OQ-24]` tag (see `sprint-change-proposal-2026-11-03-2.md`).

---

## New question — Account ownership

**Origin:** not in `epics.md` or the PRD. Raised by the team while splitting OQ-23: the client pays for hosting, so the accounts should be the client's.

**Question for the client:** Who should own the accounts for hosting, the domain and the email service?

> The app needs three accounts: hosting (the servers the app runs on), a domain (the app's web address) and an email service (for sign-up confirmations, Estimates and Invoices). These accounts hold the app and its data, so whoever owns them controls the product. The owner also pays for them: usually a small amount, roughly in the tens of dollars a month at the start. Once we've chosen the services, we'll send you the expected monthly cost.
>
> - a) Your company owns them: you create the accounts and give our team access *(suggested)*
> - b) Our team creates them on your company's details and hands them over to you before launch
> - c) Our team owns them during development, and they're transferred to you later
>
> We suggest option a): the product stays fully yours from day one, even if the team changes.

**Status:** Open. Not yet sent to the client.

**Decided not to ask:** a monthly budget limit for hosting. The client's development budget is "a few tens of thousands of dollars" (T 1:52:32), so hosting at tens of dollars a month doesn't need a separate limit; the team reports the expected cost instead.

---

## Note — Which epic a question belongs to

`Novik-epics-functions+questions.29.10.md` groups some cross-cutting questions under Epic 1, while `epics.md` ties them to the stories they actually affect:

| Question | In the Novik file | In `epics.md` |
|---|---|---|
| OQ-16 — browsers and phones | Epic 1 | Epic 4, Story 4.4 (Customer links in Gmail and Outlook) |
| OQ-37 — abuse limits | Epic 1 | Epic 4, Story 4.4 (sending limits) |
| OQ-28 — account deletion and privacy | Epic 1 | Epic 9 (Read-only mode and retention) |
| "Will there be an admin panel?" (OQ-11) | Epic 1 | Epic 10 (Admin) |

**When updating `epics.md`:** follow its own story mapping; use the Novik file only as a list of questions, not for which epic they belong to.
