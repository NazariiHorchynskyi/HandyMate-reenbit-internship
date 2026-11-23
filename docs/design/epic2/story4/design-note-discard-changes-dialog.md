# Design Note: 2.4-T7. Show "Discard changes?" in a confirm dialog instead of the form footer
**Task:** [2.4-T7 Show "Discard changes?" in a confirm dialog instead of the form footer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/193) (Story 2.4: "My Items")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-23

## 1. What this touches
**Front end only.** Today a changed form asks "Discard changes?" by replacing Cancel and Save in its footer (`shared/ui/form-footer/`, 2.4-T5c). Story 2.4 says a "Discard changes?" **dialog** shows, so the question moves into the shared confirm dialog (`app-confirm-dialog`), the centred modal that Archive customer and Delete item already use.

- **`FormFooter`:** Cancel and Save always stay in the footer. On a changed form, Cancel, Esc, ✕ and browser Back open the confirm dialog. Busy and unchanged forms behave as now.
- **Forms:** the change is in the footer only, so the Add new item / Edit item form and the Customer form get it with no change to their own code.
- **`ConfirmDialog`:** no change. The `keepLabel` input the issue asks for was already added by 2.4-T6c (Delete item), together with `actionVariant="danger"`.
- **Tests:** the expectations that look for the question in the footer (`.footer .discard`, Discard inside `.footer`, `role="alert"`) look for it in the dialog (`role="alertdialog"`), keeping every behaviour they check: `form-footer.spec.ts`, `item-form.spec.ts`, `customer-form.spec.ts`, `customers-page.spec.ts`, `my-items-page.spec.ts` (Back).

**Not in this task:** the server, the Item picker's form (2.5, it reuses the footer later), and the other dialogs.

## 2. Data flow
1. **The Provider tries to close a changed form:** Cancel in the footer, ✕ or Esc on the sheet (`closeRequested` → `footer.requestClose()`), or browser Back (the My Items page calls `form.requestClose()`).
2. **`requestClose()` decides,** with the same rules as now: busy → nothing; dialog already open → keep editing (a second Back); changed → `confirming` is set; unchanged → `closed` is emitted at once.
3. **`confirming` shows the dialog** inside the footer (so inside the sheet): title "Discard changes?", sentence "What you typed will be lost.", **Keep editing** (filled blue, first, focused) and **Discard** (white, red border and text). Everything behind it is `inert`; Cancel and Save stay where they are behind the scrim.
4. **Keep editing, Esc or the scrim:** `confirming` is cleared, the dialog goes away and the focus returns to the element that opened it (Cancel, ✕, or the field Esc was pressed in). What was typed stays.
5. **Discard:** the footer emits `closed`; the form closes as today (the My Items page removes the form's history entry).
6. **A request starts while the dialog is open** (`busy`, for example Try again or Reload called from code) or **another action takes over** (`reset()`, Archive customer): `confirming` is cleared and the dialog goes away, as the footer question does now.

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
3. **Wording: title "Discard changes?", sentence "What you typed will be lost.", buttons Discard and Keep editing** (the issue's proposal).  
   **Reason:** the dialog needs one sentence (DESIGN.md "Confirm dialog"); button labels are the ones of Story 2.4.
4. **Focus after Keep editing: B (the dialog's own focus return).**  
   **Reason:** it is what the issue asks ("the focus returns to the form") and needs no code; the Cancel case, which the tests check, still lands on Cancel.
5. **The close rules don't change:** `confirming` stays a `linkedSignal` reset by `busy`, `reset()` stays for Archive customer, and a second `requestClose()` (Back) while the dialog shows is Keep editing.  
   **Reason:** the tests of 2.4-T5b and 2.1-T3 check these behaviours and must keep passing.

## 5. Risks and impact
1. **Shared footer:** both forms change at once. Their test suites guard the close rules; only the selectors change, not what is checked.
2. **Esc handling:** the dialog stops Esc itself, so the sheet's Esc never reaches `requestClose()` while the dialog shows. Today the same Esc meant Keep editing through `requestClose()`; the result is the same, but the path differs.
3. **Two dialogs at once:** Archive customer or Delete item cannot open while the Discard dialog shows (everything behind it is `inert`). Tests that call them from code while the question shows (`customer-form.spec.ts` "Archive customer takes the question away", the Try again / Reload ones) still pass through `reset()` and `busy`; jsdom does not enforce `inert`.
4. **Not testable in jsdom:** colours, the dialog above the sheet on a real screen, and the focus after Back. Checked by hand at 360 px and with the keyboard.

## 6. Technologies
- Angular – 22.2; TypeScript – 6.0; Vitest – 5.0 with jsdom 30; SCSS.

## 7. Questions for the BA/QA intern
None. Confirmed by the BA on 2026-11-23: the wording, the style of **Discard** and **Keep editing**, and the focus going back to the field after Esc and **Keep editing**. `layouts/my-items/item_discard_360.png` was redrawn with the dialog.

## 8. Estimate
2 Hours.

- `FormFooter` template, class and styles (dialog in, footer question out) – 0.5 h;
- Test updates in five spec files – 0.75 h;
- Manual check at 360 px and with the keyboard, `npm run check` – 0.5 h;
- Code comments (`FormFooter`, `ItemForm`, `CustomerForm`) and the client rules line – 0.25 h.
