
# Design Note: 1.4-T2. Password recovery screens
Story: 1.4-T2 Create the password recovery screens (Story 1.4 "Reset a forgotten password")
Author: Andriy Kravchenko   Date: 2026-11-11
Status: implemented on branch `task/create-the-password-recovery-screens`; `npm run check` passes (657 tests); checked in the browser on `ng serve`, not yet in Docker Compose with Mailpit; local changes, no PR yet.
Sections 1 to 5 are the plan written before the decisions of 2026-11-11. Where they differ from section 9 (shared global styles, the shared password field in Sign in and Sign up, the toast), section 9 is what was built.

## 1. What this touches
Client only. `AuthService.requestPasswordReset`, `checkResetLink`, `resetPassword` and the text of `auth.reset_link_invalid` already exist.

```
src/app/
  app.routes.ts                    /reset-password, lazy, public (no guestGuard)
  features/auth/reset-password/
    reset-password.routes.ts       title "Reset password"
    reset-password-page/           one page, phases: request, sent, checking, newPassword, invalid, failed
    reset-password.service.ts      request(), check(), reset(): one at a time; reset() goes to /
    reset-password-errors.ts       reset() error -> field text / "link expired" / form message
src/styles/_auth-page.scss         layout moves from a component mixin to global styles
src/index.html                     <meta name="referrer" content="no-referrer">
```
One route serves both links: "Forgot password?" on Sign in (`/reset-password`) and the email link (`/reset-password?userId=…&token=…`).

## 2. Data flow
**Request** (no `userId`/`token` in the address)
1. The user types an email and taps **Send reset link**. The client trims it and checks the shared rule (format, 256 characters): "Enter an email like name@example.com.". If invalid, nothing is sent and focus goes to the field. Errors show after the first submit, then follow the input.
2. If valid: busy button, read-only field, `requestPasswordReset(email)`.
3. Resolved (always `202`, also for an unknown email, D6): phase `sent`: "If an account exists for that email, we've sent a link.", the line about 60 minutes, one use and spam, **Use a different email**, **Back to sign in**. The typed email is not repeated. Phase is page state: a reload shows the form.
4. Rejected: one danger banner (`429`: "Too many attempts…", else `errorToMessage`); the email is kept.

**Link mode** (`userId` or `token` present)
1. The page reads both values once and removes the query from the address (`router.navigate([], { replaceUrl: true })`); the token stays only in the page and is never logged. A link with a missing value: no request, phase `invalid`.
2. Phase `checking` (spinner, status "Checking your link…"): `checkResetLink`. `true` → `newPassword`; `false` → `invalid`; rejected (`429`, network, `500`) → `failed`: danger banner and **Try again**.

**newPassword**
1. One field **New password** (`autocomplete="new-password"`, Show/Hide, D6) with the hint "At least 8 characters, with a capital letter and a digit.".
2. **Save password** checks D2 with the sign-up rules (`passwordErrors`, one message per unmet rule). If invalid: nothing is sent, focus goes to the field.
3. If valid: busy button, `resetPassword(userId, token, newPassword)`. On `200` the session is stored (the user is signed in, other sessions ended on the server) and the app goes to `/` with `replaceUrl`; the button stays busy until the home page shows.
4. Errors (mapped like `toSignUpError`):

| Server answer | What the user sees |
|---|---|
| `400 validation.failed` on `newPassword` | text under the field: "Use at least 8 characters, with a capital letter and a digit." |
| `400 auth.reset_link_invalid` | phase `invalid`; the typed password is dropped |
| `429` | banner "Too many attempts…" |
| `500`, network, no problem body | banner from `errorToMessage` |

**invalid:** danger banner "This link has expired. Request a new one.", button **Request a new link** (phase `request`), and on desktop the link **Back to sign in**.

## 3. Alternatives
**Choice 1: the look.** A) the current plain frame, like Sign in, Sign up, Verify email. B) cards (grey page, fields in a white card), as in the canvas: needs the other three pages to change with it, or the reset screens look different.
**Choice 2: the route.** A) one public route, the page reads the query: matches both existing links, no server change. B) two routes: changes the email link of T1. C) A with `guestGuard`: a user with a stale refresh token is sent to `/sign-in` and loses the link.
**Choice 3: shared styles.** A) move the layout to global styles: the `auth-page` mixin already takes about 3.95 of the 4 kB component budget. B) a third copy of the mixin and a raised budget.
**Choice 4: Show/Hide field.** A) a shared `<app-password-field>` (Signal Forms `FormValueControl`), as the 1.3-T3 note planned for the third copy; Sign in and Sign up change too. B) copy the markup a third time.
**Choice 5: confirmation after saving.** A) none: the user lands signed in, as after sign-in. B) the toast "Password changed. You're signed in.": `ToastService` is provided only in `ProviderShell`, so it needs a change in the shell, navigation state and the toast branch merged first.

## 4. Chosen approach
- **Choice 1:** B only if Sign in, Sign up and Verify email change in the same pull request (+3 h); otherwise A now and the restyle as its own task.
- **Choice 2:** A. **Choice 3:** A. **Choice 4:** A.
- **Choice 5:** A. Story 1.4 only requires "my password is changed and I am signed in"; a toast is not in the story or EXPERIENCE.md.

The page follows sign-in: Signal Forms with a schema, OnPush, a "submitted" flag, `focusBoundControl()`, one danger banner for form messages.

## 5. Risks
1. **Branch base:** merging `main` into `feature/1.4-password-reset` may touch `app.routes.ts`, the shell and the styles.
2. **Token:** the query is removed after the first read, so a reload shows the request form, not the link. This is on purpose.
3. **Shared files:** global styles and the password field touch the sign-in and sign-up pages (and verify-email with Choice 1 B).
4. **Canvas gaps:** no boards for `checking` and `failed`; the password error texts in the canvas are one line, the code shows one per unmet rule.
5. **Rate limit:** 10 requests per 15 minutes for forgot-password and 20 for check plus reset, per IP; shown as "Too many attempts…".
6. **Verified by:** unit tests for validators, error mapping, the service (one request at a time, navigation, no navigation on error) and the page (each phase, query read and removed); a manual check in Docker Compose with Mailpit at 360, 768 and 1440 px.

## 6. Technologies
Angular 22, Signal Forms, SCSS with the existing tokens, Vitest.

## 7. Questions for the BA/QA intern
1. Card layout for all signed-out pages, or the plain frame for now?
2. Are the texts proposed in the canvas right ("Forgot your password?", "Send reset link", "Check your email", "Set a new password", "Save password", "Request a new link", "Use a different email", "Back to sign in", "Enter your email address.")?
3. Carry the email typed on Sign in to the reset form? A "Send again" button? One text for an expired and a used link? A "Confirm password" field (proposal: no)?

## 8. Estimate
**7 hours** (route, service, errors 1.5 h; page with phases and validation 2 h; global styles and password field 1.5 h; tests 1.5 h; browser check 0.5 h). With cards for the other three pages in the same pull request: about 10 hours.

## 9. Decisions and result (2026-11-11)
**Answers to section 7.**
1. **Look:** the canvas look (a grey page, the fields in a white card), on the new reset page only. Sign in, Sign up and Verify email are not touched (the user said: do not touch other pages), so they keep the plain frame and the restyle stays its own task.
2. **Texts:** the canvas texts are used as proposed ("Forgot your password?", "Send reset link", "Check your email", "Set a new password", "Save password", "Request a new link", "Use a different email", "Back to sign in"). An empty or bad email shows the shared text "Enter an email like name@example.com."; "Enter your email address." from the canvas is not used.
3. **Not decided by the BA, so left out:** carrying the Sign-in email into the form, a "Send again" button, a "Confirm password" field. One text serves an expired and a used link (the server has one code for both).

**Changes to section 3 and 4.**
- **Choice 3 (shared styles) changed:** A) is not done. The reset page has its own styles (no `auth-page` mixin, and `_auth-page.scss` is not touched); its stylesheet is about 3.94 kB, under the 4 kB budget.
- **Choice 4 (Show/Hide field) changed:** `<app-password-field>` is added as a `FormValueControl`, used by the reset page only. Sign in and Sign up keep their own Show/Hide markup, so a third copy of it now lives in the new field. Risk 3 shrinks: no existing page changes.
- **Choice 5 stays A:** no toast after a reset. The canvas toast (`ResetNew-*`, "Password changed. You're signed in.") is not built here, and `ProviderShell` and `ToastService` are not changed.
- **Choice 1:** the canvas look on the reset page only, as in the answer above.

**Built.** Route `/reset-password` (lazy, no guard); `ResetPasswordPage` with the six phases; `ResetPasswordService` (`request`, `check`, `reset`, one call at a time, navigation only after a successful reset); `toResetPasswordError`; `<app-password-field>`; `<meta name="referrer" content="no-referrer">` in `index.html`. The page reads the query once, removes it after the first render with `router.navigate([], { replaceUrl: true })` and keeps the token only in the page. After a change of screen focus goes to the new heading; after a failed action it goes to the danger banner. Below 1024 px the back arrow and the sticky bar, from 1024 px the link and the button inside the card.
- The unit test "opens plain P-01 without a message for a user who never signed in" in `app.routes.spec.ts` now opens `/` (an unknown URL would add `returnUrl` to the address); new tests cover the route (no guard, stale token, signed-in user).

**Checked.** `npm run check` passes (657 tests, no warnings); `npm audit --omit=dev`: 0 vulnerabilities. Checked in the browser on `ng serve` (not in Docker Compose, no Mailpit): the request form at 360 and 1440 px, the failed check (server not running), the new password form with a mocked check at 1440 px, and the weak-password errors at 360 px with no horizontal scroll. The full manual check with Mailpit at 360, 768 and 1440 px (link, reuse of the link, reload, Back) and the 200% zoom check are still to do.

Actual time: about **35 minutes** (2026-11-11, the coding agent's implementation run, estimated from the run; the author's own review time is not included), against 7 hours estimated.
