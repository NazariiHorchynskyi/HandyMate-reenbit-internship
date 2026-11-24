# Design Note: 2.4-T2a. Tests: shared item search and sort order
**Task:** [2.4-T2a Tests: shared item search and sort order](https://github.com/Reenbit/camp-2026-mmartsinko/issues/153) (Story 2.4: "My Items")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-19

## 1. What this touches
**Client only, tests first.** This task writes the failing Vitest unit tests for 2.4-T2b ([#154](https://github.com/Reenbit/camp-2026-mmartsinko/issues/154)): one search rule and one sort rule for catalog items, shared by the My Items screen (2.4-T4) and the Item picker (2.5-T1). The rules come from the approved story (`My Items_Stories_2026.11.19.md`, §2.1 and §2.2).

- **Stubs** (`src/client/src/app/shared/items/item-search.ts`, new): `searchItems(items, text)` returns `items` unchanged, `compareItemNames(a, b)` returns `0`. They exist only so the tests compile; 2.4-T2b replaces their bodies.
- **Tests** (`src/client/src/app/shared/items/item-search.spec.ts`, new): a `describe` block for the search and one for the sort.

**Not in this task:** the real rules (2.4-T2b), the My Items screen, the Item picker, any server change, and any change to the Customer search (`features/customers/customer-search.ts`).

## 2. Data flow
The functions are pure, so the "flow" is what each test gives and what it expects back.

1. **Fixture.** A short list of items with only `id` and `name`, for example "AC repair", "#2 filter", "Café cleaning", "Gutter cleaning", "Paint touch-up", "3/4\" pipe". The list is deliberately not in A–Z order, so a stub that changes nothing can't pass by chance.
2. **Search** (`searchItems(items, text)` → the matching items, in the order they were given):
   - Empty and spaces-only text → every item, in the given order.
   - One character "a" → every name containing "a" (and the fixture has names without "a").
   - Partial word: "filt" → "#2 filter".
   - Case and accents: "AC REPAIR" and "ac repair" → "AC repair"; "cafe" → "Café cleaning".
   - Words in any order: "filter 2" and "2 filter" → "#2 filter"; "repair AC" → "AC repair".
   - Every word must match: "AC paint" → not "AC repair".
   - Extra spaces between words are ignored: "  AC    repair " → "AC repair".
   - No match → an empty list.
3. **Sort** (`[...items].sort(compareItemNames)` → names in display order):
   - "bob", "Anna", "Carl" → Anna, bob, Carl (case ignored).
   - "3/4\" pipe", "#2 filter", "Zinc", "apple" → apple, Zinc, #2 filter, 3/4" pipe: letters A–Z first, then names that start with a symbol, then names that start with a digit.
   - Two items named "Dana" with ids "b" and "a", given in that order → id "a" first, then "b".
4. **Result.** `npm run test` compiles the spec and every test fails against the stubs (see decision 3 for the one exception).

## 3. Alternatives

### Where the functions and the tests live

#### Option A: `shared/items/`
- **Pros:**
  - Both users (My Items in More, the Item picker inside the Estimate and Invoice editors) are in different features; `shared/` is where the project already keeps code used by several features (`shared/formatting`, `shared/validation`).
- **Cons:**
  - A new folder under `shared/`.

#### Option B: `features/my-items/item-search.ts`, like `customer-search.ts`
- **Pros:**
  - Same pattern as the Customer search.
- **Cons:**
  - The Item picker (2.5) would import from another feature's folder.

### What type the functions take

#### Option A: a small `{ id: string; name: string }` shape, generic over the item type
`searchItems<T extends NamedItem>(items: readonly T[], text: string): T[]` and `compareItemNames(a: NamedItem, b: NamedItem): number`.
- **Pros:**
  - Doesn't wait for the generated `CatalogItem` DTO from 2.4-T1b; the tests need no API client.
  - The screen gets its own item type back, with price, Type and Tax status, without mapping.
- **Cons:**
  - None worth noting.

#### Option B: the generated catalog item response type
- **Pros:**
  - Same as `searchCustomers`, which takes `CustomerListItemResponse`.
- **Cons:**
  - 2.4-T1b isn't merged, so the tests wouldn't compile; every fixture would need every field.

### Tests that can't fail against "input unchanged" stubs
The issue defines the stubs and says "all tests compile and fail". The empty-text case expects exactly the input back, so it passes against the stub.

#### Option A: keep it as its own test and accept that it passes now
- **Pros:**
  - One behaviour per test; the test still guards against a broken empty-text rule in 2.4-T2b.
- **Cons:**
  - "All fail" isn't literally true; this is written down in the PR.

#### Option B: put the empty-text check inside another, failing test
- **Pros:**
  - Every `it` fails.
- **Cons:**
  - Mixes two rules in one test only to make it red; a failure message is less clear.

### The order among names that start with a digit or a symbol
The story says only that they go "after Z". It doesn't say whether "#2 filter" comes before "3/4\" pipe" or after.

#### Option A: the test checks only that both are after the letter names
- **Pros:**
  - Tests only what the client approved; 2.4-T2b is free to pick `Intl.Collator` or a hand-written rule.
- **Cons:**
  - A slightly longer assertion (the first two names exactly, the last two as a set).

#### Option B: the test fixes one order: symbols, then digits
- **Pros:**
  - A fully defined order, so the list looks the same on every device and the test catches any change to it.
- **Cons:**
  - The story doesn't state this order; it is the developer's decision until the BA confirms it.

## 4. Chosen approach and why
1. **Location: Option A, `shared/items/`.**  
   **Reason:** two features use the rule; `shared/` already holds cross-feature helpers.
2. **Type: Option A, a generic `{ id, name }` shape.**  
   **Reason:** the tests don't depend on 2.4-T1b, and the screens keep their own item type.
3. **Empty-text test: Option A, its own test that passes against the stub.**  
   **Reason:** clear tests matter more than a red count; every other test fails against the stubs.
4. **Digit and symbol order: Option B, letters A–Z, then names that start with a symbol, then names that start with a digit.**  
   **Reason:** a fixed order is easier to test and predictable for the Provider; agreed with the developer on 2026-11-19. The BA is asked to confirm it (section 7).

## 5. Risks and impact
1. **CI on a branch with failing tests:** `npm run check` runs the tests, so a PR with only this task is red by design. Merge it together with 2.4-T2b, or don't open its PR into `feature/2.4-my-items` alone.
2. **Fixtures that pass the stub by chance:** an input already in A–Z order, or a search where every name matches, would pass. Each fixture is checked against the stub once before the commit.
3. **Locale-dependent sort:** if 2.4-T2b uses `localeCompare` without a fixed locale, the CI runner and a laptop could order differently. The tests use only ASCII names (plus "Café" for search), so they don't depend on the runner's locale.
4. **Existing functionality:** none. No existing file changes; the Customer search keeps its one-substring rule.

## 6. Technologies
- Angular – 22 (`ng test` with the `@angular/build` unit-test builder).
- Vitest – 5.
- TypeScript – 6.

## 7. Questions for the BA/QA intern
- **Requirements:** the tests put names that start with a symbol before names that start with a digit ("#2 filter" before "3/4\" pipe"). Please confirm this order with the client; the story says only "after Z".
- **Requirements:** does a name that starts with an accented letter ("Éclair") sort with E, or with the symbols at the end?
- **Requirements:** inside the digit group, do numbers sort by value ("2 ft hose" before "10 ft hose") or as text ("10 ft hose" before "2 ft hose")? The tests don't fix this order yet.
- **Requirements:** should the search treat the curly quote a phone keyboard types (3/4”) the same as the straight quote in a saved name (3/4" pipe)? The tests don't cover it yet.
- **Future considerations:** the story says the search rule "is the same for search everywhere in the app", but the Customer search matches the whole text as one substring. Should the Customer search move to the multi-word rule in a separate task (already noted as open in #154)?

## 8. Estimate
2 hours.

- Stubs and the `NamedItem` shape – 0.25 h;
- Search tests and fixture – 0.75 h;
- Sort tests – 0.5 h;
- Run against the stubs, `npm run check` (format, lint) – 0.5 h.

---

# Design Note: 2.4-T2b. Add the shared item search and the My Items sort order
**Task:** [2.4-T2b Add the shared item search and the My Items sort order](https://github.com/Reenbit/camp-2026-mmartsinko/issues/154) (Story 2.4: "My Items")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-19

## 1. What this touches
**Client only.** This task replaces the bodies of the two stubs from 2.4-T2a in `src/client/src/app/shared/items/item-search.ts`, so the 12 tests in `item-search.spec.ts` pass without changing them. My Items (2.4-T4c) and the Item picker (2.5-T1c) will call these functions.

- **`fold`** (lower case without accents) moves from a private function in `features/customers/customer-search.ts` to `shared/formatting/fold.ts`, with a small spec of its own. The Customer search imports it and matches exactly as before.
- **`searchItems(items, text)`**: the multi-word search.
- **`compareItemNames(a, b)`**: the My Items order.

**Not in this task:** changing how the Customer search matches (the Open question in #154), the screens, and any server change.

## 2. Data flow
1. **Fold.** `fold(value)` = `normalize('NFD')`, remove the combining marks (`\p{M}`), `toLowerCase()`. "Café" and "CAFÉ" become "cafe". The same code as today, moved without any change.
2. **Search** (`searchItems(items, text)`):
   1. Fold the text and split it on whitespace, dropping empty parts: `"  AC    repair "` → `["ac", "repair"]`.
   2. No words → a copy of every item, in the given order.
   3. Otherwise keep an item when its folded name contains **every** word, anywhere and in any order. `"filter 2"` → `"#2 filter"`.
   4. Return the items that are kept, in the given order, as the caller's own type `T`.
3. **Sort** (`[...items].sort(compareItemNames)`):
   1. Fold both names.
   2. **Group** by the first character of the folded name: a letter (`\p{L}`) → 0, any other character (a symbol) → 1, a digit (`0–9`) → 2. A lower group comes first. This gives letters A–Z, then "#2 filter" and "@home visit", then "1st floor" and "3/4\" pipe".
   3. In the same group, compare the folded names by character code. Case and accents are already gone, so "caulking" sits between "Attic fan" and "Drain cleaning", and "Émile" equals "Emile".
   4. Equal folded names → compare the ids by character code, so the order is the same however the list arrives.

## 3. Alternatives

### Where `fold` goes

#### Option A: `shared/formatting/fold.ts`
- **Pros:**
  - `shared/formatting/` already exists and holds pure string functions; the rules in `client.md` already allow it, so no new exception is needed.
  - One fold for every search in the app; the next search imports it instead of copying it.
- **Cons:**
  - `formatting/` is described as "US formats"; `fold` prepares text for comparison rather than formatting it for display. The folder comment in `client.md` gets one more word.

#### Option B: a new folder `shared/text/`
- **Pros:**
  - A more exact name.
- **Cons:**
  - A new folder in `shared/` needs another exception in the `client.md` rules for one small function.

#### Option C: a copy of `fold` in `item-search.ts`
- **Pros:**
  - The Customer search file isn't touched.
- **Cons:**
  - Two copies of the rule that must stay equal; the card asks to reuse it.

### How names are compared inside a group

#### Option A: fold, then compare by character code
- **Pros:**
  - The same result in every browser and on the CI runner; it doesn't depend on the device's locale or its ICU version (risk 3 of the 2.4-T2a part).
  - It uses the same `fold` as the search, so "same name" means the same thing in both.
- **Cons:**
  - Punctuation inside a name is ordered by its code ("deck-staining" before "deck staining" is not guaranteed to look natural), and numbers inside a name sort as text ("10 ft hose" before "2 ft hose").

#### Option B: `Intl.Collator('en-US', { sensitivity: 'base', numeric: true })`
- **Pros:**
  - Natural order for numbers inside names; standard handling of accents.
- **Cons:**
  - The collator orders punctuation and digits by its own rules, so the group rule (symbols, then digits) still has to be written by hand around it.
  - The result can differ between browsers and ICU versions; equal-under-the-collator and equal-under-`fold` could disagree.

## 4. Chosen approach and why
1. **`fold`: Option A, `shared/formatting/fold.ts`.**  
   **Reason:** no new folder and no new rule exception; one shared rule; agreed with the developer on 2026-11-19. It is imported directly (`../../shared/formatting/fold`), the way `customer-search.ts` imports `phone`, not through the `formatting.ts` barrel.
2. **Search: fold, split on whitespace, every word with `includes`.**  
   **Reason:** it is exactly the rule in the card and the tests; no library is needed.
3. **Sort: the three groups, then Option A (folded names by character code), then the id.**  
   **Reason:** a predictable order on every device and in CI. An accented first letter sorts with its base letter ("Éclair" with E), because the accent is folded away before the group is chosen; "Émile" and "Emile" are the same name and are ordered by id. Numbers inside names sort as text until the BA answers the question in section 7 of the 2.4-T2a part.

## 5. Risks and impact
1. **Customer search:** `customer-search.ts` changes only its import. Its 7 tests run unchanged and prove the behavior is the same.
2. **Performance:** `compareItemNames` folds both names on every comparison, about n·log n folds. For a catalog of a few hundred items this is well under a millisecond. If a screen ever needs more, it can fold once before sorting.
3. **Names with leading spaces:** the group is chosen from the first character, so " Zinc" would go with the symbols. The server trims names on save (2.4-T1b), so this isn't handled here.
4. **The order among symbols and digits** follows the 2.4-T2a decision (symbols, then digits) and can change if the BA answers otherwise; only `compareItemNames` and its tests would change.

## 6. Technologies
- Angular – 22.
- TypeScript – 6 (`String.prototype.normalize`, Unicode property escapes `\p{L}` and `\p{M}`).
- Vitest – 5.

## 7. Questions for the BA/QA intern
None new. The open questions are in section 7 of the 2.4-T2a part. This task answers one of them for now: a name that starts with an accented letter ("Éclair") sorts with E.

## 8. Estimate
1.5 hours. For comparison, 2.4-T1a (failing tests and stubs on the server) took about 1 h 10 min. This task has a similar amount of code but no test design, plus the BMAD spec and review loop.

- Move `fold` to `shared/formatting/` with its spec – 0.25 h;
- `searchItems` – 0.25 h;
- `compareItemNames` – 0.25 h;
- BMAD spec, review loop and fixes – 0.5 h;
- `npm run check`, `npm audit` – 0.25 h.

## 9. Progress
### 2.4-T2b
- **2026-11-19, done** as in section 4, on `task/item-search-#154` → `feature/2.4-my-items`: this note (`4055f83`); `fold` moved to `shared/formatting/fold.ts` with its spec, the Customer search imports it (`4d844c8`); `searchItems` (`b6416b1`); `compareItemNames` (`a5210ef`); the review fixes (`9c9c389`). Built with `bmad-build` (spec `_bmad-output/implementation-artifacts/spec-2-4-t2b-item-search-and-sort.md`, oneshot route).
- **Review (Blind Hunter, 9 findings):** two tests added to `item-search.spec.ts` with the developer's OK (an accented first letter sorts with its base letter; names that differ only in accents are ordered by id), the 12 existing tests unchanged; the comments on `fold` and `searchItems` narrowed; two entries deferred (`fold` keeps ø, ł, æ, ß; the Customer search's single-substring rule); the rest rejected, reasons in the spec.
- **Tests:** all 14 tests in `item-search.spec.ts` pass (12 from 2.4-T2a, 2 new); `fold.spec.ts` 2 new; the 7 Customer search tests pass unchanged. `npm run check`: 88 files, 1,582 tests pass, lint and format clean, the build's only warning is the existing `company-profile-form.scss` budget (not touched here). `npm audit --omit=dev`: 0 vulnerabilities.
- **Actual:** about 25 min (2026-11-19, 21:06–21:30), including this note; estimate 1.5 h.
