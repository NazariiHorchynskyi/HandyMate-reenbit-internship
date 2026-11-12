---
title: '1.4-T2 Password recovery screens'
type: 'feature'
created: '2026-11-11'
status: 'done'
baseline_commit: 'e3eaf76c52abc749120a650797aa0665a1dba7f0'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story4/design-note-recovery-screens.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider who forgot the password has no screen for it. `/reset-password` does not exist: "Forgot password?" on Sign in falls through `**`, and the link in the reset email (1.4-T1) opens nothing, although the endpoints and the `AuthService` calls are ready.

**Approach:** One public lazy route `/reset-password` with one page in phases (request, sent, checking, newPassword, invalid, failed), built like Sign in (Signal Forms schema, errors after the first submit, busy button, danger banner). Without a query it asks for the email; with `?userId=…&token=…` it checks the link and asks for a new password. Look (decided 2026-11-11): the canvas look, a grey page with the fields in a white card, on the new reset page only. Details: the Design Note and the canvas boards `ResetRequest-*`, `ResetSent-*`, `ResetNew-*`, `ResetExpired-*`.

## Boundaries & Constraints

**Always:**
- **Route and link:** no guard (a stale refresh token must not hide the link). Link mode is on when the query has `userId` or `token`; other params alone leave request mode. The page reads `route.snapshot.queryParamMap` once (no `toSignal`), then after first render removes the query with `router.navigate([], { replaceUrl: true })`; the same page instance stays. A missing, empty or blank value: no request, phase `invalid`. The token lives only in the page and is never logged, stored or shown. A signed-in user may open the link; success replaces their session (accepted).
- **Forms:** email by the shared rule (trimmed, 256 characters, format); password by `passwordErrors` (D2), one message per unmet rule. Errors show after the first submit, then follow the input; a server field error clears on the next keystroke. The first error takes focus; a banner caused by an action takes focus; after a change of screen focus goes to the new heading (Design Note section 2). One request at a time; the button is busy until the next page is shown; nothing changes after the page is destroyed.
- **Request:** `requestPasswordReset` resolving means phase `sent` for every email (D6); the email is not repeated. `sent`: "Check your email", "If an account exists for that email, we've sent a link.", the 60-minute, one-use and spam line, **Use a different email** (back to an empty request form), primary **Back to sign in**.
- **Link phases:** `checking`: heading and a status line with the spinner. `invalid`: "This link has expired. Request a new one." (danger banner) and primary **Request a new link** (empty request form); the typed password is dropped. `failed`: danger banner (`alert`) and primary **Try again**.
- **Save:** `resetPassword` success stores the session and goes to `/` with `replaceUrl` (busy off in `finally`). Failures: weak-password `400` on `newPassword` under the field; `400` with no known field, `429`, `500`, status 0: danger banner (`errorToMessage`/code text); `auth.reset_link_invalid`: `invalid`.
- **No toast (decided 2026-11-11, Design Note sections 3 and 4, Confirmation, option A):** after a reset the user lands signed in on `/`, as after sign-in. The canvas toast is not built here, and `ProviderShell` and `ToastService` are not changed.
- **Look:** grey page (body background), a white card with border and 16 px radius at every width, heading above it; below 1024 px a back arrow at the top left named "Back to sign in" (flipped `chevron-right`) and the primary button in the sticky bar (full width, outside the bordered card); from 1024 px no arrow, a "Back to sign in" link where the canvas has it, the button inside the card, card at `$auth-card-max-width`. Own styles, no `auth-page` mixin, each stylesheet under the 4 kB warning budget.
- **Password field:** new `<app-password-field>` (`FormValueControl`: `value` as `model()`, `focus()`, read-only/disabled/touched members) with Show/Hide. It has its own inputs for the input id, the error id and an "error shown" flag (set by the page, so errors still wait for the first submit); native attributes on its host do not reach the input. Used by the reset page only.
- **Other:** `<meta name="referrer" content="no-referrer">` in `index.html` (global on purpose: the link's token must not leave in a Referer header; it overrides the nginx `strict-origin-when-cross-origin`). Design tokens via `var()`; visible labels; 56 px controls; 48 × 48 px targets; `autocomplete="new-password"`; English (US).

**Never:** server, API or `openapi.json` changes; hand edits to `api/generated/`; new npm dependencies; a "Confirm password" field, a "Send again" button, or carrying the Sign-in email into the form (Design Note proposals, not decided by the BA); a guard on the route; the token in a log, banner or `history.state`; a toast or any change to `ProviderShell`; any change to Sign in, Sign up or Verify email (code, markup, styles, tests; the stale "until Story 1.4" comment in `sign-in-page.ts` stays, accepted) or to `_auth-page.scss` (the user said: do not touch other pages; moving those pages to the canvas look is the next task, which also deletes `_auth-page.scss`, Design Note section 4).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Request | `" a@x.com "`, `202` | trimmed email sent; phase `sent` | N/A |
| Bad email | `""` or `a@` | no request; "Enter an email like name@example.com." under the field, focus | N/A |
| Request fails | `429`, status 0, `500` | email kept | danger banner, focus |
| Valid link | `?userId&token`, check `true` | query removed, same page; "Set a new password" | N/A |
| Dead link | check `false`, or a value missing or blank | `invalid` | missing value: no request |
| Check fails | `429`, status 0, `500` | `failed` with **Try again** | N/A |
| Weak password | `abc` | no request; one text per unmet rule, focus | N/A |
| Success | valid password, `200` | session stored; `/` replaced | navigation refused: busy off |
| Server rejects | `400 validation.failed` on `newPassword` | text under the field | N/A |
| Server rejects | `400` with no known field | danger banner | N/A |
| Link died meanwhile | `400 auth.reset_link_invalid` | `invalid`, password dropped | N/A |
| Failure | `429`, `500`, status 0 | password kept | danger banner, focus |
| Reload / Back | reload in link mode; Back from `/` after a reset | request form; no token in the address or `history.state` | N/A |
| Double tap | second submit while sending | one request | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/auth/auth.service.ts` -- `requestPasswordReset`, `checkResetLink` (`false` for `auth.reset_link_invalid`, rethrows the rest), `resetPassword` (stores the session). Reuse; no change.
- `src/client/src/app/api/error-messages.ts` -- `errorToMessage`, `errorMessageFor`; the `auth.reset_link_invalid`, `rate_limit.exceeded`, `auth.password_too_weak` texts exist.
- `src/client/src/app/features/auth/sign-in/` -- pattern only: `sign-in-page/*`, `sign-in.service.ts` (single flight, `goToReturnUrlOrHome` fallback, busy until the next page), `sign-in.routes.ts`. `RESET_PASSWORD_PATH` already links "Forgot password?". Do not edit.
- `src/client/src/app/features/auth/sign-up/` -- import `passwordErrors`, `PASSWORD_HINT`, `SIGN_UP_ERROR` from `sign-up-validators.ts`; `sign-up-errors.ts` (`toSignUpError`) is the pattern for `reset-password-errors.ts`; the page's Show/Hide markup is the pattern for the field. Do not edit.
- `src/client/src/app/features/auth/shared/auth-validators.ts` -- `emailErrors`, `normalizeEmail`, `errorMessages`; reuse.
- `src/client/src/app/features/auth/verify-email/verify-email-page/*` -- pattern only (`@switch` phases, `route.snapshot` read, `destroyRef.destroyed`). Do not edit.
- `src/client/src/styles/_fields.scss`, `_breakpoints.scss` -- mixins (`field-*`, `button-primary`, `text-action`, `typography`, `desktop-up`, `page-column`, `$auth-card-max-width`) for the page's own styles. Do not edit `_auth-page.scss` (about 3.95 of the 4 kB budget as one mixin: split field styles into the password-field component).
- `src/client/src/app/shared/ui/{banner,field-error,icon,spinner,sticky-action-bar}/` -- reuse. `Banner.focus()`, `announce="alert"`. The sticky bar is full-bleed below 1024 px, so it sits beside the card.
- `src/client/src/app/app.routes.ts`, `app.routes.spec.ts` -- add the route next to `verify-email`; the test "opens plain P-01 without a message for a user who never signed in" (about line 404) navigates to `/reset-password` and will fail: point it at another unknown URL and add a test for the new route.
- `src/client/src/index.html` -- referrer meta.
- `docs/design/epic1/story4/design-note-recovery-screens.md` -- one note with the plan and the result merged (the author rewrote it on 2026-11-11): files touched and not touched, data flow, alternatives and the chosen option for look, route, styles, Show/Hide field and confirmation (own styles, `<app-password-field>` for the reset page only, no toast), risks, answers to the BA questions, estimate and actual time.
- Canvas texts (data, claude.ai artifact `2k7RmdCTm7sVjqQFmCmvdt`): "Forgot your password?", "Send reset link", "Check your email", "Set a new password", "Save password", "Request a new link", "Use a different email", "Back to sign in".

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/shared/ui/password-field/*` (+ spec) -- Show/Hide password field as a `FormValueControl`; used by the reset page only
- [x] `features/auth/reset-password/reset-password-errors.ts` (+ spec) -- `reset()` error to field text, "link expired" or form message
- [x] `features/auth/reset-password/reset-password.service.ts` (+ spec) -- `request()`, `check()`, `reset()`; one at a time; navigation only on success
- [x] `features/auth/reset-password/reset-password-page/*` (+ spec), `reset-password.routes.ts` -- the phases, own card styles, query read once and removed, title "Reset password"
- [x] `app.routes.ts`, `app.routes.spec.ts`, `index.html` -- route, repointed test, referrer meta
- [x] design note -- answers and status

**Acceptance Criteria:**
- Given 360, 768 or 1440 px, when each phase renders, then it has the canvas heading, texts, 56 px controls, 48 px targets and card width, no horizontal scroll, also at 200% zoom (`checking` and `failed` have no board: same frame).
- Given keyboard-only use, when filling a form, then every control shows the focus ring and Enter submits.
- Given the link is opened, when the query is removed, then the page instance is the same, `router.url` is `/reset-password`, and neither the router state nor `history.state` nor the console holds the token.
- Given the change set, when `git diff` is read, then no file of Sign in, Sign up, Verify email, `ProviderShell` or `_auth-page.scss` is in it.

## Implementation Notes

- Built under `src/client/src/app/`: `shared/ui/password-field/*`, `features/auth/reset-password/*` (errors, service, routes, page), the public route in `app.routes.ts`, the referrer meta, and the design note (plan and result, later merged into one text by the author). `npm run check` passes (657 tests, no warnings); `npm audit --omit=dev`: 0 vulnerabilities. No Sign in, Sign up, Verify email, `ProviderShell` or `_auth-page.scss` file is in the diff.
- Not pinned by the spec, decided in code: focus moves to the new heading on every change of screen; the `checking` heading is "Reset your password" with the status "Checking your link…"; a `busy` answer to the link check shows the `failed` screen with the fallback text and **Try again**; on desktop "Back to sign in" shows on `request` and `invalid` only (as in the canvas).
- `app.routes.spec.ts`: the old "plain P-01" test opens `/` instead of `/reset-password` (an unknown URL would add `returnUrl`); three tests added for the new route (no guard, stale refresh token, signed-in user).
- Page stylesheet about 3.94 kB (under the 4 kB budget).
- Not done: the manual Docker Compose + Mailpit check at 360, 768, 1440 px and the 200% zoom check. The "no token in `history.state`" and "Back after reset" tests use the test harness's mock location, so they do not prove real browser Back. The actual time in the design note is an estimate.

## Spec Change Log

- 2026-11-11 (after the build, at the user's request to match the rewritten Design Note): three frozen lines changed with the user's go-ahead. (1) Always, Forms: focus goes to the new heading after a change of screen (built that way and now in the note, section 2). (2) Always, No toast: points to the note's sections 3 and 4, Confirmation, option A, because the note no longer numbers its choices. (3) Never: names the next task (the canvas look for Sign in, Sign up and Verify email, which also deletes `_auth-page.scss`). Code Map, Implementation Notes and triage row B1 follow the note's new shape (no "section 9"). Known-bad state avoided: a spec that cites choices and a section that no longer exist. KEEP: no toast, no change to other pages, own styles, `<app-password-field>` for the reset page only.

## Review Triage Log

Pass 1 (2026-11-11): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| V1 | `sign-in-page.ts` comment "Story 1.4 adds its route; until then…" is stale | low | true; the file is outside this change by the user's instruction ("do not touch other pages") | defer |
| B1 | Design Note sections 1–5 still describe the dropped plan (global styles, shared field in Sign in/Sign up, toast); only section 9 matches the code | low | true when filed; later fixed at the root: the author rewrote the note on 2026-11-11 (plan and result in one text, no section 9, alternatives and chosen options match the code) | patch (first a line under Status, then replaced by the rewrite) |
| B2 | Show/Hide markup exists three times, no follow-up recorded | low | true; the user's instruction excludes migrating Sign in and Sign up now | defer (same entry as V1) |
| B3 | `.input` in `reset-password-page.scss` re-implements `field-input` by hand and can drift | low | true; the page stylesheet is 3.94 kB of the 4 kB warning budget, and including the mixin risks the warning; the password field already uses the mixin | reject (fix crosses the budget) |
| B4 | A garbled link ends in an endless "Try again" loop | false | `AuthService.checkResetLink` returns `false` for `auth.reset_link_invalid`, which the server answers for a malformed link (T1 spec: malformed link → `auth.reset_link_invalid`); the page then shows `invalid`, not `failed` | reject |
| B5 / E1 | A refused or failed `navigateByUrl('/')` after a successful reset leaves the user on the form, signed in | low | true only with a cancelled navigation or a failed lazy chunk right after success; sign-in has the same pattern and the same finding was rejected in 1.3-T3; the fix adds branches | reject |
| B6 | A signed-in user opening a reset link for another account is switched to it | low | recorded in the frozen Boundaries as accepted ("success replaces their session"), tested by the signed-in route test | reject |
| B7 | Desktop has no "Back to sign in" on `checking`, `failed`, `newPassword` | low | the canvas has the link on request and expired only; spec: "where the canvas has it"; the browser Back and the sign-in route stay available | reject |
| B8 | `invalid` repeats "This link has expired" in heading and banner | false | matches the canvas board `ResetExpired-*` | reject |
| B9a | Test "reload and Back…" never reloads or goes Back | low | true: it only proves a query-less visit shows the request form; the name overstates | patch (renamed) |
| B9b | No test for the `busy` branch of `checkLink` or for destroy mid-request | low | true; both are guard branches with no named wrong outcome (V reviewer declined to file) | reject |
| B9c | A raw `+` in the token is read as a space | false | `ClientLinkBuilder` builds the link with `QueryHelpers.AddQueryString`, which escapes `+` (comment at line 29) | reject |
| B9d | Router spec lost the "unknown URL falls through" scenario | false | `app.routes.spec.ts` still has the `/no-such-page` test (about line 398) | reject |
| B10 / E2 | The query clean-up `navigate` discards its promise; a cancelled navigation leaves the token in the address | low | the route has no guard or resolver that could cancel it; the fix adds branches | reject |
| B11 | Referrer protection is a meta tag, not a header; token sits in the first history entry until clean-up | low | the meta is the Design Note's choice and works in all target browsers; a header change is infrastructure outside this task | reject |
| B12 | Password field: asterisk placeholder, no `name`, no hidden username, no `aria-pressed` | low | the placeholder is the one used on Sign in and Sign up; the Show/Hide label already changes with the state, so `aria-pressed` would double it | reject |
| B13 | Document title does not change per phase | low | fix needs a title service in every phase | reject |
| B14 | "60 minutes" is a literal in the `sent` text | low | the server lifespan is a constant (T1: 60-minute constant lifespan), and the text is the canvas text | reject |
| B15 | Design Note status says "implemented" while the Compose check is open; estimate is not measured; stray blank first line | false | the note's risk 6 says the Docker Compose + Mailpit check is still to do; the actual time says it is the agent's run, not the author's review; the blank first line was in the file before this change | reject |
| E3 | A second link opened in-app on `/reset-password` is ignored (page reused) | low | an email link opens as a full page load; nothing in the app navigates to `/reset-password?…` | reject |
| E4 | `busy` answer from `request()` or `reset()` gives a dead button | false | the submit button is disabled and the field read-only while the service is busy, so the page cannot call it twice | reject |
| E5 | Leaving through the back arrow during `reset()` still ends on `/` | low | the user is signed in by then and `guestGuard` sends them to `/` anyway; same finding rejected for sign-in (E5, 1.3-T3) | reject |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass, none skipped.
- `cd src/client && npm audit --omit=dev` -- expected: 0 vulnerabilities.

**Manual checks:**
- Docker Compose + Mailpit at 360, 768 and 1440 px: Forgot password? → email → link → new password → signed in on `/`; reuse the link → "This link has expired."; weak password; reload in link mode shows the request form; Back after the reset shows the request form with no token in the address.
