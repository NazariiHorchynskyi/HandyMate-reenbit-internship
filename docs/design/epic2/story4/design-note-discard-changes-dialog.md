# Design Note: 2.4-T7. Show "Discard changes?" in a confirm dialog instead of the form footer
**Task:** [2.4-T7 Show "Discard changes?" in a confirm dialog instead of the form footer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/193) (Story 2.4: "My Items")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-23

## 1. What this touches
**Front end only.** Today a changed form asks "Discard changes?" by replacing Cancel and Save in its footer (`shared/ui/form-footer/`, 2.4-T5c). Story 2.4 says a "Discard changes?" **dialog** shows, so the question moves into the shared confirm dialog (`app-confirm-dialog`), the centred modal that Archive customer and Delete item already use.

- **`FormFooter`:** Cancel and Save always stay in the footer. On a changed form, Cancel, Esc, ✕ and browser Back open the confirm dialog. Busy and unchanged forms behave as now.
- **Forms:** the change is in the footer, so the Add new item / Edit item form and the Customer form get it; their templates only pass the sheet's close reason on (`footer.requestClose($event)`).
- **`Sheet`:** `closeRequested` says what asked (`'escape' | 'close' | 'scrim' | 'swipe'`), so the footer can tell Esc from a tap.
- **`ConfirmDialog`:** the `keepLabel` input the issue asks for was already added by 2.4-T6c (Delete item), together with `actionVariant="danger"`. It now reads the element to give the focus back to at its first render, not when it is created (found in review, see section 4, point 6).
- **`MyItemsPage`:** Back while the Delete item dialog shows over the form is Keep item (found in review). The ⋮ menu and the Delete item dialog opened from it get the same history entry as the form, so Back closes them and stays on My Items instead of going to More (asked for during this task; it changes the Back behaviour of 2.4-T6c).
- **Tests:** the expectations that look for the question in the footer (`.footer .discard`, Discard inside `.footer`, `role="alert"`) look for it in the dialog (`role="alertdialog"`), keeping every behaviour they check: `form-footer.spec.ts`, `item-form.spec.ts`, `customer-form.spec.ts`, `customers-page.spec.ts`, `my-items-page.spec.ts` (Back).

**Not in this task:** the server, the Item picker's form (2.5, it reuses the footer later), and the other dialogs.

## 2. Data flow
1. **The Provider tries to close a changed form:** Cancel in the footer, ✕ or Esc on the sheet (`closeRequested` → `footer.requestClose(reason)`), or browser Back (the My Items page calls `form.requestClose()`).
2. **`requestClose()` decides,** with the same rules as now: busy → nothing; dialog already open → keep editing (a second Back); changed → `confirming` is set; unchanged → `closed` is emitted at once.
3. **`confirming` shows the dialog** inside the footer (so inside the sheet): title "Discard changes?", sentence "Your changes will be lost.", **Keep editing** (filled blue, first, focused) and **Discard** (white, red border and text). Everything behind it is `inert`; Cancel and Save stay where they are behind the scrim.
4. **Keep editing, Esc or the scrim:** `confirming` is cleared, the dialog goes away and the focus returns to the field Esc was pressed in, or to Cancel after anything else (Cancel, ✕, Back). What was typed stays.
5. **Discard:** the dialog goes away first; after that render the footer emits `closed` and the form closes as today (the My Items page removes the form's history entry), so nothing is `inert` when the sheet gives the focus back to its opener.
6. **A request starts while the dialog is open** (`busy`, for example Try again or Reload called from code) or **another action takes over** (`reset()`, Archive customer): `confirming` is cleared and the dialog goes away, as the footer question does now. If the focus is left on nothing, Cancel takes it, or the sheet while Cancel is disabled.
7. **Back while the Delete item dialog shows over a changed Edit form:** the page closes the Delete dialog (Keep item) and the form stays; the next Back asks "Discard changes?".
8. **The ⋮ menu and its Delete item dialog:** opening the menu adds one history entry, as the form does. **Edit** and **Delete item** in the menu keep that entry for the form or the dialog. Back closes the menu, or is Keep item in the dialog (nothing while its `DELETE` is on its way), and stays on My Items. When the last thing over the list closes another way (scrim, Keep item, a finished delete, Cancel), the page goes back over the entry, so the next Back reaches More.

## 3. Alternatives

### Where the dialog lives
#### Option A: in the `FormFooter` template
- **Pros:**
  - One place; both forms and the later Item picker form get it with no change.
  - The footer already owns the close rules (`requestClose`, `busy`, `reset`), so they stay in one class.
  - The footer is inside the sheet, which is what the confirm dialog needs (the sheet's focus guard leaves it alone, see the Delete item note, 2.4-T6c).
- **Cons:**
  - The footer, a "row of buttons", now also renders a modal.
#### Option B: in each form, next to Archive / Delete dialogs, driven by an output of the footer
- **Pros:**
  - The footer stays a plain row of buttons.
- **Cons:**
  - The same dialog markup and wiring in every form; the close rules are split between the footer and the form.

### Style of Discard
#### Option A: the default style (Discard filled blue on top, Keep editing outlined below), as Archive customer
- **Pros:**
  - The default of the dialog; no input to set.
- **Cons:**
  - The blue, most visible button is the one that loses data; the opposite of what the footer shows now.
#### Option B: `actionVariant="danger"` (Keep editing filled blue on top, Discard white with red border and text below), as Delete item
- **Pros:**
  - The safe choice is the big blue one and comes first, in the DOM too; same colours as the footer today, so the Provider sees no change of meaning.
  - UX-DR15 treats an action that loses data as destructive; Delete item already looks like this.
- **Cons:**
  - None found beyond a one-line input.

### Where the focus goes after Keep editing
#### Option A: always to Cancel, as now
- **Pros:**
  - Same as today; the current test passes as is.
- **Cons:**
  - After Esc in a field, the Provider has to find the field again.
#### Option B: back to the element that had it before the dialog (what `ConfirmDialog` already does on destroy)
- **Pros:**
  - No code: the dialog does it. Cancel → Cancel, ✕ → ✕, Esc in a field → that field.
- **Cons:**
  - After browser Back the focus may be on `<body>` (nothing to return to); the sheet's focus guard then takes it into the sheet on the next Tab.

## 4. Chosen approach and why
1. **Where the dialog lives: A (in `FormFooter`).**  
   **Reason:** one change covers every form that uses the footer, and the close rules stay in one class.
2. **Style of Discard: B (`actionVariant="danger"`), the buttons stacked, Keep editing on top.**  
   **Reason:** Discard loses what was typed, which is destructive; it matches Delete item and the colours of the footer today. Stacked buttons were confirmed by the BA for Delete item (2.4-T6c, decision 8).
3. **Wording: title "Discard changes?", sentence "Your changes will be lost.", buttons Discard and Keep editing.**  
   **Reason:** the dialog needs one sentence (DESIGN.md "Confirm dialog"); button labels are the ones of Story 2.4. The issue proposed "What you typed will be lost.", but a change can be a radio pick, a label or an added row, where nothing was typed (found in review).
4. **Focus after Keep editing: B for Esc, A for everything else.** The footer focuses Cancel before it opens the dialog unless the sheet says the reason was Esc, so the dialog gives the focus back to Cancel or to the field.  
   **Reason:** after Esc in a field the Provider goes on typing (confirmed by the BA). A tap on Cancel or ✕ does not focus the button on every phone (iOS Safari), and Back focuses nothing, so B alone would put the focus back in a field and open the keyboard (found in review).
5. **The close rules don't change:** `confirming` stays a `linkedSignal` reset by `busy`, `reset()` stays for Archive customer, and a second `requestClose()` (Back) while the dialog shows is Keep editing.  
   **Reason:** the tests of 2.4-T5b and 2.1-T3 check these behaviours and must keep passing.
6. **Review fixes in shared code:** `ConfirmDialog` reads its opener at the first render and ignores focus before it, so a dialog that replaces another in one render returns the focus to an element that still exists; the My Items page treats Back over the Delete item dialog as Keep item, so two dialogs never stack.  
   **Reason:** without them the focus is lost, or both dialogs are `inert` and cannot be tapped.
7. **Back over the ⋮ menu and its dialog closes them,** with one history entry for whatever is open over the list (the form's entry of 2.4-T5c, extended; the `history.state` key is unchanged).  
   **Reason:** Back left My Items while the menu or its dialog was open, unlike the form, and the Provider expects Back to close what is on top (asked for during this task).

## 5. Risks and impact
1. **Shared footer:** both forms change at once. Their test suites guard the close rules; only the selectors change, not what is checked.
2. **Esc handling:** the dialog stops Esc itself, so the sheet's Esc never reaches `requestClose()` while the dialog shows. Today the same Esc meant Keep editing through `requestClose()`; the result is the same, but the path differs.
3. **Two dialogs at once:** Archive customer, Try again and Reload cannot be tapped while the Discard dialog shows (everything behind it is `inert`); the tests now check that they are `inert`. `reset()` and `busy` still close the dialog and are tested in `form-footer.spec.ts`. jsdom does not enforce `inert`, so a test of focus after Discard refuses focus under `inert` itself.
4. **Back behaviour of 2.4-T6c changes:** Back with the ⋮ menu or its Delete item dialog open no longer leaves My Items. The history code is shared with the form's entry, so the form's Back tests (2.4-T5c) guard it, and new tests cover the menu, the dialog, a `DELETE` on its way and each way of closing.
5. **Not testable in jsdom:** colours, the dialog above the sheet on a real screen, and the focus after Back. Checked by hand at 360 px and with the keyboard.

## 6. Technologies
- Angular – 22.2; TypeScript – 6.0; Vitest – 5.0 with jsdom 30; SCSS.

## 7. Questions for the BA/QA intern
None. Confirmed by the BA on 2026-11-23: the wording, the style of **Discard** and **Keep editing**, and the focus going back to the field after Esc and **Keep editing**. `layouts/my-items/item_discard_360.png` was redrawn with the dialog.

After the review the sentence changed to "Your changes will be lost." (section 4, point 3); the BA is to be told.

## 8. Estimate
2 Hours.

- `FormFooter` template, class and styles (dialog in, footer question out) – 0.5 h;
- Test updates in five spec files – 0.75 h;
- Manual check at 360 px and with the keyboard, `npm run check` – 0.5 h;
- Code comments (`FormFooter`, `ItemForm`, `CustomerForm`) and the client rules line – 0.25 h.
