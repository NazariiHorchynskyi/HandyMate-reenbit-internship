---
title: 'One list order, one lock line, and two spacing fixes (BUG-048, BUG-062, BUG-063, BUG-064)'
type: 'bugfix'
created: '2026-12-23'
status: 'done'
baseline_commit: '733d9c59d1f2e3f77dd6e5b630a34a176c34b7b5'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story1/design-note-lock-lines-list-order-and-two-spacing-fixes.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Customers and items are sorted by different rules, the lock lines look different on each screen, the Taxable label is lower in Line items than in My Items, and the Choose customer header is taller than the other headers with a back (issues #713, #736, #735, #733).

**Approach:** Build the approved design note in the client: one `compareNames` for all five lists, one shared `LockLine` for all five lock lines with the new Notes texts, and the two spacing fixes.

## Boundaries & Constraints

**Always:**
- Order: names that start with A–Z, then 0–9, then everything else (signs, non-Latin letters); inside a group by the folded name, compared as text, then by id. Case and accents are ignored.
- Lock line: `meta` text in `ink-secondary`, a 16 px lock in rem, 4 px gap, the lock level with the first line when the text wraps, no background or border. The lock is hidden from screen readers. The screen sets the outer margin.
- Notes: label and heading "Notes"; lock line "Only you see these notes." always under the field, and under (not in) the white card on the Customer card. The counter (from 900) is on the right of the same line and wraps under it when there is no room; the error goes below. `aria-describedby`: lock line, counter, error.
- The other lock line texts stay as they are.
- Tests first: see the new assertions fail, then implement. Commit nothing and run no git command that writes.

**Never:**
- change the database, the API contract (only descriptions in `openapi.json`) or the server's order;
- change the lines for a future Visit of a Completed or Canceled Job (#716), or the two rows of the Choose customer header;
- add packages; edit generated files by hand; write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Groups | `(1) Cleaning`, `7 Stars`, `Zed`, `apple` | apple, Zed, 7 Stars, (1) Cleaning | N/A |
| Accents, non-Latin | `Жук`, `1st`, `Éclair`, `Fan`, `Drain` | Drain, Éclair, Fan, 1st, Жук | N/A |
| Numbers | `2 ft hose`, `10 ft hose` | 10 ft hose, 2 ft hose | N/A |
| Same folded name | `Emile` (b), `Émile` (a) | by id: a, b | N/A |
| Notes, 899 / 900 characters | typing | lock line only / lock line and "900 / 1,000" | N/A |
| Notes, 1,001 characters, Save | lock line, red counter, error below | described by all three, in that order | nothing is sent |
| Customer without Notes | card opens | no Notes block and no lock line | N/A |

</frozen-after-approval>

## Code Map

Paths are under `src/client/src/app/` unless they start at the root.

- `shared/items/item-search.ts` -- `compareItemNames`, `nameGroup`, `compareCodes` move out; `NamedItem` and `searchItems` stay. Users: `features/my-items/my-items-page/my-items-page.ts`, `shared/items/item-picker/item-picker.ts`. `item-search.spec.ts` pins the old order (signs before digits).
- `shared/formatting/fold.ts` -- `fold`: reuse.
- `shared/customers/customer-search.ts` -- `matchCustomers` feeds Customers, Archived customers and Choose customer; its comment says "in the server's order".
- `shared/ui/icon/icon.ts` -- sized by `--spacing-icon`; `aria-hidden` already.
- Lock line copies: `features/customers/customer-page/customer-page.{html,scss}` (`.lock`, inside the `h2`), `features/jobs/profit-part/profit-part.{html,scss}` (`.private`, `.lock`), `features/estimates/estimate-page/estimate-page.{ts,scss}` (inline template, `.invoiced`, `.invoiced-icon`), `features/jobs/visit-sheet/visit-sheet.{html,scss}` (`.over`, `.over-icon`); the Customer form has none yet.
- `shared/customers/customer-form/customer-form.{html,scss,ts}` -- Notes field, `notesCounter`, `notesDescribedBy`, `.counter`.
- `shared/documents/document-line/document-line.scss` -- `.tax`, and `.tax` in the `@container (max-width: 16rem)` block.
- `shared/ui/back-header/back-header.scss` -- copy the values of `two-row-bar` in `layout/provider-shell/screen-header/screen-header.scss`, which does not change.
- `src/server/ServiceProvider.Api/Dto/{CreateCustomerRequest,CustomerResponse}.cs`, `src/server/ServiceProvider.Domain/Customers/Customer.cs` -- comments with the old label.
- Layout sources: `docs/design/epic2/story1/customer-card/project/*.dc.html` (PNGs in `../mockups/`), `docs/design/epic3/story3/visits/project/Visits-PastView-Phone.dc.html` (PNG `layouts/visits/visit_past_view_360.png`). Exported with headless Chrome, 360 px wide, 1x.

## Tasks & Acceptance

**Execution:**
- [x] `shared/formatting/name-order.{ts,spec.ts}` -- add `compareNames`; move the order tests here, with the new groups -- one rule
- [x] `shared/items/item-search.{ts,spec.ts}`, My Items, Item picker -- use `compareNames`; correct specs that pin the old order
- [x] `shared/customers/customer-search.{ts,spec.ts}` -- sort a copy in `matchCustomers`; correct the comment
- [x] `shared/ui/lock-line/lock-line.{ts,scss,spec.ts}` -- add `app-lock-line` with projected text
- [x] Customer card, Profit, Estimate screen, Visit sheet -- use `app-lock-line`, delete the old styles; keep each line's outer margin
- [x] `shared/customers/customer-form/` -- label, lock line, counter row, `aria-describedby`; specs
- [x] `document-line.{scss,spec.ts}` -- padding `var(--spacing-1) var(--spacing-3)`; narrow layout radius `calc(0.7em + var(--spacing-1))`
- [x] `back-header.{scss,spec.ts}` -- block padding `0 rem(10px)`, title up by `--spacing-2`, back `position: relative; z-index: 1`
- [x] Server comments -- "Notes"; build to rewrite `openapi.json`, then `npm run api:generate`
- [x] Layout sources and PNGs -- redraw the Customer card, the three form states and the past Visit
- [x] `.claude/rules/client.md` -- add `name-order.ts` and `lock-line`, correct `item-search.ts`

**Acceptance Criteria:**
- Given the same names as Customers and as items, when each of the five lists opens or is searched, then the order is the same.
- Given any of the five lock lines at 200% text, when it wraps, then the lock has grown and stays level with the first line, and next lines start under the first word.
- Given a Line item row and a My Items row, when compared, then the Taxable labels have the same height.
- Given Choose customer, when "‹ New job" is tapped anywhere in its 48 px target, including where the title overlaps it, then it closes.
- Given the regenerated client, when diffed, then only comments changed.

## Implementation Notes

- After the review the developer asked to redraw `layouts/delete-customer/` too, for the new Notes texts: `delete_button`, `delete_confirm` and `delete_refused` (now 1400 px high, to fit the lock line). After a second review `choose_customer_gone` was drawn again too, with the new header, and the form layouts got the current On-site contact hint.

## Spec Change Log

## Review Triage Log

Pass 1, 23 Dec 2026 (BH blind hunter, EC edge cases, VG verification gaps).

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| BH1 Design note says no test case covers digits and signs | low | reported to the developer | `TC-2.4-06.md` line 18 expects `#2 filter` before `3/4" pipe`. The error is in the approved note, not in the code |
| BH2 `matchCustomers` sorts on each keystroke | low | reject | Real, but one Provider's list is short and nobody would notice |
| BH3 `matchCustomers` sorts, `searchItems` does not | false | reject | Its doc comment says it sorts, and the spec asks for the sort there; no caller is wrong |
| BH4 `DESIGN.md` "Lock line" is not on this branch | low | reject | Known (Design Notes above); it comes with the next merge of `main` |
| BH5 "Change both together" only in `back-header.scss` | low | patch | `two-row-bar` has no comment pointing back |
| BH6 The same for the Tax status label | low | patch | `item-row.scss` `.tax` has no comment pointing back |
| BH7 Label tests are brittle, the radius is not tied to `.tax` | low | patch | The regex takes any radius after the container query |
| BH8 Lock alignment has no test | medium | patch | Same as VG4 |
| BH9 Outer margins are untested | medium | patch | Same as VG2 |
| BH10 The counter's place is untested | medium | patch | Same as VG1 |
| BH11 Choose customer layouts are not redrawn | low | reject | Decided in the design note: layouts that differ by a few pixels stay |
| BH12 Server comments lost "private" | false | reject | The property is `PrivateNotes`, and both comments say where it is returned |
| BH13 Curly apostrophe in the Visit mockup | low | reject | It was there before the change; the app's text is right |
| BH14 `client.md` does not explain `aria-describedby` for `lock-line` | low | reject | Only a form field needs it, and the Customer form shows how |
| EC1 `Ł`, `Ø`, `Æ` go to the last group | low | patch (comment and test only) | The approved Design Notes choose this order; the doc comment names only non-Latin letters |
| VG1 The counter's place is untested | medium | patch | Pre-verified |
| VG2 Outer margins of the lock line are checked on Profit only | medium | patch | Pre-verified |
| VG3 The label tests read stylesheet text | low | defer | Pre-verified; jsdom cannot compute it, so the look is a manual check |
| VG4 Lock alignment has a test name but no assertion | medium | patch | Pre-verified |
| VG5 TC-2.1-01 and TC-2.1-06 quote the old texts | low | reject | The design note gives them to the BA |

Pass 2, 23 Dec 2026 (review of the pull request).

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| Customers are sorted again on every key, My Items once | low | patch (reverses BH2 and BH3) | Each Customer screen sorts once in a `computed`; `matchCustomers` keeps the given order, as `searchItems` |
| The Notes region's name does not say the notes are private | medium | patch | The region is named by the heading and the lock line |
| Two spacings are copied in two places each | low | patch (replaces BH5 and BH6) | `styles/_back-row.scss` and `styles/_tax-chip.scss`, used by both sides |
| The lock's place depends on the `meta` metrics, and wrapped lines are not checked | low | patch | The lock uses `1lh`; the spec checks that all the words are one column beside the lock |

## Design Notes

- "A–Z" is tested on the folded name (`/^[a-z]/`), so `É` counts as E, while letters that do not split (`Ø`, `Ł`) go to the last group with the non-Latin ones.
- The branch starts from `feature/regression`, whose `DESIGN.md` and `epics.md` are older; the newest rules are on `origin/main` (read with `git show`).

## Verification

**Commands** (in `src/client` unless noted):
- `npx ng test --watch=false --include <folder>` -- expected: new tests fail before, pass after
- `npm run check` -- expected: format, lint, tests and build pass
- `dotnet build ServiceProvider.slnx -c Release` and `dotnet format ServiceProvider.slnx --verify-no-changes` in `src/server` -- expected: pass; `openapi.json` differs in descriptions only

**Manual checks:**
- At 360 px and at 200% text: the five lock lines, the Notes counter row, Line item rows on the Estimate, Invoice and Customer's pages, the Choose customer header and its back.
