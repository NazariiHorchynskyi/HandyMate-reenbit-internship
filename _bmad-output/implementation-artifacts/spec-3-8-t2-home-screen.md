---
title: '3.8-T2 Home screen: upcoming visits (build)'
type: 'feature'
created: '2026-11-30'
status: 'done'
baseline_commit: 'e56317ead4e8a439a73348396fc76210bd509218'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story8/design-note-home-screen-build.md'
  - '{project-root}/docs/design/epic3/story8/design-note-home-screen-tests.md'
  - '{project-root}/docs/design/epic3/story8/design-note-home-screen-layouts.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Home does not exist: `/` opens Jobs, and the 25 failing 3.8-T2 tests (`features/home/**/*.spec.ts`) describe a Home screen, a "‹ Home"/"‹ Jobs" Job screen header and Home as the first tab.

**Approach:** Build `features/home/` (page, card, `fitCards`, `HomeService`) and change only the shell pieces it needs (Home tab, bar sizing, a worded back in the header, the Job screen's title "Job" and back), as decided in the approved build Design Note (sections 3–4), matching `layouts/home/`.

## Boundaries & Constraints

**Always:** the 3.8-T2 tests pass unchanged (only import paths of `visit-now` may change); BA 30 Nov: no next-day mark, "Overnight" for a kept Visit dated yesterday; the business name wraps to at most 2 lines, then "…" (BA, 30 Nov), in one style rule (`.business-name`); the layouts are not changed here; "‹ Home" survives a reload (flag from the current navigation's `extras.state`, else `Location.getState()`); design tokens and `rem()`; signals, OnPush, `firstValueFrom`/`rxResource`; shared formatters.  
An existing test may be updated only when it fails **only** because of the Home tab, the tab order, the redirect to Home, or the Job screen's title and back link; list each. Any other failing existing test: stop and ask.

**Never:** change the server, `api/generated`, the 3.8-T2 test expectations, the default ← Back / bell / `setMenu` behaviour of other screens, the 200% label wrapping of `main-nav` (separate bug); build the Paid card, calendar or profit; rename `VISIT_NOW`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Loading | `/api/me` or `/api/home` not answered | page draws nothing; header shows the date, no bell | N/A |
| Visits | 5 kept, 3 fit | 3 cards, "3 of 5", See all jobs below | N/A |
| No Visits, Jobs | `visits: []`, `hasJobs` | heading, no count, "No visits in the next 3 days." / "Tap Add job below to plan one.", See all jobs | N/A |
| No Jobs | `hasJobs: false` | "Welcome," + name, "No jobs yet." / "Tap Add job below to create your first one.", no See all jobs | N/A |
| Long business name | 60-character `businessName` | at most 2 lines, then "…"; never 3 lines | N/A |
| Overnight | Visit 11/22 22:00–01:00, now 11/23 00:30 | "Overnight", "10:00 PM–1:00 AM" | N/A |
| Visit ends | earliest end reached by `VISIT_NOW` | card leaves, count recomputed | N/A |
| Failed read | `HomeService.get` errors | only "Couldn't load.", "Check your signal and try again.", Try again (reads again) | no greeting |
| Job from Home / reload | tap a card; or reload `/jobs/{id}` with `history.state.from === 'home'` | "‹ Home" (accessible "Back to Home"), title "Job"; back → history or `/home` | N/A |
| Job otherwise | Jobs list, Add job over any tab, new tab, bookmark | "‹ Jobs"; back always opens `/jobs` (developer decision after review, 30 Nov: the word never names a screen it does not open) | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/home/` -- stubs to build: `fit-cards.ts` (`fitCards`, `FIT_CARDS`), `home.service.ts`, `home-page/home-page.ts`, `home-visit-card/home-visit-card.ts` (inputs `visit`, `today`); specs fix the contract (texts by tree walk, `app-home-visit-card` count, `FIT_CARDS` injected, `VISIT_NOW` overridden on `HomePage` providers, fake `ResizeObserver` + `resize`, `visibilitychange`).
- `src/client/src/app/features/jobs/visit-now.ts` -- move to `shared/time/visit-now.ts` (+ its spec); importers: `job-page.ts`, `new-job-page.ts`, `visit-rules.ts`, `visit-sheet.ts` and 8 specs.
- `src/client/src/app/layout/provider-shell/provider-routes.ts` -- add Home tab first; orders 2–5 already leave 1 for Home.
- `src/client/src/app/layout/provider-shell/main-nav/main-nav.scss` -- `.nav` grid `minmax(0,1fr)` columns → items sized to labels (bar only, not the rail).
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.service.ts`, `screen-header.ts`, `.scss` -- add `back` override (`setBack`), cleared by `clear()`; worded back + centred title only when set.
- `src/client/src/app/features/jobs/jobs.routes.ts` -- title "Selected job" → "Job". `job-page/job-page.ts` -- call `setBack` in the constructor (Router, Location).
- `src/client/src/app/shared/formatting/date.ts` -- `formatVisitDay` (reuse), extract `formatWeekdayDate`; `time.ts` `formatTimeRange` (reuse). `shared/ui/icon/icon.ts` -- add `home`.
- `src/client/src/app/layout/provider-shell/app-history.service.ts` -- `back(fallbackUrl)`; reuse, don't change.
- Tests to update: `app.routes.spec.ts`, `provider-routes.spec.ts`, `provider-shell.spec.ts` (incl. "…tabs, More active, on /more"), `job-page.spec.ts` (title, "‹ Jobs"; one new reload test).

## Tasks & Acceptance

**Execution:**
- [x] `shared/time/visit-now.ts` (+spec) -- `git mv` from `features/jobs`, fix imports -- features must not import each other.
- [x] `shared/formatting/date.ts`, `formatting.ts` -- export `formatWeekdayDate(date)` used by `formatVisitDay` -- header "Mon, Nov 23".
- [x] `shared/ui/icon/icon.ts` -- `home` icon -- the Home tab.
- [x] `provider-routes.ts`, `features/home/home.routes.ts` -- Home tab `{ path:'home', title:'Home', order 1 }` lazy `HOME_ROUTES` -- first tab and redirects.
- [x] `main-nav.scss` -- labels-sized items on the bar -- layouts.
- [x] `screen-header.*` -- `setBack({label,url})`, chevron + word, centred title grid -- "‹ Home"/"‹ Jobs".
- [x] `jobs.routes.ts`, `job-page.ts` -- title "Job", back word from navigation state or `history.state` -- reload-safe.
- [x] Existing specs listed in Code Map -- update to Home first / "‹ Jobs" / "Job"; add the reload test.
- [x] `fit-cards.ts`, `home.service.ts` -- implement (`firstValueFrom` not needed: return `client.getHome()`).
- [x] `home-visit-card.*` -- one button, `opened` output, label via `formatVisitDay` ("Yesterday" → "Overnight"), stacked at narrow card width (container query).
- [x] `home-page.*` -- `provideVisitNow()`, `rxResource` on `HomeService.get`, wait for `loaded`, header date/no bell (cleared on destroy), greeting, kept Visits by `now` signal, two-pass fitting with `FIT_CARDS`, `ResizeObserver` + `resize`, timer (earliest end or midnight), `visibilitychange` reload, error state, card tap → `navigate(['/jobs', id], { state: { from: 'home' } })`, See all jobs → `/jobs`.

**Acceptance Criteria:**
- Given a signed-in Provider, when `/` opens, then the URL is `/home` and the bar is Home, Jobs, Add job, Customers, More with Home current.
- Given any screen other than the Job screen, when it is shown, then its header is as before (← Back named "Back", bell, menu).
- Given the full suite, when `npm run check` runs, then all tests pass and the only changed existing tests are those listed above.

## Design Notes

Fitting (D1): mode `measuring` renders all kept cards in `.cards-area` (`flex: 1 1 0; min-height: 0; overflow: hidden; visibility: hidden`); in `afterNextRender` read `free = area.clientHeight − seeAll block height`, card rects, `gap` from `getComputedStyle(list).rowGap` (NaN → 0), set `shown = fit(free, heights, gap)`; mode `fitted` lets the area grow (`flex: 1 0 auto`). Count hidden while measuring. Observe the greeting/heading block, not the area (no loop).

Timer: minutes to `min(earliest end, next midnight)` from `VISIT_NOW`, `max(1, m) * 60000`; on fire set `now`, re-arm; cleared on destroy/reload.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests, build pass.
- `cd src/client && npm audit --omit=dev` -- expected: no high findings.

**Manual checks (if no CLI):**
- Local stack at 360×800 and 200% text vs `layouts/home/*.png`; card → "‹ Home" → reload keeps "‹ Home" → back to Home.

## Implementation Notes

- **`firstValueFrom`, not `rxResource`, for `HomeService.get`:** a pending `rxResource` is a `PendingTasks` entry, so the 3.8-T2 "draws nothing until both answered" tests (a pending `Subject` then `whenStable`) time out. The page keeps a `loading | loaded | failed` signal; a foreground reload keeps the cards until the answer; only the latest read's answer is shown.
- **Worded back keeps the app unstable until its navigation ends** (`ScreenHeader.backTo`, `PendingTasks`): the browser's popstate arrives in a task of its own, and the Home test's "‹ Home" → `/home` settles with `whenStable` only. The default ← Back is unchanged.
- **`visit-now.spec.ts` split after the move:** the `nowIn` and `provideVisitNow` tests stay in `shared/time/visit-now.spec.ts`; the two Visit sheet tests moved unchanged to `features/jobs/visit-sheet/visit-sheet-now.spec.ts`, so `shared/` imports no feature.
- **Count** is always drawn when there is a Visit, hidden while measuring, so the observed heading block does not change size between passes.
- **Existing tests updated** (Home tab, tab order, redirect, Job title/back): `app.routes.spec.ts` (answers `/api/home`; "opens / as the Home tab…"), `provider-routes.spec.ts` (4 tests), `provider-shell.spec.ts` ("sends / to … Home", "Add job between …", "… More active, on /more", and "on /customers … the third tab active": index 1 → 2), `job-page.spec.ts` (title "Job", "‹ Jobs", `back()` by word; new reload test), `icon.spec.ts` (`home` added to the list).

## Spec Change Log

## Review Triage Log

| # | Finding | Verdict | Evidence / route |
|---|---------|---------|------------------|
| 1 | "‹ Jobs" goes back through history to another tab (Add job over Customers) | medium | New Job opens with `replaceUrl` over the tab the sheet was on; human chose "always /jobs" (frozen matrix updated) → patch |
| 2 | `openedFromHome` falls back to the previous entry's `history.state` during an imperative navigation | medium | `Location.getState()` is the old entry until the router writes the new one → patch: imperative non-initial navigation uses only `extras.state` |
| 3 | Back word set once in the constructor; `JobPage` is reused across `/jobs/:id` | medium | Same route config reuses the component → patch: set it on each `paramMap` emission |
| 4 | Foreground return does not refresh "now" (Blind, Edge) | medium | `now` is computed from `tick` only → patch: bump `tick` in the `visibilitychange` handler |
| 5 | A failed foreground reload replaces the cards with the error (Blind, Edge) | medium | `load()` sets `failed` regardless → patch: keep a loaded state when a reload fails |
| 6 | No skeleton/loading state | false | Tests and layouts require the page to draw nothing until both answers; rejected |
| 7 | Reference equality of kept Visits re-measures on every reload (Blind, Edge) | low | New objects per answer → patch: compare by `visitId` and shown fields |
| 8 | Resize not debounced | low | Each event re-measures once per render; fix adds throttling complexity, rarely noticeable; rejected |
| 9 | Worded back and `clear()` reset untested (Blind, Verification) | medium | No spec covers `setBack`/`clear` → patch: header spec test |
| 10 | `backTo` pending task could leak | maybe-false | Only runs `location.back()` when an in-app entry exists, which always ends in a router event; would be low; rejected |
| 11 | Bar items with `auto` columns overflow at 200% text / 320 px (Blind, Edge) | medium | No shrink floor → patch: `minmax(0, auto)` so items shrink and wrap as before |
| 12 | No `:focus-visible` on card and See all jobs | false | `styles/_focus.scss` gives every element a global `:focus-visible` ring; rejected |
| 13 | `isObject` duplicated | low | Two small private helpers in separate areas; rejected |
| 14 | Doc comments not re-wrapped | low | Direct correction → patch |
| 15 | A person's first name as test business name in `app.routes.spec.ts` | high | CLAUDE.md forbids real people's names → patch |
| 16 | No page test for an overnight Visit kept by `isOver` | medium | Gap filed pre-verified → patch: new test |
| 17 | Midnight re-read of "now" untested | medium | Gap filed pre-verified → patch: new test |
| 18 | Foreground reload content not verified | medium | Gap filed pre-verified → patch: new test (pending reload keeps cards, failure keeps cards) |
| 19 | Reload test does not click "‹ Home" | medium | Gap filed pre-verified → patch: click, expect `/home` |
| 20 | Stale "red by design" comments in 3.8-T2 specs | low | Direct correction of comments only, no expectation → patch |
| 21 | `client.md` structure out of date | defer | Agent-context file; flow step 6 updates it in the last commit |
| 22 | Error-screen header date stale across midnight | low | Covered by finding 4 on foreground; rejected |
| 23 | `clientHeight` rounding can drop a card that fits by <1 px | low | Integer vs fractional heights → patch: use the area's rect height |
| 24 | Spec says `rxResource`, code uses `firstValueFrom` | false | Documented deviation in Implementation Notes (pending `rxResource` blocks `whenStable` in the tests); rejected |
| 25 | The older `/api/providers` stub in `app.routes.spec.ts` also uses a person's first name | low | Pre-existing, not caused by 3.8-T2 → defer (`deferred-work.md`) |
