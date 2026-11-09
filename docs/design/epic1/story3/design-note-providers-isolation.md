

# Design Note: data isolation between Providers (1.3-T5)
Story: [1.3-T5 data isolation](https://github.com/Reenbit/camp-2026-mmartsinko/issues/20) (Story 1.3 "Sign in, sign out and session handling")
Author: Nazarii Horchynskyi   Date: 2026-11-09

## 1. What this touches

- **Domain:** `IProviderOwned` marker (`ProviderId`) for every future Provider-owned entity.
- **Application:** `ICurrentProvider` port (`ProviderId`, null when nobody is signed in); `GetProviderQuery` + handler and the `IProviderReader` port, returning `ProviderProfile`.
- **Infrastructure:** `AppDbContext` gets the named filter `ProviderIsolation` (on `Provider.Id` and every `IProviderOwned`) and a save interceptor; `NoCurrentProvider` is the default and fails closed; one opt-out in `AccountService.FindProviderIdAsync`; `ProviderReader`. No migration.
- **Api:** `HttpCurrentProvider` reads the claim; `OnTokenValidated` rejects a token without a valid `provider_id`; `GET /api/providers/{id}`; error code `resource.not_found`.
- **Tests:** the new tests of this task run on `SqlServerTestDatabase` (one Testcontainers SQL Server per test project, real migrations); the existing 30 database tests keep `[RequiresDatabaseFact]` and `TEST_CONNECTION_STRING`; README updated.
- **Client:** regenerated API client and one error text.

## 2. Data flow
**Any authenticated request:**
1. JwtBearer validates the token as before.
2. `OnTokenValidated`: `provider_id` must be a non-empty GUID. Otherwise → `context.Fail` → `401 auth.unauthorized` with `error="invalid_token"`. The client treats it like an expired token.
3. The controller runs. Any `AppDbContext` query in this request is filtered by `ProviderId` from the token.

**`GET /api/providers/{id}`:**
1. `{id:guid}` route constraint: not a GUID → no route → `404` with an empty body (as for any unknown URL; it says nothing about data).
2. `GetProviderQueryHandler` → `IProviderReader.FindAsync(id)` → SQL: `WHERE p.Id = @id AND p.Id = @currentProviderId` (shape; EF writes it its own way).
3. Own id → `200` with the profile, `Cache-Control: no-store`. Another Provider's id, or an id that does not exist → `404 resource.not_found`, **the same body** (decision 5).


`ExecuteUpdateAsync` / `ExecuteDeleteAsync` skip `SaveChanges`, but they are queries, so the filter applies to them: they can only change the current Provider's rows.

**Opt-outs** (`IgnoreQueryFilters(["ProviderIsolation"])`, named, so other future filters such as soft delete stay on):

## 3. Alternatives
### Decision A: how isolation is enforced
- **Explicit `.Where(x => x.ProviderId == current)` in every query:** visible, no magic; one forgotten `Where` leaks data, and review is the only guard.
- **EF Core global query filter + write guard (chosen):** a forgotten `Where` cannot leak; reads of another Provider's id find nothing, so 404 comes naturally. Costs: the filter is invisible at the call site; anonymous paths need explicit, named opt-outs; raw SQL (`Database.SqlQuery`, `ExecuteSql`) is not filtered.
- **SQL Server Row-Level Security** (`SESSION_CONTEXT('provider_id')` set per connection): strongest, also covers raw SQL. Costs: a security policy and predicate function per table in migrations, setting the session context on every pooled connection, harder tests, and Azure SQL specifics. Reconsider if raw SQL becomes common.

### Decision B: what "Company profile" is for the required test
- **The `Provider` row, through `GET /api/providers/{id}`:** the Company profile fields will live on `Provider` (1.5, 1.7); an id in the URL is exactly the "another Provider's record" case the criterion describes.
- `GET /api/company-profile` without an id: safe by construction, but there is no other id to ask for, so the test proves less.
- Test-only entity: would need a migration in the real `AppDbContext`.

### Decision C: a token without a valid `provider_id`
- **Invalid token at `OnTokenValidated` → 401:** fails closed before any controller; the client already recovers from 401; `ICurrentProvider` can trust the claim.
- `RequireClaim("provider_id")` on the fallback policy: 403 with an empty body, and does not check that the value is a GUID.
- Check only in `ICurrentProvider`: `500`, and only after the controller has started.

### Decision D: filter `Providers` itself
- **Yes, `Id == current`, fail closed:** the endpoint in B gets 404 from the same mechanism as every later table; opt-outs are named and few (one today).
- No: `GET /api/providers/{id}` needs a hand-written `if (id != current)`, the pattern decision A moves away from.

### Decision 5: the not-found response
- **`404` with `resource.not_found` in our problem format, the same for "missing" and "another Provider's"** stable code for the client, like every other error; the two cases are indistinguishable, so the API never confirms that an id exists. Means one new code and one client text.
- Empty `404` (today's `SuppressMapClientErrors` behaviour): no new code, but the only error without a code; the client would need a special case.
- `403` for another Provider's record: tells an attacker the id exists; the story asks for not-found.

### Decision 6: build the generic `IProviderOwned` part now, with no Provider-owned table yet
- **Now:** the task is "every request is checked", and Epic 2 starts next with Customers; the filter, the write guard and their tests are ready, and the model test fails for any new entity that is neither filtered nor on the allowlist. Tested on a test-only `DbContext` with a `TestItem : IProviderOwned` entity, in its own database in the test SQL Server container, created with `EnsureCreatedAsync`; it uses the same filter setup and interceptor as `AppDbContext`.
- Only the `Providers` filter now; the generic part with Customers (Epic 2): less code today, but the first Epic 2 story then carries the design and the risk.

### Decision 7: where database tests get their database
Today 30 tests need a migrated database and are **skipped** unless `TEST_CONNECTION_STRING` points at one (the Compose database); a plain local `dotnet test` does not run them, and on `main` CI runs them only in the `smoke` job, against the shared Compose database.
- **A SQL Server container started by the tests (Testcontainers), for the new 1.3-T5 tests only:** the isolation tests always run; each run gets a fresh, migrated database; the real SQL Server and the real migrations, not an imitation. Smaller change than moving every test; costs: two ways to get a database side by side until the existing tests are moved (a separate, later task), Docker must run, container start adds about 15–30 s per test project, one test package.
- The same for every database test: `dotnet test` alone runs everything, but a larger change outside this task; left to the later task.
- Keep `TEST_CONNECTION_STRING`: no change; tests stay skipped locally by default, and a green run can mean "the database tests never ran".

When Docker is not running, a container test **fails** with a clear message (not skipped): Docker is already a prerequisite in the README, and skipping is how these tests went unrun until now.

## 4. Chosen approach and why
- **A:** EF Core named query filter `ProviderIsolation` + `ProviderIsolationSaveChangesInterceptor`; current Provider from `ICurrentProvider`.
- **B:** `GET /api/providers/{id}` returns the Provider row as the Company profile.
- **C:** `OnTokenValidated` rejects a token without a valid `provider_id` → `401`.
- **D:** `Providers` filtered by `Id == current`; one named opt-out in `AccountService`.
- **5:** `404 resource.not_found`, same body for missing and foreign ids.
- **6:** the generic part now, tested on SQL Server with a test-only model; the model test guards new entities.
- **7:** the new tests of this task on a Testcontainers SQL Server with the real migrations; fail without Docker; the existing database tests unchanged until the later task.

## 5. Risks and impact
1. **Invisible filter.** A developer may not know reads are filtered.
2. **Opt-outs and raw SQL bypass the filter.** `IgnoreQueryFilters`, `Database.SqlQuery` and `ExecuteSql` are not filtered.
3. **A new entity without `IProviderOwned`.** Stopped by the model test: every entity type must have the `ProviderIsolation` filter or be on the allowlist (Identity types, `RefreshToken`); adding to the allowlist is a visible change in review.
4. **Fail-closed surprises.** Code that runs with no current Provider (a background job in a later epic, a test with `NoCurrentProvider`) sees no rows and cannot write Provider-owned rows. Intended; such code needs its own explicit design.
5. **A deleted Provider with a still-valid token** (up to 1 hour): the filter finds nothing → 404s, writes rejected by the database foreign key. No data of another Provider is reachable.
6. **`AppDbContext` constructor change:** `AppDbContextFactory` and test code that create the context by hand pass `NoCurrentProvider`. Migrations are unaffected.
7. **Shared files:** `DependencyInjection` (Api, Infrastructure, Application), `AppDbContext`, `ErrorCodes`, `error-messages.ts`, `openapi.json`, `api-client.ts` are also changed by 1.3-T3/T4 and Story 1.4. Small conflicts possible.
8. **Test containers need memory.** `dotnet test` runs the two test projects in parallel, so two SQL Server containers start at once (SQL Server needs at least 2 GB each). Docker Desktop's default limit (half of the computer's memory) is usually enough; 
9. **Two ways to get a test database.** Until the later task moves them, the existing tests use `[RequiresDatabaseFact]` and `TEST_CONNECTION_STRING`, the new ones `SqlServerTestDatabase`. A new database test should use the container; the README says so.
11. **Slower test runs:** about 15–30 s for the container start, plus the image pull (about 1.5 GB) the first time on a machine without it.


## 6. Technologies
Nothing new in production. EF Core 10 named query filters and `SaveChangesInterceptor`; ASP.NET Core `JwtBearerEvents.OnTokenValidated`, `IHttpContextAccessor`. Tests: xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing`; new test-only package `Testcontainers.MsSql` 4.16.0, which needs Docker on the machine running the tests.

## 7. Questions for the BA/QA intern
None

## 8. Estimate
Isolation about 3 h (filter, interceptor, endpoint, tests), the test container for the new tests about 1 h.

Estimated: **4 hours**.
