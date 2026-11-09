# Design Note: 1.2-T5. Sign-up screen with validation and the server connection

Story: [Create the sign-up screen with validation and the server connection](https://github.com/Reenbit/camp-2026-mmartsinko/issues/14)
Author: Nazarii Horchynskyi   Date: 2026-11-05

## 1. What this touches

Client only. No server, API or `openapi.json` changes. The sign-up endpoint (1.2-T1) is used as it is, with one request per sign-up.

The client gets a Feature-Based structure. Each feature owns its pages, state and routes; code shared by many features lives in `shared/`; app-wide singletons (API client, session) live in `core/`:

```
src/app/
  core/                      app-wide singletons; existing app/api moves here in a separate refactor (section 7)
  shared/
    formatting/              exists (1.1)
    ui/
      icon/                  inline SVG icons: eye, eye-off, alert
      field-error/           list of errors under a field, one line each (icon + words); has an id for aria-describedby
      spinner/               spinner of a working button (still with reduced motion)
      sticky-action-bar/     bottom bar for the primary button (UX-DR9); static inside the card on desktop
  features/
    auth/
      sign-up/
        sign-up.routes.ts    /sign-up
        sign-up-page/        "Create your account": the form, its states and the layout per width
        sign-up.service.ts   the sign-up request: time zone, one at a time, session, navigation
        sign-up-session.ts   SIGN_UP_SESSION token, in-memory stub session
        sign-up-errors.ts    maps ApiProblemDetails to field and form errors
        sign-up-validators.ts email and password rules (mirror of the server rules) as a Signal Forms schema
        form-message/        feature-local danger message for server answers (until the 1.2-T4 banner)
src/styles/
  _breakpoints.scss          600 px and 1024 px mixins (custom properties cannot be used in media queries)
  _fields.scss               label, input, hint, button and link styles from DESIGN.md components
```

Other changes: `app.routes.ts` lazy-loads `features/auth/sign-up/sign-up.routes.ts`. In `api/error-messages.ts` the `auth.email_invalid` and `auth.password_too_weak` texts are changed to match the screen texts. Forms use Angular Signal Forms (`@angular/forms/signals`, part of `@angular/forms`, already a dependency).

## 2. Data flow

1. `/sign-up`: the user types an email and a password and taps **Create account** (or presses Enter). **Show/Hide** switches the password input type. The hint under the password states the rule: "At least 8 characters, with a capital letter and a digit."
2. Nothing is shown as an error while the user types for the first time.
3. On **Create account** the client trims the email and checks it (format, 256 characters at most) and the password (each D2 rule on its own, and 128 characters at most). Nothing is sent if anything fails, and focus moves to the first invalid field. Under each invalid field appears a list of its errors, one line per failed rule, each with the alert icon in danger red. The email: "Enter an email like name@example.com." The password, only the rules it fails: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)." (or "Use 128 characters or fewer."). From then on the list follows what is typed: a line disappears as soon as its rule is met, and the list is gone when the field is valid.
4. If both are valid, the button shows a spinner and stays disabled, both fields are read-only, a screen-reader status says "Creating your account…", and the client sends one request: `AuthClient.signUp({ email, password, timeZoneId })`. `timeZoneId` comes from `Intl.DateTimeFormat().resolvedOptions().timeZone`.
5. `201`: the client passes the response to `SIGN_UP_SESSION` and navigates to `/`, replacing sign-up in the browser history. `SIGN_UP_SESSION` is an in-memory stub (nothing goes to storage). The button stays busy until the new page is shown, so a second tap cannot send a second request.
6. Errors are mapped by `sign-up-errors.ts`, and the typed input is always kept:

| Server answer | What the user sees |
|---|---|
| `400 auth.sign_up_failed` (email in use, D6) | under Email: "We couldn't create an account. If this is your email, sign in or reset your password." Never "already registered". Focus on Email |
| `400 validation.failed`, `errors[]` with `email` / `password` | the server text under that field, focus on the first one |
| `400 validation.failed`, no field list | form message: "Some fields are not filled in correctly…" |
| `429 rate_limit.exceeded` | form message: "Too many attempts…" |
| `500` | form message: the text of its code (`server.unexpected`) |
| network error (status 0) | form message from `errorToMessage` |

A server error under a field stays until the field is edited, so tapping **Create account** again without a change does not resend the same request. A form message is a danger block (icon + words + colour, `role="alert"`) and gets focus, so screen readers read it; it disappears on the next **Create account**. It is a small block inside the sign-up feature, not the shared banner component: the banner component (UX-DR13) is owned by another task (1.2-T4, with the unverified-email banner). Once that task is merged, the form message can switch to it.

## 3. Alternatives

### Choice 1: how to collect the email and the password
#### Option A: one form, one request
- Pros: matches the layouts; one screen and one request; nothing to keep between screens; the "email in use" answer comes with the sign-up request itself.
- Cons: a longer first screen on a small phone.
#### Option B: two steps (email, then password)
- Pros: one question per screen.
- Cons: the email has to be kept between steps, the phone's Back button has to work between them, and checking the email before step 2 needs an extra endpoint. Dropped after the layouts changed to one form.

### Choice 2: forms library
#### Option A: Signal Forms (`@angular/forms/signals`)
- Pros: public API since Angular 22.0; signal-native, so errors, read-only state and submit state are signals the OnPush template reads directly; the rules are a schema (`signUpSchema`) that can be tested without a component; `submit()` sends one request at a time and puts server errors on their fields, and they are dropped when the field's value changes; `focusBoundControl()` focuses a field without template refs.
- Cons: newer, so fewer examples; Signal Forms marks a field touched on blur, so the page keeps its own "submitted" flag to show errors only after **Create account**.
#### Option B: Reactive Forms
- Pros: the API the team knows best; many examples.
- Cons: not signal-based, so control errors are mirrored into signals through `statusChanges`; server errors are set by hand with `setErrors`; fields need template refs to be focused.

### Choice 3: adaptive layout
#### Option A: one component with CSS breakpoints
- Pros: one template; the layouts differ only in width, background and where the button sits.
- Cons: the desktop card and the phone sticky bar need different CSS for the same element.
#### Option B: separate templates per device (`BreakpointObserver`)
- Pros: each layout can change freely.
- Cons: duplicated markup and tests; adds `@angular/cdk`; JS decides the layout, so it can flash on first paint.

## 4. Chosen approach and why

**Choice 1: Option A, one form and one request.** The layouts show one "Create your account" form, so Option A matches them as they are. Option B would need the email kept between steps, Back handled between the steps, and an extra endpoint to check the email before step 2. With Option A, "email in use" comes back with the sign-up request itself, with no extra request.

**Choice 2: Option A, Signal Forms.** The page is OnPush and built on signals. With Signal Forms, errors, the read-only state and the submit state are signals the template reads directly. Reactive Forms would need control errors copied into signals through `statusChanges`. Signal Forms' `submit()` also covers what Reactive Forms leaves to the page:
- only one submit runs at a time;
- server errors go on their fields and are dropped when the field changes, where Reactive Forms needs `setErrors` by hand;
- `focusBoundControl()` focuses a field, where Reactive Forms needs template refs.

The rules are a schema (`signUpSchema`) that is tested without a component. The team knows Reactive Forms better, but Signal Forms is a public API since Angular 22.0, so that is no longer a reason to stay on it. The one gap is that Signal Forms marks a field touched on blur, so the page keeps its own "submitted" flag to show errors only after **Create account**.

**Choice 3: Option A, one component with CSS breakpoints.** The three layouts differ only in width, background and where the button sits, so one template with CSS breakpoints covers them. Option B would duplicate the markup and the tests for no gain. It would also add `@angular/cdk`, and the layout could flash on first paint while JavaScript picks a template. The cost of Option A is some width-specific CSS for the same element: the sticky bar on phone and tablet, the card on desktop. That CSS is kept in the `_breakpoints.scss` mixins.

Layout per width (DESIGN.md spacing, UX-DR48):

| Width | Layout |
|---|---|
| 360–599 px (phone) | white page, 16 px side margins, one column; **Create account** full width in the sticky action bar at the bottom (top border and shadow) |
| 600–1023 px (tablet) | the same, with content and the button capped at 640 px and centred and more space above the title; the bar itself stays full width |
| ≥ 1024 px (desktop) | subtle grey page, a centred white card (max 560 px, border, 16 px radius, 24 px padding); the button sits inside the card under the "Sign in" line, no sticky bar; no nav rail (signed-out page) |

Below 360 px and at 200% zoom or large text, the phone layout still has no horizontal scroll or truncated text, because all sizes come from rem tokens.

The real `POST /api/auth/sign-up` is called. The session is a stub behind `SIGN_UP_SESSION`; the real one replaces it with one provider line.

## 5. Risks and impact

- **Stub session.** The session is kept in memory only, so a reload forgets it.
- **Email in use** is shown under the Email field, as the story says, but only as the generic D6 text, never "already registered".
- The client email check is looser than the server's `MailAddress` check. The server error is shown under the field anyway, so there is no dead end.
- `app/api/` stays where it is; moving it into `core/` is a separate refactor.
- Blast radius: new `shared/ui` components and `_breakpoints.scss` / `_fields.scss` will be reused by sign-in, reset password (1.4), onboarding (1.5) and every form after. The style budget is 4 kB per component.
- Verification: Vitest unit tests (with `AuthClient` mocked) for the validators and the schema, the error mapping, `SignUpService` (the request has the time zone; one request at a time, also while the next page opens; each server answer goes to the right place) the error list (one line per failed rule) and the page (texts, placeholders, error text and focus, the list of failed password rules after submit and how it shrinks as rules are met, Show/Hide, the busy button, server errors under fields and as form messages, the route title); `npm run check`; a check against the layouts at 390, 768 and 1440 px in headless Edge.

## 6. Technologies

Approved stack only: Angular 22 (standalone components, signals, OnPush, Signal Forms, Router), SCSS with the existing tokens, Vitest. Icons are inline SVG; no icon or UI library is added.

## 7. Questions for the BA/QA intern

None
## 8. Estimate

6 hours: structure, route and `SignUpService`; shared UI (icons, field error, spinner, sticky bar, field styles, breakpoints); the sign-up page and its states; the list of password errors; server connection and error mapping; layouts for three widths; unit tests