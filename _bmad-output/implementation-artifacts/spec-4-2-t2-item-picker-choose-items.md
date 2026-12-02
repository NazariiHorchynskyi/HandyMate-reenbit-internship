---
title: '4.2-T2 Item picker: Choose items (build)'
type: 'feature'
created: '2026-12-01'
status: 'done'
baseline_commit: '5360ab6fe70c2e315efb6d238f07e96ea36eec67'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story2/design-note-item-picker-choose-items-build.md'
  - '{project-root}/docs/design/epic4/story2/design-note-item-picker-choose-items-layouts.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The 2.5 Item picker ("Add item", round marks, one footer button) doesn't match the approved 4.2-T2 layouts; the failing 4.2-T2 specs on this branch describe the new picker, the Save to My Items card and the toast's check icon.

**Approach:** Rebuild the picker as "Choose items" (search, Add new item, square-checkbox rows, a `roomLeft` limit, Cancel and Save), give the shared checkbox a `card` look used by the item form, and give the shared toast a white card with a green check by default (`{ icon: false }` for non-success toasts), as the approved Design Note says (D2 approved).

## Boundaries & Constraints

**Always:** no raw rgba, hex or px in styles (the toast shadow too: `rem()` and `color-mix` with `var(--color-scrim)`, decided at approval); make every 4.2-T2 test pass without changing what it expects; keep every other test green; tokens and `rem()`, signals, OnPush, control flow; `done`/`ItemPickerResult` unchanged; the picker's look matches `layouts/estimate-line-items/` at 360 px and 200% text.

**Never:** edit any `*.spec.ts` expectations; touch the server, the Estimate form, Line item rows (4.2-T3) or the limit on the server (4.2-T1); show Save to My Items in My Items; change anything in `provider-sheet.service.ts`, `screen-header.ts` or `choose-customer.ts` except adding `{ icon: false }` to their one `toast.show` call.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | items, `roomLeft` 20 | "Choose items", nothing ticked, Save `aria-disabled="true"`, focus on body | N/A |
| Tick / untick | tap row | toggles; tap order kept across searches | N/A |
| Limit | ticks == `roomLeft`, tap unticked row | not ticked; "You can add {roomLeft} more items." in footer; hidden after next untick | N/A |
| Save | ≥1 tick | `added` with items in tap order | inactive Save: tap ignored |
| Cancel / ✕ / Esc / scrim | any ticks | `closed` at once, no "Discard changes?" | N/A |
| Add new item, box ticked | form Save → server answer | `added` [saved item]; `ToastService.show('Saved to My Items.')` once | save errors as 2.5-T2c |
| Add new item, box unticked | form Save | `added` [typed item]; no toast | N/A |
| Failure / "Coming soon" toast | `show(msg, { icon: false })` | white card, no check | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/items/item-picker/item-picker.{ts,html,scss}` -- rebuild; keep `finished` guard, `onItemAdded`, `onFormClosed`, `searchItems`/`compareItemNames`, the `data-sheet-initial-focus` body.
- `.../item-picker/item-picker.spec.ts`, `item-picker-add-item.spec.ts` -- the contract (read only).
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- `heading`, `closeRequested`, `appSheetFooter` slot; Esc/✕/scrim already emit.
- `src/client/src/app/shared/items/item-row/item-row.{ts,scss}` -- `selected` makes `role="checkbox"`; end slot `appItemRowEnd`; `@container (max-width: 20rem)` for large text. My Items rows (no role) must not change.
- `src/client/src/app/shared/ui/checkbox/checkbox.{ts,scss}` -- `card` stub exists; `<label class="row">` toggles on tap.
- `src/client/src/app/shared/items/item-form/item-form.html` -- `<app-checkbox label="Save to My Items" …>` under `@if (saveChoice())`.
- `src/client/src/app/shared/ui/toast/toast.service.ts`, `toast-outlet.{ts,scss}` -- `Toast { id, message }`; outlet host is `role=status` polite atomic.
- `src/client/src/styles/_fields.scss` -- `button-primary`, `button-secondary`, `field-input`, `typography`.
- Toast callers getting `{ icon: false }`: `layout/provider-shell/provider-sheet.service.ts:62`, `layout/provider-shell/screen-header/screen-header.ts:140`, `features/jobs/choose-customer/choose-customer.ts:250`.

## Tasks & Acceptance

**Execution:**
- [x] `shared/ui/toast/toast.service.ts` -- `show(message, options?: { icon?: boolean })`; `Toast` gets `icon: boolean` (default true) -- D2.
- [x] `shared/ui/toast/toast-outlet.{ts,scss}` -- `<span class="icon" aria-hidden="true"><svg …check…></span>` when `icon`; white card, radius md, shadow `0 rem(4px) rem(16px) color-mix(in srgb, var(--color-scrim) 12%, transparent)` (as sticky-action-bar.scss), bold 18 px ink-primary; 24 px `success` circle, white check; update doc comment.
- [x] three toast callers -- add `{ icon: false }` only.
- [x] `shared/ui/checkbox/checkbox.{ts,scss}` -- `[class.card]="card()"` on the label; card: `primary-tint`, radius md, 12/16 px padding, label `title` (bold 18 px), hint as is, fill kept when unchecked.
- [x] `shared/items/item-form/item-form.html` -- `[card]="true"` on Save to My Items.
- [x] `shared/items/item-picker/item-picker.{ts,html,scss}` -- heading "Choose items"; search `aria-label="Search items"` placeholder "Search", no label/magnifier; Add new item (secondary, full width) always; rows with a square box end mark; `roomLeft` limit with `limitReached` signal; footer: limit flag (warning-tint, 4 px warning left edge, radius md) above Cancel (secondary) and Save (primary; `aria-disabled` + inactive look surface-sunken / ink-disabled); `ToastService` show on `saved` only.
- [x] `shared/items/item-row/item-row.scss` -- in the 20 rem container query, checkbox rows only: badge on its own top line with the end slot at the top right; name, then price and chip at full width.
- [x] `_bmad-output/implementation-artifacts/deferred-work.md` -- anything found and left out.

**Acceptance Criteria:**
- Given the branch, when `npm run check` runs, then all tests (4.2-T2 included) pass, lint, format and build are clean.
- Given My Items, when its rows and Add new item form render, then nothing changes (no Save to My Items, same row).
- Given any success toast, when shown, then it is the white card with the green check, announced politely once.

## Design Notes

The limit flag reads `You can add ${roomLeft()} more items.` (N = 1 open with the BA). The inactive Save keeps `type="button"` and returns early in its handler. The check SVG path matches the picker's 2.5 check (`M6 12.5l4 4 8-9`).

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests, build pass.
- `cd src/client && npm audit --omit=dev` -- expected: no high vulnerabilities.

**Manual checks (if no CLI):**
- With the Docker stack: a success toast (Tax & time zone Save) and "Coming soon" (bell) at 360 px and 200% text.

## Implementation Notes

- Bold 18 px is the `body-strong` type (the `title` token is 22 px), for the checkbox card label and the toast text; the design note is corrected.
- The limit flag sits in a `role="status"` region that is in the DOM before the text, so a refused tick is announced.
- At large text the box is placed by the picker's own `@container (max-width: 20rem)` rule on `.mark` (the row is the size container and is positioned for checkbox rows), not with `::ng-deep` from the row; the mark has `pointer-events: none`, so a tap on it reaches the row's button.
- Added a toast-outlet test for `{ icon: false }` (matrix row "Failure / Coming soon toast"); no existing expectation changed.
- `npm run check`: 140 files, 2630 tests pass; lint, format, build clean (the `company-profile-form.scss` budget warning predates this task). `npm audit --omit=dev`: 0 vulnerabilities.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | edge | `.limit-region:empty { display: none }` hides the live region until the text comes | medium | patch | display:none drops the region from the accessibility tree; region and text then appear together, often not announced |
| 2 | edge, blind | a second refused tick isn't announced | low | patch | `limitReached.set(true)` again changes nothing in the region; re-creating the text node per refusal is a small template change |
| 3 | edge, blind | `roomLeft` 0 or negative reads "You can add 0 more items." | maybe-false (medium) | defer | depends on whether 4.2-T3 opens the picker with no room; the card's BA question 3 |
| 4 | edge, blind | "You can add 1 more items." for N = 1 | low | defer | the card's BA question 2 (text for N = 1) |
| 5 | edge | `roomLeft` drops below the ticks while open | false | reject | the Estimate form behind the sheet is inert while the picker is open, so its Line items can't change |
| 6 | edge | limit reached while a search hides the ticked rows | low | reject | clearing the search shows them; a fix adds behaviour no source asks for |
| 7 | blind | Add new item ignores `roomLeft` | maybe-false (medium) | defer | the card's BA question 3 (Add new item with no room) |
| 8 | blind | inactive Save looks active in forced colours | low | patch | the dimming is only colours, dropped in forced colours; one media rule |
| 9 | blind | spec audit command differs from CI | false | reject | the developer's prompt asks for `--omit=dev`; fix would edit the spec; `--audit-level=high` also run at the end |
| 10 | blind | the picker's look has no manual check | false | reject | fix edits the spec; already deferred to 4.2-T3 in deferred-work |
| 11 | blind | no test that a success toast keeps its check | false | reject | `toast-outlet.spec.ts` "holds its text and one decorative check icon" covers `show('Saved.')` |
| 12 | blind | the design note gives the shadow in raw px and rgba | low | patch | note 4.3 differs from the approved spec decision |
| 13 | blind, verification | `onItemSaved`'s `finished` guard is untested | low | defer | the form's busy state blocks a second `saved`; only reachable if the form misbehaves |
| 14 | blind | the limit flag stays after a search | low | reject | "hides after the next untick" is the design note's decision; BA question 2 open |
| 15 | blind | the large-text box offset depends on the row's badge size | low | patch | one comment in item-row.scss pointing to the picker |
| 16 | verification | no caller test checks `{ icon: false }` | medium | patch (Choose customer) + defer (the other two) | `choose-customer.build.spec.ts` gets the assertion; `provider-sheet.service.spec.ts` and `screen-header.spec.ts` belong to other developers, who agreed to the one argument only |
| 17 | verification | no test that the limit text hides after an untick | medium | patch | a new test in `item-picker.spec.ts`; no existing expectation changes |
