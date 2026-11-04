# Design Note: 1.2-T5. Sign-up screen with validation and the server connection

Story: [Create the sign-up screen with validation and the server connection](https://github.com/Reenbit/camp-2026-mmartsinko/issues/14) (Story 1.2 "Sign up with email and password", P-01)
Author: Nazarii Horchynskyi   Date: 2026-11-05
Status: decisions recorded (section 7), ready for development.
Layouts: `layouts/multiple_step_sign_up_step_1*.png`, `layouts/multiple_step_sign_up_step_2*.png` (phone, tablet, desktop, error states).

## 1. What this touches

Client only. No server, API or `openapi.json` changes. The sign-up endpoint (1.2-T1) is used as it is.

The client gets a Feature-Based structure. Each feature owns its pages, state and routes; code shared by many features lives in `shared/`; app-wide singletons (API client, session) live in `core/`:

```
src/app/
  core/                      app-wide singletons; existing app/api moves here in a separate refactor (section 7)
  shared/
    formatting/              exists (1.1)
    ui/
      icon/                  inline SVG icons: back, eye, eye-off, alert
      field-error/           error line under a field: icon + words, has an id for aria-describedby
      spinner/               spinner of a working button (still with reduced motion)
      sticky-action-bar/     bottom bar for the primary button (UX-DR9); static inside the card on desktop
  features/
    auth/
      sign-up/
        sign-up.routes.ts    /sign-up (email step), /sign-up/password (password step)
        sign-up-flow.ts      route-scoped state: email, submit(), server errors
        sign-up-session.ts   SIGN_UP_SESSION token, in-memory stub until #17 is merged
        sign-up-errors.ts    maps ApiProblemDetails to field and form errors
        sign-up-validators.ts email and password rules (mirror of the server rules)
        sign-up-shell/       Back, "Step n of 2", progress bar, layout per width
        email-step/          "What's your email?"
        password-step/       "Create a password"
        form-message/        feature-local danger message for server answers (until the 1.2-T4 banner)
        _sign-up-step.scss   layout and text shared by both steps
src/styles/
  _breakpoints.scss          600 px and 1024 px mixins (custom properties cannot be used in media queries)
  _fields.scss               label, input and error styles from DESIGN.md components.input
```

Other changes: `app.routes.ts` lazy-loads `features/auth/sign-up/sign-up.routes.ts`. In `api/error-messages.ts` the `auth.email_invalid` and `auth.password_too_weak` texts are changed to match the screen texts. Forms use Angular Reactive Forms (`@angular/forms`, already a dependency).

Not in scope: the shared banner component, the unverified-email banner and the verification page (all owned by 1.2-T4); sign-in, the real session, the guard and the interceptor (1.3-T2, branch `task/session-token-client-#17`); onboarding P-02 (Story 1.5); Terms and Privacy links (added when legal sends the texts); moving `app/api/` into `core/` (separate refactor).

## 2. Data flow

1. `/sign-up`, step 1: the user types an email and taps **Continue** (or presses Enter). The client trims it and checks the format and the 256-character limit. If it is invalid, "Enter an email like name@example.com." appears under the field and focus moves to the field. If it is valid, the email is kept in `SignUpFlow` and the app navigates to `/sign-up/password`.
2. `/sign-up/password`, step 2: "For {email} · Change" (Change goes back to step 1 with the email filled in). The user types a password; **Show/Hide** switches the input type. A hint under the field lists the rule. **Create account** checks the D2 rule on the client (at least 8 characters, a capital letter and a digit, max 128). If it is invalid, the error appears under the hint and focus moves to the field.
3. If it is valid, the button shows a spinner and stays disabled, and the client calls `AuthClient.signUp({ email, password, timeZoneId })` (the generated client). `timeZoneId` comes from `Intl.DateTimeFormat().resolvedOptions().timeZone`.
4. `201`: the client passes the response to `SIGN_UP_SESSION` and navigates to `/`. Until #17 is merged, `SIGN_UP_SESSION` is an in-memory stub (nothing goes to storage) and `/` is blank. After the merge, the token is provided by `AuthService.setSession` and `/` is the home page. The password is dropped from memory.
5. Errors are mapped by `sign-up-errors.ts`, and the typed input is always kept:

| Server answer | What the user sees |
|---|---|
| `400 validation.failed`, `errors[].field = email` | back to step 1, the server text under Email, focus on it |
| `400 validation.failed`, `errors[].field = password` | text under Password, focus on it |
| `400 validation.failed`, no field list | form message: "Some fields are not filled in correctly…" |
| `400 auth.sign_up_failed` (email in use, D6) | form message on step 2 above the button: "We couldn't create an account. If this is your email, sign in or reset your password." Never "already registered". |
| `429 rate_limit.exceeded` | form message: "Too many attempts…" |
| `500` | form message: the text of its code (`server.unexpected`) |
| network error (status 0) | form message from `errorToMessage` |

A form message is a danger block (icon + words + colour, `role="alert"`) and gets focus, so screen readers read it. It is a small block inside the sign-up feature, not the shared banner component: the banner component (UX-DR13, `banner-info/warning/danger/neutral`) is owned by another task (1.2-T4, with the unverified-email banner). Once that task is merged, the form message can switch to it.

Opening `/sign-up/password` directly, or reloading it, redirects to `/sign-up`: the email is only in memory, and the password is never stored. Angular keeps route-level providers after the route is left, so `SignUpShell` clears `SignUpFlow` when it is destroyed. While the request is in flight, Back and Change are inactive, and a screen-reader status says "Creating your account…".

## 3. Alternatives

### Choice 1: how to hold two steps
#### Option A: one route, the step in a signal
- Pros: the simplest; no state shared between routes.
- Cons: the phone's Back button leaves sign-up and loses the email, which breaks "Back never loses typed data" (UX-DR46); the step has no URL.
#### Option B: two child routes and a route-scoped `SignUpFlow` service
- Pros: the phone's Back button and the on-screen Back both go from step 2 to step 1 with the email kept; each step is a small component; the state lives only as long as the sign-up routes are active.
- Cons: a guard is needed for opening step 2 directly; a bit more wiring.

### Choice 2: forms library
#### Option A: Reactive Forms
- Pros: stable, typed, already installed, the team knows it; easy to unit-test.
- Cons: not signal-based, so it needs `toSignal` in a few places.
#### Option B: Signal Forms (`@angular/forms/signals`)
- Pros: signal-native, less code.
- Cons: still marked experimental in Angular 22.2; the API can change.

### Choice 3: adaptive layout
#### Option A: one component tree with CSS breakpoints
- Pros: one template; the layouts differ only in width, background and where the button sits.
- Cons: the desktop card and the phone sticky bar need different CSS for the same element.
#### Option B: separate templates per device (`BreakpointObserver`)
- Pros: each layout can change freely.
- Cons: duplicated markup and tests; adds `@angular/cdk`; JS decides the layout, so it can flash on first paint.

## 4. Chosen approach and why

Choice 1 Option B, Choice 2 Option A, Choice 3 Option A.

Layout per width (DESIGN.md spacing, UX-DR48):

| Width | Layout |
|---|---|
| 360–599 px (phone) | white page, 16 px side margins, one column; **Continue** / **Create account** full width in the sticky action bar at the bottom (top border and shadow) |
| 600–1023 px (tablet) | the same, with content and the button capped at 640 px and centred; the bar itself stays full width |
| ≥ 1024 px (desktop) | subtle grey page, a centred white card (max 560 px, border, 16 px radius, 24 px padding); the button sits inside the card under the content, no sticky bar; no nav rail (signed-out page) |

Below 360 px and at 200% zoom or large text, the phone layout still has no horizontal scroll or truncated text, because all sizes come from rem tokens.

Rules that apply at every width: visible labels above fields; inputs and the primary button 56 px tall; Back, Show and the links have 48 × 48 px tap targets; the two-tone focus ring; errors in words + icon + colour, linked with `aria-describedby` and `aria-invalid`; the progress bar is decorative and "Step 1 of 2" is the text. Errors appear on submit; once a field has an error it is checked again as the user types, so the error disappears as soon as the input is fixed. Email input: `type="email"`, `autocomplete="email"`, no autocapitalise or spellcheck. Password input: `autocomplete="new-password"`, plus a hidden `username` field with the email, so password managers save the right pair.

Password rule: the layout says "At least 8 characters.", but the client's decision D2 (2026-10-30, `PasswordPolicy`) also needs a capital letter and a digit. The screen follows D2: the hint reads "At least 8 characters, with a capital letter and a digit." and the error repeats the rule. Otherwise users would pass the client check and then get a server error.

Back: on step 2 it goes to step 1; on step 1 it goes to `/sign-in`, and so does the "Already have an account? Sign in" link. The word is "Sign in", as in EXPERIENCE.md, not "Log in" as in the layouts.

The real `POST /api/auth/sign-up` is called. Only the session is stubbed: the stub stands in for `AuthService` from #17, so switching is one provider line and the success path stays the same.

## 5. Risks and impact

- **Depends on unmerged work.** `task/session-token-client-#17` adds `AuthService.setSession`, the sign-in route and the home page, and changes `signUp` to return `AuthSessionResponse` (access + refresh token). Main still returns `AccessTokenResponse`. Until the merge: the user is "signed in" only in memory (a reload forgets it), `/` is blank, and `/sign-in` has no route. After the merge, the regenerated type makes `SIGN_UP_SESSION` fail to compile, which points to the one place to switch to `AuthService` (about 1 hour).
- **Structure conflict.** #17 puts the session in `app/auth/` and pages in `app/sign-in/`, `app/home/`, which is not Feature-Based. They, and `app/api/`, move into `core/` and `features/` in a separate refactor task.
- **Email in use** cannot be shown under the Email field as the story says, because D6 (agreed for 1.2-T1) forbids saying it. It is a generic form message on step 2.
- The email is lost if step 2 is reloaded. Accepted: storing it would put a personal address in browser storage for little benefit.
- The client email check is looser than the server's `MailAddress` check. The server error is shown under the field anyway, so there is no dead end.
- Blast radius: new `shared/ui` components and `_breakpoints.scss` / `_fields.scss` will be reused by sign-in (1.3-T3), reset password (1.4), onboarding (1.5) and every form after. The style budget is 4 kB per component.
- Verification: Vitest unit tests (with `AuthClient` mocked) for the validators, the error mapping, `SignUpFlow` (the request has the time zone; each server answer goes to the right place), both steps (error text, focus, Show/Hide, a disabled button while sending) and the step 2 guard; `npm run check`; a manual check against the layouts at 360, 768 and 1440 px, at 200% zoom and with the keyboard only, against the Compose API.

## 6. Technologies

Approved stack only: Angular 22 (standalone components, signals, OnPush, Reactive Forms, Router), SCSS with the existing tokens, Vitest. Icons are inline SVG; no icon or UI library is added.

## 7. Decisions

Answered on 2026-11-05:
1. Session from #17: it will be merged and pulled later. This task builds all client logic and UI now, calls the real endpoint and stubs only the session (`SIGN_UP_SESSION`). After success, it navigates to `/`.
2. Feature-Based structure: new code only. Moving `app/api/` and the #17 folders is a separate refactor task.
3. Terms and Privacy links: left out until legal sends the texts.
4. Wording: "Sign in", as in EXPERIENCE.md and the story.
5. Banner: the banner component is owned by another task (1.2-T4). This task does not build it; server errors use a feature-local danger message.

## 8. Estimate

12 hours: structure, routes and `SignUpFlow` 1.5; shared UI (icons, field error, sticky bar, field styles, breakpoints) 2; email step 1.5; password step 1.5; server connection and error mapping 1.5; layouts for three widths 1.5; unit tests 2.5. Later, after #17 is merged: 1 hour to switch `SIGN_UP_SESSION` to `AuthService` (not in this estimate).
