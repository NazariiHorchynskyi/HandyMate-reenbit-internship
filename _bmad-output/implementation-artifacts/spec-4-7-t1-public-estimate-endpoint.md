---
title: '4.7-T1 Public Estimate endpoint for the Customer link (server)'
type: 'feature'
created: '2026-12-04'
status: 'done'
baseline_commit: '2b6e6c6db2ebf7c1298d9f760fb60b5fafde8bbe'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story7/design-note-public-estimate-endpoint-for-the-customer-link.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Estimate link (4.6-T1) opens nothing: the Customer has no way to read the Estimate or see that it changed (issue #410).

**Approach:** Follow the approved design note. Add two anonymous routes, `GET /api/public/estimates/{token}` (the Customer's view) and `GET /api/public/estimates/{token}/version` (`{ version }`), answered by one Application handler so both give the same 404 and 410. Write the failing tests first, then the code.

## Boundaries & Constraints

**Always:**
- Check order, clock read once: token shape (exactly 22 chars `A-Za-z0-9_-`, `EstimateLinkToken.Length`, else the 404 with no database call) → find by token (no match = 404) → `Canceled` = `410 estimate.canceled`, no Estimate data → `Approved`/`NotApproved` = answer shown whatever the expiry → `Draft` with `!EstimateRules.IsLinkWorking(linkExpiresAt, now)` = 404. Version route stops after these checks.
- 404 = `404 estimate.link_expired` for unknown token, bad shape, expired Draft, Draft with null expiry; identical body.
- Customer view has NO `status`, Notes, Provider email, Expenses, Profit, ids. Fields: `number`, `jobTitle` (live Job description), `createdOn`, `company` (name, phones, address, `logoUrl` or null; read live, logo via `ProviderProfile.FromAsync`, 15 min), `customer` copies (name, address, phone), items (name, unit price, type, taxable, quantity, by Position), `subtotal`, `taxName`/`taxRate`/`tax` (null with nothing taxable), `total`, `version`, `approvedOn`, `notApprovedOn`, `customerComment` (the last three always null until 4.8/4.9).
- `IPublicEstimateReader` (Application) finds by token; `PublicEstimateReader` (Infrastructure) is the one place that ignores `AppDbContext.ProviderIsolationFilter` (on Estimates, Jobs, Providers); one no-tracking query started from the token, projecting a small model. Plain equality on `LinkToken` (the column is `Latin1_General_BIN2`).
- Controller `[AllowAnonymous]`; one rate-limit policy for both routes (`RateLimiting:PublicEstimate`, 60/min per IP, `IIpRateLimitSettings`, 429 via the existing `OnRejected`). Middleware for `/api/public` placed before the rate limiter adds `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`, so 200, 404, 410 and 429 carry them.
- New codes `estimate.link_expired` and `estimate.canceled` in `EstimateErrorCodes`/`ErrorCodes`, `ApiProblems` (404 and 410), declared in the controller with `ProducesResponseType`. Controller remarks stay on one line.
- Token never logged: `RedactingLoggerProvider` (Api `Logging/`) wraps every log provider registered in `AddPresentation` and replaces `/api/public/estimates/{22-char token}` with `/api/public/estimates/{redacted}` in the message and in scope text (`EstimateLinkTokenRedactor`). No compose, Bicep or log-level change. A structured (JSON) provider added later is not covered.

**Never:**
- No migration, no Domain change, no change to `IEstimateReader` or `GET /api/estimates/{id}`, no page (4.7-T2), no Approve/Reject (4.8, 4.9). Don't weaken a committed test to make it pass.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Working Draft | token, link not expired | `200` view; version route `200 { version }` | N/A |
| Answered | Approved/NotApproved, link long expired | `200` view | N/A |
| Canceled | Canceled, any expiry | `410 estimate.canceled`, no data | N/A |
| Expired Draft | `now >= linkExpiresAt`, or expiry null (Job back to Active) | `404 estimate.link_expired` | same body as unknown |
| Unknown / wrong case / bad shape | any string | `404 estimate.link_expired` | bad shape: no database call |
| Over limit | 61st request in a minute from one IP | `429` with the three headers | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Application/Estimates/IEstimateReader.cs`, `EstimateDetails.cs`, `GetEstimate/GetEstimateQueryHandler.cs` -- patterns only; don't reuse the reader.
- `ServiceProvider.Application/Estimates/PublicEstimates/` (new) -- `IPublicEstimateReader`, view and row models, query handler (document and version) with the check order, result type.
- `ServiceProvider.Infrastructure/Persistence/EstimateReader.cs` -- model for the projection, `ProviderProfile.FromAsync` and `IFileStorage`; `AccountService.cs:101` shows `IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])`. New `PublicEstimateReader.cs` next to it; register in `Infrastructure/DependencyInjection.cs`, handlers in `Application/DependencyInjection.cs`.
- `ServiceProvider.Api/Controllers/PasswordResetController.cs` -- `[AllowAnonymous]` + `[EnableRateLimiting]` pattern. New `PublicEstimatesController.cs`, `Dto/PublicEstimateResponse.cs`, `PublicEstimateVersionResponse.cs`.
- `ServiceProvider.Api/Configuration/ResetPasswordRateLimitSettings.cs`, `Extensions/RateLimitingExtensions.cs` -- add `PublicEstimateRateLimitSettings`, `AddIpLimitOptions` and `AddIpPolicy` lines.
- `ServiceProvider.Api/DependencyInjection.cs` (`UsePresentation`) -- add the headers middleware before `UseRateLimiter()`.
- `ServiceProvider.Api/Errors/ApiProblems.cs`, `ErrorCodes.cs`, `ErrorCodeSchemaTransformer.cs` -- new problems and codes (410 has no helper yet).
- `src/client/src/app/**/error-messages.ts` -- add texts for the two codes after `npm run api:generate` (the enum is exhaustive).
- Tests: `tests/*Application.Tests/Estimates/PublicEstimates/`, `*Infrastructure.Tests/Persistence/EstimateRepositoryTests.PublicRead.cs` (Testcontainers), `*Api.Tests/Controllers/PublicEstimatesControllerTests.cs` (`ApiFactory`, `FixedTimeProvider`/`MutableTimeProvider`).

## Tasks & Acceptance

**Execution:**
- [x] Tests (Application, Infrastructure, Api) -- write first from the matrix; confirm they fail for the right reason -- tests-first rule
- [x] `Application/Estimates/PublicEstimates/*` -- reader port, models, handler -- one place for 404/410
- [x] `Infrastructure/Persistence/PublicEstimateReader.cs` + DI -- token lookup without the isolation filter
- [x] `Api` controller, DTOs, error codes and problems, rate-limit settings and policy, headers middleware -- public surface
- [x] `Api/Logging/*`, `Extensions/LoggingExtensions.cs` + tests -- token redaction in log providers (replaces the earlier Warning level in compose and Bicep, dropped at the developer's request)
- [x] Build to rewrite `openapi.json`, `npm run api:generate`, client error texts -- commit generated files
- [x] Update `.claude/rules/server.md` and `CLAUDE.md` Project Structure if anything new is added there

**Acceptance Criteria:**
- Given another Provider's Estimate exists, when a token is read, then only that Estimate's data returns and the JSON has no Notes, Provider email, Expenses, Profit or status.
- Given a Provider renames the Job or edits the profile, when the page reads again, then the new title and company block show; `version` is unchanged by a rename.
- Given 60 requests from one IP in a minute on either route, then the 61st is `429` with the three headers; other routes are not counted.
- Given any answer under `/api/public`, then it carries `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`.

## Implementation Notes

After the second review: redaction hides any token-alphabet text after the prefix (not only 22 characters); added tests for the stored tax and total over HTTP, a 500 with the three headers, redaction through the real host and in scopes, and an architecture test that only `PublicEstimateQueryHandler` takes `IPublicEstimateReader`. For 4.7-T2: `access_log off;` for `/e/` and the page headers (see the design note, risks 10 and 11).

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Evidence / route |
|---|---|---|
| Version never tested above 0 on a real database (gap) | medium | Real: a constant 0 would pass every test. Patch: new reader test with `Version = 5` for both reads. |
| Header middleware after redirect, CORS, exception handler | low | Real for the HTTPS redirect and early answers. Patch: moved to the start of the pipeline after forwarded headers. |
| Test file name does not match its partial class | low | Real, developer-only. Patch: renamed to `EstimateRepositoryTests.PublicRead.cs`. |
| Duplicate token gives 500 (`SingleOrDefault`) | false | Unique index `IX_Estimates_LinkToken` exists (4.6-T1). |
| Logo signing failure gives 500 | false | `ProviderProfile.FromAsync` returns a null logo when storage is unavailable. |
| Canceled Estimate with a removed Job answers 404 | false | The Estimate is removed with its Job; no such state is reachable. |
| Shared IP gets 429 (NAT) | false | Decided in the design note (decision 5); the limit is configurable. |
| Token in logs outside the framework category, ingress logs, telemetry | false | Listed as a risk in the design note; not caused by this change. |
| Whole Provider entity projected | false | Never serialized; `ProviderProfile.FromAsync` needs it; the response is mapped field by field. |
| `CLAUDE.md` not changed though a task names it | false | Task says "if anything new is added there"; it lists no per-file detail. The flow's step 6 re-checks it. |
| Version ignores live title/company changes | false | Design note decision 8 states it. |
| Trailing-space token matches under BIN2 | false | The handler's shape check (exactly 22 allowed characters) rejects it before the query. |
| Rate-limit default 60 not pinned; 429 body code and second IP not tested | low | Not worth a new test for a configurable default. Rejected. |
| Substring scan for forbidden fields is fragile | low | Developer-only; fix adds a larger test. Rejected. |
| Full view built before status check; handler methods repeat; generic result | low | Cosmetic or negligible cost. Rejected. |
| Missing docs for new setting (`.env.example`, infrastructure rules); client text for 410 | low | The flow's step 6 updates the rules; the texts follow the existing wording. Rejected. |

## Design Notes

The Draft-versus-answered split relies on `Estimate.Status`, not on `approvedOn` (not stored yet). If 4.11 (Revise) writes the old expiry differently, the Draft 404 case here is the one that would break.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass, `openapi.json` updated
- `cd src/client && npm run api:generate && npm run check` -- expected: pass
- `az bicep lint --file infrastructure/main.bicep` -- expected: no errors
