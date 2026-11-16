# Design Note: 2.1-T1. Design the Customer form and card (P-10)
**Task:** 2.1-T1 Design the Customer form and card (P-10) (parent: Story 2.1; blocks 2.1-T3 and 2.1-T4)  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-16

## 1. What this touches
**Design only.** No client or server code, API or database was changed; the result is this note and four mockups in `customer-card/` (canvas in `project/`, PNGs in `mockups/`): `customer_form_filled_360.png` (the form with 2 phones, 3 addresses, On-site contact, counter at 912; New is the same form empty), `customer_form_errors_360.png`, `customer_form_duplicate_360.png`, `customer_card_360.png`. Building it is 2.1-T2 to T4.

In scope: the New and Edit form (a bottom sheet), the read-only card with tap-to-call and maps links, the duplicate-phone warning, the error states. Not in scope: the list and search (2.2), Archive in the Edit sheet (2.3; customers are never deleted), starting an Estimate or Invoice from the card, the Customer picker.

Sources: the deck "Next Week: Customers" (slides 5 and 6), the task list for Stories 2.1–2.3, EXPERIENCE.md, DESIGN.md, PRD FR-11 and FR-13. **Agreed with the client on 12 Nov** (as written in the task list; the call is not in the repo): Name and Email required, up to 3 phones and 3 addresses, an On-site contact, the duplicate-phone warning. This replaces the PRD (Email optional) and `epics.md` / `#1 Additional answers.md` (no On-site contact).

## 2. Data flow
**The Customers tab** opens the list (2.2): A–Z, search by name or phone, **New customer**; a row opens the card. Until 2.2, the tab shows only the heading and **New customer**.

**Moves.** **New customer** opens the sheet "New customer"; **Save** closes it, shows "Saved." and opens the card. On the card, **Edit** opens "Edit customer" filled in; **Save** closes it and updates the card. **Cancel** closes the sheet; with unsaved changes it asks "Discard changes?" (**Discard**, **Keep editing**), and the scrim does not close a changed form.

**The form** (sheet up to 90% of the screen, scrolling body, sticky footer **Cancel** / **Save**; centred 560 px dialog from 1024 px):
1. **Name \*** and **Email \*** (required).
2. **Phone**: up to 3 rows, **+ Add phone**, **Remove** on extra rows; numeric keypad; a pasted +1 is removed.
3. **Address**: up to 3 blocks, **+ Add address**, **Remove** on extra blocks. Under each address, label pills in one row: **Home · Rental · Work · Other** (one always selected, the first on Home; selected is blue with a light fill, **Other** has a dashed outline and opens a "Label" field up to 20 characters).
4. **On-site contact** ("Whoever meets you there."): Name and Phone, optional.
5. **Notes (only you see these)**, with a counter "912 / 1,000" from 900 characters.

**Rules and texts:** Name up to 100: "Add a customer name."; Email valid: "Enter an email like name@example.com." (also used for an empty Email, the text is not agreed); Phone exactly 10 digits: "Enter 10 digits." (also On-site phone); Address up to 250, `#` allowed; Other label required, up to 20: "Add a label."; Notes up to 1,000: "Use up to 1,000 characters." Errors appear under the field after the first Save and then follow the typing; focus goes to the first error. Empty optional rows are ignored.

**Duplicate phone.** On Save the server compares every phone, by digits, with the provider's other customers (a customer's own numbers never count; the On-site phone is not checked). On a match nothing is saved and an amber banner under Phone says "Ana Ruiz already has this phone number." with **Open existing customer** and **Save anyway**. It is a warning, not an error, and it goes away when a phone is changed.

**The card** (one column, up to 640 px): name and **Edit** in the header, then Phone rows (each a `tel:` link, 64 px), Addresses (label above; the whole row is a Google Maps link in a new tab, `noopener`), Email (plain text), On-site contact (name, phone link), Notes (a lock icon and "only you see these"). Empty blocks are hidden; everything is plain text and notes never leave this screen (FR-13).

**States.** Card: skeleton after 300 ms; "Couldn't load. Check your signal and try again." with **Try again**; "This customer no longer exists." with **Back to Customers**. Form: field errors; danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; conflict banner "This was changed on another device. Reload to see the latest." with **Reload**; **Save** is disabled with a spinner while saving. The sheet is a labelled `role="dialog"`; focus goes to Name and returns to the opener; Esc closes it; targets are 48 px (the label pills are 40 px, as in the deck).

## 3. Alternatives
1. **Form:** *a bottom sheet (chosen)*, as the deck draws; a full screen scrolls more easily but breaks the later Customer picker; inline editing on the card mixes reading and editing.
2. **Address label:** *small radio pills (chosen)*, always one choice; a dropdown hides the options; free text gives no common labels.
3. **Duplicate phone:** *a warning on Save with Open existing / Save anyway (chosen)*, as the client accepted; a warning while typing needs a lookup per number; blocking stops people sharing a home number; no check saves the same person twice.
4. **Email:** *required (chosen)*, since it is the only way to send documents; optional (slide 6, PRD) would allow a customer no document can reach.
5. **Maps link:** *Google Maps in a new tab (chosen)*, works everywhere; `geo:` works on some Android phones only.

## 4. Chosen approach and why
A sheet with simple rules for a user around 60: only Name and Email are required, errors are words under the field, nothing typed is lost on a failed Save. The card is built for use on site: phone and address are one tap away. The duplicate warning helps without stopping work.

## 5. Risks and impact
1. **Tab before the list.** A saved card cannot be reopened from the tab until 2.2; the empty sentence "No customers yet." would be wrong while customers exist, so 2.1 shows only the heading and **New customer**.
2. **Documents contradict each other.** `epics.md`, the PRD and slide 6 still say Email optional and no On-site contact; they need the same update so QA does not test the old rules.
3. **Duplicate check is on Save:** two taps for a duplicate; the server must accept "save anyway" and return the matching customer. **Open existing customer** drops what was typed.
4. **No sheet component** exists in `shared/ui`; building one (focus trap, scrim, Esc) is part of the work and is reused later (archive confirm). With the keyboard open the footer must stay visible (check at 360 px and 200% zoom).
5. **Texts** other than the deck's and 2.1-T2's are proposals. Email text is not agreed.

## 6. Technologies
Nothing new for the design. The build (2.1-T3, T4) uses Angular 22 Signal Forms and the shared field-error, banner, toast, icon and skeleton components, plus a new sheet.

## 7. Questions for the BA/QA intern
1. Empty Email: keep "Enter an email like name@example.com." or use "Add an email."?
2. Is "Ana Ruiz already has this phone number." fine, and should **Open existing customer** ask before dropping what was typed?
3. Same number twice on one card: allowed, or an error?
4. Cancel with changes: ask "Discard changes?" (assumed) or close without asking?
5. Address label: the first address on Home and always set (the PRD says optional), fine?
6. Maps: Google Maps right for the client? Email on the card: plain text or `mailto:`?
7. Is a Customers tab with only **New customer** acceptable for the demo, or should 2.2's list go first?

## 8. Estimate
About **1 hour** with AI assistance: reading the deck and discovery documents 0.15 h; the note 0.4 h; the four mockups 0.45 h.
