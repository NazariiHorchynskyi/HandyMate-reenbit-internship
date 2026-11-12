---
title: '1.6-T2 More → Account with the Sign out button'
type: 'feature'
created: '2026-11-12'
status: 'done'
baseline_commit: '21584eb7e41d575732e9e7e8ca09f71af22e39aa'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story6/design-note-more-account-sign-out.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** P-26 Account does not exist: the Sign out button still sits on the More screen (1.3-T6 placeholder), More has no rows, and the shell has no header, so inner screens have no title bar and no Back.

**Approach:** Add a screen header to the signed-in shell (route title as `<h1>`, ← Back one level up below a tab), an Account row in a "Settings" card on More (as `layouts/more_options_360.png`), and the Account screen at `/more/account` with a red outlined Sign out button (as `layouts/account_360.png`). Sign-out logic is `AuthService.signOut()` from 1.3-T6, unchanged. Details: the approved design note.

## Boundaries & Constraints

**Always:**
- **Header:** one `<app-screen-header>` in the shell, first in `<main>` (before banners and toasts). Title = resolved `title` of the deepest active route, updated on every `NavigationEnd`; it is the only `<h1>` on the screen (More drops its own). Back is shown only when the deepest route is below a tab (URL segments after the tab route's segments); it is an `<a>` with `aria-label="Back"` and a `chevron-left` icon, 48 × 48 px target, whose `routerLink` is the current URL minus the last route's segments (`/more/account` → `/more`). Look: tab level — title on the page background, `typography('title')`; below a tab — white bar (`surface-base`) with a 1 px `border-default` bottom border, Back then title. No bell, nothing on the right.
- **Shell background:** `<main>` uses the grey page (`surface-subtle`, as both mockups), not white.
- **More:** `MORE_SECTIONS` = one section, heading "Settings", one row `{ label: 'Account', path: '/more/account' }`. The rows sit in a card (`surface-base`, 1 px `border-default`, `rounded-lg`), each row the whole link: label left, `chevron-right` right, `row-min-height`, inline padding `margin-mobile`, a divider between rows only. No `overflow: hidden` on the card (it would clip the focus ring); the first/last row carry the card's corner radius. Keep the `@empty` sentence and the `sections` input. The Sign out button, `signingOut`, `AuthService`, `Spinner` leave `MorePage`.
- **Account:** own feature `features/account/` (`account.routes.ts` with `AccountPage`), loaded by `more.routes.ts` as `{ path: 'account', title: 'Account', loadChildren }`. The page shows only the Sign out button: full width of the page column, new `button-danger` mixin in `_fields.scss` (white, 2 px `danger` border, `danger` text, `control-height`, `rounded-md`, `danger-tint` background while pressed, `cursor: progress` while disabled). While signing out: `disabled`, `aria-busy="true"`, spinner; a second tap does nothing; `signOut()` called once; `signingOut` back to `false` in `finally`.
- **Sign out:** as 1.3-T6: this device only, at most 5 s, `/sign-in` with no `reason` (no "session expired" banner), `replaceUrl`, other tabs follow via `storage`.
- Design tokens via `var()`; each component stylesheet under the 4 kB warning budget; English (US).

**Never:** server, API, `openapi.json` or `api/generated/` changes; changes to `AuthService`, guards, interceptor; the Notifications bell; Email or Change password on Account (Story 1.9); Company profile or Tax rows (1.7, 1.8); icons in More rows; a confirm dialog before sign-out; new npm dependencies; `location.back()` for Back.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| More | signed in, `/more` | header `<h1>` "More", no Back; "Settings" card with Account row → `/more/account`; no Sign out button | N/A |
| Account | tap Account | URL `/more/account`, browser title and header "Account", Back → `/more`, More tab active | N/A |
| Sign out | tap Sign out, server `204` | button disabled + busy, one `signOut()`; `/sign-in`, no expired banner | N/A |
| Slow / failing server | no answer 5 s, or `500` / status 0 | signed out on this device anyway (1.3-T6) | button busy until then |
| Double tap | second tap while busy | no second call | N/A |
| No session | open `/more/account` | `/sign-in?returnUrl=%2Fmore%2Faccount`, no message | N/A |
| Back after sign-out | browser Back | guard → P-01; Account never shown | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/layout/provider-shell/provider-shell.ts`, `.scss`, `.spec.ts` -- template `<app-main-nav>` then `<main class="content">` (banner outlet, toast outlet, router outlet); add the header first in `<main>`; `.content` background → `surface-subtle`. Existing tests: `/` → `/more`, nav first in DOM, toast outlet after banner outlet (keep true).
- `src/client/src/app/layout/provider-shell/provider-routes.ts` -- `ProviderRoute.data.tab` marks the tab route; use `routeConfig?.data?.['tab']` to find the tab level in the snapshot chain.
- `src/client/src/app/layout/provider-shell/main-nav/main-nav.ts` -- pattern for a small OnPush shell component with `routerLink`; `routerLinkActive` is non-exact, so More stays active on `/more/account` (no change).
- `src/client/src/app/features/more/more-page/*`, `more.routes.ts` -- current page (h1, bordered list, Sign out button) and route `{ path: '', title: 'More', component: MorePage }`. The spec has a "Sign out" describe block to move to the Account spec and an "empty list" test to repoint at the `sections` input.
- `src/client/src/app/auth/auth.service.ts` -- `signOut()`; reuse only.
- `src/client/src/app/features/auth/sign-in/sign-in-page/sign-in-page.html` -- the expired message is `app-banner.form-message[variant=info]` "Please sign in again. Your drafts are saved."; assert its absence.
- `src/client/src/app/shared/ui/icon/icon.ts` -- add `chevron-left` (`M15 6l-6 6 6 6`) to `IconName` and the switch.
- `src/client/src/app/shared/ui/spinner/spinner.ts` -- uses `currentcolor`, so it turns red inside the danger button.
- `src/client/src/styles/_fields.scss` (`button-primary`, `text-action`, `typography`), `_breakpoints.scss` (`page-column`, `desktop-up`), `_focus.scss` (global two-tone ring, follows `border-radius`), `_tokens.scss` (`rounded` sm 6 / md 10 / lg 16; `row-min-height` 64, `control-height` 56, `tap-target` 48).
- `src/client/src/app/app.routes.spec.ts` -- harness and `signIn()` patterns; guard tests on `/more`.
- `src/client/src/app/layout/provider-shell/provider-shell.spec.ts` -- `HttpTestingController` setup with `API_BASE_URL`, `WEB_LOCKS: null`, `answerMe`, `settle()`; reuse for the sign-out integration test (`POST {API}/api/auth/sign-out` → 204).

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/shared/ui/icon/icon.ts` (+ spec) -- add `chevron-left`
- [x] `src/client/src/styles/_fields.scss` -- add `button-danger` mixin
- [x] `src/client/src/app/layout/provider-shell/screen-header/*` (+ spec) -- header: title from route, Back link one level up, two looks
- [x] `src/client/src/app/layout/provider-shell/provider-shell.ts`, `.scss` (+ spec) -- render header first in `<main>`, grey background
- [x] `src/client/src/app/features/account/account.routes.ts`, `account-page/*` (+ spec) -- Account page with the busy Sign out button
- [x] `src/client/src/app/features/more/more.routes.ts`, `more-page/*` (+ spec) -- Account row, card look, no h1, no Sign out
- [x] `docs/design/epic1/story6/design-note-more-account-sign-out.md` -- nothing unless the code differs from the note
- [x] Tests for every I/O row: More row → `/more/account`; header title/Back on both screens and one `<h1>`; busy button and single call (mocked `AuthService`); real `AuthService` sign-out → `/sign-in` with no expired banner; `/more/account` without a session → `/sign-in?returnUrl=%2Fmore%2Faccount`

**Acceptance Criteria:**
- Given 360, 600 and 1024 px, when More and Account render, then they match the two mockups (minus the bell and the 1.7/1.8/1.9 content), with no horizontal scroll.
- Given keyboard-only use, when tabbing through More and Account, then the row, Back and Sign out show the focus ring and work with Enter.
- Given the change set, when `git diff` is read, then no file under `auth/`, `api/` or `src/server/` is in it.

## Implementation Notes

- Built under `src/client/src/`: `layout/provider-shell/screen-header/*` (title via `TitleStrategy.buildTitle`, Back from the route segments minus the last route that has any; the tab level found by the route's own `routeConfig.data.tab`), the header first in the shell's `<main>` with the grey background, `features/account/*` (Sign out with busy state), the Account row and card look on More, `chevron-left`, `button-danger`. `npm run check`: 685 tests, build without budget warnings. No file under `auth/`, `api/` or `src/server/` changed.
- `npm run api:generate` only changed line endings in `api-client.ts`; restored.
- The 5-second timeout and status 0 of the "Slow / failing server" row are covered by the existing `AuthService` tests (`auth.service.spec.ts`: "stops waiting for the server after the timeout…", the network-error cases); the Account spec adds the 500 case end to end.
- Not done: the manual Docker Compose check at 360, 600, 1024 px, two tabs, keyboard only, browser Back after sign-out.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-12): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V: no gaps).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| B1 | `more.routes.ts` lazy-loads `features/account`, against `.claude/rules/client.md` ("only `app.routes.ts` and `provider-routes.ts` reference a feature") | low | true; the frozen Boundaries require the route in `more.routes.ts`, so the fix is either the rule text or a renegotiated route; for the user to decide | defer |
| B2 | Project Structure in `CLAUDE.md` and `client.md` lacks `features/account/` and `screen-header/` | low | true; CLAUDE.md flow step 3 runs after the task | defer (flow step 3) |
| B3 | Design note says Back uses `'..'`; the code builds the URL from route segments | low | true; same result for every current route, but the note describes another mechanism | patch |
| B4 / E2 | No route `title` gives an empty `<h1>` | low | every current shell route has a title; a guard or route-walking test adds code for a future mistake | reject |
| B5 | "Second tap" test is blocked by `disabled`, not by the component guard | low | the behaviour the matrix asks for (no second call) is what the test checks; the guard is redundant with `disabled` | reject |
| B6 | Shell test reads the first nav link as the More tab | low | true; breaks when Jobs (order 1) arrives; direct selector fix | patch |
| B7 | Timeout and status 0 rows not tested in the Account spec | false | `auth.service.spec.ts` covers the timeout ("stops waiting for the server after the timeout…") and network errors; the page only delegates | reject |
| B8 | `button-danger` repeats most of `button-primary` | low | a refactor of the shared mixin, not a direct correction; no drift yet | reject |
| B9 | Desktop side padding repeated in three stylesheets | low | pattern existed in `more-page.scss` before; refactor | reject |
| B10 | DESIGN.md still limits `button-danger` to dialogs | low | open BA question in the design note (section 7), not this build's change | reject |
| B11 | Back's name should be "Back to More" | low | the design note fixes the name "Back" | reject |
| B12 | Row link and Back have no pressed state | low | true; Story 1.6: every control changes colour while tapped | patch |
| B13 | Focus does not move to the new `<h1>` on navigation | medium | pre-existing app-wide (risk 9 of the design note) | defer |
| B14 | Inner header is not sticky | low | not in the mockups or the spec; Story 1.9 can decide | reject |
| E1 | `signOut()` rejection (chunk load failure) is unhandled | low | the same code moved from `MorePage`; `revokeAndClear` already catches server errors; only a failed lazy chunk reaches it | reject |
| E3 | Parent URL with no empty-path route would hit `**` | low | no such route exists; future routes | reject |
| E4 | Back drops matrix/query params of the parent | low | no current route has them | reject |
| E5 | A section with empty `rows` renders an empty card | low | `MORE_SECTIONS` has no empty section | reject |

## Verification

**Commands:**
- `cd src/client && npm run api:generate` -- expected: no change in `src/app/api/generated`.
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass with no budget warnings.
- `cd src/client && npm audit --audit-level=high` -- expected: no high or critical vulnerabilities.

**Manual checks:**
- Docker Compose at 360, 600, 1024 px: More → Account → Sign out; Back after signing out; two tabs, the other is signed out; keyboard only with visible focus.
