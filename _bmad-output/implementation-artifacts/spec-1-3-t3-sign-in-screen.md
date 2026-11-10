---
title: '1.3-T3 Sign-in screen with validation'
type: 'feature'
created: '2026-11-10'
status: 'done'
baseline_commit: '77178c8788cfebc9532d5644f5c9d12b7127f767'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story3/design-note-sign-in-screen.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/sign-in` (P-01) is a placeholder, so a Provider cannot sign in from the app although `POST /api/auth/sign-in`, `AuthService` and the guard exist (1.3-T2).

**Approach:** Build the sign-in screen from `layouts/sign_in_*.png` as a feature next to sign-up, with the same form pattern (Signal Forms schema, errors after the first submit, focus on the first error, busy button, danger banner for form errors). Add `guestGuard` so a user with a stored session is sent from `/sign-in` and `/sign-up` to `/`. The design note is the source of the details.

## Boundaries & Constraints

**Decisions (2026-11-10):** branch rebased onto `origin/feature/1.3-sign-in` (77178c8). `guestGuard` is in scope (1.3-T7 follow-up). "That email and password don't match." is a form message, never a field error (D6). The password is only checked for "not empty" on the client; no D2 rules. Typed email and password are kept on every error. Wording is "Sign in", not the layouts' "Log in": title and button "Sign in", route title "Sign in", lead "Welcome back. Sign in to see your jobs, estimates and invoices.", footer "New here? Create an account". "Forgot password?" links to `/reset-password` (one exported constant) now; until Story 1.4 adds the route, a click falls through `**` back to `/sign-in` (accepted). Empty password text: "Password is required.".

**Always:** design tokens via `var()` only; visible labels; 56 px controls; 48 × 48 px targets; standalone OnPush components, Signal Forms; `autocomplete="email"` and `"current-password"`; one request at a time, button busy until `/` is shown; `setSession` before `navigateByUrl('/', { replaceUrl: true })`; one `AFTER_SIGN_IN_PATH` constant for 1.3-T4 to replace; English (US) copy.

**Never:** server, API or `openapi.json` changes; hand edits to `api/generated/`; new npm dependencies; a shared password-field component (Story 1.4); the session-expired message or return URL (1.3-T4); the blocked-account message (FR-63); changes to `verify-email` styles.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Success | `" frank@x.com "` + valid password, `200` | trimmed email sent; `setSession(response)`; `/` with `replaceUrl` | N/A |
| Bad email | `frank@` | no request | "Enter an email like name@example.com." under Email, focus |
| Empty password | valid email, `""` | no request | "Password is required." under Password, focus |
| Short password | `abc` | request is sent (no D2 check) | server decides |
| Wrong credentials | `401 auth.invalid_credentials` | input kept, no session | danger banner "That email and password don't match.", focused |
| Throttled / failed | `400`, `429`, `500`, status 0 | input kept, no session | danger banner from `errorToMessage` / `errorMessageFor`, focused |
| Double tap | second submit while sending | no second request | N/A |
| Signed in | refresh token stored, open `/sign-in` or `/sign-up` | redirected to `/` | rejected refresh → `/sign-in` opens, no loop |

</frozen-after-approval>

## Code Map

- `src/client/src/app/sign-in/sign-in-page.ts` -- placeholder; delete.
- `src/client/src/app/app.routes.ts` -- `/sign-in` → lazy `features/auth/sign-in/sign-in.routes.ts`; `canMatch: [guestGuard]` on `/sign-in` and `/sign-up`.
- `src/client/src/app/app.routes.spec.ts` -- route tests (headings "Sign in"/"Jobs", refresh with `HttpTestingController`); extend for `guestGuard`.
- `src/client/src/app/auth/auth.service.ts` -- reuse `setSession`, `hasRefreshToken`, `SIGN_IN_PATH`; `refresh()` returning `false` already calls `clear()`, so the guest guard cannot loop. Only the "placeholder" comment on `SIGN_IN_ROUTE` changes.
- `src/client/src/app/auth/auth.guard.ts` (+ spec) -- pattern for `guest.guard.ts`.
- `src/client/src/app/auth/auth.interceptor.ts` -- already passes `/api/auth/sign-in` through; no change.
- `src/client/src/app/api/generated/api-client.ts` -- `AuthClient.signIn(SignInRequest): Observable<AuthSessionResponse>`; throws `ApiProblemDetails` or `SwaggerException`.
- `src/client/src/app/api/error-messages.ts` -- `errorMessageFor`, `errorToMessage`; `auth.invalid_credentials` text already correct.
- `src/client/src/app/features/auth/sign-up/` -- the pattern to follow (`sign-up.service.ts`, `sign-up-errors.ts`, `sign-up-validators.ts`, `sign-up-page/*` and their specs). `sign-up.service.ts` has its own `SIGN_IN_PATH` copy: replace with the one from `auth.service.ts`.
- `src/client/src/app/shared/ui/{banner,field-error,icon,spinner,sticky-action-bar}/` -- reuse as is.
- `src/client/src/styles/_breakpoints.scss`, `_fields.scss` -- mixins (`tablet-up`, `desktop-up`, `page-column`, `field-*`, `button-primary`, `text-action`) and `$auth-card-max-width`.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/features/auth/shared/auth-validators.ts` (+ spec) -- move `EMAIL_MAX_LENGTH`, `normalizeEmail`, `isValidEmail`, `emailErrors`, `errorMessages` and their tests from sign-up; sign-up imports them -- one email rule for both screens.
- [x] `src/client/src/styles/_auth-page.scss` -- move the page, content, card (desktop), password/toggle, form-message and footer-line styles out of `sign-up-page.scss` as mixins/placeholders; sign-up uses them with no visual change.
- [x] `src/client/src/app/features/auth/sign-in/sign-in-validators.ts` (+ spec) -- `signInSchema`: shared email rule + password required.
- [x] `src/client/src/app/features/auth/sign-in/sign-in-errors.ts` (+ spec) -- any thrown value → one form message. *(Folded into `sign-in.service.ts`, see Implementation Notes.)*
- [x] `src/client/src/app/features/auth/sign-in/sign-in.service.ts` (+ spec) -- request, single flight, `setSession`, navigation.
- [x] `src/client/src/app/features/auth/sign-in/sign-in-page/*` (+ spec), `sign-in.routes.ts` -- the screen per the layouts, status text "Signing you in…", links "Forgot password?" → `/reset-password` and "Create an account" → `/sign-up`.
- [x] `src/client/src/app/auth/guest.guard.ts` (+ spec), `app.routes.ts`, `app.routes.spec.ts` -- the guard and wiring; delete `app/sign-in/`.
- [x] `docs/design/epic1/story3/design-note-sign-in-screen.md` -- record the answers, the rebase, status.

**Acceptance Criteria:**
- Given a 390, 768 or 1440 px viewport, when `/sign-in` renders, then it matches the phone, tablet or desktop layout (except "Sign in" for "Log in") with no horizontal scroll, also at 200% zoom.
- Given keyboard-only use, when filling the form, then every control has a visible focus ring and Enter submits.
- Given the sign-up screen after the moves, when its tests and a visual check run, then nothing has changed.

## Implementation Notes

- **No `sign-in-errors.ts`.** `errorToMessage` (`api/error-messages.ts`) already maps every sign-in answer: a problem body → the text of its code, status 0 → the network text, anything else → the fallback. A separate file would be a one-line wrapper, so `SignInService` calls `errorToMessage` and `sign-in.service.spec.ts` tests each row (401, 400, 429, 500, status 0, 502 without a body).
- **Shared styles:** `styles/_auth-page.scss` is one `auth-page` mixin (all the rules sign-up had). Sign-up's footer class `.sign-in` was renamed `.switch` (shared by both pages). The compiled sign-up CSS was compared with the baseline: identical except for that class name.
- **Shared validators:** `features/auth/shared/auth-validators.ts` holds the email rule, `EMAIL_INVALID_ERROR` and `errorMessages`; the email and `errorMessages` tests moved with them. `sign-up.service.ts` no longer exports its own `SIGN_IN_PATH`; the sign-up page imports the one from `auth.service.ts`.
- **Constants:** `AFTER_SIGN_IN_PATH = '/'` (`sign-in.service.ts`, for 1.3-T4), `RESET_PASSWORD_PATH = '/reset-password'` and `SIGN_UP_PATH` (`sign-in-page.ts`), `SIGNED_IN_HOME_PATH = '/'` (`guest.guard.ts`).
- **Layout:** measured from the phone layout, the gap above "New here?" is 24 px (`--spacing-5`, the shared default), so no override. "Forgot password?" sits in a `.hint` paragraph (8 px under the field) and is pulled left by the link's 4 px padding so its text lines up with the labels.
- **Style budget:** the shared `auth-page` styles take about 3.95 kB of the 4 kB per-component warning budget. The sign-in page's one extra rule uses `margin-left` instead of `margin-inline-start` (English US only) to stay under it. Any further sign-in or sign-up style rule will cross the warning; the next screen (reset password, 1.4) should move the shared layout out of the per-component styles or raise the budget.
- **Deliberate breaks:** `setSession` after the navigation start → 1 test fails; `guestGuard` always letting through → 4 tests fail (guard spec and three route tests). Removing the `setSession` call fails the build (`auth` unused).
- **Screenshots** (headless Edge, dev server, no API): 390 px (inside a 390 px iframe: headless Edge cannot make a window that narrow), 768, 1440 px and 200% zoom (195 px). They match the layouts except "Sign in" for "Log in"; no horizontal scroll.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-10): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| V1 | Sign-out never tested through the real routes; `guestGuard` now needs the token cleared before `/sign-in` opens | medium | `auth.service.spec` mocks `navigateByUrl` and checks only the end state; `app.routes.spec` has no sign-out; a revoke → navigate → clear order would leave the user on Jobs with all tests green | patch (route test) |
| B11b | No test runs sign-out then opens `/sign-in` (guard JSDoc claim) | medium | same root cause as V1 | patch (with V1) |
| B11a | Offline refresh while opening `/sign-in` is untested | low | `guestGuard` → `/` → `authGuard` catches the network error and opens Jobs; no loop, but nothing pins it; fix is one test | patch |
| B12 | Page tests miss the trimmed value in the field, focus on a second failure, the destroyed early return | low | the request is checked trimmed, not the field; second-failure test checks only the banner is gone; destroyed path needs harness work | patch (first two), reject (destroyed: low, fix is more than a direct addition) |
| B3 | Design note says only ~20 lines are copied; the service and page logic are copied from sign-up too | low | `SignInService` mirrors `SignUpService`; `prepare`/`focusFirstError`/`submitted` mirror the sign-up page; Story 1.4 would copy a third time | patch (record in design note risk 5) |
| B8 | Error tables miss the no-body answer (and a timeout row) | low | `sign-in.service.spec` tests 502 → fallback; design note section 2 has no such row; the spec matrix is frozen | patch (design note row); reject the spec part (edits this build's spec) |
| B10 | "Forgot password?" round trip loses the typed email and will meet 1.3-T4's message/return URL | low | `**` → `/` → `authGuard` → new `SignInPage`; `signInUrlTree()` is the 1.3-T4 extension point | patch (record in design note risk 2) |
| B2/E1 | Sign-in request has no timeout; a hung connection keeps the form busy | medium | `firstValueFrom(authClient.signIn(...))` has no `timeout`; the same holds for sign-up, verify-email and every request except sign-out, so the root cause is the missing app-wide timeout policy | defer |
| B5 | `margin-left` budget workaround; ~50 bytes headroom | low | `auth-page` mixin ≈ 3.95 kB of the 4 kB warning budget, copied per component; the fix is a style-architecture or budget decision, recorded as design note risk 8 for Story 1.4 | defer |
| B1/E2/E3 | Navigation `false` or rejected after `setSession`: success returned, or unhandled rejection | low | needs a cancelled navigation or a failed lazy chunk right after sign-in; the session is stored and a reload goes to Jobs; same pattern as `SignUpService`; fix adds branches | reject |
| E4 | Storage blocked: `setSession` keeps no refresh token and the guard returns to P-01 silently | low | already accepted as 1.3-T6 risk 5 (also for sign-up, 1.3-T7 risk 1) | reject |
| E5 | Clicking a link while the request is in flight still signs in and navigates to `/` | low | the user submitted valid credentials, so ending signed in is acceptable; fix needs cancellation plumbing | reject |
| E6 | Another tab signs in while this tab shows `/sign-in`; signing in here starts a second family | low | rare; the older token stays valid until it expires; fix adds a storage-event branch | reject |
| B4 | Path constants scattered; three `'/'` constants | low | `AFTER_SIGN_IN_PATH` is documented as the 1.3-T4 seam; `AFTER_SIGN_UP_PATH` predates this story; a route rename is caught by the page tests only through literals; fix is a refactor | reject |
| B6 | Focus ring, real Enter key, Compose and password-manager checks lack evidence | low | focus ring is the global `:focus-visible` rule in `_focus.scss`; jsdom has no implicit submission, so the submit event is the closest test; Compose and password-manager checks are manual and reported as pending | reject (reported to the user) |
| B7 | Task list marks `sign-in-errors.ts` done | false | the line says it was folded into the service and points to the Implementation Notes | reject (edits this build's spec) |
| B9 | Design note has no actual time | low | earlier notes record it after the checks and PR; not known yet | reject |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass, none skipped.
- `cd src/client && npm audit --omit=dev` -- expected: 0 vulnerabilities.

**Manual checks:**
- Docker Compose + browser: sign up → Sign out → sign in → "Jobs"; wrong password → banner, input kept; reload → still signed in; `/sign-in` while signed in → "Jobs"; compare 390/768/1440 px with `layouts/`.
