# Design Note: issue and handle the session token (1.3-T2)
Story: [1.3-T2 session token](https://github.com/Reenbit/camp-2026-mmartsinko/issues/17) (Story 1.3 "Sign in, sign out and session handling")
Author: Roman Melnychuk   Date: 2026-11-04
Status: approved by Roman on 2026-11-04 (with the section 5 and section 8 changes). PR 1 (server) implemented and checked in Docker Compose, waiting for review (PR into `feature/1.3-sign-in`, branch `task/session-token-#17`). PR 2 (client) implemented and checked in the browser, branch `task/session-token-client-#17`; it targets `feature/1.3-sign-in` after PR 1 is merged.
Progress: step 1 (JwtBearer validation and the fallback policy), step 2 (`RefreshTokens` table), step 3 (`RefreshTokenStore` and `RefreshTokenRedeemer`), step 4 (`SessionIssuer`, `AuthSessionResponse`, sign-up through `SessionIssuer`) and step 5 (sign-in, refresh, sign-in rate limiter) done for PR 1; client steps 1 (`TokenStorage`, `AuthService`), 2 (interceptor) and 3 (guard, routes, placeholder pages) done for PR 2; results in section 5.

Issue text: JWT access token with a refresh token. The access token is valid for 1–2 hours; the refresh token for at most 7 days. Client: an HTTP interceptor refreshes the access token and route guards protect the pages; when refreshing fails, go to P-01.

Sources: Story 1.3 in `epics.md`; D4 (access token 1–2 hours, refresh token at most one week) and D6 (never say which of email or password is wrong) in `Decisions_meeting_2026.10.30.md`; P-01 and "Session expired" in `EXPERIENCE.md`; the 1.2-T1 Design Note (`docs/design/epic1/story1/design-note-sign-up-endpoint.md`).

## 1. What this touches
Starting point: sign-up returns a 1-hour access token; there are no refresh tokens; incoming tokens are not validated (no `AddAuthentication`, `AddJwtBearer` or `[Authorize]`); there is no sign-in endpoint; the client has no routes.

**Assumption for the team:** no other card on the board creates `POST /api/auth/sign-in`, so this task does. 1.3-T3 (#18) builds the P-01 sign-in screen on top of it.

Server:
- `ServiceProvider.Application`:
  - `Auth/Sessions/ISessionIssuer` + `SessionIssuer`: **the one place that issues a token pair** (access token from `ITokenService` + a new refresh token from `IRefreshTokenStore`). Sign-up, sign-in and refresh all call it, so token issuing is defined once (decision 6).
  - `Auth/Sessions/AuthSession` record: `AccessToken`, `AccessTokenExpiresAt`, `RefreshToken`, `RefreshTokenExpiresAt`. Replaces `SignUpResponse`.
  - `Auth/Sessions/IRefreshTokenStore` (port, simple storage operations only): `CreateAsync(userId, familyId, utcNow, expiresAt)` (creates and returns the token once), `FindAsync(token)`, `TryMarkUsedAsync(tokenId)` (atomic), `RevokeFamilyAsync(familyId)`, `RevokeAllAsync(userId)` (no caller yet: the place for sign-out 1.3-T6 and "sign out other sessions after a password change" in Story 1.9).
  - `Auth/Sessions/RefreshTokenRedeemer`: the rules of using a token (unknown, expired, revoked, reuse within or after the grace period, lost race), returning `Redeemed(userId, familyId)`, `Invalid` or `ReuseDetected`. In Application, not in the store, so every rule is unit-tested without a database; the store is tested against SQL Server.
  - `Auth/SignIn/SignInCommand` (`Email`, `Password`, `ToString` without the password) + `SignInCommandHandler` → `SignInResult` (an `AuthSession`, or `auth.invalid_credentials`).
  - `Auth/Refresh/RefreshSessionCommand` (`RefreshToken`) + `RefreshSessionCommandHandler` → a new `AuthSession`, or `auth.refresh_token_invalid`.
  - `IAccountService.FindByCredentialsAsync(email, password)` → `AccountIds(UserId, ProviderId)` or null; `FindProviderIdAsync(userId)` for refresh.
  - `Persistence/IUnitOfWork` (port): runs the two writes of a refresh in one transaction; `Infrastructure/Persistence/UnitOfWork` implements it with an EF Core transaction.
  - `Auth/Sessions/AuthSessionResult`: a session or one error code; shared by sign-in and refresh.
  - `AuthErrorCodes`: new `InvalidCredentials` (`auth.invalid_credentials`, the string already published in `ErrorCodes`, moved here so the handler can return it) and `RefreshTokenInvalid` (`auth.refresh_token_invalid`).
  - `SessionPolicy` constants: `RefreshTokenLifetime = 7 days` (D4), `RefreshReuseGracePeriod = 30 seconds` (decision 4). Constants, not settings, like `AccessTokenLifetime`, so configuration cannot make them longer.
- `ServiceProvider.Infrastructure`:
  - `Identity/RefreshToken` entity and `RefreshTokenConfiguration`: table `RefreshTokens` (section 2, decision 3). Migration `AddRefreshTokens`.
  - `Auth/RefreshTokenStore : IRefreshTokenStore`: random token, SHA-256 hash, atomic "mark as used" and revoke with `ExecuteUpdateAsync`; logs a warning (ids only) when a family is revoked.
  - `AccountService.FindByCredentialsAsync`: `UserManager.FindByEmailAsync` + `CheckPasswordAsync`; for an unknown email it still hashes a dummy password so both failures take about the same time (D6, no timing hint).
- `ServiceProvider.Api`:
  - `Auth/JwtBearerOptionsSetup`: validation parameters from `JwtSettings` (issuer, audience, the same key, lifetime, only HS256, `ClockSkew` 30 seconds instead of the default 5 minutes, `MapInboundClaims = false` so `sub` stays `sub`). First placed in Infrastructure; moved to the Api because JwtBearer needs the ASP.NET Core framework, and the migration bundle built from Infrastructure runs on the plain `dotnet/runtime` image (the migrator stopped starting).
  - `AddAuthentication().AddJwtBearer()` and `AddAuthorization` with a **fallback policy "authenticated user"**: every endpoint is protected unless it says `[AllowAnonymous]`. Anonymous: `POST /api/auth/sign-up`, `/sign-in`, `/refresh`; `GET /api/status`; `/health/live`, `/health/ready`; OpenAPI and Swagger UI (Development only). `UseAuthentication()` / `UseAuthorization()` after CORS and before the rate limiter.
  - `401` from JwtBearer is written as `ApiProblemDetails` with code `auth.unauthorized` (`OnChallenge`), so every error body has a code; `WWW-Authenticate: Bearer` stays.
  - `AuthController`: `POST /api/auth/sign-in` (`Dto/SignInRequest`: `email`, `password`) and `POST /api/auth/refresh` (`Dto/RefreshRequest`: `refreshToken`); both `200` with `Cache-Control: no-store`. Sign-up keeps `201`.
  - `Dto/AccessTokenResponse` → renamed `AuthSessionResponse` with `accessToken`, `accessTokenExpiresAt`, `refreshToken`, `refreshTokenExpiresAt` (additive for sign-up; no client code uses the old name yet, so renaming now is free).
  - Rate limiter policy `sign-in` (`RateLimiting:SignIn`, decision 5), with its own counters; the settings implement `IIpRateLimitSettings` from 1.2, like sign-up (changed from a shared base class `FixedWindowRateLimitSettings` during the rebase in 1.3-T7); `ErrorCodes`: `Unauthorized`, `RefreshTokenInvalid`; `InvalidCredentials` now references `AuthErrorCodes`.
  - `openapi.json` regenerated.

Client (`src/client/src/app/`):
- `auth/token-storage.ts`: reads and writes the refresh token (decision 1); the access token stays in memory only. One small class, so moving to a cookie later changes only this file and the refresh call.
- `auth/auth.service.ts` (signals): `session` state, `setSession(response)`, `refresh()` (single flight, decision 4), `clear()`, `redirectToSignIn()` (the place 1.3-T4 extends with the message and the return URL). The refresh call uses an `HttpClient` built on `HttpBackend`, so it does not pass through the interceptor.
- `auth/auth.interceptor.ts` (`HttpInterceptorFn`): adds `Authorization: Bearer`; refreshes first if the access token is known to be expired; on `401` refreshes once and repeats the request; parallel requests wait for the same refresh; when refreshing fails → `clear()` + `redirectToSignIn()`. Requests without a token (sign-up, sign-in, refresh, status) pass through untouched.
- `auth/auth.guard.ts` (`CanMatchFn`): access token valid → allow; refresh token present → refresh, then allow; otherwise → `UrlTree` to `/sign-in`.
- `app.routes.ts`: `/sign-in` → a placeholder P-01 page (1.3-T3 replaces it); `''` → a placeholder home page behind the guard (Story 1.6 builds the shell); `**` → `''`.
- `app.config.ts`: `provideHttpClient(withInterceptors([authInterceptor]))`. The NSwag client is generated with the `Angular` template and uses `HttpClient`, so the interceptor sees its calls.
- `api/error-messages.ts`: texts for `auth.unauthorized` and `auth.refresh_token_invalid` (the compiler requires a text for every code). `auth.invalid_credentials` becomes "That email and password don't match." (EXPERIENCE.md P-01).
- Regenerated `api/generated/api-client.ts`.

Not in scope (other cards; a clear place is left for each):
- Sign-in screen and its validation: 1.3-T3 (#18). Here only a placeholder page.
- "Please sign in again. Your drafts are saved." and returning to the same screen: 1.3-T4 (#19). Here `redirectToSignIn()` has no message and no return URL.
- Data isolation between Providers: 1.3-T5 (#20). The `provider_id` claim is already in the token.
- Sign out: 1.3-T6 (#21): an endpoint calling `IRefreshTokenStore` revoke + `AuthService.clear()`. Revoking other sessions after a password change: Story 1.9 (`RevokeAllAsync`).
- Blocked accounts (FR-63): sign-in and refresh will check the flag when it exists.

## 2. Data flow
**Sign-in** (`POST /api/auth/sign-in`, anonymous, rate limited):
1. Rate limiter `sign-in` (per IP) → over the limit `429 rate_limit.exceeded` with `Retry-After`.
2. `SignInCommandHandler`: trims the email. An empty email or password, or one longer than the limits (256 / 128), is treated as wrong credentials without a database call: no field errors, so the response never hints at what was wrong (D6). The screen checks the format itself (1.3-T3).
3. `IAccountService.FindByCredentialsAsync`: user by normalized email, then `CheckPasswordAsync` (PBKDF2). Unknown email or wrong password → `401 auth.invalid_credentials`, same body and about the same time.
4. Success → `SessionIssuer.IssueAsync(userId, providerId)` → `200` `AuthSessionResponse`, `Cache-Control: no-store`.

**Sign-up**: unchanged until success; then the same `SessionIssuer` → `201` with both tokens.

**Refresh** (`POST /api/auth/refresh` `{ refreshToken }`, anonymous):
1. The store hashes the token (SHA-256) and finds the row by `TokenHash`.
2. Not found, expired, or revoked → `401 auth.refresh_token_invalid`.
3. Already used:
   - used less than 30 seconds ago (grace period, decision 4): `401 auth.refresh_token_invalid`, nothing else changes. The client re-reads storage, where the other tab has already saved the new token.
   - used earlier: treated as a stolen token: every token of the same family (the same sign-in) is revoked, then `401`. Logged without the token.
4. Unused: one atomic `UPDATE RefreshTokens SET UsedAt = @now WHERE Id = @id AND UsedAt IS NULL AND RevokedAt IS NULL` (EF `ExecuteUpdateAsync`); 0 rows changed means a parallel request won → the "already used" path. 1 row → `SessionIssuer` issues a new pair in the same family; the new refresh token is valid 7 days from now (sliding, D4 "after 7 days of inactivity, sign in again"). `200` `AuthSessionResponse`.

**Any other request**: JwtBearer validates the signature, issuer, audience and lifetime (±30 s). Missing or invalid → `401 auth.unauthorized`. Valid → the controller reads `sub` and `provider_id`.

**Table `RefreshTokens`**: `Id` (GUID v7), `UserId` (FK `AspNetUsers`, cascade delete), `FamilyId` (GUID, one per sign-in), `TokenHash` (`binary(32)`, unique index), `CreatedAt`, `ExpiresAt`, `UsedAt` (null), `RevokedAt` (null), all UTC `datetimeoffset`. Indexes on `UserId` (from the foreign key, for `RevokeAllAsync`) and `FamilyId` (revoking a family when reuse is detected). Old rows are not cleaned up in this task (follow-up: delete rows expired more than 30 days ago).

**Token format**: 32 random bytes (`RandomNumberGenerator`), Base64Url (43 characters). Only the SHA-256 hash is stored; a database leak does not give working tokens.

**Client**:
1. After sign-in or sign-up: `AuthService.setSession(response)`: access token and its expiry in memory, refresh token in storage.
2. App start (page reload): no access token in memory → the guard calls `refresh()` with the stored refresh token → new pair → page opens. No refresh token → `/sign-in`.
3. Request: interceptor adds the token; if `accessTokenExpiresAt` is already passed it refreshes first (saves a `401` round trip).
4. `401` on a request that carried a token → `refresh()` (one shared call for all waiting requests and, through the Web Locks API, for all tabs) → repeat the request once with the new token. A second `401` is returned to the caller as is (no loop).
5. Refresh fails (`401`) → `clear()`, `redirectToSignIn()` → `/sign-in`. A network error during refresh is not a sign-out: the error goes to the caller and the tokens stay.

| Case | Status | `code` |
|---|---|---|
| Wrong email or password (also empty or too long) | 401 | `auth.invalid_credentials` |
| Refresh token unknown, expired, revoked or already used | 401 | `auth.refresh_token_invalid` |
| Missing or invalid access token | 401 | `auth.unauthorized` |
| Too many sign-in attempts | 429 | `rate_limit.exceeded` |
| Unreadable body | 400 | `validation.failed` (existing handler) |

## 3. Alternatives
### Decision 1: where the client keeps the refresh token
Hosting fact: in Azure the web app (Static Web Apps, `*.azurestaticapps.net`) and the API (Container Apps, `*.azurecontainerapps.io`) will probably be on different sites, and iPhone Safari blocks third-party cookies (ITP). **Question for Nazarii (1.1-T7):** will the web app and the API share one site (a custom domain such as `app.example.com` + `api.example.com`, or the API proxied under the web app's origin)?

#### Option A: HttpOnly, Secure, SameSite cookie set by the API
- Pros: JavaScript cannot read the token, so an XSS bug cannot steal it.
- Cons: on different sites Safari does not send it at all, so every iPhone user would be signed out each hour; needs `SameSite=None`, CORS with credentials and CSRF protection for `/refresh`; depends on a hosting decision that is not made yet.

#### Option B: `localStorage`, access token in memory only
- Pros: works with any hosting and in Safari; simple; tabs share it; survives closing the browser (Story 1.3 "stay signed in on my phone").
- Cons: an XSS bug can read it. Mitigations: Angular escapes templates by default, no `innerHTML`/`bypassSecurityTrust*`, a Content Security Policy at hosting (1.1-T7), rotation with reuse detection (a stolen token is killed as soon as one of the two uses it again), 7-day maximum.

#### Option C: `sessionStorage`
- Pros: cleared when the tab closes.
- Cons: the user signs in again every time the PWA or tab is reopened, against the story; not shared between tabs.

### Decision 2: access token lifetime
- **Keep 1 hour:** matches D4 and the story text ("access token (1 hour)"); already in code and tests; a stolen access token works at most 1 hour, and sign-out (1.3-T6) cannot cancel it earlier. Cost: one refresh call per hour of use.
- **2 hours:** half the refresh calls, but a longer window for a stolen token. Nothing in the product needs it.

### Decision 3: how refresh tokens are stored, and reuse of a rotated token
Storage:
- **SHA-256 of a 32-byte random token:** the token has 256 bits of randomness, so a fast hash is safe (brute force is impossible) and the lookup is one indexed query.
- PBKDF2/Identity hash: made for low-entropy passwords; too slow for a token checked every hour, and a salted hash cannot be looked up by index.
- Plain text: a database leak gives working sessions. Not acceptable.

Reuse of an already rotated token:
- **Revoke the whole family** (OAuth 2.0 Security BCP): an attacker and the real user cannot both keep using a stolen token; the next refresh by either signs both out.
- Only reject that one request: simpler, but the attacker who refreshed first keeps a working session for up to 7 days.

### Decision 4: two tabs refreshing at the same moment
Both tabs hold the same refresh token. With rotation and family revocation, the second refresh would look like theft and sign the user out everywhere.
- **Client:** inside one tab, one shared refresh call (a single promise). Between tabs, `navigator.locks.request('auth-refresh', …)` (Web Locks API, Safari 15.4+): the second tab waits, then re-reads storage; if the token changed, it uses it instead of calling the server.
- **Server:** a 30-second grace period: a token reused within 30 seconds of its rotation gets `401` without revoking the family. Covers browsers without Web Locks and a slow network.
- Alternative (rejected): return the same new pair to the second caller. Needs the new token stored in a readable form, which decision 3 forbids.

### Decision 5: rate limiting for sign-in
- **A `sign-in` fixed-window policy per IP, like `sign-up`:** `RateLimiting:SignIn`, default 20 attempts per 15 minutes (failed ones count too), configurable per environment, same `429` body and `Retry-After`. Slows down password guessing and email checking.
- Identity account lockout (per account after N failures): stops guessing one account from many IPs, but anyone can lock a real user out by typing wrong passwords. Not now; can be added later if needed.
- `/refresh` is not rate limited: its token cannot be guessed (256 bits), and a page with several tabs refreshes often.

### Decision 6: the mentor may still change sign-up
**Resolved on 2026-11-04:** the mentor (Andriy Sova) confirmed that sign-up stays as is, with auto sign-in. Sign-up keeps issuing tokens through `SessionIssuer`; the options below are kept for the record.
- **Token issuing in one place (`SessionIssuer`):** sign-up calls it today. If the mentor chooses "sign in only after email confirmation", sign-up stops calling it and returns `202`; the confirmation step (1.2-T3) or sign-in calls it instead. Sign-in would then also reject unconfirmed emails (one check in `FindByCredentialsAsync`).
- Copying the issuing code into each handler: no shared abstraction, but three places to change.

## 4. Chosen approach and why
- **Decision 1: Option B now** (`localStorage` behind `TokenStorage`, access token in memory), because the hosting is not decided and Option A would break every iPhone user on different sites. If Nazarii confirms one site for the web app and the API, moving to an HttpOnly cookie touches only `TokenStorage`, the refresh call and the `/refresh` endpoint, and is a follow-up card.
- **Decision 2: keep 1 hour.**
- **Decision 3: SHA-256 hash; reuse after the grace period revokes the family.**
- **Decision 4: single flight in the tab + Web Locks between tabs + 30-second server grace period.**
- **Decision 5: a `sign-in` policy per IP, 20 per 15 minutes; no account lockout; `/refresh` not limited.**
- **Decision 6: `SessionIssuer` as the only place that issues tokens.** Resolved: auto sign-in after sign-up stays (mentor, 2026-11-04).
- **Protected by default** (fallback policy) instead of `[Authorize]` on each controller: a new endpoint cannot be left open by mistake. Tests list the anonymous endpoints explicitly.
- **`401` for wrong credentials** (not `400` like sign-up): the request is understood, the credentials are not accepted. The interceptor does not try to refresh it, because the sign-in request carries no access token.
- **Sliding 7 days:** every refresh gives a new 7-day token, so the user signs in again only after 7 days without use (D4 as recorded in Story 1.3). There is no absolute maximum session length; question 2 in section 7.

## 5. Risks and impact
- **Everything becomes protected.** A missing `[AllowAnonymous]` breaks an endpoint for everyone (e.g. health checks: Docker and Azure would mark the API unhealthy). Mitigation: integration tests call every anonymous endpoint without a token, and Compose `depends_on` health checks show it at once.
- **Unknown URLs without a token return `401`, not `404`.** ASP.NET Core applies the fallback policy also when no endpoint matches. With a valid token they still return `404`. This hides which routes exist; the 1.1-T3 test "Swagger is not served in Production" now sends a token so it still checks for `404`.
- **Other cards are affected by the fallback policy.** Endpoints that work without a signed-in user must be `[AllowAnonymous]`: `/dev/test-email` (PR #58, 1.2-T2), the email confirmation link (1.2-T3) and password reset (1.4). On the client, the sign-up route (1.2-T5) must stay outside the guard. Roman tells the team.
- **XSS steals the refresh token** (decision 1, Option B): reduced by rotation, reuse detection, 7-day limit and a CSP; removed only by Option A when hosting allows it.
- **Clock differences:** `ClockSkew` 30 seconds; the client trusts `accessTokenExpiresAt` from the server and refreshes on `401` anyway, so a wrong phone clock costs one extra request, not a sign-out.
- **Changing `Jwt:SigningKey`** invalidates all access tokens; clients then refresh (refresh tokens do not depend on the key), so users are not signed out.
- **Rate limiter behind the Azure proxy:** same as sign-up: needs forwarded headers (1.1-T7, Nazarii), otherwise all users share one limit of 20 sign-ins per 15 minutes.
- **Contract change for sign-up:** `AccessTokenResponse` → `AuthSessionResponse` with two more fields. No client code uses it yet; Andriy and Nazarii are told in the PR.
- **Shared branch:** `ErrorCodes`, `DependencyInjection`, `AppDbContext` and `error-messages.ts` are also changed by other 1.2/1.3 cards (e.g. 1.2-T3 email confirmation). Merge conflicts are likely but small; the migration is regenerated if another migration lands first.
- **Refresh is two writes** (mark the old token used, insert the new one): they run in one transaction (`IUnitOfWork`, Application port, EF transaction in Infrastructure), so a database error in between rolls both back and the old token still works. The transaction is committed even when the refresh fails, because revoking a family on reuse must be kept. While it is open, the `UPDATE` holds a lock on the token row, so a parallel refresh with the same token waits and then sees it used.
- **Sign-up saves the account, then the session.** If saving the refresh token fails after the account is created, the response is `500` and the account exists; the user can sign in. The account is not rolled back, because the session is not part of the account.
- **Table growth:** one row per refresh (about 1 per hour of use per user). Small for the MVP; cleanup is a follow-up.

Blast radius: all existing and future endpoints (fallback policy); sign-up response; new table; the client's HTTP pipeline and routing.

How it will be verified:
- Unit tests (xUnit, NSubstitute):
  - `SignInCommandHandler`: success returns a session for the found user; unknown email and wrong password give the same `auth.invalid_credentials` and issue nothing; empty or too long input fails without calling the account service; `ToString` hides the password.
  - `RefreshSessionCommandHandler`: valid → new pair in the same family; unknown, expired, revoked → `auth.refresh_token_invalid`; reused within 30 seconds → `401`, family kept; reused after 30 seconds → family revoked.
  - `SessionIssuer`: refresh token expires exactly 7 days after fake "now", access token 1 hour.
  - `SignUpCommandHandler`: success now returns both tokens through `SessionIssuer`.
  - `JwtBearerOptionsSetup`: a token from `JwtTokenService` validates; a token signed with another key, an expired one, a wrong issuer or audience, or `alg: none` does not.
- Integration tests (`ApiFactory`):
  - No database: a protected test endpoint (a controller in the test assembly, added with `AddApplicationPart`, so production gets no extra endpoint) returns `401 auth.unauthorized` without a token, with an expired token and with a token signed by another key, and `200` with a valid one; `/api/status`, `/health/live`, `/health/ready` and sign-up/sign-in/refresh answer without a token (not `401`); the `sign-in` limit of 2 gives `429` on the third attempt; `/refresh` with an unknown token → `401 auth.refresh_token_invalid`.
  - `[RequiresDatabaseFact]`: sign-up returns both tokens; sign-in with the right password returns `200` with `Cache-Control: no-store`; wrong password and unknown email return identical bodies; refresh returns a new pair and the old token then fails; reuse after the grace period kills the newer token too; the database holds only the 32-byte hash, never the token.
- Vitest (client):
  - Interceptor: adds the header; passes requests through when signed out; on `401` refreshes once and repeats; three parallel `401`s cause one refresh call; a `401` after the refresh is not retried again; a failed refresh clears tokens and navigates to `/sign-in`; a network error during refresh keeps the tokens.
  - Guard: valid token → allow; only a refresh token → refreshes, then allows; refresh fails or no tokens → `UrlTree('/sign-in')`.
  - `AuthService`: `setSession` stores only the refresh token; a change made by another tab is picked up before calling the server.
- Before each PR: `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test`, `dotnet list package --vulnerable --include-transitive`; `npm run check`, `npm audit --omit=dev`.
- Manual check in Docker Compose: sign up → both tokens; sign in → `200`; wrong password → `401` "That email and password don't match." code; refresh → new pair, the old one fails; a protected endpoint without a token → `401`; in the browser, delete the access token from memory (reload) → the guard refreshes and the page opens; delete the refresh token from `localStorage` → reload goes to `/sign-in`; `RefreshTokens` holds hashes only (`sqlcmd`). The browser steps belong to PR 2 (client).

Results for PR 1 (server), 2026-11-04:
- `dotnet format --verify-no-changes`: no changes. `dotnet build`: 0 warnings. `dotnet list package --vulnerable --include-transitive`: none.
- `dotnet test` with `TEST_CONNECTION_STRING` set to the Compose database: all passed, none skipped (Domain 6, Application 69, Architecture 5, Infrastructure 57, Api 63). Without it the 25 database tests are skipped and the rest pass.
- Client: `npm run check` passed (84 tests, lint, build); `npm audit --omit=dev`: 0 vulnerabilities.
- Docker Compose (`docker compose up -d --build`, existing database volume): the migrator applied `AddRefreshTokens` (on the first run of step 3), then "already up to date"; `api` healthy. Checked with HTTP requests from a script that prints statuses and codes only:
  - sign-up → `201`, `Cache-Control: no-store`; access token `exp - iat` = 3600 s, claims `sub`, `provider_id`, `jti`, `iss`, `aud`, no email; refresh token 43 characters, expiry 7 days later.
  - sign-in with the email in upper case → `200`, `no-store`.
  - wrong password and unknown email → both `401 auth.invalid_credentials`, identical bodies.
  - refresh → `200` with a new pair; the old refresh token again (within 30 s) → `401 auth.refresh_token_invalid`, and the new one still works; an unknown token → `401 auth.refresh_token_invalid`.
  - reuse after the grace period (waited 31 s): the old token → `401`, the newer token of the same family → `401` (family revoked), a token of another sign-in → `200`. The API logged a warning with the family id only.
  - unknown URL: without a token → `401 auth.unauthorized`, `WWW-Authenticate: Bearer`; with an invalid token → `401`, `Bearer error="invalid_token"`; with a valid token → `404`.
  - without a token: `/api/status`, `/health/live`, `/health/ready`, `/openapi/v1.json` → `200`.
  - sign-in rate limit (default 20 per 15 minutes per IP): attempts 1–20 answered, attempt 21 → `429 rate_limit.exceeded`, `Retry-After: 900`; refresh is not limited.
- `sqlcmd`: `RefreshTokens.TokenHash` is `binary(32)`, every row has a 32-byte hash and no column holds the token; times are UTC (`+00:00`), lifetime 7 days; indexes on `TokenHash` (unique), `UserId`, `FamilyId`. For the test account: 7 tokens in 3 families, 4 used, 2 revoked, matching the requests above.
- Found by the Compose check: the migrator did not start after step 1 (JwtBearer in Infrastructure needs ASP.NET Core; the migration bundle runs on `dotnet/runtime`). Fixed by moving token validation to the Api (section 1).

Results for PR 2 (client), 2026-11-04:
- `npm run check` passed: Prettier, lint, 128 Vitest tests (44 new: `AuthService` 14, `TokenStorage` 2, interceptor 17, guard 6, routes 5), build. `npm audit --omit=dev`: 0 vulnerabilities. Every new test file was checked by breaking the code on purpose (no shared refresh, no retry with another tab's token, tokens kept after a rejection, token sent to other sites, no repeat after `401`, no redirect, expiry check after refresh, no refresh in the guard, sign-out on a network error, home page without the guard): each break made at least one test fail.
- CORS from `http://localhost:4200` (curl against the Compose API): the preflight for `POST /api/auth/refresh` and for a request with `Authorization` returns `204` with the web origin allowed; a `401` carries `Access-Control-Allow-Origin`, so the browser lets the interceptor see the status.
- Browser (Docker Compose, `web` with `ng serve`, private window, DevTools), done by Roman:
  1. `/` without a session → `/sign-in` ("Sign in"), no API calls.
  2. Signed in from the console (the P-01 screen comes in 1.3-T3) and opened `/` → "Jobs"; `POST /api/auth/refresh` `200` (the guard after the reload); Local Storage holds only `serviceProvider.refreshToken`, no access token.
  3. F5 → "Jobs" again with a new refresh; the stored token changed.
  4. Two tabs reloaded quickly → both "Jobs". `sqlcmd`: the sign-in family has a straight chain of 8 refreshes, every token used exactly once, none revoked, no reuse warning in the API log; the two tabs refreshed 4 seconds apart, the second with the token the first one stored.
  5. Invalid refresh token in Local Storage → refresh `401`, `/sign-in`, the key removed.
  6. `/abc` without a token → `/sign-in`, no API calls.
- Not checked in the browser: the interceptor's "401 → refresh → repeat" path, because the client calls no protected endpoint yet (the home page is a placeholder). It is covered by the interceptor tests; the first real check comes with 1.3-T5.

## 6. Technologies
All from the pre-approved list or part of the framework:
- `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.x (new package; uses `Microsoft.IdentityModel.JsonWebTokens` 8.x, already pinned at 8.19.2).
- ASP.NET Core authorization (fallback policy), built-in rate limiting, EF Core 10 `ExecuteUpdateAsync`, `System.Security.Cryptography` (`RandomNumberGenerator`, `SHA256`).
- Angular 22: functional `HttpInterceptorFn`, `CanMatchFn`, signals; Web Locks API (browser, no package).
- xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing`, Vitest.

## 7. Questions for the BA/QA intern
1. Error texts: `auth.invalid_credentials` → "That email and password don't match." (EXPERIENCE.md P-01, replaces the current text). `auth.unauthorized` and `auth.refresh_token_invalid` are normally not shown (the user is taken to P-01); proposal: "Please sign in again." until 1.3-T4 adds "Your drafts are saved."
2. Session length: with sliding refresh, a Provider who opens the app at least once a week is never asked to sign in again. D4 says "after 7 days of inactivity, sign in again", and D4 also says a 30-day session is too long. Is an endless session for an active user OK, or should there be an absolute maximum (e.g. sign in again every 30 days)? Proposal: no absolute maximum for the MVP.
3. Sign-in limit: 20 attempts per IP per 15 minutes, failed ones included (same as sign-up). OK for production and for QA testing (configurable per environment)?
4. For Nazarii (1.1-T7), not BA: will the web app and the API share one site in Azure (decision 1)? Also: a Content Security Policy for the web app.
5. ~~For the mentor: auto sign-in after sign-up, or only after email confirmation?~~ **Resolved on 2026-11-04:** the mentor (Andriy Sova) confirmed auto sign-in stays (section 3, decision 6).

## 8. Estimate
Estimated: **12 hours** (scaled down from the AI assistants' 16 h draft). **Two PRs** into `feature/1.3-sign-in`, both for issue #17, so each one is small enough to review and the server contract is reviewed before the client is built on it:
- **PR 1, server (7.5 h)** from `task/session-token-#17`: JwtBearer validation and fallback policy (0.75 h), `RefreshToken` entity, configuration and migration (0.75 h), `RefreshTokenStore` with rotation, reuse detection and grace period (1 h), `SessionIssuer` and sign-up change (0.5 h), sign-in handler, account service method, endpoint and rate limiter (1 h), refresh handler and endpoint (0.5 h), unit tests (1 h), integration tests (1 h), regenerated `openapi.json` and client (0.5 h), Compose check (0.5 h).
- **PR 2, client (3.5 h)** from `task/session-token-client-#17` after PR 1 is merged: `TokenStorage` and `AuthService` with single flight and Web Locks (1 h), interceptor (0.75 h), guard, routes and placeholder pages (0.5 h), Vitest (1 h), error texts and browser check in Compose (0.25 h).
- Design Note and updates (1 h).

Not included: moving to an HttpOnly cookie if hosting allows it (follow-up, about 3 h).

Actual time for PR 1 (server) and the Design Note: about **1 h 40 min** (2026-11-04, 20:15–21:55), against 8.5 h estimated (7.5 h server + 1 h Design Note).
Actual time for PR 2 (client): about **50 min** (2026-11-04, 22:23–23:15), against 3.5 h estimated. In total about 2.5 hours against 12 hours.

About the estimate: the 12 hours stay as the estimate of record. It came from the AI assistants (the first draft said 16 h, then it was scaled to 12 h), and I accepted it without comparing it with a similar task. 1.2-T1 (sign-up) took 4.5 h, and this task is about twice its size, so 6–8 h would have been realistic. Next time I estimate myself, from the actual times of similar tasks.
Deviations from the first version of this note:
- `JwtBearerOptionsSetup` and the JwtBearer package are in the Api, not in Infrastructure: the migrator could not start otherwise (section 1, section 5 results).
- The rules of using a refresh token are in `RefreshTokenRedeemer` (Application); the store has simple storage operations only, so every rule is unit-tested without a database.
- Refresh runs in one transaction through a new port, `IUnitOfWork` (requested at review of step 3).
- Unknown URLs without a token return `401`, not `404` (agreed on 2026-11-04, section 5).
- Decision 6 is resolved: the mentor keeps auto sign-in after sign-up.
- Client: `AuthService.getLatestAccessToken()` uses the token right after a refresh without the 30-second check, so a device clock that is far ahead does not stop the header from being sent.
- Client: when a refresh fails on the network, the guard opens the page instead of P-01 (the session may still be valid).
- The P-01 and home placeholder pages have no route titles; the screens (1.3-T3, Story 1.6) add them.
