# Design Note: 2.5-T2a. Design: Add a new item from the Item picker
**Task:** [2.5-T2a Design: Add a new item from the Item picker](https://github.com/Reenbit/camp-2026-mmartsinko/issues/171) (Story 2.5: "Item Picker")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-23

## 1. What this touches
Whole-screen 360 px layouts of the **Add new item** form opened from the Item picker, drawn before the tests (2.5-T2b) and the build (2.5-T2c). Four states: empty form, errors, "Couldn't save…", and the Estimate with the new Line item. The decimal keypad is the phone's own, so it is not drawn (as in 2.4-T5a). The form is the My Items Add form (2.4-T5a) plus the **Save to My Items** checkbox; the artboards are built from the 2.5-T1a and 2.4-T5a ones, which stay as they are. PNGs go to `layouts/item-picker/`. The note also closes two open questions of 2.5-T2c: how the form opens and where the checkbox sits. No code changes.

## 2. Data flow
1. In the picker, with nothing selected, the Provider taps **Add new item**; the empty form opens with the box ticked. Once an item is selected the button is **Add N items** and there is no way to a new item; the Provider adds the selection first and opens the picker again (Story 2.5).
2. **Save** with an invalid field saves nothing: an error under each invalid field, focus on the first.
3. **Save** with a valid form: the item is added to the Estimate, and also saved to My Items when the box is ticked. If that save fails, nothing is added to the Estimate, so there is no duplicate: a banner "Couldn't save…" with **Try again** shows, typed values stay, and **Try again** and **Save** send the same request. The banner takes the focus (the shared banner can do it), so it scrolls into view.
4. The form and the picker close; the new Line item is at the end of the Estimate. Cancel or ✕ on a changed form asks "Discard changes?" (2.4).

## 3. Alternatives

### How the form opens
#### Option A: its own sheet, shown in place of the picker sheet
- **Pros:**
  - It is the 2.4-T5c form with the same Cancel / Save / ✕ and "Discard changes?"; on the screen it is a sheet over the dimmed Estimate, as the client drew it. Cancel returns to the picker.
- **Cons:**
  - The shared `Sheet` cannot be stacked: each one's `document:focusin` handler pulls the focus back into itself, so two open sheets would fight over it. The picker stays open (it returns nothing) but swaps its own sheet for the form sheet, so its search text lives in the picker, which stays mounted.
#### Option B: the same sheet, a second step with Back
- **Pros:**
  - One sheet and one scrim.
- **Cons:**
  - Back instead of ✕ and Cancel, so the form differs from My Items; the picker must switch contents.

### Where the checkbox sits
#### Option A: under Tax status, inside the scrolling form
- **Pros:**
  - As in the client mock-up `s-newitem`; the footer stays as in My Items; 2.4-T5a left room for it.
- **Cons:**
  - On a short phone it can scroll out of view.
#### Option B: above the footer buttons, fixed
- **Pros:**
  - Always in view.
- **Cons:**
  - Takes about 56 px from the form in every state and makes the footer differ from My Items.

## 4. Chosen approach and why
1. **Form: Option A.** **Reason:** the form already exists with its behaviour. On the screen both options look the same (the client's `s-newitem` shows a sheet over the dimmed Estimate), so this is about behaviour. In the code the picker itself replaces its sheet with the form and keeps the search text, so Cancel brings the sheet back as it was. The Estimate does not know about the form: it gets the new item through the same `added` result as the selected items (Design Note 2.5-T1b), and `closed` as before.
2. **Checkbox: Option A.** **Reason:** as the client drew it. A 48 px row with the label "Save to My Items" and the hint "Untick for a one-time item". It is a new component: the project has no checkbox yet.
3. **Errors, banner, footer:** error texts as in 2.4-T5a ("Add an item name.", "Enter a price.", "Choose Service or Material.", "Choose Taxable or Not taxable."); the red banner shows only when the box is ticked; **Cancel** and **Save** as in My Items (consistent with the other forms, though the client drew only Save). "Discard changes?" is not redrawn: the team agreed to show it as a centred dialog instead of the question in the footer, for all forms, so it is drawn once in its own task. "Changed on another device" does not apply to a new item.
4. **Added state:** the 2.5-T1a placeholder Estimate with two Line items and the new "Gutter cleaning", $120.00, **S**, Taxable, at the end. The active tab is **Jobs**, as in the existing `item_picker_added_360.png` (2.5-T1a): the only place the tab bar shows, because an Estimate is opened from a Job (the issue's "More" is its template text).
5. **Export:** artboards `ItemPicker-AddItem-*-Phone.dc.html` in the 2.5-T1a canvas, PNGs at 1x with headless Chrome, 360×800 for the Estimate state and taller (910, 980, 1120) for the three form states, so the whole scrolling form is visible: `item_picker_add_item_360`, `_errors_360`, `_save_error_360`, `_added_360`.
6. **Sheet look:** as the shared `Sheet` renders it and as the picker under it (2.5-T1a): title on the left, ✕, a divider, 90% high, a 50% scrim, no handle. The 2.4 My Items and 2.1 Customer layouts draw a handle that `Sheet` shows only in its `compact` mode; they are not changed here.

## 5. Risks and impact
1. **Cancel destination:** the client mock-ups don't show it; the developer decided: back to the picker. If the BA disagrees, Option B is the fallback and 2.5-T2b is not yet written.
2. **Two sheets at once:** 2.5-T2c must swap the picker sheet for the form sheet inside the picker, not stack them (see 3, form), and keep the search text in the picker.
   - **Test from 2.5-T1b:** the test that after **Add new item** the "Add item" sheet stays (written when the button did nothing) changes: the picker stays open and returns nothing, but the form replaces the sheet. It is updated in 2.5-T2b.
3. **Differs from the client mock-up:** Cancel next to Save instead of Save only. Show it at the next demo.
4. **Banner out of view:** the banner is at the top of the scrolling form, so after **Save** on a scrolled form it could be missed; 2.5-T2c moves the focus to it (and so scrolls it into view), as the shared banner allows.
5. **Tall artboards:** the three form PNGs show the whole scrolling form (910, 980, 1120 px), not one phone screen; the real sheet is about 720 px high on an 800 px phone, so 2.5-T2c checks the scroll and the checkbox by hand.
6. **New checkbox component:** 2.5-T2c builds it with a 48 px tap row and a focus ring.
7. **Texts not approved:** if the BA changes the error texts, the layouts and `error-messages.ts` change together.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless for the PNG export.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** is **Save** right when the box is unticked and the item is only added to the Estimate?
- **Requirements:** "Untick" is British English; for the US market, should the hint read "Uncheck for a one-time item" (and "checked" in the label text)? The client mock-up says "Untick".
## 8. Estimate
0.9 Hour.

- note and form base – 30 min;
- four states – 15 min;
- PNG export and review – 10 min.
