---
title: 'Data isolation between Providers (1.3-T5, part 1)'
type: 'feature'
created: '2026-11-09'
status: 'done'
route: 'dispatch'
baseline_commit: '889920114a10a8adeb6f5497df73f333a1da158f'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story3/design-note-providers-isolation.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Tokens carry `provider_id`, but nothing reads it. A signed token without it is accepted, and no query is limited to the signed-in Provider. Story 1.3 requires:
- another Provider's record returns not-found;
- an automated test proves that one Provider cannot read another's Company profile.

**Approach:** Design note decisions B, C, D, 5 and 7, plus the `Providers` part of A:
- **Filter:** a named EF Core query filter `ProviderIsolation` on `Provider` (`Id == current`, fail closed), fed by an `ICurrentProvider` port.
- **Token check:** a token without a valid `provider_id` is rejected in `OnTokenValidated`.
- **Endpoint:** `GET /api/providers/{id:guid}` returns the Provider row as the Company profile, or `404 resource.not_found`.
- **Tests:** the new database tests run on the Testcontainers SQL Server (`tests/Shared/SqlServerTestDatabase.cs`).

The generic `IProviderOwned` part, the save guard and the model test are part 2 (deferred).

## Boundaries & Constraints

**Always:**
- Fail closed: with no current Provider, `Providers` reads return nothing.
- The opt-out is named (`IgnoreQueryFilters(["ProviderIsolation"])`) and commented; the only production one is `AccountService.FindProviderIdAsync`.
- A missing id and another Provider's id give the same 404 body.
- Application and Domain stay free of ASP.NET Core and EF Core (architecture tests).
- New database tests use `SqlServerTestDatabase` and fail without Docker.

**Never:**
- No commits.
- No migration.
- No `IProviderOwned`, save interceptor or model test (part 2).
- No `/api/providers/me`, profile fields or client screen.
- No CI workflow edit.
- The existing 30 database tests are not moved to the container; the only change to them is the one opt-out below.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Own profile | A's token, `GET /api/providers/{A}` | `200` `{id, timeZoneId, trialStartedAt}`, `Cache-Control: no-store` | N/A |
| Foreign or missing id | A's token, `{B}` or a random GUID | `404` `resource.not_found`, identical bodies | N/A |
| Non-GUID id | `/api/providers/abc` | `404`, empty body (no route) | N/A |
| Bad `provider_id` | signed token without the claim, or a non-GUID or `Guid.Empty` value | `401 auth.unauthorized`, `WWW-Authenticate: Bearer error="invalid_token"` | before any controller |
| Sign-up, sign-in, refresh | anonymous | work as before (sign-up only inserts; lookup uses the opt-out) | N/A |
| No current Provider | `AppDbContext` with `NoCurrentProvider` | `Providers` query returns no rows | N/A |

</frozen-after-approval>

## Code Map

Server paths are under `src/server/`.

**Persistence and accounts**
- `ServiceProvider.Infrastructure/Persistence/AppDbContext.cs` -- primary ctor with options only; add `ICurrentProvider` and the filter. The filter must read a context member so EF parameterizes it per query.
- `.../Persistence/AppDbContextFactory.cs:32`, `tests/Shared/SqlServerTestDatabase.cs:60`, `.../Infrastructure.Tests/Persistence/SqlServerTestDatabaseTests.cs:16` -- hand-made contexts; pass `NoCurrentProvider`.
- `ServiceProvider.Infrastructure/DependencyInjection.cs:37-51` -- `AddDbContext` and the scoped services; `TryAdd` `NoCurrentProvider`.
- `ServiceProvider.Infrastructure/Identity/AccountService.cs:94-98` -- `FindProviderIdAsync`, the opt-out; called by sign-in (:90) and `RefreshSessionCommandHandler.cs:40`.
- `ServiceProvider.Domain/Providers/Provider.cs` -- `Id`, `UserId`, `TrialStartedAt`, `TimeZoneId`, `CreatedAt`.
- `ServiceProvider.Infrastructure/Auth/JwtTokenService.cs:15` -- `ProviderIdClaim = "provider_id"`.

**Api**
- `ServiceProvider.Api/DependencyInjection.cs:104-122` -- `JwtBearerEvents { OnChallenge }`; add `OnTokenValidated`. `context.Fail` already gives `401` with `invalid_token`.
- `ServiceProvider.Api/Errors/ErrorCodes.cs`, `ApiProblems.cs` -- add the code and `NotFound()` (RFC 9110 §15.5.5). `All` and the OpenAPI enum follow by reflection.

**Patterns to copy**
- `ServiceProvider.Api/Controllers/StatusController.cs` (GET with a Dto in `Api/Dto/`).
- `AuthController.cs:119` (`no-store`).
- `Application/Status/IDatabaseStatus.cs` + `Infrastructure/Persistence/DatabaseStatus.cs` (port and adapter).
- `Application/DependencyInjection.cs:20-28` (`AddScoped<Handler>`).

**Tests**
- `tests/ServiceProvider.Api.Tests/Controllers/AuthControllerTests.cs:135` -- reads `Providers` with no current Provider; add the named opt-out.
- `tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs` (`connectionString`, `TestSigningKey`) and `ProtectedProbeController.AddTo` -- test setup.
- `AuthControllerSessionTests.cs:269-295` -- sign-up and sign-in helpers to copy.
- `Auth/AuthenticationTests.cs:116-140` -- anonymous routes; unchanged.

**Client and docs**
- `src/client`, `npm run api:generate` -- reads `openapi.json`, which every server build writes.
- `src/client/src/app/api/error-messages.ts` -- needs a `Resource_not_found` text (the spec test requires one).
- `src/server/README.md:48-57` -- the endpoints table.

## Tasks & Acceptance

**Execution:**
- [x] Application:
  - `Providers/ICurrentProvider.cs` (`Guid? ProviderId`);
  - `Providers/GetProvider/` with `GetProviderQueryHandler`, the `IProviderReader` port and the `ProviderProfile` record;
  - register the handler.
- [x] Infrastructure:
  - `NoCurrentProvider`;
  - the `AppDbContext` ctor and the `Provider` filter, with an XML comment about the invisible filter;
  - `ProviderReader` (`AsNoTracking`);
  - the `AccountService` opt-out;
  - the hand-made contexts and DI.
- [x] Api:
  - `HttpCurrentProvider` (`IHttpContextAccessor`), registered so it wins over the default;
  - `OnTokenValidated`;
  - the `NotFound` code and helper;
  - `ProvidersController` + `ProviderProfileResponse`, with `ProducesResponseType` for 200, 401 and 404.
- [x] `AuthControllerTests.cs:135` -- the named opt-out.
- [x] Infrastructure tests (container): `AppDbContext` with two Providers, read as A, as B and with no current Provider, including two contexts in one process; `FindProviderIdAsync` with no current Provider.
- [x] Api tests:
  - two-Provider test (container), covering the 200 and 404 rows;
  - probe tests for a bad `provider_id`, with a token hand-signed with `TestSigningKey`;
  - the non-GUID route.
- [x] Client: `npm run api:generate`; text "We can't find that. It may have been deleted."
- [x] `src/server/README.md` -- add the endpoint row.

**Acceptance Criteria:**
- Given two signed-up Providers, when A requests B's profile, then the response is the same `404` as for a missing id. This is the story's automated proof.

## Design Notes

EF parameterizes a filter only when it reads a member of the context (`CurrentProviderId => currentProvider.ProviderId`), not a captured object. Prove it with two contexts for different Providers in one process.

## Verification

**Commands:**
- `cd src/server && dotnet format --verify-no-changes && dotnet build && dotnet test` -- 0 warnings; all pass; the new container tests run.
- `cd src/client && npm run check` -- passes.

**Manual checks:**
- With Compose running: `curl` with A's token to B's id → `404 resource.not_found`.

## Implementation Notes

- Filter: `AppDbContext.ProviderIsolationFilter` (`"ProviderIsolation"`), `p => CurrentProviderId != null && p.Id == CurrentProviderId`, where `CurrentProviderId` is a private context property; registered in `AppDbContext.OnModelCreating`. Opt-outs use the constant: `AccountService.FindProviderIdAsync` (production) and `AuthControllerTests` (test).
- `NoCurrentProvider` is a singleton (`NoCurrentProvider.Instance`), `TryAddSingleton` in Infrastructure; the Api swaps in the scoped `HttpCurrentProvider` with `services.Replace`, so the registration order of the layers does not matter.
- `HttpCurrentProvider.ReadProviderId` is shared by `OnTokenValidated` and `ICurrentProvider`: exactly one `provider_id` claim, a GUID, not `Guid.Empty`.
- `ProvidersController` sets `Cache-Control: no-store` on the 404 too, so the 404s for a foreign and a missing id are identical in headers as well as body. Also declares 500 like the other controllers.
- Tests: `Infrastructure.Tests/Persistence/ProviderIsolationTests.cs` (6, container), `Api.Tests/Controllers/ProvidersControllerTests.cs` (4; 2 on the container), 4 new cases in `Auth/AuthenticationTests.cs`, one assertion in `ErrorCodesTests`.
- Verified: `dotnet format --verify-no-changes`, `dotnet build` (0 warnings), `dotnet test` (all pass; 30 skipped without `TEST_CONNECTION_STRING`, and all 234 pass with it set to a throwaway migrated SQL Server), `npm run check`; manual `curl` against the API on that database: own id 200 + no-store, B's id and a random id the same `404 resource.not_found`, `abc` an empty 404.
- Orchestrator check (matrix audit): the "Sign-up, sign-in, refresh" row was covered by default only through `FindProviderIdAsync`; the HTTP sign-in and refresh tests are the old skipped ones. Added `ProvidersControllerTests.Sign_in_and_refresh_still_find_the_Provider_and_their_tokens_read_its_profile` (container). Rerun: Infrastructure 51 passed + 15 skipped, Api 64 passed + 15 skipped, the other projects all passed; all 15 isolation tests passed; `npm run check` passed (151 tests).

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap, blind, edge | 404 `no-store` not asserted; the header equality passes when both lack it | low | Pre-verified: only `Assert.Equal` of the two headers; dropping `no-store` from the 404 path fails no test. One assertion. | patch |
| 2 | verification-gap, blind | Repeated `provider_id` claim branch (`claims.Length == 1`) untested | low | Pre-verified: theory covers missing, non-GUID, empty only; `FindFirst` would pass all. One theory case with an array claim, no production change. | patch |
| 3 | blind | Design note §1, §2 write table, §4 A/6, risks 2-3 and estimate read as if part 2 ships now; part 2 has no "before the first Provider-owned entity" deadline | low | The note covers the whole 1.3-T5; nothing marks what part 1 ships, so a reader may think foreign writes are blocked. One status sentence. | patch (design note) |
| 4 | blind | Design note Status line contradicts decision 7 | low | First triaged false from an earlier read; on recheck the Status line said "every database test runs on a SQL Server container" (changed after the narrowing, source unknown) while §3/§4 say the new tests only. Direct correction. | patch (design note, by the orchestrator) |
| 5 | blind | README and `AppDbContext` XML say every query is filtered | low | Only `Providers` has the filter; `Users`, `RefreshTokens`, Identity tables do not. Direct text correction. | patch |
| 6 | blind | XML warning omits that `Find` returns an already-tracked entity without a query | low | True EF behaviour; unreachable today (the only opt-out projects an id, nothing tracked), but one sentence in the existing warning. | patch |
| 7 | blind | No automated guard on opt-outs / raw SQL | low | Design note risk 2 chose a review rule; an allow-list architecture test adds new machinery for a case not met today. | reject |
| 8 | blind | Floating `2022-latest` image | low | Same tag as Compose by decision 7; pinning means changing Compose too; carried reasoning from part 1 triage. | reject |
| 9 | blind, edge (x2) | Faulted `Lazy` start fails the whole assembly; container leaks on migrate failure with Ryuk disabled | low | Real, but fail-fast is intended for "no Docker"; Ryuk is default on; README says so. Reset/dispose logic adds branches. | reject |
| 10 | blind | `HttpCurrentProvider` says anonymous requests get null; `ICurrentProvider` says "Implemented in the Api" | low | `UseAuthentication` runs for every request, so a Bearer header on sign-in sets `User`; `NoCurrentProvider` in Infrastructure also implements the port. Direct comment corrections. | patch |
| 11 | blind | Issue #20 text never read | low | Known limit (`gh` not signed in), recorded in the design note and told to the user; not code. | reject |
| 12 | blind | `GetProviderQueryHandler` has no Application unit test | low | `Application.Tests` mirrors Application and every other handler has tests; a short NSubstitute test, no production change. | patch |
| 13 | blind | Switching to `AddDbContextPool` would silently leak the first request's Provider | false | EF pooling requires a constructor taking only `DbContextOptions`; with `ICurrentProvider` in the ctor it throws at startup, not silently. | reject |
| 14 | blind | `epic-1-context.md` unrelated to the change | false | It is this workflow's compiled epic context; nothing is committed here, the user decides what goes in a commit. | reject |
| 15 | blind | Deferred entry cites line numbers on another branch | low | The entry also names the step ("Run the tests that need the database"); cosmetic. | reject |
| 16 | edge | `GetProviderAsync` disposes the request before `SendAsync` completes | low | Not `async`: `using var request` is disposed when the method returns the pending task. Passes today, but a real in-flight dispose; make it `async`/`await`. | patch |
