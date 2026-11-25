---
title: '2.5-T1b Failing tests and stubs for the Item picker sheet'
type: 'feature'
created: '2026-11-20'
status: 'done'
baseline_commit: '937c136428beaacde0c38de337d8ca58444bf0c8'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story5/design-note-item-picker.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Item picker (Story 2.5) has no code. 2.5-T1c needs the failing Vitest component tests that describe it, and the stubs that fix its contract, before it starts. The 2.5-T1a layouts don't exist yet.

**Approach:** Add compiling stubs exactly as named in section 4.1 of the design note. Then write the 13 tests of section 4.4 in `shared/items/item-picker/item-picker.spec.ts`. They drive the picker through a stub caller declared in the spec, and they find everything by role, accessible name and text only. Make 4 commits: (a) stubs, (b) tests 1–4 (layout and selection), (c) tests 5–10 (button, search and empty texts), (d) tests 11–13 (result). Each message ends with "(2.5-T1b)".

## Boundaries & Constraints

**Always:**
- Every new test compiles and fails against the stub. A check for an absence (no "Actions for…" button, no "Add N items") only sits in a test that also expects something present.
- Find elements only by role (`dialog`, `checkbox`, `img`, `button`), accessible name (`aria-label`, `<label>` text, button text) and visible text. Never by CSS class, tag of a child component, colour or size. The one exception is `app-item-picker`, to check that the picker is gone.
- Fixtures are `PickerItem` literals with real-looking names. They come in an order that is not My Items order and include a name that a search won't match. One price is `$999,999.99` and one is `$0.00`.
- `done` results are checked with `toEqual` against objects that have exactly name, unitPrice, type and taxStatus.
- Helpers that find a row or a button throw a clear error when it is missing, instead of a null crash.
- Stage only `src/` and this spec. Never stage `.claude/`. Don't push.

**Never:**
- Build any part of the picker: no markup, styles or logic in the stub, and no emitted result.
- Import from `features/` in `shared/` (including the spec), or use `CatalogItemService`.
- Change existing code or tests. That includes `ItemRow` (its `selected` input is 2.5-T1c), `Sheet`, `item-search.ts`, the generated client, `epics.md`, `EXPERIENCE.md`, `DESIGN.md` and the PRD.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Add selected | select C, A, B; tap "Add 3 items" | `done` = `{ kind: 'added', items: [C, A, B] }` (4 fields each); picker removed | N/A |
| Close | items selected; tap ✕ ("Close") | `done` = `{ kind: 'closed' }`; reopen shows none checked | N/A |
| Empty list | `items = []` | "No items yet", "Add your first item.", only Add new item | N/A |
| No match | search text matches nothing | "No items found.", no checkbox rows, only Add new item | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/items/item-row-data.ts` -- `ItemRowData` (name, unitPrice, type `'Service' | 'Material'`, taxStatus `'Taxable' | 'NotTaxable'`): the shape of each returned item.
- `src/client/src/app/shared/items/item-search.ts` -- `NamedItem` (id, name). `PickerItem = ItemRowData & NamedItem`. `searchItems` and `compareItemNames` are already real, so the sort and search expectations are fixed: letters A–Z with case ignored, then symbols, then digits; every word is a substring of the name.
- `src/client/src/app/shared/items/item-row/item-row.ts` -- the shared row the picker will use (`button.main`, end slot). Read only.
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- 2.5-T1c wraps the picker in it. It has a labelled `role="dialog"` (`aria-labelledby` pointing to the h2) and ✕ `aria-label="Close"`.
- `src/client/src/app/features/my-items/my-items-page/my-items-page.spec.ts` -- the pattern for structure only: `TestBed`, `fixture.detectChanges`, `settle()`, `search(value)` that dispatches `input`. Do not copy its class selectors.

## Tasks & Acceptance

**Execution:**
- [x] (a) `src/client/src/app/shared/items/item-picker/item-picker-result.ts` -- `PickerItem` and the union `ItemPickerResult` (`{ kind: 'added'; items: ItemRowData[] } | { kind: 'closed' }`), with doc comments that point to design note 4.1.
- [x] (a) `src/client/src/app/shared/items/item-picker/item-picker.ts` -- `ItemPicker`, `app-item-picker`, OnPush, empty template, `items = input.required<readonly PickerItem[]>()`, `done = output<ItemPickerResult>()`. Doc comment: "Stub for 2.5-T1b; 2.5-T1c builds it". Lint and build must pass.
- [x] (b–d) `src/client/src/app/shared/items/item-picker/item-picker.spec.ts`. It holds a test host component (the stub caller) with `open(items)`. The caller shows `<app-item-picker>` under `@if`, records each `done` result in an array and removes the picker on it. It also holds the role-based helpers: `dialog()` (named by its `aria-labelledby` text), `searchField()` (by `<label>` text "Search items"), `rows()` (`[role="checkbox"]` in the dialog), `row(name)`, `isChecked(name)`, `actionButtons()` (buttons that are neither checkboxes nor "Close"), `tapButton(text)` and `close()`. Write tests 1–13 of design note 4.4, in the commits above.

**Acceptance Criteria:**
- Given the stubs, when `npm run build`, `npm run lint` and `npm run format:check` run in `src/client`, then all pass.
- Given the 13 tests, when `npm test` runs, then all 13 fail, and every other test passes.

## Implementation Notes

Five commits, each ending with "(2.5-T1b)": `fde8cfc` (a) stubs, `4783415` (b) tests 1–4, `d362813` (c) tests 5–10, `5934b38` (d) tests 11–13, then the review fixes with this spec.

- Every test was also run against a temporary real picker (`Sheet` plus checkbox rows), not committed: all 13 passed, so the tests can be passed and are not just red.
- Build, lint and format check pass. The build shows the existing budget warning for `company-profile-form.scss`.
- `npm test`: 61 failed, 1,731 passed. The 61 are the 13 new tests plus 48 red tests of 2.4-T5b (40 in `item-form.spec.ts`, 8 in `my-items-page.spec.ts`, from `881fa4b`), red until 2.4-T5c is merged. This branch changes no existing file, so the Acceptance Criterion "every other test passes" can't hold until then.

## Spec Change Log

## Review Triage Log

Three layers: Blind Hunter (floor 5, 10 findings), Edge Case Hunter (7) and Verification Gap (3 + 1 other).

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| No search with several matches checks My Items order; the `ITEMS` comment promises it (×3 layers) | medium | Every search matches 0 or 1 row, so "sort only when the text is empty" passes | patch: `search('a')` in test 5 expects AC repair, gutter cleaning, Paint touch-up |
| Tapping Add new item never tested (×2) | medium | A footer that always emits `added`, or `closed` with nothing selected, passes all 13 | patch: test 9 taps it, expects no result and the dialog still shown |
| Add N items while a search hides selected rows | medium | An implementation that returns only the visible selected rows passes | patch: test 4 searches again and adds, expects all 3 in tap order |
| Unselect and select again: order not pinned (×2) | low | "In the order they were selected" has one reading: the item goes to the end. Nothing tests it | patch: test 2 taps A, B, A, A, adds, expects B, A |
| Esc not tested at picker level | low | Sheet emits `closeRequested` on Esc (`sheet.spec.ts`); a picker that maps only ✕ passes | patch: test 13 closes the second open with Esc |
| The two empty texts never checked against each other (×2) | low | A build that shows both texts passes | patch: `not.toContain` in tests 8 and 9 |
| Test 4 doesn't check the button after the search is cleared | low | A count that resets on clear passes | patch: one line |
| `toEqual` ignores undefined keys | low | `{ ...returned, id: undefined }` passes "exactly four fields" | patch: `toStrictEqual` for results |
| Header comment forbids a child tag, `pickerShown()` uses one | low | The frozen intent allows `app-item-picker`; the comment disagrees | patch: reword the header |
| Helpers used unevenly (`getAttribute` vs `isChecked`, literals vs `returned`) | low | Cosmetic; direct correction | patch |
| Scrim `closed` not tested; a selection could set `dirty` and block it (×2) | medium (unverified) | The scrim is `aria-hidden`, found only by `.scrim`, which the intent forbids | defer |
| Same-name items: `row(name)` can't pick one of two | low | Unlikely in everyday use; the fix adds a helper parameter | rejected |
| Caller changes `items` while the picker is open | low | The caller loads before opening; the fix adds pruning logic and a test | rejected |
| `nameOf` treats `aria-label=""` as a name | false | No button in the contract has an empty `aria-label` | rejected |

## Verification

**Commands:**
- `npm run build`, `npm run lint`, `npm run format:check` (in `src/client`) -- expected: no errors.
- `npx ng test --watch=false --include src/app/shared/items/item-picker` -- expected: 13 failed, 0 passed.
- `npm test` -- expected: only the 13 new tests fail.
