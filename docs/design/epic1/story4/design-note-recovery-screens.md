
# Design Note: 1.4-T2. Create the password recovery screens
Story: 1.4-T2 Create the password recovery screens (Story 1.4 "Reset a forgotten password"); board card link: TO ADD
Author: Andriy Kravchenko   Date: 2026-11-11
Status: implemented on branch `task/create-the-password-recovery-screens`; `npm run check` passes (657 tests); local commit, no PR yet.

## 1. What this touches
Client only. `AuthService.requestPasswordReset`, `checkResetLink`, `resetPassword` and the text of `auth.reset_link_invalid` come from 1.4-T1 (PR 84).

```
src/app/
  app.routes.ts                    /reset-password, lazy, public (no guestGuard)
  features/auth/reset-password/
    reset-password.routes.ts       title "Reset password"
    reset-password-page/           one page, six phases: request, sent, checking, newPassword, invalid, failed
    reset-password.service.ts      request(), check(), reset(): one call at a time; navigation only after a successful reset
    reset-password-errors.ts       reset() error -> field text / "link expired" / form message
  shared/ui/password-field/        <app-password-field> (FormValueControl, Show/Hide); used by the reset page only
src/index.html                     <meta name="referrer" content="no-referrer">
```
Not touched (in this task; 1.4-T3 later moved Sign in, Sign up and Verify email to the same card layout and deleted `_auth-page.scss`): Sign in, Sign up, Verify email, `_auth-page.scss`, `ProviderShell`, `ToastService`. One route serves both links: "Forgot password?" on Sign in (`/reset-password`) and the email link (`/reset-password?userId=…&token=…`).

## 2. Data flow
**Request** (no `userId`/`token` in the address)
1. The user types an email and taps **Send reset link**. The client trims it and checks the shared rule (format, 256 characters): "Enter an email like name@example.com.". If invalid, nothing is sent and focus goes to the field. Errors show after the first submit, then follow the input.
2. If valid: busy button, read-only field, `requestPasswordReset(email)`.
3. Resolved (always `202`, also for an unknown email, D6): phase `sent`: "If an account exists for that email, we've sent a link.", the line about 60 minutes, one use and spam, **Use a different email**, **Back to sign in**. The typed email is not repeated. The phase is page state: a reload shows the form.
4. Rejected: one danger banner (`429`: "Too many attempts…", else `errorToMessage`); the email is kept.

**Link mode** (`userId` or `token` present)
1. The page reads both values once, removes the query after the first render (`router.navigate([], { replaceUrl: true })`) and keeps the token only in the page, never logged. A link with a missing value: no request, phase `invalid`.
2. Phase `checking` (spinner, status "Checking your link…"): `checkResetLink`. `true` → `newPassword`; `false` → `invalid`; rejected (`429`, network, `500`) → `failed`: danger banner and **Try again**.

**newPassword**
1. One field **New password** (`autocomplete="new-password"`, Show/Hide, D6), hint "At least 8 characters, with a capital letter and a digit.".
2. **Save password** checks D2 with the sign-up rules (`passwordErrors`, one message per unmet rule). If invalid: nothing is sent, focus goes to the field.
3. If valid: busy button, `resetPassword(userId, token, newPassword)`. On `200` the session is stored (the user is signed in, other sessions ended on the server) and the app goes to `/` with `replaceUrl`; the button stays busy until the home page shows.
4. Errors (mapped like `toSignUpError`):

| Server answer | What the user sees |
|---|---|
| `400 validation.failed` on `newPassword` | text under the field: "Use at least 8 characters, with a capital letter and a digit." |
| `400 auth.reset_link_invalid` | phase `invalid`; the typed password is dropped |
| `429` | banner "Too many attempts…" |
| `500`, network, no problem body | banner from `errorToMessage` |

**invalid:** danger banner "This link has expired. Request a new one.", button **Request a new link** (phase `request`) and, on desktop, the link **Back to sign in**.

After a change of screen focus goes to the new heading; after a failed action it goes to the danger banner. Below 1024 px: the back arrow and the sticky bar; from 1024 px: the link and the button inside the card.

## 3. Alternatives
### Look
- **Option A: the plain frame of Sign in, Sign up and Verify email.** Pros: the same look everywhere. Cons: not the canvas look.
- **Option B: the canvas look (grey page, the fields in a white card).** Pros: the look the team chose. Cons: next to the plain pages it looks different until they are moved.
### Route
- **Option A: one public route, the page reads the query.** Pros: matches both existing links, no server change. Cons: one page with several phases.
- **Option B: two routes.** Pros: one purpose per page. Cons: changes the email link of 1.4-T1.
- **Option C: A with `guestGuard`.** Pros: a signed-in user does not see a signed-out page. Cons: a user with a stale refresh token is sent to `/sign-in` and loses the link.
### Styles
- **Option A: move the shared layout to global styles.** Pros: one place for all pages. Cons: touches every signed-out page, conflicts with other work.
- **Option B: the reset page has its own styles.** Pros: no existing file changes. Cons: the old and the new layout exist side by side for a while.
### Show/Hide field
- **Option A: copy the markup a third time.** Pros: nothing new. Cons: three copies.
- **Option B: a new `<app-password-field>`.** Pros: one component for later pages. Cons: a custom Signal Forms control to pass `aria-describedby`, read-only and focus through.
### Confirmation after saving
- **Option A: none; the user lands signed in, as after sign-in.** Pros: nothing new. Cons: nothing says the password changed.
- **Option B: a toast "Password changed. You're signed in."** Pros: a confirmation. Cons: `ToastService` is provided only in `ProviderShell`, so a signed-out page cannot show it; the shell must change.

## 4. Chosen approach and why
- **Look: B on the reset page only.** The other pages keep the plain frame; moving them to the card look is the next task, which also deletes `_auth-page.scss`.
- **Route: A.** It is the only option that matches the link of 1.4-T1 without a server change and without a guard that can lose the link. After a reset `setSession` overwrites any old token.
- **Styles: B.** No `auth-page` mixin and no change to `_auth-page.scss`, so no conflict with other work; the stylesheet is about 3.94 kB, under the 4 kB budget.
- **Show/Hide field: B.** `<app-password-field>` is used by the reset page only; Sign in and Sign up keep their own markup until the restyle task replaces it.
- **Confirmation: A.** Story 1.4 only requires "my password is changed and I am signed in"; a toast is not in the story or EXPERIENCE.md. The canvas toast is not built.

The page follows sign-in: Signal Forms with a schema, OnPush, a "submitted" flag, `focusBoundControl()`, one danger banner for form messages.

## 5. Risks and impact
1. **Token:** a reload after the query is removed shows the request form, not the link. On purpose, so the token does not stay in the history.
2. **Third copy of Show/Hide:** it lived in `<app-password-field>` and in Sign in and Sign up until 1.4-T3, which replaced the other two with `<app-password-field>` and gave all four signed-out pages the same card look.
3. **Canvas gaps:** no boards for `checking` and `failed`; the canvas password error is one line, the code shows one message per unmet rule; the canvas toast is not built.
4. **Rate limit:** 10 requests per 15 minutes for forgot-password and 20 for check plus reset, per IP; shown as "Too many attempts…".
5. **No request timeout:** a hung request keeps the button busy until reload (deferred item, as on sign-in and sign-up).
6. **Verified by:** unit tests for error mapping, the service (one call at a time, navigation only after success), the password field and the page (each phase, query read and removed); route tests in `app.routes.spec.ts` (no guard, stale token, signed-in user; the test "opens plain P-01…" now opens `/`, because an unknown URL would add `returnUrl`). `npm run check` passes (657 tests); `npm audit --omit=dev`: 0 vulnerabilities. Checked on `ng serve`: the request form at 360 and 1440 px, the failed check, the new password form with a mocked check at 1440 px, the weak-password errors at 360 px with no horizontal scroll. Still to do: the full manual check in Docker Compose with Mailpit at 360, 768 and 1440 px (link, reuse of the link, reload, Back) and the 200% zoom check.

## 6. Technologies
Angular 22, Signal Forms, SCSS with the existing tokens, Vitest. No technology outside the approved list.

## 7. Questions for the BA/QA intern

1. **Look:** the canvas look on the reset page only (section 4).
2. **Texts:** the canvas texts as proposed ("Forgot your password?", "Send reset link", "Check your email", "Set a new password", "Save password", "Request a new link", "Use a different email", "Back to sign in"). An empty or bad email shows the shared "Enter an email like name@example.com."; "Enter your email address." from the canvas is not used.


## 8. Estimate
**2 hours:** route, service and errors 1 h; the page with its phases and validation 1.5 h; the layout 0.5 h; tests and the check at three widths 1 h. Actual: about 35 minutes of the coding agent's run (2026-11-11; the author's review time is not included).
