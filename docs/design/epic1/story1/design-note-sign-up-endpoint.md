# Design Note: ASP.NET Core Identity and POST /api/auth/sign-up (1.2-T1)
Story: [1.2-T1 sign-up endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/11) (Story 1.2 "Sign up with email and password")
Author: Roman Melnychuk   Date: 2026-11-03, updated 2026-11-04
Status: implemented, waiting for review (PR into `feature/1.2-sign-up`). Section 4, Choice 1 is confirmed by the mentor (Andriy Sova) on 2026-11-04.

## 1. What this touches
- `ServiceProvider.Domain` (new): `Provider` entity: `Id`, `UserId` (one to one with the Identity user), `TrialStartedAt` (UTC `DateTimeOffset`), `TimeZoneId` (IANA, e.g. `America/Chicago`), `CreatedAt`. No Identity or EF types in Domain.
- `ServiceProvider.Application` (new):
  - `Auth/SignUp/SignUpCommand` (`Email`, `Password`, `TimeZoneId`) and `SignUpCommandHandler`, returning a `SignUpResult` (a response, or a list of `SignUpError(Code, Field)`): expected failures are results with an error code, not exceptions. The handler creates the `Provider` (and so the user id); Infrastructure only saves it.
  - `Auth/AuthErrorCodes`: the sign-up error codes, feature-scoped on purpose so they cannot collide with the shared `ErrorCodes` class from 1.1-T3.
  - Ports implemented in Infrastructure: `IAccountService` (`Identity/AccountService` creates the Identity user and the `Provider` in one transaction), `ITokenService` (issues the access token).
  - `PasswordPolicy` constants (min length 8, uppercase and digit required): the single place the D2 rule is defined; Identity options are built from it.
  - Time is read from the built-in `TimeProvider`, so tests control "now".
- `ServiceProvider.Infrastructure`:
  - `Identity/ApplicationUser : IdentityUser<Guid>`; `AppDbContext` becomes `IdentityUserContext<ApplicationUser, Guid>` (users, claims, logins, tokens; no role tables until a story needs roles, e.g. Epic 10 Admin).
  - `AddIdentityCore<ApplicationUser>` with D2 rules: `RequiredLength = 8`, `RequireUppercase = true`, `RequireDigit = true`, `RequireLowercase = false`, `RequireNonAlphanumeric = false` (Identity's defaults require both). `User.RequireUniqueEmail = true`.
  - `ProviderConfiguration`: table `Providers`, FK `UserId` → `AspNetUsers` with cascade delete and a unique index on `UserId`, so one user has exactly one Provider. `ApplicationUserConfiguration`: makes Identity's `EmailIndex` on `AspNetUsers.NormalizedEmail` **unique** (by default it is not, so two parallel requests could create the same email). The email is the user name, and Identity's user name character check is turned off so emails like `o'brien@example.com` are accepted.
  - `Auth/JwtTokenService : ITokenService` and `JwtSettings` (`Issuer`, `Audience` with non-secret defaults, `SigningKey`), validated on startup (`ValidateOnStart`): the API does not start if the key is missing or shorter than 32 bytes. One exception: `ValidateOnStart` is skipped when the entry assembly is `GetDocument.Insider`. That is the tool the build runs to write `openapi.json` (from 1.1-T3); it starts the host without any secrets, so with the check on, every `dotnet build` would fail. It issues no tokens, and the key is still validated on first use. The 1-hour lifetime (D4) is a constant in code, not a setting, so configuration cannot make it longer.
  - Migration `AddIdentityAndProvider`: the `AspNet*` user tables and `Providers`.
- `ServiceProvider.Api`: `AuthController` with `POST /api/auth/sign-up` (same conventions as `StatusController`): `Dto/SignUpRequest` (`email`, `password`, `timeZoneId`, all nullable so a missing field is a field error from the handler, not a generic model binding error) and `Dto/AccessTokenResponse` (`accessToken`, `accessTokenExpiresAt`; named for reuse by sign-in in Story 1.3). The token response has `Cache-Control: no-store`. Error bodies are built by `Errors/ApiProblems`.
  - Rate limiting: the built-in fixed-window limiter, policy `sign-up`, partitioned by client IP. `RateLimiting:SignUp` settings `PermitLimit` (default 20; failed attempts count too, and mobile carriers share one IP between many users) and `Window` (default `00:15:00`), validated on startup; override per environment with `RateLimiting__SignUp__PermitLimit` / `RateLimiting__SignUp__Window`. Over the limit: `429` `rate_limit.exceeded` with `Retry-After` in seconds.
- Configuration: the key comes only from configuration, never from code or committed `appsettings`:
  - Docker Compose: `JWT_SIGNING_KEY` in `.env`, passed to `api` as `Jwt__SigningKey` with `${JWT_SIGNING_KEY:?...}`, so Compose stops with a clear message if it is missing. `.env.example` has a clearly dev-only key (public, at least 32 characters) so the local stack starts out of the box. Existing `.env` files need the new line (README).
  - `dotnet run`: user secrets (`Jwt:SigningKey`).
  - Azure: Key Vault (1.1-T7); never the dev key.
- Tests: Domain, Application and Infrastructure unit tests (section 5).
- Not in scope: refresh tokens and the client interceptor (1.3-T2); verification email and link (1.2-T3); `IEmailSender` (1.2-T2); JWT validation middleware and protected endpoints (Story 1.3); the P-01 sign-up screen in the client.

## 2. Data flow
1. The client sends `POST /api/auth/sign-up` `{ email, password, timeZoneId }`; `timeZoneId` comes from `Intl.DateTimeFormat().resolvedOptions().timeZone`.
2. The rate limiter checks the client IP (policy `sign-up`); over the limit → `429` ProblemDetails `rate_limit.exceeded`.
3. `AuthController` maps the body to `SignUpCommand` and calls `SignUpCommandHandler`.
4. The handler trims the email and validates it (format, max 256 characters) and the password (D2 rules, max 128 characters to cap hashing cost). An unknown or empty `timeZoneId` is replaced by the default (question 2 in section 7). Invalid input → `400`.
5. `IAccountService.CreateAsync` opens a transaction: `UserManager.CreateAsync` (salted PBKDF2 hash, unique email check), then inserts `Provider` with `TrialStartedAt = TimeProvider.GetUtcNow()` and the time zone, then commits. If the email is taken (also via the unique index in a race: SQL Server errors 2601 or 2627), nothing is saved.
6. Success: `ITokenService` issues a JWT (HS256, 1 hour; claims `sub` = user id, `provider_id`, `jti`). Response `201` `{ accessToken, accessTokenExpiresAt }`; the user is signed in.
7. Existing email: `400` ProblemDetails `auth.sign_up_failed`, no token, no details (section 4).

Error contract: `ApiProblemDetails` from 1.1-T3 (`type`, `title`, `status`, `code`; codes are `const string` values in `dot.snake` style in the Api's `ErrorCodes`, published in `openapi.json` as an enum; the frontend maps codes to text). Handlers in Application return codes, so the sign-up codes are defined in Application (`Auth/AuthErrorCodes`) and `ErrorCodes` references them (`EmailInvalid = AuthErrorCodes.EmailInvalid`): each string is defined once, and a test checks that every `AuthErrorCodes` value is published. `validation.failed` and `rate_limit.exceeded` are not auth-specific, so they are defined in `ErrorCodes` itself. Two additions to the 1.1-T3 contract, **agreed with Andriy on 2026-11-04: field errors only for input format, never for an existing email or wrong credentials**:
- an optional `errors` list (`[{ "field": "password", "code": "auth.password_too_weak" }]`) so the form can show each error under its field; omitted when empty. Its `code` is the same enum as the top-level `code`.
- the automatic `[ApiController]` 400 for an unreadable body (bad JSON, wrong types) goes through `InvalidModelStateResponseFactory` and returns `validation.failed` without a field list: the default `ValidationProblemDetails` messages come from the JSON parser and are not stable codes. So no error body is returned without a code.

Also changed: `ErrorCodesTests` from 1.1-T3 allowed `_` only after the dot; it now accepts snake_case on both sides, so `rate_limit.exceeded` is valid.

| Case | Status | `code` |
|---|---|---|
| Invalid fields | 400 | `validation.failed`, with per-field codes in `errors`: `auth.email_invalid`, `auth.password_too_weak` (one code for all D2 rules, matching the single UI message) |
| Email already registered | 400 | `auth.sign_up_failed` |
| Too many requests | 429 | `rate_limit.exceeded` |
| Unexpected error | 500 | handled by the 1.1-T3 exception handler, no details |

## 3. Alternatives
### Choice 1: "signed in right after sign-up" (Story 1.2) vs D6 "don't reveal that the email is registered"
With auto sign-in a new account gets a token and an existing email cannot, so the two responses always differ.

#### Option 1: keep auto sign-in; generic error for an existing email, plus rate limiting
New email → `201` with a token. Existing email → `400 auth.sign_up_failed`, which the UI shows as a generic message (e.g. "We couldn't create an account with this email. Try signing in or resetting your password."), never "email already in use".
- Pros: matches the acceptance criterion "I am signed in" and the "start right away" goal; no extra step for a handyman on a phone; no dependency on email delivery to start.
- Cons: does not fully hide existence: an attacker can still tell a new email from a taken one. Rate limiting makes this slow (20 attempts per IP per 15 minutes), not impossible.

#### Option 2: no auto sign-in; always "check your email"
Every valid request returns the same `202` "Check your email to continue". The account becomes usable only from the link in the email.
- Pros: fully meets D6: the response is identical for new and existing emails.
- Cons: breaks the acceptance criterion "I am signed in"; adds a step before first use; sign-up depends on 1.2-T2 and 1.2-T3 (email sending and links), which are not ready yet.

### Choice 2: how the controller calls the use case
#### Option A: plain command handler classes registered in DI
`SignUpCommand` + `SignUpCommandHandler`, injected into the controller.
- Pros: keeps commands and queries separate with no new library; easy to read and to test; the team has not decided on MediatR yet, so this does not decide it for them.
- Cons: no shared pipeline (logging, validation) for all handlers; can be moved to MediatR later if the team chooses it.

#### Option B: MediatR
- Pros: pipeline behaviours; common pattern.
- Cons: a team-wide decision that is still open; recent versions need a commercial licence; too much for one command.

## 4. Chosen approach and why
**Choice 1: Option 1, confirmed by the mentor (Andriy Sova) on 2026-11-04.** It keeps the acceptance criterion and the "use the app right away" goal, while following D6 in what the response says: a generic code and message, no "already registered" text, and rate limiting against mass checking of emails. The remaining gap (a taken email still gives a different response) is stated openly here for the mentor. If the mentor chooses Option 2, the token step moves to email confirmation (1.2-T3) and this endpoint returns `202` for every valid request.
Follow-up, not in this task: once `IEmailSender` exists (1.2-T2), the owner of an existing address gets an email "Someone tried to sign up with your email" with sign-in and reset links. It will be a separate task.

Follow-up agreed at the sync on 2026-11-04, not in this task: only the 11 US time zones are allowed, and any other zone, including non-US ones such as `Europe/Kyiv`, becomes Eastern (`America/New_York`). Today sign-up still accepts any valid IANA zone; the restriction is done in Story 1.8 together with the time zone setting.

**Choice 2: Option A.** It follows the existing Clean Architecture and CQRS split without taking an open team decision.

## 5. Risks and impact
What can break:
- **Dependency on 1.1-T3** (Andriy): the ProblemDetails handler, controllers and OpenAPI/NSwag come from that PR. To avoid waiting, the work is split:
  1. Now (no dependency): `Provider`, Identity setup, migration, `PasswordPolicy`, `ITokenService`, the command handler and their unit tests.
  2. After 1.1-T3 is merged into the story branch: `AuthController`, mapping results to ProblemDetails, rate limiting.
  Risk: two error code classes drifting apart. Mitigation: this task adds only the feature-scoped `AuthErrorCodes` (no global class, no name clash); after 1.1-T3 is merged, Andriy and I align it with his `ErrorCodes` (naming, location, how the handler maps them).
- **Enumeration** (Option 1): reduced, not removed (section 3). The existing-email path is also faster (no hashing), a timing hint; rate limiting covers it too.
- **Rate limiting:** in-memory and per instance (fine for one App Service instance). QA testing many sign-ups from one IP can hit the limit: the limit is configurable per environment (question 3).
- **Client IP behind the Azure proxy:** App Service terminates TLS in front of the app, so without forwarded headers every request has the proxy's IP. The `sign-up` limit would then apply to all users at once: 20 attempts per 15 minutes for the whole product. Fix: `UseForwardedHeaders` reading `X-Forwarded-For`, trusting only the known proxies (`KnownProxies` / `KnownNetworks`) so a client cannot fake its IP. Nazarii sets this up in 1.1-T7 (Azure); until then the limit is correct only for local and Compose runs. The same setting is needed for HTTPS redirection and HSTS (see `src/server/README.md`).
- **Signing key:** a missing or short key stops the API on startup (intended). Build-time `openapi.json` generation is detected by the entry assembly name `GetDocument.Insider` and skips this check; if a future tool version renames it, the build fails with "Jwt:SigningKey is not configured" (loud, not silent), and the name check is the one line to update. Changing the key signs out everyone (fine before Story 1.3).
- **Time zones:** the handler accepts only IANA ids (`TimeZoneInfo.TryConvertIanaIdToWindowsId`, which uses ICU). If the runtime image ran in invariant globalization mode (no ICU), every user would silently get the default time zone. The Debian-based `aspnet:10.0` image should include ICU and `tzdata`; this is checked in Compose in the controller step (sign up with `America/Chicago` and read it back from `Providers`).
- **Schema:** switching `AppDbContext` to `IdentityUserContext` adds several tables in one migration; it is new and empty, so no data is affected.
- **Atomicity:** user and `Provider` are saved in one transaction; if the `Provider` insert fails, no user without a Provider is left.

Blast radius: new tables and a new endpoint; `AppDbContext` changes its base class. Story 1.3 (sign-in, refresh), 1.2-T3 (verification) and every Provider-scoped query (NFR8) build on `Provider` and the token claims.

How it will be verified:
- Unit tests (xUnit, NSubstitute):
  - Domain: `Provider` requires a user id, a UTC trial start and a time zone.
  - Application: success creates the account with trial start = fake "now" and returns a token for the user and Provider; existing email returns `auth.sign_up_failed` (no field) and issues no token; invalid email and weak password return field errors and create nothing; missing, unknown or Windows time zone ids use the default; the command's `ToString` never contains the password.
  - `AccountService` (transaction, unique index race) needs a real database, so it is covered by the integration tests below and the manual Compose check, not by unit tests (Testcontainers is out of scope).
  - Password rules (D2), against Identity's real `PasswordValidator` with our options: `Short1A` (7 chars) fails; `password1` (no capital) fails; `Password` (no digit) fails; `PASSWORD1` (no lowercase) passes; `Password1` (no special) passes.
  - Token service: lifetime is exactly 1 hour from fake "now"; claims `sub` and `provider_id`; the signature validates with the configured key and fails with another key; settings validation rejects a missing or short key.
  - Architecture test: Domain and Application do not reference Identity or EF Core.
- Integration tests (`AuthControllerTests`, in-memory API through `ApiFactory` from 1.1-T3):
  - no database needed: weak password, invalid email, both at once (`validation.failed` with the field list); unreadable body (bad JSON, wrong types, empty) returns only `type`, `title`, `status`, `code`; the third attempt with a limit of 2 returns `429` with `Retry-After`.
  - `[RequiresDatabaseFact]` (run when `TEST_CONNECTION_STRING` points at a migrated database): new email returns `201` with `Cache-Control: no-store` and a token that lives exactly 1 hour with `sub` = the user id, and saves a verifiable password hash and a `Providers` row (`America/Chicago`, UTC); an email with an apostrophe is accepted; the same email in upper case returns only `auth.sign_up_failed` (no `errors`, no token).
- Manual check in Compose: sign up → `201` with a token (decoded on jwt.io: `exp` = `iat` + 3600); the database has a hashed password, a `Providers` row with UTC trial start and the time zone; same email again (also in different case) → `400 auth.sign_up_failed`; repeated calls → `429`.
- `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test`, `dotnet list package --vulnerable --include-transitive`.

Results (2026-11-04):
- `dotnet format --verify-no-changes`: no changes. `dotnet build`: 0 warnings. `dotnet test`: all passed (Api.Tests 28 of 28 with `TEST_CONNECTION_STRING` set to the Compose database; without it the 5 database tests are skipped). `dotnet list package --vulnerable --include-transitive`: none.
- Client: `npm run check` passed (78 tests, lint, build); `npm audit --omit=dev`: 0 vulnerabilities.
- Compose (`docker compose down -v`, fresh `.env` from `.env.example`, `docker compose up --build`): both migrations applied; Swagger UI and `/openapi/v1.json` served. Same requests as Swagger UI "Try it out", sent with curl:
  - `manual.check@example.com` → `201`, `Cache-Control: no-store`, expiry 1 hour after the request.
  - `Manual.Check@Example.com` again → `400 auth.sign_up_failed`, no `errors`, no token.
  - `password` → `400 validation.failed`, `errors: [{ field: password, code: auth.password_too_weak }]`.
  - `o'brien@example.com` → `201`.
  - Windows id `Central Standard Time` → `201`, stored as the default `America/New_York`.
  - Rate limit (default 20 per 15 minutes): requests 1–20 accepted, request 21 → `429 rate_limit.exceeded`, `Retry-After: 900`.
- `sqlcmd`: `AspNetUsers.PasswordHash` is an Identity V3 hash (PBKDF2 HMAC-SHA512, 100,000 iterations), never the password; each user has a `Providers` row with `TrialStartedAt` in UTC (`+00:00`) and the time zone sent (`America/Chicago`, `Europe/Kyiv`); no user without a Provider.
- ICU in the `api` container: `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT` is not set, `libicuuc.so.74` and tzdata are present, and IANA ids are accepted (`Europe/Kyiv` stored as sent). The risk in this section did not happen.

## 6. Technologies
All from the pre-approved list:
- ASP.NET Core Identity (`Microsoft.AspNetCore.Identity.EntityFrameworkCore` 10) with EF Core 10 and SQL Server (`Microsoft.EntityFrameworkCore.SqlServer`).
- JWT: `Microsoft.IdentityModel.JsonWebTokens` 8.19.2 to issue tokens, the same version `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.x depends on. JwtBearer itself (the validation middleware) is added in Story 1.3.
- ASP.NET Core built-in rate limiting (`Microsoft.AspNetCore.RateLimiting`, part of the framework).
- ProblemDetails with stable error codes (from 1.1-T3).
- xUnit, NSubstitute (new test package, pre-approved).

## 7. Questions for the BA/QA intern
1. Which text should the screen show for an existing email (`auth.sign_up_failed`)? Proposal: "We couldn't create an account with this email. Try signing in or resetting your password." It must not say the email is registered (D6).
2. If the browser sends no time zone or an unknown one, which default should we store? Proposal: `America/New_York`; the user can change it in Story 1.8. Agreed at the sync on 2026-11-04: `America/New_York` (Eastern) is also the zone for any non-US zone once Story 1.8 restricts the list to the 11 US time zones (section 4).
3. Rate limit proposal: 20 sign-up attempts per IP per 15 minutes in production (failed attempts count too, and mobile carriers share one IP between many users), higher in the test environment so QA can create many accounts. Is that OK for testing?

Decided (no question): emails are case-insensitive. Identity compares `NormalizedEmail`, so `John@x.com` and `john@x.com` are the same account, and the unique index is on `NormalizedEmail`.

## 8. Estimate
Estimated: 6 hours. Includes: `Provider` entity, configuration and migration (1 h), Identity setup with D2 options and `PasswordPolicy` (0.5 h), command, handler and account service with the transaction (1.5 h), token service and settings validation (1 h), unit tests (1 h), controller, ProblemDetails mapping and rate limiting after 1.1-T3 (0.5 h), config docs and manual verification in Compose (0.5 h). Not included: rework if the mentor chooses Option 2.

Revised after 1.1-T3 and the SQL Server switch (#6) were merged: **+3 hours**, 9 hours in total. Actual time: about 4.5 hours: Design Note and part 1 about 2 hours (2026-11-03), merge and part 2 about 2.5 hours (2026-11-04).
- Merge of `feature/1.1-project-skeleton` and the migration regenerated for SQL Server (1 h).
- Error contract with `ApiProblemDetails`: shared `ErrorCodes`, field list, invalid body handler (0.5 h).
- Integration tests with `ApiFactory` (1 h), client generation and texts (0.5 h).

Deviations from the first version of this note:
- PostgreSQL → SQL Server (team change #6): duplicate email detected by SQL Server errors 2601/2627 instead of PostgreSQL `23505`; the UTC check in `Provider.Create` stays (SQL Server `datetimeoffset` would store any offset as given).
- `ValidateOnStart` of `JwtSettings` is skipped during build-time `openapi.json` generation (`GetDocument.Insider`, section 1), which did not exist when this note was written.
- `ApiProblemDetails` got an optional `errors` field list, and `[ApiController]` model binding errors use it with `validation.failed` (section 2; agreed with Andriy on 2026-11-04).
- Rate limit default raised from the proposed 5 to 20 per 15 minutes: mobile carriers share one IP and failed attempts count too. The client IP behind the Azure proxy needs forwarded headers (section 5, 1.1-T7).
- `AccountService` is now covered by integration tests against a real database (opt-in with `TEST_CONNECTION_STRING`), not only by the manual check.
- The response DTO is `AccessTokenResponse` (reusable by sign-in), and token responses send `Cache-Control: no-store`.
