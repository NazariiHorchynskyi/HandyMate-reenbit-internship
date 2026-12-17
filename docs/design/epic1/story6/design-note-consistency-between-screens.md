# Design Note: BUG-030. Four places that differ from the rest of the app
**Task:** [BUG-030 Screens differ from the rest of the app: monospace text fields, "‹ Job" on Edit forms, empty Archived customers, curly quotes](https://github.com/Reenbit/camp-2026-mmartsinko/issues/660) (Story 1.6: "App shell: navigation, header and More menu"; also Stories 2.3, 3.1, 3.3, 4.4, 4.6, 4.11, 5.7, 5.10 and 5.11)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-17

## 1. What this touches
Client and layouts only: no server, API or database change. The expected texts are the same in the issue, `epics.md` (Stories 2.3, 4.4, 4.11, 5.7, 5.11) and `EXPERIENCE.md` (the Estimate form, Quoted comment and Customers rows).

**The font of Job description and Purpose.**
- Cause: a browser gives a `<textarea>` its own monospace font. `styles.scss` makes `button` and `input` take the page font, but not `textarea`. The other three text areas of the app (the Customer's Notes, the Reject comment, the link field) each fix it in their own styles; these two don't.
- Change: `textarea` joins the rule for `button` and `input` in `styles.scss`.

**The back of the Edit and Revise forms.**
- Cause: in `document-form-page.ts` the four modes of a saved document (`edit`, `revise`, `editInvoice`, `reviseInvoice`) have `back: 'job'`, so the header says "‹ Job", but `closesTo: 'saved'`, so a tap opens the Estimate or Invoice.
- Change: these modes get `back: 'saved'`: the label "Estimate" or "Invoice" and the URL of that document. Where a tap goes, and "Discard changes?", stay as they are. The new forms keep "‹ Job", or the list they were opened from.

**The empty Archived customers.**
- Cause: `archived-customers-page.html` always draws the search field and draws the counter in the empty state too; the title has no "yet".
- Change: no search field and no counter in the empty state; the title is "No archived customers yet.". The sentence under it stays.
- After the last Customer is restored, the focus goes to the search field today. That field is now gone, so the focus goes to the empty state instead.

**The quotes around the Customer's comment.**
- Cause: the template of `document-comment.ts` has curly quotes.
- Change: straight quotes. The Rejected Estimate, the Rejected Invoice and both Revise forms use this one component.

**Layouts:** `estimate-edit/estimate_edit_form_360.png` ("‹ Estimate") and `customer-answer/provider_rejected_360.png` (straight quotes), with their HTML sources in `docs/design/epic4/story4/` and `docs/design/epic4/story8/`.

## 2. Data flow
No data changes. What the Provider sees:

1. **Edit or Revise:** the form opens from the Estimate or Invoice screen, and the header says "‹ Estimate" or "‹ Invoice". A tap returns to that screen, after "Discard changes?" when something has changed.
2. **Archived customers:** the list loads under the search field. With no Customers, the search field goes and the empty state shows. With some, the search field and the counter show as before.
3. **Restoring the last archived Customer:** the row goes, the empty state takes its place and the focus, and the toast names the Customer.

## 3. Alternatives

### Where the text areas get the app font

#### Option A1: `font-family: inherit` in each field
- **Pros:**
  - Touches only the two fields of the bug; the other three text areas do it this way.
- **Cons:**
  - The next text area will have the same bug.

#### Option A2: once in the shared `field-input` mixin
- **Pros:**
  - One place for every field that uses the mixin.
- **Cons:**
  - The mixin is compiled into about 20 component styles, nearly all for inputs that already have the font.
  - It also changes the font of the Time zone list, which is not part of this bug.

#### Option A3: `textarea` in the global rule of `styles.scss`
- **Pros:**
  - Fixes the cause: one word in the rule that exists for this, and it covers later text areas.
  - Changes only the two wrong fields: a component's own size, weight and line height still win over it.
- **Cons:**
  - Unit tests don't load the global styles, so only a browser can check it.

### How the form knows its back label

#### Option B1: a third value, `back: 'saved'`, in the table of modes
- **Pros:**
  - The table keeps saying what each mode does, and its comment stays true.
- **Cons:**
  - One changed line in each of the four modes.

#### Option B2: take the label from `closesTo: 'saved'`
- **Pros:**
  - One changed place.
- **Cons:**
  - The table would still say `back: 'job'` for forms whose back is not the Job.

## 4. Chosen approach and why
1. **Text area font: Option A3.**  
   **Reason:** It fixes the cause in the place made for it, with the smallest effect on other screens.

2. **Back label: Option B1.**  
   **Reason:** The bug came from the label and the destination disagreeing; the table should not go on saying the wrong one.

3. **The search field hides only in the empty state,** as in Choose customer; it stays while the list loads and after a failed load.  
   **Reason:** It is the same rule as on the screen that already does this.

## 5. Risks and impact
1. **The search field shows, then goes:** with no archived Customers it is on screen until the list has loaded. Choose customer does the same.
2. **Focus:** without the change above, restoring the last Customer would drop the focus to the page body, and a screen reader would lose its place. A test covers it.
3. **Other open work on the same files:** BUG-026 changes the counter text of Archived customers, and #634 changes the document form. The edits here stay away from the counter's code, so its branch for an empty list is left in place, unused; it can go once both are merged.
4. **Existing tests:** tests that expected "‹ Job" on Edit and Revise, curly quotes, or "0 archived customers" described the old look and change with it.
5. **A taller header on phones:** "‹ Estimate" is longer than "‹ Job", so beside "Estimate E-0001" it no longer fits at 360 px. The header then puts the title on a second row by itself, as it already does elsewhere (BUG-018), and is about 15 px taller. It is the same for "‹ Invoice" at 360 px. The Edit layout shows the two rows.
6. **Other layouts still show the old look:** more Edit, Revise and Rejected layouts have "‹ Job" or curly quotes. They are not part of this task.

## 6. Technologies
- Angular – 22, SCSS.
- Vitest with jsdom.
- Google Chrome headless for the PNG export.

## 7. Questions for the BA/QA intern
- **Requirements:** the emails to the Provider about a rejection also put the comment in curly quotes. The issue names only the screens, so the emails stay as they are. Should they change too?

## 8. Estimate
2 hours.

- design note - 0.5;
- failing tests - 0.5;
- the four fixes - 0.3;
- two layouts - 0.2;
- checks in the browser and `npm run check` - 0.5.
