---
title: '3.7-T2 Jobs screen: tabs, groups and search'
type: 'feature'
created: '2026-11-30'
status: 'done'
baseline_commit: '4d05d5886329a1362d48b119f54984808d005c1b'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story7/design-note-jobs-screen.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/jobs` still shows the 1.5 "Welcome" greeting. A Provider cannot find a Job by status, by next Visit or by search.

**Approach:** Build the client of design note 3.7-T2 (the note is the source for rules, groups, states and layouts in `layouts/jobs-list/`). `JobService.list()` reads `GET /api/jobs` of 3.7-T1 (`{ today, items }`) through the generated `JobsClient.listJobs`, and the screen groups, sorts and searches in the browser.

## Boundaries & Constraints

**Always:** Pure `groupJobs` / `matchJobs` take the server's `today`, never the phone's date. Tab and search live in the URL (`?tab=`, `?q=`); typing filters at once, the URL is written 300 ms later with `replaceUrl`. The search keeps its text across tabs. Group rules, Row content, states and texts exactly as in the note's data flow 3–6. Tabs are `role="tablist"`, `aria-selected`; rows at least 64 px. `ScreenState` keeps its banner by default; the new `LoadError` is used through an input. `customers-page.spec.ts` passes unchanged after the URL-search helper is extracted.

**Decision (status chip):** Completed and Canceled rows show `<app-status-chip>` from 3.5-T2c, its colour from `jobStatusLook(status).family`; the word on the row is its own, with the date ("Paid 11/28/2026", "Canceled 11/24/2026"), as in the layouts. There is no local pill and no sample data anywhere.

**Never:** Backend, `openapi.json`, generated client changes, `…` on rows, Estimate/Invoice status on rows, paging, Home.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Active groups | `today` Mon 11/30; Visits 11/30, 12/01, 12/03, 12/08, 12/16 | Today, Tomorrow, Later this week, Next week, Upcoming; empty groups omitted | N/A |
| Sunday | `today` is a Sunday | Tomorrow is Monday; Next week starts Tuesday | N/A |
| Started yesterday | `nextVisit.date` before `today` | Under Today, with its own date | N/A |
| No next Visit | Active Job, no `nextVisit` | Under **Not paid** by `lastVisit`, newest first | N/A |
| Completed / Canceled | Tab opened | Sorted by `paidOn` / `canceledOn`, newest first; green/red chip with date instead of date and purpose | N/A |
| Search | "(555) 010" or "555-01" | Matches phone digits anywhere; text matches description and Customer name, open tab only | No match: "No jobs found for ‘x’." / "Check the spelling." |
| Empty tab | No Jobs in tab | The tab's own empty text ("No active jobs. Tap Add job to create one." for Active) | N/A |
| Load fails | list fails | Centred "Couldn't load." + "Check your signal and try again." + outlined **Try again** | Try again reloads |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/jobs-page/` -- rewritten: tabs, search, groups, states (the greeting and its tests are gone).
- `src/client/src/app/features/jobs/job-groups.ts` -- pure `groupJobs`, `matchJobs`, `tabOf`, `JOB_TABS`; they take the server's `today`.
- `src/client/src/app/features/jobs/job-row/`, `job-tabs/` -- the row (link to `/jobs/{id}`, `<app-status-chip>` on Completed and Canceled) and the tabs (`role="tablist"`, arrow keys, stack at large text).
- `src/client/src/app/features/jobs/job.service.ts` -- `list()` is `JobsClient.listJobs()`; the types are the generated `JobListResponse`, `JobListItemResponse`, `JobListVisitResponse`.
- `src/client/src/app/shared/url-search/` -- `injectUrlSearch()`: the `?q=` timing code extracted from `CustomersPage`, kept for `customers-page.spec.ts` unchanged; `CustomersPage` and `JobsPage` use it.
- `src/client/src/app/shared/formatting/fold.ts` -- `phoneDigits`, the phone-digit rule moved from `matchCustomers` (`shared/customers/customer-search.ts`), reused by `matchJobs`.
- `src/client/src/app/shared/formatting/date.ts` -- exports `dayNumber`, `dayNumberOf`, `mondayWeekday`, `addDays` for the group rules.
- `src/client/src/app/shared/ui/screen-state/screen-state.ts` + `shared/ui/load-error/` -- `LoadError` (bold title, grey line, outlined Try again) chosen by the `errorLook` input; the default stays the banner.
- `src/client/src/styles/_list-page.scss` -- the search field and row styles shared by Customers, Archived customers and Jobs (moved from `features/customers/_customer-list.scss`, so no feature imports another's styles).
- `src/client/src/app/shared/jobs/job-statuses.ts`, `shared/ui/status-chip/` -- from 3.5-T2c; not changed here.
- `src/client/src/app/app.routes.spec.ts`, `layout/provider-shell/provider-shell.spec.ts` -- the greeting assertion is replaced; both answer the Jobs tab's `GET /api/jobs`.

## Tasks & Acceptance

**Execution:**
- [x] `shared/formatting/date.ts`, `fold.ts`, `customer-search.ts` -- export day arithmetic; move phone-digit rule next to `fold` -- one copy
- [x] shared URL-search helper + `customers-page.ts` -- extract timing code -- Customers spec stays green
- [x] `shared/ui/load-error/`, `screen-state.ts` -- `LoadError` plus input -- reusable, default unchanged
- [x] `job.service.ts` -- `list()` through `JobsClient.listJobs()` -- the real endpoint of 3.7-T1
- [x] `job-groups.ts` -- `groupJobs`, `matchJobs` (+ unit tests of every matrix row and week edge)
- [x] `job-row/`, `job-tabs/`, `jobs-page/` -- build UI, states, URL tab/search
- [x] `app.routes.spec.ts` and specs -- replace greeting tests; answer `GET /api/jobs` where the Jobs tab opens; test the page with a stubbed `JobService`

**Acceptance Criteria:**
- Given Jobs exist, when `/jobs` opens, then the Active tab shows grouped rows and ← Back from a Job restores `?tab=` and `?q=`.
- Given the search text, when the tab changes, then the text stays and the URL keeps `q`.
- Given a failed load, when Try again is tapped, then the list loads again.

## Implementation Notes

Built first on sample data and a local status pill while 3.7-T1 and 3.5-T2c were not in the branch. After the rebase both were removed: `list()` calls `JobsClient.listJobs()`, `job-list-sample.ts` is deleted, the local list types are the generated ones, and the rows use `<app-status-chip>`. The review also added `url-search.spec.ts`, the `_list-page.scss` move and the modifier-key guard on the tabs.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence / route |
|---|---|---|
| Arrow/Home/End with Alt, Ctrl, Meta or Shift are swallowed by the tabs (`job-tabs.ts` `onKeydown`) | low | Real: Alt+Left (browser Back) would switch the tab; fix is a one-line guard. patch |
| `url-search.ts` has no spec of its own: destroy with a pending write, `take()`, `writePending()` with nothing pending, external `q` while typing (Verification Gap, Blind Hunter) | medium | Confirmed: only `jobs-page.spec.ts` and `customers-page.spec.ts` exercise it, none destroys the page with a timer waiting. patch |
| `jobs-page.scss` `@use`s `../../customers/customer-list`: a feature imports another feature's styles | medium | Confirmed; `client.md` says features do not import from each other. Move the partial to `src/styles/` and update the three imports. patch |
| `job-row.spec.ts` titles claim 64 px and wrapping, assertions check only href and text | low | Confirmed; jsdom cannot see the style. Rename the titles to what they assert. patch |
| Comments: "at 200% text" vs "from about 150%" (tabs), "fill whatever the weekday is" (sample) | low | Confirmed wrong comments. Fix the wording. patch |
| Stale `writtenQ` (page wrote `?q=abc`, Jobs in the bar clears the text, Back to `?q=abc` is ignored) | medium | Real, and it shows more on Jobs because a tab change also remembers the text. Fixed: the remembered text is forgotten when an outside `q` replaces it, with a test (commit "Forget the remembered search text…"). patch |
| `writePending` on a Ctrl/Cmd/middle click of a row writes `q` though no navigation follows | low | Pre-existing pattern from Customers; harmless (URL and text match). Rejected |
| `writePending` does not set `writtenQ` | false | `Location.replaceState` does not emit `queryParamMap`, so the skip is never needed. |
| `take()` sets `writtenQ` before a navigation that may not happen | maybe-false | Would need a cancelled tab navigation; the next typed key resets it. Rejected (low) |
| Malformed server date throws `RangeError` in `groups` / row | false | The server contract is `YYYY-MM-DD` and a thrown error on an impossible value is the intended loud failure. |
| Active Job with no Visit goes under Not paid | false | A Job always has 1 to 5 Visits (epic 3 context), so it cannot occur. |
| Fake data ships in `JobService.list()`; `today` from `nowIn()` | false | Decided by the developer (spec Intent), marked `TODO(3.7-T1)`; swapped at the rebase with the backend. Noted to the developer. |
| Search on a truly empty tab says "No jobs found…" | false | Matches the note: "empty when the tab with the search has no rows". |
| Greeting gone, no Estimate hint for a new Provider | false | Design note risk 2, accepted. |
| `changed` emitted for the selected tab; `18em` duplicated; O(n²) band copy; `!` assertions; hard-coded ids; unused `LoadError` `title`/`text` inputs; `SEARCH_URL_DELAY_MS` re-export; "Check your signal…" text; start time sorted but not shown; `merge` untested | low | No user harm; the fix adds code or churn. The re-export keeps `customers-page.spec.ts` unchanged as the spec requires; the error text is the drawn layout. Rejected |

## Design Notes

At 200% text the tabs stack in a column (container query in `em`); the tabs stay under the header while the list scrolls — check in the browser.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format check, lint, tests and build pass

**Manual checks (if no CLI):**
- Browser at 360 px: the 12 layouts in `layouts/jobs-list/`; 200% text stacks tabs.
