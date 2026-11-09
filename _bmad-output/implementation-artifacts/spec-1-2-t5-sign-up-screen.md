---
title: '1.2-T5 Sign-up screen with validation and the server connection'
type: 'feature'
created: '2026-11-05'
status: 'done'
baseline_commit: 'f73a310f0c61924a12c0748e36abf635127ec51b'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story2/design-note-sign-up-screen.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The client has no sign-up screen, so a Provider cannot create an account from their phone, even though `POST /api/auth/sign-up` (1.2-T1) exists.

**Approach:** Build P-01 sign-up as a two-step flow (email, then password) from `layouts/`, adaptive at 360–599, 600–1023 and ≥ 1024 px. It validates on the client, calls the real `ApiClient.signUp`, and maps every server answer to a field or form error. The code lives in a Feature-Based structure (`features/auth/sign-up`, `shared/ui`). The design note is the source of the details.

## Boundaries & Constraints

**Decisions (2026-11-05):** #17 (session) will be merged and pulled later. This task implements all client logic and UI now, calls the real endpoint on main, and stubs only the session: an in-memory holder behind a `SIGN_UP_SESSION` token replaces `AuthService.setSession` until #17 is merged. After success, navigate to `/` (blank on main, #17's HomePage later). Feature-Based structure for new code only; moving `app/api/` and the #17 folders is a separate refactor. No Terms and Privacy links. The link reads "Sign in" and points to `/sign-in`.

**Always:** design tokens via `var()` only; visible labels; 56 px controls; 48 × 48 px targets; errors in words + icon + colour with focus on the first error; the D2 password rule (8–128 characters, a capital letter and a digit), with the hint text saying so; D6: never say an email is registered; typed input kept on every error and on Back; standalone OnPush components with Reactive Forms; English (US) copy.

**Never:** server, API or `openapi.json` changes; hand edits to `api/generated/`; storing tokens, the password or the email in browser storage; new npm dependencies (no CDK, icon or UI library); the shared banner component, the verification banner or page (owned by 1.2-T4; form-level errors use a feature-local danger message); a real session, guard, interceptor, sign-in or home page (1.3-T2).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Valid email | `" frank@x.com "` + Continue | trimmed, kept, go to `/sign-up/password` | N/A |
| Bad email | `frank@` | stays on step 1 | "Enter an email like name@example.com." under field, focus |
| Weak password | `abcdefgh` | no request sent | D2 error under hint, focus |
| Success | valid pair, `201` | one request with `timeZoneId` from `Intl`; button spinner + disabled while sending | response passed to `SIGN_UP_SESSION`, navigate to `/` |
| Email in use | `400 auth.sign_up_failed` | stays on step 2 | generic D6 form message, focused |
| Server field error | `400 validation.failed`, `errors[email]` | back to step 1 | server text under Email |
| Throttled / down | `429`, `500`, status 0 | input kept | form message from `errorToMessage` |
| Deep link | open `/sign-up/password` with no email | redirect to `/sign-up` | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/app.routes.ts` -- empty `routes`; add the lazy `sign-up` route.
- `src/client/src/app/api/generated/api-client.ts` -- `ApiClient.signUp(SignUpRequest): Observable<AccessTokenResponse>`; it throws the problem body (`ApiProblemDetails` with `code`, `errors[]`) or a `SwaggerException`. Do not edit.
- `src/client/src/app/api/error-messages.ts` -- `errorToMessage`, `errorMessageFor`, `ERROR_MESSAGES`; reuse them; update the `auth.email_invalid` and `auth.password_too_weak` texts.
- `src/client/src/styles/_tokens.scss`, `_focus.scss`, `_functions.scss` -- tokens and the `rem()` helper; `src/styles` is on the Sass load path.
- `src/client/src/styles.scss` -- the body is `surface-subtle`; phone and tablet pages set `surface-base`.
- `src/server/ServiceProvider.Application/Auth/PasswordPolicy.cs` -- the D2 rule the client mirrors.
- `origin/task/session-token-client-#17` -- reference only: `AuthService.setSession(AuthSessionResponse)` and `SIGN_IN_ROUTE = 'sign-in'` are what the stub stands in for.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/styles/_breakpoints.scss`, `_fields.scss` -- breakpoint mixins (600, 1024) and field styles -- shared by every form.
- [x] `src/client/src/app/shared/ui/{icon,field-error,sticky-action-bar}/` -- small standalone components -- reused by later screens.
- [x] `src/client/src/app/features/auth/sign-up/sign-up-session.ts` -- `SIGN_UP_SESSION` token with an in-memory default (keeps the response, never in storage) -- swapped for `AuthService` after #17 in one provider line.
- [x] `src/client/src/app/features/auth/sign-up/sign-up-validators.ts`, `sign-up-errors.ts` -- email and D2 validators; problem → field or form error mapping.
- [x] `src/client/src/app/features/auth/sign-up/sign-up-flow.ts` -- route-scoped email state and `submit()`, with the time zone, single flight and success handling.
- [x] `src/client/src/app/features/auth/sign-up/sign-up.routes.ts`, `sign-up-shell/`, `email-step/`, `password-step/` -- the screens from the layouts; step 2 guard.
- [x] `src/client/src/app/app.routes.ts`, `api/error-messages.ts` -- wire the route; align the texts.
- [x] `*.spec.ts` beside each file -- cover the I/O matrix (`ApiClient` mocked), Show/Hide, focus and the disabled button while sending.

**Acceptance Criteria:**
- Given a 360, 768 or 1440 px viewport, when each step renders, then it matches the phone, tablet or desktop layout with no horizontal scroll, also at 200% zoom.
- Given keyboard-only use, when moving through both steps, then every control has a visible focus ring and Enter submits the step.

## Design Notes

The rationale and the alternatives are in the design note (`context`). Two steps are child routes, so the phone's Back keeps the email (UX-DR46). On desktop the button moves into the card; on phone and tablet it is in the sticky bar.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build all pass.

**Manual checks:**
- Run against the Compose API: sign up a new email (`201`, lands on `/`); repeat with the same email (generic message); compare 360, 768 and 1440 px with `layouts/`.
