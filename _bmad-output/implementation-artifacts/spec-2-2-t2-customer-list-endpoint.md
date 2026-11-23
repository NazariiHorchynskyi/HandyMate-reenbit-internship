---
title: '2.2-T2 Customer list endpoint'
type: 'feature'
created: '2026-11-17'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '968c3822cd422d88767046155f01cee9c4f7d868'
context: ['{project-root}/docs/design/epic2/story2/design-note-customer-list-endpoint.md', '{project-root}/.claude/rules/server.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customers tab has no way to load the Provider's Customers. Search runs in the browser, so it needs every row with all of its phones.

**Approach:** `GET /api/customers` returns `{ items: [{ id, name, phones[], firstAddress }] }` for the signed-in Provider, sorted by `Name` then `Id`. It is one SQL projection through the isolation filter. A `(ProviderId, Name)` index serves it. The approved design note: `docs/design/epic2/story2/design-note-customer-list-endpoint.md`.

## Boundaries & Constraints

**Always:**
- Read through the `ProviderIsolation` filter.
- Project in SQL, so `Email`, `PrivateNotes` and `OnSiteContact*` are never selected.
- Send `Cache-Control: no-store`.
- Keep phones as 10 digits in `Position` order. `firstAddress` is the text of the lowest-`Position` Address, or null.
- Log no personal data. `ToString` on the row shows only the id.

**Never:**
- No `search`, paging or archive parameters, and no `400`.
- No `IgnoreQueryFilters`.
- Don't load whole `Customer` entities.
- Don't change the existing create, read and edit endpoints.
- Don't add new error codes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Sorted list | Customers "bob", "Anna", "Carl", two "Dana" | `200`: Anna, bob, Carl, Dana, Dana (case ignored; the two Danas ordered by `Id`) | N/A |
| Rows | One Customer with 2 phones and 2 Addresses; one with none | `phones` in saved order, `firstAddress` = the Address at position 0; the other has `phones: []` and `firstAddress: null` | N/A |
| Empty | A Provider with no Customers | `200 { items: [] }` | N/A |
| Isolation | A and B both have "Linda Carter" with the same phone | Each sees only its own row | N/A |
| No token | No or invalid bearer token | `401 auth.unauthorized` | Existing handler |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Customers/GetCustomer/` -- the pattern to copy: query record, handler, reader port, read model with `PrintMembers` that hides personal data.
- `src/server/ServiceProvider.Application/DependencyInjection.cs` -- register the handler next to `GetCustomerQueryHandler`.
- `src/server/ServiceProvider.Infrastructure/Persistence/CustomerReader.cs` -- the reader pattern (primary-constructor `AppDbContext`, `AsNoTracking`). `Customer.Phones` and `Customer.Addresses` are owned collections that can be projected.
- `src/server/ServiceProvider.Infrastructure/DependencyInjection.cs:63` -- register the reader port next to `ICustomerReader`.
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/CustomerConfiguration.cs` -- add the index. Today the snapshot has only `HasIndex("ProviderId")`.
- `src/server/ServiceProvider.Api/Controllers/CustomersController.cs` -- add the action. Keep `<remarks>` on one line (`openapi.json` line endings).
- `src/server/ServiceProvider.Api/Dto/CustomerResponse.cs` -- the DTO style (`From` factory, XML docs on params).
- `src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/CustomerRepositoryTests.cs` -- helpers to copy (`SeedProviderAsync`, `CreateContextAsync`, `NewCustomer`).
- `src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddCustomersMigrationTests.cs` -- schema-test style using `sys` / `INFORMATION_SCHEMA` queries.
- `src/server/tests/ServiceProvider.Api.Tests/Controllers/CustomersControllerTests.cs` -- `DatabaseFactoryAsync`, `SignUpAsync`, `SendAsync`, `No_token_returns_401` theory.
- `src/server/tests/ServiceProvider.ArchitectureTests/PrivateNotesTests.cs` -- don't change. It already fails if the new types get notes.

## Tasks & Acceptance

**Execution:**
- [x] `Application/Customers/ListCustomers/` -- add `ListCustomersQuery` (empty record), `CustomerListItem(Id, Name, Phones, FirstAddress)` whose `ToString` shows the Id only, `ICustomerListReader.ListAsync(ct)`, and `ListCustomersQueryHandler`. Register the handler.
- [x] `Infrastructure/Persistence/CustomerListReader.cs` -- one projection query, ordered by `Name` then `Id`. Register it.
- [x] `CustomerConfiguration.cs` + migration `AddCustomerNameIndex` (via `dotnet tool run dotnet-ef migrations add`) -- `HasIndex(c => new { c.ProviderId, c.Name })`. Check that EF drops `IX_Customers_ProviderId`.
- [x] `Api/Dto/CustomerListResponse.cs` -- `CustomerListResponse(Items)` and `CustomerListItemResponse(Id, Name, Phones, FirstAddress)`.
- [x] `CustomersController.cs` -- `[HttpGet(Name = "ListCustomers")]` with `200`, `401` and `500` documented, and `no-store`.
- [x] Tests:
  - `ListCustomersQueryHandlerTests` (returns the reader's rows; `ToString`);
  - `CustomerListReaderTests` (container: the matrix rows Sorted list, Rows, Empty and Isolation);
  - the migration schema test (index columns, and `IX_Customers_ProviderId` gone);
  - `CustomersControllerTests` (order and row content, no `email`/`privateNotes`/`onSiteContact*` properties, isolation, empty, `no-store`, and a `GET /api/customers` case in the `401` theory).
- [x] `openapi.json` and the client -- rebuild the server, then `npm run api:generate` in `src/client`, and commit the regenerated files.

**Acceptance Criteria:**
- Given a signed-in Provider, when they call `GET /api/customers`, then the answer is `200` with only their Customers in the shape and order above, and `Cache-Control: no-store`.
- Given the new row types, when the architecture tests run, then `PrivateNotesTests` passes unchanged.
- Given the migration, when the database is migrated, then `Customers` has `IX_Customers_ProviderId_Name (ProviderId, Name)` and no `IX_Customers_ProviderId`.

## Implementation Notes

- Files: `Application/Customers/ListCustomers/` (query, handler, `CustomerListItem`, `ICustomerListReader`), `Infrastructure/Persistence/CustomerListReader.cs`, `Api/Dto/CustomerListResponse.cs`, `CustomersController.ListAsync`, migration `20261117175303_AddCustomerNameIndex` (drops `IX_Customers_ProviderId`, creates `IX_Customers_ProviderId_Name`), `openapi.json`, `src/client/src/app/api/generated/api-client.ts`.
- The generated client method is `listCustomers()` (NSwag names it from the operation id), not `list` as the design note says.
- The reader test orders equal names using `SqlGuid`, because SQL Server orders `uniqueidentifier` values differently from .NET.
- The `CustomerListResponse` summary stays on one line so that `openapi.json` line endings match between Windows and CI.
- Checks (implementer): format, Release build (0 warnings), `dotnet test` (1,394 passed, with the same 10 skips as before), `npm run api:generate` and `npm run check` all pass. Re-run by the orchestrator: the 28 covering tests pass.
- The regenerated files are not committed yet. Committing them waits for the developer.

- Review patches applied (implementer: findings 6, 8, 13 and 14; orchestrator: 9 and 16). Re-verified: `dotnet format --verify-no-changes` passes, Release build has 0 warnings, `dotnet test` passes (Domain 277, Application 399, Architecture 9, Infrastructure 281 + 1 skipped, Api 428 + 9 skipped), `npm run api:generate` produces no further diff, and `npm run check` passes (1,317 tests; the only warning is the existing `company-profile-form.scss` budget).

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge | A case-sensitive collation would break the order where case is ignored | false | Azure SQL is `SQL_Latin1_General_CP1_CI_AS` (`infrastructure/modules/sql.bicep:79`), local SQL Server uses the same default, and the reader test confirms the order on the container | rejected |
| 2 | edge | The list query has no row cap | low | Paging is explicitly open in the task ("not needed until lists grow"), and Providers have hundreds of Customers | rejected (intent excludes) |
| 3 | edge + blind | The generated TS type for `firstAddress` is `string \| undefined`, but the server sends `null` | low | The NSwag `nullValue` setting is project-wide and existing fields such as `onSiteContactName` are generated the same way; client code uses `??`. Fixing it means changing generator config for the whole client | rejected |
| 4 | blind | `CustomerListItemResponse` uses the default `ToString` with personal data | low | Nothing logs response DTOs, and the existing `CustomerResponse` uses the same default. The fix adds an override | rejected |
| 5 | blind | Ordering relies on the database's default collation | false | Same evidence as #1 | rejected |
| 6 | blind | The migration test asserts every index on `Customers`, so an unrelated future index would break it | low | Real: the query has no filter by index name. The fix is a direct correction | patch |
| 7 | blind | `Down()` is not tested | low | No migration in the repo tests `Down`, and a test would add new code for a rare path | rejected |
| 8 | blind | The "with no sort" comment was never measured | low | The projection joins `CustomerPhones`, so EF adds child keys to `ORDER BY`. Fixed by rewording the comment | patch |
| 9 | blind | The design note says the method is `list`; the generated one is `listCustomers` | low | A direct factual correction in the design note | patch (orchestrator) |
| 10 | blind | The rebase and migration-regeneration plan isn't tracked in the spec | low | The fix would edit this spec. It is already risk 7 in the design note | rejected |
| 11 | blind | `.claude/rules/server.md` and `CLAUDE.md` Project Structure don't list Customers | medium | Verified: `server.md` has no Customers entries, a gap that dates from the Customer model task and grows with this one | defer (agent-context files) |
| 12 | blind | Test setup helpers are copied between test classes | low | This is the repo's convention: each container test class has its own helpers. Moving them to Shared is a refactor | rejected |
| 13 | blind | The name `AssertCardAsync` no longer matches its use for list answers | low | A direct rename | patch |
| 14 | blind | `HasIndex` sits between property lines | low | A direct move | patch |
| 15 | blind | The API test doesn't cover the equal-name tie-break | low | The reader container test covers the matrix row. Adding an API test is more code for a guarantee already tested | rejected |
| 16 | blind | `epic-2-context.md` is missing a blank line before `## Stories` | low | A direct correction | patch (orchestrator) |
| 17 | blind | The Code Map cites a line number (`DependencyInjection.cs:63`) | low | The fix would edit this spec | rejected |
| — | verification-gap | No verification gaps found | — | — | — |

## Verification

**Commands** (from `src/server`, Docker running):
- `dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes.
- `dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings; `openapi.json` updated with `ListCustomers`.
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (only the skips that existed before).
- `cd ../client && npm run api:generate && npm run check` -- expected: passes.
