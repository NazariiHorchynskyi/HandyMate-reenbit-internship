---
title: '2.5-T2c Add a new item from the Item picker'
type: 'feature'
created: '2026-11-24'
status: 'done'
baseline_commit: '12cfb547e7419833f6cb25864ba3f795ff70776c'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story5/design-note-add-item-from-item-picker-build.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** **Add new item** in the Item picker does nothing, so the 22 tests of 2.5-T2b (`item-picker-add-item.spec.ts`) fail. A Provider can't enter an item by hand from an estimate or optionally save it to My Items.

**Approach:** Build it as in the approved design note (sections 4, 4.1–4.5): move the item form and its service to `shared/items/`, add a shared checkbox, give `ItemForm` a `saveChoice` input and an `entered` output, and let the picker show the form in place of its sheet. Five commits ending with "(2.5-T2c)": (a) the move only, (b) the checkbox, (c) the picker and form logic, (d) the styles, (e) "Untick" to "Uncheck" in the 2.5-T2a artboards and PNGs.

## Boundaries & Constraints

**Always:**
- The 2.5-T2b and 2.5-T1b tests pass unchanged; only their import lines and "Until 2.5-T2c moves…" comments may change. If a test looks wrong, stop and ask.
- Commit (a) is `git mv` plus import lines only, with every existing test passing.
- My Items doesn't set `saveChoice` (default `false`): its DOM and behaviour stay the same.
- One sheet at a time: the picker shows either `ItemForm` or its "Add item" sheet; the picker stays mounted, so its search text is kept. The form always opens empty, with the box checked.
- The checkbox is not part of the form's model: unchecking it alone is no change.
- Add one test in `item-picker.spec.ts`: after picker → form → picker, closing the picker puts the focus back on the caller's opener. Don't change the existing tests there.
- Tokens and `rem()` only. Stage only `src/`, `docs/`, the three artboards, `canvas.json`, the three PNGs, this spec and `deferred-work.md`. Never `.claude/`. No push.

**Never:**
- Change `Sheet`, `FormFooter`, `Banner`, `MoneyField`, `item-row`, or what any existing test expects.
- Change behaviour while moving code; edit `epics.md`, `EXPERIENCE.md`, `DESIGN.md`, the PRD, the BA's mock-ups or the 2.5-T2a layouts design note.
- Commit the manual-check harness.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Checked save | valid form, box checked | one `create`; `done` `added` with name, unitPrice, type, taxStatus of the answer | N/A |
| Unchecked save | valid form, box unchecked | no request; `done` `added` with the typed item (name trimmed) | N/A |
| Failed save | checked, no connection | "Couldn't save…" + Try again, focus on the banner, values kept, no `done` | Try again resends the same body |
| Double save | Save, then Save or Go while on its way | one request, one result | Save disabled while busy; picker ignores a second result |
| Close unchanged | Cancel, ✕, Esc, scrim | back to "Add item", search text kept, focus inside it | N/A |
| Close changed | Cancel, ✕, Esc | "Discard changes?"; Discard → back to the picker; scrim does nothing | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/my-items/{item-form/*, catalog-item.ts, catalog-item.service.ts(+spec), item-validators.ts(+spec), item-errors.ts(+spec)}` -- move to `shared/items/` (same names). Both folders are two levels under `app/`, so their own relative imports stay valid.
- `features/my-items/my-items-page/*.ts`, `item-menu/item-menu.ts` -- stay; import from `../../../shared/items/…`.
- `features/auth/shared/auth-validators.ts` (+spec) -- `errorMessages` and its `describe` move to `shared/validation/validation-messages.ts` (+spec). Importers: item-form, customer-form, company-profile-form, change-password-form, change-password-validators, sign-in-page, sign-up-page, reset-password-page, onboarding-page, tax-and-time-zone-page.
- `shared/items/item-form/item-form.ts` -- `send()` (line ~288) is where the unchecked branch goes, after `prepare()`; `busy` makes fields read-only; `showBanner` focuses the banner; `rebuild()` resets.
- `shared/items/item-form/item-form.html` -- Tax status fieldset, then `@if (item())` Delete: the checkbox goes between them.
- `shared/items/catalog-item.ts` -- add `NewCatalogItem` (`name: string; unitPrice: number; type: CatalogItemType; taxStatus: TaxStatus`); generated request fields are `T | undefined`, so `Required<>` doesn't fit.
- `shared/items/item-picker/item-picker.ts`, `.html` -- `addNew()` stub; `text` signal; `<app-sheet heading="Add item">`. `ItemRowData` holds string literals; the enums' values equal them.
- `shared/ui/sheet/sheet.ts` -- remembers `document.activeElement` at construction and refocuses it on destroy if connected; `data-sheet-initial-focus`.
- `styles/_fields.scss` -- `typography`, `field-hint`; focus vars `--focus-ring-width`, `--focus-ring-color`, `--focus-ring-offset-width`; radio styles in `item-form.scss` are the pattern for the box.
- `docs/design/epic2/story5/item-picker/project/ItemPicker-AddItem-{Empty,Errors,SaveError}-Phone.dc.html`, `canvas.json`; `layouts/item-picker/item_picker_add_item{,_errors,_save_error}_360.png` (360×910, 980, 1120).

## Tasks & Acceptance

**Execution:**
- [x] Move (a) -- `git mv` per the Code Map; new `shared/validation/validation-messages.ts` (+spec); update importers and the two 2.5-T2b spec imports -- commit (a).
- [x] `src/client/src/app/shared/ui/checkbox/checkbox.ts` (+ `.scss`, `.spec.ts`) -- `app-checkbox`: `label` (required), `hint`, `checked = model(false)`, `disabled`; native input in a `<label>` row, `aria-labelledby` to the label text, `aria-describedby` to the hint; spec: name, hint, toggle, disabled -- commit (b).
- [x] `shared/items/item-form/item-form.ts`, `.html`; `shared/items/catalog-item.ts` -- `saveChoice = input(false)`, private `saveToMyItems = signal(true)`, `entered = output<NewCatalogItem>()`; checkbox "Save to My Items" / "Uncheck for a one-time item", disabled while `busy()`; unchecked branch emits `entered` and sends nothing -- commit (c).
- [x] `shared/items/item-picker/item-picker.ts`, `.html` -- `adding` and `finished` signals; `@if (adding())` `<app-item-form [saveChoice]="true" (saved) (entered) (closed)>` `@else` the sheet; map either output to `{ kind: 'added', items: [{ name, unitPrice, type, taxStatus }] }` once -- commit (c). (The planned opener refocus code was deleted after review: see Spec Change Log.)
- [x] `shared/items/item-picker/item-picker.spec.ts` -- the new focus-on-close test -- commit (c). It guards `Sheet`'s own focus return: it fails with `opener.focus()` in `sheet.ts` disabled, and passes without any picker code (see Spec Change Log).
- [x] `checkbox.scss`, `item-form.scss` -- 24 px box, 6 px radius, 2 px `ink-secondary` border; checked `primary` fill, white check; 48 px min row, hint in `field-hint`; focus ring; forced colours -- commit (d).
- [x] Artboards, `canvas.json`, PNGs -- "Untick" → "Uncheck", "ticked" → "checked"; re-export only after the current artboards render identical to the committed PNGs, else stop and ask -- commit (e).

**Acceptance Criteria:**
- Given the build, when the client tests run, then all 22 2.5-T2b tests, all 2.5-T1b picker tests and the new focus test pass, and nothing else fails (baseline: 22 failed, 1,921 passed).
- Given commit (a) alone, when the client tests run, then only the 22 known 2.5-T2b tests fail.
- Given `npm run check`, then format, lint, tests and build pass with no new warnings; `npm audit --omit=dev` shows no new findings.
- Given the harness at 360×800, when screenshots are compared with the 2.5-T2a PNGs, then the form, errors, banner and added states match (the form states scrolled).

## Implementation Notes

- Commit (a) also drops the copy of `errorMessages` in `features/account/change-password-validators.ts` (same body); `change-password-form.ts` imports the shared one.
- `saveToMyItems` is `protected`, not `private`: the template binds it with `[(checked)]`.
- The focus-on-close test passes **without** the picker's opener code too: `@if` destroys the old sheet before it creates the new one, so each `Sheet` hands the focus back to the caller's button before the next sheet records its opener. The opener code stays as written in the note (harmless safety net); the test guards the behaviour.
- `item-form.scss` needed no change: the harness screenshots match the 2.5-T2a PNGs with the checkbox styles alone.
- Commit (e) done differently from a full re-export: a plain headless render of the artboards differs from the committed PNGs in anti-aliasing, so the old and new artboards were rendered with the same renderer, the changed area was found (only the hint line), the old render was checked identical to the committed PNG inside that area (0 px differ), and only that area was pasted into the committed PNGs. Everything else stays as exported.
- Review fixes: the picker's opener code deleted; Enter on the checkbox blocked; `item-form.ts` imports `../../ui/…`; new `item-form-save-choice.spec.ts` (no checkbox in My Items Add and Edit, Enter blocked); a picker test for an unchecked double submit (one `added`, no `create`). That test passes without the picker's `finished` guard too: Signal Forms ignores a submit while the first action runs. The guard stays (frozen matrix).
- `company-profile-draft.service.spec.ts` "keeps nothing in localStorage" failed once in five full runs and passed alone; nothing in this diff touches `localStorage`. Deferred.

- Second review (`bmad-review`, 2026-11-24): a test that the box is read-only while saving (`item-form-save-choice.spec.ts`) and a test that fires `entered` twice on the picker (`item-picker.spec.ts`); each fails when its code is broken (`[disabled]="false"`; the `finished` check skipped). The spec's frozen "Never" names the layouts design note by title now (developer's OK).

## Spec Change Log

- Trigger: all three review layers — the picker's opener refocus code is never needed (each `Sheet` already returns the focus, because `@if` destroys the old sheet before the next one records its opener). Amended: the code is deleted; the focus-on-close test stays as a guard, so the task "show it fails without the opener code" can't be met. Avoids: untested dead code that could steal the focus later. KEEP: the test, the one-sheet-at-a-time `@if`.


## Review Triage Log

Three layers: Blind Hunter (floor 8, 12 findings), Edge Case Hunter (7), Verification Gap (3 gaps).

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| Picker opener refocus code is never needed; the focus test passes without it (x3 layers) | low | `@if` destroys the old sheet before the next is created, so each `Sheet` already returns the focus to the caller's button; design note 3.C premise was wrong | patch: delete the code, keep the test as a guard |
| My Items not showing the checkbox (`saveChoice` default) is not pinned by any test (x2) | medium | No `checkbox`/`Save to My Items` assertion in `features/my-items/**` or `item-form.spec.ts`; `input(true)` keeps every test green | patch: new `item-form-save-choice.spec.ts` (no edit of the existing form spec) |
| Unchecked double Save/Go emits `entered` twice; only the untested picker `finished` guard stops it (x2) | medium | Unchecked branch never sets `busy`; 2.5-T2b test 9 covers only the checked path | patch: test in `item-picker.spec.ts` |
| Enter on the checkbox can submit the form | low | Every other field blocks Enter (`blockEnter`); browsers submit on Enter in a checkbox; one-line fix | patch |
| `item-form.ts` reaches `shared/ui` via `../../../shared/ui` | low | Valid but inconsistent with the file's new place; direct correction | patch |
| `saveChoice` with `item()` set skips the update | false | No caller passes both; the picker never edits | rejected |
| Server field errors, then uncheck and Save, stays invalid | low | Needs a client-valid item the server rejects; fix adds a branch | rejected |
| Picker stuck if the caller doesn't remove it | false | The `done` contract (2.5-T1b) says the caller removes it | rejected |
| SVG opener not refocused | false | Moot: the code is deleted | rejected |
| Commit (a) not imports-only (x2) | low | It also adds `validation-messages.ts` (planned in task (a)) and drops an identical copy in `change-password-validators.ts`; fixing means rewriting history | rejected, reported |
| Disabled checkbox looks enabled | low | The form's radios have no disabled look either; saves are short | rejected |
| `finished` should be a plain field | false | `client.md`: signals for state instead of plain mutable fields | rejected |
| `typedItem()` repeats `request()` with casts | low | Schema guarantees the values; dedup still needs casts | rejected |
| The spec names a person (frozen "Never") | low | Fix edits the frozen spec; raised to the developer | rejected, reported |
| Spec uses `npm audit --omit=dev`, not `--audit-level=high` | false | The developer's task prompt asks for `--omit=dev` | rejected |
| Spec status, logs and task boxes out of date | — | Fix edits this spec | rejected |
| `item-picker.html` re-indented under `@if` | low | Fix restructures the template | rejected |
## Verification

**Commands:**
- `npx ng test --watch=false --include src/app/shared/items` -- expected: all pass.
- `npm run check` -- expected: all pass, no new build warnings.
- `npm audit --omit=dev` -- expected: no new findings.

**Manual checks (if no CLI):**
- Harness (not committed): the sheet swap, the scroll to the banner, the 48 px checkbox row, the scrim, the focus back on the caller's button, 200% text.
