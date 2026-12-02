# Design Note: 4.2-T2. Item picker: Choose items (layouts)
**Task:** [4.2-T2 Item picker: Choose items](https://github.com/Reenbit/camp-2026-mmartsinko/issues/361) (Story 4.2: "Line items on an Estimate", GitHub #245)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
Step 1 of 3 of the task: whole-screen 360 px layouts of the reworked Item picker, the Add new item form opened from it, and the "Saved to My Items." toast, redrawn from the BA's mockups `Story4.2_Mockups_2026.12.01` (screens 1, 2, 4, 5, 6, 10; screens 3 and 7–9 are 4.2-T3). They are approved before the tests (step 2) and the build (step 3). The picker opens over the Estimate form of 4.1-T2. New artboards go to `docs/design/epic4/story2/estimate-line-items/project/`, built from copies of the 2.5 picker artboards, the 2.5-T2a form artboard and the 4.1-T2 form; those files stay as they are. PNGs go to `layouts/estimate-line-items/`. No code changes.

Story numbering: in `epics.md` Story 4.2 is "One Estimate per Job" (4.5 on GitHub); the wording here is from #245 and its mockups.

## 2. Data flow
1. On the Estimate form the Provider taps the items button; the sheet "Choose items" slides up over the dimmed form. Nothing is ticked; **Save** is inactive.
2. The sheet shows the search field, under it a full-width **Add new item** button (always shown), then My Items A–Z, each row with an empty square checkbox.
3. A tap on a row ticks it (light blue, blue border, white badge circle); another tap unticks it. The ticks keep the tap order and survive a new search. With one tick **Save** turns active.
4. With N more items allowed (20 minus the Line items on the form), a tick past N isn't made and "You can add N more items." shows above the buttons.
5. **Save** returns the ticked items in tap order; **Cancel** or ✕ returns nothing.
6. **Add new item** replaces the sheet with the shared Add new item form (as in My Items), **Save to My Items** ticked on its own light blue card. **Save** returns the new item; with the box ticked it is also saved to My Items and the toast "Saved to My Items." shows above the form's buttons for 6 s.

Sample data: the made-up items of the mockups (Drain cleaning, Faucet installation, Kitchen faucet, Shut-off valve, Toilet flapper, Water heater flush) and the made-up business and Customer of the 4.1-T2 layouts.

## 3. Alternatives

### The sheet's header
#### Option A: the default shared sheet, as in 2.5 (title on the left, ✕, no handle, 90% high)
- **Pros:**
  - The Add new item form replaces the picker in the same place and is the shared form of My Items, which uses this sheet; both look the same.
  - Steady height while searching (the 2.5 decision); nothing new to build.
- **Cons:**
  - The mockups draw a grab handle and a centred title.
#### Option B: as the mockups (handle, centred title)
- **Pros:**
  - Matches screens 1, 2, 4, 5, 10.
- **Cons:**
  - The shared `compact` mode that has the handle is as high as its content (jumps on every search); a fourth sheet look for the form shared with My Items.

### The list
#### Option A: the shared item row as separate cards, as in 2.5 and My Items
- **Pros:**
  - The shared row stays as it is: only the end mark changes. My Items and the Line items of 4.1-T2 look the same.
- **Cons:**
  - The mockups draw one card with dividers, the chip next to the checkbox and inset ticked rows.
#### Option B: one grouped card as the mockups
- **Cons:**
  - A new row look for the picker only, and at 200% text the chip next to the checkbox squeezes the name.

### Where "You can add N more items." sits
#### Option A: in the footer, above Cancel and Save, as the mockup (screen 10)
- **Pros:**
  - Always in view, next to the button it explains, wherever the list is scrolled.
- **Cons:**
  - Takes about 56 px from the list while it shows.
#### Option B: at the top of the list
- **Cons:**
  - Out of view when the Provider has scrolled down to the row they just tapped.

## 4. Chosen approach and why
1. **The sheet: Option A, the shared sheet with no handle (the BA's answer, 2026-12-01).** Title **"Choose items"** on the left, as on every sheet of the app (as Choose customer), ✕ on the right, a divider, no grab handle ("we don't have it anywhere"); a bottom sheet, 90% high (starts at 80 px), so the height stays steady while searching; the 50% scrim over the Estimate form of 4.1-T2. The Add new item sheet has the same header. **Reason:** the BA's answer; the picker and the form it swaps to look like every other sheet.
   - The body, top to bottom: the search field as drawn (placeholder "Search", no visible label and no magnifier; named "Search items" for screen readers); **Add new item**, full width, 56 px, white with a 2 px blue border and blue text (the mockups and the card: always shown, under the search); then the rows A–Z, scrolling with the body.
   - The footer: **Cancel** (white, 2 px blue border) and **Save** (filled blue) side by side, 56 px, as the form footer of every sheet. Save inactive: `#E9ECF0` fill, `#8A929E` text, as in 4.1-T2. **Reason:** the card and the mockups.
2. **The list and the row: Option A, separate cards as in 2.5 (the BA's answer, 2026-12-01).** The 2.5 row: a white card (1 px `border-default`, radius 16 px, at least 72 px), the badge, the name in bold over the price, the Taxable or Not taxable chip on the price line at the right, then a 24 px square box in the 48 px end column; the whole row is the tap target; 8 px between the cards. Empty box: 2 px `ink-secondary` (#4A5361) border, radius 6 px; ticked: filled `primary` (#1F5FBF) with a white check, the look of the shared checkbox of the Add new item form, so the app has one checkbox. A ticked row: `primary-tint` fill, 2 px `primary` border, white badge circle, as in 2.5. The amber S badge (2.5 team decision) stays.
   - **200% text:** the badge and the box on the top line, the name, price and chip under them at full width, so no word breaks (the card's deferred "item row at 200% text on 360 px").
   - **What changes from 2.5:** only the mark: the round mark becomes a square box. **Reason:** the card, the mockups and the BA's answer.
3. **The limit: Option A.** A warning box above the buttons, inside the footer: `warning-tint` (#FFF4D6), a 4 px `warning` (#8A5A00) edge on the left, radius 10 px, 16 px text in `ink-primary`: "You can add 2 more items." In the layout: 18 items on the form, two rows ticked, the third tap not made. **Reason:** the mockup's look (DESIGN.md's warning family with the accent edge of the quoted comment); in view next to Save.
4. **Add new item:** the shared form as in 2.5-T2a and My Items, in the shared sheet (title "Add new item" on the left, ✕, no handle; Item name, Unit price, Type, Tax status, Cancel and Save). **Save to My Items** sits on its own card: `primary-tint` fill, radius 10 px, 12 px × 16 px padding, the box and the label "Save to My Items" in bold 18 px, the hint "Uncheck for a one-time item" under it in 16 px grey. Ticked by default; a tap anywhere on the card ticks or unticks it; unticked, the card keeps its fill and only the box is empty. Values as in the mockup: "Smart thermostat", $45.00, Material, Not taxable. **Reason:** the card and screens 4–5; the hint stays from 2.5-T2a (the mockup doesn't show it; see 6).
5. **The toast:** after Save with the box ticked the form closes and the Estimate form shows the new item at the end of the items (as screen 6). The toast sits 16 px above the form's Cancel and Save, the column width: a white card, radius 10 px, a soft shadow `0 4px 16px rgba(20, 23, 28, 0.12)`, a 24 px green (`success` #1E7A3C) circle with a white check, then "Saved to My Items." in bold 18 px. No button. **Reason:** the card and EXPERIENCE.md (Toast: the Estimate toasts as a white card).
6. **Differences, with the choice:**
   - **Header (mockups vs the shared sheet of My Items and 2.5):** handle and centred title → the title on the left and no handle, as every sheet of the app (the BA's answer, 2026-12-01, after comparing the mockup with the 2.5 picker). A first draft redrawn to the mockups was replaced.
   - **Search (mockups vs 2.5):** placeholder "Search" only → as the mockups (the BA's answer kept everything else as drawn); the visible label "Search items" and the magnifier of 2.5 are dropped, the field keeps "Search items" as its accessible name (EXPERIENCE.md Accessibility asks for a label on every field).
   - **List (mockups vs 2.5 and My Items):** one card with dividers, the chip beside the box and inset ticked rows → separate cards as in 2.5, only the mark becomes a square checkbox (the BA's answer, 2026-12-01).
   - **Mark (DESIGN.md "Selection mark", 2.5, EXPERIENCE.md "Item picker" vs card and mockups):** a round mark → a square checkbox (the card, the newest source). DESIGN.md and EXPERIENCE.md "Item picker" (Add N items, one bottom button) are older than P-13 and the card.
   - **Footer (2.5 vs card):** one button "Add new item" / "Add N items" → Add new item at the top of the body, Cancel and Save at the bottom (the card).
   - **Title (2.5 vs card):** "Add item" → "Choose items" (the card).
   - **Hint under Save to My Items (2.5-T2a vs mockups):** the mockups draw no hint → kept, as built; drop it if the BA confirms the mockup.
   - **Toast (DESIGN.md vs card and EXPERIENCE.md):** DESIGN.md: a dark block, text only, no shadow, never an icon → a white card with a shadow and a green check (the card, EXPERIENCE.md Toast). The card's build adds the icon to the shared toast, so every toast ("Saved.", "Customer saved.") would change; EXPERIENCE.md says "the app-wide toast isn't changed yet". The layouts draw only this toast; how the shared toast changes is decided in the build step.
   - **Estimate form behind (mockups vs 4.1-T2):** the mockups draw "‹ Job", a different company block and "Choose items" outlined → the 4.1-T2 form as it is (its business, Customer and "Add item" button); renaming the button and the Line item stepper are 4.2-T3.
   - **Mockup names:** the mockups use a business and Customer name; the layouts use the made-up ones of 4.1-T2.
7. **Screens and export:** eight artboards in `docs/design/epic4/story2/estimate-line-items/project/` with their own `canvas.json`; PNGs with headless Chrome at 360 px wide, scale 1, 800 px high unless the content is taller: `item_picker_360`, `item_picker_selected_360`, `add_new_item_360`, `add_new_item_unticked_360`, `item_picker_limit_360`, `item_picker_toast_360`, `item_picker_large_text_360` and `add_new_item_large_text_360` (200% text, taller, scrolling content, fixed footer).

## 5. Risks and impact
1. **The shared toast:** a white card with an icon for every toast changes DESIGN.md's toast and every screen that shows one; if the BA wants only the Estimate toasts white, the build needs a variant.
2. **Toast position on the Estimate form:** the outlet sits above the tab bar and the sticky action bar; the full-screen form has no tab bar and its own fixed footer, so the build must place it 16 px above Cancel and Save there.
3. **Search field without a visible label** (4.6): differs from the My Items search and from EXPERIENCE.md's label rule; the build keeps the accessible name "Search items".
4. **The shared checkbox:** the card look and the bold label change the Save to My Items box in the shared form; My Items' Add form doesn't show it, so My Items doesn't change.
5. **200% text:** the footer with the limit box and two buttons takes about a third of the screen at 200%; the large text layout shows whether the list still has room.
6. **Line items behind the toast:** drawn as the 4.1-T2 row (no stepper); 4.2-T3 redraws the row.

## 6. Technologies
- HTML artboards (360 px), as in 2.5 and 4.1-T2.
- Google Chrome headless (`--window-size=360,<h> --force-device-scale-factor=1`) for the PNG export.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
The card's three open questions stay open; the layouts draw only what the mockups show.
- **Requirements (card 1):** after Add new item and Save, are the already ticked items added too, with the new one after them? Today the picker returns only the new item. The mockup's screen 6 shows Kitchen faucet, Faucet installation, then Smart thermostat, but those two were already on the form in screen 3, so it doesn't settle it. Not drawn.
- **Acceptance criteria (card 2):** does "You can add N more items." show as soon as the limit is reached, or only on a refused tick? What is the text for N = 1? Screen 10 shows it with two ticked and the caption "a 3rd tick isn't made", so after a refused tick; drawn so.
- **Acceptance criteria (card 3):** what does Add new item do when the Estimate has no room left? The mockups don't show it. Not drawn.
- **Requirements (new):** should every toast become the white card with a check, or only the Estimate ones (5.1)?

## 8. Estimate
35 min.

Compared with 4.1-T2 layouts (9 screens from copies, 35 min with both stops) and 2.5-T1a (6 screens, 50 min with a new canvas): 8 screens from three sets of copies, two new parts (the limit box, the white toast).

- design note – 10 min;
- canvas and base copies (picker, form, Estimate form) – 10 min;
- eight states – 10 min;
- PNG export and review – 5 min.

## 9. Progress
### 4.2-T2, step 1 (layouts)
- **2026-12-01, done** as in section 4, on `task/item-picker-choose-items-layouts-#361` (from `feature/4.2-estimate-line-items`): this note (`6687610`), eight HTML artboards and `canvas.json` in `docs/design/epic4/story2/estimate-line-items/project/` (parts copied from the 2.5 picker, the 2.5-T2a form and the 4.1-T2 form artboards; their files unchanged) and the PNGs in `layouts/estimate-line-items/` (`50ae483`): `item_picker`, `item_picker_selected`, `item_picker_limit` and `item_picker_toast` at 360×800, `add_new_item` and `add_new_item_unticked` at 360×882, `item_picker_large_text` 360×1763, `add_new_item_large_text` 360×1364.
- **Changed during review:** the first draft used the shared sheet and the 2.5 cards; the developer had it redrawn to the mockups (handle, centred title, one card with dividers); then the BA's answer (2026-12-01) brought back the title on the left, no handle and the separate 2.5 cards with the square checkbox, and kept the rest (the search field as drawn, the limit box, the Save to My Items card, the toast). At 200% text the badge and the box go on the top line and the text under them, so no word breaks.
- **Export:** Chrome headless at 360 px wide, scale 1, the height from the artboard's `data-h`.
- **Left for steps 2 and 3:** the tests and the build to these layouts: the title "Choose items", the search field with the placeholder "Search" and the accessible name "Search items", Add new item under it, the square box in the shared row, Cancel and Save, the limit box in the footer, the blue Save to My Items card, the white toast with the check above the Estimate form's buttons. **Open:** the four BA questions in section 7.
- **Actual:** about 70 min (2026-12-01, 19:10–19:50 and the BA's redraw 20:00–20:30), including both review stops, the two redraws and this note; the estimate was 35 min.
- **The search magnifier (2026-12-02):** the BA answered that the search field gets the magnifier, as every other search of the app. Added to the four artboards with the search, as in the app (24 px, #4A5361, 16 px from the left, the text from 52 px; 48 px and the text from 76 px at 200% text); `item_picker_toast` shows no search and the Add new item artboards have none, so they are unchanged. Exported again, same sizes: `item_picker_360`, `item_picker_selected_360`, `item_picker_limit_360` (360×800) and `item_picker_large_text_360` (360×1763).
