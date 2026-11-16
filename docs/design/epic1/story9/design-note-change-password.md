# Design Note: 1.9-T1. Password change in account settings
**Task:** [1.9-T1 Password change in account settings](https://github.com/Reenbit/camp-2026-mmartsinko/issues/46) (Story 1.9: "Account: change password")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-16

## 1. What this touches
A signed-in Provider changes their password on Account (`/more/account`): current password, new password, new password again, then **Change password**. On success "Saved." is shown and the Provider stays signed in. The task covers the server endpoint and the P-26 form, following the mockup `layouts/account_360.png` (read-only Email card, Change password card, Sign out). Changing the sign-in email stays out of scope (M30 D8).

- **Application:** `Auth/ChangePassword/` (command, handler, outcome). `IAccountService.ChangePasswordAsync(userId, currentPassword, newPassword)` → `Changed | WrongCurrentPassword | PasswordRejected | UserNotFound`. New codes in `AuthErrorCodes`: `auth.current_password_wrong`, `auth.password_unchanged`. Reuses `PasswordPolicy`, `IRefreshTokenStore.RevokeAllAsync`, `ISessionIssuer`, `PasswordChangedEmail` and `IPasswordResetEmailQueue`.
- **Infrastructure:** `AccountService.ChangePasswordAsync` on top of `UserManager.ChangePasswordAsync` (checks the current password, saves the new hash and a new security stamp). No migration.
- **Api:** `POST /api/auth/change-password` in `AuthController` (the only action there that needs the signed-in user), `ChangePasswordRequest`, the new codes in `ErrorCodes`, a per-IP rate-limit policy `RateLimiting:ChangePassword` (`ChangePasswordRateLimitSettings`), `openapi.json`.
- **Client:**
  - `features/auth/shared/password-rules.ts` moves to `shared/validation/password-rules.ts`, because the account feature can't import from `features/auth` (decision 5); sign-up and reset-password update their imports.
  - `features/account/`: a `change-password-form/` component, `change-password-validators.ts` (signal form schema), `change-password-errors.ts` (API codes → fields). `account-page` shows the read-only Email (from `CurrentUserService`), the form and Sign out.
  - `AuthService.changePassword(currentPassword, newPassword)`: calls the generated client and stores the returned session, like `resetPassword`.
  - Regenerated NSwag client; texts for the two new codes in `error-messages.ts`.

## 2. Data flow
1. The Provider fills in the three fields and taps **Change password**. Following the mockup, the D2 hint sits under **Confirm new password** and is linked to **New password** for screen readers. The client checks first, with the errors under each field and focus on the first one: the new password breaks D2, the two new entries differ ("Passwords don't match."), the new one equals the current one ("The new password must be different from the current one."). The confirmation is never sent to the server.
2. `POST /api/auth/change-password { currentPassword, newPassword }` with the access token → rate limit → handler. The user and the Provider come from the access token (`ICurrentProvider`), not from the request.
3. Field checks before any database call: an empty current password → `currentPassword: auth.current_password_wrong`; the new one breaks D2 → `newPassword: auth.password_too_weak`; the new one equals the current one → `newPassword: auth.password_unchanged`. Any of these → `400 validation.failed` with the field codes.
4. In one transaction (`IUnitOfWork`): `ChangePasswordAsync` checks the current password and saves the new hash and a new security stamp. A wrong current password → `400 validation.failed` with `currentPassword: auth.current_password_wrong`, nothing changed. On success: `RevokeAllAsync(userId)` ends every other session, `ISessionIssuer.IssueAsync` gives this device a new session, and the stored email is read for the notice.
5. After the commit: the "Your password was changed" email is queued to the stored address (decision 4). The answer is `200` with `AuthSessionResponse` and `Cache-Control: no-store`.
6. The client stores the new session (access token in memory, refresh token in `localStorage`, so other tabs on this device pick it up), clears the three fields and shows "Saved." with the existing toast. Other devices reach P-01 at their next refresh (at most 1 hour).

## 3. Alternatives

### Other sessions after the change

#### Option A: Leave them as they are
- **Pros:**
  - Nothing to revoke; the answer is `204` with no tokens and the client changes nothing about the session.
- **Cons:**
  - A person who knew the old password and is signed in elsewhere stays signed in for up to 7 days (refresh token lifetime), which defeats the usual reason for changing a password.

#### Option B: End all sessions and give this device a new one
- **Pros:**
  - The same code path as the password reset (`RevokeAllAsync` then `IssueAsync`), already tested in 1.4-T1.
  - The Provider stays signed in on this device, as the story requires.
- **Cons:**
  - The client must store the returned session; every tab on this device has to switch to the new refresh token.

#### Option C: End all sessions except this device's
- **Pros:**
  - This device keeps its tokens; nothing to store on the client.
- **Cons:**
  - The access token doesn't carry the refresh-token family, so the client would have to send its refresh token in the request, and the store needs a new "revoke all except this family" method.

### Where the endpoint lives

#### Option A: `POST /api/auth/change-password` in `AuthController`
- **Pros:**
  - Next to the other password endpoints.
- **Cons:**
  - Every action in `AuthController` is anonymous; this one needs the signed-in user.

#### Option B: `PUT /api/me/password` in `MeController`
- **Pros:**
  - `api/me` is already "the signed-in user from the access token"; the password is a property of that user.
- **Cons:**
  - `MeController` gets a second handler.

### Guessing the current password

#### Option A: Per-IP fixed-window limit (existing pattern)
- **Pros:**
  - The same `IIpRateLimitSettings` pattern as the other auth endpoints; small change.
- **Cons:**
  - Someone with a stolen session and many IPs isn't limited per account.

#### Option B: Per-user limit (partition by user id)
- **Pros:**
  - Limits guesses per account whatever the IP.
- **Cons:**
  - A new kind of policy next to the IP ones.

#### Option C: Identity lockout
- **Cons:**
  - Lockout is off today; turning it on also affects sign-in, which is a product decision outside this task.

### "Your password was changed" email

#### Option A: Send it (reuse `PasswordChangedEmail` and the queue from 1.4-T3)
- **Pros:**
  - The owner learns about a change made from a stolen session. The email text was written to fit both reset and change (1.4-T3, decision 5); no new text.
- **Cons:**
  - One more email for a change the Provider just made.

#### Option B: Don't send it
- **Pros:**
  - Nothing to add.
- **Cons:**
  - A change made by someone else goes unnoticed.

### Sharing the password rules on the client

#### Option A: Move `password-rules.ts` from `features/auth/shared/` to `shared/validation/`
- **Pros:**
  - One copy of the D2 rules, hint and messages; follows the rule "move shared code to the nearest shared level".
- **Cons:**
  - Touches the imports of sign-up and reset-password.

#### Option B: Copy the rules into the account feature
- **Cons:**
  - Two copies of the same rule and texts that can drift apart.

### Error text for a weak new password

#### Option A: One error per broken rule, with the hint under the field (as on sign-up and reset, EM13)
- **Pros:**
  - Same behaviour on every password field; the code already exists.
- **Cons:**
  - Differs from the single text in the Story 1.9 AC.

#### Option B: The single text from the AC, "At least 8 characters, with a capital letter and a digit."
- **Cons:**
  - P-26 would behave differently from sign-up and reset; it is also the hint text, so the error and hint would repeat.

## 4. Chosen approach and why
1. **Other sessions: Option B.**  
   **Reason:** the reason to change a password is usually that someone else may know it, so other sessions should end; it reuses the tested reset path, and this device stays signed in as the story requires.
2. **Endpoint: Option A, `POST /api/auth/change-password`.**  
   **Reason:** the developer's preference: all password and session endpoints stay in one place. The action requires the access token (no `[AllowAnonymous]`), unlike the other actions in `AuthController`; this is stated in its OpenAPI remarks.
3. **Guessing the current password: Option A, `RateLimiting:ChangePassword` 10 per 15 minutes per IP.**  
   **Reason:** same pattern and settings shape as the other auth endpoints; the caller already needs a valid session. A per-user limit can be added later if needed.
4. **"Password changed" email: Option A.**  
   **Reason:** the email and queue already exist and were written for this reuse; the notice is the only signal for an owner whose session was stolen. Confirmation asked in section 7.
5. **Client password rules: Option A, `shared/validation/password-rules.ts`.**  
   **Reason:** one source for D2 on the client, as `PasswordPolicy` is on the server; required by the feature-isolation rule.
6. **Weak password text: Option A.**  
   **Reason:** consistent with sign-up and reset after EM13; the AC text stays as the hint under the field (as in the mockup). Confirmation asked in section 7.

## 5. Risks and impact
1. **Open links stop working.** `ChangePasswordAsync` changes the security stamp, so an open email-confirmation link or reset link stops working. Accepted: the Provider can request a new one; the "confirm your email" banner offers a resend.
2. **Access tokens live on.** Other devices keep their current access token for up to 1 hour after the change (same as after a reset, 1.4-T1 risk 2). Checking the security stamp on every request is out of scope.
3. **Other tabs on this device.** They must switch to the new refresh token; the old one is revoked. `AuthService.changePassword` waits for this tab's refresh, then sends the change and stores the new session inside the refresh Web Lock, so no refresh in any tab sends the old token meanwhile, and a refresh that waited reads the new one from `localStorage`. Inside the lock the call does not go through the interceptor (a refresh there would wait for itself). Covered by unit tests with a queued lock.
4. **Moving `password-rules.ts`.** Sign-up and reset-password change their imports; their tests must stay green. No behaviour change.
5. **Provider isolation.** The user and the Provider come only from the access token; no id in the request, so one Provider can't change another's password.
6. **Never logged:** the passwords and the email address; logs contain only the user id and the event name. `ChangePasswordCommand.ToString` hides both passwords.
7. **Lost notice.** The email queue is in memory (1.4-T1 risk 8); the password change itself is saved either way.
8. **Verified by:** handler unit tests (each field error, wrong current password changes nothing, success revokes before issuing and queues the notice after the commit, a failed transaction queues nothing); integration tests (`401` without a token, `400` codes, `429`, old password fails and new one works on sign-in, an old refresh token is rejected, the new session works); client tests for the form (each error, focus, toast, fields cleared, session stored) and the page; a manual check in Compose with Mailpit.

## 6. Technologies
- .NET 10, ASP.NET Core Web API, ASP.NET Core Identity (`UserManager.ChangePasswordAsync`, security stamp) – 10.0.14.
- EF Core (transaction through `IUnitOfWork`) – 10.0.14.
- ASP.NET Core rate limiter (built in).
- Existing `IPasswordResetEmailQueue` (`System.Threading.Channels`) and `BackgroundService`.
- Angular – 22.2.4 (signal forms), TypeScript – 6.0.3.
- NSwag – 14.7.1.
- xUnit – 2.9.3, Testcontainers.MsSql – 4.16.0, NSubstitute – 6.2.0, Vitest – 5.0.5.

## 7. Questions for the BA/QA intern
- **Requirements:** Should the "Your password was changed" email also be sent after a change in Account (it is already sent after a reset)? Proposal: yes.
- **Acceptance criteria:** For a weak new password, show one error per broken rule with the hint under the field, as on sign-up and reset (EM13), instead of the single text in the AC? Proposal: yes, and update the AC.
- **Acceptance criteria:** The mockup shows the sign-in email read-only on P-26. Is showing it in scope of Story 1.9? Proposal: yes, read-only, no change option.

## 8. Estimate
**5 hours.**

| Part | Hours |
|---|---|
| Server: handler, `AccountService` method, endpoint, rate limit, error codes, unit and integration tests | 2 |
| Client: move `password-rules.ts`, form component, validators and error mapping, `AuthService.changePassword`, P-26 layout, tests | 2|
| Regenerate the client, checks from CLAUDE.md, manual run in Compose with Mailpit | 1 |
