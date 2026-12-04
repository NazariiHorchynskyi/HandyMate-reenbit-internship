# Design Note: 4.3-T2. Tax line, totals and "Set up tax rate" on the Estimate form (layouts)
**Task:** [4.3-T2 Tax line, totals and "Set up tax rate" on the Estimate form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/381) (Story 4.3: "Tax and totals on an Estimate", #246)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-02

## 1. What this touches
**Design only**, step 1 of 3 of the card (layouts, then failing tests, then the build). Six whole-screen 360 px layouts redrawn from the BA's mockups `Story4.3_Mockups_2026.12.01` (screens 1–3; screen 4 is the Customer's page, 4.6/4.7, so only its rule "no tax line" is used): the totals block with and without the tax line, the "Set up tax rate" pop-up, Tax & Time zone opened from the Estimate, the form after coming back, and 200% text. New artboards go to `docs/design/epic4/story3/estimate-tax/project/`, copied from the 4.1-T2 form artboard (`feature/4.1`) and drawn after the built Tax & Time zone screen (1.8) and the app shell; those files stay as they are. PNGs go to `layouts/estimate-tax/`. No code or API changes.

**Not in scope** (the card): Edit and Delete of a saved Estimate (4.4; the mockups' Delete button is not drawn), the Customer's page (4.6/4.7), the Line item stepper (4.2-T3: the rows stay as in 4.1-T2), the Estimate row on the Job screen (it shows the Total; nothing to redraw).

## 2. Data flow
1. The form opens with the Job, the Line items and the tax settings (name and rate) read from Settings.
2. Every change of the Line items works out, in whole cents: Subtotal = sum of quantity × unit price; tax = rate × sum of the Taxable items, rounded half-up to the cent (as 4.3-T1); Total = Subtotal + tax.
3. A Taxable item and a rate above 0 → the tax line shows; no Taxable item → no tax line, Total = Subtotal.
4. Save with a Taxable item and the rate 0 or not set (or the server's `400 estimate.tax_rate_required`) → nothing is saved; the pop-up "Set up tax rate" shows over the dimmed form.
5. **Go to Settings** → Tax & Time zone with "‹ Estimate"; the form's draft is kept. After saving the rate, "‹ Estimate" → the form with everything as before, the tax settings read again, the new tax line shown.

Sample data (made up, as in the 4.1-T2 layouts): "Green Lawn Care" (initials GL), Customer "Maple Grove Townhomes", Job "Spring cleanup, mulch beds and weekly mowing".
- **With tax:** Lawn mowing and edging (S, $65.00, Not taxable), Hedge trimming (S, $120.00, Not taxable), Mulch, 2 cubic yards (M, $90.00, Taxable): Subtotal $275.00, Sales tax (8.25%) $7.43 (8.25% × $90.00 = $7.425, the card's first rounding case), Total $282.43.
- **No Taxable item:** the first two: Subtotal and Total $185.00.
- **Pop-up and back from Settings:** Lawn mowing and edging, Mulch, 2 cubic yards, Garden soil, 1 bag (M, $12.00, Taxable): Subtotal $167.00; after the rate is set, Sales tax (8.25%) $8.42 (8.25% × $102.00 = $8.415), Total $175.42.
- **Settings:** Tax name "Sales tax", Tax rate "8.25", Time zone "Central Time (CT)".

## 3. Alternatives

### A. How the tax line shows it can't be changed
#### Option A: a plain row of the grey totals panel, like Subtotal
- **Pros:**
  - Looks like Subtotal, so nothing invites a tap.
- **Cons:**
  - Differs from mockup 1, which frames the tax line with a blue border.
#### Option B: as mockup 1, a white box with a blue border
- **Cons:**
  - A blue-bordered box is how the app draws a focused input, so it reads as a field to tap (the card: "can't be tapped or changed").

### B. The header of Tax & Time zone with "‹ Estimate" at 360 px
#### Option A: two rows, "‹ Estimate" above, "Tax & Time zone" under it on the left
- **Pros:**
  - Neither the word nor the title is cut; the same header as the 4.1-T2 form at 200% text and `back-header` of 3.2.
- **Cons:**
  - 48 px taller than the header from More.
#### Option B: one row, the title centred, as mockup 3
- **Cons:**
  - Measured in Chrome: the title needs 172 px, the centre column has 132 px between two "‹ Estimate" sides, so the title wraps as "Tax & Time / zone" or the shell cuts the word to "‹ Es…".

### C. The pop-up's close control
#### Option A: ✕ in the pop-up's top-right corner (48 px target, named "Close"), as on forms and sheets
- **Pros:**
  - The card's build ("one main button and a close control") and its BA proposal (✕, Esc, a tap outside); a visible way out for a user who doesn't know Esc.
- **Cons:**
  - Mockup 2 has no ✕ (settled: the BA agreed on ✕, Esc and a tap outside, 2 Dec 2026).
#### Option B: no ✕, only Esc and a tap outside
- **Cons:**
  - On a phone the only way out is a tap on the scrim, which a 60-year-old user may not try.

## 4. Chosen approach and why
1. **The totals block (A: Option A).** The 4.1-T2 grey panel (`#F4F5F7`, radius 10 px, 16 px padding): Subtotal (18 px), then the tax line "Sales tax (8.25%)" (18 px) and the tax amount on the right, with nothing under it (the BA's answer, 2 Dec 2026: no "from Settings", Settings is the only place the rate comes from), then the divider and **Total** (18 px bold) with the amount in 24 px bold, amounts right-aligned. No chevron, no border, no tap. The 4.1-T2 placeholder row "Tax $0.00" is gone. **No Taxable item:** Subtotal, the divider and Total only. **Reason:** the card and DESIGN.md "Totals block"; Option A keeps the line from looking like a field.
   - **The items button:** **Choose items**, an outlined (secondary) full-width button, 56 px, white with a 2 px blue border and blue text, as mockup 1, on every form artboard (the mentor's answer via the BA, 2 Dec 2026). The form's code still says "Add item" (filled); 4.2-T3 renames it.
2. **The "Set up tax rate" pop-up (C: Option A).** The shared dialog panel of 4.1-T2's "Discard changes?" (white, radius 16 px, centred over the top of the form, 50% scrim): the title "Set up tax rate" (22 px bold) with ✕ (24 px icon in a 48 px target) on its right, the text "This estimate has taxable items, but your tax rate isn't set up yet." (18 px), one button **Go to Settings** (filled blue, full width, 56 px), drawn with the focus ring (the card: focus on it). The form behind as it was: 4.1-T2 header and footer, the items, Subtotal and Total with no tax line (the rate isn't set, as mockup 2). ✕, Esc and a tap outside close it and leave the form as it was (agreed with the BA, 2 Dec 2026). **Reason:** the card's texts and build; the close control as in C and the BA's answer.
3. **Tax & Time zone from the Estimate (B: Option A).** The built 1.8 screen: grey page, "Tax" heading and a white card with Tax name and Tax rate (with "%" outside the field), "Time zone" heading and a card with the select, **Save** full width in the sticky bar. Header in two rows: "‹ Estimate" (blue, 18 px semibold, chevron) above, "Tax & Time zone" (22 px bold) under it; no bell and no **…** on the right (DESIGN.md: no bell, Story 1.6). The bottom tab bar shows **More** active (the BA's answer, 2 Dec 2026; the route is under More). Drawn with "Sales tax" and "8.25" typed, before Save. **Reason:** the card and mockup 3; B as measured.
   - **For the build:** the two-row "‹ Estimate" header at normal text means the shared header must stack whenever the worded back and the title don't fit, not only below 20rem (the rule from 4.1-T2).
4. **Back on the form.** The same form as under the pop-up, everything still there (the three items in the same order), the header "‹ Job" / "New estimate" as before, the totals block now with "Sales tax (8.25%)" $8.42 and Total $175.42; no toast (the "Saved." toast showed on Settings). **Reason:** the card ("everything entered still there"; "the tax line shows the new rate").
5. **200% text.** `estimate_tax_large_text`: the form with tax, every size doubled, as 4.1-T2's `estimate_large_text`: the two-row header, the PNG taller than 800 px, the footer fixed. In the tax line the name wraps on the left, the amount stays on the right in its own column; Total and its amount go on two rows if they don't fit side by side. **Reason:** the card's "Done when" (screens match at 200% text).
6. **Screens and export:** six artboards; PNGs with headless Chrome at 360 px wide, scale 1, 800 px high unless the content is taller (then the whole screen): `estimate_tax_line_360`, `estimate_no_taxable_360`, `estimate_tax_not_set_360` (800), `tax_settings_from_estimate_360` (800), `estimate_back_from_settings_360`, `estimate_tax_large_text_360`.
7. **Differences, with the choice:**
   - **Screen name:** the card says "Tax and time zone", the mockups "Tax and time zone", EXPERIENCE.md and DESIGN.md "Tax & time zone", the built screen "Tax and time zone" → **"Tax & Time zone"** (the BA agreed on 2 Dec 2026; 1.6-T3, #382, renames the More row, the title and the browser tab).
   - **Tax control (EXPERIENCE.md "Tax control", DESIGN.md P-11):** "Sales tax 8.25% · Change", a sheet for this Document only → the card and the mockups: not changeable on the Estimate.
   - **"from Settings" under the tax line (the card, mockup 1, the first draft of these layouts):** → removed (the BA's answer, 2 Dec 2026: "Settings is the only place the rate comes from"); the line is "Sales tax (8.25%)" and its amount.
   - **Tax line frame (mockup 1):** a white box with a blue border → a plain panel row (A).
   - **Header of Settings (mockup 3):** one row, centred title → two rows (B).
   - **Bottom bar on Settings (mockup 3):** none → the tab bar with More active (the BA's answer, 2 Dec 2026).
   - **Settings fields (mockup 3):** "Tax rate \*", the hints "For example, Sales tax or Austin city tax." and "From 0% to 100%. Fills in every new estimate and invoice.", a time zone row with › → the built 1.8 screen (no asterisks, a native select, no hints); 1.8 owns that screen.
   - **Pop-up (mockup 2):** no close control → ✕, plus Esc and a tap outside (C; agreed with the BA, 2 Dec 2026).
   - **Form behind (mockups 1–2):** "Estimate E-0002" as the title, a different company block, the Line item stepper and ✕, **Delete** → the 4.1-T2 form as it is ("New estimate", its company block and rows); the stepper is 4.2-T3, Delete is 4.4.
   - **Items button (4.1-T2 form and its code vs mockup 1):** filled blue **Add item** → **Choose items**, outlined, as mockup 1 (the mentor's answer via the BA, 2 Dec 2026; the first draft of these layouts drew **Add item**); the code is renamed in 4.2-T3.
   - **Tax with the rate not set (mockup 2):** no tax line while the rate is 0 or not set, Total = Subtotal → as mockup 2; the pop-up on Save explains it.
   - **Mockup names:** the mockups use a business and Customer name; the layouts use the made-up ones of 4.1-T2.

## 5. Risks and impact
1. **Two headers for one screen:** from More the 1.8 screen keeps the shell's one-row header with ←; from the Estimate it gets the two-row "‹ Estimate" header. The build must not show "‹ Estimate" when it is opened from More (the card's test).
2. **Closing the pop-up:** ✕, Esc and a tap outside all close it without saving and without leaving the form; none of them may lose the draft.
3. **4.2-T3 lands first or later:** the rows here are 4.1-T2's and the button is already **Choose items**; until 4.2-T3 renames it, the built form shows **Add item**. When 4.2-T3 adds the stepper, the totals block doesn't change, only the rows above it.
4. **The rename (#382):** if 1.6-T3 is not merged when 4.3-T2 is built, the title shows "Tax and time zone" from the route; the layouts show the new name.
5. **Rounding:** the layouts' amounts follow the 4.3-T1 rule (half-up to the cent); the form and the server must give the same numbers.
6. **Data isolation:** nothing new; the tax settings are the signed-in Provider's own.

## 6. Technologies
- Plain HTML artboards, 360 px wide, the system font stack from DESIGN.md, as in 4.1-T2 and 4.2-T2.
- Google Chrome headless (`--window-size=360,<h> --force-device-scale-factor=1`) for the PNG export.

## 7. Questions for the BA/QA intern
None. The card's two open questions were answered on 2 Dec 2026, as the layouts draw them:
- **Closing the pop-up without going to Settings:** ✕, Esc or a tap outside (agreed with the BA in the chat).
- **The bottom bar on Tax & Time zone opened from the Estimate:** shown, with More active (the BA's answer).

## 8. Estimate
40 min.

Compared with 4.1-T2 layouts (9 screens from copies, 35 min with both stops) and 4.2-T2 (8 screens, 35 min planned, 70 min with two redraws); earlier layout tasks of 6–9 screens took 20–35 min. Six screens, mostly copies of the 4.1-T2 form, plus two new pieces (the pop-up with ✕, the Settings screen with the two-row header and the tab bar), so a little above the range.

- design note – 15 min;
- copies of the form, the totals block in three states – 10 min;
- pop-up, Settings screen, 200% text – 10 min;
- PNG export and review – 5 min.

## 9. Progress
### 4.3-T2, step 1 (layouts)
- **2026-12-02, done** as in section 4, on `task/estimate-tax-layouts-#381` (from `feature/4.3-tax-and-totals-on-an-estimate`): this note (`25edc40`), six HTML artboards in `docs/design/epic4/story3/estimate-tax/project/` (five copied from the 4.1-T2 form artboards `estimate_new_with_items`, `estimate_discard` and `estimate_large_text`; the Settings one drawn after the built 1.8 screen with the tab bar of the 4.1-T2 Job screen; their files unchanged) and the PNGs in `layouts/estimate-tax/` (`ad6c480`): `estimate_tax_line` and `estimate_back_from_settings` at 360×1217, `estimate_no_taxable` 360×1077, `estimate_tax_not_set` and `tax_settings_from_estimate` at 360×800, `estimate_tax_large_text` 360×2706.
- **Added while drawing:** the company block uses the GL initials in every artboard (4.1-T2's `estimate_new_with_items` had a logo); at 200% text "Total" and its amount go on two rows.
- **Left for steps 2 and 3:** the tests and the build to these layouts and to section 4, including the shared header that stacks whenever the worded back and the title don't fit. **Open:** none (section 7, answered on 2 Dec 2026).
- **Export:** Chrome headless at 360 px wide, scale 1, the height from the artboard's `data-h`.
- **Actual:** about 15 min of work (2026-12-02, from about 17:25 to 17:40 by the clock), including both review stops and this note; the estimate was 40 min.
- **After the BA's answers (2026-12-02):** "from Settings" removed under the tax line (the BA); the items button is **Choose items**, outlined, on every form artboard (the mentor, via the BA). Nothing else moved. Exported again: `estimate_tax_line` and `estimate_back_from_settings` at 360×1195, `estimate_no_taxable` 360×1077 (same size), `estimate_tax_large_text` 360×2620; `estimate_tax_not_set` changed only below the visible 800 px (the button is under the fold), so its PNG is the same.
- **The two BA questions closed (2026-12-02):** More is active on Tax & Time zone opened from the Estimate (the BA); the pop-up closes with ✕, Esc or a tap outside (agreed with the BA in the chat). Both were already drawn so; no artboard changed.
