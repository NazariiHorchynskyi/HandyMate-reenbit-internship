---
title: '2.5-T1c Build the Item picker sheet'
type: 'feature'
created: '2026-11-23'
status: 'done'
baseline_commit: '6e2ecf020ee6b27227191c4d32863216bbf88c76'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story5/design-note-item-picker.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Item picker is a stub, so the 13 tests of 2.5-T1b (`item-picker.spec.ts`) fail. Nothing lets the Provider select items from My Items for an estimate or invoice.

**Approach:** Build the picker as design note sections 4.1, 4.2 and 4.7 describe, with decisions D1, E2, F1 and G1, and the look of the 2.5-T1a layouts. Add the `selected` input to the shared `ItemRow`, then the picker's logic and template, then its styles. Three commits ending with "(2.5-T1c)": (a) `selected` on `ItemRow`, (b) template and logic, (c) styles.

## Boundaries & Constraints

**Always:**
- Make the 13 tests pass without changing them or the stubs' public contract (`items`, `done`, `PickerItem`, `ItemPickerResult`). If a test looks wrong, stop and ask.
- `ItemRow` change = exactly the diff in design note 4.7. With `selected` unset, My Items' DOM is unchanged and every My Items test still passes.
- Wrap the content in `Sheet` in its default mode (`heading="Add item"`), with no `compact` and no `dirty`. Map `closeRequested` to `{ kind: 'closed' }`.
- The mark is an `aria-hidden` `<span>` in the `appItemRowEnd` slot, never a button. A tap on it reaches the row's button through D1.
- E2: wrap the body in an element with `tabindex="-1"` and `data-sheet-initial-focus` and no focus ring, so the Search field is not focused on open.
- Tokens and `rem()` only. Reuse `field-label`, `field-input`, `button-primary` and `button-secondary` from `styles/_fields.scss`.
- Stage only `src/` and this spec. Never stage `.claude/`. No push.

**Never:**
- Touch the badge `<span>` or make S amber. That is the badge change in `40d7b1c`.
- Change `Sheet`, `Icon`, `ScreenState`, My Items, `item-search.ts`, the tests, or the 2.5-T1a layouts.
- Commit the manual-check harness or its route.
- Build the Add new item form (2.5-T2c).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Add selected | tap C, A, B; tap "Add 3 items" | `done` `{ kind: 'added', items: [C, A, B] }`, 4 fields each | N/A |
| Reselect | tap A, B, A, A | order B, A | N/A |
| Hidden selection | select 2, search, select 1, add | all 3 in tap order | N/A |
| Close | ✕, Esc or scrim with rows selected | `{ kind: 'closed' }` | N/A |
| Add new item | nothing selected, tap it | no `done`; the picker stays open | N/A |
| Empty list | `items = []` | "No items yet" / "Add your first item.", Add new item | N/A |
| No match | search matches nothing | "No items found.", no rows | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/items/item-picker/item-picker.ts` -- the stub to build. Keep `items` and `done`.
- `src/client/src/app/shared/items/item-picker/item-picker-result.ts` -- `PickerItem` and `ItemPickerResult`. Read only.
- `src/client/src/app/shared/items/item-picker/item-picker.spec.ts` -- the 13 tests. They find by role, name and text; `searchField()` uses `label.control`. Read only.
- `src/client/src/app/shared/items/item-row/item-row.ts`, `item-row.scss` -- the shared row (2.4-T4c): `button.main`, `pressed`, the end slot. Add only the 4.7 diff.
- `src/client/src/app/shared/items/item-search.ts` -- `searchItems`, `compareItemNames`.
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- `heading`, `closeRequested`, `appSheetFooter`, `data-sheet-initial-focus`. The scrim emits `closeRequested` when not `dirty`.
- `src/client/src/app/shared/ui/screen-state/screen-state.ts` -- the `state` input (`'empty' | 'content'`), `emptyIcon="tag"`, `emptyTitle`, `emptyText`, `appScreenContent`.
- `src/client/src/app/features/my-items/my-items-page/my-items-page.html`, `.scss` -- the pattern for the search label and field (`search` icon, placeholder "Item name"), `.rows`, the ⋮ column (48 px) and `.no-match`. Copy the pattern, don't import from it.
- `src/client/src/styles/_fields.scss` -- `button-primary` (no border) and `button-secondary` (2 px border). Give the filled look a 2 px `primary` border so both are the same size.
- Layouts: `layouts/item-picker/*.png` on `origin/feature/2.5-item-picker`, copied to the scratchpad `t1a-layouts/`.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/shared/items/item-row/item-row.ts`, `item-row.scss` -- add `selected`, the `role` and `aria-checked` bindings, the D1 `::after` on checkbox rows, the selected card and the white badge circle (4.7 diff) -- commit (a).
- [x] `src/client/src/app/shared/items/item-picker/item-picker.ts` (+ `item-picker.html`) -- private signals `text` and `selection` (ids in tap order); computed `rows`, `count`, `buttonText` and `state`; `toggle(id)`, `onAction()` (emits `added` when count > 0, else calls an empty `addNew()` for 2.5-T2c), and `close()`. The template follows 4.7 (Sheet, label and input, `app-screen-state`, `<ul>` of `app-item-row [selected]` with the mark and an inline SVG check, "No items found." heading, one footer button) -- commit (b).
- [x] `src/client/src/app/shared/items/item-picker/item-picker.scss` -- the search field, the rows 8 px apart, the 48 px mark column, the 24 px mark (empty: white with a 2 px `border-strong` ring; checked: `primary` fill, white check), "No items found.", the footer button (outlined or filled, 2 px border in both, 56 px) and the focus wrapper with no ring -- commit (c).

**Acceptance Criteria:**
- Given the build, when the picker spec runs, then all 13 tests pass.
- Given `selected` is unset, when `my-items-page.spec.ts` runs, then no test fails beyond the 8 known 2.4-T5b failures.
- Given `npm run check`, then lint, format and build pass with no new warnings. The only failing tests are the 48 known 2.4-T5b tests.
- Given the picker at 360×800, when the harness screenshots are compared with the 2.5-T1a PNGs, then they match, except for the blue S (until `40d7b1c`).
- Given the picker in the harness, then: a tap on the mark toggles the row; the scrim returns `closed` with rows selected; nothing is cut at 200% text.

## Implementation Notes

Three commits: `d7b9aa3` (a) `selected` on `ItemRow` (the 4.7 diff exactly), `f69eddf` (b) template and logic, `37738a1` (c) styles.

- "No items found." is an `<h3>`: it sits under the sheet's `<h2>` title.
- Found by hand: focusing the body wrapper scrolled the sheet body 16 px, so the "Search items" label opened cut off. `.content` covers the body's padding (`margin: calc(-1 * var(--spacing-4)); padding: var(--spacing-4)`), so nothing scrolls.
- `chrome --headless --window-size=360,800` keeps a minimum window width on Windows; the screenshots were taken through the DevTools protocol at 360×800, scale 1.
- Picker styles compile to 3.9 kB, under the 5 kB component budget (no route measures them yet).

## Spec Change Log

## Review Triage Log

Three layers: Blind Hunter (floor 5, 12 findings), Edge Case Hunter (5) and Verification Gap (2 gaps).

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| E2 (no focus on Search at open) has no test; removing `data-sheet-initial-focus` keeps all 13 green | medium | Pre-verified gap: no picker test reads `document.activeElement` | patch (OK 2026-11-23): new test in `item-picker.spec.ts`, fails with the marker removed (`e069a13`) |
| My Items rows: nothing asserts `button.main` has no `role` / `aria-checked` when `selected` is unset (×2 layers) | medium | Pre-verified gap: a default of `false` would make every My Items row a checkbox with the D1 overlay over ⋮, all tests green | patch (OK 2026-11-23): new `item-row.spec.ts`, both modes; fails with a `false` default (`d880642`); My Items spec untouched |
| The spec names a real person (Boundaries "Never", Code Map) | low | CLAUDE.md: names only in design notes; one line is in the frozen block | patch (OK 2026-11-23): replaced with "the badge change in `40d7b1c`" / "the shared row (2.4-T4c)" |
| Search results not announced (no live region) | medium | True for the picker and for My Items (no `role="status"`); Customers has a counter | defer |
| Esc in the search field closes the picker instead of clearing the text (×2 layers) | low | `Sheet.onKeydown` handles Esc for the whole sheet, by design (matrix: Esc → `closed`); phones have no Esc; the fix adds a branch | rejected |
| `count` vs emitted items if `items` changes while open (×2 layers) | low | The caller loads before opening; the same finding was rejected in 2.5-T1b; the fix adds a guard | rejected |
| Double tap on Add N items, or Add and ✕ in one tick, emits twice | false | The caller removes the picker on the first `done`; the next tap is a separate event after the re-render | rejected |
| Duplicate ids in `items` | false | Ids are database keys; never two equal | rejected |
| Add new item is a dead tap | false | Intended until 2.5-T2c (frozen matrix, design note risk 6); no screen opens the picker yet | rejected |
| Search field shown on an empty list | false | The 2.5-T1a layout `item_picker_empty` draws it | rejected |
| "Add your first item." promises an action | false | Fixed by the tests and the layouts; Add new item becomes that action in 2.5-T2c | rejected |
| `.content` depends on the Sheet body's padding | low | Real coupling, commented in `item-picker.scss`; the fix is a hook in shared `Sheet` | rejected |
| Spec: 8 vs 48 known failures | false | 8 is `my-items-page.spec.ts`, 48 is the whole folder; both right | rejected |
| Spec points to the scratchpad and an uncommitted harness | — | Fix edits this spec | rejected |
| Spec results sections empty | — | Fix edits this spec (Implementation Notes now filled) | rejected |
| `ItemRow` has no spec of its own | low | Same root cause as the My Items gap above | grouped with it |

## Verification

**Commands:**
- `npx ng test --watch=false --include src/app/shared/items` -- expected: 13 picker tests pass.
- `npx ng test --watch=false --include src/app/features/my-items` -- expected: only the 48 known 2.4-T5b failures.
- `npm run check` -- expected: lint, format and build pass; only the 48 known tests fail.
- `npm audit --omit=dev` -- expected: no new findings.

**Manual checks:**
- Harness screenshots (not committed) for the states `item_picker`, `_selected`, `_search_kept`, `_no_findings` and `_empty`; the mark tap; the scrim; 200% text.
