# Design Note: 2.4-T3b. Add the money input field
**Task:** [2.4-T3b Add the money input field](https://github.com/Reenbit/camp-2026-mmartsinko/issues/157) (Story 2.4: "My Items")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-20

## 1. What this touches
**Client only.** This task builds the Unit price field and makes the 63 tests of 2.4-T3a pass (`money-field.spec.ts`, [#155](https://github.com/Reenbit/camp-2026-mmartsinko/issues/155)). The rules are in the 2.4-T3a design note (`design-note-money-input-field-tests.md`, section 2) and the approved story (§3.1 "Unit price"). The look follows the mockup `s-add.png`: a "$" inside the left end of a normal 56 px input.

- **`shared/ui/money-field/money-field.ts`**: the stub becomes the real `MoneyField` (`app-money-field`), a Signal Forms custom control with the value `number | null`. Its inputs and outputs stay as they are.
- **`shared/ui/money-field/money-text-rules.ts`** (new): pure functions for the field's text, with their own small spec `money-text-rules.spec.ts`:
  - check a text against the rules;
  - add thousands separators;
  - move the caret across the reformatted text;
  - complete the text to 2 decimal places.
- **`shared/ui/money-field/money-field.scss`** (new): the "$" inside the field, tabular numerals.

**Not in this task:**
- the Add new item and Edit item form (2.4-T5c), which is the first page to use the field;
- the required-field error text;
- any change to `formatCurrency` or to the tests of 2.4-T3a.

## 2. Data flow
1. **The field shows the model.** The shown text is derived from the form value:
   - `null` → empty;
   - a number → 2 decimal places with separators, for example `1234.5` → "1,234.50".

   When the value changes because the Provider typed, the text the Provider typed stays as it is ("12.0" stays "12.0", not "12").
2. **Every change arrives as one `input` event**: a key, a paste, a drop, an autocorrection or a deletion. The field reads the new text, the caret and the `inputType`. Just before it, the field records the text and the selection on `beforeinput` (without cancelling it), so it knows exactly what was selected and what went in (code review, 2026-11-20).
   - **Backspace on a selected separator** removes only the separator, which comes back with the formatting; the digit-removal rule below is for a caret with no selection.
   - **Backspace or Delete that removed only a separator** also removes the digit before it (Backspace) or after it (Delete).
   - **Anything inserted** (typed, pasted, dropped or autocorrected) must be digits and decimal points only, so "$", "," and letters are refused, also over a selection where the commas line up ("9,234" pasted over "1,234").
   - The separators are removed and the result is checked: digits and at most one point, at most 2 decimal places, at most 999,999.99. Leading zeros before another digit are dropped ("007" → "7").
3. **A refused change** puts the previous text back with the caret or the selection where it was. The value isn't set, so the form doesn't become dirty.
4. **An accepted change**:
   - The text gets its separators again ("1234.5" → "1,234.5").
   - The caret goes back next to the same digit: the field counts the digits and points before the caret, then finds that position in the new text.
   - The form value becomes the number, or `null` for an empty text. A lone "." is `null` while the Provider is still typing.
5. **Leaving the field (blur)**:
   - The text is completed to 2 decimal places ("80." → "80.00"). A lone "." is emptied instead, and the value stays `null` (agreed with the developer on 2026-11-20).
   - An empty field stays empty.
   - The form is told that the field was touched.
6. **Accessibility**, as in `PasswordField`:
   - `aria-describedby` lists the hint id, then the error id while `errorShown` is true, with `aria-invalid="true"`; ids that weren't given are left out.
   - The "$" is `aria-hidden`.

## 3. Alternatives

### How changes are checked

#### Option A: one `input` handler for every kind of change
- **Pros:**
  - A key, a paste, a drop and a phone keyboard's autocorrection all take the same path. This is the approach the 2.4-T3a tests and `RateInput` use.
  - A refused change is put back before the browser paints, so nothing flashes.
- **Cons:**
  - The `input` event shows only the result, so the field also records the selection on `beforeinput` (not cancelled). Without it (some autofill), it works out what was inserted by comparing the old and the new text.

#### Option B: `beforeinput` with `preventDefault`, plus a `paste` handler
- **Pros:**
  - The browser never shows a refused change.
- **Cons:**
  - `beforeinput` can't be cancelled for every input type (Android keyboards' composition), so an `input` fallback is needed anyway: two paths for one rule.

### How the shown text follows the model

#### Option A: `linkedSignal` from `value`
The shown text is derived from the value. Its computation keeps the previous text when it already stands for the same number.
- **Pros:**
  - It follows the project rule: no `effect` that copies one signal into another.
  - A form reset or an Edit form load shows the new price, and the Provider's "12.0" isn't rewritten.
- **Cons:**
  - The keep-or-replace rule lives in the computation and needs a comment.

#### Option B: an `effect` that writes the text when the value changes
- **Pros:**
  - Easy to read.
- **Cons:**
  - Against the client rules (`.claude/rules/client.md`, Preferences).

### Where the text rules live

#### Option A: pure functions in `money-text-rules.ts`, next to the component
- **Pros:**
  - The rules can be tested without the DOM.
  - The component stays a thin layer of events and signals.
- **Cons:**
  - One more file.

#### Option B: everything inside the component
- **Pros:**
  - One file.
- **Cons:**
  - Caret maths and text rules mixed with event handling.

### Separators and decimals

#### Option A: hand-written US grouping (a regular expression on the whole-number part) and `toFixed(2)` on blur
- **Pros:**
  - Works on half-typed texts such as "1234." and "12.0", which `Intl.NumberFormat` can't keep.
  - Always the US format, whatever the device's locale. The 2.4-T3a test with `LOCALE_ID` `de-DE` checks this.
- **Cons:**
  - A second way to group digits next to `formatCurrency`. `formatCurrency` adds "$", which the field shows separately.

#### Option B: `Intl.NumberFormat('en-US')`
- **Pros:**
  - The same engine as `formatCurrency`.
- **Cons:**
  - It can't format a half-typed text, so the field would still need its own rules for it.

## 4. Chosen approach and why
1. **Checking changes: Option A, one `input` handler.**  
   **Reason:** a single path for every kind of input, and the 2.4-T3a tests were written for it.
2. **Text from the model: Option A, `linkedSignal`.**  
   **Reason:** it follows the client rules and keeps what the Provider typed.
3. **Text rules: Option A, `money-text-rules.ts`.**  
   **Reason:** easy to test and to read.
4. **Separators: Option A, hand-written US grouping.**  
   **Reason:** it has to work on half-typed text, always in US format.

## 5. Risks and impact
1. **Real keyboards:** jsdom doesn't type like a phone. Android keyboards can send composition events, and an iPhone set to a non-US region shows "," instead of "." on the decimal keypad, which the field refuses. This needs a manual check on Android and iOS at 360 px. No page uses the field before 2.4-T5c, so that check happens with 2.4-T5c, or on a temporary page in this task.
2. **Floating point on blur:** `toFixed(2)` can round a value like 1.005 down. The field itself never has more than 2 decimals; only a value set from outside could (an open BA question in the 2.4-T3a note).
3. **Caret on refused changes:** putting the old text back resets the caret in some browsers. The field always sets the caret after it writes the text.
4. **Existing functionality:** none. Only the stub and its folder change; the shared `_fields.scss` mixins are used, not changed.

## 6. Technologies
- Angular – 22.2.4 (Signal Forms `FormValueControl`, `linkedSignal`, `viewChild`).
- TypeScript – 6.0.3.
- Vitest – 5.0.5, jsdom – 30.1.3.
- SCSS with the design tokens and the `field-input` mixin.

## 7. Questions for the BA/QA intern
- **Requirements:** on an iPhone set to a non-US region, the decimal keypad shows "," instead of ".". Should the field read that "," as a decimal point, or is a US-region phone assumed?
- **Requirements:** still open from 2.4-T3a: how does the field show a price from the server with more than 2 decimals or below 0?
- **Testing:** the manual phone check: in this task with a temporary page, or with 2.4-T5c?

## 8. Estimate
5 hours.

- `money-text-rules.ts` and its spec – 1.5 h;
- `MoneyField`: events, `linkedSignal`, caret, blur, accessibility – 2 h;
- Styles from the mockup – 0.5 h;
- Making the 63 tests pass and `npm run check` – 0.5 h;
- Manual check in the browser – 0.5 h.
