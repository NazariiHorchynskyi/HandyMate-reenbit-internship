---
title: '2.3-T3 Add Archive customer, the Archived list and Restore'
type: 'feature'
created: '2026-11-18'
status: 'done'
baseline_commit: '441f125c65cb0ee3df0cf575e5c2e7c4aa962662'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story3/design-note-archive-and-restore-screens.md'
  - '{project-root}/docs/design/epic2/story3/design-note-archive-customer.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The server can archive and restore a Customer and list archived ones (2.3-T2, 2.3-T5), but the client has no way to archive, see archived Customers or restore them.

**Approach:** Build the client of the approved design note (2.3-T3): **Archive customer** with a shared confirm dialog at the end of the Edit sheet, the **Archived (N)** link and all-archived state on the list, the Archived customers page with **Restore** per row, and the read-only archived card with a **Restore** banner. Texts, flows and states as in the 2.3-T1 and 2.3-T3 notes.

## Boundaries & Constraints

**Always:** Client only (`src/client`). Use the generated `archiveCustomer`, `restoreCustomer`, `listCustomers(archived)`; map errors with `toCustomerError`. One request at a time for archive and for restore. Signals, OnPush, signal `input()/output()`, design tokens, `rem()`. The Notifications bell stays (decision E, Option B): `ScreenHeaderService` and `ScreenHeader` are not changed. Toasts name the Customer; nothing is logged.

**Never:** No Delete customer. No server, `openapi.json` or generated-client change. No native `<dialog>`. No `?q=` on the Archived page. No map links on the card. No undo in a toast. No archived matches in the main search.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Archive | Edit sheet → Archive customer → confirm | toast "Linda Carter archived.", `/customers` with `replaceUrl` | N/A |
| Keep it | dialog open; Keep it / Esc / scrim | dialog closes, sheet and typing kept, focus on Archive customer | Esc doesn't reach the sheet |
| Archive fails | network / 5xx | dialog closes, sheet stays, "Couldn't save…" banner, **Try again** repeats archive | 409: conflict banner with Reload; 404: not-found banner |
| Link | `archivedCount` 3 / 0 | "Archived (3)" / "Archived (0)" link to `/customers/archived` | no link while loading; a plain "Archived" next to Refresh on error |
| All archived | no items, `archivedCount` > 0 | "All your customers are archived.", "0 customers", link, New customer | N/A |
| Archived list | `listCustomers(true)` | counter "3 archived customers"/"1 archived customer"; search "2 customers found"; note under list | empty: "No archived customers." + second line; no match: "No archived customer called 'Lin'."; error: Try again |
| Restore row | tap Restore | spinner on it, others disabled; row removed, toast "Linda Carter restored." | network: danger banner + Try again (same id); 404/409: reload list |
| Archived card | `archivedAt` set | neutral banner "This customer is archived." + Restore, no Edit | N/A |
| Restore card | tap Restore | card updated, banner gone, Edit back, toast | network: danger banner + Try again; 409: reload card; 404: not-found state |

</frozen-after-approval>

## Code Map

Under `src/client/src/app/`.
- `shared/ui/sheet/sheet.ts` -- the pattern to copy: scrim, `role=dialog`, Tab wrap in `onKeydown`, Esc, focus return on destroy. Its host `keydown` and `document:focusin` mean a dialog inside it must live in the sheet's DOM and `stopPropagation` its own Esc and Tab.
- `shared/ui/confirm-dialog/` (new) -- `ConfirmDialog`: inputs `heading`, `text`, `actionLabel`, `busy`; outputs `confirmed`, `cancelled`; `role="alertdialog"`, `aria-modal`, labelled and described; focus to the secondary (**Keep it**) on open; returns focus to the opener on destroy. Styles: DESIGN.md "Confirm dialog" (centred, `--rounded-lg`, stacked full-width buttons; `button-primary` mixin from `styles/_fields.scss`).
- `shared/ui/icon/icon.ts` -- add `'archive'` to `IconName` and an SVG (box with lid).
- `features/customers/customer.service.ts` -- add `archive(id)`/`restore(id)` returning `SaveResult` through the existing `save()` (shares the one-request rule).
- `features/customers/customer-form/customer-form.ts|html|scss` -- Edit only: divider + secondary **Archive customer** at the end of the body; `confirmingArchive` signal; `archiving` in `busy`; new `FormBanner.action` `'archive'` for Try again; output `archived: CustomerResponse`. `onFailed` already maps conflict / notFound / network.
- `features/customers/customer-page/customer-page.ts|html|scss` -- `onArchived`: toast, `navigateByUrl('/customers', { replaceUrl: true })`. Archived (`archivedAt`): no Edit in the header (`header.set(name, null)`), neutral `app-banner` with `icon="archive"`, `actionLabel="Restore"`, `busy`; restore via a component-provided `CustomerService`; failure banner above.
- `features/customers/customer-messages.ts` -- the new texts (archive/restore toasts, dialog, banners, archived page).
- `features/customers/customer-search.ts` -- `counterText` takes an optional noun (`'archived customer'`); the "found" text stays "customers found".
- `features/customers/customers-page/customers-page.ts|html|scss` -- link in `.bar` right (`routerLink`, `archive` icon, `aria-label`), all-archived empty title via `emptyTitle`/`emptyText` inputs of `app-screen-state`.
- `features/customers/_customer-list.scss` (new) -- the search, bar, rows, row, text, name, meta and skeleton-line styles moved out of `customers-page.scss` and `@use`d by both pages.
- `features/customers/archived-customers-page/` (new) -- `ArchivedCustomersPage`: `rxResource` on `listCustomers(true)`, `searchCustomers`, rows with a link part and a **Restore** text button, `restoring` id signal, the note with the icon, `app-screen-state`.
- `features/customers/customers.routes.ts` -- `{ path: 'archived', title: 'Archived customers' }` before `:id`.
- Tests next to each file; patterns in `customers-page.spec.ts` (mocked `CustomersClient` via `useValue`, `ToastService` provided) and `customer-page.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `shared/ui/icon/icon.ts` -- add `archive` -- used by four places
- [x] `shared/ui/confirm-dialog/*` -- build the dialog + spec (texts, focus in and back, Esc/scrim, Tab trap, busy, Esc not bubbling)
- [x] `customer.service.ts`, `customer-messages.ts`, `customer-search.ts` -- archive/restore calls, texts, counter noun + specs
- [x] `customer-form/*` -- Archive button, dialog, request, banners, `archived` output + specs
- [x] `customer-page/*` -- after-archive landing, archived banner, Restore + specs
- [x] `_customer-list.scss`, `customers-page/*` -- shared styles, link, all-archived state + specs
- [x] `archived-customers-page/*`, `customers.routes.ts` -- page, route + specs (incl. `/customers/archived` not matching `:id`)
- [x] `.claude/rules/client.md`, `CLAUDE.md` -- project structure: `confirm-dialog`, `archived-customers-page/`

**Acceptance Criteria:**
- Given the design note's mock-ups, when checked at 360 and 1024 px, then the Edit sheet end, the dialog, the list link, the Archived page and the archived card match them (bell kept).
- Given `npm run check` in `src/client`, when run, then format, lint, tests and build pass.

## Implementation Notes

- **Archive button as its own component** (`customer-form/archive-customer-button.ts`): with the button styles inside it, `customer-form.scss` went over the 5 kB style budget. The form still owns the dialog, the request and the banners.
- `button-secondary` mixin added to `styles/_fields.scss` (Keep it, Archive customer); `ScreenState` leaves out an empty `emptyText` (the all-archived state has one line); `.refresh` in `customers-page.scss` renamed `.action` (shared with the link, keeps the page under its budget).
- Focus after a restore: the card's **Edit**; on the Archived page the next row's **Restore**, else the previous one, else the search field.
- `customer.service.ts`: `saving` covers archive and restore; the form's `saving` excludes `archiving` so Save shows no spinner during an archive.
- `CLAUDE.md` unchanged (its structure stops above feature folders); `.claude/rules/client.md` lists `confirm-dialog`, `archived-customers-page/` and `_customer-list.scss`.
- `company-profile-draft.service.spec.ts` "keeps nothing in localStorage" failed once in a full run and passed in two more; it shares jsdom `localStorage` with other spec files and nothing in this diff touches `localStorage`. Pre-existing flake.

## Spec Change Log

- 2026-11-18, after done: the developer asked for the **Archived (N)** link to show at 0 ("Archived (0)") and, in a second request, on a failed load next to **Refresh**. The Link row of the I/O matrix is amended; the link hides only while the list loads. Code: the counter row in `customers-page.html`.
- 2026-11-18, after a `/bmad-review` the developer chose these fixes: a plain "Archived" (no count) on a failed load; the confirm dialog adds "Changes you haven't saved will be lost." when the sheet has changes; everything behind the dialog is `inert` and a focus outside it comes back to Keep it; the form returns focus to Archive customer after Keep it; `counterText` takes `{ one, many }` nouns; the Archived counter says "0 archived customers" on an emptied search; a row's success no longer clears another row's failure banner; tests for a 429 on archive and restore and for the focus fallbacks.

## Review Triage Log

First review (blind, edge-case and verification-gap layers).

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| Card restore: no test that an answer for card A is dropped after the route moves to card B (gap; blind) | low | Pre-verified gap: no restore test changes `params`; removing `this.id() !== id` passes every test. | patch |
| Card restore: no test that focus moves to Edit after success (gap) | low | Pre-verified gap: the fixture never draws `ScreenHeader`; removing `focusHeaderAction()` passes every test. | patch |
| Form: no test that the sheet stays read-only after a successful archive (gap) | low | Pre-verified gap; the fix is two assertions in the existing success test. | patch |
| Link `aria-label` "Archived customers (3)" does not contain the visible "Archived (3)" (blind) | low | Confirmed in `customers-page.html`; WCAG 2.5.3 label in name. Direct correction. | patch |
| `_fields.scss` header comment does not list `button-secondary` (blind) | low | Confirmed at line 1; direct correction. | patch |
| `navigateByUrl` false or rejected after an archive leaves the sheet busy (edge, blind) | low | Real in theory, but `/customers` is inside the same shell with no guard that would refuse it; the fix adds branches. | rejected |
| A restore in flight while the card is reused for another archived Customer shows B's Restore busy (edge) | low | Real only on a direct `/customers/A` → `/customers/B` move during the request (archived cards have no Edit sheet or duplicate link); clears when A's answer arrives; the fix adds state. | rejected |
| After a 409 on archive, Reload of an already archived Customer makes Archive loop on 409 (edge) | false | Archive is idempotent on the server (2.3-T2): a repeat answers 200 and the form emits `archived`; 409 only comes from a lost save race. | rejected |
| Spec task ticks `CLAUDE.md` though only `client.md` changed; Code Map names `customer-form.scss` (edge, blind) | low | The fix edits this build's spec; Implementation Notes record both. | rejected |
| After archive, Back lands on the earlier list entry with the old `?q=` (blind) | low | `/customers` with `replaceUrl` is the frozen intent (I/O matrix, Archive row). | rejected |
| Archived page failure banner shows busy while another row restores (blind) | false | Restores run one at a time, so Try again cannot act while any restore runs; the busy look matches that. | rejected |
| 404/409 on restore reloads with no message and focus falls to `<body>` (blind) | low | Real but rare (another device, lost race); the fix adds focus and message logic. | rejected |
| `ConfirmDialog` uses the global `document` (blind) | false | Same as `Sheet`; no named harm, tests run in jsdom with the same global. | rejected |
| `ConfirmDialog` Tab trap covers buttons only; no danger style (blind) | false | Its template has only two buttons and no projection; a danger variant belongs to the first destructive confirm. | rejected |
| Unsaved edits dropped by Archive without a warning (blind) | low | Intended (design note 2.3-T1 risk 5, the approved 2.3-T3 note). | rejected |
| `default` branch offers Try again for a 400 (blind) | false | Archive and restore send no body; `fields`/`duplicate` cannot come back from them. | rejected |
| Other untested branches: restore `banner` kind, `linkedSignal` reset, focus to previous row or search, 409 test not checking the dialog closed (blind) | low | Real gaps in rare paths; adding them all is more than a direct correction. | rejected |
| `.name-line` has no rule (blind) | low | Pre-existing in the main list; `.line` gives the width, so nothing renders wrong. | rejected |

## Verification

**Commands:**
- `npm run check` (in `src/client`) -- expected: success, no new budget warning
- `git diff --exit-code -- src/client/src/app/api/generated` -- expected: no change

**Manual checks:**
- Docker stack: archive from Edit, link count, Archived page search and Restore, archived card Restore, at 360 and 1024 px.
