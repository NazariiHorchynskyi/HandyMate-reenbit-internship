---
title: 'gh-23 Password reset endpoints (1.4-T1)'
type: 'feature'
created: '2026-11-06'
status: 'draft'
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
- No code until 1.2-T3 and #68 are merged into `feature/1.2-sign-up`, and Roman has merged 1.2 into 1.3 and 1.3 into 1.4. Then fill in Tasks & Acceptance from the merged code and set `ready-for-dev`.

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Auth/Sessions/SessionIssuer.cs` -- reuse to sign in after reset
- `src/server/ServiceProvider.Application/Auth/Sessions/IRefreshTokenStore.cs` -- `RevokeAllAsync`, first caller
- `src/server/ServiceProvider.Application/Auth/IAccountService.cs`, `Infrastructure/Identity/AccountService.cs` -- add reset methods
- `src/server/ServiceProvider.Infrastructure/Identity/IdentityOptionsSetup.cs` -- set `Tokens.PasswordResetTokenProvider`
- `src/server/ServiceProvider.Api/Controllers/AuthController.cs` -- `SessionResult` pattern (`no-store`)
- `src/server/ServiceProvider.Api/Configuration/FixedWindowRateLimitSettings.cs`, `Api/DependencyInjection.cs` -- add two policies
- 1.2-T3 (Andriy): `EmailConfirmationTokenProvider`, `EmailConfirmationController`, `IClientLinkBuilder` -- patterns to mirror

## Tasks & Acceptance

Filled in after the Design Note decisions are approved.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test` in `src/server` -- expected: pass
- `npm run check` in `src/client` -- expected: pass

**Manual checks:**
- Compose + Mailpit: request, open link, set password, sign in with new password; old password and old refresh token fail.
