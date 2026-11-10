
# Design Note: 1.3-T3. Sign-in screen with validation
Story: [1.3-T3 Create the sign-in screen with validation](https://github.com/Reenbit/camp-2026-mmartsinko/issues/18) (Story 1.3 "Sign in, sign out and session handling")
Author: Nazarii Horchynskyi   Date: 2026-11-10


## 1. What this touches

Client only. No server, API or `openapi.json` changes.

```
src/app/
  sign-in/                         deleted (the placeholder)
  app.routes.ts                    /sign-in lazy-loads features/auth/sign-in/sign-in.routes.ts;
                                   guestGuard on /sign-in and /sign-up
  auth/
    guest.guard.ts                 new: a user with a stored session goes to
  features/auth/
    shared/
      auth-validators.ts           moved from sign-up: the email rule (normalizeEmail, isValidEmail, emailErrors,
                                   EMAIL_MAX_LENGTH) and errorMessages(); sign-up imports them from here
    sign-up/                       imports the moved code; its own SIGN_IN_PATH copy is replaced by the one in auth.service.ts
    sign-in/
      sign-in.routes.ts            /sign-in, title "Sign in"
      sign-in-page/                the form, its states and the layout per width
      sign-in.service.ts           the request: one at a time, AuthService.setSession, navigation to /;
                                   a failure becomes one form message through errorToMessage
      sign-in-validators.ts        signInSchema: email rule (shared) + password required
src/styles/
  _auth-page.scss                  new: the page, column, card and Show/Hide styles both screens use
```

Changed during implementation: no `sign-in-errors.ts`. The existing `errorToMessage` already maps every row of the table in section 2 , so the service calls it directly. Sign-up's footer class `.sign-in` is renamed `.switch`, shared by both pages.

## 2. Data flow
1. `/sign-in`: the user types an email and a password and taps **Sign in** (or presses Enter). **Show/Hide** switches the password input type. Nothing is shown as an error while the user types for the first time.
2. On **Sign in** the client trims the email and checks:
   - the email: the same rule as sign-up (format, 256 characters at most): "Enter an email like name@example.com.";
   - the password: only that it is not empty: "Password is required.".

   Nothing is sent if anything fails; focus moves to the first invalid field. From then on the errors follow what is typed, as on sign-up.
3. If both are valid, the button shows a spinner and stays disabled, both fields are read-only, a screen-reader status says "Signing you in…", and the client sends one request: `AuthClient.signIn({ email, password })`.
4. `200`: `AuthService.setSession(response)` (access token in memory, refresh token in storage), then `navigateByUrl('/', { replaceUrl: true })`. The button stays busy until the home page is shown, so a second tap cannot send a second request. `replaceUrl` keeps Back from returning to the filled-in form.
5. Errors are mapped by `errorToMessage`. The typed email and password are always kept:

| Server answer | What the user sees |
|---|---|
| `401 auth.invalid_credentials` | form message: "That email and password don't match." Never under one field  |
| `400 validation.failed` (only a malformed body; the handler itself never returns it) | form message: "Some fields are not filled in correctly…" |
| `429 rate_limit.exceeded` | form message: "Too many attempts…" |
| `500` | form message: the text of `server.unexpected` |
| network error (status 0) | form message from `errorToMessage` |
| any other answer without a problem body (e.g. `502` from a proxy) | form message: "Something went wrong. Please try again." |

No timeout yet: a request that never answers keeps the button busy until reload, as on sign-up (deferred: an app-wide request timeout).

The form message is the shared danger banner (`<app-banner variant="danger" announce="alert">`), gets focus, and disappears on the next **Sign in**. No `setSession` call happens on any error.

6. A user who already has a stored session and opens `/sign-in` or `/sign-up` goes to `/`.|

Fields: email with `autocomplete="email"`, password with `autocomplete="current-password"` (sign-up uses `new-password`), so password managers offer the saved password here.

## 3. Alternatives

### Choice 1: where "That email and password don't match." is shown
#### Option A: a form message (danger banner) above the links
- Pros: points at neither field, so it says nothing about which one was wrong; the same component and focus handling as the sign-up form messages.
- Cons: further from the fields than a field error.
#### Option B: under the password field
- Pros: close to where the user usually fixes the mistake.
- Cons: hints that the password is the wrong one.
#### Option C: both fields marked invalid, the text under the password
- Pros: visually ties the error to both fields.
- Cons: screen readers read "invalid" on the email too; the error stays on the fields until edited, though nothing is known to be wrong with either alone.

### Choice 2: what the client checks in the password
#### Option A: only that it is not empty
- Pros: the server is the only judge of a password; accounts keep working if the D2 rule ever changes; no rule list on a screen where the user is not choosing a password.
- Cons: a too-short password still costs one request (and one of the 20 attempts) to learn that it is wrong.
#### Option B: the same rules, as on sign-up
- Pros: catches some typos without a request.
- Cons: locks out accounts made under an older rule; the rule list under the field reads like a hint about the real password.

### Choice 3: how the two screens share code
#### Option A: move the shared parts to `features/auth/shared/` and `styles/_auth-page.scss`, copy the template
- Pros: the email rule and the page styles live once; each page keeps its own short template; no new component API.
- Cons: the Show/Hide password markup exists twice (about 20 lines).
#### Option B: a shared `<app-password-field>` and an `<app-auth-layout>` component
- Pros: no copied markup; reset password (1.4) and change password (1.9) reuse it.
- Cons: a custom control must implement Signal Forms' `FormValueControl` and pass `aria-describedby`, read-only and focus through; more work and risk than this task needs while there are only two copies.
#### Option C: sign-in imports from `features/auth/sign-up/`
- Pros: no file moves.
- Cons: one feature depends on another; any change to sign-up can break sign-in.

### Choice 4: a signed-in user opens `/sign-in` or `/sign-up`
#### Option A: `guestGuard` (`CanMatchFn`): a stored refresh token → `UrlTree` to `/`
- Pros: closes the 1.3-T7 follow-up; a few lines; no loop: when the refresh token is rejected, `/`'s guard clears it and sends the user to `/sign-in`, which then matches.
- Cons: one more guard on the public routes; a user who wants to switch accounts has to sign out first (as in most apps).
#### Option B: leave it (the form is shown)
- Pros: no change.
- Cons: signing in again starts a second token family on the same device; the old refresh token is overwritten and stays valid on the server until it expires.

## 4. Chosen approach and why
**Choice 1: Option A, a form message.** It is the only option that keeps D6 on the screen as well as in the API: the text names both fields and marks neither. It reuses the banner and focus handling of sign-up, so screen readers announce it the same way.

**Choice 2: Option A, only "not empty".** Sign-in checks a password, it does not choose one. The server is the judge, and a D2 change must not lock anyone out. The cost is one request for a password that is clearly too short, which is rare and covered by the rate limit.

**Choice 3: Option A, shared validators and styles, copied template.** The shared parts are the ones that must stay the same (the email rule, the page layout). The copied markup is short and small enough to keep in sync by review. When reset password (1.4) adds the third copy, a shared password field is worth its `FormValueControl` work; noted in section 5.

**Choice 4: Option A, `guestGuard`.** It is small and closes the follow-up from 1.3-T7. It checks only `hasRefreshToken()`, without a network call, so the sign-in page opens at once for a signed-out user. Checked against 1.3-T6: sign-out and a rejected refresh both clear the token before opening `/sign-in`, so the guard lets them through.

The page follows the sign-up page: Signal Forms with a schema, OnPush, a "submitted" flag so errors appear only after the first **Sign in**, `focusBoundControl()` for the first invalid field.

## 5. Risks and impact
2. **"Forgot password?" has no target yet:** it links to `/reset-password`; until Story 1.4 adds the route, a click lands back on `/sign-in` (`**` → `/` → the guard), on a new page: the typed email is lost. When 1.3-T4 adds the "Please sign in again. Your drafts are saved." message and the return URL to `signInUrlTree()`, this click would show that message with `/reset-password` as the return URL. 1.3-T4 must check this, or Story 1.4 must add the route first.
3. **Shared files with other tasks:** `app.routes.ts`, `auth.service.ts` (1.3-T4 also changes the sign-in redirect), the sign-up validators and page (1.2-T5, moved imports only). Small conflicts possible with 1.3-T4.
4. **`guestGuard` and 1.3-T4:** an expired session reaches `/sign-in` only after the token is cleared, so the guard does not block it. 1.3-T4 must keep that order.
5. **Code copied from sign-up** (Choice 3): not only the Show/Hide markup (about 20 lines), but also the request flow of `SignInService` (one request at a time, `setSession`, navigation, busy until the next page) and the form logic of the page (`submitted`, `prepare()`, `focusFirstError()`, focus on the banner). A fix in one (e.g. a request timeout, see deferred work) must be made in both. Story 1.4 (the third copy) should extract a shared password field and a shared "submit, store the session, navigate" helper.
6. **Rate limit:** 20 attempts per IP in 15 minutes counts failed sign-ins too; behind a mobile carrier's shared IP, a few users mistyping can hit it. Shown as "Too many attempts…", not a dead end. Unchanged from 1.3-T2.
8. **Style budget:** the shared `auth-page` styles take about 3.95 kB of the 4 kB per-component warning budget (Angular copies them into each page's styles). Sign-in's one extra rule fits only by using `margin-left` (English US only) instead of `margin-inline-start`. The next screen with the same layout (reset password, 1.4) should move the shared layout into global styles or raise the budget.


## 6. Technologies
Angular 22, SCSS with the existing tokens and mixins, Vitest.

## 7. Questions for the BA/QA intern
3. Empty password text: proposal "Enter your password." (not in EXPERIENCE.md).
5. Send a signed-in user from `/sign-in` and `/sign-up` to `/` in this task (Choice 4, the 1.3-T7 follow-up)? 

## 8. Estimate
**4 hours** (structure and moves 0.5 h; page, service, errors, validators 1.5 h; guest guard 0.5 h; tests 1 h; layout and browser check 0.5 h).
