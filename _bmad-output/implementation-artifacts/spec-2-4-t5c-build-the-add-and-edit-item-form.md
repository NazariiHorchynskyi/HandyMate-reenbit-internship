---
title: '2.4-T5c Build the Add new item and Edit item form'
type: 'feature'
created: '2026-11-23'
status: 'done'
baseline_commit: '7fa9483d304e366d1886c9ea6efcaf4e5e0dbe7d'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story4/design-note-add-and-edit-item-form-build.md'
  - '{project-root}/docs/design/epic2/story4/design-note-add-and-edit-item-form-tests.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `ItemForm` is an empty stub and `create`, `update`, `get` of `CatalogItemService` never answer, so the Provider can't add or edit a catalog item and the 2.4-T5b tests fail.

**Approach:** Build the form, the service calls and the page wiring as the approved design note decides (Back: a history entry owned by the page with a reload check; a shared `FormFooter` extracted from the Customer form), so the 2.4-T5b tests pass and the form matches the 2.4-T5a layouts.

## Boundaries & Constraints

**Always:**
- The 2.4-T5b tests keep every expectation; only `provideLocationMocks()` is added to the providers of `my-items-page.spec.ts` and `my-items-page-delete.spec.ts`.
- Customer form tests pass unchanged after it moves to `FormFooter`; keep the classes they read (`.footer .discard` with `role="alert"`, `button.danger`, Cancel, Save `type="submit"` with `aria-busy` and `app-spinner`).
- Texts from `ERROR_MESSAGES`, `SAVE_NETWORK_ERROR_MESSAGE` and `errorMessageFor`; the four empty-field texts are approved. Errors read `status` and `code`, never `instanceof SwaggerException`.
- Enter in Item name and Unit price does nothing (approved); Back on an unchanged form closes only the form and stays on My Items (approved).
- Design tokens and `rem()`; 48 px radio rows; Signal Forms; OnPush; `firstValueFrom`.

**Never:**
- The delete dialog, a banner input for a failed delete, wiring `deleteRequested` (2.4-T6c); the Item picker; any server change; editing the generated client.
- A toast on save; a new `GET` of the list after a save.
- Calling `location.back()` when the form is destroyed by leaving the route.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Valid Add / Edit | Save | `create` / `update` with trimmed name and `version`; `saved` emits; page updates list in My Items order | N/A |
| Invalid Save | empty, spaces, 101 chars | nothing sent; texts under fields, `aria-invalid`; focus first invalid | N/A |
| Save failed | status 0, 5xx, 502 no body | red banner "Couldn't save…" + Try again (same request) | values kept |
| Other failures | 400 known fields / 400 none or unknown / 429 | texts under fields + focus / code's text as red banner | values kept |
| Conflict | 409 | amber banner + Reload → `get` fills form and `version` | Reload fails: "Couldn't load…" + Try again; 404 → `gone` |
| Gone | 404 on Edit save | `gone`; page closes form and loads list | N/A |
| Back | unchanged / changed / busy | closes / "Discard changes?" and entry pushed again / nothing | N/A |
| Reload on form entry | marked `history.state` at page start or on popstate with no form | one `location.back()`; next Back reaches More | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/my-items/catalog-item.service.ts` -- replace the three `NEVER` stubs with `this.client.createCatalogItem / updateCatalogItem / getCatalogItem`; fix the doc comments. `catalog-item.service.spec.ts` already tests `delete`: add the same style for the three.
- `src/client/src/app/features/my-items/item-form/item-form.ts` -- keep the public names (`item`, `saved`, `closed`, `gone`, `deleteRequested`), add `requestClose()`. DOM contract: section 4.1 of the 2.4-T5b note (ids `item-name`, `item-price`, `item-name-helper`, `item-price-helper`/`-hint`, `item-*-error`, radios `item-type` / `item-tax-status`, fieldsets with legends, `app-banner` at the top of the body, Delete item at the bottom on Edit).
- `features/customers/customer-form/customer-form.{ts,html,scss}` -- the pattern to copy: `form()` + `submission` (`action`, `onInvalid`), `submitted`, `visible()`, `prepare()`, `rebuild()`, `baseline`, `dirty`, `busy`, `FormBanner` + `showBanner` (focus), `reload()`, `onFailed`, `focusFirstError`. Lines 415-438 (`requestClose`, `discard`, `keepEditing`) and the `appSheetFooter` block move into `FormFooter`.
- `features/customers/customer-validators.ts`, `customer-errors.ts` -- shape for `item-validators.ts` (`itemSchema`, `ITEM_NAME_MAX_LENGTH = 100`) and `item-errors.ts` (`toItemError`: fields | conflict | notFound | network | banner; field map `name`, `unitPrice`, `type`, `taxStatus`).
- `shared/ui/money-field/money-field.ts` -- `<app-money-field [formField] inputId hintId errorId [errorShown]>`; value `number | null`; wrap it to block Enter.
- `shared/ui/sheet/sheet.ts` (`heading`, `dirty`, `closeRequested`, `[appSheetFooter]`), `shared/ui/banner` (`variant`, action button, `focus()`), `shared/ui/field-error` (`errorId`, `messages`), `shared/ui/spinner`, `styles/_fields.scss`.
- `features/my-items/my-items-page/my-items-page.{ts,html}` -- `adding` signal, `editingItem`, `items` (update on `saved`), `load()` on `gone`; history entry with a marker key, `Location.subscribe`, ignore own `back()`; leave `deleting` as is.
- Tests not to change (only providers): `item-form.spec.ts`, `my-items-page.spec.ts`, `my-items-page-delete.spec.ts` (stays red until 2.4-T6c).

## Tasks & Acceptance

**Execution:**
- [x] `features/my-items/catalog-item.service.ts` + `.spec.ts` -- real calls and their tests
- [x] `shared/ui/form-footer/form-footer.{ts,scss,spec.ts}` -- Cancel/Save or Discard prompt, close rules, focus; inputs `dirty`, `busy`, `saving`; `requestClose()`, `reset()`; output `closed`
- [x] `features/customers/customer-form/*` -- use `FormFooter`; Customer tests unchanged
- [x] `features/my-items/item-validators.ts`, `item-errors.ts` (+ specs) -- schema and error mapping
- [x] `features/my-items/item-form/item-form.{ts,html,scss}` -- the form per the layouts
- [x] `features/my-items/my-items-page/*` -- wiring, Back, reload check; one new page test for the reload check; `provideLocationMocks()` in the two page specs
- [x] Docs: `.claude/rules/client.md`, `CLAUDE.md` structure (`item-form/`, `form-footer`); progress in the design note

**Acceptance Criteria:**
- Given the 2.4-T5b tests, when `npm test` runs, then they pass, and every other test passes except the 2.4-T6b delete tests.
- Given 360 px, when Add, errors, Edit, Discard, save error and conflict show, then they match `layouts/my-items/` and nothing is cut at 200% text.
- Given a reload with the form open, when the Provider taps Back, then More shows.

## Implementation Notes

- Built by the implementation subagent as specified. Deviations: the 100-character limit is set through the schema (`MAX_LENGTH` metadata), because Angular refuses a `maxlength` attribute next to `[formField]`; `CLAUDE.md` is unchanged (its structure stops at `src/client/`); the "Couldn't load…" text is `ITEM_LOAD_ERROR_MESSAGE` in `item-errors.ts`, used by the list and the form.
- `FormFooter` uses the blue outlined Cancel of the item layouts, so the Customer form's Cancel changes from a grey border to blue.
- A `404` on Add shows the not-found text as a red banner (Edit emits `gone`).
- Matrix audit: added a page test for Back while a save is on its way (stays, no question; after the save the next Back reaches More).
- Verification: `npm test` 1,829 passed, 29 failed, all 2.4-T6b delete tests (26 in `my-items-page-delete.spec.ts`, 3 `delete` tests in `catalog-item.service.spec.ts`). `company-profile-draft.service.spec.ts` "keeps nothing in localStorage" failed once in a full run and passed on the re-run and alone: a pre-existing flake, not in this diff. Lint and format check pass; build passes with the known `company-profile-form.scss` budget warning.
- After review: patches applied (focus by screen order, Reload clears the question, required radio groups, Add saved before the list arrives reloads it, tests for a second Back, Forward and the question being cleared). `npm test` 1,837 passed, 29 failed (the 2.4-T6b delete tests only); lint, format check and build pass.
- Second review (bmad-review, 2026-11-23): fixed a history move to another URL with the form open, Forward over a left entry (steps in the direction of travel, using the shell's history position), a saved item hidden by the search (search cleared), spaces alone being no change, `FormFooter` clearing the question when a request starts (`linkedSignal` on `busy`; `reset()` kept for paths with no request), and added tests for the Customer question paths, a 404 on Add and the helper texts on error. `my-items-page.ts` imports `HISTORY_POSITION_KEY` from `layout/provider-shell/` (as `customer-page.ts` already does). `npm test` 1,845 passed, 29 failed (2.4-T6b only); the Company profile `localStorage` test fails in some full runs (2 of 5), never alone: a cross-file flake, no My Items file uses `localStorage`.
- Follow-up (2026-11-23): Enter is blocked on the Type and Tax status radios too, and a `409` on Add shows the red fallback banner with Try again instead of a Reload that has no version to read (tests added).
- Not yet checked: the 360 px and 200% text comparison with the layouts, and Back, reload and Forward in a real browser.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence |
|---|---|---|
| Server field errors take the focus in the server's order (blind) | low, patch | `onFailed` focuses `error.errors[0].field`; the UX rule is the first error on screen. Fix: pick by `FIELD_ORDER`. |
| A saved Add is dropped while the list is loading or failed (blind, edge) | medium, patch | `onSaved` returns `null` items unchanged; Add new item shows in every state, so a slow first load can miss the new item. Fix: `load()` when `items()` is `null`. |
| Try again repeats a 400 with no usable field (blind) | low, rejected | Same as the Customer form's `banner` → `retry`; resending is harmless and rare. A fix needs a new error sub-kind. |
| `maxlength` 100 cuts a pasted name silently (blind, edge) | false | Decision 8 of the 2.4-T5b note (approved): `maxlength="100"` so a phone keyboard can't type more; the server rule counts the trimmed name, and spaces around a 100-character paste are an edge with no reported harm. |
| History race: Add or Back before the page's own `popstate` (blind, edge) | low, rejected | The window is the few ms between `location.back()` and its `popstate`; a fix replaces the flag with state matching. A marked entry always has an unmarked one before it, so `ownBack` can't stay set. |
| Back twice with the form open is untested: the re-push can be removed (verification-gap, blind) | medium, patch | Pre-verified: deleting the re-push keeps every test green. Add page tests for a second Back on a changed form and during a save. |
| Forward onto the form's entry is untested (verification-gap, blind) | medium, patch | Pre-verified: deleting the `!formEntry && marked` branch keeps every test green. Add a Forward page test. |
| `reset()` of the prompt untested in the forms; Reload doesn't reset it (verification-gap, edge) | medium, patch | Pre-verified gap; `reload()` never calls `footer()?.reset()`, so Discard stays live while Reload is on its way. Fix: reset in `reload()`; tests in both forms. |
| Customer form Cancel changed from grey outline to blue (blind, edge) | false | The new look is DESIGN.md `button-secondary` (2px `primary` border, `primary` text) via `_fields.scss`; the old plain outline was the deviation. Noted for the human. |
| Design note progress: test counts and one vs two new page tests (blind, edge) | low, patch | Direct text correction in the design note's Progress line. |
| Spec ticked and `CLAUDE.md` task done though unchanged; spec texts on failing files and lines (blind, edge) | rejected | The fix edits this build's spec. `CLAUDE.md` stops at `src/client/`, so no change was needed (Implementation Notes). |
| Type and Tax status not announced as required (blind) | low, patch | Real for screen readers; fix is two attributes per fieldset (`role="radiogroup"`, `aria-required="true"`). |
| `epic-2-context.md` rewrite drops decisions and adds screen ids (blind) | defer | Recompiled by the build workflow from the planning artifacts; an agent-context file. |
| Reload on Add after a 409 does nothing (edge) | false | `POST /api/catalog-items` declares no 409 (`CatalogItemsController.cs:34-37`); only `PUT` does. |
| Delete item does nothing (edge) | rejected | Out of scope by intent: wiring `deleteRequested` is 2.4-T6c. |
| 404 on Add shows a red banner, untested (verification-gap other) | false | Create never returns 404; the branch only runs on a proxy 404. |
| CI `npm run check` red on this branch (verification-gap other) | false | Expected by intent: the 2.4-T6b tests stay red until 2.4-T6c. |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint and build pass; tests pass except `my-items-page-delete.spec.ts`

**Manual checks (if no CLI):**
- Browser at 360 px and 1024 px against the six form layouts; Back, reload and Forward with the form open; phone Back if available.
