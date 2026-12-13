# Design Note: 4.2-T2. Build: Item picker: Choose items
**Task:** [4.2-T2 Item picker: Choose items](https://github.com/Reenbit/camp-2026-mmartsinko/issues/361) (Story 4.2: "Line items on an Estimate", GitHub #245)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
**Client only**, step 3 of 3 of the card (layouts, failing tests, build): the code that makes the failing tests of `design-note-item-picker-choose-items-tests.md` pass and matches the approved layouts in `layouts/estimate-line-items/` (`design-note-item-picker-choose-items-layouts.md`, section 4). **The layouts win over the mockups** (the BA's answer, 2026-12-01: title on the left, no grab handle, separate cards with a square checkbox). The tests are the contract: none of what they expect changes.

Four shared parts change, all in `src/client/src/app/shared/`:
- `items/item-picker/` (rebuilt): the sheet "Choose items", the search, Add new item, the checkbox rows, the limit, Cancel and Save, the toast after Add new item;
- `ui/checkbox/` (new `card` look) and `items/item-form/` (uses it for Save to My Items);
- `ui/toast/` (the white card with the green check, for every toast);
- `items/item-row/` (picker rows only: the badge and the box on the top line at large text).

Outside `shared/`, three callers of the toast get one argument so their failure or "Coming soon" toast shows no check (section 4.3).

**Base.** `task/item-picker-choose-items-build-#361` from `task/item-picker-choose-items-tests-#361`; `origin/feature/4.2-estimate-line-items` had no new commits.

**Not in this task:** the Estimate form that opens the picker, passes `roomLeft` and shows the Line items (4.2-T3); the server limit of 20 (4.2-T1). The picker is still used by nobody, so no screen of the app changes except through the shared toast (section 4.3).

## 2. Data flow
1. The caller (the Estimate form, 4.2-T3) shows `<app-item-picker [items] [roomLeft]="20 - lineItems" (done)>`.
2. The sheet "Choose items" opens with nothing ticked and Save inactive; the focus goes to the body, not to the search, so the phone keyboard stays closed.
3. Typing in the search filters the rows (`searchItems`, My Items order). A tap on a row ticks it (added at the end of the tap order) or unticks it; the ticks are ids, so they survive any search.
4. A tick when the ticks already equal `roomLeft` is not made; the footer shows "You can add N more items." (N = `roomLeft`) above Cancel and Save. An untick hides it again.
5. **Save** emits `done` `{ kind: 'added', items }` in the tap order (name, unit price, type, tax status); **Cancel**, ✕, Esc and the scrim emit `{ kind: 'closed' }` at once. The caller removes the picker.
6. **Add new item** shows the shared form in place of the sheet, Save to My Items ticked on its blue card. Its Save emits `added` with the one new item (the server's answer when ticked, as typed when not). When ticked, the picker also calls `ToastService.show('Saved to My Items.')`; the shell's outlet shows it 6 s in its polite live region, with the check icon.

## 3. Alternatives

### A. The picker's footer: Cancel and Save
#### Option A1: the picker's own two buttons, styled with the shared button mixins
- **Pros:**
  - Save is a plain button with an inactive state; the picker has no `<form>`, no submit and no "Discard changes?" (the tests: Cancel returns `closed` at once).
  - Looks the same as every form footer (`button-secondary`, `button-primary`, 56 px, side by side).
- **Cons:**
  - Two buttons written twice (here and in `form-footer`).
#### Option A2: reuse `app-form-footer`
- **Cons:**
  - Its Save is a form submit with a busy state, and its Cancel asks "Discard changes?" when dirty; both are wrong for the picker, so it would need new inputs for one caller.

### B. How Save is inactive
#### Option B1: `aria-disabled="true"`, the tap ignored in code, the 4.1-T2 grey look
- **Pros:**
  - The button stays in the Tab order and a screen reader reads "Save, dimmed", so a blind user finds it and learns they must tick first.
  - `button-primary`'s `:disabled` means "busy" in this app (keeps its colour); a separate look avoids mixing the two.
- **Cons:**
  - The handler must check it (one line).
#### Option B2: `disabled`
- **Pros:**
  - The browser drops the tap by itself.
- **Cons:**
  - Out of the Tab order; and the shared `:disabled` look is the busy one.

### C. Save to My Items as the card
#### Option C1: a `card` input on the shared checkbox; the `<label>` itself becomes the card
- **Pros:**
  - The label already toggles the box on a tap anywhere on it, so "a tap anywhere on the card" needs no code; the native checkbox, its name and hint stay as they are.
  - One checkbox component in the app (2.5-T2c), the card is only a look.
- **Cons:**
  - The class `card` is fixed by the tests.
#### Option C2: a wrapper card in the item form around the plain checkbox
- **Cons:**
  - A tap on the card's padding outside the `<label>` would not toggle; the tests click the `.card` element itself.

### D. The check icon on the toast
Today the app shows ten toasts. Seven confirm a success ("Saved." on Company profile, Tax & time zone, Change password and the Customer form; "{name} archived."; "{name} restored." twice); **three don't**: "Couldn't open. Check your signal and try again." (the shell's sheet), "Couldn't load. Check your signal and try again." (Choose customer) and "Coming soon" (the bell).
#### Option D1: the check on every toast, drawn once in the shared outlet
- **Pros:**
  - The card's words ("Add the check icon to the shared toast"); no feature code changes.
- **Cons:**
  - A green check next to "Couldn't open…" and "Couldn't load…" tells the Provider the opposite of what happened.
#### Option D2: the check by default; the three non-success toasts ask for no icon
`ToastService.show(message, { icon: false })` for the three; the outlet draws the check unless `icon` is false.
- **Pros:**
  - Every success toast gets the check (the card, the outlet test's `show('Saved.')`); a failure never shows a green check.
  - The look stays in the outlet, one place to change back.
- **Cons:**
  - Three callers outside this task's folders change by one argument (`provider-sheet.service.ts`, `choose-customer.ts`, `screen-header.ts`); their specs don't check the icon, so none changes.
#### Option D3: a variant only for the picker (`show(message, { icon: true })`)
- **Cons:**
  - The card says the shared toast; the outlet test expects the icon on a plain `show('Saved.')`, so it can't pass.

### E. The item row at 200% text (badge and box on the top line)
#### Option E1: in the shared row's existing narrow-width container query, only for checkbox rows
- **Pros:**
  - The layouts' 200% look (badge and box on the top line, the name, price and chip under them at full width) with no new markup; My Items' rows (no `role="checkbox"`) don't change.
  - Takes along the card's deferred "item row at 200% text on 360 px" for the picker.
- **Cons:**
  - The box in the end slot is placed over the card's top-right corner at that width, a little more CSS in the row.
#### Option E2: leave the row as built in 2.5
- **Cons:**
  - The box would sit beside a name squeezed to a few letters per line; doesn't match `item_picker_large_text_360`.

## 4. Chosen approach and why

### 4.1 The picker sheet
1. **Footer: A1; inactive Save: B1.** **Reason:** the picker is not a form; the inactive state stays discoverable.
2. **The sheet:** the shared `app-sheet` (not compact), heading **"Choose items"** on the left with ✕, no handle, 90% high (as 2.5 and the BA's answer). The body: the search field with no visible label, `aria-label="Search items"`, placeholder "Search", no magnifier; under it **Add new item**, full width, 56 px, the secondary button look, always shown; then the screen state ("No items yet" / "Add your first item." for an empty list, "No items found." for no match) and the rows A–Z, 8 px apart. The focus goes to the body on open, as in 2.5 (E2).
3. **The rows:** the shared item row with `selected` (`role="checkbox"`, `aria-checked`), as 2.5; only the end mark changes from the round mark to a 24 px square box (2 px `ink-secondary` border, radius 6 px; ticked: `primary` fill with a white check, the look of the shared checkbox). The ticked row keeps 2.5's light blue fill and blue border. **Reason:** the layouts and the BA's answer (separate cards, square box).
4. **The limit:** the tick past `roomLeft` is refused and a flag shows "You can add N more items." in the footer, above the buttons: `warning-tint`, a 4 px `warning` edge on the left, radius 10 px, 16 px `ink-primary` text. It shows after a refused tick and hides after the next untick (the BA's question 2 is open; the tests check only "after a refused tick"). **Reason:** the layouts (`item_picker_limit_360`), in view next to Save.
5. **The result:** `done` and `ItemPickerResult` stay (tests note B1); `roomLeft` is a required input (A1).

### 4.2 Save to My Items as the card
**C1.** The shared checkbox gets `card = input(false)`; with it the `<label>` gets the class `card`: `primary-tint` fill, radius 10 px, 12 × 16 px padding, the label bold 18 px (`body-strong` type), the hint 16 px grey under it. The fill stays when unticked. The shared item form sets `[card]="true"` on Save to My Items.

**What My Items sees: nothing.** The prompt expects "My Items gets the card too", but the My Items Add new item form never shows Save to My Items: the box shows only with `saveChoice`, which only the picker passes (2.5-T2c: in My Items the item is always saved). So the card appears only in the form opened from the picker. Making My Items show the box would change its behaviour, which the card doesn't ask for. **Reason:** the card asks to "restyle Save to My Items in the shared Add new item form"; that form is shared, the box is the picker's.

### 4.3 The toast
**D2.** The shared outlet draws, before the text, a 24 px green (`success`) circle with a white check, in a `<span aria-hidden="true">`, unless the toast was shown with `{ icon: false }`; every toast becomes a white card (`surface-base`), radius 10 px, the shadow of the layouts as `0 rem(4px) rem(16px) color-mix(in srgb, var(--color-scrim) 12%, transparent)`, the text bold 18 px in `ink-primary`. The outlet stays the polite, atomic `role="status"` live region (already so). **This changes every toast in the app**: the seven success toasts become the white card with the check, the three others the white card without it. The look is in `toast-outlet.ts` and `toast-outlet.scss` only, so going back (or making it the Estimate's only) is one place. **Reason:** the card asks for the check on the shared toast, and a check on a failure would mislead. The outlet's place (16 px above the action bar and the tab bar) doesn't change; its place over the Estimate form's own footer is 4.2-T3's (the layouts note, risk 2).

### 4.4 The row at 200% text
**E1.** Inside the row's `max-width: 20rem` container query, only for `:host(:has(.main[role='checkbox']))`: the button's grid becomes badge on the top line, then the name, then price and chip; the end slot (the box) sits at the top right, in line with the badge. My Items' row is unchanged.

### 4.5 Shared code changed, and what the other screens see
| Shared code | Change | Other screens |
| --- | --- | --- |
| `shared/items/item-picker/` | rebuilt as above | none (no caller yet) |
| `shared/ui/checkbox/` | `card` input and look | none (only the item form uses it) |
| `shared/items/item-form/` | `[card]="true"` on Save to My Items | none: the box shows only from the picker |
| `shared/ui/toast/` | white card, green check icon (unless `icon: false`), bold text | **every toast** of the signed-in app |
| `provider-sheet.service.ts`, `choose-customer.ts`, `screen-header.ts` | only the one argument `{ icon: false }` on their failure or "Coming soon" toast, nothing else | the white card without the check |
| `shared/items/item-row/` | checkbox rows at 200% text | none (My Items rows have no checkbox) |

### 4.6 How to check it by hand
- **Now:** a success toast, for example Save on Tax & time zone: a white card with the green check and bold text, 16 px above the tab bar, at 360 px and at 200% text, and read once by a screen reader; the bell's "Coming soon": the same card with no check.
- **Not now:** the picker and its Save to My Items card can't be opened in the app (the Estimate form wires them in 4.2-T3), and My Items doesn't show the box (4.2). They are checked through the Estimate form after 4.2-T3; until then the specs and the layouts cover them.

### 4.7 PR size
About +500/−200 lines: picker (template, code, styles) ~300, checkbox ~40, toast ~60 with the three callers, item row ~30, this note ~220, `deferred-work.md` a few lines. Under the 1,000 limit: **one PR**, no split; commits: the shared checkbox and toast; the item row and the picker; the note's progress.

## 5. Risks and impact
1. **Every toast changes** before the BA answers "every toast or only the Estimate's" (layouts note, section 7); if only the Estimate's, the default flips in the outlet. Kept in one place. A new failure toast must pass `{ icon: false }`, or it shows a green check.
2. **DESIGN.md says the toast is a dark block with no icon**; the app now differs from it until DESIGN.md is updated (not edited here, by the rules).
3. **My Items doesn't change:** Save to My Items stays only in the form opened from the picker (4.2, approved), so the card can be checked by hand only after 4.2-T3 wires the picker into the Estimate form.
4. **The picker can't be opened by hand** until 4.2-T3: its look at 360 px and 200% is checked only against the layouts by reading the code and in 4.2-T3's QA.
5. **The picker needs `ToastService`** (provided by the shell); a caller outside the shell would fail with `NullInjectorError` (tests note, risk 3).
6. **Inactive Save with `aria-disabled`:** the tap must be ignored in code; a test checks that nothing is returned.
7. **The limit text for N = 1** reads "You can add 1 more items." until the BA answers question 2.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2, SCSS with the design tokens.
- Vitest – 5.0.5, jsdom – 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** should every toast become the white card with the check, or only the Estimate ones (open from the layouts note)? And should the failure toasts ("Couldn't open…", "Couldn't load…") and "Coming soon" keep no icon, as built here?
- **Requirements:** should Save to My Items show in My Items' own Add new item form? Today it shows only from the picker, as built in 2.5.
- The card's three open questions stay open (tests note, section 4.5).

## 8. Estimate
1.5 h, compared with the 2.5-T1b picker build (about 1 h 20 min actual) and the 2.5-T2c Add new item build (about 1 h actual): the picker is rebuilt on the same parts, plus three small shared changes.

- design note – 20 min;
- picker (template, code, styles) – 30 min;
- checkbox card, toast, item row – 15 min;
- checks, reviews, fixes – 20 min;
- manual check of the toast and the handoff – 5 min.

## 9. Progress
### 4.2-T2, step 3 (build)
- **2026-12-01, done** as in section 4, on `task/item-picker-choose-items-build-#361` (from `task/item-picker-choose-items-tests-#361`; `origin/feature/4.2-estimate-line-items` had no new commits): this note (`5360ab6`); the toast with the check and `{ icon: false }` on the three callers (`37e5deb`); the Save to My Items card (`200b6c7`); the picker "Choose items", the row at large text, the spec and deferred work (`a709f0d`); a test of the limit's announcement after bmad-review (`ff8126e`).
- **Changed during the build:** the card label and the toast text are `body-strong` (bold 18 px), not `title` (22 px), as first written in 4.2; the toast's shadow is `rem()` and `color-mix` with `--color-scrim` (decided at the spec); the limit text is re-created on each refused tick so a screen reader says it again, and its status region is always in the page; the box at large text is placed by the picker's own container rule, not `::ng-deep` from the row; inactive Save gets the system's disabled colour in forced colours.
- **Tests:** every 4.2-T2 test passes as written; three tests added (the toast with `icon: false`, the limit hidden after an untick, the limit announced again) and one assertion in `choose-customer.build.spec.ts`. `npm run check`: 140 files, 2,632 tests; `npm audit --omit=dev`: 0 (`--audit-level=high` reports dev-only `cross-spawn` and `minimatch`, from before this task).
- **Differences from the layouts:** none found in the code; the picker can't be opened in the app until 4.2-T3, so its look at 360 px and 200% wasn't checked in a browser. The Docker stack wasn't running, so the manual toast check is left to QA (`D:\Reenbit-Docs\handoff-4.2-T2.md`).
- **Deferred** (`deferred-work.md`): ticked items with Add new item (BA question 1), N = 1 text (2), no room left and Add new item at the limit (3), DESIGN.md's toast and mark, a test for a second `saved`, `{ icon: false }` assertions in the two other developers' specs, the picker's manual check after 4.2-T3.
- **PR size:** +630/−121 in 19 files with this note: one PR.
- **Actual:** about 30 min (2026-12-01, 21:52–22:20), including both stops, the build, two reviews and the handoff; the estimate was 1.5 h.
- **The magnifier in the search (2026-12-02):** the BA's answer of 2 Dec: the picker's search field gets the magnifier, as every other search of the app has (My Items, Customers, Choose customer); this replaces "no magnifier" in section 4.1. The same `app-icon` "search" inside the field on the left, with the same styles as My Items; the placeholder "Search" and the name "Search items" stay. A test checks the magnifier is there and hidden from screen readers. The layouts' PNGs are redrawn with it in the layouts (PR 1): `item_picker`, `item_picker_selected`, `item_picker_limit` and `item_picker_large_text`.

## 10. Review fixes (Nazarii, PR #374)

### 10.1 The review
Nazarii reviewed PR 3/3 (#374) and PR 2/3 (#373):
1. **Ticks are dropped after Add new item:** the picker returned only the new item and closed.
2. **Add new item ignored `roomLeft`:** at the limit, or with `roomLeft` 0, it still returned an item.
3. **`item-picker-result.ts`** still said "added: Add N items was tapped" and "closed: ✕, Esc or the scrim".
4. **`limitReached` duplicated `refusals() > 0`.**

In #373 he also asked for tests of `roomLeft` 0 or below, and of Add new item at the limit.

**The BA's answer of 2 Dec 2026** to the card's questions 1 and 3: after Add new item and Save, the Provider goes back to the picker, where the earlier ticks are kept and the new item is ticked too; Save then returns them all. With no room left, Add new item is inactive. Question 2 (the text for N = 1 and N = 0) is still open.

### 10.2 Decisions
- **After the form's Save** (box ticked or unticked) the form closes and the picker comes back, not the caller. The new item is the first row, right under Add new item, ticked as the last tap; a newer one goes above it. The search is cleared, so it is in view; the earlier ticks stay. "Saved to My Items." still shows when the box was ticked. A one-time item is shown the same way and is in the list only while the picker is open. Unticking it keeps its row. A new item gets a picker-only id (`new-1`, `new-2`, …), so it never matches a catalog id.
- **Closing the form without saving** (Cancel, ✕, Esc, Discard) brings the picker back with the ticks and the search as they were.
- **Save** returns every ticked item, old and new, in tap order; Cancel, ✕, Esc and the scrim return `closed`.
- **The limit counts the new items.** When the ticks reach the room, Add new item is inactive (`aria-disabled`, the inactive look of Save, still found by a screen reader); its tap is refused like a tick past the limit and shows "You can add N more items.". `roomLeft` 0 or below counts as 0: no row ticks and Add new item is inactive. If the caller lowers `roomLeft` while the form is open, the saved item is listed unticked with the limit text. The wording for N = 1 and N = 0 is unchanged (question 2).
- **Point 3:** the comments of `ItemPickerResult` say Save, and Cancel with ✕, Esc and the scrim.
- **Point 4:** one counter, `refusals`, and `limitReached = computed(() => refusals() > 0)`; each refused tap still re-creates the limit text, so it is announced again.
- The inactive look of Save and Add new item is one SCSS mixin in the picker, with no pressed or hover colour whatever the order of the rules.

### 10.3 Changed tests (a change of the requirement)
In `item-picker-add-item.spec.ts` ("save"), each expected the caller to get the new item right after the form's Save; now the picker comes back with the item ticked on top, and the picker's Save returns it:
- "checked: sends the item once and, after the answer, shows the saved item ticked in the picker; Save returns it" (was "…returns it to the caller, which removes the picker");
- "unchecked: sends nothing and shows the typed item ticked in the picker; Save returns it" (was "…returns the typed item to the caller…");
- "checked: shows "Saved to My Items." once…" and "unchecked: shows no toast": the picker is back instead of a result;
- "checked and no connection: …until Try again saves" and "after a failed save, unchecking the box and Save returns the typed item…": the item is returned by the picker's Save;
- "a second Save while the first is on its way sends nothing and one item is added" (was "…returned"): one new row, then Save returns it.

In `item-picker.spec.ts` ("Add new item"), for the same reason:
- "adds one item when Save and a second submit come in the same tick…" (was "returns one item…");
- "adds one item even when the form reports two before the picker shows again" (was "returns one result…").

The stub caller of `item-picker-add-item.spec.ts` now takes the room (20 by default), as the one in `item-picker.spec.ts` does. "ticks every row and shows no limit…" also checks that Add new item stays active. Nothing else in the 4.2-T2 tests changes what it expects.

### 10.4 New tests
- `item-picker-add-item.spec.ts`, "back in the picker after Save": the earlier ticks kept and the saved item ticked, Save returns all in tap order; the same with the box unticked; the new items above My Items, newest first, with the search cleared; a search finds the new item, which stays ticked; a new item from an empty My Items replaces "No items yet"; unticking the new item keeps it; Cancel, ✕ and Esc on the form keep the ticks and the search; Discard keeps the ticks; Cancel in the picker after a new item returns `closed`.
- `item-picker-add-item.spec.ts`, "limit": with room 2, one tick and one new item refuse the next tick and make Add new item inactive; at the limit, a tap on Add new item shows the limit text and opens nothing; the room lowered while the form is open lists the item unticked with the limit text; room 0 and −1: nothing ticks and Add new item opens nothing.
- `item-picker.spec.ts`, "limit": Add new item inactive at the limit but still a named button, active again after an untick; its tap at the limit opens nothing and shows the text again on each tap, and an untick hides it; room 0, −1 and −5: no row ticks, Add new item is inactive, the text says 0.
- `item-picker.spec.ts`, "Add new item": two `saved` reports from the form show "Saved to My Items." once and add one item.

The new tests failed on the code before the fix, except the five that close the form without saving (Cancel, ✕, Esc, Discard), which pin behaviour that already worked.

### 10.5 Review of the fixes
`bmad-review` (adversarial, edge-case, verification-gap) on these changes. **Fixed:** the item listed unticked with the limit text when the room was lowered while the form was open; the id of a new item derived from the list instead of a mutable field; the inactive look kept whatever the rule order; the test helpers match a row by its exact name and read the ticks from the rows; the test name of the newest-first order; four tests (the search over a new item, a new item from an empty My Items, two `saved` reports, the untick after a refused Add new item); comments that said "refused tick". **Deferred** (`deferred-work.md`): the server id of a saved item if the list is ever reloaded while the picker is open; a `roomLeft` raised or `NaN` while open; the empty state and the screen-reader feedback after a new item, with no room left (BA); a save dropped by Cancel and Discard while on its way (from 2.5-T2c). **Not changed:** the room 0 tests stay in both specs, each for its own side (the row and the form).

**The toast over the picker (Nazarii's re-review):** "Saved to My Items." was drawn under the picker (toast `z-index` 2, sheet 10); the toast is now over every sheet, panel and dialog (`z-index` 30) and, while a sheet is open, sits 16 px above its footer, which the topmost sheet publishes in `--sheet-clearance`.

## 11. BUG-022 (#536)

### 11.1 What changed
A tap the picker refuses at the 20-item limit (a tick past `roomLeft`, or **Add new item** at the limit) now shows "An estimate can have up to 20 items." on the Estimate form and "An invoice can have up to 20 items." on the Invoice form, in place of "You can add N more items.". It is the same text that shows under an inactive **Choose items**. The old text is gone from the app. `roomLeft`, the refusal rules, the status region and the look of the flag (section 4.1, point 4) are unchanged; question 2 of section 7 (the text for N = 1 and N = 0) no longer applies, since the text has no N.

### 11.2 Why
The BA's decision of 10 Dec 2026 (BUG-022; Story 4.2, EXPERIENCE.md › Item picker, TC-4.2-05 step 2; for Invoices Story 5.7): the old text sounded like an offer to add more at the very moment adding was refused, and read "1 … items" for N = 1. The new text says why the tap did nothing.

### 11.3 How
- **One source of the text:** `itemsLimitMessageOf(kind)` in `shared/documents/document-views.ts` gives "An estimate…" (the server's `estimate.too_many_items` text from `ERROR_MESSAGES`) or "An invoice…" (`INVOICE_ITEMS_LIMIT_MESSAGE`, now private to the file). The document sheet's text under Choose items, the Item picker's text and the Invoice form's banner for a Save refused with `estimate.too_many_items` all come from it.
- **The picker stays generic:** `ItemPicker` gets a new required input `limitText` and shows it as it is; it knows nothing of Estimates or Invoices. `DocumentFormPage` passes `itemsLimitMessageOf(kind)` as `[limitText]`.
- The 4.2 layout `item_picker_limit.html` (and its title in `canvas.json`) shows the new text.
- Edit invoice (#530, the `feature/5.7-5.8` line) opens the picker through the same `DocumentFormPage`, so it gets the text when main reaches that line; nothing is changed there in this branch.

### 11.4 Files
- `src/client/src/app/shared/documents/document-views.ts`: `itemsLimitMessageOf`.
- `src/client/src/app/shared/documents/document-sheet/document-sheet.ts`: `limitText` from `itemsLimitMessageOf`.
- `src/client/src/app/shared/documents/document-form-page/document-form-page.ts`, `.html`: `itemsLimitText`, passed to the picker and used for the refused Save.
- `src/client/src/app/shared/items/item-picker/item-picker.ts`, `.html`: the `limitText` input.
- `docs/design/epic4/story2/estimate-line-items/project/item_picker_limit.html`, `canvas.json`.
- `layouts/estimate-line-items/item_picker_limit_360.png`: redrawn from the updated `item_picker_limit.html`.

### 11.5 Tests
Changed (the old text was the requirement): in `item-picker.spec.ts` the limit tests and the empty-state test now expect the text the stub caller passes ("An estimate can have up to 20 items."), and the room 0 tests no longer pin the N = 0 wording; in `item-picker-add-item.spec.ts` the three limit tests; in `estimate-form-page.spec.ts` "gives the picker the room left…", which now also checks that the third row stays unticked and that the text is absent before it. Both stub callers bind `[limitText]`.
New: `invoice-form.spec.ts`, "with 18 rows the picker refuses a third tick with "An invoice can have up to 20 items." (BUG-022)". All of these failed on their checks before the fix.
