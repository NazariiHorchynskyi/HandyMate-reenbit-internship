# Design Note: 2.4-T6a. Design: Delete an item
**Task:** [2.4-T6a Design: Delete an item](https://github.com/Reenbit/camp-2026-mmartsinko/issues/164) (Story 2.4: "My Items")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-20

## 1. What this touches
Whole-screen 360 px layouts of the Delete an item flow, drawn before the tests (2.4-T6b) and the build (2.4-T6c). Five states: the confirm dialog over the My Items list (from the item menu), over the Edit item form, with a 100-character name, the list after a failed delete, and the list after Delete. The artboards are copies of the My Items artboards (2.4-T4a, 2.4-T5a) in the same Design canvas folder; the approved PNGs go to `layouts/my-items/`. No code or API changes.

## 2. Data flow
1. **From the menu:** ⋮ on a row → the item menu → **Delete item**. The menu closes and the dialog opens over the list.
2. **From the Edit form:** **Delete item** at the bottom of the form → the dialog opens over the form; the form stays open behind it.
3. The dialog: "Delete {Item name}?", "Documents already created keep this line.", **Keep item** and **Delete**. Focus starts on **Keep item**. Keep item, Esc and the scrim close the dialog; nothing is sent.
4. **Delete** → DELETE `/api/catalog-items/{id}` with a spinner on Delete.
   - Success: the dialog (and the form) closes; the Provider is on My Items without the item; no toast.
   - 404 (already deleted on another device): treated as success, the item just disappears; no message.
   - Network or server error from the menu: the dialog closes; the list shows the danger banner "Couldn't save. Check your signal and try again." with **Try again**; the item stays in the list. Try again sends DELETE again.
   - Network or server error from the form: the dialog closes; the form stays open with the same banner and **Try again** at its top (not drawn, see 4.6).

## 3. Alternatives

### The button layout in the dialog
#### Option A: stacked, as the shared confirm dialog
- **Pros:**
  - The same dialog as Archive customer; no new layout in `confirm-dialog`.
  - Long labels and 200% text never squeeze two buttons into one line.
- **Cons:**
  - Differs from the BA mockups and DESIGN.md ("Destructive actions": side by side, Keep on the left).

#### Option B: side by side, as the BA mockups
- **Pros:**
  - Exactly what the BA drew and DESIGN.md describes.
- **Cons:**
  - A second layout in the shared dialog; at 360 px each button is about 134 px wide and must stack again at large text.

### Where the danger and the label come from
#### Option A: inputs on the shared confirm dialog
- **Pros:**
  - One dialog for the whole app; Archive keeps its look by default.
- **Cons:**
  - The shared component changes in 2.4-T6c and its tests grow.

#### Option B: a separate delete dialog
- **Pros:**
  - The shared dialog is not touched.
- **Cons:**
  - Focus trap, `inert` and Esc handling copied twice.

## 4. Chosen approach and why
1. **Buttons: Option A, stacked.** **Keep item** on top (filled blue), **Delete** under it (white, 2 px red border, red text), both full width. **Reason:** the developer's choice: the same dialog as the rest of the app, and the safe choice is the first and the focused one. The difference from the BA mockups and DESIGN.md is a question in section 7.
2. **Dialog parameters: Option A.** **Reason:** one shared dialog. Work for 2.4-T6c, not done here: the shared `confirm-dialog` gets a label input for the keep button (default "Keep it", so Archive does not change) and a variant for the action button (default primary; "danger" gives the white button with the red border and text), and an order where the keep button is on top for the danger variant. Archive customer must look the same after the change.
3. **Text sizes: from 16 px, as in the shared dialog and Andriy's layouts.** **Reason:** DESIGN.md's 17 px title and 13.5 px text break its own "nothing below 16 px" rule.
4. **Scrim: as the code renders it.** From the menu: the 50% dialog scrim over the list (the menu sheet is closed). From the form: the dialog scrim over the 45% sheet scrim, so the list behind is darker. **Reason:** the layouts show what 2.4-T6c will really build.
5. **Long name:** the title wraps over several lines and is never cut (`overflow-wrap: anywhere`, already in the shared dialog). **Reason:** similar names must stay distinguishable; names are limited to 100 characters.
6. **Failed delete:** the banner "Couldn't save. Check your signal and try again." with **Try again**, the same short text as a failed restore of a customer; "Nothing you typed is lost." is left out because nothing was typed. On the list it sits at the top of the content, above Search. From the form the banner sits at the top of the form, as in `item_save_error`; described here only, not drawn.
7. **After Delete:** the list without the item, no toast, scroll position kept. **Reason:** the item disappearing is the confirmation (the card asks for no toast).
8. **Form:** the Edit form is the 90% sheet, as in Andriy's layouts, not the BA's full screen.
9. **Artboards:** copies of `MyItems-Menu-Phone.dc.html` and `MyItems-Form-Edit-Phone.dc.html` with new names; Andriy's files stay as they are. PNGs are 1x, 360 px wide, exported with headless Chrome (it gives the same pixels as Andriy's existing PNGs). The form state is drawn at 800 px (one phone screen), because the dialog covers the middle of the screen.

## 5. Risks and impact
1. **Shared dialog change (2.4-T6c):** new inputs on `confirm-dialog` can change Archive customer if the defaults are wrong; its existing tests must stay green.
2. **Differs from the BA mockups and DESIGN.md:** stacked buttons, the 16 px sizes and the sheet form. If the BA keeps side by side, both the layouts and the dialog change.
3. **Delete from the form after a failure:** not drawn; 2.4-T6b tests take it from this note.
4. **Item picker (Story 2.5):** a deleted item must also disappear there; nothing to draw now.
5. **Documents already created:** they keep their copy of the line, so nothing changes in Estimates or Invoices.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless (`--window-size=360,<h> --force-device-scale-factor=1`) for the PNG export.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Requirements:** the dialog is drawn with stacked buttons (Keep item on top, Delete under it) as the app's shared confirm dialog, not side by side as in the MI19 mockups and DESIGN.md "Destructive actions". Is that acceptable, and will DESIGN.md be updated?
- **Requirements:** DESIGN.md gives the dialog a 17 px title and 13.5 px grey text; the layouts use 16 px and more ("nothing below 16 px"). Please confirm.
- **Acceptance criteria:** after a failed delete from the Edit form, the form stays open with the banner and Try again. Is that right?

## 8. Estimate
1.5 Hours.

Andriy's closest tasks, 2.4-T4a and 2.4-T5a, were estimated at 1 hour each for 8 and 6 states (no actual time recorded). This task has fewer states (5) but adds a reproducible export and the shared-dialog differences.

- design note and decisions – 30 min;
- five artboards from Andriy's copies – 40 min;
- PNG export and review – 20 min.

## 9. Progress
### 2.4-T6a
- **2026-11-20, done** as in section 4, on `task/delete-item-design-#164` (from `feature/2.4-my-items`):
  - this note (`87f3082`);
  - five artboards copied from `MyItems-Menu-Phone` and `MyItems-Form-Edit-Phone` (Andriy's files unchanged), five boards and a Decisions note added to `canvas.json`, and the PNGs (`b02a680`): `item_delete_confirm_from_menu_360`, `item_delete_confirm_from_form_360`, `item_delete_confirm_long_name_360`, `item_delete_error_360`, `item_deleted_360`, all 360×800 at 1x.
- **Export:** Chrome headless at 360×800, scale 1; the same command gives Andriy's `my_items_menu_360.png` pixel for pixel.
- **Left for 2.4-T6c:** the keep label and the danger variant on `confirm-dialog` (4.2). **Open:** the three BA questions in section 7.
- **Actual:** about 50 min (2026-11-20, 14:01–14:50), including the reviews and this note; the estimate was 1.5 h.
