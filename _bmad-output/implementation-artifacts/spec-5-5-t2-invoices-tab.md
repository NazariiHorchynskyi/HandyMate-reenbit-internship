---
title: '5.5-T2 Estimates & Invoices screen: the Invoices tab (client)'
type: 'feature'
created: '2026-12-10'
status: 'done'
baseline_commit: 'a404738036727c45896860271fcc2b022396e701'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story5/design-note-invoices-tab.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Invoices tab of Estimates & Invoices only says "No invoices yet."; the Provider can't see, search or open their Invoices from one list, although `GET /api/invoices` (5.5-T1) exists.

**Approach:** Build Design Note 5.5-T2 as decided: one generic `DocumentListTab` and one generic `DocumentCard` serve both tabs (the Estimates tab moves into them), shared `groupDocuments`/`searchDocuments`, and the Invoice screen opened from the list shows "‹ Invoices" stacked with More active. Layouts: `layouts/invoices-list/` (360 px and 200%).

## Boundaries & Constraints

**Always:**
- **Tests first, no commits:** write the new and changed specs against stubs with final signatures, see them fail on assertions, then implement. Commit nothing.
- **Estimates stay as they are:** every test in `estimates-and-invoices-page.spec.ts` keeps what it expects. Allowed changes there: an `InvoicesListService` stub provider in setup, `app-document-card` for `app-estimate-card` in the two helpers, and the Invoices placeholder test replaced by Invoices tab tests. `estimate-card.spec.ts` → `document-card.spec.ts` and `estimate-groups.spec.ts` → `document-groups.spec.ts` keep every case (renames only: `group.estimates` → `group.items`, the card's inputs).
- `DocumentRow`: the fields both list rows share (`id`, `number`, `status` as string, `createdOn`, `total`, `jobId`, `jobTitle`, `customerName`, `address?`). `DocumentKind` in `document-kinds.ts`, with `ESTIMATE_LIST` and `INVOICE_LIST`: `path` (`estimates` | `invoices`), `returnLabel`, `searchLabel`, `fieldId`, `noun`, `emptyTitle`, `emptyText`, `noMatch(text)`, `statusLook`.
- `DocumentListTab` inputs: `kind`, `load` (`() => Observable<readonly DocumentRow[]>`), `text`, `search` and `returnUrl`. Outputs: `typed` and `opened`. It reads on creation and on **Try again** with a plain subscription, never `rxResource`. It has a content slot above the search. It renders, as the Estimates tab does today:
  - `app-search-field`;
  - the counter, with `role="status"`, hidden while loading and on error;
  - `app-screen-state` (centred error, the skeleton, an empty state with no icon);
  - the groups, as `<section><h2>`;
  - `app-no-match` with `kind.noMatch(search)`.
- **The page keeps:** `?tab=` and `?q=` (`injectUrlSearch`, kept on a tab switch); `provideVisitNow()`; the Add estimate flow, with its banner projected into the Estimates tab; the sticky bar with **Add estimate** on Estimates and **Add invoice** on Invoices (in every state: `ToastService.show('Coming soon', { icon: false })`); and `returnUrl` (the list with `?q=`, plus `tab=invoices` on Invoices). The tab panel ids and `aria-labelledby` stay as they are.
- `DocumentCard` inputs: `document`, `kind` and `returnUrl`; output `opened`. One `routerLink` to `/jobs/{jobId}/{kind.path}/{id}` with state `returnStateOf({ label: kind.returnLabel, url: returnUrl })`. The markup and styles are those of today's estimate card; the chip comes from `kind.statusLook`.
- `documentBackOf(origin, jobUrl)` in `shared/history/document-back.ts` (pure; `shared/` never imports `layout/`) returns `{ back: { label, url, stacked? }, activeTab: 'more' | null }`. The back is `stacked` when `url !== jobUrl`; `activeTab` is `'more'` when `url` starts with `ESTIMATES_LIST_URL`. `EstimatePage` (no change in behaviour) and the `InvoicePage` stub use it.
- The Invoices words: "Search invoices", "Customer or job", `{ one: 'invoice', many: 'invoices' }`, "No invoices yet.", "Tap Add invoice to create one.", and "No invoices found for '{text}'." (straight quotes).

**Never:**
- change the server, `openapi.json` or `api/generated/` (`npm run api:generate` must leave no diff);
- build Choose job or Add invoice (5.6), or the Invoice screen beyond its back link and More (5.3-T2);
- change the shared header;
- add packages;
- import one feature from another;
- write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| List | 3 Invoices (11/30, 11/29, 11/25), today 11/30 | "3 invoices"; "Today", "Yesterday", "Wed, Nov 25"; chips Pending / Paid / Canceled | N/A |
| Search | "duct" / "gazebo" / "I-0003" | "1 invoice found" / "0 invoices found" with the no-match line / no card | N/A |
| None | `items: []` | "0 invoices", "No invoices yet.", "Tap Add invoice to create one." | N/A |
| Read fails | error | "Couldn't load." with Try again, which reads again; no counter | Add invoice still pinned |
| Card tap | `?q=duct` on Invoices | `/jobs/{jobId}/invoices/{id}`, `returnTarget` "Invoices", `url` with `q=duct&tab=invoices` | N/A |
| Tab switch | "duct" typed, Estimates → Invoices → Estimates | `?q=duct` kept; each tab reads when shown | N/A |
| Invoice screen | opened with the list's return target / from the Job | "‹ Invoices" stacked, More active / "‹ Job", no override | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates-and-invoices/estimates-and-invoices-page/*` -- the page: the read, search, counter, groups and skeleton move out to the tab; it keeps tabs, URL, Add estimate flow (banner `#jobsBanner` with `afterNextRender` focus), sticky bar. Its scss keeps `.page`, `.jobs-banner`, `.primary`, sticky-bar and tabs rules; `.group-title`, `.cards`, `.skeleton-card` move to the tab.
- `.../estimate-card/*` -- removed; template and scss become `document-card/`.
- `.../estimate-groups.ts` (+ spec) -- becomes `document-groups.ts`: `groupDocuments<T extends { createdOn }>`, `searchDocuments<T extends { jobTitle; customerName }>`; `ESTIMATE_NOUN` moves to `document-kinds.ts`.
- `.../estimates-list.service.ts` -- model for new `invoices-list.service.ts` (`InvoicesClient.listInvoices`).
- `.../estimates-and-invoices.testing.ts` -- model for `invoices.testing.ts` (rows of the layouts: I-0003 Pending today with address, I-0002 Paid 11/29 no address "AC tune-up", I-0001 Canceled 11/25 "Duct cleaning" for "Rosa Peña").
- `shared/customers/customer-search.ts` `counterText(count, searching, noun, foundNoun)`; `shared/invoices/invoice-statuses.ts` `invoiceStatusLook`; `shared/estimates/estimate-statuses.ts`; `shared/estimates/estimate-urls.ts` `ESTIMATES_LIST_URL`; `shared/ui/{search-field,no-match,screen-state,skeleton,sticky-action-bar,status-chip,toast}`; `shared/url-search/url-search.ts`; `shared/history/return-target.ts`.
- `features/estimates/estimate-page/estimate-page.ts` ~L265-275 -- origin → `setBack` (stacked) and `setActiveTab('more')`; replace with `documentBackOf`.
- `features/invoices/invoice-page/invoice-page.ts` (+ spec) -- the 5.1-T2 stub; add `documentBackOf`.
- `layout/provider-shell/screen-header/screen-header.service.ts` -- `HeaderBack`, `setBack`, `setActiveTab`; not changed.
- `.claude/rules/client.md` L147-153 -- the feature's folder description to update.

## Tasks & Acceptance

**Execution:**
- [x] `features/estimates-and-invoices/{document-kinds.ts,document-groups.ts,invoices-list.service.ts,invoices.testing.ts,document-list-tab/,document-card/}`, `shared/history/document-back.ts` -- stubs with the final signatures -- so the specs compile.
- [x] `document-groups.spec.ts`, `document-card.spec.ts`, `document-list-tab.spec.ts`, `document-back.spec.ts`, `estimates-and-invoices-page.spec.ts`, `invoice-page.spec.ts` -- renamed and new tests for the matrix and the boundaries; run them and see the new ones fail -- tests first.
- [x] `document-groups.ts`, `document-kinds.ts`, `document-back.ts`, `invoices-list.service.ts` -- implement.
- [x] `document-card/*`, `document-list-tab/*` -- implement, with markup and styles moved from the estimate card and the page.
- [x] `estimates-and-invoices-page.{ts,html,scss}` -- use the tab for both kinds; Add invoice; remove `estimate-card/` and `estimate-groups.ts`.
- [x] `estimate-page.ts`, `invoice-page.ts` -- `documentBackOf`.
- [x] `.claude/rules/client.md` -- the folder description.

**Acceptance Criteria:**
- Given the build, when `npm run check` runs in `src/client`, then format, lint, every test and the build pass.
- Given 360 px at 100% and 200% text, then both tabs match `layouts/invoices-list/` and `layouts/estimates-list/` (apart from the 4.14-T1 header), with nothing cut.

## Implementation Notes

- **Built by a fresh implementation agent from this spec; checked against the diff since `a4047380`.** Tests first: the renamed and new specs were run against stubs with the final signatures (76 new tests failed on assertions), then implemented.
- **Verification (rerun in the parent session):** `npm run check` passes: format, lint, 194 test files (3,655 passed, 1 todo) and the build. Three style-budget warnings come from files this task didn't touch. `npm run api:generate` leaves no content change in `src/app/api/generated` (only Windows line endings in the working copy, restored).
- **Page spec setup:** besides the `InvoicesListService` stub, one test route `jobs/:jobId/invoices/:id` was added so the Invoice card tap can navigate. It is setup, not an expectation; every Estimates test expects what it did before.
- **Renames** were done with `git mv`, so they are staged in the index; nothing is committed.
- **The second acceptance criterion** (both tabs at 360 px and 200% text against the layouts) needs the app running with a server and an account. It is open as a manual check (CLAUDE.md flow step 5). The Estimates markup and styles moved over unchanged, and the Invoices tab uses the same components.
- `DocumentListTab` reads in `ngOnInit`, so `load` is set before the first read. The page's `loadEstimates` and `loadInvoices` are stable arrow functions.
- `documentBackOf` returns values (the spec's choice); the design note's earlier name `showDocumentBack` is out of date there.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | verification-gap | No test checks that an Invoices card tapped before the 300 ms URL write saves the search for Back | medium | Pre-verified: removing `(opened)="writePendingSearch()"` from the Invoices tab leaves every test green; the Estimates case is pinned at the page spec. Patch: the Invoices twin of "brings the search back with ← Back". |
| 2 | blind + edge-case | A tab change while Add estimate reads the Jobs sends the new form's "‹ Estimates" to `?tab=invoices` | low | Real: `returnUrl` now carries `tab=invoices` and the form takes it after the await. Rare, but the fix is a direct correction (the form's return URL without `tab`). Patch. The no-Job dialog or banner on the Invoices tab after such a switch was already possible before this change: rejected (row 7). |
| 3 | blind | `DocumentListTab` spec "opens the Invoice … with "Invoices" and the return URL" checks only `href` and `opened` | low | Real (spec L238-247). Direct fix: assert the router URL and `returnTarget`. Patch. |
| 4 | blind | No test checks that the Add invoice toast has no icon (`{ icon: false }`) | low | Real gap of a correct behaviour; direct fix (one assertion). Patch. |
| 5 | blind | `document-groups.spec.ts` generic cases still name the callback parameter `estimate` | low | Real, cosmetic; direct rename. Patch. Moving `TODAY` out of `estimates-and-invoices.testing.ts`: low, a new module for no user effect. Rejected. |
| 6 | blind | `.claude/rules/client.md` still lists url-search and visit-now as used only up to the Estimates tab | low | Real. The fix edits an agent-context file: defer (and CLAUDE.md flow step 6 updates the rules). |
| 7 | blind | The Add estimate banner is hidden or stale when the Jobs read fails after a switch to Invoices | low | Pre-existing: the banner lived only in the Estimates branch before this change too. Rare; a fix adds a branch. Rejected. |
| 8 | blind | `DocumentBack.back` repeats `HeaderBack` inline | false | `shared/` must not import `layout/` (client.md dependency rule); `setBack` checks the shape structurally at both call sites. |
| 9 | blind | `DocumentStatusLook` is a fourth `{ word; family }` shape | low | Real duplication, no named breakage; the fix changes three other registries. Rejected. |
| 10 | blind | `DocumentKind` and `load` are not tied by type, so a mismatch compiles | low | Real in theory; the page binds each pair once, side by side, and tests both tabs. Generics add complexity. Rejected. |
| 11 | blind | Every tab switch reads the list again and shows the skeleton | low | The frozen matrix says "each tab reads when shown" (Design Note risk 2). The late-answer part is false: the tab is destroyed on a switch and `DestroyRef` unsubscribes. Rejected. |
| 12 | blind | "Tap Add invoice to create one." points to a stub | false | The empty-state words are the story's acceptance criteria and the frozen intent; Add invoice is a stub by scope until 5.6. |
| 13 | blind | "Coming soon" text repeats the bell's constant | low | Same words, no drift seen; a shared constant adds surface. Rejected. |
| 14 | blind | `documentBackOf` matches by prefix, and a Job target with a query would stack | false | No route starts with `/more/estimates-and-invoices` other than the list and its form (the same rule as the Estimate screen before); the Job screen builds its target without the query (`job-page.ts:663`). |
| 15 | blind | `DocumentListTab` reads `load` only once | false | The class comment says it reads when created and on Try again; the page creates one tab per `@if` branch. |
| 16 | blind | The Estimates kind is not tested in the tab's own spec | false | The page spec covers every Estimates label, the no-match, empty, skeleton, error and the projected banner (verification-gap layer confirmed `:537-1013`). |

## Design Notes

The tab is created when shown, so returning to Estimates reads them again (a known, accepted change: Design Note risk 2). No page test counts reads across a switch; the switch tests answer synchronously.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: no diff.
