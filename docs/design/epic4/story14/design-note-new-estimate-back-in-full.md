# Design Note: BUG-018. "‹ Estimates" in full on the new Estimate form
**Task:** [BUG-018 New estimate from the Estimates list shows "‹ Estima…" instead of "‹ Estimates"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/525) (Story 4.14: "Add an Estimate from the Estimates list")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-11

## 1. What this touches
**Client only, the shared screen header.** With a worded back, the header is one row of three grid columns: the back, the centred title and the right side. The two sides are `minmax(0, 1fr)`, so they are always the same width, even when the right side is empty, as on this form (no bell). When "‹ Estimates" and "New estimate" share a narrow row, the left column is narrower than the back and the word is cut: "Estima…", and "Est…" on narrower screens.

Today the header has two rows only in two cases, and in both the title goes to the left:
- below 20 rem (`@container (width < 20rem)`: 125% text or more on a phone, layout `estimate_large_text_360`);
- with `stacked`, at any width (the Estimate screen opened from the list, layout `estimate_from_list_360`; Tax & Time zone opened from the form, layout `tax_settings_from_estimate_360`).

A copy of the header measured in a browser (Segoe UI) cuts the word from 320 px to about 400 px wide. Phones with other fonts cut it over a slightly different range. The developer's check: "Estima…" shows below 360 px.

**The developer's rule for the fix, for every screen whose title moves to a new row:**
- The title stays in the middle.
- When the row has no room for the whole back beside the centred title, the title goes to the next row and stays centred.
- The space from the top of the header to the back, from the back to the title, and from the title to the bottom border looks the same, and small.

**Code** (`layout/provider-shell/screen-header/`):
- `screen-header.ts`: the class `wrapped` on the bar. The header measures the whole width of the back (its box plus the part of the word the ellipsis hides), the title's width on one line and the right side, and compares them with the bar: the row fits when `2 × max(back, right side) + title ≤ the bar's width − its padding − 2 column gaps − 2 px` (the 2 px cover the rounding of the widths). The column gap is the one-row bar's: `--bar-column-gap`, which the styles set on `.bar` (`var(--spacing-2)`) and keep in both states, in px at the current text size, and 0.5rem when it can't be read. Never the bar's live `column-gap`: the two-row bar has none, and measuring it there made one row look 16 px roomier, so a back and title in that window switched rows on every frame (PR review). The render step writes the class after each of its measurements (also when it measures what it measured before, because the observer may have changed the class in between), and the observer's `fit()` uses the same formula, so the two reach the same answer. These are the natural widths, the same in either state, so the header never jumps between the two. An empty title counts as 0 px; a title over more than one line doesn't fit; a bar with no width yet (not laid out) stays on one row. A `stacked` back is not measured: it has two rows anyway. It measures after every render that changes the back, the title or the right side (`afterRenderEffect`, reads first, then the one write), and in the next frame after a size change of the bar, the title or the back (`ResizeObserver`, which follows the width and the text size). The class is set on the element, so it is in place before the paint.
- `screen-header.scss`: one two-row look for `.centred.wrapped` and `.centred.stacked`. Row 1 holds the back on the left and the right side (bell, … or the action) on the right. Row 2 holds the title across the whole bar, centred. The spacing is even: no gap between the rows, the title pulled 8 px up into the back's 48 px target, and 10 px under it, so the three spaces measured on the text are about 16 px each at 360 px. The back stays above the title, so all of its 48 px target still takes the tap.
- The `@container (width < 20rem)` rule goes: at large text the measurement wraps the row when the back doesn't fit, so large text follows the same rule. `stacked` still means two rows at any width.
- The first version of this fix (`minmax(max-content, 1fr)` and the wider `max-width`) is undone.
- `screen-header.spec.ts`: jsdom does no layout, so the spec stubs the two widths and the bar's width and checks the class: `wrapped` when they don't fit, none when they fit, and `stacked` as before.

**Docs:** `design-note-add-an-estimate-from-the-estimates-list.md` section 4.1 gets a line about this fix. The QA files (`qa/bugs/epic-4/`) are left to QA.

**Layouts** (the developer asked to redraw them): every layout with the back and the title on two rows gets the new header: the title centred under the back, no gap between the rows, the title pulled up and a little padding below. Measured on the PNGs, the three spaces are 16, 14 and 16 px at normal text, and about 13 to 15 px at large text. The HTML source of each is changed and the PNG rendered again at 360 px, full page, with headless Edge (the unchanged sources render to the same PNGs, pixel for pixel):
- `layouts/estimate-from-list/`: `new_estimate_no_job_360`, `new_estimate_job_chosen_360`, `new_estimate_job_chosen_large_text_360`, `choose_job_360`, `choose_job_no_match_360`, `choose_job_large_text_360` (sources in `docs/design/epic4/story14/estimate-from-list/project/`);
- `layouts/estimate-screen/`: `estimate_from_list_360`, `estimate_large_text_360` (story6);
- `layouts/estimate-tax/`: `tax_settings_from_estimate_360`, `estimate_tax_large_text_360` (story3);
- `layouts/estimate-form/estimate_large_text_360` (story1), `layouts/estimate-edit/estimate_edit_large_text_360` (story4);
- `layouts/estimate-line-items/`: `form_large_text_360`, `add_new_item_large_text_360`, `item_picker_large_text_360` (story2);
- `layouts/invoice-part/job_invoice_large_text_360` (epic5/story1);
- `layouts/invoice-form/invoice_large_text_360` and `layouts/estimate-revise/revise_form_large_text_360` (sources in their `source/` folders). The revise form at large text squeezed "Estimate E-0001" beside "‹ Job"; it now wraps like the others.

Not redrawn: the Estimates & Invoices layouts of Story 4.13 (`estimates-list/`), whose "‹ More" header Story 4.14 already replaced.

**Not touched:** the form, its route and its back's behaviour; which screens pass `stacked`; the one-row look.

## 2. Data flow
Nothing changes in the data. Only the header's layout changes.

1. A screen gives a worded back: the new Estimate form from the list gives "Estimates", as now.
2. The header measures: the whole back (chevron, word, padding), the title on one line, and the bar's inner width.
3. **`stacked`:** two rows, whatever the widths: the back on row 1, the title centred on row 2.
4. **It fits** (`2 × max(back, right side) + title ≤ the bar's free width − 2 px`): one row, the title centred, as now.
5. **It doesn't fit:** two rows, as in step 3. This also covers large text, which no longer has a rule of its own.
6. When the phone turns, the window changes or the text size changes, the header measures again and picks the state again.

## 3. Alternatives

### A. How the header knows the row has no room

#### Option A1: measure in the component (`ResizeObserver`)
- **Pros:**
  - Exact for any font, label and title, and for any width and text size, so one rule covers this bug and large text.
  - The same pattern the app already uses (`sticky-action-bar`, `sheet`, Home's cards, the Estimate link field).
- **Cons:**
  - A little code in the shared header, and the spec has to stub the widths (jsdom has no layout).

#### Option A2: a container query at a fixed width (for example `width < 25rem`)
- **Pros:**
  - CSS only, like the large-text rule today.
- **Cons:**
  - The width where the back stops fitting depends on the phone's font and on the label and title, so one number is wrong somewhere: the title wraps where it would fit, or the word is still cut.

#### Option A3: keep the title on one row and let it move off centre (the previous version)
- **Cons:**
  - The developer wants the title in the middle.

### B. Which screens get the centred two-row look

#### Option B1: every two-row header (measured, large text and `stacked`)
- **Pros:**
  - The developer's rule: one look wherever the title moves to a new row.
- **Cons:**
  - The Estimate screen from the list, Tax & Time zone and every screen at large text change their look, and their layouts draw the title on the left.

#### Option B2: only the new measured case
- **Cons:**
  - Two looks for the same thing: centred on this form, on the left on the Estimate screen right after Save.

### C. What `stacked` means now

#### Option C1: still two rows at any width, with the new look
- **Pros:**
  - The screens that ask for it keep the two rows their layouts and notes chose (4.3-T2, 4.6-T2).

#### Option C2: drop `stacked` and let the measurement decide everywhere
- **Cons:**
  - The Estimate screen from the list would go to one row on wider phones, unlike its layout. That is a design change outside this bug.

## 4. Chosen approach and why
1. **A1.**  
   **Reason:** Only a measurement tells exactly when the back no longer fits beside a centred title on every phone and at every text size. The app already measures this way elsewhere.

2. **B1.**  
   **Reason:** The developer's rule: wherever the title moves to a new row, it is centred, with the same even spacing.

3. **C1.**  
   **Reason:** The screens that ask for two rows keep them. Only the title's place and the spacing change there.

## 5. Risks and impact
1. **Other screens, one row:** "‹ Home" and "‹ Jobs" with "Job" and "‹ Job" with "New invoice" fit at 320 px and up at normal text (measured in the copy), so they don't change. "‹ Job" with "Estimate E-0001" (the edit form) is cut at 320 px today and wraps there instead.
2. **Other screens, two rows:** the Estimate screen from the list, Tax & Time zone, and every worded-back screen at large text get the title centred and the new spacing. At large text the row now wraps when the back doesn't fit, not below a fixed 20 rem, so a short back and title ("‹ Jobs" and "Job") may stay on one row where they used to wrap.
3. **A flash:** on opening a screen the measurement runs after the render and before the paint (`afterRenderEffect`), so no jump. After a turn of the phone or a change of text size the header may show the old state for one frame, because the observer measures in the next frame (to avoid the browser's "ResizeObserver loop" error).
4. **Tests:** jsdom has no layout, so the spec stubs the widths. The existing `.bar.stacked` checks stay. The look itself is checked by hand.
5. **Layouts:** the 18 layouts with a two-row header are redrawn with the title centred (section 1, Layouts). The large-text layouts keep their own way of drawing large text (the fonts doubled, the 48 px target as it was), so they show the look, not the exact sizes of the build at 200%.

## 6. Technologies
- Angular – 22.2.4 (signals, `afterRenderEffect`), SCSS (CSS grid).
- `ResizeObserver` (the browser's).
- Vitest – 5.0.5 with jsdom 30.1.3.

## 7. Questions for the BA/QA intern
- **Testing:** TC-4.14-01 is worth running at 320, 360, 393 and 412 px: "‹ Estimates" in full each time, and the title centred, on one row or two. The Estimate screen from the list and Tax & Time zone are worth a look too, at normal and at 200% text.

## 8. Estimate
2.5 hours.

- undo the previous rules; the `wrapped` measure and the observer in `screen-header.ts` - 0.5;
- one two-row look with even spacing, and the large-text rule removed, in `screen-header.scss` - 0.4;
- the spec with stubbed widths - 0.4;
- the line in the 4.14 note - 0.1;
- the check in the browser at 320, 360, 393, 412 and 1280 px and at 200% text: the form from the list, the edit form, the Job screen, the Estimate screen from the list, Tax & Time zone - 0.8;
- `npm run check` - 0.3.
