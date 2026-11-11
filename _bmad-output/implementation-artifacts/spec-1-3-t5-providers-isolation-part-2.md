---
title: 'Generic Provider-owned isolation and save guard (1.3-T5, part 2)'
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

**Problem:** Part 1 filters reads of `Providers` only. Nothing filters future Provider-owned tables (Customers come next, in Epic 2), and nothing stops a write to another Provider's row, e.g. one loaded through an opt-out.

**Approach:** Design note decisions A and 6, built now with no real Provider-owned table:
- an `IProviderOwned` marker;
- the `ProviderIsolation` filter applied to every `IProviderOwned` entity;
- `ProviderIsolationSaveChangesInterceptor`, implementing the design note §2 write table;
- a model test that fails for any entity that has neither the filter nor a place on the allowlist.

They are proven on a test-only context with `TestItem : IProviderOwned` in the test SQL Server container.

## Boundaries & Constraints

**Always:**
- Fail closed: with no current Provider, owned rows are invisible and every guarded write throws.
- A thrown guard is an `InvalidOperationException` (`500` through `ApiExceptionHandler`).
- The filter and the guard are the same code for `AppDbContext` and the test context.
- Every `AppDbContext`, from DI or made by hand, is guarded.
- New database tests use `SqlServerTestDatabase`.

**Never:**
- No commits.
- No migration and no real Provider-owned entity.
- No behaviour change to part 1's endpoint, token check or opt-out.
- No CI edit.
- No change to the existing 30 database tests.

## I/O & Edge-Case Matrix

Writes are the design note §2 table. "P" is the current Provider; "none" means there is no current Provider.

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Owned Added, `ProviderId` empty | P / none | P: `ProviderId` set to P and saved / none: throw | `InvalidOperationException` |
| Owned Added, `ProviderId` = P | P / none | saved / throw | same |
| Owned Added, `ProviderId` ≠ P | any | throw | same |
| Owned Modified/Deleted, row of another Provider (loaded via opt-out) | any | throw | same |
| Owned Modified with `ProviderId` changed | any | throw (a row never moves) | same |
| `Provider` Added | P / none | allowed (sign-up) | N/A |
| `Provider` Modified/Deleted, `Id` ≠ P | any | throw | same |
| Owned reads | A / B / none | only own rows / none | N/A |
| `ExecuteDeleteAsync` / `ExecuteUpdateAsync` | as A | only A's rows change | N/A |

</frozen-after-approval>

## Code Map

Server paths are under `src/server/`.

- `ServiceProvider.Domain/Providers/Provider.cs` -- the only entity today; put `IProviderOwned.cs` beside it.
- `ServiceProvider.Infrastructure/Persistence/AppDbContext.cs`
  - Today the context has the part-1 `Provider` filter (`p => CurrentProviderId != null && p.Id == CurrentProviderId`), with `CurrentProviderId` a private member, and the `ProviderIsolationFilter` constant.
  - Add the generic owned filter and the interceptor.
  - Update the XML remarks: the write guard exists now.
- `ServiceProvider.Infrastructure/DependencyInjection.cs:39-42` -- `AddDbContext`. It is not needed if the context adds the interceptor itself (see Design Notes).
- Hand-made contexts:
  - `AppDbContextFactory.cs` (design time: migrations do not save);
  - `tests/Shared/SqlServerTestDatabase.cs`;
  - `tests/ServiceProvider.Infrastructure.Tests/Persistence/ProviderIsolationTests.cs` (part 1). Its seed inserts `Provider` rows with no current Provider, which must stay allowed.
- Save sites today:
  - `Identity/AccountService.cs:57` (sign-up: user, `Provider`);
  - `Auth/RefreshTokenStore.cs:33` (`RefreshToken`, not owned) and `:56,69,86` (`ExecuteUpdateAsync` on `RefreshTokens`, not filtered).
  - None is affected.
- `tests/ServiceProvider.Infrastructure.Tests/Persistence/AppDbContextModelTests.cs` -- model test pattern (`GetEntityType<T>()`); add the allowlist test here.
- `ServiceProvider.Infrastructure.csproj:23` -- `InternalsVisibleTo` Infrastructure.Tests, so the shared filter setup can be `internal`.
- Docs:
  - `docs/design/epic1/story3/design-note-providers-isolation.md` -- the "Split:" paragraph after Status; mark part 2 shipped.
  - `src/server/README.md` -- protected-by-default paragraph: owned entities and the save guard.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `Providers/IProviderOwned.cs` (`Guid ProviderId { get; }`).
- [x] Infrastructure, `Persistence/`:
  - the shared filter setup: the `ProviderIsolation` named filter for every `IProviderOwned` entity type, reading the context's current Provider;
  - `ProviderIsolationSaveChangesInterceptor` (sync and async) implementing the matrix;
  - `AppDbContext` uses both. Keep the part-1 `Provider` filter and opt-out unchanged; update the remarks.
- [x] Infrastructure.Tests (container): a test-only context with `TestItem : IProviderOwned`, using the same setup and interceptor, in its own database (e.g. `serviceprovider_isolation_tests`), created once with `EnsureCreatedAsync`. Cover:
  - every matrix row;
  - two contexts for different Providers in one process;
  - a foreign row loaded through the named opt-out, then modified → throw;
  - `AppDbContext`, `Provider` Modified with another `Id` → throw.
- [x] `AppDbContextModelTests.cs`: every entity type in `AppDbContext` has the `ProviderIsolation` filter or is on an explicit allowlist (`ApplicationUser`, `IdentityUserClaim<Guid>`, `IdentityUserLogin<Guid>`, `IdentityUserToken<Guid>`, `RefreshToken`), and each `IProviderOwned` type has the filter.
- [x] Docs: the design note split paragraph and the README paragraph.

**Acceptance Criteria:**
- Given a new entity added to `AppDbContext` without `IProviderOwned` and not on the allowlist, when the model test runs, then it fails and names the entity.
- Given a context made by hand (no DI), when it saves another Provider's owned row, then it throws.

## Design Notes

The filter must read a member of the context: EF Core parameterizes that per query, but bakes in a captured object. A small `internal` interface such as `IProviderIsolatedContext { Guid? CurrentProviderId { get; } }`, implemented by both contexts, lets the shared setup build `e => ctx.CurrentProviderId != null && e.ProviderId == ctx.CurrentProviderId` for each owned type. The "two contexts, one process" test proves it.

Have the interceptor read the Provider from `eventData.Context`. It is then stateless: one instance, added in each context's `OnConfiguring`, so a hand-made context cannot skip it.

To set `ProviderId` on an entity with a get-only property, go through the EF entry (`entry.Property(...).CurrentValue`).

## Verification

**Commands:**
- `cd src/server && dotnet format --verify-no-changes && dotnet build && dotnet test` -- 0 warnings; all pass; the new container tests run.

## Implementation Notes

- Part 1 is uncommitted, so `baseline_commit` (HEAD) also contains it. Snapshot of the tree before part 2 (part 1 included): git tree `2ca1cb8d6fc111ad88b353bd8f34585df4797fb2`; the part-2 review diff is taken against it.
- Implemented by the subagent: `IProviderOwned` (Domain); `IProviderIsolatedContext`, `ProviderIsolation.ApplyOwnedFilters`, `ProviderIsolationSaveChangesInterceptor` (one stateless instance, added in `AppDbContext.OnConfiguring`) in Infrastructure; `IsolationTestDbContext` + `TestItem` (database `serviceprovider_isolation_tests`), `ProviderOwnedIsolationTests` (17), +6 in `ProviderIsolationTests`, +4 in `AppDbContextModelTests`; README paragraph.
- Docs task, design note part: not done and no longer applicable. The user was editing the note during this run (Status line, "Split:" paragraph, §2 write and opt-out tables and §7 questions removed), so there is no split paragraph to update; the note is left exactly as the user has it and is excluded from the review diff.
- Orchestrator check: `dotnet format`, build (0 warnings), `dotnet test`: Domain 6, Application 82, Architecture 5, Infrastructure 78 + 15 skipped, Api 65 + 15 skipped; all 41 isolation and model tests passed, every matrix row covered. The subagent also ran the full suite with `TEST_CONNECTION_STRING` on a throwaway container (all passed) and mutation checks (no-op interceptor: 19 failures; captured filter value: 6 failures).
- Review patches (rows 1, 2, 6, 7 of the triage log): `ProviderId` of each owned type is a concurrency token (no schema change), so a detached stub with a foreign `Id` is refused by the database (`DbUpdateConcurrencyException`), tested by `Detached_stub_with_a_foreign_Id_changes_no_row`; docs state that `ExecuteUpdate` must never set `ProviderId`; `IProviderOwned` requires a mapped, settable `ProviderId`; allowlist summary moved.
- While the patches ran, `src/server/Directory.Packages.props` was edited outside this workflow (the Testcontainers comment removed; a stray `s` after the line broke restore with NU1015). The orchestrator removed only the `s`. Final run: format clean, build 0 warnings, Domain 6, Application 82, Architecture 5, Infrastructure 80 + 15 skipped, Api 65 + 15 skipped.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge (x2, incl. claim) | A detached stub (`Update`/`Attach`/`Remove`) with another Provider's `Id` and `ProviderId` = current passes the guard and overwrites/deletes the foreign row | medium | `Update` sets original values from the stub, so `GuardOwned` compares the caller's value; `UPDATE … WHERE Id = @id` hits the foreign row. A common disconnected-update pattern (Epic 2 PUTs). Smallest fix: `ProviderId` as a concurrency token in `ApplyOwnedFilters` (no schema change) so the database predicate refuses it. | patch |
| 2 | blind, edge | `ExecuteUpdate` can `SetProperty(ProviderId, other)`, moving rows; docs say only "filtered like any query" | low | True: the filter limits which rows, not the values written. Not reachable today (no owned table); a code guard needs an analyzer. Direct correction: state the rule in the docs. | patch (docs) |
| 3 | blind, edge | Owned types (`OwnsOne`/`OwnsMany`) of an owned entity are not guarded on write | low | True in principle; no owned types exist and the scenario also needs an opt-out load. Walking to the owner adds branches; revisit with the first owned type. | reject |
| 4 | blind | `ApplyOwnedFilters` silently skips derived/owned `IProviderOwned` types | low | The model test (`Every_IProviderOwned_type_has_the_isolation_filter`) is the guard for new types; a throw adds a branch for a case not met. | reject |
| 5 | blind, edge | Filter and guard treat `Guid.Empty` differently | low | Unreachable: `HttpCurrentProvider.ReadProviderId` returns null for an empty GUID (verification layer confirmed), `NoCurrentProvider` returns null. | reject |
| 6 | blind | `EF.Property` comment says an explicit interface implementation works; `IProviderOwned` does not say `ProviderId` must be mapped | low | EF does not map an explicit implementation by convention, so filter and guard would fail at runtime. Direct comment corrections. | patch |
| 7 | blind, verification-gap (other) | Allowlist `<summary>` sits on `UnusedConnectionString` | low | Confirmed by both layers. Direct move. | patch |
| 8 | blind | Allowlist not checked for stale entries | low | Stale entries are harmless; a missing type still fails the main check (e.g. roles after a switch to `IdentityDbContext`). | reject |
| 9 | blind | Guard allows `Provider` Added with a current Provider; a test pins it | false | Frozen matrix: "`Provider` Added \| P / none \| allowed (sign-up)", from the design note's write table. | reject |
| 10 | blind | No test of the DI context's guard or the Api 500 | low | `OnConfiguring` runs for DI contexts too (AddDbContext does not bypass it) and the interceptor is added nowhere else; any exception already maps to the generic 500 `server.unexpected` without the message. | reject |
| 11 | blind | Guard relies on `AutoDetectChangesEnabled` | false | With auto-detect off, `SaveChanges` saves only what the tracker already knows, which is exactly what the guard sees; the guard and the save agree. | reject |
| 12 | blind | Isolation test database never dropped | false | Every run gets a fresh container (Testcontainers, removed by Ryuk); `EnsureCreated` runs on an empty server. | reject |
| 13 | edge | Faulted `Lazy` in `IsolationTestDatabase` fails all isolation tests | low | Same as part 1 triage: intended fail-fast, rare otherwise; reset logic adds branches. | reject |
