---
title: '1.3-T4 Handle an expired session'
type: 'feature'
created: '2026-11-10'
status: 'done'
baseline_commit: '93789181b24645cfc7226132e8e40c5b11b0829f'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story3/design-note-expired-session.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Every way of finding an expired session ends on `/sign-in` with no message and no return address, and `SignInService` always goes to `/`. The Provider does not learn why they were signed out and loses their place.

**Approach:** Client only. When the server rejects the refresh token, send the user to `/sign-in?reason=expired&returnUrl=<screen>` (action, page open/reload, other tab). The sign-in page shows "Please sign in again. Your drafts are saved." for `reason=expired`; after sign-in the app returns to a safe `returnUrl`, else `/`. The design note is the source of the details.

## Boundaries & Constraints

**Decisions (2026-11-10):** query parameters carry the screen; a `localStorage` marker tells other tabs "expired" from "signed out"; the message shows only after the server rejects the refresh with `401`; the screen is remembered then and also for a signed-out user who opens a page (a saved link, Back after sign-out), with no message (changed 2026-11-10, see the Spec Change Log; `/` and `/reset-password` are not remembered). The approved banner text stays (BA question on "drafts" is open, not blocking).

**Always:** `toSafeReturnUrl` (new `auth/return-url.ts`) is the only validator: in-app path with one leading `/` (not `//`, no `\`, no control characters), same origin when parsed, ≤ 2000 characters, not `/sign-in` or `/sign-up`; checked when the link is built and again in `SignInService`. Write the marker before the tokens are cleared; tokens are cleared before the redirect (no `guestGuard` loop). `setSession` and `signOut` remove the marker. Existing banner component (info variant), design tokens only, English (US).

**Never:** server, API, `openapi.json` or `api/generated/` changes; new npm dependencies; a message on sign-out; changes to sign-up or `guestGuard`; router state or a service field for the screen; `BroadcastChannel`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Action expires | API call, `401`, refresh rejected (`401` only) | marker set, tokens cleared, `/sign-in?reason=expired&returnUrl=<current URL>` | refresh network/5xx error: no redirect, as today |
| Page open or reload | refresh token stored, access token gone, refresh rejected | same, `returnUrl` = URL being opened | refresh network error: page opens, as today |
| Other tab | token removed, marker present | same redirect with the tab's own URL | marker absent (sign-out): plain `/sign-in` |
| Sign-out | user signs out | plain `/sign-in`, no banner, marker removed | N/A |
| No refresh token | never signed in or signed out, a saved link `/more?x=1` opened | `/sign-in?returnUrl=%2Fmore%3Fx%3D1`, no banner; after sign-in back on `/more?x=1` | `/`, `/reset-password` and unsafe addresses: plain `/sign-in` |
| Sign-in page | `reason=expired` / other value / none | info banner / nothing / nothing | N/A |
| Return | sign-in OK, `returnUrl=/more?x=1` | `navigateByUrl('/more?x=1', { replaceUrl: true })` | N/A |
| Bad return | `//evil.com`, `https://evil.com`, `/\evil.com`, `javascript:`, `/sign-in`, empty, > 2000 chars | land on `/`; link builder omits it | never navigates off-site |

</frozen-after-approval>

## Code Map

- `src/client/src/app/auth/return-url.ts` (+ spec) -- new `toSafeReturnUrl(value: unknown): string | null`.
- `src/client/src/app/auth/token-storage.ts` (+ spec) -- add the marker next to `REFRESH_TOKEN_KEY` (`markSessionEnded`, `isSessionEnded`, `clearSessionEnded`; try/catch like the token); `clear()` stays token-only.
- `src/client/src/app/auth/auth.service.ts` (+ spec) -- `signInUrlTree(screen, reason)` (the 1.3-T4 note there), `redirectToSignIn()` (screen = `router.url`; reason from the marker), `refreshWithStoredToken` rejection branch (marker, then `clear()`), `setSession`/`revokeAndClear` remove the marker, `onStorageChanged` uses marker + `router.url`. The `refreshToken === null` branch writes no marker.
- `src/client/src/app/auth/auth.guard.ts` (+ spec) -- the URL being opened (`router.getCurrentNavigation()?.extractedUrl`, serialized) is read first; rejected refresh → `signInUrlTree` with it and `expired`; no token, or a refresh that found no token (sign-out race) → with it and no reason.
- `src/client/src/app/auth/auth.interceptor.ts` (+ spec) -- already calls `redirectToSignIn()` before the request and after a `401`; only tests change unless the signature needs it.
- `src/client/src/app/features/auth/sign-in/sign-in.service.ts` (+ spec) -- optional `returnUrl` argument, re-checked with `toSafeReturnUrl`; `AFTER_SIGN_IN_PATH` stays the fallback.
- `src/client/src/app/features/auth/sign-in/sign-in-page/sign-in-page.{ts,html}` (+ spec) -- read `reason`/`returnUrl` from `ActivatedRoute.queryParamMap`; info `app-banner` (reuse `.form-message`; no new CSS, the stylesheet is at the 4 kB budget); pass `returnUrl` to the service.
- `src/client/src/app/app.routes.spec.ts` -- end-to-end route tests (expiry keeps order: token cleared before `/sign-in` opens).
- `docs/design/epic1/story3/design-note-expired-session.md` -- fix the duplicated "## 7" heading; record status and actual time at the end.
- Do not touch: `guest.guard.ts`, sign-up, `api/`.

## Tasks & Acceptance

**Execution:**
- [x] `auth/return-url.ts` (+ spec) -- validator and table test from the design note
- [x] `auth/token-storage.ts`, `auth/auth.service.ts` (+ specs) -- marker, reason and screen in `signInUrlTree`/`redirectToSignIn`, other-tab branch
- [x] `auth/auth.guard.ts`, `auth/auth.interceptor.ts` (+ specs) -- pass the screen on a rejected refresh
- [x] `features/auth/sign-in/*` (+ specs) -- banner for `reason=expired`; return to the safe address
- [x] `app.routes.spec.ts` -- expiry, sign-out, bad `returnUrl` through the real routes
- [x] design note -- heading fix, status, time

**Acceptance Criteria:**
- Given any test of a rule above, when the rule is deliberately broken (validator accepts `//evil.com`, marker not removed on sign-out, token cleared after the redirect), then at least one test fails.
- Given the Docker Compose stack, when I expire the session (broken refresh token, `ExpiresAt` in `RefreshTokens`), sign out, use two tabs and open `/sign-in?returnUrl=https://evil.com` and `//evil.com`, then the results match the matrix and bad addresses land on `/more`.

## Implementation Notes

- `toSafeReturnUrl` also rejects `/sign-in/`, `/sign-in;a=b`, `/%73ign-in`, `/more/../sign-in` and control characters U+007F to U+009F (the router reads them as the same page).
- `redirectToSignIn()` decides "expired" from the storage marker; the guard passes `getCurrentNavigation()?.extractedUrl`. `auth.interceptor.ts` needed no code change.
- Deliberate breaks: marker kept on sign-out fails 2 tests; tokens cleared after the redirect fails 20. Removing only the `//` prefix check fails nothing (the same-origin check also rejects it); the table tests fail when the validator accepts it.
- Manual check in Docker Compose passed (design note, section 9); expiry before the request was not exercised in the browser.
- Probe: Angular's router does not throw on a malformed `%` escape in `returnUrl`; it falls back to `/`.
- **After review (2026-11-10, at the author's request), four changes beyond the first implementation:**
  - `isRejectedByServer` now means `401` only (the server answers a bad refresh token with `401 auth.refresh_token_invalid`, `AuthController.RefreshAsync`). Before, any 4xx cleared the tokens and showed the message, so `429`, `408`, `400` or a proxy's `403` signed the user out. This reaches slightly beyond the story: the check was older, but the new message made its wrong answers visible.
  - `toSafeReturnUrl` rejects `(` and `)` in the path (router outlet syntax: `/(popup:x)`, `/more/(x:sign-in)`, `/sign-in(popup:x)`); in the query and fragment they stay allowed.
  - `SignInService` goes to `/` when the navigation to the return address returns `false` or throws, so a stale or odd address never leaves a signed-in user on sign-in.
  - `authGuard` asks the new `AuthService.hasSessionEnded()` after `refresh()` resolves `false`: another tab's sign-out while this tab waits for the refresh lock gives `false` with no marker, and must not show the message.
  - Tests added for each, plus the missing U+007F to U+009F cases. Deliberate breaks (any 4xx again, guard ignoring the marker, no outlet check, control characters narrowed to U+001F, no navigation fallback) each fail 1 to 4 tests. 503 tests pass.
- **A signed-out user's page is remembered too (same day, at the author's request).** `authGuard` reads the URL being opened first and, with no refresh token, opens `/sign-in?returnUrl=<page>` without `reason`, so no message shows; the same when `refresh()` finds no token (sign-out in another tab). `signInUrlTree` leaves out `/` (sign-in goes there anyway), and `toSafeReturnUrl` also refuses `/reset-password` (a page of Story 1.4 that works without a session). Sign-out itself (the Sign out button, the `storage` listener without the marker, `redirectToSignIn()` without the marker) still gives plain `/sign-in`. A signed-out user opening an unknown URL now gets `/sign-in?returnUrl=%2Fno-such-page`; after sign-in `**` sends them home. Deliberate breaks (guard forgets the page, drops it after a sign-out race, shows the message, remembers `/`, accepts `/reset-password`) fail 2 to 4 tests each. 531 tests pass.

## Spec Change Log

- **2026-11-10, after review, at the author's request (human renegotiation of the frozen block).** Trigger: the QA plan for Story 1.3 expects "a page opened from a saved link while signed out → sign in → that page", and the first version gave such a user plain `/sign-in` and then `/`. Amended: Decisions line, the I/O row "No refresh token", and "refresh rejected (4xx)" → "`401` only" (the narrowing made earlier the same day). Known-bad state avoided: a saved link lost after sign-in; a "session expired" message for someone who never had a session. KEEP: the message only for `reason=expired`; sign-out stays plain with no `returnUrl`; the marker logic and the two checks of `returnUrl`.

## Review Triage Log

Pass 1 (2026-11-10): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| B1 | Malformed `%` escape in `returnUrl` makes `navigateByUrl` throw after `setSession` | false | Probe with the real router: `/more/%E0%A4%A`, `/more?x=%E0%A4%A`, `/more#%zz` navigate without throwing (the router falls back to `/`) | reject |
| B2/E1 | A second redirect while already on `/sign-in?...` drops `returnUrl` (`toSafeReturnUrl` rejects `/sign-in`) | low | parallel callers share one refresh and read `router.url` before the first navigation ends, so both build the same link; later requests have no token and never redirect; fix adds a branch | reject |
| B3 | Guard in the no-token branch ignores the marker | false | Design decision (section 3): no token is not expiry; a tab that held a session is covered by its `storage` listener | reject |
| B4 | Marker has no age limit | false | the marker is read only while a session exists, and every session starts with `setSession`, which removes it | reject |
| B5 | "Your drafts are saved." is untrue before autosave | low | approved UX text, recorded decision, open BA question (design note section 7); not a code defect | reject |
| B6/V2 | Design note lists `auth.interceptor.ts` as changed; the diff has no change there | low | interceptor behaviour comes from `redirectToSignIn()`; note section 1 corrected | patch (done) |
| B7 | Signed-in user keeps the banner / `guestGuard` drops `returnUrl` on a direct visit | low | `guestGuard` is "Never" in the frozen scope; rare | reject |
| B8 | `returnUrl` copies the query string into the address bar and Referer | low | only in-app URLs without sensitive data exist today; fix adds an allow-list | reject |
| B9 | Info banner may not be announced | false | `announce="status"` is the banner contract for content present at page load | reject |
| B10 | Test gaps (dot segments, duplicate 2000-char test) | low | `new URL` resolves `%2e%2e` before the `/sign-in` check; duplicate is harmless | reject |
| E2/V1 | Same-tab "expired" reads the shared marker, not the refresh result; blocked storage loses the message | low | with blocked storage no refresh token persists, so the server cannot reject it; quota error on `setItem` alone is not realistic; fix adds state | reject |
| E3 | `SESSIONLESS_PAGES` is hard-coded (`/reset-password` after 1.4) | low | landing on the reset page after sign-in is harmless; Story 1.4 can extend the list | reject |
| E4 | Navigation `false` or rejection after `setSession` has no fallback to `/` | low | same claim as 1.3-T3 triage B1/E2/E3 (rejected); unknown paths fall through `**` to `/` | reject (carried) |
| E5 | Stale marker gives "expired" for a later 401 without a token | false | `retryAfterRefresh` needs an in-memory token, which only exists after `setSession`, and that removes the marker | reject |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass, none skipped.
- `cd src/client && npm audit --omit=dev` -- expected: 0 vulnerabilities.
- `git diff --stat -- src/server src/client/src/app/api` -- expected: empty (`openapi.json` untouched).

**Manual checks:**
- Docker Compose + browser: expiry on reload and on an action (console call), sign-out (no message), two tabs (expiry and sign-out), bad `returnUrl` values; banner shows only for `reason=expired`.
