# Design Note: BUG-048, BUG-062, BUG-063, BUG-064. One list order, one lock line, and two spacing fixes
**Tasks:**
- [BUG-064 Lock lines look different on each screen, and the Notes label and heading need the new lock line](https://github.com/Reenbit/camp-2026-mmartsinko/issues/736) (Story 2.1: "Create and edit a Customer card"; also 3.3, 5.4, 6.4)
- [BUG-048 Customers, My Items and Choose items aren't sorted letters first, then digits, then other characters](https://github.com/Reenbit/camp-2026-mmartsinko/issues/713) (Story 2.2: "Customer list and search"; also 2.4, 2.5)
- [BUG-063 The Taxable / Not taxable label in Line items is lower than in My Items](https://github.com/Reenbit/camp-2026-mmartsinko/issues/735) (Story 4.2: "Line items on an Estimate")
- [BUG-062 On Choose customer "‹ New job" and the title sit lower than on every other screen with "‹ …"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/733) (Story 3.2: "Choose or add a Customer for a Job")

**Author:** Andriy Kravchenko  
**Date:** 2026-12-23

## 1. What this touches
Four small client fixes where the app differs from `DESIGN.md`, `EXPERIENCE.md` and `epics.md` on `main` (`feature/regression` doesn't have the newest rules yet).

- **List order:** every list uses letters A–Z, then digits 0–9, then everything else, including non-Latin letters. Case and accents are ignored. `compareItemNames` moves from `shared/items/item-search.ts` to `shared/formatting/name-order.ts` as `compareNames`. Customers, Archived customers and Choose customer sort their list with it once, as My Items and Choose items do, and `matchCustomers` only filters.
- **Lock lines:** a new `shared/ui/lock-line/` (`meta` text, `ink-secondary`, a 16 px lock that grows with the text, a 4 px gap, the lock beside the first line) replaces five separate copies: the Customer form, the Customer card, Profit, the Estimate screen and the view-only Visit.
- **Notes:** the form label and the card heading become "Notes". "Only you see these notes." goes under the field, with the counter on the right of the same line and an error below, and under the white card on the Customer card, where it is also part of the region's name for a screen reader. Server comments that quote the old label change too, so `openapi.json` and the generated client change in descriptions only.
- **Taxable label** (`document-line.scss`): the padding becomes `var(--spacing-1) var(--spacing-3)`, as in My Items; both take the label from one mixin (`styles/_tax-chip.scss`). In the large-text layout the radius becomes `calc(0.7em + var(--spacing-1))`, or the label would stop being a pill.
- **Choose customer header** (`back-header.scss`): no padding above the back, the title pulled 8 px up, 10 px under it. The back stays above the title (`z-index: 1`), so its whole 48 px target takes the tap. The shell's header and this one take the spacing from one place (`styles/_back-row.scss`).
- **Layouts drawn again:** the Customer card, its three form states, the four layouts of `layouts/delete-customer/` and the view-only Visit. Layouts that differ by a few pixels of spacing stay.

**Not changed:** the database, the API contract and the server's order of the lists; the two rows of the Choose customer header; the two lines for a future Visit of a Completed or Canceled Job, which belong to [their own task](https://github.com/Reenbit/camp-2026-mmartsinko/issues/716).

## 2. Data flow
1. A list screen loads all its Customers or items in one answer, as now.
2. The client sorts them by group (letter, digit, other), then by name, then by id: `(1) Cleaning`, `7 Stars`, `Zed`, `apple` becomes apple, Zed, 7 Stars, (1) Cleaning.
3. The search filters the sorted list as the Provider types.
4. In the Customer form the lock line always shows under Notes. From 900 characters the counter joins it, and moves to the next line when large text leaves no room. A screen reader reads the lock line, the counter and the error with the field (`aria-describedby`).

**Tests that fail before the fix:** the order (`name-order.spec.ts`, `customer-search.spec.ts`), the component (`lock-line.spec.ts`), the Notes texts and places (`customer-form.spec.ts`, `customer-page.spec.ts`) and the declared spacing (`document-line.spec.ts`, `back-header.spec.ts`). jsdom draws nothing, so the look is checked by hand.

## 3. Alternatives

### Where Customers are sorted
#### Option A1: Only in the client, with the rule of My Items
- **Pros:** one rule for all five lists, already written and tested.
- **Cons:** it has to move to the server if the lists ever get pages.

#### Option A2: In the client and in the Customer list query
- **Pros:** the endpoint also returns the agreed order, with no migration.
- **Cons:** the rule is written twice, in TypeScript and in SQL, with no difference on the screen.

### How the lock lines become the same
#### Option B1: A shared `LockLine` component
- **Pros:** one place for the look; the two Visit lines of the other task can use it.
- **Cons:** five templates change.

#### Option B2: Correct the styles on each screen
- **Pros:** fewer template changes.
- **Cons:** keeps five copies, which is how they came to differ.

### The Choose customer header
#### Option C1: Change the spacing in `BackHeader`
- **Pros:** a few lines in a component only this screen uses.
- **Cons:** two headers need the same values, so they move to a shared partial.

#### Option C2: Use the shell's header
- **Pros:** one header for every screen.
- **Cons:** this screen opens over the New job form and has no route, so the change is much larger.

## 4. Chosen approach and why
1. **Sorting: Option A1.** **Reason:** the lists come whole and My Items already works this way.
2. **Lock lines: Option B1.** **Reason:** the bug comes from separate copies, and two more lines are coming.
3. **Choose customer: Option C1.** **Reason:** only the spacing is wrong, and the issue asks for no more.
4. **Numbers compare as text** ("10 ft hose" before "2 ft hose"). **Reason:** My Items works this way today, and the documents don't ask for another order.

## 5. Risks and impact
1. **Conflict in `visit-sheet`:** Nazarii Horchynskyi's task for the two other Visit lines changes the same files; its lines should use `LockLine`.
2. **Customer order inside the letters:** names with an apostrophe or a hyphen may move, because the client compares them differently from SQL Server. They then match My Items.
3. **Choose customer's back:** the title overlaps the bottom 8 px of its target, so the tap there is checked by hand.
4. **Line item rows can become slightly taller** on the Estimate, Invoice and Customer's pages; checked at 360 px and at 200% text.
5. **QA:** the BA updates TC-2.1-01 and TC-2.1-06 (old Notes texts) and TC-2.4-06 (old order: signs before digits).

## 6. Technologies
- Angular – 22, TypeScript – 6, SCSS, Vitest – 5.
- .NET – 10 and NSwag – 14, only to generate `openapi.json` and the client again.
- No new package and no migration.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
0.75 hours.

- list order, Taxable label and Choose customer header - 0.2;
- lock line and the Notes texts - 0.2;
- layouts - 0.1;
- review fixes and the full checks - 0.25.
