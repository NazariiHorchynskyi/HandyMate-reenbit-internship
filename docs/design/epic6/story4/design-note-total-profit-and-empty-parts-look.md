# Design Note: BUG-032 and BUG-033. The Total, Profit and empty parts of the Job screen as in the accepted look
**Task:** [BUG-032 The Total and Profit blocks don't match the accepted look: Total amount 24 px, "Approved on", bold date, the profit note inside the card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/673) (Story 6.4: "Job Profit"; also Stories 4.6 and 5.3) and [BUG-033 Empty parts of the Job screen show grey text with no card, not in a white card like the other parts](https://github.com/Reenbit/camp-2026-mmartsinko/issues/678) (Story 3.4: "The Job screen"; also Stories 5.2, 6.3, 6.4 and 6.5)  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-18

## 1. What this touches
Client and layouts only: no server, API or database change. The accepted look is in `DESIGN.md` (Totals block, Profit figure, Empty part (Job screen)), `epics.md` (UX-DR22, UX-DR27, UX-DR41, Stories 3.4, 4.6, 5.2, 6.3, 6.4, 6.5) and the two PDFs attached to the bugs (`qa/bugs/epic-6/6.4-job-profit/bug-6.4-profit-and-total.pdf`, `qa/bugs/epic-3/3.4-job-screen/bug-3.4-empty-parts.pdf`). Both bugs change the Job screen, so one branch and one note.

**The Totals block (BUG-032).** One shared component, `document-totals`, used by the Estimate and Invoice screens, both forms and the Customer's pages.
- Cause: `.grand dd` sets `font-size: rem(24px)` over `title`; `.approved dd` sets weight 700; the template says "Approved on".
- Change: the Total amount takes `title` as it is (22 px bold); the date after "Approved", "Paid" or "Paid in cash" is regular, still green; "Approved on" becomes "Approved". The word "Total" stays 18 px bold.

**The Profit card (BUG-032).**
- Cause: in `profit-part.html` the line "Only you see the profit." is the last row of the card, and every row has a divider under it.
- Change: the line moves out of the card, right after it, as a caption: the lock and the text in `meta` 16 px, grey, no padding, about 8 px under the card. The card ends with the Profit or Loss row, with no divider under it. Rows, sizes and colours stay.

**The empty parts (BUG-033).** Estimate ("No estimate yet.", "No estimate."), Invoice ("No invoice yet."), Expenses ("No expenses yet.") and Profit ("The profit shows once this job has an invoice.", "Profit isn't counted for a canceled job.").
- Cause: each part draws its line as grey text with no card, as decided in the Story 6.3 note (decision 7). The BA changed this on 18 Dec 2026.
- Change: the line becomes a white card with the border, radius and side padding of the other Job screen cards; the text keeps `body` and `ink-secondary`, and wraps inside the card. **Add estimate**, **Add invoice** and **Add expense** stay under the card, left-aligned; their text is 12 px under the card, and every part's heading (Customer, Visits, Estimate, Invoice, Expenses, Profit) is 12 px over its card (8 px today; manual check, 18 Dec 2026). The 48 px tap target stays, pulled up over the card's bottom edge by about 1 px. **Add visit** gets the same 12 px (the developer's choice).

**Layouts:** every 360 px layout that shows one of these parts is redrawn from its HTML source (in `docs/design/epic*/story*/*/project/` or `layouts/*/source/`), about 118 in all:
- **The Totals block, 108 layouts** (Stories 4.1-4.4, 4.6-4.8, 4.11, 4.14, 5.2, 5.3, 5.5, 5.7, 5.9-5.11): the Total amount 24 px becomes 22 px (48 px becomes 44 px in the 200% text layouts); in `estimate_approved` and `provider_approved` "Approved on" becomes "Approved"; in the Paid layouts the date is regular.
- **The empty parts, 10 layouts:** `estimate-form/job_no_estimate`, `estimate-edit/job_after_delete`, `invoice-edit/job_after_delete`, `add-expense/job_no_expenses`, `invoice-form/invoice_save_refused`, `invoice-form/job_invoice_no_estimate`, `invoice-form/job_no_invoice`, `invoice-part/job_no_invoice`, `invoice-form/job_no_invoice_estimate`, `invoice-form/job_no_invoice_estimate_rejected`.
- **The Profit card:** no layout shows it; the BUG-032 PDF stands for it. The Epic 3 Job screen layouts (`job/*`, `job-status/*`, `job-edit/*`) were drawn before the Estimate, Invoice and Expenses parts, so they show none of these parts and stay as they are.

The sources are changed by a small script that is not committed (the Total amount's size, the "Approved" words, the date's weight, the empty line in a card, and on the Job screens the 12 px from a heading to its card and from a card to the Add link's text), and every PNG is rendered again with headless Edge at 360 px and 1x; the unchanged sources render pixel for pixel as the committed PNGs.

**Done, 18 Dec 2026:** 117 sources changed and 116 PNGs rendered again (`estimate_new_empty` has two sources; `layouts/estimate-form/source/` is the one its PNG is rendered from; `invoice-part/job_no_invoice` predates the Invoice part and has no empty part). 93 PNGs change; in the other 23 the Totals block is under a sheet or a dialog, so they render the same. `estimate-edit/job_after_delete` had the Profit hint of an older draft ("Add an invoice and your expenses to see the profit of this job."): it now shows "The profit shows once this job has an invoice." in the card. The Job screen layouts outside these 116 (`job/*`, `job-status/*`, `visits/*`, and the parts with rows) keep 8 px under a heading.

## 2. Data flow
No data changes. What the Provider sees:

1. **A Job with nothing yet:** under Estimate, Invoice and Expenses a white card with the grey line, and the Add link under each card; under Profit the card "The profit shows once this job has an invoice." with no link.
2. **A Job with an Invoice added with no Estimate:** the card "No estimate." with no link under it.
3. **A Canceled Job:** the card "Profit isn't counted for a canceled job.".
4. **A Job with an Invoice:** the Profit card with three rows, the last one Profit (green) or Loss (red) with no divider under it; under the card, the lock and "Only you see the profit.".
5. **An Approved Estimate:** under Total (22 px) the row "Approved" and the date, both regular, green. **A Paid Invoice:** "Paid" or "Paid in cash" and the date, the same way.

## 3. Alternatives

### Where the look of the empty card lives

#### Option A1: in each part's own styles, as today
- **Pros:**
  - No new file; each part stays readable on its own.
- **Cons:**
  - The same rule in four files, which is how the parts drifted from the cards in the first place.

#### Option A2: one SCSS mixin, `_empty-part.scss`, included by the four parts
- **Pros:**
  - One place for the look, as `_document-row.scss` does for the Estimate and Invoice rows.
  - The markup stays a `<p>`; the parts' tests keep reading the same text.
- **Cons:**
  - One more shared style file.

#### Option A3: a shared component, `<app-empty-part>`
- **Pros:**
  - The markup and the look in one place.
- **Cons:**
  - A component, its test and four changed imports for one styled line; the parts' tests then look through one more element.

### How tall the empty card is

#### Option B1: as tall as its text, 12 px above and below (about 53 px at normal text: 27 px of text, 24 px of padding, 2 px of border)
- **Pros:**
  - As in the PDF, where the empty card is clearly lower than the Visit and Invoice rows.
  - The text is centred by the equal padding, at any text size.
- **Cons:**
  - The card is not as tall as the 64 px rows of the same parts.

#### Option B2: at least 64 px (`row-min-height`), the text centred
- **Pros:**
  - The same height as the Estimate and Invoice rows.
- **Cons:**
  - Not the accepted look: a tall card with one short grey line.

### How the empty line becomes a card

#### Option C1: the `<p>` itself is the card
- **Pros:**
  - One element; a screen reader reads one paragraph, as today.
- **Cons:**
  - The Profit hints change their class from `.hint` to `.empty`, so the shared rule fits them too.

#### Option C2: a `<div class="card">` around the `<p>`
- **Pros:**
  - The same markup as the parts' filled cards.
- **Cons:**
  - A wrapper with no meaning; `.card` would then mean both a filled and an empty card.

### No divider under the last row of the Profit card

#### Option D1: `.row:last-child` loses its divider
- **Pros:**
  - One small rule next to the one there now.
- **Cons:**
  - Breaks if anything is ever added after the result row inside the list.

#### Option D2: the divider goes between rows (`.row + .row` draws a top border), as in the Expenses card
- **Pros:**
  - Never doubles the card's border, whatever the last row is; the same pattern as `expenses-part.scss`.
- **Cons:**
  - The rule is rewritten rather than trimmed.

### Which layouts to redraw

#### Option E1: none; the PDFs attached to the bugs are the layouts
- **Pros:**
  - No work outside the code.
- **Cons:**
  - The layouts of Stories 4.1, 4.6, 5.1, 5.2, 5.10 and 6.1 keep showing the old look as the reference.

#### Option E2: the eight layouts that show exactly the states of the bugs
- **Pros:**
  - Each state the bugs name has a true layout next to its story's others.
  - All eight have HTML sources, so they are redrawn, not drawn again.
- **Cons:**
  - About 100 other layouts with the Totals block keep the 24 px Total amount, and five other layouts keep an empty part with no card.

#### Option E3: every layout that shows any of these parts
- **Pros:**
  - No layout shows the old look.
  - The same few changes in every source, so a script makes them and every PNG is rendered again the same way.
- **Cons:**
  - About 118 PNGs for a look issue, most of them about something else; PR 1 gets large in binary files.

## 4. Chosen approach and why
1. **The empty card's look: Option A2, a mixin.**  
   **Reason:** The four parts must look the same; a mixin keeps one rule without adding a component, and the project already does this for the rows of the same parts.

2. **The empty card's height: Option B1.**  
   **Reason:** It is the accepted look; the equal padding keeps the text centred at 200% text too.

3. **The card is the `<p>` itself: Option C1.**  
   **Reason:** No wrapper with no meaning; the tests that read the part's lines stay as they are.

4. **The Profit dividers: Option D2.**  
   **Reason:** It cannot double the border again, and the Expenses card right above it already works this way.

5. **Layouts: Option E3.**  
   **Reason:** The developer's choice: no layout keeps the old look, so a later task never copies a 24 px Total or an empty part with no card from a layout. The changes are the same in every source, so a script makes them.

6. **The Totals block changes once,** in `document-totals`: the six places that use it change together, as the BA asked.

## 5. Risks and impact
1. **"Approved" alone is also the word of the Estimate's status chip:** a test that only looks for "Approved" passes for the wrong reason. The tests match the row under Total: "Total $282.43 Approved 11/21/2026". The tests that say "Approved on" today (`document-totals.spec.ts`, `estimate-page-link.spec.ts`, `customer-estimate-page.spec.ts`) change with it, and the comments that say "Approved on" in `document-totals.ts`, `estimate-page.ts` and `customer-estimate-page.ts`.
2. **The Profit tests say "with no card" for the hints today** (`profit-part.spec.ts`): they now expect the hint as a card with no rows, no result and no lock, and the lock line after the card, not in it.
3. **Sizes, weights and dividers are not seen by the unit tests:** 22 px, regular dates, no divider under Profit, the card's border and padding. Checked on a phone at normal and 200% text.
4. **Large text:** the empty line wraps inside its card; the caption wraps under the lock; the 22 px Total takes less room than the 24 px did, so nothing new breaks.
5. **About 118 layouts are rendered again** (Option E3): a script can change something it should not, or render a PNG at another size. The script changes only the Total amount's size, the "Approved" words, the date's weight and the empty lines; each PNG keeps its width and height; a diff of the sources is read before rendering, and a sample of the PNGs from each story is compared with the old ones.
6. **The Story 6.3 note says the hints have no card** (decision 7): that note stays as it was decided then; the comments in `profit-part.scss` and `expenses-part.scss` that cite it are rewritten to point at `DESIGN.md` Empty part.

## 6. Technologies
- Angular – 22.2.
- TypeScript – 6.0.
- SCSS (the project's `fields` and `functions` mixins).
- Vitest – 5.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** is the empty card as tall as its text (about 53 px at normal text), lower than the 64 px Estimate and Invoice rows, as in the PDF? Assumed: yes.
- **Acceptance criteria:** **Add estimate** and **Add invoice** move from 4 px to 8 px under the card, as **Add visit** and **Add expense**. Assumed: yes, `DESIGN.md` says "as Add visit".

## 8. Estimate
8 Hours.

- the empty-part mixin and the four parts - 1 h;
- the Profit caption and dividers - 0.5 h;
- the Totals block - 0.25 h;
- tests: failing tests first, then the specs that say "Approved on" or "no card" - 1.5 h;
- about 118 layouts: the script over the sources - 1.5 h; rendering, comparing samples, fixing the odd ones - 2.5 h;
- comments, checks, a look on a phone at normal and 200% text - 0.75 h.
