# Reconciliation: PRD vs 26 Oct 2026 discovery call transcript

- **PRD:** `prd.md` + `addendum.md` (this folder)
- **Source:** `raw notes.docx` (plain-text extract). Client = Alevtyna Korolova.
- **Date:** 2026-10-27
- **Scope:** (A) client statements the PRD drops or contradicts; (B) wrong or unsupported `T mm:ss` citations; (C) tagging errors: client-confirmed vs `[ASSUMPTION]`.
- The PRD was not edited. Quotes are English paraphrases of the Ukrainian transcript.

**Overall:** the PRD is faithful to the call. Most `T` citations check out. I found **26 findings**: 10 in A, 9 in B and 7 in C. None of them reverses a core decision. The most important are A1 (default tax rate in settings), A3 (target-segment definition), A4 (the payer may not be the person on site), B1 (the thesis citation) and C1 (Estimate statuses).

Severity: **High** = changes a requirement or a decision; **Med** = wrong source or tag that could mislead design; **Low** = precision or traceability.

---

## A. Client statements the PRD drops or contradicts

### A1. Default tax percentage in settings is missing (High)
- **PRD location:** FR-24, FR-34, BR-11, OQ-21
- **Transcript:** T 29:34, T 42:29 (question), T 43:06, T 43:17
- **What was said:** At 29:34 the client said tax works "as in Invoice Simple: when setting up the product, or when creating the invoice, there's a 'tax included' option." At 42:29 Tetiana asked whether the provider sets a default tax percentage in **settings** in advance, to be used when creating estimates. The client answered "Yes, he sets it himself" (43:06) and "it's on his conscience, he'll deal with his tax office" (43:17).
- **Gap:** the PRD only has "one tax percentage per document, set by the Provider". It has no default rate in settings and doesn't mention the "tax included" option.
- **Suggested fix:** add an FR (or extend FR-3): "A Provider can set a default tax percentage in settings. It pre-fills every new Estimate and Invoice and can be changed on the document (T 42:29, T 43:06)." Add the "tax-inclusive pricing" option as an open item under OQ-21, or tag it `[ASSUMPTION]` if it's excluded.

### A2. Geographic scope (whole US, no single state) isn't stated (Med)
- **PRD location:** §1 Vision, §6.1 (BR-15 covers timing only)
- **Transcript:** T 13:20
- **What was said:** "We target the American market... not a specific state. We'll run advertising across all of America; we plan it to be the whole US."
- **Gap:** the PRD implies US-only (NFR-5, NFR-6) but never states nationwide launch or "no state-specific behaviour". That matters for tax, legal topics and the addendum's state-law table.
- **Suggested fix:** add a BR: "Market: the whole US from launch, not one state; nationwide advertising (T 13:20)."

### A3. The client's definition of the target segment is missing (High)
- **PRD location:** §2 Target user, §1 Vision
- **Transcript:** T 1:19:13 (also T 0:04)
- **What was said:** the target is "all solo operators; we don't know which group it will catch on with." The sweet spot is people "who have **regular, repeat clients**, not so many that they'd set up a CRM, but already so many that a phone book or notebook doesn't work; people who are already getting lost in their personal notes, but whose business isn't big enough for complex software." For now the focus is handymen and **outside-the-house work**: gardeners, tree trimming, cleaning up grounds. If someone only needs to issue an invoice, free apps already exist.
- **Gap:** §2 lists jobs-to-be-done and non-users but not this qualifying profile. That profile is the client's main positioning statement, and it also defines who is *not* a good fit (people who only need occasional invoices).
- **Suggested fix:** add §2.0 "Who it's for" with the profile above, and add "occasional invoicers who are served by free invoicing apps" to §2.2.

### A4. The payer may differ from the person who receives or accepts the work (Med)
- **PRD location:** Glossary "Customer", FR-9
- **Transcript:** T 1:10:10 (also T 24:37)
- **What was said:** "the customer may be one person, but the one who actually receives and pays for the service may be their wife or husband, or the customer is a company owner but his manager accepts the work." At 24:37: customers are often property managers, not owners, including commercial properties.
- **Gap:** the Customer card has one name and email. There's no on-site or accepting contact, and nothing says which contact gets the Customer links.
- **Suggested fix:** add an optional "contact person / on-site contact (name, phone)" to FR-9, or state explicitly that this goes in Private notes `[ASSUMPTION]`. Add to OQ-3: which email receives the links when the payer and the on-site contact differ?

### A5. Two-year data retention reframed (Med)
- **PRD location:** NFR-18, BR-12
- **Transcript:** T 51:40, T 52:45
- **What was said:** "Even if they're no longer relevant, I wouldn't want them deleted. But for now let's take **2 years, that's what will be available to him when scrolling**." At 52:45, after the subscription ends: "he sees the whole history."
- **Gap:** the PRD says "at least 2 years accessible; no automatic deletion". The client's words can also mean a 2-year visible window in the lists, with older data kept but not shown. It also conflicts slightly with "sees the whole history" in Read-only mode.
- **Suggested fix:** state the ambiguity in OQ-12: is 2 years a minimum retention, or a visibility window in lists? Until it's answered, tag the "at least" wording as `[ASSUMPTION]`.

### A6. Company profile phone numbers, and how required the address is (Low)
- **PRD location:** FR-2, FR-3
- **Transcript:** T 1:28:27, T 1:44:12
- **What was said:** "contact **phones**, mandatory and current... and, I don't know, address information." At 1:44:12: "address, needed or not needed. **At minimum a phone that's current.**"
- **Gap:** the PRD allows a single phone. The client said "phones", plural.
- **Suggested fix:** allow one or more phone numbers, with at least one required. Keep the address optional, citing T 1:44:12.

### A7. Client-side contacts and roles aren't recorded (Low)
- **PRD location:** none (there's no stakeholders section)
- **Transcript:** T 59:56, T 1:00:00, T 57:09
- **What was said:** during development the point of contact is the client herself and possibly her assistant, who runs operational processes at the company. Legal questions are handled by the company's legal department.
- **Suggested fix:** add a short "Stakeholders" line in §0 or §10. NFR-20 already covers legal.

### A8. The calendar reference product isn't captured (Low)
- **PRD location:** §4.10
- **Transcript:** T 1:02:40
- **What was said:** "a reference... I think it was in **Workiz** [transcribed 'горкіз'], at the end [of the market analysis]: a calendar view where dates with work are marked with dots..."
- **Suggested fix:** add to §4.10: "UX reference: Workiz calendar, from the team's competitor analysis (T 1:02:40)."

### A9. The client handed the notification channel to the team (Low)
- **PRD location:** FR-28, OQ-13
- **Transcript:** T 1:01:54
- **What was said:** "the worker must be informed. **By what means, see for yourselves what the technology allows.**"
- **Gap:** OQ-13 asks the client a question she has already handed to the team.
- **Suggested fix:** re-label OQ-13 as a team decision. The notification on approval itself is client-confirmed; only the channel is the team's call.

### A10. "Revenue" vs "Profit" terminology, and the mobile-first testing priority (Low)
- **PRD location:** Glossary "Profit", NFR-1
- **Transcript:** T 1:14:48, T 1:16:40, T 1:44:12 (the client says "revenue per job"); T 16:35 and T 36:35 (the meaning is profit and loss). For testing: T 1:41:20.
- **What was said:** the client consistently says "revenue" (ревеню) for what the PRD calls Profit. At 1:41:20: "you'll test it **from mobile screens first**."
- **Suggested fix:** add to the Profit glossary entry: "the client calls this 'revenue per job'." Add to NFR-1: "QA tests on mobile viewports first (T 1:41:20)."

---

## B. Citation errors (timestamp wrong, or the transcript doesn't support the statement)

### B1. Thesis: "Housecall Pro... too complex and too expensive for one person (T 0:04, T 20:32)" (Med)
- **PRD location:** §1 "The thesis"
- **Transcript:** T 0:04, T 20:32, T 1:19:13
- **What was said:** at 0:04 the client said Housecall has "a lot of functionality **we** don't need", meaning **her mid-size company**. For small providers, "what's on the market is too complex for them." T 20:32 is about Invoice Simple **not calculating profit**; it says nothing about Housecall or price. "Too expensive" isn't said anywhere. The closest is 1:19:13: "their business isn't big enough to buy more complex software."
- **Suggested fix:** "...too complex for one person (T 0:04) and too big for their business (T 1:19:13)." Drop "too expensive" or tag it `[ASSUMPTION]`. Move T 20:32 to the sentence about Invoice Simple lacking a profit calculation.

### B2. The 1,500 paying users target cites a team member, not the client (Med)
- **PRD location:** BR-13, SM-1 (T 34:44, T 35:56); §1 (T 34:44 only)
- **Transcript:** T 30:55, T 34:44, T 35:09, T 35:17, T 35:56
- **What was said:** the client first gave the number at **30:55** ("within a year after launch, about one and a half thousand users"). At 34:44 she said it counts from the official production launch. At **35:09** she said "those who pay", and at 35:17 that only users who buy after the trial are counted. **35:56 is Yehor** restating it.
- **Suggested fix:** cite "T 30:55, T 34:44, T 35:09, T 35:17" and remove T 35:56.

### B3. Discounts are cited to the question, not the answer (Low)
- **PRD location:** FR-24 "Out of scope", BR-10, §8.2
- **Transcript:** T 1:32:54 (Yehor's question), T 1:33:00 (the client's answer)
- **What was said:** Yehor asked "no discount feature needed?" The client answered at 1:33:00: "No, no. A new one will just be created... he edits the rejected estimate."
- **Suggested fix:** replace T 1:32:54 with T 1:33:00 in all three places.

### B4. "Several pricing options" wrongly attributed to bigger contractors (Med)
- **PRD location:** §2.2 Non-users ("Bigger contractors who need deposits, multi-day jobs or several pricing options (T 48:16, T 1:31:18)")
- **Transcript:** T 1:31:18, T 1:32:03
- **What was said:** good/better/best "is a very good suggestion. It was a direct requirement from our real client who brought this project... in the original project we have this option. But for this pilot, let's postpone it, keep it as a nice-to-have... write it in the backlog, and during development we'll see whether we can add it."
- **Gap:** the client didn't say it's only for bigger contractors. It's a deferred backlog feature that may come back during development. Only deposits and multi-day jobs were tied to mid-size companies (T 48:16).
- **Suggested fix:** remove "several pricing options" and T 1:31:18 from §2.2. In §8.2, note that it "may be added during development if time allows (T 1:32:03)."

### B5. Partial payments: the cited timestamp doesn't support it (Med)
- **PRD location:** FR-39 ("Partial payments are not supported (T 48:16)"), §8.2 "Deposits, partial payments, discounts — Rejected (T 48:16, T 1:32:54)"
- **Transcript:** T 48:16
- **What was said:** at 48:16 the client talked only about **prepayment or deposits**: no upfront payment, paid on completion, jobs under $500. Partial payments weren't discussed.
- **Suggested fix:** tag "no partial payments" as `[ASSUMPTION]`, or put it under OQ-9. Keep T 48:16 for deposits only.

### B6. Wrong source for "preloaded items" in the catalog (Low)
- **PRD location:** FR-14 "Out of scope: preloaded items, multiple catalogs, templates (T 47:21)"
- **Transcript:** T 42:29/42:33 (not preloaded: "No, he enters them himself"), T 41:04 (one general catalog), T 47:21 (templates)
- **Suggested fix:** cite each item to its own timestamp: preloaded T 42:33; multiple catalogs T 41:04; templates T 47:21.

### B7. Vision paperwork list cites only T 1:14:48 (Low)
- **PRD location:** §1 bullet list
- **Transcript:** T 1:14:48, T 1:44:12, T 33:03, T 57:49
- **What was said:** 1:14:48 lists the catalog (customers and items), creating estimates and invoices, creating an invoice from an estimate, linking expenses to a job, and calculating revenue per job. "Get paid online" and "before-and-after photos" come from 33:03, 57:49 and the 1:44:12 recap.
- **Suggested fix:** add T 1:44:12 (the full recap of v1 features) and T 57:49 to the list.

### B8. NFR-11 cites T 1:16:40 for Private notes (Low)
- **PRD location:** NFR-11
- **Transcript:** T 1:16:40
- **What was said:** T 1:16:40 covers revenue only ("not the customer, our worker must see his revenue"). Keeping Private notes private is the PRD's own inference (FR-11 is tagged `[ASSUMPTION]`).
- **Suggested fix:** "T 1:16:40 (Profit and Expenses); Private notes `[ASSUMPTION]` per FR-11."

### B9. Job status on visit cards, and the onboarding sequence (Low)
- **PRD location:** FR-49; FR-2
- **Transcript:** T 1:58:34; T 1:28:27, T 1:44:12
- **What was said:** status on the calendar card is at 1:58:34 ("when he opens the calendar and taps a date, he sees these cards and the status: scheduled, in progress..."), not at 1:02:40. For FR-2, the client listed the profile fields (1:28:27), and said "authentication, onboarding, company settings" at 1:44:12. She didn't say "only name and phone before the home screen" or "logo and address can be added later".
- **Suggested fix:** add T 1:58:34 to FR-49. In FR-2, tag the onboarding sequence and the rule "can't send until both fields are filled" as `[ASSUMPTION]`. Keep "phone mandatory" as client-confirmed (T 1:28:27, T 1:44:12).

---

## C. Tagging errors: client-confirmed vs `[ASSUMPTION]`

### C1. Estimate statuses: "only Rejected was named" is wrong (Med)
- **PRD location:** §6.2 Estimate header `[ASSUMPTION — OQ-9: only "Rejected" was named by the client]`
- **Transcript:** T 21:33, T 1:32:28, T 1:33:00
- **What was said:** "at least as a checkbox that the client **approved or rejected**" (21:33). "He sends it, then he **approves or rejects** it" (1:32:28). "It returns to our worker with **status rejected**" (1:33:00).
- **Suggested fix:** "Approved and Rejected were named by the client (T 21:33, T 1:32:28, T 1:33:00). Draft and Sent are `[ASSUMPTION — OQ-9]`."

### C2. FR-21: "side by side, with differences highlighted" is presented as client-confirmed (Med)
- **PRD location:** FR-21, §4.5 description
- **Transcript:** T 1:57:01
- **What was said:** "so he can open it and see what the estimate was, what the invoice was, **whether they differ**."
- **Gap:** the need to compare is client-confirmed. The side-by-side layout and highlighting differences are design choices.
- **Suggested fix:** "The Job screen lets the Provider compare the Estimate and the Invoice (T 1:57:01). Side-by-side layout with highlighted differences `[ASSUMPTION]`."

### C3. FR-45: receipt photos declared out of scope with no tag (Med)
- **PRD location:** FR-45 "Out of scope for v1: receipt photos and Expense categories `[OQ-15]`"
- **Transcript:** T 16:35, T 20:15 (Yehor), T 20:32
- **What was said:** "consumables, **those are receipts**" (16:35). Yehor pointed out that Invoice Simple lets you scan a receipt into expenses (20:15). The client didn't object; her complaint was only that profit isn't calculated (20:32). She never ruled out receipt photos.
- **Suggested fix:** tag the exclusion `[ASSUMPTION — OQ-15]`, or move it to "undecided", so it isn't read as a client decision.

### C4. Thesis: "Invoice Simple shows solo providers will pay" is an inference (Low)
- **PRD location:** §1 "The thesis"
- **Transcript:** T 0:04, T 1:19:13
- **What was said:** the client liked Invoice Simple because invoices are quick to create and send (0:04). She also said "there are even **free** products, or free versions" for anyone who just needs to issue invoices (1:19:13).
- **Suggested fix:** reword to "Invoice Simple shows that fast, simple invoicing appeals to solo providers (T 0:04)". Tag "will pay" as `[ASSUMPTION]`, or note it under Risk 1.

### C5. §8.2 "Sending by text message — Rejected" is overstated (Low)
- **PRD location:** §8.2
- **Transcript:** T 1:27:22 (question), T 1:27:33
- **What was said:** asked "by phone number or email?", the client answered "By email." She didn't reject SMS.
- **Suggested fix:** change the status to "Not chosen for v1 (email chosen, T 1:27:33)" and link it to OQ-3.

### C6. FR-51: blocking was the client's own idea; unblock and search are inference (Low)
- **PRD location:** FR-51, FR-52, §12
- **Transcript:** T 32:13
- **What was said:** "if someone complains through outside channels, we can block the account... **perhaps provide the ability to block accounts**."
- **Suggested fix:** in FR-51, mark "block" as client-suggested (T 32:13). Keep `[ASSUMPTION — OQ-11]` on unblock, search, the Admin role and the tooling.

### C7. BR-7 and BR-14 precision (Low)
- **PRD location:** BR-7, BR-14
- **Transcript:** T 48:16, T 1:00:37
- **What was said:** at 48:16 the client said "**99.9%** of these jobs are paid in cash or by check on completion" (the PRD says "99%+"). For the budget she said "tens of thousands" (1:00:37) and gave **no currency**.
- **Suggested fix:** BR-7 should say 99.9%. In BR-14, tag "USD" as `[ASSUMPTION]`, or write "tens of thousands (currency not stated)".

---

## Verified as accurate (sample)

These citations were checked and are supported: T 13:20 (no deadline, avoid holidays), T 15:26 (separate income source), T 16:35 (phone book, forgotten visits, unknown profit), T 21:33 (no signature or name in v1), T 24:37 (before and after photos; no proceeding without approval), T 27:03 (cash or check, remote payment wanted), T 29:34 (no accounting reports), T 32:13 (no verification; photos plus payment link), T 34:44 (from production launch), T 35:17 (14-day trial, subscription), T 36:35 (solo only; Friday check; separate product later), T 39:18 / T 1:41:14 (responsive web, mobile-first), T 41:04, T 44:08, T 47:21, T 48:16 (deposits), T 49:25, T 50:02 / T 50:29, T 52:45 (read-only), T 55:43, T 57:09, T 57:49, T 58:21, T 58:30, T 1:01:54, T 1:02:40, T 1:05:43, T 1:06:34, T 1:07:40, T 1:09:19, T 1:10:10, T 1:13:09, T 1:14:12, T 1:16:40, T 1:16:52, T 1:17:54, T 1:21:49, T 1:24:30, T 1:24:42 (addendum), T 1:26:50, T 1:27:33, T 1:28:27 (license), T 1:32:28, T 1:35:20, T 1:36:34, T 1:37:19, T 1:38:39, T 1:39:53, T 1:41:20, T 1:42:34, T 1:43:24, T 1:52:32 ("three-three dollars a month"), T 1:57:01, T 1:58:34. NFR-17's use of T 1:23:00 is correctly labelled as the team's suggestion, not the client's.
