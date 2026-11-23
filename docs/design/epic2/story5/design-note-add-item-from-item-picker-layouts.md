# Design Note: 2.5-T2a. Design: Add a new item from the Item picker
**Task:** [2.5-T2a Design: Add a new item from the Item picker](https://github.com/Reenbit/camp-2026-mmartsinko/issues/171) (Story 2.5: "Item Picker")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-23

## 1. What this touches
Whole-screen 360 px layouts of the **Add new item** form opened from the Item picker, drawn before the tests (2.5-T2b) and the build (2.5-T2c). Five states: empty form, Unit price with the keypad, errors, "Couldn't save…", and the Estimate with the new Line item. The form is the My Items Add form (2.4-T5a) plus the **Save to My Items** checkbox; the artboards are built from the 2.5-T1a and 2.4-T5a ones, which stay as they are. PNGs go to `layouts/item-picker/`. The note also closes two open questions of 2.5-T2c: how the form opens and where the checkbox sits. No code changes.

## 2. Data flow
1. In the picker, with nothing selected, the Provider taps **Add new item**; the empty form opens with the box ticked.
2. **Save** with an invalid field saves nothing: an error under each invalid field, focus on the first.
3. **Save** with a valid form: the item is added to the Estimate, and also saved to My Items when the box is ticked. If that save fails, a banner "Couldn't save…" with **Try again** shows; typed values stay.
4. The form and the picker close; the new Line item is at the end of the Estimate. Cancel or ✕ on a changed form asks "Discard changes?" (2.4).

## 3. Alternatives

### How the form opens
#### Option A: its own sheet on top of the picker
- **Pros:**
  - It is the 2.4-T5c form with the same Cancel / Save / ✕ and "Discard changes?"; Cancel returns to the picker with its search kept.
- **Cons:**
  - Two sheets one over the other in the code, and ✕ closes only the form.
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
  - With the keypad open it can scroll out of view.
#### Option B: above the footer buttons, fixed
- **Pros:**
  - Always in view.
- **Cons:**
  - Takes about 56 px from the form in every state and makes the footer differ from My Items.

### The keypad state
#### Option A: draw a simplified decimal keypad
- **Pros:**
  - Shows that the field and **Save** stay in view with a keypad taking about 40% of the screen; the issue lists this state.
- **Cons:**
  - The keypad is the phone's own, so the drawing is only a reference.
#### Option B: skip it, as in 2.4-T5a
- **Pros:**
  - Less work.
- **Cons:**
  - The layout with the keypad is never checked; the issue's "Done when" changes to four states.

## 4. Chosen approach and why
1. **Form: Option A.** **Reason:** the form already exists with its behaviour, and the picker keeps its search. On the screen both options look the same (the client's `s-newitem` shows a sheet over the dimmed Estimate), so this is about behaviour.
2. **Checkbox: Option A.** **Reason:** as the client drew it. A 48 px row with the label "Save to My Items" and the hint "Untick for a one-time item". It is a new component: the project has no checkbox yet.
3. **Keypad: Option A.** **Reason:** the issue asks for it. A grey iOS decimal pad (the client mock-ups use an iPhone), the footer above it.
4. **Errors, banner, footer:** error texts as in 2.4-T5a ("Add an item name.", "Enter a price.", "Choose Service or Material.", "Choose Taxable or Not taxable."); the red banner shows only when the box is ticked; **Cancel** and **Save** as in My Items. Discard and "changed on another device" are not redrawn.
5. **Added state:** the 2.5-T1a placeholder Estimate with two Line items and the new "Gutter cleaning", $120.00, **S**, Taxable, at the end. The active tab is **Jobs** as in 2.5-T1a (the issue says More).
6. **Export:** artboards `ItemPicker-AddItem-*-Phone.dc.html` in the 2.5-T1a canvas, PNGs 360×800 (taller where the form does not fit) with headless Chrome: `item_picker_add_item`, `_keypad`, `_errors`, `_save_error`, `_added`.

## 5. Risks and impact
1. **Cancel destination:** the client mock-ups don't show it; we draw "back to the picker". If wrong, Option B is the fallback and 2.5-T2b is not yet written.
2. **Differs from the client mock-up:** Cancel next to Save instead of Save only. Show it at the next demo.
3. **New checkbox component:** 2.5-T2c builds it with a 48 px tap row and a focus ring.
4. **Keypad is not the real one:** Android keyboards differ; 2.5-T2c checks the form on a real phone.
5. **Texts not approved:** if the BA changes the error texts, the layouts and `error-messages.ts` change together.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless for the PNG export.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Requirements:** is a form with Cancel and ✕ next to Save acceptable instead of Save only?
- **Requirements:** keep the hint "Untick for a one-time item" (in the mock-up, not in Story 2.5)?
- **Acceptance criteria:** is **Save** right when the box is unticked and the item is only added to the Estimate? Is the active tab Jobs or More?

## 8. Estimate
1 Hour.

- note and form base – 30 min;
- five states – 20 min;
- PNG export and review – 10 min.
