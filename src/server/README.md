# ServiceProvider API

ASP.NET Core Web API (.NET 10) for the Service Provider app. It is a separate project from the Angular client in `src/client`. See `docs/design/epic1/story1/design-note-init-project.md`.

## Structure (Clean Architecture)

```
src/server
├── ServiceProvider.slnx            solution
├── global.json                     pins the .NET SDK
├── Directory.Build.props           shared build settings (net10.0, nullable, analyzers, warnings as errors)
├── Directory.Packages.props        central NuGet versions
├── dotnet-tools.json               local .NET tools (dotnet-ef, same version as EF Core)
├── Dockerfile                      images: `api` and `migrator` (EF Core migration bundle)
├── .editorconfig                   code style, enforced on build and by `dotnet format`
├── ServiceProvider.Domain          entities, value objects, domain rules; no dependencies
├── ServiceProvider.Application     use cases and ports (interfaces); → Domain
├── ServiceProvider.Infrastructure  persistence, email, external services; → Application
├── ServiceProvider.Api             HTTP endpoints, middleware, composition root; → Application, Infrastructure
└── tests
    ├── Directory.Build.props               shared test settings (xUnit, coverlet, test analyzer rules)
    ├── ServiceProvider.Domain.Tests        mirrors ServiceProvider.Domain
    ├── ServiceProvider.Application.Tests   mirrors ServiceProvider.Application
    ├── ServiceProvider.Infrastructure.Tests mirrors ServiceProvider.Infrastructure
    ├── ServiceProvider.Api.Tests           mirrors ServiceProvider.Api
    ├── ServiceProvider.ArchitectureTests   cross-layer rules (dependency direction)
    └── Shared                              SqlServerTestDatabase.cs, linked into Api.Tests and Infrastructure.Tests
```

Dependencies only point inwards: **Api → Infrastructure → Application → Domain**. `ServiceProvider.ArchitectureTests` is the place for tests that enforce this rule.

## Prerequisites

- .NET SDK **10.0.403** or a later 10.0 feature band (see `global.json`). Check with `dotnet --version`.
- Docker (Docker Desktop on Windows and macOS), running, for `dotnet test`: the database tests start a SQL Server container (see [Test and lint](#test-and-lint)).

## Run

From `src/server`:

```sh
dotnet restore
dotnet build
dotnet run --project ServiceProvider.Api --launch-profile http   # http://localhost:5000
# or: --launch-profile https                                        # https://localhost:5001
```

| Endpoint | Description |
| --- | --- |
| `POST /api/auth/sign-up` | Creates an account and signs the user in: `201` with an access token (1 hour) and a refresh token (7 days). Rate limited per IP |
| `POST /api/auth/sign-in` | Email and password: `200` with a new token pair, or `401 auth.invalid_credentials` (never says which one is wrong). Rate limited per IP |
| `POST /api/auth/refresh` | Exchanges a refresh token for a new pair; each refresh token works once. `401 auth.refresh_token_invalid` when it is unknown, expired, revoked or already used |
| `GET /api/providers/{id}` | The signed-in Provider's Company profile `{ id, timeZoneId, trialStartedAt, businessName, phones, address, email, taxName, taxRate, version, readyToSend, logoUrl }`; `taxRate` is in percent without trailing zeros (`0` and `taxName` `null` mean no tax, the state of a new account); `email` is the Company email shown on Documents (Story 1.7): copied from the sign-in email at sign-up, and once for existing Providers by the migration `AddProviderProfileEmail` (left `null` when that email is over 254 characters), then edited on its own with `PUT /api/providers/{id}`; `null` means no Company email and never falls back to the sign-in email; `logoUrl` is a read-only link valid for 15 minutes, or `null` without a logo, or when the link could not be made (the storage or Entra is unavailable: the profile answer is still `200`, the failure is logged as the warning `LogoReadLinkFailed`, and the next read tries again) (`Cache-Control: no-store`). Another Provider's id and an id that does not exist return the same `404 resource.not_found`; an id that is not a GUID matches no route (empty `404`) |
| `PUT /api/providers/{id}` | Replaces the whole Company profile (Story 1.5 and 1.7): `{ businessName, phones, address, email, version }`; send the `version` last read. `address` and `email` are optional and a missing, `null` or empty value clears them, so a client must always send the current `email`. The `email` is trimmed and saved as typed; up to 254 characters and a valid email address. `200` with the full profile (`Cache-Control: no-store`) and `version` + 1. Bad input is `400 validation.failed` with every field error at once: `profile.business_name_required`, `profile.business_name_invalid` (only Latin letters, accents included, digits, spaces and `. , ' " & / ( ) ! -`, with at least one letter or digit), `profile.phones_required`, `profile.phone_invalid`, `profile.too_many_phones`, `profile.address_invalid`, `profile.email_invalid` (field `email`), and `profile.too_long` for the name, the address or the email. An older `version` is `409 resource.changed_elsewhere`; another Provider's id is `404 resource.not_found` |
| `PUT /api/providers/{id}/logo` | Sets or replaces the Company logo (Story 1.7). Multipart form, the file in the field `logo`; the type is read from the file, not from `Content-Type`. Only JPG and PNG, at most 1 MB and 4096 px on a side, otherwise `400 validation.failed` with `profile.logo_type_invalid` or `profile.logo_too_large` on `logo` (WebP, HEIC, GIF, an empty file and no file are `profile.logo_type_invalid`). `200` with the full profile (`Cache-Control: no-store`), `version` + 1 and a new `logoUrl`; the previous blob is deleted after the save. `409 resource.changed_elsewhere` when another save of the profile lands in between (the new blob is deleted). Another Provider's id: `404`. The request size limit is just above 1 MB. Limit: `RateLimiting:LogoUpload` |
| `PUT /api/providers/{id}/tax-and-time-zone` | Saves the Tax settings and the time zone together (Story 1.8, P-23). Body `{ taxName, taxRate, timeZoneId, version }`. `taxRate` is a JSON number (a string is refused) from 0 to 100 with up to 3 decimal places; 0 means no tax and the name is then saved as `null`. Above 0 the name is required: up to 30 characters after cleanup (curly quotes become straight, whitespace runs become one space), Latin letters, the space and `- . , ' & / ( )`, no digits. `timeZoneId` is one of the 11 US zones in `TimeZoneRules`; another IANA id with the same UTC offsets in January and July is stored as the matching one (`America/Detroit` as `America/New_York`), and any other is refused. Sign-up uses the same check, but stores Eastern when nothing matches. Every field error at once as `400 validation.failed` (`profile.tax_rate_required`, `profile.tax_rate_invalid`, `profile.tax_name_required`, `profile.too_long`, `profile.tax_name_invalid`, `profile.time_zone_invalid`). `200` with the full profile and `version` + 1 (`Cache-Control: no-store`); an older `version` returns `409 resource.changed_elsewhere` (the version is shared with the Company profile). Another Provider's id: `404` |
| `DELETE /api/providers/{id}/logo` | Removes the logo: `200` with the full profile, `logoUrl` `null`, `version` + 1, and the blob is deleted. Without a logo it is still `200` and the profile (`version` too) is unchanged |
| `POST /api/customers` | Creates a Customer card for the signed-in Provider (Story 2.1, Design Note 2.1-T2). Body `{ name, email, phones, addresses: [{ text, label, otherLabel }], onSiteContactName, onSiteContactPhone, privateNotes }`; only `name` and `email` are required, up to 3 phones and 3 Addresses, `label` is `Home`, `Rental`, `Work` or `Other` (with `otherLabel` up to 20). The owner comes from the token, never from the body. `201` with the card (`version` 0), its address in `Location` and `Cache-Control: no-store`. Every field error at once as `400 validation.failed` with the `customer.*` codes on the fields they belong to (e.g. `phones[1]`, `addresses[0].otherLabel`) |
| `GET /api/customers/{id}` | One Customer card with its private notes (`Cache-Control: no-store`). Another Provider's Customer and an id that does not exist return the same `404 resource.not_found`. `canBeDeleted`, here and on the card that create, edit, archive and restore return, is `true` when the Customer has no Jobs and is not archived; `DELETE` decides again |
| `PUT /api/customers/{id}` | Replaces the whole card: the create body plus `version`; the lists are replaced in the order sent and an optional field left out is cleared. `200` with the card and `version` + 1; `400` as on create; an older `version` is `409 resource.changed_elsewhere`; another Provider's Customer is `404`. |
| `DELETE /api/customers/{id}` | Deletes an active Customer with no Jobs for good, with their phones and Addresses (Story 2.3); no body and no `version`. `204`; `409 customer.cannot_be_deleted` when they have a Job in any status, also one added at the same moment; a missing, deleted or another Provider's Customer is `404 resource.not_found`. An archived Customer is `409 customer.cannot_be_deleted` too |
| `GET /api/status` | `{ version, environment, lastMigration }`; `lastMigration` is the creation time of the newest applied migration (`null` for an empty database). On in every environment |
| `GET /health/live` | `200` while the process runs; no database check, empty body |
| `GET /health/ready` | `200` when the database is reachable and all migrations are applied, otherwise `503`; empty body. Used by the Docker Compose healthcheck |
| `POST /api/auth/confirm-email` | Body `{ userId, token }` from the confirmation link. `204` when the email is confirmed (also when it already was); anything else is `400` `auth.confirmation_link_invalid`. Called by the client page `/verify-email` that the link opens (public, no sign-in needed). Limit: `RateLimiting:ConfirmEmail` |
| `POST /api/auth/resend-confirmation` | Needs an access token, no body: the user is the `sub` claim. Always `202`, whether or not a mail was sent; the link goes to that user's email only if the email is not confirmed, and at most once per address per minute. `401 auth.unauthorized` without a token or for a user that no longer exists (their sessions are deleted with them). Limit: `RateLimiting:ResendConfirmation` |
| `POST /api/auth/forgot-password` | Body `{ email }`. Always `202` with no body for a well-formed request (a missing or unreadable body is `400 validation.failed`), for a known, unknown or invalid email, and when a link was already sent to the address in the last minute (D6). For a registered email a reset link (60 minutes) is emailed in the background. Limit: `RateLimiting:ForgotPassword` |
| `POST /api/auth/reset-password/check` | Body `{ userId, token }` from the reset link. `204` when the link still works, otherwise `400 auth.reset_link_invalid` (wrong, changed, expired, used, unknown user). Changes nothing. Limit: `RateLimiting:ResetPassword` (shared with the next one) |
| `POST /api/auth/reset-password` | Body `{ userId, token, newPassword }`. `200` with a new token pair (`Cache-Control: no-store`): the password is changed, the email counts as confirmed, every open reset link stops working and every older session of the user is revoked (other devices are signed out at their next request). `400 validation.failed` with `auth.password_too_weak` on `newPassword`, or `400 auth.reset_link_invalid`. Limit: `RateLimiting:ResetPassword` |
| `POST /api/auth/change-password` | Needs an access token (Story 1.9); the user and the Provider come from the token. Body `{ currentPassword, newPassword }`. `200` with a new token pair (`Cache-Control: no-store`): the password and the security stamp change (open reset and confirmation links stop working), every older session of the user is revoked (other devices are signed out at their next request), and "Your password was changed" is emailed to the account's address in the background. Every field error at once as `400 validation.failed`, before the current password is checked: `auth.current_password_wrong` on `currentPassword` (empty, and also a wrong one after the check; never `401`), `auth.password_too_weak` or `auth.password_unchanged` (equal to the current one) on `newPassword`; nothing changes and no email is sent. `401 auth.unauthorized` without a token or for a user that no longer exists. Limit: `RateLimiting:ChangePassword` |
| `GET /api/me` | Needs an access token. `200 { email, emailVerified }` for the user in the token (`Cache-Control: no-store`); the client shows the "Confirm your email" banner while `emailVerified` is `false`. `401 auth.unauthorized` without a token or for a user that no longer exists |
| `GET /openapi/v1.json` | OpenAPI document (Development only) |
| `GET /swagger` | Swagger UI over that document, to read and try the API in a browser (Development only) |

Every endpoint needs a valid access token (`Authorization: Bearer <token>`) unless it is marked `[AllowAnonymous]` (or `.AllowAnonymous()` for mapped endpoints): sign-up, sign-in, refresh, sign-out, confirm-email, forgot-password, reset-password and its check, status, the health checks and the Development OpenAPI document. Without a valid token the API returns `401 auth.unauthorized`, also for unknown URLs. A correctly signed token without a valid `provider_id`, `sub` or `sid` claim (missing, not a GUID or empty) is an invalid token too. `sid` is the session: the family of the refresh token issued with the access token. Every request with an access token checks in the database that this session still has a refresh token that is not revoked (`OnTokenValidated`, `IRefreshTokenStore.IsSessionActiveAsync`), so a password reset or change and a sign-out stop the access token at once, not when it expires. When the database can't be reached the answer is `500`, not `401`: the server is at fault, not the token. Queries on `Providers` and on every Provider-owned entity (one that implements `IProviderOwned`, e.g. `Customer`; its owned phones and Addresses are covered through it) are limited to the token's Provider by the `ProviderIsolation` query filter (see the comment on `AppDbContext`); with no signed-in Provider they find nothing. Saves are guarded by `ProviderIsolationSaveChangesInterceptor`, which every `AppDbContext` adds itself (also one made by hand): a write to another Provider's row, a Provider-owned write with no signed-in Provider, or a row moved to another Provider throws `InvalidOperationException` (`500`); a new Provider-owned row with an empty `ProviderId` gets the signed-in Provider. Adding a `Provider` (sign-up) stays allowed. `ProviderId` is also a concurrency token, so an update or delete of a detached stub with another Provider's id changes no row and throws `DbUpdateConcurrencyException`. `ExecuteUpdate`/`ExecuteDelete` skip the guard; the filter limits which rows they touch, not the values they write, so `ExecuteUpdate` must never set `ProviderId` (the guard does not see it, and the rows would move to another Provider). `Users`, `RefreshTokens` and the other Identity tables are not filtered; a test (`AppDbContextModelTests`) fails for a new entity type that neither implements `IProviderOwned` nor is on its allowlist. A test lists the anonymous endpoints, so a new one has to be added there on purpose.

Endpoints are controllers in `ServiceProvider.Api/Controllers/` (one per area, tagged by controller name, which becomes the client class name); request and response types are in `Dto/`. The health checks are mapped directly (`MapHealthChecks`); the ready check itself is `ServiceProvider.Infrastructure/Health/DatabaseReadyHealthCheck.cs`, and the Api only maps `/health/ready` to its `ready` tag.

Unhandled errors return `application/problem+json` (RFC 9457) with only `type`, `title`, `status` and a stable `code` from `Errors/ErrorCodes.cs`; the exception is logged, never returned. The codes are listed in the OpenAPI document as an enum, so the generated client has them as a type (`ApiProblemDetailsCode`) and `src/client/src/app/api/error-messages.ts` does not compile until a new code has a text.

### OpenAPI document and client

Every build writes `ServiceProvider.Api/openapi.json` (OpenAPI 3.0, through `Microsoft.Extensions.ApiDescription.Server`); commit it when it changes. The Angular client is generated from it: see [`src/client/README.md`](../client/README.md#api-client).

### HTTPS and HSTS

HTTP is redirected to HTTPS when an HTTPS port is configured (the `https` launch profile, or `HTTPS_PORT`). Outside Development the API sends `Strict-Transport-Security`: `max-age` of 365 days in Production and 5 minutes in any other environment, so a wrong value does not stay cached in browsers. Both need the app to see the original scheme: behind a proxy that terminates TLS they need forwarded headers: `UseForwardedHeaders` is the first middleware and trusts `X-Forwarded-For` and `X-Forwarded-Proto` only from the networks in `ForwardedHeaders:KnownNetworks` (CIDR, for example `ForwardedHeaders__KnownNetworks__0=100.100.0.0/16`; Bicep sets it in Azure). Without a network the headers are ignored, so a client cannot fake its address; only the address the trusted network added last is used. In Docker Compose the API serves HTTP only, so neither is active there.

### Run the API outside Docker

The API reads the `Default` connection string (`ConnectionStrings__Default`). It starts without one, but fails on the first database call. Start only the database and the migrator from the repository root, then give the API the connection string through user secrets (never in `appsettings.Development.json`):

```sh
docker compose up -d sqlserver migrator
cd src/server
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost,1433;Database=serviceprovider;User Id=sa;Password=<MSSQL_SA_PASSWORD from .env>;Encrypt=True;TrustServerCertificate=True" --project ServiceProvider.Api
```

Use the `MSSQL_PORT` and `MSSQL_DB` from `.env` instead of 1433 and `serviceprovider` if you changed them. `TrustServerCertificate=True` is only for the container's self-signed certificate; never use it for Azure SQL Database.

The API also needs a JWT signing key of at least 32 characters, or it does not start ("Jwt:SigningKey is not configured"). Locally use the dev-only key from `.env.example`:

```sh
dotnet user-secrets set "Jwt:SigningKey" "<JWT_SIGNING_KEY from .env>" --project ServiceProvider.Api
```

The key is never put in `appsettings*.json` or code. In Azure it comes from Key Vault (1.1-T7).

Stop the `api` container first (`docker compose stop api`) if it is running: both use port 5000.

## Database and migrations

Microsoft SQL Server with EF Core (`Microsoft.EntityFrameworkCore.SqlServer`): SQL Server 2022 Developer edition in Docker Compose locally, Azure SQL Database in staging. There is one provider and one migration set. `AppDbContext` and its migrations live in `ServiceProvider.Infrastructure/Persistence`.

- Migrations are applied **only** by the `migrator` service (an EF Core migration bundle), never on API start.
- `AppDbContextFactory` lets `dotnet ef` work from Infrastructure alone. It contains no password: it reads `ConnectionStrings__Default` from the environment or uses a local placeholder. Adding a migration does not connect to a database.

From `src/server`, install the pinned `dotnet-ef` once per clone:

```sh
dotnet tool restore
```

Add a migration (replace `<MigrationName>`, e.g. `AddProviders`) and review the generated files in `Persistence/Migrations`:

```sh
dotnet tool run dotnet-ef migrations add <MigrationName> --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations
```

Remove the last migration (only one that is not applied or pushed yet). Unlike `migrations add`, this connects to the database to check whether the migration was applied, so the password-less placeholder fails with "Login failed for user ''". Start `sqlserver` (`docker compose up -d sqlserver`) and pass the real connection string in `ConnectionStrings__Default`, read from `.env` (sh / Git Bash, from `src/server`):

```sh
set -a && . ../../.env && set +a
export ConnectionStrings__Default="Server=localhost,${MSSQL_PORT:-1433};Database=$MSSQL_DB;User Id=sa;Password=$MSSQL_SA_PASSWORD;Encrypt=True;TrustServerCertificate=True"
dotnet tool run dotnet-ef migrations remove --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure
```

Preview the SQL (after `dotnet build`):

```sh
dotnet tool run dotnet-ef migrations script --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --idempotent --no-build
```

Apply it from the repository root. `--build` rebuilds the migrator image so the bundle contains the new migration; running it again is a no-op:

```sh
docker compose run --build --rm migrator
```

`Microsoft.EntityFrameworkCore.SqlServer` and `Microsoft.EntityFrameworkCore.Design` in `Directory.Packages.props` and `dotnet-ef` in `dotnet-tools.json` must have the same version; update them together. `Microsoft.Data.SqlClient` is pinned to a patched version above the provider's own dependency (see the comment in `Directory.Packages.props`).

## Test and lint

```sh
dotnet test                          # all tests; needs Docker running (database tests)
dotnet format --verify-no-changes    # code style check with BOM, line endings and using order, local only (CI checks the layout in the build)
dotnet format                        # fix code style
```

`dotnet test` needs Docker running. The database tests (in Api.Tests and Infrastructure.Tests) start a SQL Server container with Testcontainers (`tests/Shared/SqlServerTestDatabase.cs`): each test project starts one container (`mcr.microsoft.com/mssql/server:2022-latest`, the Compose image) on its first database test and applies the real migrations once. The tests share that database and run in parallel, so each test creates its own unique data (emails, ids) and never relies on what another test left. A test also applies all migrations to an empty database and checks that none is pending and no model change lacks a migration, so a missing or broken migration fails the tests. Without Docker the database tests fail with "Database tests need Docker: start Docker Desktop." (they are never skipped).

The first run pulls the image (about 1.5 GB). The two containers start at the same time, so give Docker about 4 GB, or run `dotnet test -m:1` (one project at a time). The Testcontainers resource reaper (Ryuk) removes the containers after the run.

One Infrastructure test sends a real message to Mailpit and reads it back through Mailpit's API. It is skipped unless `TEST_MAILPIT_SMTP` (host and port) and `TEST_MAILPIT_URL` (web address) are set. Start Mailpit (`docker compose up -d mailpit`) and use `127.0.0.1`, not `localhost`, for the same reason as above:

```sh
export TEST_MAILPIT_SMTP="127.0.0.1:1025"
export TEST_MAILPIT_URL="http://127.0.0.1:8025"
dotnet test
```

The build treats analyzer and code-style warnings as errors.

## Email

Application code sends mail through `IEmailSender` (`ServiceProvider.Application/Email`) and never touches a provider SDK. `Email:Provider` picks the implementation in `ServiceProvider.Infrastructure/Email`:

- `AzureCommunicationServices` (Staging, Production): `AcsEmailSender`. A successful call means ACS accepted the message (`WaitUntil.Started`), not that it was delivered. The sender name shown to the recipient is the sender username of the verified domain in Azure.
- `Smtp` (local): `SmtpEmailSender` to Mailpit, without authentication or TLS. The API refuses to start with this provider outside Development.

The settings are validated when the API starts, so a missing or wrong value stops it with a message naming the key. Logs hold only the provider, the operation id and the recipient's domain; on a failure also the provider's status or code (HTTP status and ACS error code, SMTP code), never its message, because providers often repeat the address in it. If the provider refuses the message or cannot be reached, `IEmailSender` throws `EmailSendException` with the same status or code and without the provider's exception inside, so a caller or the global exception handler cannot log the address by accident; the caller decides what the user sees.

Locally, every message the API sends is kept in Mailpit; open its web inbox at http://localhost:8025 (`docker compose up -d mailpit`) to read it, with the HTML and plain-text parts and the headers. To see one, sign up: the confirmation email appears in Mailpit with a link `{Client:BaseUrl}/verify-email?userId=…&token=…` (`POST /api/auth/resend-confirmation`, signed in, sends another one after a minute). Until the client page exists, copy `userId` and `token` from the link into `POST /api/auth/confirm-email` (`204`).

Sending through a real ACS resource is not covered here: `AcsEmailSender` is tested only with a fake client. Checking the deployed setup (a real send, SPF, DKIM, DMARC, the secret in the pipeline) belongs to the deployment and CI/CD tasks.

Give the ACS connection string through user secrets or an environment variable, never a file in git:

```sh
dotnet user-secrets set "Email:AcsConnectionString" "<connection string from the Communication Services resource>" --project ServiceProvider.Api
```

### Email confirmation

Sign-up sends the link right after the account is saved, and `resend-confirmation` sends a new one (`ConfirmationEmail`, placeholder text until OQ-23); both go through `IConfirmationEmailDispatcher`, so the same limit applies: one email per address per minute (`EmailConfirmation:ResendInterval`). A failed send does not fail sign-up. Nothing is sent for an email that is already registered. The token comes from Identity through its own provider (`EmailConfirmationTokenProvider`): it works for 60 minutes, a constant in code, not a setting, and it does not change the lifespan of any other token. A resend cancels the older links (the security stamp changes), so only the last link works; opening a link again for a confirmed email does nothing and answers `204`. Tokens are signed with ASP.NET Core Data Protection keys. The key ring is in the database (table `DataProtectionKeys`, `PersistKeysToDbContext`) under the one application name `ServiceProvider` in every environment, so a link made before a restart, a scale to zero, a deploy or by another instance still works. In Docker Compose and in tests the keys are stored as they are. On Staging each key is wrapped with an RSA key in Key Vault (`data-protection`, set by `DataProtection__KeyVaultKeyUri`, the versionless key URI) before it is stored, so a copy of the database cannot be used to forge links; the API identity needs the role `Key Vault Crypto User` on that key (a manual administrator step, `infrastructure/README.md`, step 5). Without the key or the role, sending and confirming links fails with `500` (logged); sign-in is unaffected. Links sent before this change stop working once. A link that does not work is answered like any wrong one (`400 auth.confirmation_link_invalid`, nothing about keys), and the log has a `ConfirmationLinkRejected` entry (information, event id 2002, with the `UserId` and the error code, never the token): a burst of them means lost or unreadable keys.

A failed send does not reach the user (`resend-confirmation` still answers `202`), so it is only visible in the log: an `Error` entry with the event name `ConfirmationEmailSendFailed` (event id 2001), the `UserId` and the failure kind (`Rejected` or `Unavailable`), never the address, link or token. Alert on that event name (for example an Application Insights query on `customDimensions.EventName`, or a log-based metric); the user id finds the account. There is no alert rule yet: it belongs to the deployment and monitoring tasks.

The link base is `Client:BaseUrl`, never the request's host. The path `/verify-email` is one constant, `ClientLinkBuilder.VerifyEmailPath`.

**Deployment: Staging and Production may not start after this is merged.** Without `Client:BaseUrl` in the Azure settings the API fails on start (the setting is validated on start). The Bicep sets `Client__BaseUrl` for Staging (the web app URL); set it for Production too when it exists.

### Password reset

`forgot-password` looks the email up and creates the token inside the request for every email, then puts the email (`PasswordResetEmail`, placeholder text until OQ-23) in an in-memory queue (`PasswordResetEmailQueue`, at most 1000 waiting); `PasswordResetEmailWorker`, a hosted service, sends it. So a registered email answers as fast as an unknown one (D6). The email goes to the address stored on the account, never the typed one (a look-alike such as `ſ`, U+017F, matches the account through Identity's normalizer). An email still queued when the API stops is lost (the user asks again). At most one reset email per address per minute (`PasswordReset:ResendInterval`, its own slots, separate from the confirmation email), silently: the answer is the same `202`. The token comes from Identity through its own provider (`PasswordResetTokenProvider`, 60 minutes, a constant). Asking again does not cancel earlier links; a successful reset changes the security stamp, which cancels the used link, every other open reset link and any open confirmation link (and a confirmation resend cancels open reset links the same way). The reset, the revocation of all the user's refresh tokens and the new session are one transaction. Other devices keep their access token until it expires (at most 1 hour).

Logged, never with the address, token, link or password: `PasswordResetLinkRejected` (information, event id 2005, `UserId` and the Identity error code), `PasswordResetEmailDropped` (error, 2006, the queue was full) and `PasswordResetEmailSendFailed` (error, 2007, `UserId` and the failure kind or exception type). The client page is `/reset-password` (`ClientLinkBuilder.ResetPasswordPath`).

## Configuration

| File | In git | Purpose |
| --- | --- | --- |
| `ServiceProvider.Api/appsettings.Development.json` | yes | Public, complete settings for local development; works on a fresh clone |
| `ServiceProvider.Api/appsettings.json` | no (ignored) | Base settings, loaded before the environment file (so Development values win). Outside Development, supply it at deploy time or use environment variables |

| Key | Development value | Description |
| --- | --- | --- |
| `Cors:AllowedOrigins` | `http://localhost:4200` | Browser origins allowed to call the API (the Angular dev server) |
| `ConnectionStrings:Default` | — (user secrets or environment) | SQL Server connection string; set by Docker Compose from `.env` |
| `Jwt:SigningKey` | — (user secrets or environment) | Signs and validates access tokens; at least 32 bytes. Set by Docker Compose from `JWT_SIGNING_KEY` in `.env` |
| `Email:Provider` | `Smtp` | `AzureCommunicationServices` or `Smtp`. `Smtp` is accepted only in Development |
| `Email:FromAddress` | `noreply@serviceprovider.local` | Sender address. With ACS it must belong to a verified sending domain |
| `Email:SenderName` | `HandyMate` | Sender name: the product name, decided by the BA on 7 Dec 2026 (OQ-23 closed) |
| `Email:SmtpHost`, `Email:SmtpPort` | `127.0.0.1`, `1025` | Mailpit. Docker Compose sets `mailpit` and `1025` for the `api` container |
| `Email:AcsEndpoint` | — (set by Bicep in Azure) | ACS endpoint, `https://<name>.<region>.communication.azure.com`. The API signs in with its managed identity (`AZURE_CLIENT_ID`), no secret. Used when no connection string is set |
| `Email:AcsConnectionString` | — (user secrets or environment) | ACS connection string, for local use with a real ACS resource. With `AzureCommunicationServices` one of the two is required. A secret |
| `Client:BaseUrl` | `http://localhost:4200` | Public address of the client; links in emails start with it. Required: the API does not start without it. `https` unless the host is localhost. Docker Compose sets it from `WEB_PORT`. **Add it to the Staging and Production settings in Azure** |
| `DataProtection:KeyVaultKeyUri` | — (empty; set by Bicep on Staging) | Versionless URI of the Key Vault key that wraps the Data Protection keys, `https://<vault>.vault.azure.net/keys/data-protection`. Empty: keys are stored unwrapped (Docker Compose, tests). The API signs in with its managed identity (`AZURE_CLIENT_ID`) |
| `Storage:BlobEndpoint` | — (set by Bicep in Azure) | Blob endpoint of the storage account, `https://<account>.blob.core.windows.net/`. The API signs in with its managed identity (`AZURE_CLIENT_ID`; it needs *Storage Blob Data Contributor*) and signs the read links with a user delegation key: the account has no keys. Exactly one of `Storage:BlobEndpoint` and `Storage:ConnectionString` is required (the API does not start otherwise) |
| `Storage:ConnectionString` | `UseDevelopmentStorage=true` | Connection string with an account key, for local use (Azurite on `127.0.0.1:10000`). Docker Compose sets `UseDevelopmentStorage=true;DevelopmentStorageProxyUri=http://azurite` |
| `Storage:PublicBlobEndpoint` | `http://localhost:10000/devstoreaccount1` | Only with `Storage:ConnectionString`: the address the browser reaches, which read links start with. Docker Compose uses `localhost` and `AZURITE_BLOB_PORT` |
| `EmailConfirmation:ResendInterval` | `00:01:00` | Time between two confirmation emails to the same address (in memory, per API instance) |
| `PasswordReset:ResendInterval` | `00:01:00` | Time between two password reset emails to the same address (in memory, per API instance) |
| `RateLimiting:SignUp`, `RateLimiting:SignIn`, `RateLimiting:ResendConfirmation`, `RateLimiting:ConfirmEmail`, `RateLimiting:ForgotPassword`, `RateLimiting:ResetPassword`, `RateLimiting:LogoUpload`, `RateLimiting:ChangePassword` (`PermitLimit`, `Window`) | 20, 20, 10, 20, 10, 20, 10 and 10 requests per client IP per `00:15:00` | Fixed-window limits, each counted separately; a rejected request is `429` `rate_limit.exceeded` |

