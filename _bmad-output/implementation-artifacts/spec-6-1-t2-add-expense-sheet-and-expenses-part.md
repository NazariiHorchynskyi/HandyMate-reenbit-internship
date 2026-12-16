---
title: '6.1-T2 Add expense sheet and a basic Expenses part on the Job screen (client)'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: 'cff08ff26b91133a46c6a0b0c012ea04aa3962c2'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story1/design-note-add-expense-sheet-and-expenses-part.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Job screen cannot show or add Expenses (Story 6.1, issue #582). The failing tests and stubs are committed (`3b6b8a71`, `875ba554`): an Expenses part after the Invoice part and an Add expense sheet that saves through `JobService.addExpense`.

**Approach:** Build what the approved design note decides. Replace every stub body, make the committed tests pass without changing them, and add new tests only.

## Boundaries & Constraints

**Always:**
- The decisions of the design note:
  1. The page merges the `201` into the Job: the row goes at the end, `expensesTotal` is added in whole cents, `hasExpenses` becomes true, `version` + 1. No second read, no toast.
  2. The sheet sends the request itself, as the Item, Edit job and Customer forms do.
  3. `409` shows the amber banner with Reload, and `404` closes the sheet and reads the Job again, both as Add visit.
  4. `expense.too_many` closes the sheet and reads the Job again, with no banner.
  5. The empty state is a card.
  6. The sheet is the shared `app-sheet` as it is, with its line under the title.
  7. Name errors come in the server's order (empty → line break → over 100), one at a time, and the input has no `maxlength`.
- Layouts: `layouts/add-expense/` (360 px and 200% text). Texts are word for word from the design note.
- Errors show after the first Save, then follow what is typed. Save stays active. Nothing closes while a request is on its way.

**Never:**
- No change to any file under `src/**/*.spec.ts` that existed at `875ba554`.
- No change to `app-sheet`, `app-money-field`, `app-form-footer`, `app-banner`, the Visit sheet, or the Estimate and Invoice parts.
- No edit or delete of an Expense, no fold, no ›, no hiding at 20, no Profit.
- No `maxlength` on Expense name. No reuse of the item validators.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Save | valid name and amount | one POST with the trimmed NFC name; the page adds the row, the Total and `version` + 1 | N/A |
| Client errors | empty or spaces, line break, 101 chars, amount empty or 0 | the text in place of the hint, `aria-invalid`, nothing sent | live after Save |
| No signal | status 0, 5xx, `server.unexpected` | red banner at the top, Try again re-submits | values kept |
| Field codes | `400` on `name` or `amount` | the text under that field | values kept |
| Gone or full | `404`, `400 expense.too_many` | `reloadRequested`: the page closes the sheet and reads the Job | no banner |
| Conflict | `409` | amber banner; Reload → `reloadRequested` | values kept until Reload |
| Other code | e.g. `429` | red banner with the code's text | values kept |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/items/item-form/item-form.ts`, `.html`, `.scss` -- the model to copy for the sheet:
  - `form(model, schema, { submission: { action, onInvalid } })`, `FormRoot`, `submitted` gating, `errorMessages`;
  - server field errors returned from `action` as `ValidationError.WithFieldTree[]`;
  - `showBanner` with focus, `footer.requestClose`, `footer.reset()`, `[dirty]="dirty() || busy()"`, `readonly(path, busy)`;
  - `MoneyField` with `hintId`, `errorId`, `errorShown`.
- `src/client/src/app/shared/items/item-validators.ts` -- `LINE_BREAK` and the `schema`/`validate` shape. Copy them, but no `MAX_LENGTH` metadata.
- `src/client/src/app/shared/items/item-errors.ts` -- `toItemError` shape for the new `expense-errors.ts`. Add `tooMany` (a `validation.failed` with `expense.too_many` on `expenses`) and map `notFound` → `gone`.
- `src/client/src/app/features/jobs/expense-rules.ts`, `expenses-part/expenses-part.ts`, `expense-sheet/expense-sheet.ts`, `job.service.ts` (`addExpense`) -- the stubs to fill. Keep their public names.
- `src/client/src/app/features/jobs/invoice-part/invoice-part.html`, `.scss`, `visits-part/visits-part.scss` -- the part heading, card and `.add` text-link styles.
- `src/client/src/app/features/jobs/job-page/job-page.ts`, `.html` -- the wiring:
  - `addVisit`, the `busy` guard, `OverlayHistory` (`isOpen`, `onBack`), `closeSheet`, `reload()` with `focusAfterRead`, `visitSheet()`;
  - add an `expenseOpen` `linkedSignal` like `sheetOpen`;
  - `<app-expenses-part>` after `<app-invoice-part>`; `<app-expense-sheet>` after `<app-visit-sheet>`.
- `src/client/src/app/shared/formatting/formatting.ts` -- `formatCurrency`.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/features/jobs/expense-rules.ts` -- the rules and `addAmount` (`(Math.round(t*100)+Math.round(a*100))/100`) -- the rules spec goes green.
- [x] `src/client/src/app/features/jobs/job.service.ts` -- `addExpense` calls `JobsClient.addExpense`, with a doc comment as `addVisit` -- the service spec goes green.
- [x] `src/client/src/app/features/jobs/expenses-part/` -- `.html`, `.scss`, the component -- the part spec goes green; a row wraps, the amount goes under the name at large text.
- [x] `src/client/src/app/features/jobs/expense-errors.ts` + `expense-errors.spec.ts` (new) -- `toExpenseError` -- new tests for every kind.
- [x] `src/client/src/app/features/jobs/expense-sheet/` -- `.html`, `.scss`, the component -- the sheet spec goes green.
- [x] `src/client/src/app/features/jobs/job-page/job-page.ts`, `.html` -- the part, the sheet, the merge, the reload, Back -- the page spec goes green and the other `job-page-*.spec.ts` files stay green.
- [x] `.claude/rules/client.md` -- the Project Structure lines for the new files and `addExpense`, in the last commit, staged by exact path.

**Acceptance Criteria:**
- Given the committed tests, when `npm test` runs, then all pass, and `git diff 875ba554 -- 'src/**/*.spec.ts'` shows only new files.
- Given the screens, when they are compared with `layouts/add-expense/` at 360 px and at 200% text, then they match.

## Implementation Notes

- Do not commit or push: the orchestrator makes one commit per task after the review.
- `addExpense` is in the generated `ExpensesClient`, not `JobsClient` (NSwag groups it by its controller); `JobService` injects `ExpensesClient`.
- The page `busy` does not include the sheet's own Save, as with Edit job: the sheet locks itself while it saves.

## Spec Change Log

- **Deliberate exception to "no change to an existing spec" (developer decision, 2026-12-14).**
  - Trigger: review finding 1. `job-page.spec.ts` (5.2-T2, last changed in 6.1-T1) expected no "Expenses" heading on the Job screen, and the always-drawn Expenses part made it fail.
  - Amended: in that test, the list `['Expenses', 'Profit']` became `['Profit']`. Nothing else in the test or the file changed. Profit (Story 6.4) is still checked as missing. The new `job-page-expenses.spec.ts` checks that the Expenses part comes after the Invoice part.
  - Known-bad state avoided: a red `npm run check` and CI on the code PR, or a test that forbids what the design note requires.
  - Placement: committed alone, first, on top of the tests commits. The branch `task/add-expense-sheet-tests-#582` was moved to that commit, so the change goes in the tests PR (as in 6.1-T1) and the code PR changes no test.

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | blind | `job-page.spec.ts:469` still expects no Expenses heading and now fails | high | Ran: 1 failed. The always-drawn part meets a frozen "no change to an existing spec" rule | human decision (frozen boundary) |
| 2 | verification-gap | `hasExpenses: true` of the merge is not checked (Delete job warning) | medium | Pre-verified: removing it leaves every test green; `jobDeleteText` reads it | patch (new spec file) |
| 3 | verification-gap + blind | Focus after a failed Save, a banner, and Cancel on the page is not checked | medium | Pre-verified: no `activeElement` check in the sheet spec; page spec checks focus only after a valid Save | patch (new spec files) |
| 4 | verification-gap | Enter block and read-only fields while saving are not tested | low | Pre-verified; same pattern untested in job-form and visit-sheet | defer |
| 5 | edge-case | A `201` with no body would throw on `expense.amount` | false | The server always returns the Expense body on `201`; the contract has no empty answer | reject |
| 6 | edge-case | `expense.too_many` with a non-string `field` shows a banner | false | `ApiFieldError.field` is a required string in the contract | reject |
| 7 | edge-case | Code calls `ExpensesClient`, the spec task says `JobsClient` | low | Generated `JobsClient` has no `addExpense`; recorded in Implementation Notes; fix would edit the spec | reject |
| 8 | blind | `onExpenseReload` has no `isLoading` guard and no `focusAfterRead` handoff | low | Same as `reloadAfterEdit` of Edit job; focus lost only when the read ends in `404`, rare; fix adds branches | reject |
| 9 | blind | The Total row is an `<li>` in the expense list | low | Real for screen readers, but the committed part and page specs read the rows through `li` incl. Total | defer |
| 10 | blind | `OUTER_SPACE` comment says it equals .NET `Trim()` | low | U+FEFF: JS trims it, .NET keeps it (U+001C-U+001F claim false: not .NET white space); comment fix is direct | patch |
| 11 | blind | `LINE_BREAK` duplicates `one-line-text.ts` | false | `one-line-text.ts` has a private replace pattern (`\s*[...]+\s*/g`), a different rule; nothing drifts in use | reject |
| 12 | blind | `expense-errors.spec.ts` misses a few branches | low | Code reads right for each; tests only; unlikely to regress | reject |
| 13 | blind | `onExpenseSaved` reads the Job before its guard; no jobId check | false | The read has no side effect; `expenseOpen` is linked to the id and a destroyed sheet never emits `saved` | reject |
| 14 | blind | No "temporary until 6.3" marker at the `tooMany` case | low | Design note decision 4 calls it temporary; a comment is a direct fix | patch |
| 15 | blind | Rules entry leaves out the Job page wiring | low | Fix edits an agent-context file | defer |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build pass.
- `git diff --name-status 875ba554 -- src/client/src/app` -- expected: no `M` on a spec file that existed at `875ba554`.
