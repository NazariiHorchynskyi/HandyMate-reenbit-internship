---
title: '2.4-T2b Add the shared item search and the My Items sort order'
type: 'feature'
created: '2026-11-19'
status: 'in-progress'
baseline_commit: '4055f8319979b67ee94d81cc1612f3fd9bd4711f'
route: 'oneshot'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story4/design-note-shared-item-search-and-sort-order.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `searchItems` and `compareItemNames` in `src/client/src/app/shared/items/item-search.ts` are 2.4-T2a stubs, so the 12 tests in `item-search.spec.ts` fail and `npm run check` is red on `feature/2.4-my-items`. My Items (2.4-T4c) and the Item picker (2.5-T1c) need the real rules.

**Approach:** Move the private `fold` (NFD, drop `\p{M}`, lower case) unchanged from `features/customers/customer-search.ts` to `shared/formatting/fold.ts` with a small spec; the Customer search imports it directly, the way it imports `phone`, and its 7 tests prove it matches as before. `searchItems`: fold the text, split it on whitespace, drop empty parts; no words → a copy of every item in the given order; otherwise keep the items whose folded name contains every word, in the given order. `compareItemNames`: group by the first character of the folded name (letter `\p{L}` → 0, any other character → 1, digit `0–9` → 2), then the folded names by character code, then the ids by character code. "Éclair" sorts with E; "Émile" and "Emile" are equal and ordered by id. No `Intl.Collator` and no `localeCompare` (design note 2.4-T2b, decisions 1–3).

**Never:** change `item-search.spec.ts` or the `NamedItem` shape and signatures; change how the Customer search matches; export `fold` through the `formatting.ts` barrel; add a new folder under `shared/`.

</frozen-after-approval>

## Implementation Notes

Three commits, each ending with "(2.4-T2b)": (a) `fold` in `shared/formatting/fold.ts` + `fold.spec.ts`, `customer-search.ts` imports it; (b) `searchItems`; (c) `compareItemNames`. Check with `npx ng test --watch=false --include src/app/shared --include src/app/features/customers` after each, then `npm run check`.
