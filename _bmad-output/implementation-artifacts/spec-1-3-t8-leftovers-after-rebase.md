---
title: '1.3-T8 Leftovers after rebasing 1.3 onto 1.2'
type: 'feature'
created: '2026-11-10'
status: 'done'
baseline_commit: '4c84f52240d28b61395892a92351e80ccf1d3b85'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story3/design-note-post-merge-leftovers.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** After 1.3 was rebased onto 1.2, resend still takes an email and is anonymous, `GET /api/me` and the email banner do not exist, confirmation links die with the container (Data Protection keys on its disk), Sign out is unreachable, and two review comments are open.

**Approach:** One change, all eight items from the issue, as the design note describes: authorized no-body resend, `GET /api/me`, Data Protection keys in SQL wrapped by a Key Vault key, `QueryHelpers.AddQueryString`, DI extensions in separate files, `CurrentUserService` plus a banner source in `ProviderShell`, `confirm-email` in `SESSION_PATHS`, Sign out on More and `HomePage` deleted.

## Boundaries & Constraints

**Always:** the user comes from the `sub` claim; resend answers `202` whatever happens (D6) and keeps the per-IP limit and the one-email-per-minute throttle; `GET /api/me` sends `Cache-Control: no-store`; `confirm-email` stays anonymous; only `confirm-email` goes into `SESSION_PATHS` (`resend-confirmation` needs the token); one constant `SetApplicationName` for every environment; keys are wrapped only when `DataProtection:KeyVaultKeyUri` is set (not in Compose); the one-line `<remarks>` rule and a regenerated `openapi.json` and `api-client.ts` (never hand-edited); the `DependencyInjection.cs` move is its own commit; the migration timestamp is after `AddRefreshTokens`; `dotnet format`, `npm run check` and the other design-note checks pass.

**Never:** the Payment and Read-only banners, the Account screen (1.9), password reset (1.4), a toast, `/api/me` refresh on tab focus; Bicep role assignment for `Key Vault Crypto User` (an administrator does it once, documented in `infrastructure/README.md`); logging the email, token or link; deferring any item to `deferred-work.md`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Resend, signed in | token, unconfirmed user | `202`; one email to the `sub` user's address | N/A |
| Resend, no token | none | `401` `auth.unauthorized` | N/A |
| Resend, nothing to do | confirmed or deleted user, or inside the 60 s throttle | `202`, no email | N/A |
| Me | valid token | `200 { email, emailVerified }`, `no-store` | no token: `401` |
| Link round trip | token with `+`, `/`, `=` | `confirm-email` accepts it | N/A |
| Restart | link made before, new container or a second API on the same database | link still confirms | key or role missing in Azure: `500`, logged; sign-in unaffected |
| Banner | `/api/me` loading, `emailVerified: true` / `false` | none / none / "Confirm your email" with **Resend confirmation** | `/api/me` fails: no banner |
| Resend click | banner action | `resend-confirmation` with token, then `/api/me` reloaded | error goes to `ErrorHandler`, banner stops being busy |
| Sign out | More button | `AuthService.signOut()`; shell and service destroyed | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Api/Controllers/EmailConfirmationController.cs` -- class-level `[AllowAnonymous]` to move onto `confirm-email`; resend takes the user from `sub`.
- `src/server/ServiceProvider.Api/Dto/ResendConfirmationRequest.cs`, `Application/Auth/ResendConfirmation/*` -- body DTO to delete; command and handler take a user id and look the email up; handler test file beside them.
- `src/server/ServiceProvider.Application/Auth/IAccountService.cs`, `Infrastructure/Identity/AccountService.cs` -- add the lookup of email and `EmailConfirmed` by user id (used by `/api/me` and resend).
- `src/server/ServiceProvider.Api/Controllers/AuthController.cs` -- pattern for `Cache-Control: no-store`; new `MeController` and `MeResponse` go beside it.
- `src/server/ServiceProvider.Api/Auth/JwtBearerOptionsSetup.cs` -- `MapInboundClaims = false`, so the user id is `sub`; `tests/.../TestSupport/ProtectedProbeController.cs` reads it the same way.
- `src/server/ServiceProvider.Infrastructure/Client/ClientLinkBuilder.cs` -- replace the hand-built query with `QueryHelpers.AddQueryString`; test `ClientLinkBuilderTests.cs`.
- `src/server/ServiceProvider.Api/DependencyInjection.cs` -- split out forwarded headers, JWT, rate limiting and health endpoints into separate files; `AddPresentation`/`UsePresentation` stay.
- `src/server/ServiceProvider.Infrastructure/DependencyInjection.cs` (`services.AddDataProtection()`), `Persistence/AppDbContext.cs`, `Persistence/Migrations/` (last: `20261104184417_AddRefreshTokens`), `Directory.Packages.props`, `*.Infrastructure.csproj` -- keys in SQL + Key Vault wrapping.
- `infrastructure/modules/key-vault.bicep`, `container-apps.bicep`, `main.bicep`, `staging.bicepparam`, `infrastructure/README.md`; `docker-compose.yml`, root `README.md`, `src/server/README.md` -- key resource, `DataProtection__KeyVaultKeyUri`, the admin role step.
- `docs/design/epic1/story2/design-note-email-verification-and-resend.md` (Estimate line) -- name only `confirm-email`.
- `src/client/src/app/auth/auth.interceptor.ts` (+spec) -- `SESSION_PATHS`.
- `src/client/src/app/layout/provider-shell/provider-shell.ts` -- `providers` for the service and the banner source; `shared/ui/banner/app-banner.ts` documents the multi provider.
- `src/client/src/app/features/more/more-page/*`, `app/home/*` (delete) -- Sign out button (the `HomePage` code is the model); no `HomePage` import may remain.
- `src/client/src/app/features/auth/sign-in/sign-in.service.ts`, `auth/guest.guard.ts` (merged 1.3-T3, #79) -- the real P-01 replaced the placeholder `sign-in/sign-in-page.ts`; sign-in navigates to `/` (new shell, so `/api/me` loads for the new user); `guestGuard` on `/sign-in` and `/sign-up` lets a signed-out user in after Sign out. `verify-email` keeps no guard. Model for the service style: `firstValueFrom`, no timeout.
- `src/client/src/app/app.routes.spec.ts`, `layout/provider-shell/provider-shell.spec.ts` -- they open the shell with `HttpTestingController`; the shell now calls `/api/me`, so they must flush or stub it.

## Tasks & Acceptance

**Execution:**
- [x] Server `Api`, `Application`, `Infrastructure` -- resend authorized without body; `GET /api/me`; handlers, controller attributes and one-line remarks -- items 1 and 2.
- [x] Server tests -- every server row of the matrix (resend `401`/`202`, only the `sub` user's email, `confirm-email` anonymous, `/api/me`, `+/=` round trip, a token valid in a second service provider on the same database) -- existing tests pass unchanged.
- [x] `ClientLinkBuilder.cs` and the DI files -- `AddQueryString`; the four extensions in their own files, in a separate commit -- items 4 and 5.
- [x] Data Protection -- `DataProtectionKeys` table via `IDataProtectionKeyContext`, migration, `SetApplicationName`, optional Key Vault wrapping, test -- item 3.
- [ ] Bicep, compose, READMEs, 1.2-T3 note -- key `data-protection` (RSA, `wrapKey`/`unwrapKey`), API setting, manual admin role step, `what-if` against the existing key.
- [x] `openapi.json`, `api-client.ts` -- regenerated (`npm run api:generate`).
- [x] Client -- `CurrentUserService`, banner source, `SESSION_PATHS`, More Sign out button, `HomePage` removed, specs for each matrix row; existing shell and route specs updated for the `/api/me` call -- items 6 to 8.

**Acceptance Criteria:**
- Given sign-up in Compose, when the user clicks **Resend confirmation**, opens the Mailpit link and presses **Continue**, then the banner is gone; `docker compose restart api` between sending and opening keeps the link valid.
- Given the API restarted or scaled to zero in staging, when a link made before is opened, then it confirms (needs the key and the role).
- Given Sign out on More, when pressed, then the sign-in screen opens (`guestGuard` lets the signed-out user in) and signing in as another user shows that user's banner state, not the old one.

## Implementation Notes

The forwarded-headers, JWT, rate-limit and health extensions moved in commit `53d4db6` (its own commit, as required); everything else is uncommitted.
- Resend is authorized with no body (`ResendConfirmationCommand(UserId)`, `IAccountService.FindEmailAsync`); a deleted or confirmed user is skipped before the throttle, so such a request does not use up the one-email-per-minute slot. `GET /api/me` (`MeController`, `GetMeQueryHandler`) also answers `401` for a deleted user.
- Keys: table `DataProtectionKeys`, migration `20261110114101_AddDataProtectionKeys`, application name constant `ServiceProvider`, wrapping only when `DataProtection:KeyVaultKeyUri` is set. During build-time `openapi.json` generation an ephemeral provider is used (no database there). `Azure.Extensions.AspNetCore.DataProtection.Keys` is pinned to 1.6.1: 1.6.5 needs Azure.Core 1.63, which breaks the build with Azure.Identity 1.17.1.
- Deviation: Bicep parameter `wrapDataProtectionKeys` (default and staging value `false`) gates the API setting until an administrator assigns `Key Vault Crypto User`; with `false` staging stores the keys unwrapped in SQL (they still survive restarts). Flip it to `true` after the role exists.
- Existing tests changed because the resend contract changed: the anonymous `{ email }` cases in `EmailConfirmationTests` were rewritten, `resend-confirmation` left the anonymous list in `AuthenticationTests`, `app.routes.spec.ts` and `provider-shell.spec.ts` answer `/api/me`. `TestSupport/StubAccountService` lets some Api tests run without a database.
- The `+`, `/`, `=` round trip is covered by `ClientLinkBuilderTests` (escaping and parsing back) and by following the real emailed link in `EmailConfirmationTests`, not by a fixed token through the API.
- Not run (no Docker, no Azure access): the Compose browser flow and `docker compose restart api`, `az deployment group what-if` against the existing key, the staging role assignment and scale-to-zero check. The Key Vault wrapping itself is not exercised by a test (only that the encryptor is or is not configured). The Bicep task stays unchecked until `what-if` is run.
- Verified in step 3: `dotnet test` (Api 116, Application 120, Infrastructure 146 with 1 Mailpit skip, Architecture 8, Domain 6; LocalDB with migrations) and `npm run check` pass.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap; verification-gap found nothing).

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | Blind: stray git warnings inside README and `openapi.json` | false | rejected | `grep` of README, src, infrastructure, docs and compose finds no such text; the warnings came from the diff command's stderr. |
| 2 | Blind: no line-ending policy (`.gitattributes`) | false | rejected | No harm named; the warnings are this machine's autocrlf setting and the repo already handles it (one-line remarks). |
| 3 | Blind: a signed-out user with a bad link cannot get a new one | false | rejected | Design note data flow: the link page offers Continue, then sign-in, then the banner's Resend; resend authorized is the intent. |
| 4 | Blind: resend limit per IP, no limit on `/api/me` | false | rejected | Design note risk 5 says the limit stays per IP; a limit on `/api/me` is not in the intent. |
| 5 | Blind and edge: old unwrapped keys stay active after wrapping is on; a missing role stays hidden until rotation | medium | patch | Data Protection wraps only new keys; the README step 3 claim of an immediate `500` is wrong. Fix: README steps. |
| 6 | Blind and edge: turning wrapping off or disabling the key orphans wrapped keys | low | patch | Real but only on a deliberate change; grouped with 5, documentation only. |
| 7 | Blind: sign-up on a missing role or key is undocumented and untested | medium | patch | The dispatcher swallows only `EmailSendException` and `SignUpCommandHandler` calls it unguarded, so a key failure gives `500` after the account is saved. Fix: guard in the sign-up handler, a test. |
| 8 | Blind: no feedback after Resend, no reload on focus | false | rejected | A toast and refresh on focus are excluded by the intent; the matrix says errors go to `ErrorHandler`. |
| 9 | Blind: `reload()` swallows failures, no retry | false | rejected | Matrix: `/api/me` fails, no banner; the next shell start asks again. |
| 10 | Blind: verification enforced only in the client | false | rejected | Send gating is Epic 5; not in this task's intent. |
| 11 | Blind: inline `DefaultAzureCredential` | false | rejected | Same pattern as the existing ACS client (`CreateAcsClient`, `AZURE_CLIENT_ID`). |
| 12 | Blind: `DataProtectionSettings` is not bound or validated | low | rejected | Cosmetic; the URI is validated where it is read; no caller can diverge. |
| 13 | Blind: weak tests (URI not checked, `UserClaims`, package pin guard) | low | rejected | The Azure encryptor is internal so the URI cannot be read; `UserClaims` is one line; verification-gap found no gap. |
| 14 | Edge: require the key URI outside development | false | rejected | The intent makes it optional and `wrapDataProtectionKeys=false` is the documented staging state; a guard would stop staging. |
| 15 | Edge: empty email makes resend `500` | false | rejected | Sign-up validates the email; no such user row can be created. |
| 16 | Edge: two `reload()` calls can overlap | false | rejected | The banner shows only after the first reload ends, and a busy banner blocks a second click, so they cannot overlap. |
| 17 | Edge: the `401` of `/api/me` has no `no-store` | low | rejected | Browsers do not cache a `401` without cache headers; negligible. |
| 18 | Edge: resend `500` on database or key faults, not always `202` | false | rejected | The matrix lists `500` for a missing key or role; a database fault is a `500` everywhere. |
| 19 | Edge: no test that a deleted and a confirmed user get identical `202` responses | low | rejected | Both tests assert `202` and no email; the endpoint returns one `Accepted()` for both.

Patches for rows 5, 6 and 7 were applied (sign-up guard with two tests, README steps 3 and 4 and the fallback paragraph); `dotnet format --verify-no-changes` and the whole server test run passed again (Application 122, Infrastructure 146 with 1 skip, Api 116, Architecture 8, Domain 6). Nothing deferred.

## Design Notes

Alternatives for the keys (SQL + Key Vault chosen; Blob and unwrapped SQL rejected) are in the design note, section 3. **Fallback:** Blob Storage only if the role cannot be assigned in time. Failures of the banner's resend show no message (a toast is out of scope); they go to `ErrorHandler`. Two open items in `deferred-work.md` apply here and are not fixed by this task: the app-wide request timeout (`/api/me` and resend have none, like sign-in and sign-up) and keeping focus on working buttons (the banner action is disabled while busy, as today).

## Verification

**Commands:**
- `cd src/server && dotnet format --verify-no-changes && dotnet build && dotnet test` (Compose database) -- expected: pass; then `dotnet list package --vulnerable`.
- `cd src/client && npm run check && npm audit --omit=dev` -- expected: pass.
- `az bicep lint`, `az bicep build` on `infrastructure/main.bicep` -- expected: no errors (`what-if` needs Azure access).

**Manual checks:**
- Compose and browser flow in the acceptance criteria, and sign out from More.
- Staging (key, role, scale to zero) after the administrator assigns the role.
