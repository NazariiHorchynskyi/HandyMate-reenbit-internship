---
title: '2.3-T2 Archive and restore endpoints for a Customer (without the list part)'
type: 'feature'
created: '2026-11-17'
status: 'done'
baseline_commit: '1d6fe60e74d2b7b209d7627673a75b577693d913'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story3/design-note-archive-and-restore-endpoints.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The client chose archive with reactivation and no delete (D6). A Customer has no archived state, so the Archive and Restore screens (2.3-T1, 2.3-T3) have nothing to call.

**Approach:** Add `Customer.ArchivedAt` and two idempotent `POST` endpoints that set and clear it. An archived Customer stays readable by id. `PUT` is not changed and does not block it: the client hides Edit, and the raised `Version` stops a form that was open during the archive. The `archived` list filter and `archivedCount` wait for the list (2.2-T2); the duplicate phone check is not touched (open BA question).

## Boundaries & Constraints

**Always:** `Version` rises by 1 only on a real change; a repeat answers `200` with the card unchanged and saves nothing. Load through the isolation filter (unknown id and another Provider's id both `404`). Answers carry `Cache-Control: no-store`. The write goes through `ICustomerRepository`. A lost race is the existing `409 resource.changed_elsewhere`, with no retry. Add only new entries to shared files (`openapi.json`, generated client).

**Never:** No `DELETE` endpoint or `[HttpDelete]`. No global query filter for archived Customers. No list filter, `archivedCount` or index on `ArchivedAt`. No `customer.archived` code and no archived check in `PUT` or `Customer.Update`. No change to the duplicate phone check. No body or `version` in archive/restore. No client screens.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior |
|----------|--------------|---------------------------|
| Archive | active Customer | `200` card, `archivedAt` set, `version`+1 |
| Archive repeat | already archived | `200` same card, same `version` |
| Restore | archived Customer | `200` card, `archivedAt` null, `version`+1 |
| Restore repeat | active Customer | `200` same card, same `version` |
| Read archived | `GET /{id}` | `200` with `archivedAt` |
| Edit with the old version | `PUT` with the version read before the archive | `409 resource.changed_elsewhere` |
| Edit after restore | `PUT` with the latest version | `200` |
| Unknown / other Provider's id | archive or restore | `404 resource.not_found`, same body for both |
| No token | any new endpoint | `401` |
| Lost race | concurrent save | `409 resource.changed_elsewhere`, no retry |

</frozen-after-approval>

## Code Map

Under `src/server/` unless stated.
- `ServiceProvider.Domain/Customers/Customer.cs` -- `ArchivedAt`, `IsArchived`, `Archive(utcNow)` (UTC check like `Create`), `Restore()`; both return whether they changed anything. `Update` unchanged.
- `ServiceProvider.Application/Customers/` -- `GetCustomer/CustomerDetails.cs` (`ArchivedAt`); new `ArchiveCustomer/`, `RestoreCustomer/` (command + handler) and `CustomerStateChange.cs` (shared load, change, save); `DependencyInjection.cs`.
- `ServiceProvider.Infrastructure/Persistence/` -- `Configurations/CustomerConfiguration.cs` (nullable `datetimeoffset`, no default), migration `AddCustomerArchivedAt`. `CustomerRepository` unchanged.
- `ServiceProvider.Api/` -- `Controllers/CustomersController.cs` (two actions; one-line XML remarks), `Dto/CustomerResponse.cs` (`archivedAt`), `openapi.json` (rebuilt). Client: generated `api-client.ts` (`npm run api:generate`).
- Tests mirror source paths: Domain `CustomerTests`, Api `CustomersControllerTests`, Infrastructure `Migrations/` (pattern: `AddCustomerPhoneNumberIndexMigrationTests`), a new architecture test.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `ArchivedAt`, `Archive`, `Restore`; domain tests (`Version` rises only on a real change)
- [x] Application: `CustomerDetails.ArchivedAt`, two handlers (no retry), DI
- [x] Infrastructure: mapping and migration; migration test (an existing Customer stays active)
- [x] Api: two `POST` actions, `archivedAt` in the response; rebuild `openapi.json`
- [x] API flow test: archive, repeat, `GET`, `PUT` with the old version `409`, restore, repeat, `PUT` `200`, other Provider's id `404`; `401` for both routes
- [x] Architecture test: no DELETE action on `CustomersController`
- [x] Client: `npm run api:generate`

**Acceptance Criteria:**
- Given the repository checks, when `dotnet format`, `dotnet build -c Release`, `dotnet test -c Release` and the client `npm run check` run, then all pass and the committed `openapi.json` and generated client match the build.
- Given an archived Customer, when it is read by id, then `archivedAt` is returned.
- Given the existing Customers table, when the migration runs, then every row stays active.

## Implementation Notes

- `Archive`/`Restore` return a bool; `CustomerStateChange.ApplyAsync` does load, change and save for both handlers.
- The architecture test checks only `CustomersController`: `ProvidersController` already has a logo `[HttpDelete]`.
- No separate handler tests, as the design note says; the lost race is not tested on its own. The repository tests already cover a real lost save.
- The four client customer specs got `archivedAt: undefined` because the generated `CustomerResponse` now requires it.
- `ProvidersControllerTests.Each_Provider_reads_its_own_profile` fails on the baseline too (expects `Europe/Kyiv`, gets `America/New_York`).
- Not done: the stale Project Structure in `CLAUDE.md` and `.claude/rules/server.md` (no `Customers/` folders were listed before either).
- Size now: about 216 lines of code, 179 of tests, 809 generated.

## Spec Change Log

- 2026-11-17, human renegotiation after review: the design note was revised after this spec was approved (D.A: `PUT` does not block an archived Customer; C.A: a lost race is `409`, no retry; 3 h estimate). The frozen intent, constraints and matrix were changed to match. Removed: `customer.archived`, the archived check in `PUT` and `Customer.Update`, the retry loop, the client text. KEEP: idempotent archive/restore, `Version` raised only on a real change, `404` for another Provider, the migration and its test.

## Review Triage Log

First review (three layers, on the first implementation): one real finding, patched (the `PUT` remarks lacked a note about the new `409`; superseded by the change above). Rejected as false or low: archive/restore without `version` can override another device (decided in the note, C.A); UTC check before the idempotency check; no Restore handler test; narrow `NoCustomerDeleteTests` (deliberate); no `no-store` assertions (they exist); duplicated server and client text; no `RestoredAt`; no-op `Property` line; restore without a phone check (by design); bare `409` in the client (only an unparsed body).

Second review (external, 20 findings, after the note changed): the finding that the code contradicted the revised note was real and led to the change above. That change also removed the findings about the untested retry loop, the `PUT` check order, the client handling of `customer.archived`, and `Customer.Update` throwing. Fixed: the stale `version` docs (`Customer.cs`, `CustomerResponse.cs`, `PUT` remarks). Rejected: `AcceptVerbs`/`MapDelete` in the architecture test (all Customer routes are in one controller), migration `Down` and the hard-coded previous migration, an audit log, restore without a phone check (open BA question), the spec status (no other status exists; file an issue for the old failing test).

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes` (in `src/server`) -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: success; `openapi.json` changed only by the new entries
- `dotnet test ServiceProvider.slnx -c Release` (Docker running) -- expected: all pass except the old Providers test above
- `npm run api:generate && npm run check` (in `src/client`) -- expected: success
