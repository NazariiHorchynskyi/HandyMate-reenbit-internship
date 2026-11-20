# Design Note: 2.4-T1a and 2.4-T1b. CatalogItem model, migration and endpoints to list, create, read, edit and delete
**Task:** [2.4-T1a Tests: CatalogItem model, migration and endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/151) and [2.4-T1b Add the CatalogItem model, migration and endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/152) (Story 2.4: "My Items: manage catalog items")  
**Author:** Roman Melnychuk (2.4-T1a), Andriy (2.4-T1b)  
**Date:** 2026-11-19

## 1. What this touches
The server side of My Items: one catalog per Provider, made of the Provider's `CatalogItem` rows (no Catalog table). One note for both halves of the pair:

- **2.4-T1a (Roman):** the stubs and the failing tests. The stubs fix the contract in section 4 (types, methods, routes); every method body throws `NotImplementedException` and every controller action returns `501`.
- **2.4-T1b (Andriy):** the real code behind the same signatures, the EF Core configuration, the `DbSet`, the migration, `openapi.json`, the regenerated client and the error texts in `error-messages.ts`. Done when every test of 2.4-T1a passes and nothing else changed its expectations.

Everything copies the Customer pattern (Design Note 2.1-T2): `IProviderOwned` isolation, a `Version` concurrency token with `409`, field error codes from the Application layer, `Cache-Control: no-store`.

## 2. Data flow
1. The client sends `POST`, `PUT` or `DELETE /api/catalog-items[/{id}]` or a `GET`. The Provider comes only from the access token (`ICurrentProvider`); no route or body names one.
2. Create and edit: `CatalogItemValidator` checks the input before anything is loaded and returns every field error at once (`400 validation.failed`).
3. The handler loads the item through `ICatalogItemRepository`. The isolation query filter hides other Providers' rows, so a missing and a foreign id are both `404 resource.not_found`.
4. Edit: a `version` other than the stored one is `409 resource.changed_elsewhere`; a save that loses the race in the database is the same `409`. `CatalogItem.Update` raises `Version` by 1.
5. Delete: one `DELETE ... WHERE Id = @id` through the isolation filter, without the version. No row deleted means `404`.
6. The answer is the item (`id`, `name`, `unitPrice`, `type`, `taxStatus`, `version`), the list `{ items: [...] }`, or `204` for a delete, always with `Cache-Control: no-store`.

## 3. Alternatives

### A. Reads: a separate reader, as on Customer, or the repository
#### Option A1: `ICatalogItemReader` and `ICatalogItemListReader` next to the repository
- **Pros:** the same shape as Customer.
- **Cons:** three ports and three Infrastructure classes for one flat entity; Customer needed them for its child tables and the list projection.
#### Option A2: one `ICatalogItemRepository` with `ListAsync` and a no-tracking `GetAsync`
- **Pros:** one port; the card says the handlers "call the repository". The list row and the card have the same fields, so one read model (`CatalogItemDetails`) serves both.
- **Cons:** a small difference from Customer.

### B. Delete: load and remove, or one `ExecuteDelete`
#### Option B1: `FindAsync` + `Remove` + `SaveChangesAsync`
- **Cons:** EF Core puts the `Version` concurrency token into the `DELETE ... WHERE`, so an edit on another device between the load and the delete makes the delete fail, although the delete does not check the version (open question 3).
#### Option B2: `DeleteAsync(id)` with `ExecuteDeleteAsync`
- **Pros:** one statement; the isolation query filter limits it to the Provider's rows; no version; "0 rows" is the not-found answer, also for an item deleted a moment ago on another device.
- **Cons:** the save interceptor does not see `ExecuteDelete` (only the query filter guards it). Acceptable: it writes no values, so it cannot move a row to another Provider (see `IProviderOwned` remarks); the API isolation test covers it.

### C. Where the migration test gets its schema
#### Option C1: an empty migration in 2.4-T1a
- **Cons:** 2.4-T1b would have to replace it, and `HasPendingModelChanges` would fail in between.
#### Option C2: tests that read the shared, fully migrated test database (`INFORMATION_SCHEMA`, `sys.indexes`, `sys.foreign_keys`)
- **Pros:** they name no migration, so they compile now and fail (no table, empty result); 2.4-T1b only adds the migration.

## 4. Chosen approach and why

### 4.1 Model and contract (A2, B2)
**Reason:** the smallest set of types that keeps the Customer layering; every signature below is the contract 2.4-T1b keeps. All new `.cs` files follow `src/server/.editorconfig`.

**Domain, `ServiceProvider.Domain/CatalogItems/`**
- `enum CatalogItemType { Service, Material }`, `enum TaxStatus { Taxable, NotTaxable }`.
- `static class CatalogItemRules`: `NameMaxLength = 100`, `UnitPriceMax = 999_999.99m`, `UnitPriceDecimals = 2`; `string? CleanName(string?)` (trim, then Unicode form C; null when nothing is left; inner spaces are kept); `bool IsSingleLine(string)` (no `\r`, `\n`, U+0085, U+2028, U+2029); `bool IsValidUnitPrice(decimal)` (0 to 999,999.99, `decimal.Round(value, 2) == value`, so `80.250` is fine and `80.255` is not).
- `sealed class CatalogItem : IProviderOwned`: `Guid Id`, `Guid ProviderId`, `string Name`, `decimal UnitPrice`, `CatalogItemType Type`, `TaxStatus TaxStatus`, `int Version`, `DateTimeOffset CreatedAt`.
  - `static CatalogItem Create(Guid providerId, DateTimeOffset utcNow, string name, decimal unitPrice, CatalogItemType type, TaxStatus taxStatus)`: Version 0, a version 7 GUID; throws `ArgumentException` for an empty Provider, a non-UTC time or a broken rule.
  - `void Update(string name, decimal unitPrice, CatalogItemType type, TaxStatus taxStatus)`: replaces every field, `Version++`; a broken rule throws and changes nothing.

**Application, `ServiceProvider.Application/CatalogItems/`**
- `sealed record CatalogItemInput(string? Name, decimal? UnitPrice, CatalogItemType? Type, TaxStatus? TaxStatus)`: nullable, so a missing value is a field error.
- `static class CatalogItemValidator`: fields `name`, `unitPrice`, `type`, `taxStatus`; `IReadOnlyList<CatalogItemError> Validate(CatalogItemInput)`; at most one error per field. An enum value that is not defined counts as missing.
- `static class CatalogItemErrorCodes` (section 4.2), `sealed record CatalogItemError(string Code, string Field)`.
- `enum CatalogItemChangeStatus { Saved, Invalid, NotFound, ChangedElsewhere }`; `sealed class CatalogItemChangeResult` with `Status`, `Item` (`CatalogItemDetails?`), `Errors` and `Saved(...)`, `Invalid(...)`, `NotFound()`, `ChangedElsewhere()`.
- `sealed record CatalogItemDetails(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, TaxStatus TaxStatus, int Version)` with `static From(CatalogItem)`.
- `interface ICatalogItemRepository`:
  - `void Add(CatalogItem item)`;
  - `Task<CatalogItem?> FindAsync(Guid catalogItemId, CancellationToken)`: tracked, for an edit;
  - `Task<CatalogItemDetails?> GetAsync(Guid catalogItemId, CancellationToken)`: no tracking, for a read;
  - `Task<IReadOnlyList<CatalogItemDetails>> ListAsync(CancellationToken)`: all the Provider's items, by name then id (the `(ProviderId, Name)` index); the client sorts them its own way (2.4-T2);
  - `Task<bool> DeleteAsync(Guid catalogItemId, CancellationToken)`: true when a row was deleted;
  - `Task<bool> SaveChangesAsync(CancellationToken)`: false on a version conflict, as on Customer.
- Commands and queries, each in its own folder with its handler (`HandleAsync(command, CancellationToken)`):
  - `CreateCatalogItem/`: `CreateCatalogItemCommand(CatalogItemInput Item)`; `CreateCatalogItemCommandHandler(ICatalogItemRepository, ICurrentProvider, TimeProvider)` → `CatalogItemChangeResult`.
  - `UpdateCatalogItem/`: `UpdateCatalogItemCommand(Guid CatalogItemId, CatalogItemInput Item, int Version)`; `UpdateCatalogItemCommandHandler(ICatalogItemRepository)` → `CatalogItemChangeResult`.
  - `GetCatalogItem/`: `GetCatalogItemQuery(Guid CatalogItemId)`; `GetCatalogItemQueryHandler(ICatalogItemRepository)` → `CatalogItemDetails?`.
  - `ListCatalogItems/`: `ListCatalogItemsQuery()`; `ListCatalogItemsQueryHandler(ICatalogItemRepository)` → `IReadOnlyList<CatalogItemDetails>`.
  - `DeleteCatalogItem/`: `DeleteCatalogItemCommand(Guid CatalogItemId)`; `DeleteCatalogItemCommandHandler(ICatalogItemRepository)` → `bool` (false = not found).
- The five handlers are registered in `AddApplication`.

**Infrastructure**
- 2.4-T1a: `CatalogItemRepository : ICatalogItemRepository` whose methods throw, registered in `AddInfrastructure`, so the controller can be created and the API tests get `501`, not `500`. No `DbSet`, no configuration: `HasPendingModelChanges` must stay false until the migration exists.
- 2.4-T1b: the real repository; `DbSet<CatalogItem> CatalogItems`; `CatalogItemConfiguration` with table `CatalogItems`, `Name nvarchar(100)` required, `UnitPrice decimal(9,2)`, `Type` and `TaxStatus` stored by name as `nvarchar(20)` not null (as the Customer Address label), `Version int` concurrency token default 0, `CreatedAt datetimeoffset`, a non-unique `(ProviderId, Name)` index, FK to `Providers` with cascade; the migration `AddCatalogItems` after `AddCustomerNameIndex`.

**Api**
- `CatalogItemsController`, route `api/catalog-items`: `POST` (`CreateCatalogItem`, `201` + `Location` via route `GetCatalogItem`), `GET` (`ListCatalogItems`), `GET {id:guid}` (`GetCatalogItem`), `PUT {id:guid}` (`UpdateCatalogItem`), `DELETE {id:guid}` (`DeleteCatalogItem`, `204`). It takes the five handlers in its constructor.
- `Dto/CreateCatalogItemRequest(string? Name, decimal? UnitPrice, CatalogItemType? Type, TaxStatus? TaxStatus)` and `Dto/UpdateCatalogItemRequest(..., int Version)`: enums as strings (`"Service"`, `"Material"`, `"Taxable"`, `"NotTaxable"`) with `JsonStringEnumConverter`; numbers strict (a price or version sent as a string is refused). An unknown enum string makes the body unreadable: `400 validation.failed` without field errors, as on Customer.
- `Dto/CatalogItemResponse(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, TaxStatus TaxStatus, int Version)`, `Dto/CatalogItemListResponse(IReadOnlyList<CatalogItemResponse> Items)`.

### 4.2 Rules and error codes
One code per rule, in `CatalogItemErrorCodes`, published in `ErrorCodes` in 2.4-T1a. Their texts in `error-messages.ts` are 2.4-T1b.

| Rule | Code | Field |
|---|---|---|
| Name empty or spaces only | `catalog_item.name_required` | `name` |
| Name over 100 after trimming | `catalog_item.name_too_long` | `name` |
| Name with a line break | `catalog_item.name_invalid` | `name` |
| Price missing | `catalog_item.price_required` | `unitPrice` |
| Price below 0, above 999,999.99 or with a 3rd decimal place | `catalog_item.price_out_of_range` | `unitPrice` |
| Type missing | `catalog_item.type_required` | `type` |
| Tax status missing | `catalog_item.tax_status_required` | `taxStatus` |

Any other character in the name is fine (`#2 filter`, `3/4" pipe`, `Café cleaning`); names do not have to be unique.

### 4.3 The migration test without a migration (C2)
`AddCatalogItemsMigrationTests` has three tests that read the shared test database: the columns (name, type, length, precision and scale, nullability, default), the `(ProviderId, Name)` index, and the FK to `Providers` with cascade. They name no migration and no Infrastructure type, so they compile now and fail on an empty result. No "existing data survives" test: the migration only adds a table.

### 4.4 Which tests fail now and which already pass
Every new test fails with the stubs, except these, which pass because the behaviour already exists. They stay as they are:
- `CatalogItem_is_IProviderOwned` (Domain): the stub already declares the interface.
- `No_token_returns_401` (Api, 5 cases): the fallback authorization policy answers before any action runs.
- `An_unknown_type_makes_the_body_unreadable` (Api): model binding answers before the action.
- `Every_catalog_item_code_is_published` (Api, `ErrorCodesTests`): the `ErrorCodes` entries are part of 2.4-T1a.
- The existing architecture tests (`PrivateNotesTests`, `NoCustomerDeleteTests`, layering) and every existing test stay green.

### 4.5 Test list
| Project | File | Tests | Card |
|---|---|---|---|
| Domain | `CatalogItems/CatalogItemTests.cs` | 5: Create sets every field (trimmed name, Version 0); Create needs a Provider and a UTC time; Update changes every field and raises Version; a broken rule throws and changes nothing (theory); implements `IProviderOwned` | Domain |
| Application | `CatalogItems/CatalogItemValidatorTests.cs` | 12: valid; name required (null, empty, spaces); 100 valid, 101 too long; spaces around 100 characters are trimmed; line break invalid; other characters valid; price required; 0, 0.01, 80.25, 80.250, 999,999.99 valid; 1,000,000.00, −0.01, 80.255 out of range; type required (null and undefined value); tax status required; empty input gives all 4 errors | Validator |
| Application | `CatalogItems/<Command>/...HandlerTests.cs` | 12: create saves for the signed-in Provider / invalid adds nothing; update saves with Version + 1 / invalid loads nothing / not found / stale version / lost race; get returns / not found; list returns the rows; delete true / not found | Handlers |
| Infrastructure | `Persistence/Migrations/AddCatalogItemsMigrationTests.cs` | 3: columns, index, FK | Migration |
| Api | `Controllers/CatalogItemsControllerTests.cs` | 13 (17 cases): create 201 + Location + no-store, read returns the same; invalid body gives each code (empty body; bad values); unknown type; two items with the same name; empty list for a new Provider; list with every field; edit 200 + Version + 1; stale version 409; delete 204, then 404 on get, edit and delete and gone from the list; isolation (B gets 404 on A's item for get, edit and delete, A's item unchanged); B's list never has A's items; 401 theory (5 cases) | API, isolation, 401 |
| Api | `Errors/ErrorCodesTests.cs` | 1: every catalog item code is published | Error codes |

**46 tests** (50 cases): 42 fail, 4 pass now (4.4; the 401 theory is 5 of the passing cases). "Two items with the same name both valid" is checked through the API, where uniqueness could actually be refused, not in the stateless validator.

### 4.6 PR size
| Part | Lines (about) |
|---|---|
| Stubs: Domain 120, Application 260, Api 200, Infrastructure stub and DI 40 | 620 |
| Tests: Domain 110, validator 170, handlers 280, migration 110, Api 450, error codes 15 | 1,135 |
| **Total** | **about 1,750** |

This is over the 1,000-line limit, so 2.4-T1a goes in two PRs, split by layer (branches in 4.7):
- **PR 1, model and rules (about 960):** Domain and Application stubs; Domain, validator and handler tests.
- **PR 2, persistence and API (about 790):** Api stubs, `ErrorCodes`, the Infrastructure stub and DI; migration, API and error code tests.

### 4.7 Branches and how Andriy continues
1. **PR 1** is the branch `task/catalog-item-tests-#151` itself (made from `feature/2.4-my-items`).
2. **PR 2** is `task/catalog-item-api-tests-#151`, made from `task/catalog-item-tests-#151` after PR 1. Its PR goes into `task/catalog-item-tests-#151` and is merged right after the review, even with failing tests (they are meant to fail until 2.4-T1b).
3. When both parts are in `task/catalog-item-tests-#151`, Andriy branches `task/catalog-item-model-#152` from it and makes the tests pass without changing what they expect. If a test looks wrong, he tells Roman instead of changing it.
4. His PR goes into `task/catalog-item-tests-#151`; Roman reviews it.
5. When the branch is green (format, build with 0 warnings, all tests, `openapi.json` and client regenerated), Roman opens the PR into `feature/2.4-my-items`.

## 5. Risks and impact
1. **Contract drift:** if 2.4-T1b changes a signature or a field name, the tests stop compiling and the client generated later differs from this note. Mitigation: section 4.1 is the contract; a change is agreed first and written here.
2. **`openapi.json` written by every build:** the controller stub changes it in 2.4-T1a. It is never staged in 2.4-T1a; 2.4-T1b commits it with the final XML docs.
3. **`ExecuteDelete` bypasses the save interceptor:** only the query filter guards it. The API isolation test proves another Provider's item is not deleted.
4. **Isolation:** `CatalogItem` is `IProviderOwned`, so `AppDbContextModelTests` checks that the filter is on it once it is in the model.
5. **Decimal binding:** a JSON number too large for `decimal` fails binding (`400 validation.failed` without field errors). The client field (2.4-T3) never sends one.
6. **Existing functionality:** only new types, plus new entries in `ErrorCodes` and both `DependencyInjection` files. Nothing existing changes.

## 6. Technologies
Only what the project already uses: .NET 10, ASP.NET Core 10, EF Core 10 (concurrency token, `ExecuteDeleteAsync`, a migration), SQL Server 2022, NSwag 14, and xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing` and `Testcontainers.MsSql` for tests.

## 7. Questions for the BA/QA intern
1. **Error texts.** Proposed: `name_required` "Add an item name.", `price_required` "Enter a price.", `type_required` "Choose Service or Material.", `tax_status_required` "Choose Taxable or Not taxable.", `name_invalid` "Keep the item name on one line." The form stops Enter, so `name_invalid` is seen only with pasted text. `name_too_long` and `price_out_of_range` need texts too: "Use 100 characters or fewer." and "Enter a price from $0.00 to $999,999.99."
2. **Deleting an item already deleted on another device:** proposed `404`; the client treats it as done and refreshes the list.
3. **Delete without the version:** proposed; an item edited on another device can still be deleted. Confirm.
4. **Spaces inside the name:** the card says only "trimmed", so `AC   repair` keeps its three spaces (Customer names collapse them). Confirm.

## 8. Estimate
**2.4-T1a: 2.5 hours.**

| Task | Estimate | Actual | Similar to this task in |
|---|---|---|---|
| 2.1-T2 Customer model and endpoints | 6 h | about 2.5 h | The same layers and test kinds, but the whole implementation, two child tables and 13 field codes |

This task is only the tests half of a flat entity with 7 codes, but it writes 46 tests and the stubs for every layer, which 2.1-T2 also had.

- design note: 0.5 h;
- stubs: 0.5 h;
- tests: 1.25 h;
- checks and the split into two PRs: 0.25 h.

**2.4-T1b: 2 hours.** It writes the bodies behind the signatures of section 4.1 on the Customer pattern, for a flat entity with no child tables, so it is simpler than 2.1-T2.

- Domain and Application bodies: 0.5 h;
- EF Core configuration, repository and migration: 0.5 h;
- controller, `openapi.json`, regenerated client and error texts: 0.5 h;
- checks, the design note progress and the PR: 0.5 h.

**Decisions of 2.4-T1b that section 4.1 does not fix:**
- **No new tests.** 2.4-T1b adds no tests: it only makes the tests of 2.4-T1a pass, and no existing test changes. The repository is covered through the API tests; a test of its own for the `Version` concurrency token on a real database and for the order of the list is left to Roman to decide.
- **Exceptions.** A broken rule in `CatalogItem.Create` and `Update` throws exactly `ArgumentException` (the tests use `Assert.Throws<ArgumentException>`, which refuses a subclass).
- **Save conflict.** `SaveChangesAsync` handles only `DbUpdateConcurrencyException`: a flat entity has no child rows that could collide on a key first, as on Customer.
- **PR size.** The hand-written code is about 500 lines. `openapi.json`, the `Designer.cs` of the migration, the snapshot and the generated client add more; if the PR is over 1,000 lines with them, it is split in two: Domain, Application and Infrastructure first, then Api, `openapi.json` and the client.

## 9. Progress
### 2.4-T1a
- **2026-11-19, done** as in sections 4.1–4.6, in two PRs (branches in 4.7):
  - **PR 1** `task/catalog-item-tests-#151` → `feature/2.4-my-items` (1,052 lines: code 871, this note 181): the Domain and Application stubs (`ac486e1`); the entity tests (`faddebd`, `e973886`); the validator tests (`6fb1067`); the handler tests (`b6c15bc`).
  - **PR 2** `task/catalog-item-api-tests-#151` → `task/catalog-item-tests-#151` (728 lines): the Api and Infrastructure stubs, the `ErrorCodes` entries and the registrations (`26d922c`); the migration schema tests (`f6edee8`); the API and error code tests (`0fe56b0`).
- **61 new tests: 54 fail, 7 pass**, as section 4.4 says: Domain 10 fail, 1 passes (`IProviderOwned`); Application 41 fail; Infrastructure 3 fail; Api 11 fail, 7 pass (401 × 5, the unknown `type`, the published codes).
- **Checks (on `0fe56b0`):** `dotnet format --verify-no-changes` passes; `dotnet build -c Release` with 0 warnings; `dotnet test` with Docker: every existing test passes (Domain 279, Application 432, Architecture 10, Infrastructure 303 + 1 skipped, Api 461 + 9 skipped; the skips are from before this task). `openapi.json` is not committed (2.4-T1b).
- **Actual:** about 1 h 10 min (2026-11-19), including this note.

### 2.4-T1b
- **2026-11-20, done** as in sections 4.1–4.3 and the decisions of section 8, on the branch `task/catalog-item-model`:
  - **Domain and Application:** `CatalogItemRules`, `CatalogItem.Create` and `Update`, the validator, the result factories, `CatalogItemDetails.From` and the five handlers.
  - **Infrastructure:** the `CatalogItems` `DbSet`, `CatalogItemConfiguration`, the real `CatalogItemRepository` and the migration `AddCatalogItems`.
  - **Api and client:** the five actions of `CatalogItemsController` with their response types and one-line remarks, `CatalogItemResponse.From` and `CatalogItemListResponse.From`, `openapi.json`, the regenerated client and the seven texts in `error-messages.ts`.
- **One change that sections 4.1–4.3 do not mention:** `CatalogItem` keeps `UnitPrice` with exactly 2 decimal places (`150.5` becomes `150.50`). Without it, the `Create` answer had `150.5` and the next read had `150.50` (the `decimal(9,2)` column), and the API test that compares the two answers failed.
- **No tests were added or changed** (section 8). Every test of 2.4-T1a passes.
- **Checks (Release, with Docker):** `dotnet format --verify-no-changes` passes; `dotnet build` with 0 warnings; `dotnet test`: Domain 290, Application 473, Architecture 10, Infrastructure 306 (+ 1 skipped), Api 478 (+ 9 skipped) pass. One Api test fails and it is not from this task: `ProvidersControllerTests.Each_Provider_reads_its_own_profile` expects `Europe/Kyiv` and gets `America/New_York`; it fails the same way on `main` without these changes. `npm run check` and `npm audit --audit-level=high` pass; no vulnerable NuGet packages. A manual run of every endpoint against the Docker stack matched sections 2 and 4.2.
- **Known limits, not changed:**
  - `decimal(9,2)` holds up to 9,999,999.99, ten times `UnitPriceMax`; the limit is kept by the Domain and the validator, and the schema test of 2.4-T1a asks for `(9,2)`.
  - An edit that loses a race with a delete (the item is deleted between the load and the save) answers `409 resource.changed_elsewhere`, not `404`, because `SaveChangesAsync` returns only `bool`. A delete that finishes before the edit already answers `404`.
- **Actual:** to be filled in.
