---
title: '2.4-T4b Failing tests and stubs for the My Items screen'
type: 'feature'
created: '2026-11-19'
status: 'in-review'
baseline_commit: '4b2da7e3c43238d41833184e4c256d108054ce3d'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story4/design-note-my-items-screen.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The My Items screen (More → My Items) has no code. 2.4-T4c needs the failing Vitest component tests that describe it, and the stubs that fix the contract it builds behind, before it starts.

**Approach:** Add compiling stubs with empty templates and do-nothing methods, exactly as named in section 4.1 of the design note. Then write the 16 tests of section 4.3 against a stubbed `CatalogItemService`, copying the Customers tab test patterns (`customers-page.spec.ts`, `more-page.spec.ts`). Make 4 commits: (a) stubs, (b) navigation, list and row tests, (c) states and search tests, (d) item menu tests. Each message ends with "(2.4-T4b)".

## Boundaries & Constraints

**Always:**
- Every new test compiles and fails against the stubs. The check "nothing for the first 300 ms" lives inside the skeleton test.
- Tests import the item type and enums only from `features/my-items/catalog-item.ts`. They provide `{ provide: CatalogItemService, useValue: { list } }`.
- The Edit form and the delete flow are seen only through the page's `editing()` and `deleting()` signals.
- The "no other buttons" menu test counts the action buttons and leaves out the sheet's ✕ (`.close`).
- Fixtures use real-looking names in an order that is not My Items order, and include a name that doesn't match the search. This way the 2.4-T2a stubs of `searchItems` and `compareItemNames` can't pass them.
- Stage only `src/` and this spec. Never stage `.claude/`. Don't push.

**Never:**
- Build any part of the screen: no template markup, no styles, no logic, no "My Items" row in `MORE_SECTIONS`.
- Change existing code or tests other than the following:
  - the new `my-items` entry in `more.routes.ts`;
  - the agreed change of the Settings-rows test in `more-page.spec.ts`.
- Touch `shared/ui/sheet`, `item-search.ts`, the generated client, `epics.md`, `EXPERIENCE.md`, `DESIGN.md` or the PRD.

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/customers/customers-page/customers-page.spec.ts` -- the pattern to copy:
  - `create(...answers)`, where each call answers with the next Observable;
  - `settle()`, `rowNames()`, `button(text)`;
  - fake timers with `SKELETON_DELAY_MS`;
  - `throwError` and then `of` for Try again.
- `src/client/src/app/features/more/more-page/more-page.spec.ts` -- full `routes` with `RouterTestingHarness` and `signIn()`. Change the Settings test (line 55) and add the "opens My Items" test next to the "opens Account" test.
- `src/client/src/app/features/more/more.routes.ts` -- add the `my-items` lazy entry (title "My Items") after `company-profile`.
- `src/client/src/app/shared/ui/screen-state/screen-state.ts` -- `SKELETON_DELAY_MS`. It renders `.empty-title`, `.empty-text` and `app-banner` with Try again.
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- `.scrim`, `[role="dialog"]`, the h2 title, `.close`.
- `src/client/src/app/shared/items/item-search.ts` -- the rules the page will use. They are stubs here, so don't change them.
- `src/client/src/app/shared/formatting/currency.ts` -- `formatCurrency` (`$1,234.56`). The tests write the expected strings literally.

## Tasks & Acceptance

**Execution:**
- [x] (a) Stubs, as in section 4.1 of the design note:
  - `features/my-items/catalog-item.ts`: the enums and `CatalogItem`;
  - `features/my-items/catalog-item.service.ts`: `list()` returns `NEVER`, `providedIn: 'root'`;
  - `shared/items/item-row/item-row.ts` and `shared/items/item-row-data.ts`: `ItemRowData`;
  - `features/my-items/item-menu/item-menu.ts`;
  - `features/my-items/my-items-page/my-items-page.{ts,html,scss}`: `editing` and `deleting` are `null` signals;
  - `features/my-items/my-items.routes.ts`;
  - the `more.routes.ts` entry.

  Each stub gets a doc comment that says "Stub for 2.4-T4b; 2.4-T4c builds it". Check that `npm run build` and `npm run lint` pass.
- [x] (b) In `more-page.spec.ts`, tests 1–2. In `my-items-page.spec.ts`, tests 3–7 (navigation, list and rows).
- [x] (c) In `my-items-page.spec.ts`, tests 8–12 (states and search).
- [x] (d) In `my-items-page.spec.ts`, tests 13–16 (item menu).

**Acceptance Criteria:**
- Given the stubs, when `npm run build`, `npm run lint` and `npm run format:check` run in `src/client`, then all pass.
- Given the 16 tests, when `npm test` runs, then all 16 fail.
- Given the same run, then every other test passes, except the 12 tests of 2.4-T2a (PR #178 is not in the base).
- Given test 1 in `more-page.spec.ts`, then it expects Company profile, My Items, Tax and time zone, Account, with `/more/my-items` as the My Items link.

## Implementation Notes

Four commits, each ending with "(2.4-T4b)":
- `cb8ae03` (a): the stubs, plus this spec;
- `77a25b9` (b): tests 1–7;
- `4f99c5c` (c): tests 8–12;
- `2db7e7e` (d): tests 13–16.

The build, lint and format check pass. The build shows one warning, the existing budget overrun in `company-profile-form.scss`.

The My Items and More run gives 16 failed and 8 passed. The full `npm test` gives 27 failed and 1,566 passed: the 16 new tests and 11 of the 12 tests of 2.4-T2a. Their empty-text test passes against the stub, as its design note says, so the count of 12 in the Acceptance Criteria should read 11.

Tests 4–7 and 13–15 find rows by name, so they don't depend on the sort rule. Test 16 also checks the rows in My Items order.

## Spec Change Log

## Review Triage Log

Three layers: Blind Hunter (floor 6, 12 findings), Edge Case Hunter (6) and Verification Gap (2). Every patch was applied by the implementation agent.

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| "No new load" counts `list()` calls, not subscriptions | medium | A page that subscribes again per keystroke passes, and each subscription is a new GET | patch: `defer` counter, 1 subscription in tests 3, 12, 16 |
| Add new item checked only with no rows (×3 layers) | medium | The contract says "every state"; a bar shown only when the list is empty passes | patch: tests 3, 8, 9 |
| Test 8 doesn't rule out a flash of empty, error or no-match while loading (×2) | low | A wrong state while loading passes | patch |
| Test 9 doesn't rule out the empty state on error | low | One line | patch |
| Test 4 `Object.fromEntries` hides duplicate rows | low | Only test 7 counted rows | patch |
| No zero price in the fixtures | low | The server allows 0, and a falsy-price `@if` would pass | patch: "gutter cleaning" at `$0.00` |
| Test 6 doesn't check `deleting` | low | One line | patch |
| Test 7 name says "after" but checks only "not inside" | low | Real | patch: `compareDocumentPosition` |
| Test 11 `'a'` passes a case-sensitive filter | low | Every match has a lowercase "a" | patch: `'A'` |
| Child route repeats the title of the parent | low | Company profile and Account set it only on the parent | patch (and design note 4.1) |
| `catalog-item.ts` says "same as NSwag" as a fact | low | Can't be checked before 2.4-T1b | patch: comment reworded |
| (Orchestrator) test 16 depends on the sort rule of PR #178 | low | The design note says only sort and search tests do | patch: count rows |
| DOM contract hidden from the 2.4-T4c builder | false | Section 4.1 of the design note lists every selector the tests use | rejected |
| Menu Esc and ✕ not tested (×2) | low | `Sheet` sends all three through one `closeRequested`, covered by `sheet.spec.ts`; `ItemMenu` maps that one event | rejected (unlikely) |
| Spec boxes, status and notes out of step | false | Updated in this review | rejected |
| Spec doesn't name the PR #178 dependency | low | The fix edits the spec; design note 4.2 already states it | rejected |
| Item row stub has no end slot | false | The intent asks for empty templates | rejected |

## Verification

**Commands:**
- `npm run build`, `npm run lint`, `npm run format:check` in `src/client` -- expected: no errors.
- `npx ng test --watch=false --include src/app/features/my-items --include src/app/features/more` -- expected: 16 new failures, the old More tests green.
- `npm test` -- expected: only the 16 new tests and the 12 tests of 2.4-T2a fail.
