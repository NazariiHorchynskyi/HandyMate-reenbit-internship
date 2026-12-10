---
title: '4.2-T3 Line items on the Estimate form'
type: 'feature'
created: '2026-12-02'
status: 'in-review'
baseline_commit: '64ef9d984364d087a5b8d27ababf3fdf40d48395'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story2/design-note-estimate-line-items-on-the-form.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Estimate form's **Add item** button does nothing, so the Provider cannot put Line items on an Estimate, change their quantity or remove them. The Item picker (4.2-T2) and the server limits (4.2-T1) exist but nothing uses them.

**Approach:** Client only, as the approved design note and the layouts in `layouts/estimate-line-items/` say. Make `EstimateLine` editable (− / + stepper, ✕, Taxable chip under the price), let the sheet change quantity and remove rows through its `items` model, let the form page read My Items on each tap of **Choose items**, open the picker, add the returned items as rows, show the banners, and hold one history entry for the form and the picker. Tests are written in the same change, as the developer asked for the whole task at once.

## Boundaries & Constraints

**Always:**
- Decisions of design note section 4 (A–G and items 8–11) are final; the limits (20 rows, 1–999) come from `api/generated/api-limits.ts`, never typed again.
- A row is `EstimateLineItem` (`id`, `name`, `unitPrice`, `type`, `taxable`, `quantity`); the local id is never sent: the request is `{name, unitPrice, type, taxable, quantity}` in row order.
- Pass the saved Estimate's items to the sheet as they are (same shape).
- Use design tokens, `rem()`, signals, `OnPush`; texts from `ERROR_MESSAGES` / `estimate-views.ts`.

**Never:**
- Change the server, the generated client, tax and totals (4.3), Generate link (4.4), or show quantity on the saved screen.
- Edit a row's name, price or tax status; call the API from a row; add confirmation to ✕.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Choose items | tap, My Items read ok | picker opens with `roomLeft` = 20 − rows | N/A |
| Read fails | tap, read fails | banner "Couldn't load…" + Try again; Try again reads again | picker not opened |
| Add | picker Save with items | new rows at the end, quantity 1, `taxable` from tax status; same item twice = two rows | Cancel/✕/Esc/scrim add nothing |
| Stepper | tap + / − | quantity ±1, Subtotal updates; − inactive at 1; + inactive at 999 with "You can add up to 999 of one item." | N/A |
| Remove | tap ✕ | row gone, no confirm, Subtotal updates, focus to next/previous ✕ or Choose items | N/A |
| 20 rows | 20 rows | Choose items `aria-disabled` + "An estimate can have up to 20 items.", tap does nothing | N/A |
| Discard | rows exist, Cancel/‹ Job/Back | "Discard changes?" | no rows: closes at once |
| Back with picker | picker open | closes picker (or asks "Discard changes?" in Add new item form); entry kept while rows exist, given back when none | N/A |
| Save | rows | `POST` with `items` in row order | `400 estimate.*`: red banner with its text, no action, closes on row change or next Save |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates/estimate-line/estimate-line.ts`, `.scss` -- read-only row; becomes `editable` mode with stepper and ✕, chip under the price.
- `src/client/src/app/features/estimates/estimate-sheet/estimate-sheet.ts`, `.html`, `.scss` -- `items` model; Add item button → Choose items, limit state; subtotal.
- `src/client/src/app/features/estimates/estimate-form-page/estimate-form-page.ts`, `.html`, `.scss`, `.spec.ts` -- page owner of picker, My Items read, history, banners.
- `src/client/src/app/features/estimates/estimate-page/estimate-page.ts` -- passes `estimate.items` to the sheet as is.
- `src/client/src/app/features/estimates/estimate-views.ts`, `estimates.testing.ts` -- texts, spec helpers.
- `src/client/src/app/shared/items/item-picker/item-picker.ts` -- add `requestClose()` only (uses `ItemForm.requestClose()`).
- `src/client/src/app/shared/history/overlay-history.ts` -- reuse as is (Job screen pattern, `job-page.ts:306`).
- `src/client/src/app/shared/items/catalog-item.service.ts` -- `list()` for My Items.

## Tasks & Acceptance

**Execution:**
- [ ] `estimate-views.ts` -- `EstimateLineItem` type, `lineItemOf`, `QUANTITY_MAX_MESSAGE` -- shared row type and text
- [ ] `estimate-line/*` -- editable row, stepper, ✕, names with the item -- look of layouts
- [ ] `estimate-sheet/*` -- quantity/remove through `items`, Choose items, 20-row state, `chooseRequested` output
- [ ] `item-picker.ts` -- `requestClose()`
- [ ] `estimate-form-page/*` -- picker, My Items read, banners, history, request mapping
- [ ] `estimate-page.ts`, specs, `estimates.testing.ts` -- adapt to the row type; add tests for every matrix row
- [ ] docs -- update `.claude/rules/client.md` and `CLAUDE.md` structure notes if needed

**Acceptance Criteria:**
- Given the layouts at 360 px and 200% text, when rows are shown, then badge, name, price, chip, stepper and ✕ fit with 48 px targets and nothing is cut.
- Given the matrix rows above, when each is exercised, then the stated result holds.
- `npm run check` passes in `src/client`.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build pass

## Review Triage Log (appended)

- patch (fixed): `chooseItems` rechecks `sending` after the read; `refusalOf` guards non-string codes; `ItemPicker.requestClose()` branches on `adding()` alone; test that two picker sessions give rows their own ids.
- false: `onPicked` `history.leave()` drops the entry (it is a no-op while rows exist); unmapped `estimate.*` codes (`ERROR_MESSAGES` is a `Record`, so every code has a text).
- low, not acted on: focus restore after the picker, live region per quantity, forced-colors on the stepper, test fixture casts, import order.
- deferred idea: a faster way to reach large quantities than repeated + taps (design note decision 9 excludes long press).

## Review Triage Log (appended, review 2: changes after review 1)

- Fixed: `refusalOf` and `isLocked` read `problem.errors` without checking it is an array of objects (a malformed body threw); the `roomLeft` check after the Choose items read; Save in the picker now drops ids that became unavailable. Tests added: `isRowOf` (estimate-views.spec.ts), malformed `errors`, same name with another price is not greyed.
- Left to the developer: a visible "Already added" label (now screen-reader only); a catalog id on rows instead of matching by value; a stale refusal banner when rows change in flight; BA to update issue #245.
- Spec Change Log note: the frozen matrix row "same item twice = two rows" is superseded by the BA decision of 2 Dec 2026 (items already on the Estimate stay in the picker, grey, not selectable).
