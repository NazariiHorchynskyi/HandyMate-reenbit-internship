---
title: '1.6-T1 Shell layouts, header with bell slot, and shared screen states'
type: 'feature'
created: '2026-11-12'
status: 'done'
baseline_commit: 'ce038f7930550f232954eb9913b7dcf9d855044e'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story6/design-note-shell-layouts-header-and-screen-states.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The signed-in shell puts the tab bar first in the focus order on phones, ← Back always goes one level up (not to the previous screen), the header has no bell and one title size, a page's sticky action bar would slide under the tab bar, and there is no shared way to show loading, empty and error states.

**Approach:** Finish the Story 1.6 shell as in the approved design note: nav before `<main>` from 1024 px and after it below (a `matchMedia` signal); header with route-driven title size, history-based Back with a fallback to the tab, and a "Notifications" bell that shows "Coming soon"; a presentational `<app-screen-state>` plus `<app-skeleton>`, first used by the Jobs home greeting.

## Boundaries & Constraints

**Always:**
- **Breakpoint:** `ViewportService.isDesktop` from `matchMedia('(min-width: 1024px)')`, updated on `change`; `false` when `matchMedia` is missing (jsdom). Comments in it and `_breakpoints.scss` point at each other.
- **Shell order:** desktop: nav, `<main>`; below: `<main>`, nav. Inside `<main>`: header, banner outlet, toast outlet, routed screen. `<main>` is a column filling the viewport height so a screen's last child `<app-sticky-action-bar>` sits at the bottom; below 1024 px the bar sticks at `inset-block-end: var(--spacing-tab-bar-height)` inside the shell (0 elsewhere, e.g. auth pages). No sideways scroll at 360 px and at 200% zoom.
- **Title size:** `typography('headline')` when a route in the active chain has `data.largeTitle: true` (set on the Jobs home route), else `title`.
- **Back:** a `<button type="button" aria-label="Back">` (chevron-left, 48 px target), shown only below a tab (rule unchanged). `AppHistoryService` (provided by the shell) keeps a position per history entry in `history.state` under its own key, merged with the router's fields: on each `NavigationEnd` (not `skipLocationChange`): stored number → keep it; else replace (`extras.replaceUrl`) or first navigation seen by this shell → previous position or 0; else previous + 1. Back: position > 0 → `Location.back()`; 0 → `router.navigateByUrl(<tab url>, { replaceUrl: true })`.
- **Bell:** `<button type="button" aria-label="Notifications">`, 24 px `bell` icon in a 48 px target, right end of the header row; click → `ToastService.show('Coming soon')`. Nothing else in the header.
- **Screen states:** `shared/ui/screen-state`: inputs `state` (`'loading' | 'empty' | 'error' | 'content'`), `emptyText`; output `retry`; templates via marker directives `appScreenSkeleton`, `appScreenContent` (`<ng-template>`, created only when shown); optional projected `[appEmptyAction]`. Loading: nothing until 300 ms (`SKELETON_DELAY_MS`) of continuous loading, then the skeleton, `aria-hidden`; wrapper `aria-busy="true"` while loading. Error: "Couldn't load" in `role="alert"` and a **Try again** button emitting `retry`, styled as a text button (`text-action`; decision 2026-11-12, may be reconsidered). A pure helper maps a `Resource` + `isEmpty` to the state.
- **Skeleton:** `<app-skeleton>` block: `surface-sunken`, `rounded-sm`, shimmer animation off under `prefers-reduced-motion: reduce`.
- **Jobs home:** the greeting inside `<app-screen-state>` (skeleton: two text lines; error with Try again reloading what failed: `/api/me` or the profile); no empty state (a greeting always exists).
- Focus ring: global two-tone ring on Back and bell, not clipped. Tokens via `var()` / `rem()`; component styles under the 5 kB budget.

**Never:** server, API, `api/generated/` or `auth/` changes; count badge or P-04; two-column screens or dialogs; screen texts for other surfaces; new npm dependencies; Vitest browser mode; hamburger menu or drawer.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Phone layout | 1023 px | `<main>` before nav in DOM | N/A |
| Desktop layout | 1024 px | nav before `<main>` | N/A |
| Title | `/jobs`; `/more` | headline "Jobs"; title "More" | N/A |
| Back with history | `/more` → `/more/account`, tap ← | `Location.back()` → `/more` | N/A |
| Back opened directly | load `/more/account`, tap ← | `/more`, entry replaced | N/A |
| Back after reload | `/more` → account, reload, tap ← | `Location.back()` | N/A |
| Bell | tap bell | toast "Coming soon" | N/A |
| Fast load | done < 300 ms | no skeleton ever | N/A |
| Slow load | loading ≥ 300 ms | skeleton | N/A |
| Load fails | error | "Couldn't load" + Try again → `retry`; back to loading, delay restarts | N/A |
| Empty | `empty` | `emptyText` + optional action | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/layout/provider-shell/provider-shell.ts`, `.scss`, `.spec.ts` -- template today: nav, then `<main class="content">` (header, banners, toasts, outlet); `:host` flex `column-reverse` / `row` on desktop. Test "puts the navigation first in the DOM" changes to per-size order; keep toast-after-banner and banner tests.
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.ts`, `.scss`, `.spec.ts` -- `state` signal from `NavigationEnd` (title via `TitleStrategy.buildTitle`, `backUrlOf()` finds the tab by `routeConfig.data.tab`). Reuse the tab detection for "show Back" and the tab URL; replace the `routerLink` anchor. Spec uses `RouterTestingHarness` with a host route tree.
- `src/client/src/app/shared/ui/toast/toast.service.ts` -- `show(message)`; provided by the shell, so the header can inject it.
- `src/client/src/app/shared/ui/icon/icon.ts` (+ spec) -- add `bell` to `IconName` and the switch.
- `src/client/src/app/shared/ui/sticky-action-bar/sticky-action-bar.scss` -- sticky `inset-block-end: 0`; use a shell-set custom property for the offset. Toast outlet already adds tab bar + `--action-bar-height`.
- `src/client/src/app/features/jobs/jobs-page/*`, `jobs.routes.ts` -- `rxResource` profile after `CurrentUserService.loaded()`; today errors give "Welcome."; tests at lines 75–127 change for the error case. `CurrentUserService.reload()` re-reads `/api/me`.
- `src/client/src/styles/_breakpoints.scss`, `_tab-page.scss` (`tab-page-title`), `_tokens.scss` (`headline` 28 px, `title` 22 px), `_focus.scss`, `_fields.scss` (`typography`, `button-primary`, `button-danger`, `text-action` for Try again).
- `node_modules/@angular/router` -- `lastSuccessfulNavigation` is a signal set before `NavigationEnd`; restored/initial navigations copy extra `history.state` keys (router keeps them on reload and popstate).

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/shared/ui/icon/icon.ts` (+ spec) -- `bell` icon
- [x] `src/client/src/app/layout/provider-shell/viewport.service.ts` (+ spec) -- `isDesktop` signal
- [x] `src/client/src/app/layout/provider-shell/app-history.service.ts` (+ spec) -- positions in `history.state`
- [x] `src/client/src/app/layout/provider-shell/screen-header/*` (+ spec) -- title size, Back button, bell
- [x] `src/client/src/app/layout/provider-shell/provider-shell.*` (+ spec), `sticky-action-bar.scss`, `_breakpoints.scss` -- nav order, content column, action bar offset
- [x] `src/client/src/app/shared/ui/skeleton/*`, `shared/ui/screen-state/*` (+ specs) -- states component, directives, Resource helper
- [x] `src/client/src/app/features/jobs/*` (+ spec) -- `largeTitle`, greeting in screen states
- [x] Tests for every matrix row; fake timers for 300 ms; `matchMedia` stub at 1023/1024

**Acceptance Criteria:**
- Given keyboard only on More and Account, when tabbing, then order is rail (desktop), Back, bell, content, tab bar (phone), all with the two-tone ring.
- Given the change set, when `git diff` is read, then nothing under `src/server/`, `api/` or `auth/` changed.

## Implementation Notes

- `ProviderShell` injects `AppHistoryService` in its constructor: the shell is created inside its first navigation (before `NavigationEnd`), while `ScreenHeader` is created later, at the first change detection. A service created after a navigation ended reads `lastSuccessfulNavigation()` at once.
- The routed screen (the element after `<router-outlet>`) is made a growing flex column from the shell with `.content > ::ng-deep router-outlet + *`, and `<app-sticky-action-bar>` got `margin-block-start: auto`, so a screen's last-child bar sits at the bottom of a short screen. The offset is `--sticky-action-bar-offset` (tab bar height in the shell below 1024 px, 0 elsewhere).
- The value type of `state` is `ScreenLoadState` (the component class is `ScreenState`). `[appEmptyAction]` is a plain attribute matched by `<ng-content select>`, not a directive. The error region has the `alert` icon (words + icon + colour).
- Jobs home: `CurrentUserService.reload()` keeps its old answer while it runs, so the page tracks its own `reloadingUser` flag to go back to `loading` on Try again (no `auth/` change).
- Tests use `provideLocationMocks()` (`SpyLocation`) for the history service and header; the shell spec uses jsdom's real history. Both call `router.setUpLocationChangeListener()`, which the harness skips.

- Follow-up 2026-11-12, after the developer added `layouts/state_error_360.png`, `state_loading_360.png`, `state_empty_360.png`, with the developer's answers: (1) empty state is centred with optional `emptyIcon` (grey circle) and `emptyTitle` (`<h2>`) above `emptyText`; (2) error is a red-tinted block (alert icon, `errorText` with `role="alert"`, Try again text button) with an optional centred `errorHint` under it; each screen sets its texts, default `DEFAULT_ERROR_TEXT` "Couldn't load. Check your connection." (Jobs placeholder uses the default until Epic 4); (3) the header is a white bar with a bottom border on every screen and the shell page is white (`surface-base`); More and Jobs start 16 px below the bar; Jobs keeps the headline title; (4) active tab: a 56 × 32 px `primary-tint` oval behind the icon on both the tab bar and the rail (the rail's full-item tint removed). `npm run check`: 839 tests, build without warnings.
- Follow-up 2026-11-12 (developer's request): the active tab label keeps weight 400 (only the colour, the icon line and the oval change); every header title has the `title` class and size, the `largeTitle` route data and the `headline` Jobs title are removed (`jobs.routes.ts` is back to its baseline). `npm run check`: 838 tests.
- Follow-up 2026-11-12 (developer's request): the `error` state is now the shared `<app-banner variant="danger" announce="alert">` with Try again as its action, so the text and Try again share one row when there is room (desktop) and wrap under the text on a phone, like every other error banner; its own error styles are removed. `npm run check`: 838 tests.
- Follow-up 2026-11-13 (developer's request): the shell page behind the content is Subtle grey (`surface-subtle`) again, as in DESIGN.md (Colors, Elevation & Depth) and `more_options_360.png`, instead of white; the header bar, nav, sticky action bar and cards stay white. Shell tests: 61 passed.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-12): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V: no gaps, one other finding).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| E1 | Back tapped twice before the popstate lands calls `Location.back()` twice | medium | true: `back()` reads `current()`, which changes only on the next `NavigationEnd`, and popstate is async; a quick double tap from position 1 goes past the shell's first entry and can leave the app (the target user double-taps) | patch |
| E2 | Stored position trusted after the entry before it became a non-shell page | low | no reachable sequence found: sign-out and guard redirects replace the current entry, and a new push after them drops the forward entries; a fix needs a session id or URL in state | reject |
| E3 / B7 | Nav recreated across 1024 px loses focus; no shell test for a live `change` | low | true, design note risk 7; rare (resize or zoom with focus in the nav); the switch itself is tested in `viewport.service.spec.ts`; a refocus mechanism adds code | reject |
| E4 / B1 | Try again removes the focused button, focus falls to `<body>` | medium | true: the `@switch` drops the `error` block on `loading`; keyboard and screen reader users lose their place on every retry | patch |
| E5 | `screenStateOf` calls `isEmpty` with `undefined` on a resolved/local resource without a value | low | only when a resource resolves to `undefined` against its type; no page does that | reject |
| E6 / B11 | `emptyText` defaults to `''`, `appEmptyAction` is not a directive, "one action" not enforced | low | a blank sentence only when a page forgets the text; no page uses `empty` yet; fixes add an API rule | reject |
| E7 | Claim "nothing under `auth/` changed" while `features/auth/sign-up/...spec.ts` changed | false | the claim means `app/auth/` (session code), which is untouched; the sign-up spec change is a selector in a test | reject |
| B2 | Screen readers hear nothing while loading | low | the spec fixes `aria-busy` + hidden skeleton; the content or "Couldn't load" follows; a status region with its own timing is a new behaviour, not a correction | reject |
| B3 | A failed reload replaces content already on screen with "Couldn't load" | low | no page reloads with content on screen yet (Jobs retries only from `error`) | reject |
| B4 | Replace detection ignores the router's same-path replace and keyless popstate | low | same-URL navigations are ignored by the router (`onSameUrlNavigation: 'ignore'`), and every shell entry gets a key; no reachable case shown | reject |
| B5 | Back after a reload makes the browser load the earlier document again | maybe-false | would need a browser check whether traversing to a pre-reload pushState entry reloads; even so the right screen opens, so at most low | reject |
| B6 / V1 | Jobs test "no skeleton when … answer within 300 ms" cannot fail on timing | low | true: it asserts only once the state is `content`; direct test correction | patch |
| B8 | 1024 px in SCSS and TS linked by comments only | low | accepted in design note risk 1; no drift today | reject |
| B9 | `::ng-deep` reaches only the top-level routed component | low | every shell screen renders in the shell's outlet (`ACCOUNT_ROUTES` has no component outlet); future nested outlets only | reject |
| B10 | `margin-block-start: auto` on the bar now duplicates the rule in `_auth-card.scss` | low | same value in a scoped context; no named harm | reject |
| B12 | `.claude/rules/client.md` and CLAUDE.md Project Structure lack the new files | low | true; agent-context files, CLAUDE.md flow step 3 after the task | defer |
| B13 | `waitFor` in `provider-shell.spec.ts` gives up silently after ~1 s | low | true: the test then fails on the URL with an unclear message; direct correction | patch |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests, build pass, no budget warnings.
- `cd src/client && npm audit --audit-level=high` -- expected: no high or critical.

**Manual checks:**
- Docker Compose at 360, 390, 600, 1023, 1024, 1440 px; 200% zoom; large text; keyboard on More and Account; browser Back and header ←; slow network on Jobs for skeleton and Try again.
