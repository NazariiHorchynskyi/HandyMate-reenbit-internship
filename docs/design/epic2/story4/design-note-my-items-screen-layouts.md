# Design Note: 2.4-T4a. Design: My Items screen
**Task:** [2.4-T4a Design: My Items screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/158) (Story 2.4: "My Items")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-19

## 1. What this touches
Whole-screen 360 px layouts of the My Items screen (More → My Items), drawn before the tests (2.4-T4b) and the build (2.4-T4c). Four main screens are drawn in the Design canvas: More, the list, search and the item menu. Empty, no findings, loading and error reuse the shared state patterns and follow after approval. Approved PNGs go to `layouts/my-items/`. No code or API changes.

## 2. Data flow
1. Read Story 2.4 (2.1–2.4), DESIGN.md, EXPERIENCE.md (P-22), the client mockups and the Customers layouts.
2. Draw each state as a full 360×800 screen: ← Back header, 16 px margins, sticky action bar above the 64 px tab bar, More active.
3. Fill it with 11 items sorted A–Z (digits and symbols last), a three-line name and $999,999.99.
4. After approval, export PNGs to `layouts/my-items/` and keep the decisions here.

## 3. Alternatives
### Tax status chip
- **Option A: right end of the price line.** Pros: the name gets the full width; matches the Line item look. Cons: tight for $999,999.99 with "Not taxable".
- **Option B: right of the name (client mockup).** Pros: as approved by the client. Cons: at 360 px the name column is only about 100 px.

### Long name
- **Option A: wrap in full.** Pros: similar names stay distinguishable. Cons: taller rows (up to 5 lines for 100 characters).
- **Option B: cut after two lines with "…".** Pros: even rows. Cons: hides the end of names like "Air filter, 20x25x1".

### Add new item
- **Option A: sticky action bar.** Pros: thumb zone; the same as other lists. Cons: takes 80 px of the screen.
- **Option B: under the Search field.** Pros: more room for rows. Cons: scrolls away; against DESIGN.md.

## 4. Chosen approach and why
1. **Chip: Option A.** **Reason:** the name keeps about 214 px, and the ⋮ button has its own 48 px column, so it never touches the price.
2. **Long name: Option A.** **Reason:** nothing is cut, "text never shrinks to fit" (DESIGN.md); names are limited to 100 characters.
3. **Add new item: Option A.** **Reason:** the main action always sits in the sticky bar, also in search and empty states.
4. **Other:** S / M badge is a 34 px circle with a 16 px blue letter, the same colour for both (the letter carries the meaning). The menu is a content-height bottom sheet over a 45% scrim; a pressed row gets a tint and a 2 px blue border.

## 5. Risks and impact
1. **Badge letter:** DESIGN.md says 15 px but also "nothing below 16 px". Drawn as 16 px; DESIGN.md needs the same fix.
2. **Green "Taxable" chip:** taken from the client mockups, but DESIGN.md uses green for "good news or done".
3. **Chip wraps:** a row with the largest price and "Not taxable" may drop the chip to a new line. Check at 360 px and 200% zoom in the build.
4. **Reuse:** the Item picker (2.5) reuses this row with a selection mark instead of ⋮, so row changes later affect both.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360×800) – current release.
- System font stack from DESIGN.md.
- PNG export for `layouts/`.

## 7. Questions for the BA/QA intern
- **Requirements:** keep the green "Taxable" chip, or use a neutral colour for both words?

## 8. Estimate
1 Hour.

- four main screens and decisions – 30 min;
- empty, no findings, loading, error – 15 min;
- PNG export and review – 15 min.
