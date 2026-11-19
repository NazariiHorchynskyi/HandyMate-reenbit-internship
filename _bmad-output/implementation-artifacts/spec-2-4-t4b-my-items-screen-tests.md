---
title: '2.4-T4b Failing tests and stubs for the My Items screen'
type: 'feature'
created: '2026-11-19'
status: 'in-progress'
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
- [ ] (a) Stubs, as in section 4.1 of the design note:
  - `features/my-items/catalog-item.ts`: the enums and `CatalogItem`;
  - `features/my-items/catalog-item.service.ts`: `list()` returns `NEVER`, `providedIn: 'root'`;
  - `shared/items/item-row/item-row.ts` and `shared/items/item-row-data.ts`: `ItemRowData`;
  - `features/my-items/item-menu/item-menu.ts`;
  - `features/my-items/my-items-page/my-items-page.{ts,html,scss}`: `editing` and `deleting` are `null` signals;
  - `features/my-items/my-items.routes.ts`;
  - the `more.routes.ts` entry.

  Each stub gets a doc comment that says "Stub for 2.4-T4b; 2.4-T4c builds it". Check that `npm run build` and `npm run lint` pass.
- [ ] (b) In `more-page.spec.ts`, tests 1–2. In `my-items-page.spec.ts`, tests 3–7 (navigation, list and rows).
- [ ] (c) In `my-items-page.spec.ts`, tests 8–12 (states and search).
- [ ] (d) In `my-items-page.spec.ts`, tests 13–16 (item menu).

**Acceptance Criteria:**
- Given the stubs, when `npm run build`, `npm run lint` and `npm run format:check` run in `src/client`, then all pass.
- Given the 16 tests, when `npm test` runs, then all 16 fail.
- Given the same run, then every other test passes, except the 12 tests of 2.4-T2a (PR #178 is not in the base).
- Given test 1 in `more-page.spec.ts`, then it expects Company profile, My Items, Tax and time zone, Account, with `/more/my-items` as the My Items link.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run build`, `npm run lint`, `npm run format:check` in `src/client` -- expected: no errors.
- `npx ng test --watch=false --include src/app/features/my-items --include src/app/features/more` -- expected: 16 new failures, the old More tests green.
- `npm test` -- expected: only the 16 new tests and the 12 tests of 2.4-T2a fail.
