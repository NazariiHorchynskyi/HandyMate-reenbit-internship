# Design Note: 2.1-T1. Design the Customer form and card (P-10)
**Task:** 2.1-T1 Design the Customer form and card (P-10) (parent: Story 2.1 Customer card; blocks 2.1-T3 and 2.1-T4)  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-16

## 1. What this touches
**This task is design only.** No client or server code, API, database or `openapi.json` was changed; the result is this note and the mockups below. Building the form and card is 2.1-T2 to T4.

**Mockups** (360 px unless noted). Four boards, in `customer-card/` next to this note: the canvas in `customer-card/project/` and the PNGs in `customer-card/mockups/` (see its `README.md`):

| Mockup (`customer-card/mockups/`) | Shows |
|---|---|
| `customer_form_filled_360.png` | the form (Edit customer): 2 phones, 3 addresses (one with Other), On-site contact, notes with the counter at 912; New customer is the same form empty |
| `customer_form_errors_360.png` | field errors, an empty Other label, notes over the limit |
| `customer_form_duplicate_360.png` | duplicate phone: **Open existing customer** and **Save anyway** |
| `customer_card_360.png` | the read-only card with tap-to-call and maps links |

Not drawn, because they reuse what exists or are described in section 2: the empty New customer form, the Customers tab before the list (heading and **New customer**), the "Couldn't save" and "changed on another device" banners (as on the Company profile boards), the card while loading, "Couldn't load" and "no longer exists", the centred dialog from 1024 px and the tablet width (from 640 px the sheet is 560 px wide at the bottom).

The boards use the colours, sizes and components of the Company profile boards. The sheet is drawn at full length; the real sheet scrolls and keeps its footer in view.

Sources: the weekly deck "Next Week: Customers" (slides 5 and 6: the card, the field rules), the task list "Tasks for next week: Stories 2.1–2.3" (tasks 2.1-T1 to T4 and the client call of 12 Nov), EXPERIENCE.md (P-09, P-10, sheets, State Patterns), DESIGN.md (bottom sheet, list row, banner-warning, danger button), PRD FR-11, FR-13.

**Agreed with the client on the call of 12 Nov** (as recorded in the task list; the call itself is not in the repo): Name and Email required, up to 3 phones and 3 Addresses, an On-site contact, and the duplicate phone warning, approved by both client contacts. This replaces earlier text: the PRD (Email optional), and `#1 Additional answers.md` and `epics.md` Story 2.1 (no On-site contact field).

In scope:
- the **New** and **Edit** form, a bottom sheet (a centred dialog from 1024 px): Name, Email, up to 3 phones, up to 3 addresses with labels, On-site contact, private notes with a counter from 900;
- the **read-only card** (P-10): tap-to-call phones and maps links on the addresses;
- the **duplicate-phone warning**;
- the **error states** of the form and of the card.

Not in scope: the Customers list and search (Story 2.2), **Archive customer** in the Edit sheet (Story 2.3: customers are never deleted, only archived, so there is no Delete customer anywhere), blocking duplicates and duplicate Emails, the buttons that start an Estimate, Invoice or Job from the card (FR-14, Epics 3 and 4), the Customer picker, history of documents on the card (OQ-38), importing phone contacts (out of scope in FR-11).

## 2. Data flow
**What the Customers tab opens.** The Customers list (P-09): the tab shows every customer A–Z, a search field "Name or phone" and a **New customer** button; a row opens the card (P-10) and **New customer** opens the form. This is Story 2.2. For 2.1 the tab needs a minimal entry (see section 5, risk 1): the heading "Customers" and the **New customer** button.

**Screens and moves.**
- **Card (P-10)**, a screen: header ‹ back + the customer's name + **Edit**. Back goes to the list.
- **New** (from **New customer**): the sheet "New customer" over the list. **Save** closes it, shows the toast "Saved." and opens the new card.
- **Edit** (from the card): the sheet "Edit customer" over the card, filled with the saved values. **Save** closes it, shows "Saved." and the card shows the new values.
- **Cancel**, or the sheet's close: closes the sheet. With unsaved changes it first asks "Discard changes?" with **Discard** (danger button, red border) and **Keep editing** (question 5). The scrim does not close a changed form.

**The form** (top to bottom; labels above the fields, 16 px minimum, 48 px targets):
1. **Name \*** (one field for first and last name, required, marked with a star; the star is hidden from screen readers and the input is `required`).
2. **Email \*** (required, marked with a star like Name; see question 1 for the empty text).
3. **Phone**: one row to start; **+ Add phone** adds a row up to 3 and disappears at 3. Every row after the first has **Remove**. A pasted `+1` is removed; the number is shown as `(555) 201-4417`.
4. **Address**: one block to start; **+ Add address** up to 3, then it disappears. A block is a multi-line field (2 lines, grows) and, right under it, the label as small pills in one row: **Home · Rental · Work · Other** (one is always selected, the first block starts on Home). The selected pill has a blue outline and a light blue fill; the others have a grey outline; **Other** has a dashed blue outline. **Other** opens a text field "Label" (up to 20 characters). Every block after the first has **Remove**.
5. **On-site contact** (a short hint under the title: "Whoever meets you there."): Name and Phone, both optional.
6. **Notes (only you see these)**: a multi-line field. A counter "912 / 1,000" appears under it from 900 characters and stays until the text is shorter.
7. Sticky footer of the sheet: **Cancel** (secondary) and **Save** (primary). The body scrolls; the footer does not. On a phone the sheet is at most 90% of the screen height, with the top corners rounded 16 px, a scrim of 45% ink (DESIGN.md).

**Field rules and texts** (from slide 6; texts are in `error-messages.ts` when built):

| Field | Rule | Error text |
|---|---|---|
| Name | required; up to 100; any letters (José is fine) | empty: "Add a customer name."; over 100: "Use up to 100 characters." |
| Email | required; looks like name@example.com | empty and wrong: "Enter an email like name@example.com." (the text for an empty Email is not agreed, so the wrong-Email text is used for now, as in 2.1-T2) |
| Phone | up to 3; exactly 10 digits; a leading +1 removed | "Enter 10 digits." |
| Address | up to 3; up to 250 characters, `#` allowed | over 250: "Use up to 250 characters." |
| Label **Other** | up to 20 characters; empty is not allowed when Other is chosen | empty: "Add a label."; over 20: "Use up to 20 characters." |
| On-site name | same as Name, optional | same as Name |
| On-site phone | same as Phone, one number, optional | "Enter 10 digits." |
| Notes | optional; up to 1,000 | "Use up to 1,000 characters." |

Errors show under the field in the danger colour with the word (never colour only), after the first **Save**, then follow the typing; focus goes to the first error. An empty phone, address, on-site or notes row is simply ignored. Phone fields open the numeric keypad.

**The duplicate-phone warning** (agreed with the client; the check is on **Save**, on the server, 2.1-T3). On create and edit the server compares every phone number, by digits, with the provider's other customers; a customer's own numbers never count. On a match nothing is saved and the sheet shows an amber `banner-warning` under the Phone section: "Ana Ruiz already has this phone number." with two buttons: **Open existing customer** and **Save anyway** (secondary, 48 px). **Save anyway** sends the form again with "save anyway" and saves. **Open existing customer** closes the sheet and opens that customer's card; what was typed is dropped (question 4). The warning is not an error: it is not red, it blocks nothing for good, and it disappears when a phone number is changed. The On-site contact's phone is not part of the check.

**The card (read-only).** On a 360 px phone, one column, content up to 640 px (DESIGN.md), blocks in this order:
1. **Name** in the header, large.
2. **Phone**: a row per number, each a tappable `tel:` link, 64 px high, with a phone icon and the number `(555) 201-4417`; the whole row is the target.
3. **Email**: plain text.
4. **Addresses**: a row per address: the label as small text (Home, Rental…), the address under it. The whole row is a link to the maps app (a Google Maps link, `https://www.google.com/maps/search/?api=1&query=…`, with the address URL-encoded, opens in a new tab with `noopener`). A small maps icon says it opens a map.
5. **On-site contact**: name, and the phone as a `tel:` link.
6. **Notes · only you see these**: plain text, line breaks kept.

A block with nothing in it is not shown (no empty "Email" heading). Everything from the form is shown as **plain text** (no HTML), and notes never leave this screen (FR-13, NFR-11).

**Error and loading states.**

| Where | State | What the user sees |
|---|---|---|
| Card | loading (over 300 ms) | skeleton: a title and four blocks |
| Card | couldn't load | "Couldn't load. Check your signal and try again." with **Try again** |
| Card | the customer no longer exists (opened from an old link) | "This customer no longer exists." with **Back to Customers** |
| Form | field errors | text under each field; focus on the first; the sheet scrolls to it |
| Form | network error or a server error on Save | danger banner at the top of the sheet: "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the sheet stays open |
| Form | changed on another device (conflict) | banner "This was changed on another device. Reload to see the latest." with **Reload**, which refills the form |
| Form | duplicate phone found on Save | amber banner under Phone: "Ana Ruiz already has this phone number." with **Open existing customer** and **Save anyway**; nothing is saved yet |
| Form | too many requests | banner with the code's text; the typed values stay |
| Form | saving | **Save** shows a spinner and is disabled; nothing else changes (no double submit) |

**Width.** Below 640 px the sheet is full width at the bottom. From 640 px it is 560 px wide and still at the bottom. From 1024 px it is a centred dialog 560 px wide (EXPERIENCE.md: "Sheets become centred dialogs"); the card stays a 640 px column next to the left rail.

**Accessibility.** The sheet is `role="dialog"` with `aria-modal`, labelled by its title; focus goes to Name when it opens and returns to **New customer** or **Edit** when it closes; Esc closes it (with the discard question when changed). Fields have labels, not placeholders; errors and the warning are linked with `aria-describedby`; the counter is `aria-live="polite"` only when it appears and when it reaches 1,000. Tap targets are at least 48 px, except the address label pills, which are 40 px high as in the deck and one radio group.

## 3. Alternatives
**1. Where the form lives.** *A (chosen): a bottom sheet, as the deck and the task say.* Pros: the list or the card stays visible behind it, the same pattern as the Visit sheet. Cons: a long form in a sheet scrolls inside the sheet. *B: a full screen:* simpler to scroll, but the deck draws a sheet, and the Customer picker (later) wants to return to the editor. *C: inline editing on the card:* fewer screens, but the card must be both a reading and an editing screen, which is harder for a user around 60.

**2. Address label.** *A (chosen): four small radio pills, the first block on Home.* Always one choice, so the label is never empty on the card. *B: a dropdown:* a tap more and the options hide. *C: free text:* no limit on values, so no common labels.

**3. Duplicate phone.** *A (chosen): a warning on Save with Open existing customer and Save anyway,* as the client accepted. Real life has shared home numbers, so the user decides. *B: a warning while typing:* needs a lookup per number and is not what was agreed. *C: block Save:* wrongly stops a second customer in the same house and is out of scope. *D: no check:* the same person gets saved twice.

**4. Maps link.** *A (chosen): a Google Maps link in a new tab:* works on iOS, Android and desktop with no setup. *B: `geo:` link:* only some Android phones. *C: Apple Maps on iPhone, Google elsewhere:* needs a platform check and two links.

**5. Email.** *A (chosen): required, with a star* (client call of 12 Nov, slide 5, OQ-3: email is the only way to send documents). *B: optional* (slide 6 and PRD FR-11, now out of date): a customer could be saved that no document can be sent to.

**6. Notes counter.** *A (chosen): shown from 900 as "n / 1,000", no hard stop in the field; an error text if it is over.* A paste is never cut silently. *B: `maxlength`:* a paste is cut without a word. *C: always shown:* noise on a field that is usually short.

## 4. Chosen approach and why
**1.A, 2.A, 3.A, 4.A, 5.A, 6.A.** The form is a sheet with simple rules a 60-year-old can follow: only Name is required, the rest is optional, errors are words under the field and nothing the user typed is lost on a failed Save. The card is a reading screen made for use on site: the phone and the address are one tap away. The duplicate warning helps without stopping work. Only the Cancel question and the texts marked as proposals stay assumptions until the BA/QA intern answers (section 7).

## 5. Risks and impact
1. **Entry before the list.** Story 2.2 (the list) is after 2.1. The route-carried tab (1.2-T7) means the Customers tab appears with its first screen. A list page saying "No customers yet." while customers exist would be wrong, so 2.1 should show only the heading and **New customer** and leave the empty sentence, the rows and the search to 2.2. Until 2.2 a saved card cannot be reopened from the tab (only straight after Save).
2. **Documents contradict each other.** Slide 6 and the PRD (FR-11) say Email is optional; `epics.md` and `#1 Additional answers.md` say there is no On-site contact. The client call of 12 Nov (task list) and slide 5 say Email is required and the On-site contact exists. The design follows the call; `epics.md`, the PRD and slide 6 need the same update so QA does not test the old rules.
3. **Duplicate check is on Save.** The server compares digits with the provider's other customers (2.1-T3), so there is no lookup while typing; a form with a duplicate takes two taps (Save, then Save anyway). The server must know "save anyway" and which customer matched. **Open existing customer** drops typed data on a new customer.
4. **Sheet on small phones.** With the keyboard open the sheet body is short; the focused field must scroll into view and the footer must stay visible (checked at 360 px and at 200% zoom).
5. **Maps and tel links** open apps outside ours; on desktop `tel:` may do nothing. Accepted: the number is still visible text.
6. **Shared components.** There is no sheet or dialog component in `shared/ui` yet; building one (focus trap, scrim, Esc) is a part of the implementation and will be reused by the Visit sheet, the Send confirmation and the archive confirm (2.3).
7. **Texts are new** and not yet approved; the name, email and phone texts come from the deck and 2.1-T2, the others are proposals (section 7).
8. **Privacy.** Notes are only for the provider: they must never go into a document, email or Customer link (FR-13); the card shows them as plain text.

**Verification of the design:** every field of slides 5 and 6 appears with its rule and its text; every state in the State Patterns row of P-10 is covered; checked on paper at 360, 768 and 1440 px; contrast uses the DESIGN.md tokens only (warning amber `#8A5A00` on `#FFF4D6`, danger as in the profile screen).

## 6. Technologies
Nothing new for the design. The implementation (2.1-T3, T4) uses the existing stack: Angular 22 Signal Forms, the shared field-error, banner, toast, icon and skeleton components, and a new sheet component.

## 7. Questions for the BA/QA intern
1. **Empty Email.** Email is required, but the text for an empty one is not agreed. The note uses the wrong-Email text "Enter an email like name@example.com." for now. Is "Add an email." better?
2. **Duplicate phone text.** Is "Ana Ruiz already has this phone number." fine?
3. **Same number twice on one card.** The server rule ignores a customer's own numbers. Should the form say anything, or is it allowed?
4. **Open existing customer** drops what was typed on a new customer. Is that fine, or should it ask first?
5. **Cancel with changes.** Ask "Discard changes?" (assumed) or close without asking? The Company profile screen has no such dialog.
6. **Address label.** Is it right that the first address starts on Home and a label is always set? The PRD says the label is optional.
7. **Maps.** Is a Google Maps link right for the client (US providers, mostly phones)?
8. **Email on the card:** plain text (assumed) or a `mailto:` link?
9. **Entry before 2.2:** is a Customers tab with only **New customer** acceptable for the demo, or should 2.2's list go first?

## 8. Estimate
About **1.5 hours**: reading the deck and the discovery documents 0.25 h; the form, card and state descriptions 0.75 h; alternatives, risks and questions 0.5 h. The four mockups add about 1 h.
