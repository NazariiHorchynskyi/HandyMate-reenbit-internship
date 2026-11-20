---
title: '2.4-T4c Build the My Items screen'
type: 'feature'
created: '2026-11-20'
status: 'done'
baseline_commit: '1e24a5bc69c425c47173c1dc7d6078fc9a4894a3'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story4/design-note-my-items-screen-build.md'
  - '{project-root}/docs/design/epic2/story4/design-note-my-items-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** More → My Items opens an empty page: the page, the shared item row, the item menu and the service are stubs (2.4-T4b), and the "My Items" row is missing from More. The 16 tests of 2.4-T4b fail.

**Approach:** Fill the stubs so the 16 tests pass unchanged and the screen matches `layouts/my-items/*_360.png` (list, search, menu, empty, no findings, loading, error). Add an opt-in `compact` mode to the shared `Sheet` (content height, grab handle, centred title, swipe down to close) for the item menu only.

## Boundaries & Constraints

**Always:**
- Names, DOM and branches are fixed by section 4.1 of the 2.4-T4b note; do not change any test of 2.4-T4b.
- `compact` is off by default; `customer-form` and every other sheet behave as before (`sheet.spec.ts` and Customers tests pass unchanged).
- Swipe: touch and pen only, from the handle and title bar only. The sheet follows the finger down; it emits `closeRequested` past a third of its height or on a fast flick, else slides back. From 1024 px no handle and no swipe. The scrim, Esc and ✕ stay.
- Rows: `searchItems([...items].sort(compareItemNames), text)`, no `?q=`, no delay. Names wrap in full. The chip sits on the price line at the right; ⋮ has its own 48 px column and is never inside the row's button. Prices use `formatCurrency`.
- Search field, label and **Add new item** (sticky bar) show in every state (loading, error, empty, no match).
- Swipe tests go into `sheet.spec.ts` in this task. Use design tokens and `rem()`, no raw px or hex.

**Never:**
- The Add and Edit form, delete, the Item picker, the server, the money input.
- `?q=` handling, counters, or an Archived link (not in the layouts).
- Edit the generated client by hand. Stage only `src/` and docs; never `.claude/`; don't push.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Swipe past a third | Pointer down on handle, move down ≥ 1/3 of height | `closeRequested` emitted | N/A |
| Short slow swipe | Move down < 1/3, slow release | Sheet slides back, nothing emitted | N/A |
| Fast flick | Short move, high speed | `closeRequested` emitted | N/A |
| Mouse or button area | Mouse pointer, or pointer down on a button or body | No drag | N/A |
| Swipe up | Move up | Sheet stays put (no negative offset) | N/A |
| Default sheet | `compact` not set | No handle, 90% height, no gesture | N/A |
| No match | Search finds nothing | "No items found." centred, no rows | N/A |
| Load fails | Request errors | Banner with Try again, search and Add new item remain | Try again reloads |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/my-items/my-items-page/my-items-page.{ts,html,scss}` -- stubs; copy the pattern of `features/customers/customers-page/customers-page.ts` (`rxResource` + `screenStateOf` + `<app-screen-state>` + `<app-sticky-action-bar>`, `.page` with `tab-page-column`, search styles from `features/customers/_customer-list.scss`; the Customers page `@use`s it, but its `.row` is a link, so My Items needs its own row styles in the shared row).
- `src/client/src/app/shared/items/item-row/item-row.ts` -- stub; build template and styles (own `.scss`). Badge, `.name`, `.price` + `.tax` chip, end slot `[appItemRowEnd]`.
- `src/client/src/app/shared/items/item-row-data.ts` -- already final.
- `src/client/src/app/features/my-items/item-menu/item-menu.ts` -- stub; `<app-sheet compact>` with Edit (`button-primary`) and Delete item (`button-danger`).
- `src/client/src/app/shared/ui/sheet/sheet.{ts,scss,spec.ts}` -- add `compact` input, handle, swipe. Keep focus trap, viewport following, `dirty`.
- `src/client/src/app/features/my-items/catalog-item.ts` and `catalog-item.service.ts` -- swap to the generated `CatalogItemType`, `TaxStatus`, `CatalogItemResponse` and `CatalogItemsClient.listCatalogItems()` (`.items`). Generated types already exist in `api/generated/api-client.ts`.
- `src/client/src/app/features/more/more-page/more-page.ts` -- add `{ label: 'My Items', path: '/more/my-items' }` after Company profile in `MORE_SECTIONS`.
- `src/client/src/app/shared/ui/icon/icon.ts` (+ `icon.spec.ts` list) -- no vertical-dots or tag icon: add `more-vertical` (⋮) and `tag` (empty state, per `my_items_empty_360.png`).
- `src/client/src/styles/_fields.scss` -- `button-primary`, `button-danger`, `field-input`, `text-action`, `typography`. Tokens: `success-tint`/`success`, `neutral-tint`/`neutral-chip`, `primary-tint`, `row-min-height`.
- `src/client/src/app/shared/ui/skeleton/skeleton.ts` -- skeleton blocks (layout: circle, two lines, chip, small square).
- `my-items-page.spec.ts`, `more-page.spec.ts` -- the 16 tests; do not edit.
- `.claude/rules/client.md`, `CLAUDE.md` -- structure note for item-row, compact sheet, icons.

## Tasks & Acceptance

**Execution:**
- [x] `shared/ui/sheet/sheet.{ts,scss}` -- opt-in `compact` input: content-height dialog, handle, centred title, swipe down -- item menu look and gesture, default unchanged
- [x] `shared/ui/sheet/sheet.spec.ts` -- swipe and compact tests with synthetic pointer events (past a third, flick, back, mouse ignored, buttons ignored, default unchanged, desktop no swipe)
- [x] `shared/ui/icon/icon.{ts,spec.ts}` -- add `more-vertical` and `tag`
- [x] `shared/items/item-row/item-row.{ts,scss}` -- row DOM and styles per layouts, pressed highlight
- [x] `features/my-items/catalog-item{,.service}.ts` -- generated client swap
- [x] `features/my-items/item-menu/item-menu.ts` -- sheet with Edit and Delete item
- [x] `features/my-items/my-items-page/*` -- page, states, search, menu, `editing`/`deleting`
- [x] `features/more/more-page/more-page.ts` -- My Items row
- [x] Docs: update `.claude/rules/client.md` and `CLAUDE.md` if the structure changed; note progress and actual time in the design note

**Acceptance Criteria:**
- Given the 16 tests of 2.4-T4b, when `npm test` runs, then all pass unchanged and every existing test still passes.
- Given a phone viewport, when the Provider swipes the item menu's handle down past a third of its height, then the menu closes; given a short slow swipe, then it slides back.
- Given a 100-character name and `$999,999.99` at 360 px and 200% text, when the list shows, then nothing is cut or overlapped and ⋮ keeps its own column.
- Given any state, when the screen shows, then Search items and **Add new item** are visible.

## Implementation Notes

- Built as in the spec. Deviation: `MyItemsPage` loads with a plain subscription and signals, not `rxResource` + `screenStateOf`. Checked: with `rxResource`, `more-page.spec.ts` "opens My Items when its row is tapped" times out (the unanswered request keeps the app unstable for `whenStable`); with the subscription it passes. The 16 tests of 2.4-T4b are unchanged.
- `npm test` is red only in `money-field.spec.ts` (60 tests, the 2.4-T3a tests-first work, a file this diff does not touch). Lint, format check and build pass; the only build warning is the known `company-profile-form.scss` budget.
- Review patches: removed two stale "Stub for 2.4-T4b" comments; added three tests (flick minimum distance, swipe listeners removed on destroy, Taxable chip class).

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence |
|---|---|---|
| Row tap, Edit, Delete and Add new item show nothing yet (blind, edge) | false (out of scope by intent) | The intent's Never list excludes the Add/Edit form and delete (2.4-T5c, 2.4-T6c); `editing` and `deleting` are the contract. Say so in the PR description. |
| More test missing or stale (blind) | false | `more-page.spec.ts` already lists My Items and tests the route; it passes. |
| Long name overflows the compact sheet title (blind) | false | `.title` keeps `min-width: 0` and `overflow-wrap: anywhere` from `sheet.scss`; the header has 48 px side padding for ✕. Checked by hand at 360 px and 200% text. |
| `Reflect.deleteProperty(window, 'matchMedia')` in the spec (blind) | false | jsdom has no `matchMedia`; only the desktop test defines it, so the delete restores the original state. |
| Desktop media query duplicated in `sheet.ts` (blind) | low, rejected | `shared/ui` must not import from `layout/`; the comment names the one source. A fix adds a new shared constant. |
| Swipe test gaps: FLICK_MIN_PX, destroy cleanup (verification-gap) | low, patched | Tests added; the destroy test fails when `endSwipe?.()` is removed (checked). |
| Taxable chip class not asserted (verification-gap) | low, patched | New test in `my-items-page.spec.ts`; the 16 existing tests are untouched. |
| Stale "Stub for 2.4-T4b" comments (edge) | low, patched | Removed in `my-items.routes.ts` and `item-row-data.ts`. |
| Pointer-id, pen, Esc/scrim-in-compact tests, test names, fake-timer juggling (blind, verification-gap) | low, rejected | The code paths are simple and guarded; the fix is more tests for no demonstrated harm. |
| `offsetHeight` 0 closes on a 1 px drag (edge) | low, rejected | The dialog is laid out whenever it can receive a pointer; only jsdom has height 0. |
| Pointer capture lost, resize mid-swipe (edge, blind) | low, rejected | Touch pointers are captured to the target and end with `pointerup` or `pointercancel`; a resize mid-swipe is rare. A fix adds listeners. |
| Empty or missing `items`, `list()` completes with no value (edge) | false | The server contract always sends `items`; HttpClient emits or errors. An empty body gives the error state with Try again. |
| Unknown type or tax value shows M or Not taxable; string literals instead of enums (edge, blind) | low, rejected | `ItemRowData` uses literals on purpose (2.4-T4b note, section 4.1); the generated enums are closed. |
| Default sheet DOM changed by `.top` (edge) | false | `display: contents`; no selector in the app uses `.dialog > .header`; Customers tests pass. |
| Accessibility: live region, focus-visible, hover (blind) | low, rejected | The global focus ring applies to the row button and ⋮; Customers' no-match has no live region either. |
| `menuItem` stale on reload; `delete` name; `reload()` wrapper; spring-back on close (blind) | low, rejected | Reload runs only from the error state, where no menu is open; the rest is style. The parent removes the sheet in the same render. |

## Design Notes

Row DOM (contract of 2.4-T4b): `app-item-row > button.main > [.badge(role=img, aria-label) , .name, .price, .tax]`, then the end slot outside the button. Chip colours: Taxable `success`/`success-tint`, Not taxable `neutral-chip`/`neutral-tint` (layout). Badge is a 34 px circle with a 16 px blue letter on `primary-tint`.

## Verification

**Commands:**
- `cd src/client && npm run lint` -- expected: no errors
- `cd src/client && npm run format:check` -- expected: clean
- `cd src/client && npm test` -- expected: all pass
- `cd src/client && npm run build` -- expected: succeeds (existing budget warning in `company-profile-form.scss` is known)

**Manual checks (if no CLI):**
- Browser at 360 px against the seven layouts in `layouts/my-items/`; swipe in device mode; long names and `$999,999.99` at 200% text; from 1024 px no handle.
