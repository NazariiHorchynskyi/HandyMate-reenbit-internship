---
title: 'gh-23 Password reset endpoints (1.4-T1)'
type: 'feature'
created: '2026-11-06'
status: 'done'
baseline_commit: 'a934ab8794b7a6ff0763e1ce5fb7f96e3aa914ef'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story4/design-note-password-reset-endpoints.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider who forgets the password cannot get back into the account (Story 1.4, D3 week-1 scope).

**Approach:** Server endpoints to request a reset link by email, check the link, and set a new password that signs the user in, plus the client calls. Screens are 1.4-T2. Full design, decisions and risks: the Design Note in `context`.

## Boundaries & Constraints

**Always:** same `202` and response time for known and unknown emails (D6); link valid 60 minutes, single use; new password follows D2 with the sign-up field codes; on success revoke all refresh tokens, then issue a session via `ISessionIssuer`; never log the token, email or password.

**Never:** a `GET` that changes state; build the T2 screens; create an architecture document or `sprint-status.yaml`; merge branches, commit or push without Roman's OK.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Known email | `forgot-password` | `202`, email queued with link | send failure logged, still `202` |
| Unknown email | `forgot-password` | `202`, nothing sent | N/A |
| Valid link + valid password | `reset-password` | `200` session, old password fails, other refresh tokens rejected | N/A |
| Expired / used / changed link | `check` or `reset-password` | `400 auth.reset_link_invalid` | N/A |
| Weak password | `reset-password` | `400 validation.failed`, field `newPassword` | N/A |
| Too many requests | any | `429` | N/A |

## Decisions (approved by Roman, 2026-11-06)

- Design Note section 4, decisions 1–7, as recommended there.
- The one-email-per-address limit is silent: same `202`, body and timing.
- Background sending may lose an email on a container restart; accepted, the user requests again.
- Estimate: 4 h.
- (2026-11-10) `forgot-password`: the user lookup and token creation stay in the request, as Design Note §1 says; only sending runs in the background (the token generation for a known email is under 1 ms; the lookup runs for both).
- (2026-11-10) Spec kept whole above the 1600-token guideline: one goal, server plus client calls.
- (2026-11-10) Accepted: a confirmation resend changes the security stamp and so cancels open reset links, and the other way round; recorded in Design Note §5.
- No code until 1.2-T3 and #68 are merged into `feature/1.2-sign-up`, and Roman has merged 1.2 into 1.3 and 1.3 into 1.4. Then fill in Tasks & Acceptance from the merged code and set `ready-for-dev`.

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Auth/ConfirmationEmailDispatcher.cs`, `Email/ConfirmationEmail.cs` -- pattern for the reset email sender and text (throttle first, `EmailSendException` logged by user id, never rethrown)
- `src/server/ServiceProvider.Application/Auth/IAccountService.cs`, `Infrastructure/Identity/AccountService.cs` -- add the three reset methods; `FindProviderIdAsync` is the only allowed way to read the Provider id (Provider isolation, #77)
- `src/server/ServiceProvider.Infrastructure/Identity/EmailConfirmationTokenProvider.cs`, `IdentityOptionsSetup.cs`, `DependencyInjection.cs` (`AddTokenProvider`) -- mirror for `PasswordResetTokenProvider`
- `src/server/ServiceProvider.Infrastructure/Identity/EmailConfirmationService.cs` -- resend updates the security stamp, which also kills open reset links (accepted, note in Design Note)
- `src/server/ServiceProvider.Infrastructure/Email/InMemoryResendThrottle.cs` -- reuse the class as a second, keyed singleton with its own 60-second interval
- `src/server/ServiceProvider.Infrastructure/Client/ClientLinkBuilder.cs` -- add `PasswordResetLink`, route constant `/reset-password`, same escaping as `/verify-email`
- `src/server/ServiceProvider.Application/Persistence/IUnitOfWork.cs`, `Auth/Sessions/ISessionIssuer.cs`, `IRefreshTokenStore.RevokeAllAsync` -- reset transaction, then the session
- `src/server/ServiceProvider.Api/Controllers/EmailConfirmationController.cs`, `AuthController.cs` (`SessionResult`, `ToProblem`) -- controller pattern, `no-store`
- `src/server/ServiceProvider.Api/Configuration/ResendConfirmationRateLimitSettings.cs`, `Extensions/RateLimitingExtensions.cs` -- two new `IIpRateLimitSettings` classes and policies
- `src/client/src/app/auth/auth.service.ts`, `api/error-messages.ts` -- the three calls; the generated `PasswordResetClient` comes from `npm run api:generate`
- Tests: `tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs`, `RecordingEmailSender.cs`; `tests/ServiceProvider.Infrastructure.Tests/Identity/EmailConfirmationTokenTests.cs` (token tests without a database)

## Tasks & Acceptance

**Execution:**
- [x] `Application/Auth/AuthErrorCodes.cs`, `Api/Errors/ErrorCodes.cs` -- add `auth.reset_link_invalid`
- [x] `Application/Auth/IAccountService.cs` -- `CreatePasswordResetTokenAsync(email)` → `PasswordResetToken?`, `IsPasswordResetTokenValidAsync`, `ResetPasswordAsync` → `ResetPasswordResult { Reset, LinkInvalid, PasswordRejected }`; also confirms the email
- [x] `Application/Auth/IClientLinkBuilder.cs`, `Infrastructure/Client/ClientLinkBuilder.cs` -- `PasswordResetLink(userId, token)`
- [x] `Application/Email/PasswordResetEmail.cs` -- placeholder text in one file, "works for 60 minutes"
- [x] `Application/Auth/PasswordReset/` -- `IPasswordResetEmailQueue` (queues a ready `EmailMessage` with the user id), the three commands and handlers (request: throttle, token, link, queue); records override `ToString` without token, email, password
- [x] `Infrastructure/Identity/PasswordResetTokenProvider.cs` + `IdentityOptionsSetup.cs` + DI -- 60-minute constant lifespan
- [x] `Infrastructure/Identity/AccountService.cs` -- the three methods; concurrency failure → `LinkInvalid`
- [x] `Infrastructure/Email/PasswordResetEmailQueue.cs` (bounded `Channel`, full → logged drop) + `PasswordResetEmailWorker` (`BackgroundService` calling the singleton `IEmailSender`; failures logged by user id, never the address) + DI incl. keyed throttle
- [x] `Api/Configuration/ForgotPasswordRateLimitSettings.cs` (10/15 min), `ResetPasswordRateLimitSettings.cs` (20/15 min), `Extensions/RateLimitingExtensions.cs`
- [x] `Api/Controllers/PasswordResetController.cs` + DTOs (`ForgotPasswordRequest`, `ResetLinkRequest`, `ResetPasswordRequest`, nullable strings) + `openapi.json`; remarks on one line
- [x] Server tests -- handler unit tests, token tests, `AccountService` tests (Testcontainers), API integration tests per Design Note risk 9
- [x] Client -- regenerate the client; `AuthService.requestPasswordReset`, `checkResetLink`, `resetPassword` (stores the session via `setSession`); text "This link has expired. Request a new one."; Vitest specs
- [x] Design Note -- token wording in §2 (query-string escaping, not Base64Url); resend/reset stamp interaction in §5

**Acceptance Criteria:**
- Given a reset link was used, when the same or an older unused link is sent to `check` or `reset-password`, then `400 auth.reset_link_invalid`.
- Given a successful reset, when the old refresh token is sent to `refresh`, then `401`; sign-in with the old password fails and with the new one succeeds.
- Given a reset for an unconfirmed email, when it succeeds, then `GET /api/me` shows the email confirmed.
- Given any request, then logs contain no email, token, link or password.

## Implementation Notes

- Request handler: an email that fails `EmailAddressRules` returns at once (no throttle slot, no lookup), still `202`. The keyed throttle (`RequestPasswordResetCommandHandler.ThrottleKey`) is a second `InMemoryResendThrottle` whose interval binds to `PasswordReset:ResendInterval` (default 60 s) so integration tests can shorten it.
- Reset handler order: malformed link → `auth.reset_link_invalid`; weak password → `validation.failed` on `newPassword` (both without a database call). Then, in one `IUnitOfWork` transaction: `FindProviderIdAsync` (null → link invalid), `ResetPasswordAsync`, `RevokeAllAsync`, `ISessionIssuer.IssueAsync`.
- `AccountService.ResetPasswordAsync` sets `EmailConfirmed` before Identity's reset so it is saved in the same update; on failure the user entity is detached so nothing of it is saved later in the request. `InvalidToken` and `ConcurrencyFailure` → `LinkInvalid`; `Password*` → `PasswordRejected`; anything else throws. New log events 2005 (`PasswordResetLinkRejected`), 2006 (`PasswordResetEmailDropped`), 2007 (`PasswordResetEmailSendFailed`), user id only.
- `IPasswordResetEmailQueue`/`PasswordResetEmailQueue` keep the spec names; CA1711 (suffix `Queue`) is suppressed on both with a justification.
- The worker is not registered during build-time `openapi.json` generation (`GetDocument.Insider` starts the host without email settings and the worker needs `IEmailSender`), the same guard the existing options validation uses. It catches every non-cancellation exception, so a send failure never stops the host.
- The client reset calls use their own `PasswordResetClient` on `HttpBackend` (no interceptor), like the refresh call. `checkResetLink` resolves `false` for `auth.reset_link_invalid` and rethrows anything else.
- Also changed: `AuthenticationTests` (the three new anonymous endpoints), `StubAccountService`, `src/server/README.md` (endpoints, Password reset section, settings).
- Review fix: `PasswordResetToken` carries the stored `Email`, and the reset email goes to it, never to the typed address (a U+017F look-alike matches the account through Identity's normalizer).
- Not done: the manual Compose + Mailpit check.

## Spec Change Log

- 2026-11-10: the dependency condition in Decisions is met (1.2-T3, #68 and the 1.3 leftovers are in the base). Code Map updated for the new base: `FixedWindowRateLimitSettings` is gone (use `IIpRateLimitSettings`), policies live in `Api/Extensions/RateLimitingExtensions.cs`, the Provider id comes from `FindProviderIdAsync` (Provider isolation).

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|---|---|---|---|
| 1 | blind | Reset email goes to the typed address, not the stored one; look-alike addresses match the account | high | Reproduced on .NET 10: `victim@ſite.com` (long s) passes `EmailAddressRules.IsValid` and `ToUpperInvariant()` gives `VICTIM@SITE.COM`, so the victim's link is mailed to the attacker's domain (dotless i does not reproduce). Route: patch (send to the stored email). |
| 2 | blind + edge | Worker: a non-cancellation exception during shutdown escapes `ExecuteAsync` and the host logs its message (may contain the address) | low | The catch filter `when (!stoppingToken.IsCancellationRequested)` lets it through and the outer catch takes only `OperationCanceledException`. Route: patch. |
| 3 | blind | "Always `202`" in remarks/README/JSDoc, but a malformed body gets a model-binding `400` | low | Confirmed: the action declares and returns `400` for a missing or non-string body. Route: patch (wording). |
| 4 | blind | `IAccountService.ResetPasswordAsync` doc says the token "Cancels the lookup"; it is only checked at the start | low | Confirmed: the token is not passed to `UserManager`. Route: patch (doc). |
| 5 | verification | No test that `PasswordReset:ResendInterval` = 0 fails at startup | low | True, same gap as the existing `EmailConfirmation` section; misconfiguration only. Rejected: unlikely, and the fix is a new test. |
| 6 | edge | Lookup throws after the throttle slot is taken: 500 and the address stays throttled 60 s | low | True, only during a database outage, which fails every endpoint. Rejected: unlikely, fix adds a branch. |
| 7 | edge + blind | A full queue drops the email after the slot was taken, so a retry within a minute is silent | low | True only with 1000 emails waiting. Rejected: unlikely, fix adds public surface (`Release`). |
| 8 | edge | `check` returns 204 for a user without a Provider, `reset` then fails | false | Unreachable: `AccountService.CreateAsync` saves the user and the Provider in one transaction. |
| 9 | edge | Identity user validation failure on reset becomes a 500 | false | Unreachable: the same validators ran at sign-up and `AllowedUserNameCharacters` is empty; nothing changes the email or user name. |
| 10 | edge + blind | Client `resetPassword` replaces another signed-in user's session without revoking it | low | True, but only if a signed-in user opens a reset link; the T2 page decides whether a signed-in user may open it (guest guard). Rejected here; noted for T2. |
| 11 | blind | Queued emails are lost on shutdown, no draining | low | Accepted risk 8 in the frozen Decisions. Rejected. |
| 12 | blind | Full-queue path is untested | false | `PasswordResetEmailWorkerTests.Full_queue_drops_the_email_and_logs_the_user_id_only_without_throwing` covers it. |
| 13 | blind | The one-transaction guarantee of the reset handler has no failure-injection test | low | True: handler tests use a fake `IUnitOfWork`. Rejected: fix is a new Testcontainers test; `UnitOfWork` rollback itself is covered by 1.3-T2 tests. |
| 14 | blind | No "your password was changed" email to the owner | low | Not a defect of this change; a product choice not in Story 1.4. Deferred as a question for the BA. |
| 15 | blind | No timing evidence for equal response time | low | Roman's decision of 2026-11-10 (frozen) accepts the sub-millisecond difference. Rejected. |
| 16 | blind | Reset handler loads the user twice | false | `FindProviderIdAsync` reads `Providers`, not the user; `ResetPasswordAsync` loads the user once. |
| 17 | blind | Spec ticks every task while the manual Compose check is open | low | Fix edits this build's spec. Rejected; the manual check is step 2 of the session. |

## Verification

**Commands:**
- `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test` in `src/server` (Docker running) -- expected: pass
- `dotnet list package --vulnerable --include-transitive` -- expected: none
- `npm run check`, `npm audit --omit=dev` in `src/client` -- expected: pass

**Manual checks:**
- Compose + Mailpit: request, open link, set password, sign in with new password; old password and old refresh token fail.
