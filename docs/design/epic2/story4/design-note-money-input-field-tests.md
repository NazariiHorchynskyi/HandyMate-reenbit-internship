# Design Note: 2.4-T3a. Tests: money input field
**Task:** [2.4-T3a Tests: money input field](https://github.com/Reenbit/camp-2026-mmartsinko/issues/155) (Story 2.4: "My Items")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-19

## 1. What this touches
**Client only, tests first.** This task writes the failing Vitest component tests for 2.4-T3b ([#157](https://github.com/Reenbit/camp-2026-mmartsinko/issues/157)): a reusable Unit price field for My Items, the Item picker and later Estimates and Invoices. The rules come from the approved story (`My Items_Stories_2026.11.19.md`, §3.1 "Unit price").

- **Stub** (`src/client/src/app/shared/ui/money-field/money-field.ts`, new): the `MoneyField` component (`app-money-field`) with its inputs and outputs and a bare `<input [id]>`, so each test fails on its own check (decision 5). 2.4-T3b fills it in.
- **Tests** (`src/client/src/app/shared/ui/money-field/money-field.spec.ts`, new): a host component with a Signal Forms `form()`, a `<label>`, a helper text and `app-field-error`, as a page would use the field.

**Not in this task:** the field itself (2.4-T3b), the Add new item and Edit item form (2.4-T5), the required-field error text, and any change to `formatCurrency`.

## 2. Data flow
The tests drive the field the way a browser does: they set the input's text and caret, send an `input` event (or `paste`, `blur`), let the host render, then read the input, the caret and the form model.

1. **Typing.** The field reads the new text, removes the thousands separators and checks the result: digits and at most one decimal point, at most 2 decimal places, at most 999,999.99.
2. **A change that breaks the rule is ignored.** The previous text and caret come back and the form model doesn't change. Cases: a letter, a minus sign, a second decimal point, a third decimal place, and a digit that makes the value above 999,999.99.
   - **Paste:** a pasted text with anything other than digits and one decimal point is ignored: "abc", "-5", and also a formatted amount with "$" or commas, such as "$1,234.50" or "1,234.5" (agreed with the developer on 2026-11-19). A paste of "1234.5" goes through, also over a selected price. A paste of digits that breaks a rule with the text already there ("1234567", ".234" after "12", "9" after "999,999") is ignored too.
   - **Drop and autocorrection** follow the same rule as a paste: a dropped "1,234.5" or an autocorrected word is ignored, and the caret goes back.
   - The caret goes back to where it was wherever the key was typed (the end, the middle, the start), and an ignored key doesn't mark the form as changed.
3. **A change that keeps the rule is accepted.**
   - The text is shown with thousands separators: "1234.5" → "1,234.5" (typed or pasted). "0" is accepted, and the field can be emptied. A leading point is accepted: ".5" stays ".5" while typing. Leading zeros are dropped while typing: "007" shows "7", and "0" stays "0" and "0.5" stays "0.5" (agreed with the developer on 2026-11-19).
   - **Backspace just after a separator** deletes the digit before it: "1,|234" becomes "234", with the caret at the start (agreed with the developer on 2026-11-19). The browser only removes the comma, so the field sees "1234" with `inputType` `deleteContentBackward` and removes the "1" itself.
   - **Delete just before a separator** deletes the digit after it, the same way: "1|,234" becomes "134", with the caret after the "1" (`inputType` `deleteContentForward`; agreed with the developer on 2026-11-19).
   - The caret stays after the typed character when a separator is added. For example "100" with "2" typed after the first "1" becomes "1,200", with the caret after the "2".
   - The form model gets a number (`1234.5`), or `null` when the field is empty, never the formatted text.
   - Zeros after the decimal point stay while typing ("12.0", "12.05", "80.50"), and typing over a selected price replaces it.
   - When deleting a digit removes a separator ("1,2|34" Backspace → "1|34"), the caret stays next to the same digit.
4. **Leaving the field (blur).** The text is completed to 2 decimal places: 80 → 80.00, 80.5 → 80.50, 80.25 → 80.25, 0 → 0.00, 1234.5 → 1,234.50, .5 → 0.50 (agreed with the developer on 2026-11-19), 80. → 80.00, and a lone "." → an empty field with the value `null` (agreed with the developer on 2026-11-20; it was 0.00 before). An empty field stays empty, and the form marks the field as touched.
5. **What the page sees.**
   - A "$" shown before the input and hidden from screen readers; `inputmode="decimal"` for the decimal keypad; US separators whatever the app's locale.
   - A price already in the model is shown formatted ("80.00"), both when the field first renders (the Edit item form) and when the model changes after the Provider typed (a form reset).
   - The input carries the page's `id`, so `<label for>` works.
   - `aria-describedby` lists the helper text, and the error list while errors are shown, with `aria-invalid="true"`; without a helper text it lists only the error, or nothing. That way a screen reader reads the error from `app-field-error` when the field gets focus.

## 3. Alternatives

### Where the field lives and what it renders

#### Option A: a Signal Forms custom control in `shared/ui/money-field/`, the input only
Like `PasswordField`: the component owns the "$" and the `<input>` and implements `FormValueControl`. The page keeps the label, the helper text and `app-field-error`, and passes `inputId`, `hintId`, `errorId` and `errorShown`.
- **Pros:**
  - The same pattern as the existing password field; pages lay out every field the same way.
  - The Add item form, the Item picker and the Estimate line editor can each use their own label and helper text (the Edit form shows a different hint).
- **Cons:**
  - Each page writes the label and the error list itself.

#### Option B: a whole field component with the label, hint and error inside
- **Pros:**
  - Less markup on each page.
- **Cons:**
  - No other field in the app works this way; it would need inputs for every text and for when errors show.

#### Option C: a directive on a plain `<input>`, like `RateInput`
- **Pros:**
  - The smallest amount of code.
- **Cons:**
  - The form model would hold the shown text ("1,234.5"), but the issue asks for a number. Every page would also have to add the "$" itself.

### The form value

#### Option A: `number | null`
- **Pros:**
  - What the issue asks for: a number, or empty. It maps straight to the API's decimal price, and `null` is how the required rule sees "empty".
- **Cons:**
  - "80." and "80" are both `80`, so the field keeps its own shown text next to the value.

#### Option B: the typed text as a string, turned into a number on Save
- **Pros:**
  - Simple, like the Tax rate field.
- **Cons:**
  - Every form that uses the field would parse and validate the text again.

### How the tests simulate typing and pasting

#### Option A: set the input's text and caret, then send `input`
The same way the `RateInput` tests do it. Backspace and Delete are the same event with `inputType` `deleteContentBackward` or `deleteContentForward`. A paste first sends a `paste` event with the clipboard text, as the `PhoneList` tests do; if the field doesn't cancel it, the test puts the text in and sends `input`, as the browser would. The tests check only the shown text and the value, so the field may either cancel a paste or refuse the change after it.
- **Pros:**
  - It covers a typed key, a paste and a phone keyboard's autocorrection the same way. That is what a real phone sends, and it doesn't tie 2.4-T3b to one way of handling it.
- **Cons:**
  - It doesn't use real key events; the tests trust the browser to put the text and the caret in place.

#### Option B: send `keydown` / `beforeinput` events and check `preventDefault`
- **Pros:**
  - Closer to what the issue's words describe ("keystrokes").
- **Cons:**
  - jsdom doesn't insert text for these events. Android keyboards often send no useful `keydown`. It would also force 2.4-T3b to use `beforeinput` only, which misses autocorrection.

### Tests beyond the issue's list

#### Option A: add three small tests
These cover what a Signal Forms control needs and what the Edit item form will rely on:
- a value set in the model is shown formatted (`1234.5` → "1,234.50");
- the input is read-only and disabled when the form says so;
- `focus()` reaches the input, for "focus on the first error".
- **Pros:**
  - The Edit form (2.4-T5) depends on these; they are cheap to write now.
- **Cons:**
  - Slightly beyond the issue's list.

#### Option B: only the issue's list
- **Pros:**
  - Exactly the agreed scope.
- **Cons:**
  - Gaps that 2.4-T5 would find later.

### What the stub renders

#### Option A: an empty template
- **Pros:**
  - Every test fails, as the issue asks.
- **Cons:**
  - Every test fails at the same first line ("renders no `<input>`"), so the test helpers never run against an input, and a mistake in a helper would only show up in 2.4-T3b.

#### Option B: a bare `<input [id]>`
- **Pros:**
  - Each test fails on its own check, so a red test means a missing rule, not a broken helper.
- **Cons:**
  - 3 tests pass against the stub, because a plain input already does what they check: the input has the given id, the field can be emptied, and an empty field stays empty on blur.

## 4. Chosen approach and why
1. **Location and shape: Option A, a custom control in `shared/ui/money-field/`.**  
   **Reason:** it follows `PasswordField` and the rule that `shared/ui/` holds presentational components; several features use it.
2. **Form value: Option A, `number | null`.**  
   **Reason:** the issue asks for a number or empty, and it matches the API.
3. **Simulating input: Option A, text and caret, then `input`.**  
   **Reason:** the same approach as the `RateInput` tests, and the only one that also covers paste and autocorrection.
4. **Extra tests: Option A, the three small Signal Forms tests.**  
   **Reason:** the Edit form needs them, and they cost little now. After the review on 2026-11-20 the tests also cover a price loaded before the first render, a model change after typing, and editing a loaded price.
5. **Stub: Option B, a bare `<input [id]>`.**  
   **Reason:** a failing test then points at a missing rule, not at the test code; agreed with the developer on 2026-11-20. The 3 tests that pass against the stub are named in the PR.

## 5. Risks and impact
1. **CI on a branch with failing tests:** `npm run check` runs the tests, so a PR with only this task is red by design. Merge it together with 2.4-T3b.
2. **jsdom vs a real phone:** jsdom doesn't move the caret or insert text the way a real keyboard does, so the caret test checks only what the field sets after the event. 2.4-T3b needs a manual check on a phone at 360 px.
3. **Floating-point values:** a value such as 0.1 + 0.2 isn't exactly 0.3. The tests compare the model with the typed amount, not with arithmetic results, and the field must not do arithmetic on the text.
4. **Existing functionality:** none. No existing file changes.

## 6. Technologies
- Angular – 22.2.4 (Signal Forms: `form`, `FormField`, `FormValueControl`).
- Vitest – 5.0.5, jsdom – 30.1.3.
- TypeScript – 6.0.3.

## 7. Questions for the BA/QA intern
- **Requirements:** how does the field show a price from the server that breaks the field's rules, for example 1.005 or a negative amount? The tests don't cover it yet.
- **Future considerations:** Estimates and Invoices will use the same field. Is the maximum of 999,999.99 the same there?

## 8. Estimate
3.5 hours.

- Stub with inputs, outputs and `FormValueControl` – 0.25 h;
- Host component and helpers (type, paste, blur, caret) – 0.5 h;
- Ignored keystrokes, paste and accepted input tests – 1 h;
- Formatting, caret, Backspace and model value tests – 1 h;
- Accessibility and Signal Forms tests – 0.5 h;
- Run against the stub, format and lint – 0.25 h.
