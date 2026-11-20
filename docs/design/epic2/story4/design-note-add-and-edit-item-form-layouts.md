# Design Note: 2.4-T5a. Design: Add new item and Edit item form
**Task:** [2.4-T5a Design: Add new item and Edit item form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/161) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-20

## 1. What this touches
Whole-screen 360 px layouts of the Add new item and Edit item form over the My Items list, drawn before the tests (2.4-T5b) and the build (2.4-T5c). Seven states: empty form, keypad, errors on Save, Edit, "Discard changes?", "Couldn't save", "changed on another device". Four are drawn in the Design canvas (empty form, errors, Edit, couldn't save); the rest follow after approval. Approved PNGs go to `layouts/my-items/`. The task also closes the open question of 2.4-T1b: the error texts for empty fields. No code or API changes.

## 2. Data flow
1. Read Story 2.4, the client mockups, DESIGN.md, EXPERIENCE.md and the built screens (Customer form sheet, Company profile banners, My Items list).
2. Draw each state as a whole 360 px screen: the list behind a 45% scrim, the form as a bottom sheet (handle, title, ✕, scrolling fields, sticky Cancel / Save).
3. Fill it with real data: the Edit form shows a long name, $999,999.99, the grey hint and Delete item.
4. After approval, export the PNGs to `layouts/my-items/`.

## 3. Alternatives

### How the form opens
#### Option A: a bottom sheet at 90% over the dimmed list
- **Pros:**
  - The same pattern as the Customer form; the task asks for it.
- **Cons:**
  - The client mockups are full screens with ✕ and only Save.

#### Option B: a full screen, as in the client mockups
- **Pros:**
  - Exactly what the client saw.
- **Cons:**
  - A second pattern for the same kind of form.

### Radio buttons for Type and Tax status
#### Option A: a column of 48 px rows with a round mark
- **Pros:**
  - As in the client mockups and DESIGN.md; the whole row is the tap target.
- **Cons:**
  - The form is longer and scrolls.

#### Option B: pills, as the address labels in the Customer form
- **Pros:**
  - The same style as the only built radio group.
- **Cons:**
  - The built pill is 40 px high (below 48 px) and has no round mark.

## 4. Chosen approach and why
1. **Form: Option A, the 90% sheet.** **Reason:** one pattern for "create or edit a record". Both ✕ and Cancel are drawn, as in the Customer form.
2. **Radio buttons: Option A, rows.** **Reason:** the developer's choice; it follows the client mockups and DESIGN.md. Option B stays the fallback.
3. **Errors:** in words under the field, replacing its helper text (a short form matters on a phone); the first invalid field gets focus. In Edit the grey hint under Unit price stays.
4. **Error texts (proposed):** "Add an item name.", "Enter a price.", "Choose Service or Material.", "Choose Taxable or Not taxable.".
5. **Couldn't save / changed on another device:** the banner from the Company profile at the top of the form (red with Try again, amber with Reload); typed values stay.
6. **Canvas size:** the empty form is 800 px high; errors, Edit and couldn't save are 880, 900 and 1020 px so the whole scrolling form is visible.

## 5. Risks and impact
1. **Differs from the client mockups:** a sheet instead of a full screen, and Cancel next to ✕. Show it at the next demo.
2. **Tall artboards:** the PNGs show the whole scrolling content, not one phone screen. Decide at export whether to keep 800 px crops too.
3. **Two radio styles:** rows differ from the Customer pills, so T5c builds a second radio component.
4. **Item picker (Story 2.5)** reuses this form with a "Save to My Items" checkbox; there is no checkbox component yet, so leave room under Tax status.
5. **Texts not approved:** if the BA changes them, the layouts and `error-messages.ts` (2.4-T1b) change together.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- System font stack from DESIGN.md.
- PNG export for `layouts/`.

## 7. Questions for the BA/QA intern
- **Requirements:** please approve the four error texts above.
- **Requirements:** does a value like "." or "5." need its own message, or does "Enter a price." cover it?
- **Requirements:** is a sheet with ✕ and Cancel / Save acceptable instead of the full-screen form with ✕ and Save?
- **Acceptance criteria:** should the Item name helper stay hidden in the Edit form?
- **Future considerations:** keep the green Taxable chip (still open from the My Items list layouts)?

## 8. Estimate
1 Hour.

- four states and the decisions – 30 min (done);
- keypad, discard and conflict states – 15 min;
- PNG export and review – 15 min.
