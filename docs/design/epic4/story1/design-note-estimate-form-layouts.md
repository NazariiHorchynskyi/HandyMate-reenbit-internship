# Design Note: 4.1-T2. Estimate form: layouts
**Task:** [4.1-T2 Estimate form from the Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/345) (Story 4.1: "Estimate form from a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
**Design only**, step 1 of 3 of the card (layouts, then failing tests, then the build). Whole-screen 360 px layouts of the Estimate part on the Job screen, the new Estimate form and the saved, read-only Estimate screen. The BA's mockups (`Story4.1_Mockups_2026.12.01`) are not in the repository yet, so the layouts are drawn from the card, Story 4.1, EXPERIENCE.md (P-11), DESIGN.md and Andriy's contract (4.1-T1). Nine PNGs in `layouts/estimate-form/`: `job_no_estimate`, `job_with_estimate`, `estimate_new_empty`, `estimate_new_with_items`, `estimate_discard`, `estimate_save_error`, `estimate_saved`, `estimate_long_text`, `estimate_large_text`. Sources: plain HTML artboards in `docs/design/epic4/story1/estimate-form/project/`, copied from the Job screen artboard of 3.8-T2 and the Edit job artboard of 3.6; their files stay as they are. No code or API changes.

**Not in scope** (the card): the Item picker and the Line item editor (4.2), the tax control and totals (4.3), Generate link (4.4), Edit, Preview, More → Estimates and the Choose job button, the ≥ 1024 px layout.

## 2. Data flow
1. The Job screen gets `GET /api/jobs/{id}`; `estimate` is `null` → "No estimate yet." and Add estimate; otherwise `{ number, status, createdOn, subtotal }` → the Estimate row.
2. Add estimate opens the form on a full-screen route over the Job. The Job is the form's input: the Job title and the For card (Customer's name, the Job's address, the first phone) come from it; the company block comes from the Company profile (logo link or initials, business name, phones, address).
3. Line items (stubbed until 4.2) give the Subtotal; Tax is $0.00 and Total equals Subtotal until 4.3. Save is active only with at least one Line item.
4. Save sends `POST /api/jobs/{jobId}/estimates` with the items; the `201` answer (`number`, `createdOn`, `status` Draft) opens the read-only Estimate screen. A failure keeps what was typed and shows the banner.

Sample data (made up): business "Green Lawn Care" (no logo, initials "GL"; one state with a logo), phones (555) 014-2290 and (555) 014-7731, 77 Birch Road, Springfield, IL 62704; Customer "Maple Grove Townhomes", 418 Cedar Lane, Springfield, IL 62704, (555) 013-4472; Job "Spring cleanup, mulch beds and weekly mowing"; items Lawn mowing and edging (S, $65.00, Not taxable), Hedge trimming (S, $120.00, Not taxable), Mulch, 2 cubic yards (M, $90.00, Taxable): Subtotal $275.00.

## 3. Alternatives

### A. The header of the saved Estimate screen
#### Option A: the title "Estimate" in the header; "Estimate E-0001", Draft and "Created 12/01/2026" in the form's own heading block
- **Pros:**
  - The same shape as the Job screen ("Job" in the header, the title, Created and the chip in the card); the number sits where "Number and date after Save" was, so the form and the saved screen line up.
- **Cons:**
  - "Estimate" shows twice.
#### Option B: "Estimate E-0001" as the header title
- **Cons:**
  - At 22 px with "‹ Job" and a centred title it leaves about 160 px, so it wraps at once and at 200% text.

### B. The printed-form look
#### Option A: one white sheet on the grey background holding every block (company, number, Job title, For, items, totals)
- **Pros:**
  - Reads as a paper document; the same sheet is reused by the Estimate screen and the Customer's page (4.5); the grey totals panel of DESIGN.md stands out on white.
- **Cons:**
  - 16 px less width inside the sheet.
#### Option B: separate cards on grey, as the Job screen
- **Cons:**
  - Looks like another Job screen, not a document; the grey totals panel disappears into the grey background.

### C. The Estimate part with no Estimate
#### Option A: the heading "Estimate", the grey line "No estimate yet." and the blue text button Add estimate, as Visits and Add visit
- **Pros:**
  - The same look as the part above it; EXPERIENCE.md puts Add estimate under "No estimate yet." inside the part.
#### Option B: a filled blue button
- **Cons:**
  - A second main action on the Job screen, which has no main action (EXPERIENCE.md, BA decision 24 Nov 2026).

## 4. Chosen approach and why
1. **The Estimate part (C: Option A),** after Visits, heading "Estimate" (16 px semibold grey, as "Visits"). With an Estimate: one white row as the Visit row (radius 16, at least 72 px): "Estimate E-0001" (18 px bold) and "Created 12/01/2026" (16 px grey) on the left; the Subtotal "$275.00" (18 px semibold) above the Draft chip (neutral) on the right; then ›. The whole row opens the Estimate screen. Add estimate is gone when there is an Estimate (one per Job). Header "‹ Jobs", "Job" centred, **…**, as after 3.8-T2. **Reason:** the card; the row shape of DESIGN.md (amount and chip on the right, › for "opens").
2. **The form,** a full screen with no tab bar (the card): header "‹ Job", the title "New estimate" centred; Cancel (white, blue border) and Save (filled blue) fixed at the bottom, as Edit job. **B: Option A**, one white sheet, top to bottom: the company block (48 px initials monogram on light blue, or the logo up to 56 px tall; the business name 22 px bold; each phone and the address in 16 px grey, as the DESIGN.md Document header), a divider, "Number and date after Save" (16 px grey), the Job title (18 px bold, wraps), the For card ("For" in 16 px semibold grey; the Customer's name 18 px bold, the address and the phone 18 px, on a light grey panel with no border, no chevron and no input look, so it doesn't read as editable), the heading "Items", two empty grey rows (72 px, `#E9ECF0`, radius 16) when there are none, Add item (filled blue, full width, 56 px), the grey totals panel (Subtotal and Tax $0.00 in 18 px, Total in 24 px bold, amounts right-aligned). Save inactive: grey fill and grey text. **The title row** is the Job title row; Choose job will go at its right end (or under the title at large text) above the For card; not drawn. **Reason:** the card; DESIGN.md Document header and Totals block.
3. **The Line item row** (look only; built in 4.2): the My Items row without ⋮: round S / M badge, the name in bold, the price under it and the Taxable or Not taxable chip on the right of the price; quantity 1 is not shown (where quantity and the line amount go is open, OQ-62). **Reason:** Story 4.1 and DESIGN.md "Line item row".
4. **The saved Estimate screen (A: Option A):** header "‹ Job" and "Estimate" centred, the tab bar with Jobs active, no Cancel or Save; the same sheet with "Estimate E-0001" (22 px bold) and the Draft chip on one line, "Created 12/01/2026" under it; no empty rows and no Add item. Nothing is sent to the Customer. **Reason:** the card; the Job screen's pattern.
5. **Dialog and banner:** the shared "Discard changes?" of 2.4-T7 as drawn in New job: "Your changes will be lost.", **Keep editing** (filled blue) first, **Discard** (white, red border) under it, over a scrim, the card's proposal. The danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with Try again at the top of the scrolling area, above the sheet; the values stay. **Reason:** the card follows the shared dialog; the banner as on New job.
6. **Long and large text:** `estimate_long_text`: the 30-character "Green Valley Lawn & Garden Pro", a long Job title and a long item name; everything wraps, nothing is cut. `estimate_large_text`: the form with items at 200% (every size doubled); the PNG is taller than 800 px and scrolls; the footer stays fixed.
7. **Differences, with the choice:**
   - **Full screen or sheet:** EXPERIENCE.md P-11 and Bottom sheet say a bottom sheet (BA decision, 25 Nov 2026); the card says a full screen, never a sheet → full screen (the card, the newer source).
   - **Saving:** Story 4.1 and EXPERIENCE.md have autosave with "Saving…" and "Saved" in the header; the card has Cancel and Save and "Discard changes?" → the card.
   - **Estimate row on the Job screen:** Story 4.2 and EXPERIENCE.md say "Issued MM/DD/YYYY" and the total; the card says the date and the Subtotal, the contract has `createdOn` and `subtotal` → "Created 12/01/2026" (as the saved screen, the card) and the subtotal, which equals the Total until 4.3. Whether it shows the Total after 4.3 is for 4.3.
   - **Document header:** DESIGN.md has "Issued 10/27/2026" under the number and "For Linda Moore" as a line; the card has "Number and date after Save", a For card and "Created" → the card. DESIGN.md's Customer email is dropped (MVP: name, address, phone).
   - **Story numbers:** the card puts the picker and Line item rows in 4.2 and the tax in 4.3; in `epics.md` the picker and rows are part of Story 4.1 and 4.2 is "One Estimate per Job" → the card's scope.
   - **Saved screen:** the story calls it "Story 4.6", but 4.6 is "Customer approves or rejects"; `epics.md` calls it P-14 Document view (question below).
   - **Preview, Generate link, the tax line "Sales tax 8.25% · Change"** of Story 4.1 and P-11 → not drawn (card, out of scope); Tax shows $0.00.
   - **Dialog order:** the BA's mockup (per the card) has Discard first, the shared dialog Keep editing first → the shared dialog. The older `layouts/my-items/item_discard_360.png` still shows Discard first; New job shows the built order.
   - **Contract:** the Job title is read live and shown in bold under the number (as here); the company block is read live, the Customer block copied on Save; before Save the form reads both from the Job and the profile.

## 5. Risks and impact
1. **No BA mockup yet:** if `Story4.1_Mockups_2026.12.01` arrives with a different look, the layouts are redrawn before the tests.
2. **Choose job later:** the title row must leave room for it; a wrong guess means moving the For card in the later task.
3. **Shared sheet:** the Estimate screen and the Customer's page (4.5) reuse the sheet, so its blocks must not depend on the form's buttons.
4. **Job screen height:** with Visits and the Estimate part the Job screen scrolls more on a phone.
5. **Data isolation** is the endpoint's job (4.1-T1); the layouts show one Provider's data.

## 6. Technologies
- Plain HTML artboards, 360 px wide, the system font stack from DESIGN.md.
- Google Chrome headless (`--window-size=360,800 --force-device-scale-factor=1`) for the PNG export, as in 2.5 Item picker layouts; taller when the content needs it.

## 7. Questions for the BA/QA intern
- **Requirements:** the story calls the saved, read-only Estimate screen "Story 4.6", but 4.6 is "Customer approves or rejects the Estimate". Which story owns it: 4.1, as the card draws it, or P-14 Document view in Story 4.4? (Doesn't block these layouts.)

## 8. Estimate
50 min (earlier layout tasks of 9 screens took 20 to 50 min; the Home layouts of 3.8-T2, 9 screens, took 20 min; this one has a new printed-form sheet, so the upper end).

- design note – 15 min;
- Job screen part, the sheet and the empty form – 15 min;
- six more states, PNG export – 10 min;
- changes after review – 10 min.

## 9. Progress
### 4.1-T2, step 1 (layouts)
- **2026-12-01, done** as in section 4, on `task/estimate-form-layouts-#345` (from `feature/4.1-estimate-form-from-a-job`): this note (`394ae3f`), nine HTML artboards in `docs/design/epic4/story1/estimate-form/project/` (the Job screen ones copied from `home_job_from_home.html` of 3.8-T2 with "‹ Jobs", the form footer from `edit_job.html` of 3.6, the dialog and banner from New job; their files unchanged) and the PNGs in `layouts/estimate-form/` (`3f9d093`): `job_no_estimate` and `job_with_estimate` at 360×828, `estimate_new_empty` 360×1096, `estimate_new_with_items` 360×1203 (with a logo), `estimate_discard` 360×800 (the dialog centred over the top of the form), `estimate_save_error` 360×1376, `estimate_saved` 360×1138, `estimate_long_text` 360×1374, `estimate_large_text` 360×2515.
- **BA mockups:** `Story4.1_Mockups_2026.12.01` still not available; drawn from the sources listed in section 1. Redraw if they differ.
- **Added while drawing:** at 200% text "‹ Job" and the title don't fit on one row, so the header has two rows ("‹ Job" above, the title under it, as `back-header` of 3.2); the buttons got inner padding so they grow with the text. Save inactive uses `button-disabled` (`#E9ECF0`, `#8A929E` text); no earlier layout drew it.
- **Left for the build (step 3):** the shared Estimate sheet (form, Estimate screen, later the Customer's page); the title row with room for Choose job; the two-row header at large text. **Open:** the BA question in section 7.
- **Export:** Chrome headless at 360 px wide, scale 1, the height from the artboard's `data-h`.
- **Actual:** about 35 min (2026-12-01, 13:00–13:35), including both review stops and this note; the estimate was 50 min.
