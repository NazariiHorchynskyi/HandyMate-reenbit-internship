---
title: '4.13-T2 Estimates & Invoices screen: the Estimates tab (client build)'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: '154a099deffa7ffbff8f7674a25e04973a5b53d7'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story13/design-note-estimates-tab.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Provider can't see all Estimates in one place: More has no Estimates & Invoices row, and the failing 4.13-T2 tests (`154a099d`) pin a screen, a card, two pure functions, the More groups, the counter noun and "More active from the list" that are only stubs.

**Approach:** Build the approved Design Note (sections 4.3–4.5) on the stubs in `features/estimates-and-invoices/`, `MORE_SECTIONS`, `counterText`, `ScreenHeaderService`/`MainNav` and `EstimatePage`. Layouts `layouts/estimates-list/` are the visual reference.

## Boundaries & Constraints

**Always:**
- The 4.13-T2 tests pass **without any change to what they expect**; every other test stays green. If a test can't pass as written, stop and report.
- Route `/more/estimates-and-invoices` (title "Estimates & Invoices"): header back `{ label: 'More', url: '/more', stacked: true }`, bell off, `clear()` on leave. Tabs Estimates / Invoices, `?tab=invoices` (Estimates has no `tab`), replace the entry; look and keys of the Jobs tabs.
- Estimates tab: visible label "Search estimates", hint "Customer or job", ✕ clear, `?q=` via `injectUrlSearch`; counter `role="status"` from `counterText(n, searching, ESTIMATE_NOUN, ESTIMATE_NOUN)`, hidden while loading and on error; groups `<section><h2>`; `app-screen-state` (`errorLook="centered"`, skeleton, empty with **no icon**): no match → "No estimates found for '{text}'." (straight quotes, no hint); none → "No estimates yet." / "Tap Add estimate to create one.".
- Invoices tab: only "No invoices yet."; no search, counter, cards or Add estimate.
- **Add estimate** in `app-sticky-action-bar` in every Estimates state → `ToastService.show('Coming soon', { icon: false })`.
- `groupEstimates`: by `createdOn`, newest day first, the server order inside a day, titles from `formatVisitDay(createdOn, today)`; `today` = `VISIT_NOW().date` (page provides `provideVisitNow()`). `searchEstimates`: trimmed `fold` text split on spaces, every word in `fold(jobTitle + ' ' + customerName)`; empty keeps all.
- `EstimateCard`: one `routerLink` to `/jobs/{jobId}/estimates/{id}` with state `returnStateOf({ label: 'Estimates', url: returnUrl })`, emits `opened`; title, `formatCurrency(total)`, customer, `.address` only when set, "E-0047 · MM/DD/YYYY", `app-status-chip` from `estimateStatusLook`, chevron. The page passes the list URL with `?q=` of the current text and writes the pending search on `opened`.
- `counterText` 4th param `foundNoun` (default `CUSTOMER_NOUN`) for the searching words.
- `ScreenHeaderService.clear()` resets `activeTab`; `MainNav` reads `ScreenHeaderService.activeTab()` directly and, when set, marks only that tab (class `active`, `aria-current="page"`), else `routerLinkActive` as now. `EstimatePage` sets `'more'` when its origin URL starts with `/more/`.
- `MORE_SECTIONS`: Work (Estimates & Invoices, My Items), Settings (Company profile, Tax and time zone, Account).
- Signals, OnPush, `@if`/`@for`, tokens and `rem()`, existing shared components and `_list-page.scss`.

**Never:** change server code, `openapi.json` or `api/generated/`; build Add estimate (4.14) or the Invoices list (Epic 5); redesign More beyond its groups (no icons); add packages; commit; write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| List | 6 rows, today 11/30 | "6 estimates", Today / Yesterday / "Wed, Nov 25" | N/A |
| Search | "duct" / "gazebo" | "1 estimate found" / "0 estimates found" + no-match line | N/A |
| None | `items: []` | "0 estimates", "No estimates yet." + hint | N/A |
| Read fails | error | centred "Couldn't load." + Try again re-reads | no counter |
| Card tap | with `?q=faucet` | Estimate screen, "‹ Estimates" back to the list with `?q=`, More active | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates-and-invoices/` -- stubs to build: `estimates-and-invoices-page/` (add `.html`, `.scss`), `estimate-card/`, `estimate-groups.ts`; new `document-tabs/` (two tabs, copy of `features/jobs/job-tabs` logic and styles, ids `document-tab-<tab>`). `estimates-list.service.ts` and the routes are done.
- `src/client/src/app/features/jobs/jobs-page/jobs-page.{ts,html,scss}` -- model for tabs in the URL, `injectUrlSearch`, ✕ clear, `writePendingSearch`, groups and skeleton.
- `src/client/src/app/features/customers/customers-page/` -- model for the visible label, counter `role="status"`, `app-sticky-action-bar` and `.primary` (`button-primary`).
- `src/client/src/styles/_list-page.scss` -- `.label`, `.search`, `.input`, `.bar`, `.counter`.
- `src/client/src/app/shared/formatting/date.ts` (`formatVisitDay`, `formatDate`), `fold.ts`, `currency.ts`; `shared/time/visit-now.ts`; `shared/history/return-target.ts`; `shared/estimates/estimate-statuses.ts`; `shared/ui/status-chip`, `screen-state`, `sticky-action-bar`, `toast`.
- `src/client/src/app/shared/customers/customer-search.ts` -- `counterText` stub param.
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.service.ts` -- `clear()` stub; `main-nav/main-nav.ts` -- override.
- `src/client/src/app/features/estimates/estimate-page/estimate-page.ts` -- constructor: set the active tab from `origin`.
- `src/client/src/app/features/more/more-page/more-page.ts` -- `MORE_SECTIONS`.
- Specs (expectations frozen): `estimate-groups.spec.ts`, `estimate-card.spec.ts`, `estimates-and-invoices-page.spec.ts`, `more-page.spec.ts`, `main-nav.spec.ts`, `screen-header.spec.ts`, `estimate-page.spec.ts`, `customer-search.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `estimate-groups.ts`, `customer-search.ts` -- the two functions; `foundNoun`.
- [x] `screen-header.service.ts`, `main-nav.ts`, `estimate-page.ts` -- active tab override.
- [x] `more-page.ts` -- Work and Settings.
- [x] `estimate-card/*` -- the card.
- [x] `document-tabs/*`, `estimates-and-invoices-page/*` -- tabs and page with all states.

**Acceptance Criteria:**
- Given the 4.13-T2 tests of `154a099d`, when `npm run check` runs in `src/client`, then they pass unchanged and format, lint, all tests and build pass.
- Given 200% text at 360 px, then the tabs stack and nothing is cut, as `estimates_large_text_360`.

## Implementation Notes

- The page reads `GET /api/estimates` with a plain subscription and a `read` signal, not `rxResource`: a resource keeps the app unstable while it loads, and the frozen `more-page.spec.ts` test that opens the screen with no server behind it waits for stability (timed out with `rxResource`). Same reason and approach as My Items.
- `MainNav`: with an override, plain links with `[class.active]`/`aria-current` bindings; without one, `routerLinkActive` as before plus bindings from the router's `isActive()` signal, so a link drawn again when the override ends is marked at once (`routerLinkActive` marks in a microtask).
- The card's `returnUrl` is built from the current search text (not the URL), so a tap before the 300 ms URL write still returns to `?q=`.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | verification-gap | `DocumentTabs` keys, ids, aria-controls and tab stop have no spec | medium | No spec reads them; `job-tabs.spec.ts` covers the Jobs copy. Patch: `document-tabs.spec.ts`. |
| 2 | verification-gap | `?q=` kept on a tab switch and written on a card tap are untested | medium | The card test reads `returnTarget` from the signal; tab tests have no `q`. Patch: two new page tests. |
| 3 | verification-gap / blind | `startsWith('/more/')` marks More for any future More origin | low | Real only for a future caller; the frozen Always rule says `/more/`. Rejected (spec-fixed). |
| 4 | edge-case | Edit from the list switches the bar to Jobs | false | The edit form is `data.fullScreen`: no tab bar; Save returns by history to the Estimate's entry with its state. |
| 5 | edge-case | Groups go stale past midnight | low | Real, but the Jobs list and Customers don't re-read at midnight either; fix adds a timer. Rejected (rare, adds complexity). |
| 6 | edge-case | Unknown status throws in `estimateStatusLook` | false | Loud failure on a value the API's enum can't send; the Job and Estimate screens use the same registry. |
| 7 | edge-case | Invalid `createdOn` throws in `formatVisitDay` | false | The contract is `DateOnly` (4.13-T1); the server never sends another shape. |
| 8 | blind | `document-tabs` and the list styles copy Jobs | low | Real; the Design Note chose the copy. Deferred to `deferred-work.md`. |
| 9 | blind | `main-nav` marks the tab twice and duplicates the link | low | Two mechanisms write `active`/`aria-current`; one link with one helper is a direct simplification. Patch, partly: the frozen `main-nav.spec.ts` "follows the navigation" reads `aria-current` with no change detection, which only `routerLinkActive` meets, so the two branches stay and share one `ng-template` body. |
| 10 | blind | Estimates read on the Invoices tab too | low | Real, harmless (one read, the tab's error shows on switching back). Rejected. |
| 11 | blind | Home/End on the selected tab emits `changed` | low | Same as the Jobs tabs; a replaced URL with the same params. Rejected. |
| 12 | blind | Straight quotes around "O'Brien" | false | Straight quotes are the BA decision of 2 Dec 2026 (EXPERIENCE.md "Quotes"). |

**`bmad-review` after the build** (lenses adversarial, edge-case hunter, verification gap; 24 findings):
- **Patched:** two page tests that were missing (✕ "Clear search" shows only with text, empties the field and puts the focus back; the tab panel's id is every tab's `aria-controls` and its `aria-labelledby` follows the selected tab); `estimate-page.ts` marks More only for a return target under `/more/estimates-and-invoices`, not any `/more/` screen.
- **Deferred** (`deferred-work.md`): a modified click on a card opens a tab without the return target; the two writers of `active` in `main-nav` and the links re-created when `activeTab` changes; a read on every visit (the skeleton again on ← Back); the smaller list points (the counter's live region, the card's accessible name, the order inside a day, a created date after today, `?q=` on Invoices, ↑ ↓ on stacked tabs).
- **Rejected as above:** Edit from the list (row 4), unknown status (row 6), the Invoices read (row 10); the long no-match text wraps (`screen-state` has `overflow-wrap: anywhere`); arrow keys select at once, as on the Jobs tabs (APG automatic activation).

## Design Notes

`MainNav` reads the service instead of a shell input (Design Note 4.3 item 7 named `provider-shell.ts`): the frozen `main-nav.spec.ts` test sets `ScreenHeaderService.setActiveTab` on a bare `MainNav`, so `provider-shell.ts` stays unchanged.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
