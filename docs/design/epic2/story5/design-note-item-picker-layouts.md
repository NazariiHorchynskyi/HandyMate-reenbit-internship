# Design Note: 2.5-T1a. Design: Item picker sheet
**Task:** [2.5-T1a Design: Item picker sheet](https://github.com/Reenbit/camp-2026-mmartsinko/issues/168) (Story 2.5: "Item Picker")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-23

## 1. What this touches
Whole-screen 360 px layouts of the Item picker sheet, for the build (2.5-T1c). The tests (2.5-T1b) were written before these layouts and already fix the words; the layouts use them as they are. Six states: nothing selected, two selected, a new search with the selection kept, no findings, an empty catalog, and the placeholder Estimate screen after **Add 3 items**. The artboards go to a new Design canvas, `docs/design/epic2/story5/item-picker/project/`, built from copies of the parts of Andriy's My Items artboards (2.4-T4a, 2.4-T5a); his files stay as they are. The approved PNGs go to `layouts/item-picker/`. No code or API changes.

## 2. Data flow
1. On the placeholder Estimate screen the Provider taps **Add item** in Line items; the picker sheet slides up over the dimmed screen.
2. The sheet shows **Search items** and the My Items rows in My Items order, each with an empty selection mark, and **Add new item** (outlined) at the bottom.
3. A tap on a row (or on its mark) selects it: the row turns light blue with a blue border and the mark gets a check. The button becomes **Add 1 item** / **Add N items** (filled blue).
4. Typing in Search filters the rows; selected rows stay selected while hidden, and the button keeps counting them. No match → "No items found."; an empty catalog → "No items yet. Add your first item."; both with **Add new item** while nothing is selected.
5. **Add N items** closes the sheet; the Estimate shows each item as a new Line item, in selection order, with its badge, name, price and tax status. ✕ closes it with nothing added.

Sample data: 9 items with made-up names, two names over three lines, $999,999.99 and both tax statuses, so the layouts show scrolling and that nothing is cut.

## 3. Alternatives

### The sheet
#### Option A: the default shared sheet, 90% high
- **Pros:**
  - What the card asks for and what `Sheet` renders today: title on the left, ✕, a scrolling body, a footer that stays in view.
  - The height never changes while the Provider types in Search.
- **Cons:**
  - No grab handle and no centred title, unlike the BA's `p1`–`p3`.
#### Option B: the `compact` sheet (handle, centred title, swipe)
- **Pros:**
  - Looks like the BA's mock-ups.
- **Cons:**
  - As high as its content: the sheet jumps on every search and shrinks to a strip for "No items found.".

### The selection mark
#### Option A: a 24 px circle in a 48 px end column, the ring in `border-strong`
- **Pros:**
  - The ring meets the 3:1 rule for non-text indicators (about 4.8:1 on white).
  - The column is as wide as the ⋮ column on My Items, so the row text wraps at the same place in both lists.
- **Cons:**
  - A darker ring than DESIGN.md and the BA draw.
#### Option B: as DESIGN.md, the ring in `border-default`
- **Cons:**
  - About 1.6:1 on white: the empty mark is hard to see outdoors, against DESIGN.md's own contrast rule.

### The button change
#### Option A: one footer button whose look changes
- **Pros:**
  - Same place, width and height; both looks have a 2 px border (blue on white, or blue on blue), so nothing moves by a pixel.
- **Cons:**
  - None for the layout.
#### Option B: two buttons, one hidden
- **Cons:**
  - Two elements in the same place; a slip shows both or none.

## 4. Chosen approach and why
1. **The sheet: Option A, the default 90% sheet.**  
   **Reason:** a steady height while searching, and the layouts show what 2.5-T1c builds with the shared `Sheet`. The sheet starts at 80 px (90% of 800), title "Add item" on the left, ✕ on the right, a divider under the header. The body holds the Search field (visible label "Search items", placeholder "Item name", the search icon, as on My Items) and the rows; the footer holds the one button. The scrim is 50%, as the code renders it.
2. **The mark and the selected row: Option A.**  
   - Not selected: a white 24 px circle with a 2 px `border-strong` (#6B7480) ring. Selected: a filled `primary` (#1F5FBF) circle with a white check (white on blue is about 6:1).
   - The selected row: `primary-tint` (#E8F0FC) fill and a 2 px `primary` border, the same look as the pressed row on My Items; the badge circle turns white on it.
   - **The badge colours, a team decision** (Andriy's proposal, agreed with the BA): **S** stays blue, `primary` #1F5FBF on `primary-tint` #E8F0FC, also on the white circle of a selected row; **M** is orange, `warning` #8A5A00 on `warning-tint` #FFF4D6 (about 5.4:1). On a selected row the M letter is **#B54708** on the white circle (5.43:1; 4.74:1 against the row's #E8F0FC fill): a new Material badge colour that is not in DESIGN.md. The letter still carries the meaning; the colour only helps to tell them apart.
   - The check and the screen reader's "checked" carry the meaning, not the colour: the fill and the border repeat it.
   - The mark sits in the shared row's end slot, where My Items has ⋮, centred in a 48 px column; a tap on it does the same as a tap on the row.
3. **The button: Option A.** **Add new item** is white with a 2 px blue border and blue text; **Add N items** is filled blue with white text. Full width, 56 px as on My Items, the same position in every state.  
   **Reason:** the change never moves the list or the footer.
4. **The placeholder Estimate screen:** a header with ← Back and "New estimate", a Customer card ("Customer" over a made-up name and address), a "Line items" section, and the 64 px tab bar. Empty: only **Add item** (outlined, full width), no text. In `item_picker_added`: three Line item cards in selection order, each with the badge, name, price and tax chip as in the shared row (no mark, no ⋮), then **Add item** under them. It is only a reference for Epic 4; quantity, totals and tax belong to the Estimate editor.
5. **Differences, recorded here:**
   - **From DESIGN.md "Selection mark":** the empty ring is `border-strong`, not `border-default` (contrast; 4.2).
   - **From the shared row:** the badge turns white on a selected row (DESIGN.md and the BA draw it so; the row today keeps it light blue). A small style change in 2.5-T1c together with `selected`.
   - **From DESIGN.md "Type badge", the BA's mock-ups and the My Items layouts:** the M badge is orange, not blue, and on a selected row it uses #B54708, a colour DESIGN.md doesn't have (the team decision in 4.2).
   - **From the BA's `p4`:** "New estimate" instead of "‹ Job · Estimate E-0007", "Line items" instead of "Items", and a made-up Customer.
   - **From the card:** the active tab is **Jobs**, not More, because an Estimate is opened from a Job. Under the 90% sheet the tab bar is covered, so it shows only in `item_picker_added`.
   - **From the BA's `p1`–`p3`:** no handle and a left title (4.1); the Search label above the field; the tax chip on the price line, as in the shared row.
6. **Canvas and export:** a new canvas `docs/design/epic2/story5/item-picker/project/` with its own `canvas.json` and six `ItemPicker-*-Phone.dc.html` artboards built from copied parts of Andriy's My Items artboards. PNGs at 360×800, scale 1x, with headless Chrome, as in 2.4-T6a.

## 5. Risks and impact
1. **The shared row changes in 2.5-T1c:** the white badge and the selected look must not change My Items, where `selected` is not set. The orange M badge is in the shared row, so it changes My Items too; Andriy's My Items PNGs still show a blue M.
2. **Differs from DESIGN.md and the BA's mock-ups** (4.5): if the BA keeps the light ring, the handle or "Estimate E-0007", the layouts change, not the tests.
3. **Mark outside the row's button:** a tap on the mark must toggle too (Design Note 2.5-T1b, 4.2); jsdom can't check it, so 2.5-T1c checks it by hand.
4. **Large text:** the 48 px mark column and the chip under the price at narrow widths are drawn only at the default size; 2.5-T1c checks 200%.
5. **2.5-T2a** draws **Add new item**'s form over the same placeholder Estimate screen; it reuses these artboards.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless (`--window-size=360,800 --force-device-scale-factor=1`) for the PNG export.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
None. The differences in 4.5 don't block the build.

## 8. Estimate
1.25 Hours.

Compared with 2.4-T6a (5 layouts from copies of Andriy's artboards, about 50 min including the note and reviews): one more state, a new canvas, and two parts with no artboard to copy (the selection mark and the placeholder Estimate screen).

- design note – 20 min;
- new canvas, the placeholder Estimate screen and the picker base – 25 min;
- the six states – 20 min;
- PNG export and review – 10 min.

## 9. Progress
### 2.5-T1a
- **2026-11-23, done** as in section 4, on `task/item-picker-design-#168` (from `feature/2.5-item-picker`):
  - this note, the new canvas `docs/design/epic2/story5/item-picker/project/` (its own `canvas.json` with six boards and a Decisions note, six `ItemPicker-*-Phone.dc.html` artboards built from copied parts of Andriy's My Items artboards; his files unchanged) and the PNGs (`55af43f`): `item_picker_360`, `item_picker_selected_360`, `item_picker_search_kept_360`, `item_picker_no_findings_360`, `item_picker_empty_360`, `item_picker_added_360`, all 360×800 at 1x.
- **Changed during review:** the empty Line items section has only **Add item** (no text); the footer button is 56 px, as on My Items; the second selected row is "Air filter, 20x25x1", so both selected rows are in view; the M badge is orange, with #B54708 on a selected row (team decision, 4.2).
- **Export:** Chrome headless at 360×800, scale 1, the same command as in 2.4-T6a.
- **Left for 2.5-T1c:** `selected` on the shared row with the white badge circle, the orange M badge (it changes My Items too), the mark in the end slot that toggles on a tap. **Open:** none.
- **Actual:** about 50 min (2026-11-23, 11:33–12:20), including the reviews and this note; the estimate was 1.25 h.
