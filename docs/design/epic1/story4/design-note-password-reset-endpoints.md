---
inputDocuments:
  - D:\Reenbit-Docs\my-context.md
  - origin/main:_bmad-output/planning-artifacts/epics.md (Story 1.4)
  - origin/main:_bmad-output/planning-artifacts/qa-templates/test-plan-template.md (§2.1 row 1.4, §6 cases 1.4, C-1, R1, R3)
  - origin/main:_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/EXPERIENCE.md (P-01 row and its error states)
  - origin/main:_bmad-output/planning-artifacts/Decisions_meeting_2026.10.30.md (D2, D3, D5, D6)
  - origin/main:_bmad-output/planning-artifacts/#2_Decisions_meeting_2026.11.05.md (refresh token revocation, D6 show/hide toggle)
  - origin/task/Add-email-verification-and-resending:docs/design/epic1/story2/design-note-email-verification-and-resend.md
  - origin/task/Add-email-verification-and-resending:src/server/ServiceProvider.Api/Controllers/EmailConfirmationController.cs
  - origin/task/Add-email-verification-and-resending:src/server/ServiceProvider.Infrastructure/Identity/EmailConfirmationTokenProvider.cs
  - origin/feature/1.2-sign-up:src/server/ServiceProvider.Application/Email/IEmailSender.cs
  - src/server/ServiceProvider.Application/Auth/Sessions/SessionIssuer.cs, IRefreshTokenStore.cs
  - src/server/ServiceProvider.Application/Auth/IAccountService.cs
  - src/server/ServiceProvider.Infrastructure/Identity/AccountService.cs, IdentityOptionsSetup.cs
  - src/server/ServiceProvider.Api/Controllers/AuthController.cs
  - src/server/ServiceProvider.Api/Configuration/*RateLimitSettings.cs
bmadSpec: _bmad-output/implementation-artifacts/spec-gh-23-password-reset-endpoints.md
---

# Design Note: password reset endpoints (1.4-T1)
Story: [1.4-T1 Create the password reset endpoints and connect them to Forgot password](https://github.com/Reenbit/camp-2026-mmartsinko/issues/23) (Story 1.4 "Reset a forgotten password")
Author: Roman Melnychuk   Date: 2026-11-06
Status: approved by Roman on 2026-11-06, with the decisions in section 4 as recommended and two additions to section 5 (risks 5 and 8). Updated on 2026-11-10 for the new 1.3 base (section 1, decision 4, risks 1, 3, 7 and 10); the dependencies of risk 1 are now in the branch. D6 for forgot-password replaced by 1.4-T5 on 2026-11-12 (sections 2, 3, 4.6, 5.5).

Task split (test plan §2.1): T1 is the reset itself (link valid 60 minutes, single use), the server plus what the client needs to call it. T2 is the recovery screens (P-01 "Forgot password", the "Set a new password" page with the show/hide toggle).

## 1. What this touches
**Starting point (branch `task/password-reset-endpoints-#23` on top of `feature/1.4-password-reset` = `feature/1.3-sign-in`, `5e08162`):** sign-up, sign-in, refresh, sign-out, email confirmation and resend, Provider isolation (#77) and `GET /api/me` exist. Already in this base: `IEmailSender`, `IClientLinkBuilder`/`ClientLinkBuilder`, `Client:BaseUrl`, `AddDataProtection()` with keys stored in SQL (#82), `EmailConfirmationTokenProvider` and `IResendThrottle`/`InMemoryResendThrottle`. `IRefreshTokenStore.RevokeAllAsync` exists with no caller.

Server:
- Application, `Auth/PasswordReset/`:
  - `RequestPasswordResetCommand(Email)` + handler: finds the user, creates the token, queues the email. Always "accepted".
  - `CheckResetLinkCommand(UserId, Token)` + handler: is the link still valid (for the page to show "expired" as soon as it opens).
  - `ResetPasswordCommand(UserId, Token, NewPassword)` + handler: checks `PasswordPolicy` (D2), resets the password, revokes all refresh tokens, issues a new session through `ISessionIssuer`. `ToString` without the password or the token.
  - The reset email text (placeholder text and sender, in one place, like 1.2-T3).
  - `AuthErrorCodes.ResetLinkInvalid` = `auth.reset_link_invalid` (expired, used, changed or unknown user: one code).
- Application, `IAccountService`: `CreatePasswordResetTokenAsync(email)` → `(UserId, Token)` or null; `IsPasswordResetTokenValidAsync(userId, token)`; `ResetPasswordAsync(userId, token, newPassword)` → `Reset | LinkInvalid | PasswordRejected`.
- Infrastructure:
  - `Identity/PasswordResetTokenProvider` (+ options): a `DataProtectorTokenProvider<ApplicationUser>` with its own name and a 60-minute **constant** lifespan, registered as `IdentityOptions.Tokens.PasswordResetTokenProvider`. Same pattern as Andriy's `EmailConfirmationTokenProvider`.
  - `AccountService`: the three methods above, using `UserManager.GeneratePasswordResetTokenAsync`, `VerifyUserTokenAsync`, `ResetPasswordAsync`. The Provider id for the new session comes from the existing `FindProviderIdAsync` (section 5, risk 10).
  - Email sending off the request path (decision 6): a small in-memory queue (`Channel`) and a `BackgroundService` that calls `IEmailSender`.
  - No migration.
- Api:
  - `PasswordResetController` (`api/auth`): `POST forgot-password`, `POST reset-password/check`, `POST reset-password`. DTOs, `ErrorCodes`, rate-limit settings (`Api/Configuration`) and policies registered in `Api/Extensions/RateLimitingExtensions.cs` (decision 4), `openapi.json`.

Client (only what is needed to call it; screens are T2):
- Regenerated NSwag client; `AuthService.requestPasswordReset(email)`, `checkResetLink(userId, token)`, `resetPassword(userId, token, newPassword)`; `resetPassword` stores the returned session the same way as sign-in. Error code `auth.reset_link_invalid` mapped to "This link has expired. Request a new one."

## 2. Data flow
1. **Request.** P-01 "Forgot password" → `POST /api/auth/forgot-password { email }` → rate limit (policies in `Api/Extensions/RateLimitingExtensions.cs`) → handler. Known email: token created, email queued (one per address per 60 seconds). Unknown email: nothing. The answer is **always `202`** with no body; the screen shows "If an account exists for that email, we've sent a link" (D6). The email send does not happen inside the request, so the response time is the same for both (decision 6).
   - Replaced by 1.4-T5 (client decision, 2026-11-12): an email with no account now gets `400 auth.account_not_found` and no email; see `design-note-account-not-found.md`.
2. **Email.** Link `{Client:BaseUrl}/reset-password?userId=…&token=…` (the Identity token is plain Base64 with `+`, `/` and `=`, so `ClientLinkBuilder` escapes it for the query string with `QueryHelpers.AddQueryString`, the same as `/verify-email`; it is not Base64Url-encoded). Valid 60 minutes.
3. **Open the link.** The client page `/reset-password` (T2) calls `POST /api/auth/reset-password/check { userId, token }` → `204` or `400 auth.reset_link_invalid` → "This link has expired. Request a new one."
4. **Set the password.** `POST /api/auth/reset-password { userId, token, newPassword }`:
   - `newPassword` breaks D2 → `400 validation.failed` with the same field codes as sign-up (field `newPassword`).
   - token invalid, expired or already used → `400 auth.reset_link_invalid`.
   - success, in one transaction (`IUnitOfWork`): new password hash and new security stamp (this is what kills the link and every other unused reset link), `RevokeAllAsync(userId)`, email marked confirmed (decision 7). Then `ISessionIssuer.IssueAsync(userId, providerId, null)`, with `providerId` from `AccountService.FindProviderIdAsync` (the request is anonymous, so there is no current Provider; risk 10) → `200` with `AuthSessionResponse`, `Cache-Control: no-store`. The user is signed in.
5. The old password stops working at once. Other devices: their refresh tokens are revoked, so they reach P-01 at the next refresh (at most 1 hour, when their access token expires; section 5).

## 3. Alternatives
### Token: A) Identity's reset token with its own 60-minute provider
- Pros: nothing stored, no migration; same pattern as 1.2-T3, so both links behave the same. **Single use comes for free:** the token contains the user's security stamp, and `ResetPasswordAsync` changes the stamp, so the used link and every other unused reset link stop working. Two parallel requests with the same link: the second save fails on the user's `ConcurrencyStamp`, so only one wins.
- Cons: unused links from earlier requests stay valid until one link is used or they expire (decision 2). A reset also invalidates an open email-confirmation link (it contains the same stamp); the user can resend it.
### Token: B) our own `PasswordResetTokens` table (hash, expiry, used-at)
- Pros: "only the latest link works" is easy; no dependency on Data Protection keys.
- Cons: a new table and migration, hand-written security code, a different design from the verification link.
### Sending the email: in the request vs. in the background
- In the request (what 1.2-T3 does for resend): simple, but a known email answers a few hundred ms slower (an SMTP or ACS call), which tells an attacker the email is registered (D6).
- In the background (queue + `BackgroundService`): same response time; an email queued when the instance restarts is lost (the user asks again).
- Since 1.4-T5 equal response time no longer matters (an unknown email is told so); the background send stays because the response does not depend on the mail server.

## 4. Chosen approach and why: decisions for Roman
1. **Token: option A**, a separate `PasswordResetTokenProvider` with a 60-minute constant lifespan. Single use is guaranteed by the security stamp and the user's concurrency stamp, not by a table. Smallest change, same as Andriy's link.
2. **Several requests:** recommend **every unused link works until one of them is used or it is 60 minutes old**; using one kills all of them. "Only the latest link works" would need option B, or changing the security stamp on every request, which would let anyone who knows an email cancel that user's links by sending requests. Question for Tanya (section 7).
3. **Other sessions after a reset:** recommend **end them all** (`RevokeAllAsync`), as the mentor said on 2026-11-05: the usual reason for a reset is that someone else may know the password. The new session on this device is issued after the revocation, so it is not affected. Question for Tanya (section 7) to fill the "ask" in the test plan.
4. **Rate limits:** two new per-IP fixed-window policies, each with its own settings class implementing `IIpRateLimitSettings` (like `ResendConfirmationRateLimitSettings` and `ConfirmEmailRateLimitSettings`) and its own counter (they do not share counts with sign-up or sign-in): `RateLimiting:ForgotPassword` 10 per 15 minutes (as resend-confirmation), and `RateLimiting:ResetPassword` 20 per 15 minutes for `check` and `reset` together (as confirm-email). Plus one email per address per 60 seconds, following the `IResendThrottle`/`InMemoryResendThrottle` pattern with its own counter. A request inside that minute still returns `202`.
5. **Link and route:** `{Client:BaseUrl}/reset-password?userId=…&token=…`, the same shape as `/verify-email`; the link opens a client page that sends a `POST`, so mail scanners cannot use it. The route is one constant. Plus the `check` endpoint, because the story says the expired message shows **when I open** the link, not after typing a new password.
6. **Same response time (D6):** send the reset email in the background (section 3). Small new code (queue + hosted service), reusable later for the verification email.
   - 1.4-T5: equal timing no longer matters; the background send stays so the response does not depend on the mail server.
7. **Email confirmed by a reset:** recommend yes: opening the link proves the user owns the inbox, and the banner from 1.2-T4 then disappears. Question for Tanya.

## 5. Risks and impact
1. **Dependencies (closed 2026-11-10).** `IEmailSender`, `IClientLinkBuilder`/`ClientLinkBuilder`, `Client:BaseUrl`, `AddDataProtection()`, `EmailConfirmationTokenProvider` and `IResendThrottle`/`InMemoryResendThrottle` are all in this branch now.
2. **Access tokens live on after a reset.** Revoking refresh tokens does not stop an access token that is already issued: it works up to 1 hour (D4). Checking the security stamp on every request would fix it but costs a database read per request; not in this task (also relevant for Story 1.9).
3. **Data Protection keys (closed by #82).** The keys are stored in SQL, so reset links survive a redeploy.
4. **Token in the URL.** The page should remove the query from the address bar after reading it and the app should send `Referrer-Policy: no-referrer`, so the token does not leak through history or the Referer header. Noted for T2. The token and the email are never logged; only the user id and the event name.
5. **Mail-bombing:** limited by the IP limit and one email per address per minute (in memory, per instance). The per-address limit is **silent**: a request inside that minute gets the same `202`, with the same body and timing, as any other request, so it never reveals that the address exists.
   - 1.4-T5: the limit now runs after the lookup, so only registered addresses use it; an unknown email always gets `400 auth.account_not_found`.
6. **QA wants shorter link lifetimes on staging** (test plan §5.2). A constant does not allow that, like in 1.2-T3. If the team agrees, it can become a setting with a maximum of 60 minutes; not in this task.
7. **Sign-out branch (1.3-T6):** merged into this base; no conflict left.
8. **Background sending can lose an email:** the queue is in memory, so an email still in it when the container restarts is not sent. Accepted: the user simply requests a new link.
9. **Verified by:** unit tests for the three handlers (known and unknown email, invalid password, invalid link, revocation called before issuing); token tests (valid, other user, changed, expired with a short lifespan, used twice, older link after a reset); integration tests with a fake sender (same `202` for both emails, `429`, sign-in with the old password fails and with the new one works, an old refresh token is rejected); a manual check in Compose with Mailpit.
   - **Manual check, 2026-11-10 (Roman, Docker Compose + Mailpit, API calls from the browser console):** passed. Sign-up `201`; `forgot-password` `202` and the email arrived in Mailpit; `reset-password/check` `204`; `reset-password` `200` with a session; sign-in with the old password `401 auth.invalid_credentials`; sign-in with the new password `200`; the same link again `400 auth.reset_link_invalid`; the refresh token from sign-up after the reset `401 auth.refresh_token_invalid`.
   - **X1 (link expires after 60 minutes), 2026-11-11: passed.** A second link was requested at 23:18 on 2026-11-10 and left unopened; at 00:21 `reset-password/check` returned `400 auth.reset_link_invalid`. Checked by hand because Identity's token provider reads the system clock, not the `TimeProvider` in DI; the expiry is also covered by the token test with a short lifespan.
10. **Provider isolation (1.3-T5, #77).** Every query on `Providers` is filtered by the current Provider from the access token. The reset flow is anonymous, so there is no current Provider: the Provider id for the new session must come from the existing opt-out `AccountService.FindProviderIdAsync`. No new code reads `Providers` without it.
11. **Confirmation resend and reset links cancel each other (accepted 2026-11-10).** Both tokens contain the user's security stamp. A confirmation resend changes the stamp (it cancels older confirmation links), so it also cancels every open reset link; a successful reset changes the stamp, so it also cancels an open confirmation link. In both cases the user simply requests a new link. A reset also confirms the email (decision 7), so a cancelled confirmation link is no longer needed after it.

## 6. Technologies
ASP.NET Core Identity (`DataProtectorTokenProvider`, security stamp), Data Protection, EF Core transaction (`IUnitOfWork`), the built-in rate limiter, `System.Threading.Channels` + `BackgroundService`, `IEmailSender`, NSwag, xUnit, Vitest.

## 7. Questions for the BA/QA intern (Tanya)
1. Several reset requests: is it fine that every unused link works until one is used (or 60 minutes pass)? Using any one cancels the others.
2. After a reset, should every other device be signed out? Proposal: yes (mentor, 2026-11-05).
3. Should a reset also confirm the email, if it was not confirmed yet? Proposal: yes.
4. The reset email text and sender name (OQ-23, same as the verification email).

## 8. Estimate
**4 hours** (Roman's estimate, 2026-11-06), not counting the branch merges from section 5, risk 1.

The comparison it was based on (actual times of similar tasks):

| Task | Actual | Similar to this task in |
|---|---|---|
| 1.2-T1 Identity + `POST sign-up` + rate limiter + tests | 4.5 h | New Identity area, endpoint, limiter, integration tests |
| 1.3-T2 server (sessions, refresh) | ~2.5 h implementation | `SessionIssuer`, transaction, revocation |
| 1.3-T6 sign-out, server + client | ~2.5 h | One handler + endpoint + `AuthService` method; revocation |

This task has three endpoints instead of one, a token provider, an email with a background queue, and client calls. Closest is 1.2-T1 (4.5 h) plus the email and background sending (about half of 1.3-T6) plus the client calls (as in 1.3-T6): about 6–7 h was the draft figure from this comparison, not counting the branch merge from risk 1. For comparison, Andriy estimated his similar 1.2-T3 at 7 h (an estimate, not an actual time).

**Actual:** about 4 h (0:45 on 2026-11-06 + about 3:15 on 2026-11-10), not counting the branch updates.
