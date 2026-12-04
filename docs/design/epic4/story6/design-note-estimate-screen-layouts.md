# Design Note: 4.6-T2. Estimate screen with Generate link and Copy link (layouts)
**Task:** [4.6-T2 Estimate screen with Generate link and Copy link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/409) (Story 4.6: "Estimate screen and the link", #249)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-04

## 1. What this touches
**Design only**, step 1 of 3 of the card (layouts, then failing tests, then the build). Nine whole-screen 360 px layouts of the Estimate screen, redrawn from the BA's mockups `Story4.6_Mockups_2026.12.01` (screens 1–6), for every state in the card's list. New artboards go to `docs/design/epic4/story6/estimate-screen/project/`, copied from the 4.3-T2 artboard `estimate_tax_line` (the sheet, the totals block), 4.4-T2's `estimate_draft_screen` (the header with Edit, the read-only rows, the tab bar), the 4.2-T2 toast and the 200% tab bar of 3.8-T2's `home_large_text`; those files stay as they are. PNGs go to `layouts/estimate-screen/`. No code or API changes.

Sources read: the card, the mockups, the 4.1-T2 and 4.3-T2 layouts and notes, the built screen (`features/estimates/estimate-page`, `estimate-sheet`, `estimate-line`), 4.6-T1's note (`link`, `linkExpiresAt`, `approvedOn`, `customerComment`, the 7 days), the 4.2-T2 toast, the 3.5-T2c chips, DESIGN.md and EXPERIENCE.md on `origin/main`, and 4.4-T2 (Andriy's PRs #427 and #428, read with `git show`: its note `design-note-edit-and-delete-on-the-estimate-screen-and-form.md`, the artboards and PNGs in `layouts/estimate-edit/`, the code).

**What 4.4-T2 already sets on this screen** (followed here): **Edit** on the right of the header for a Pending Estimate only, one header row ("‹ Job", "Estimate E-0001" centred, Edit); **Delete** is not on the Estimate screen: it sits in the edit form above Cancel and Save, with the shared "Delete this estimate?" dialog (Keep estimate first); the tab bar with Jobs active; the read-only rows with blue S and M badges, "$65.00 × 1" and the Taxable chip on the right of the price line; the word "Pending" for `Draft` in `estimate-statuses.ts`; the return target in the router state (`shared/history/return-target.ts`), which "‹ Estimates" will use.

**Not in scope** (the card): the Customer's page and "This link has expired." (4.7), Approve and Reject (4.8, 4.9), Revise itself (4.11, a stub), the Estimates list (4.13), the status timeline and the "More actions" sheet of EXPERIENCE.md P-14.

## 2. Data flow
1. The screen reads `GET /api/estimates/{id}`: the sheet's data as now, plus `status`, `link`, `linkExpiresAt`, `approvedOn`, `customerComment` (4.6-T1).
2. The back link comes from the router state (4.4-T2's return target): "‹ Job" from the Job, "‹ Estimates" from the list.
3. The footer is picked from the status and the link:
   - **Pending, `link` null** (never generated, expired after 7 days, or after Cancel and Move to Active) → **Generate link**;
   - **Pending, `link` set** → "The link works until MM/DD/YYYY." (`linkExpiresAt` in US format) and **Copy link**;
   - **Rejected** → **Revise** (opens 4.11, a stub);
   - **Approved, Canceled** → no footer.
4. **Generate link** → `POST /api/estimates/{id}/link` → the whole Estimate comes back, the screen shows the "works until" line and Copy link.
5. **Copy link** → the Clipboard API writes `link` → the toast "Link copied." for 6 s. Refused → no toast; the hint and the link in a read-only field appear, and stay until the screen is left. Nothing is sent to the Customer.

Sample data (made up, as 4.3-T2): "Green Lawn Care" (GL), Job "Spring cleanup, mulch beds and weekly mowing", items Lawn mowing and edging (S, $65.00 × 1, Not taxable), Hedge trimming (S, $120.00 × 1, Not taxable), Mulch, 2 cubic yards (M, $90.00 × 1, Taxable): Subtotal $275.00, Sales tax (8.25%) $7.43, Total $282.43. The Customer is a person this time, "Dana Pryor", 418 Cedar Lane, Springfield, IL 62704, (555) 013-4472, so the comment reads "Dana asked:" / "“Can you do $250?”". Dates as the card: Created 11/20/2026, the link works until 11/27/2026, Approved on 11/21/2026. Link: `https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA` (the 4.6-T1 shape, 22 characters).

## 3. Alternatives

### A. The header with "‹ Estimates"
Measured in Chrome: "Estimate E-0001" at 22 px bold is 166 px. With "‹ Job" (about 70 px) and Edit the centred title has about 216 px; with "‹ Estimates" (about 120 px) it has about 120 px.
#### Option A: one row while it fits, two rows when not ("‹ Estimates" and Edit above, the title under it on the left)
- **Pros:**
  - The shared rule of 4.1-T2 and 4.3-T2: the header stacks whenever the worded back and the title don't fit; nothing is cut.
- **Cons:**
  - From the list the header is 48 px taller.
#### Option B: one row always, a smaller title (as the mockups, about 17 px)
- **Cons:**
  - A smaller title than every other screen, and it still wraps at 200% text.

### B. The bottom of the screen
#### Option A: the tab bar with Jobs active, and the sticky footer above it
- **Pros:**
  - DESIGN.md: the sticky action bar sits above the tab bar on phones (the thumb zone rule, the 360–599 px row); the built 4.1-T2 screen and 4.4-T2's layouts keep the tab bar; the shell already sticks the action bar above it (`--sticky-action-bar-offset`).
- **Cons:**
  - Two bars take about 145 px of an 800 px screen at normal text, about 500 px at 200% text (measured); the mockups leave the tab bar out.
#### Option B: as the mockups, no tab bar
- **Cons:**
  - A screen one level down in Jobs would lose the app's navigation, unlike the Job screen and 4.4-T2's Estimate screen; it would need `data.fullScreen` like a form.

### C. The link when the clipboard is refused
#### Option A: only after a failed copy, the hint "Press and hold the link to copy it." and the whole link in a read-only field, wrapped
- **Pros:**
  - The BA's answer of 4 Dec; the whole link stays readable at 360 px (about 48 characters do not fit on one line).
- **Cons:**
  - The footer grows by about 110 px.
#### Option B: always show the link
- **Cons:**
  - A long URL the Provider doesn't need while Copy link works; refused by the BA.

## 4. Chosen approach and why
1. **The page (the card, the mockups).** Under the header, on the grey background: the **status chip** on the left (DESIGN.md "Status chip", the 3.5-T2c look: 16 px semibold, pill; 4.4-T2 draws it inside the sheet's top edge, here it moves just above the sheet), then on a Rejected Estimate the **quoted comment**, then the **shared sheet** as 4.3-T2 draws it: the company block, the divider, "Estimate E-0001" (22 px bold, **no chip next to it** any more), "Created 11/20/2026", the Job title in bold, the For card, "Items" and the rows, the totals block. Everything inside the white sheet is what the Customer sees (4.7 uses the same block); the chip, the comment and the footer sit outside it, on the Provider's screen only. **Reason:** the card's build (one shared component; the Provider's screen adds the label above and the footer below).
   - **Rows:** 4.4-T2's read-only row as it is: blue S and M badges, the name, **"$65.00 × 1"** with the Taxable chip on the right of that line (the mockups).
2. **The header (A: Option A), as 4.4-T2.** "‹ Job" (or "‹ Estimates") on the left, "Estimate E-0001" (22 px bold) centred, **Edit** (blue text, 18 px semibold, 48 px target) on the right only for a Pending Estimate (the card, mockups 1–3, 4.4-T2). No Edit on Approved, Rejected, Canceled. No Delete on this screen (4.4-T2: in the edit form). From the list the header has two rows (A). No bell.
3. **The footer (B: Option A),** white, sticky above the tab bar on every screen (Jobs active; **More** active when opened from the Estimates list, which lives in More → Work, EXPERIENCE.md P-17 and P-18; the developer, 4 Dec), the top border and shadow of the form's footer, 16 px padding:
   - **Generate link:** one filled blue button, full width, 56 px.
   - **Link ready:** the line "The link works until 11/27/2026." (16 px grey, centred) with a 20 px link icon before it, then **Copy link** (filled blue, full width, 56 px) with a 24 px copy icon before the word (as mockup 2).
   - **Link copied:** the 4.2-T2 toast (white card, shadow, 24 px green circle with a white check, "Link copied." 18 px bold), 16 px above the footer, the column width, for 6 s (mockup 3).
   - **Copy failed (C: Option A):** above the "works until" line, the hint "Press and hold the link to copy it." (16 px) and the link in a read-only field (the input look of DESIGN.md, white, 1 px border, 18 px, wrapped, nothing cut). Copy link stays, so another try is possible. No toast.
   - **Revise:** one filled blue button, full width (mockup 5).
   - **Approved, Canceled:** no footer, only the tab bar (mockups 4, 6).
   - **Expired after 7 days, or back to Pending after Move to Active:** looks exactly like screen 1, Generate link, with no extra text (the card and the acceptance criteria; the developer, 4 Dec; 4.6-T1: `link` null until Generate).
4. **Approved, Rejected, Canceled.**
   - **Approved:** a row under Total inside the totals block: "Approved on" on the left and "11/21/2026" on the right, both green (`success` #1E7A3C, the date bold), as mockup 4; the green Approved chip on top.
   - **Rejected:** the amber Rejected chip; under it the quoted comment (DESIGN.md "Quoted comment": amber tint, 4 px amber left edge, radius 10): "Dana asked:" (label, 16 px semibold) and "“Can you do $250?”" (18 px), the words as plain text; then the sheet; Revise at the bottom.
   - **Canceled:** the red Canceled chip (the BA, 4 Dec: red, as mockup 6 and DESIGN.md), nothing else.
5. **200% text** (`estimate_large_text`): the link-ready screen, every size doubled: the header in two rows ("‹ Job" and Edit above, the title under it), the rows and totals as 4.3-T2's 200% artboard (Total and its amount on two rows), the footer with the "works until" line wrapping and Copy link 2 × 56 px, sticky above the 200% tab bar of `home_large_text` (3.8-T2); the PNG taller than 800 px. The check (measured in Chrome): the footer (271 px) and the tab bar (230 px) take about 500 px of an 800 px screen, so about 300 px are left for the page, which scrolls under them; Copy link stays whole and reachable.
6. **Screens and export:** nine artboards, PNGs with headless Chrome at 360 px wide, scale 1, 800 px high unless the content is taller: `estimate_pending_no_link_360`, `estimate_link_ready_360`, `estimate_link_copied_360`, `estimate_copy_failed_360`, `estimate_approved_360`, `estimate_rejected_360`, `estimate_canceled_360`, `estimate_from_list_360` (the link-ready screen from the list, More active), `estimate_large_text_360`.
7. **Differences, with the choice:**
   - **Chip words (the card's Open 1, registry `shared/estimates/estimate-statuses.ts`):** "Draft" and "Not approved" → **"Pending"** and **"Rejected"** (the BA, 4 Dec: Draft was renamed to Pending everywhere; Rejected, not Not approved). 4.4-T2 (PR #428) already changes "Draft" to "Pending"; "Not approved" is still there, so the 4.6-T2 build changes it to "Rejected" (one word, and the tests that read it). The API names (`Draft`, `NotApproved`) stay.
   - **Chip place (4.4-T2):** inside the sheet, above the company block → just above the sheet, outside it (the card's build: the Provider's screen adds the label above the shared component, and the Customer's page of 4.7 uses the component without it).
   - **Tab bar (mockups 1–6: none):** kept, with the footer above it (B; the developer, 4 Dec: DESIGN.md's thumb zone rule and 360–599 px row, the built 4.1-T2 screen, 4.4-T2).
   - **Canceled colour (the card's Open 1):** red, as mockup 6 and DESIGN.md (the BA, 4 Dec).
   - **Clipboard refused (the card's Open 2):** the field only after a failed copy, with the hint above it (the BA, 4 Dec).
   - **The name in the comment (the card's Open 3, its "Linda Brown asked:"):** the first name only, "Dana asked:" (the BA, 4 Dec; mockup 5 and EXPERIENCE.md agree).
   - **Layout names (the card):** `estimate_draft_no_link`, `estimate_not_approved` → `estimate_pending_no_link`, `estimate_rejected`, after the new words.
   - **The built 4.1-T2 screen:** "Estimate" as the title, the chip next to the number inside the sheet → "Estimate E-0001" as the title (the card, 4.4-T2), the chip above the sheet.
   - **Rows (built, 4.2-T3):** the unit price alone, yellow S badge, the chip under the price → 4.4-T2's read-only row: "$65.00 × 1", blue badges, the chip on the right (the mockups).
   - **The sheet (mockups):** no white card, the monogram left of the business name with one line "phone · address", no "Items" heading → the built sheet of 4.1-T2 and 4.3-T2 as it is (white card, monogram above, each phone and the address on its own line, "Items"); the card asks for the same page the Customer sees, not a new look.
   - **Header from the list (mockups draw only "‹ Job"):** two rows (A).
   - **Toast (DESIGN.md: dark, text only):** the 4.2-T2 white card with the green check (the card's build, mockup 3).
   - **EXPERIENCE.md P-14:** "Copy" → **Copy link** (the card, the mockups); the status timeline, "More actions" and the Version view → not drawn (not in the card).
   - **"Approved on" and the comment:** 4.6-T1 returns `approvedOn` and `customerComment` always null until 4.8 and 4.9; the layouts draw the values the screen will show then.

## 5. Risks and impact
1. **One shared sheet for 4.7:** the chip leaves the sheet's number row, so the Customer's page gets no Provider-only element; the form (4.1-T2) also uses the sheet, and must keep "Number and date after Save".
2. **Rename of the chip words and the chip's place:** "Pending" comes with 4.4-T2; "Rejected" changes every screen that shows that chip. Moving the chip out of the sheet touches 4.4-T2's sheet code and its tests, so the 4.6-T2 build goes on top of 4.4-T2 once it is merged.
3. **Clipboard:** the Clipboard API needs a secure context and a user tap; on some in-app browsers it is refused, so the field must be there and tested.
4. **A stale screen:** the link can expire while the screen is open; Copy link then copies a link that no longer works. The "works until" date says when; reading again on return to the screen is for the build.
5. **Height at 200% text:** the two-row header, the footer and the tab bar leave about 300 px of an 800 px screen for the page (measured: footer 271 px, tab bar 230 px); it scrolls, nothing is cut.
6. **Data isolation:** nothing new; the screen shows the signed-in Provider's own Estimate, 4.6-T1 returns 404 for another's.

## 6. Technologies
- Plain HTML artboards, 360 px wide, the system font stack from DESIGN.md, as in 4.1-T2, 4.2-T2 and 4.3-T2.
- Google Chrome headless (`--window-size=360,<h> --force-device-scale-factor=1`) for the PNG export.

## 7. Questions for the BA/QA intern
The card's three open questions were answered on 4 Dec 2026 (section 4, item 7). Open (the developer has asked the BA, 4 Dec):
- **Requirements:** the Customer has one Name field. "First name only" is its first word ("Dana Pryor" → "Dana"); for a business, "Maple Grove Townhomes" would give "Maple asked:". Show the whole name when it isn't a person's, or always the first word? Until the answer the layouts draw a person's name, "Dana asked:".

## 8. Estimate
35 min.

Compared with 4.1-T2 layouts (9 screens from copies, 35 min with both stops) and 4.3-T2 (6 screens, estimated 40 min, actual about 15 min); earlier layout tasks of 6–9 screens took 20–35 min. Nine screens, all one sheet copied from 4.3-T2, with the footer in five forms and the two-row header.

- design note – 15 min;
- the base artboard, the chip, the footer and its five states – 10 min;
- Approved, Rejected, Canceled, from the list, 200% text – 5 min;
- PNG export and review – 5 min.

## 9. Progress
### 4.6-T2, step 1 (layouts)
- **2026-12-04, done** as in section 4, on `task/estimate-screen-layouts-#409` (from `feature/4.6-estimate-screen-and-the-link`): this note (`ebde7f38`), nine HTML artboards in `docs/design/epic4/story6/estimate-screen/project/` (the sheet from 4.3-T2's `estimate_tax_line`, the header with Edit, the read-only rows and the tab bar from 4.4-T2's `estimate_draft_screen`, the toast from 4.2-T2, the 200% tab bar from 3.8-T2's `home_large_text`; their files unchanged) and the PNGs in `layouts/estimate-screen/` (`83cec921`): `estimate_pending_no_link` 360×1254, `estimate_link_ready` and `estimate_link_copied` 360×1286, `estimate_copy_failed` 360×1397, `estimate_approved` 360×1219, `estimate_rejected` 360×1341, `estimate_canceled` 360×1173, `estimate_from_list` 360×1319, `estimate_large_text` 360×3969. Every screen is taller than 800 px, so each PNG shows the whole screen with the footer and the tab bar at the end.
- **Changed at the note's review:** 4.4-T2 read from PRs #427 and #428 (Edit in the header, Delete in the form, its rows, "Pending" already in the registry); the tab bar kept under the footer; an expired link looks like screen 1, no extra text.
- **Changed at the PNG review:** `estimate_large_text` has Jobs active (the copied Home bar had Home); `estimate_from_list` has **More** active, as the Estimates list lives in More → Work (EXPERIENCE.md P-17, P-18).
- **Added while drawing:** at 200% text the rows stack (the badge on top, the text under it, as 4.2-T2), "E-0001" and the phone numbers don't break (a break only after "(555)"), so no word is cut; the hint and the link field sit above the "works until" line.
- **Measured at 200% text:** header 126 px, footer 271 px, tab bar 230 px; the note's first figure of about 420 px for the footer and the tab bar was low.
- **Known, out of scope:** at 200% the shared tab bar breaks its labels mid-word ("Ho me", "Cus to mer s"), the same as the approved `home_large_text` of 3.8-T2; it is the shared tab bar, not this screen.
- **Left for steps 2 and 3:** the tests and the build to these layouts and to section 4: the chip moved out of 4.4-T2's sheet, "Not approved" → "Rejected" in the registry, the footer by status and link, the Clipboard API with the field on refusal, the active tab by origin. **Open:** the BA question in section 7 (the name of a business Customer).
- **Export:** Chrome headless at 360 px wide, scale 1, the height from the artboard's `data-h`.
- **Actual:** the layouts took about 35 min by the clock (19:04–19:37), with both PNG reviews; the note and its review came before that, and their start time wasn't recorded. The estimate was 35 min for everything.
