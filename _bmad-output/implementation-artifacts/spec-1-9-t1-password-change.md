---
title: '1.9-T1 Password change in account settings'
type: 'feature'
created: '2026-11-16'
status: 'done'
baseline_commit: 'f3a68d131ca3b54ac8ed75c7bb06db1fa3b3e4a5'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story9/design-note-change-password.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A signed-in Provider cannot change their password (issue #46, Story 1.9); P-26 Account has only Sign out.

**Approach:** Implement the approved design note: `POST /api/auth/change-password` (authenticated) that checks the current password, saves the new one, ends every other session, gives this device a new session and emails "Your password was changed"; P-26 gets a read-only Email card and a Change password form per `layouts/account_360.png`.

## Boundaries & Constraints

**Always:**
- Body `{ currentPassword, newPassword }`; user and Provider only from the access token (`UserClaims.TryGetUserId`, `ICurrentProvider`). No `[AllowAnonymous]`; no token → `401 auth.unauthorized`.
- Before any database call, all field errors at once as `400 validation.failed`: empty `currentPassword` → `auth.current_password_wrong`; `newPassword` breaks `PasswordPolicy` → `auth.password_too_weak`; `newPassword` equals `currentPassword` (ordinal) → `auth.password_unchanged`.
- One `IUnitOfWork` transaction: `ChangePasswordAsync` (wrong current → `400 validation.failed`, `currentPassword: auth.current_password_wrong`, nothing changed; never `401`, which would make the client refresh) → `RevokeAllAsync` → `IssueAsync(familyId: null)` → `FindEmailAsync`. After commit only: queue `PasswordChangedEmail` to the stored address. `200` `AuthSessionResponse`, `Cache-Control: no-store`.
- Per-IP policy `RateLimiting:ChangePassword`, 10 per 15 minutes.
- Passwords and email never logged; command and request `ToString` hide them.
- Client: `password-rules.ts` moves to `shared/validation/` (no behaviour change). Form errors appear after the first submit, under each field, focus on the first: per-rule D2 errors (EM13) with the hint kept; "Passwords don't match."; "The new password must be different from the current one.". The confirmation is never sent. Every field has show/hide. Success: store the returned session, clear the fields, toast "Saved.".
- Decided by the human (2026-11-16): endpoint in `AuthController` (design note decision 2, option A); the design note's section 7 proposals hold until the BA answers (send the email; per-rule errors; show the email read-only).

**Never:** Changing the sign-in email. Identity lockout. A per-user rate limit. A migration. Hand-editing `openapi.json` or `api/generated/`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Change | right current, valid new | `200` new session; old password fails sign-in, new works; old refresh tokens `401`; one notice email | N/A |
| Wrong current | wrong current, valid new | `400`, `currentPassword: auth.current_password_wrong` | nothing changed, no email |
| Field errors | current empty, new `abc` | `400`, one error per field | no database call |
| Unchanged | new == current | `400`, `newPassword: auth.password_unchanged` | N/A |
| No token | any | `401 auth.unauthorized` | N/A |
| Too many | 11th request in 15 min | `429` | N/A |
| Client mismatch | confirm ≠ new | "Passwords don't match.", no request | N/A |

</frozen-after-approval>

## Code Map

Server under `src/server/`, "SP." = `ServiceProvider.`; client under `src/client/src/app/`.
- `SP.Application/Auth/PasswordReset/ResetPasswordCommandHandler.cs`, `ResetPasswordCommand.cs` -- model for `Auth/ChangePassword/` (command with `ToString`, outcome with `Session`/`ErrorCode`/`Field`, but a list of field errors; transaction, after-commit enqueue, `[LoggerMessage]` with user id only). Register in `SP.Application/DependencyInjection.cs` (~l.44).
- `SP.Application/Auth/IAccountService.cs`, `AuthErrorCodes.cs` -- add `ChangePasswordAsync` + `ChangePasswordResult { Changed, WrongCurrentPassword, PasswordRejected, UserNotFound }`; two codes.
- `SP.Infrastructure/Identity/AccountService.cs` (~l.156-200) -- mirror `ResetPasswordAsync`: `FindByIdAsync`, `UserManager.ChangePasswordAsync`; on failure detach the user; `PasswordMismatch` → `WrongCurrentPassword`, other `Password*` → `PasswordRejected`, `ConcurrencyFailure` (a parallel change saved first) → `WrongCurrentPassword`, anything else throws; no user → `UserNotFound` (Api answers `401`). Same scoped `AppDbContext` joins the transaction.
- `SP.Api/Controllers/AuthController.cs` -- new action, mapping like `PasswordResetController.cs:84-96`; `Dto/ChangePasswordRequest.cs` like `ResetPasswordRequest.cs`; `Errors/ErrorCodes.cs` references the two codes.
- `SP.Api/Configuration/ResetPasswordRateLimitSettings.cs` -- copy to `ChangePasswordRateLimitSettings`; two lines in `SP.Api/Extensions/RateLimitingExtensions.cs`; README rate-limit and endpoint tables (~l.55-65, ~l.229).
- Tests: `tests/SP.Application.Tests/Auth/PasswordReset/ResetPasswordCommandHandlerTests.cs` (`CountingUnitOfWork`, `RecordingEmailQueue`), `tests/SP.Api.Tests/Controllers/PasswordResetTests.cs` + `PasswordChangedEmailQaTests.cs` (`DatabaseFactoryAsync`, `SignUpAsync`, `WaitForChangedEmailAsync`, rate-limit via `ApiFactory(settings:)`), `tests/SP.Infrastructure.Tests/Identity/AccountServicePasswordResetTests.cs`, `tests/SP.Api.Tests/TestSupport/StubAccountService.cs` (must implement the new method). `AuthenticationTests` anonymous lists stay unchanged.
- `features/auth/shared/password-rules.ts` + spec -- move; importers: `sign-up-page.ts`, `sign-up-validators.ts`, `reset-password-page.ts`.
- `features/auth/reset-password/reset-password-page/*`, `reset-password-errors.ts`, `reset-password.service.ts` -- model for the form, server-error injection (`SERVER_ERROR`), focus, busy state, error mapping.
- `auth/auth.service.ts` -- add `changePassword`; its `authClient` bypasses the interceptor, so use `inject(AuthClient)` (root, intercepted) for this call, then the public `setSession`.
- `features/company-profile/company-profile-form/*` -- card, sticky action bar, `ToastService.show(SAVED_MESSAGE)` pattern; `ToastService` and `CurrentUserService` are provided by `ProviderShell`.
- `features/account/account-page/*` -- spec test "is the only control on the page" must change; `api/error-messages.ts` + spec -- two texts.

## Tasks & Acceptance

**Execution:**
- [x] Application + Infrastructure: codes, port method, `AccountService.ChangePasswordAsync`, `ChangePassword` use case, DI; unit tests for every matrix row (revoke before issue, enqueue after commit only, nothing on failure) and AccountService tests on the container database.
- [x] Api: action, request DTO, `ErrorCodes`, rate-limit settings and policy, README; integration tests for the matrix rows.
- [x] Contract: Release build (rewrites `openapi.json`), `npm run api:generate`, texts in `error-messages.ts`.
- [x] Client: move `password-rules.ts`; `AuthService.changePassword`; `features/account/change-password-form/` (+ validators, errors, service if needed); `account-page` with Email card, form, Sign out; specs.

**Acceptance Criteria:**
- Given the form, when each client-side error is made and **Change password** tapped, then the error shows under its field and focus moves to the first one, with no request sent.
- Given a successful change in one tab, when another tab refreshes, then it keeps working with the new stored refresh token.
- Given the CI checks, when run, then all pass and `openapi.json` and `generated/` are committed.

## Implementation Notes

- **Beyond the spec, decided by the implementation:** the client also refuses an empty current password ("Wrong current password.", no request), the server's text for that case. The hint sits under the confirm field (account_360) and stays linked to New password. **Change password** is inside the card, as in the mockup, not in a sticky action bar.
- **Client files:** `features/account/change-password-form/`, `change-password-validators.ts`, `change-password-errors.ts`, `change-password.service.ts` (busy state, provided by the form); `AuthService.changePassword` uses `inject(AuthClient)` (intercepted) and `setSession`. `errorMessages` is a local copy so `features/account` does not import from `features/auth`.
- **Refresh race (fixed after the follow-up review, 2026-11-16):** the first version stored the new session outside the refresh lock, so a refresh in flight (in another tab, or in this tab for a parallel request) could clear the session at once or store a revoked token over the new one. `AuthService.changePassword` now waits for this tab's refresh, makes the access token valid (refreshing outside the lock), then sends the change and calls `setSession` inside `REFRESH_LOCK_NAME`. Inside the lock the call goes through a bearer client on `HttpBackend` (not the interceptor), so a `401` cannot wait for the lock it holds; a `401` is handled after the lock like the interceptor does (refresh, else P-01). Without Web Locks (old browsers) the race remains, as for refresh itself.
- **Verified in step 3:** covering tests re-run: server `ChangePassword|ErrorCodesTests|AuthenticationTests` Application 20, Infrastructure 7, Api 42, all passed; client account, auth, error-messages, shared/validation: 522 passed. The implementation agent reported the full suites (server 1,207 passed, 10 skipped as before; client `npm run check` 1,311), `dotnet format`, vulnerability check and `npm audit` (high) clean. Manual Compose + Mailpit check not done yet.

- **Follow-up review fixes (2026-11-16, bmad-review adversarial, edge-case and verification-gap lenses):** the refresh race above; a current password longer than `PasswordPolicy.MaxLength` is `auth.current_password_wrong` before any database call; a `200` without a session rejects and keeps the stored token; the Email card shows the address as wrapping text (no second `autocomplete="username"` field, a long address is no longer cut); tests for read-only fields while sending, the full ordered list of P-26 controls, and the detach after a lost parallel change (`Change_lost_to_a_parallel_change_is_not_written_by_a_later_save_in_the_same_scope`, fails without the detach). Deferred: the server-side refresh/revoke race, per-account limit for shared carrier IPs, the lost-response and conflict messages, and an outbox for the notice (`deferred-work.md`).
- **Layout check (2026-11-16):** at 360 px P-26 matches `layouts/account_360.png` (headless Edge screenshot). The unstyled Email card and missing gaps seen in Docker Compose were stale CSS: the `web` dev server on the Windows bind mount did not see the edited `account-page.scss`; `docker compose restart web` fixes it.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap).

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| G1 | Verification gap: `Failed_change_is_not_saved_by_a_later_save_in_the_same_scope` uses `"short"`, which Identity rejects before touching the user, so the detach is never observed | low | patch | Verified at `AccountServiceChangePasswordTests.cs:61-67`. Only `ConcurrencyFailure` leaves the user modified; no caller saves after a failure today. Fix: name the test for what it shows. |
| G2 | Verification gap: `ChangePasswordService` busy guard has no test; the form test is held by the disabled button | low | patch | Verified: no `change-password.service.spec.ts`; every sibling service has a busy test (`sign-up.service.spec.ts:81-91`). |
| R1 | Blind + edge: a refresh in flight (another tab) while the change commits can store the revoked refresh token over the new one, so this device is signed out at its next refresh; the two-tab AC test is sequential | low | rejected | Real, already in Implementation Notes. Needs a refresh answer to land after the change answer (refresh runs about once an hour); the user signs in again with the new password. The fix (Web Lock around a call whose interceptor may itself take the lock) adds coordination code with a deadlock risk. |
| R2 | Blind: `ConcurrencyFailure` from an unrelated user-row update shows "Wrong current password." | low | rejected | Real only when another write to the same user row races the change (confirm email at the same instant); the mapping is the one the spec chose. A new result and branch is added complexity for a rare case. |
| R3 | Blind + edge: the `autocomplete="username"` email is outside the change-password `<form>`, so password managers may not tie the new password to the account | low | patch | Verified: the email input is in `account-page.html`, the form in `change-password-form.html`. A hidden read-only username input inside the form, filled from `CurrentUserService`, is a direct addition with no new component input. |
| R4 | Blind: `.claude/rules/client.md` / `server.md` not updated; `shared/` "no business logic" rule vs `shared/validation/password-rules.ts` | low | defer | Real; fix edits agent-context files. Done in CLAUDE.md Flow step 3 after this build. |
| R5 | Blind: `.card` styles copied in three places | low | rejected | Developer-only duplication of five declarations; extracting a mixin touches the Company profile too. |
| R6 | Blind: the Email card has no loading or error state | low | rejected | The shell loads `GET /api/me` before the page is usually reached; an empty read-only field for a moment harms nothing. A skeleton and error branch is added complexity. |
| R7 | Blind: log text "every other session is signed out" overstates (access tokens live up to 1 hour) | low | patch | Verified in `ChangePasswordCommandHandler.cs`; a direct text correction. |
| R8 | Blind: no client test for a 401 on change-password (interceptor retry, destroyed form) | low | rejected | The interceptor's refresh-and-retry is generic and tested in `auth.interceptor.spec.ts`; the destroyed branch is reached only by navigating away mid-request. |
| R9 | Blind + edge: the guessing limit is per IP, not per account | false | rejected | Out of scope by intent: the frozen block lists "A per-user rate limit" under Never (design note decision 3). |
| R10 | Blind: the notice uses `IPasswordResetEmailQueue` and repeats the reset handler's enqueue block | low | rejected | Reuse was the agreed design (1.4-T3 decision 5, design note decision 4); a rename and helper is a refactor of 1.4 code with no user harm. |
| R11 | Blind: `Task.Delay(300)` to prove no extra email; default-limit test does not check the window; the parallel test does not check the winner's password | low | rejected | The fixed wait is the existing pattern (`AccountNotFoundQaTests.NoEmailWait`); the window is the settings default shared with every other policy; the winner's hash is covered by the single-change tests. |
| E1 | Edge: the response is lost after the server committed (status 0); the user sees "no connection" and the stored refresh token is already revoked | low | rejected | Real but needs a network drop between commit and response; the user is sent to sign-in at the next refresh and signs in with the new password. A special status-0 branch is added complexity. |
| E2 | Edge: if the form is destroyed while the request is in flight, a successful change shows no "Saved." | low | patch | Verified: `send()` returns before `toast.show` when `destroyRef.destroyed`; `ToastService` lives in `ProviderShell`, which outlives the page. Direct reorder. |
| E3 | Edge (claim): other devices keep a valid access token up to 1 hour after the change | low | defer | Real and pre-existing: the same as after a reset (1.4-T1 risk 2, design note risk 2); the security stamp is not checked per request. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker running); `openapi.json` stable on a second build.
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: nothing.
- `cd src/client && npm run api:generate && npm run check && npm audit --audit-level=high` -- expected: pass.

**Manual checks:**
- Compose + Mailpit: change the password on P-26 at 360 px; "Saved." shows, still signed in, notice in Mailpit; a second browser is sent to sign-in at its next refresh.
