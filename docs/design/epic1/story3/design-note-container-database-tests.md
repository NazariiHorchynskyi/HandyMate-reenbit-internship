# Design Note: 1.3-T10. Run all server database tests on a container database
**Task:** 1.3-T10 Run all server database tests on a container database (Story 1.3: "Sign in, sign out and session handling")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-11

## 1. What this touches

The 1.3-T5 task added `SqlServerTestDatabase` (one Testcontainers SQL Server per test project, migrated once with the real migrations), but the older database tests still use `[RequiresDatabaseFact]` and `TEST_CONNECTION_STRING`, so they are skipped on most machines and in the main CI step. This task moves them to the container, removes the old mechanism, adds a fresh-database migration check, and updates CI and `src/server/README.md`.

- **Api.Tests:** `AuthControllerSessionTests`, `AuthControllerTests`, `EmailConfirmationTests`, `StatusControllerTests`, `HealthEndpointsTests`; delete `TestSupport/RequiresDatabaseFactAttribute.cs`.
- **Infrastructure.Tests:** `RefreshTokenStoreTests`, `AccountServiceTests`, `UnitOfWorkTests`; delete `RequiresDatabaseFactAttribute.cs`.
- **Not in the task list, but they use the same attribute:** `Api.Tests/Controllers/MeControllerTests` (3 tests) and `Infrastructure.Tests/DataProtection/DataProtectionRegistrationTests` (1 test). Without moving them the attribute files cannot be deleted. I plan to move them too.
- **Shared:** `tests/Shared/SqlServerTestDatabase.cs` (remove the "older ones still use TEST_CONNECTION_STRING" remark; add a way to create a fresh empty database in the same container for the migration test).
- **CI:** `.github/workflows/ci-cd.yml` (`dotnet` job gets the database tests; `smoke` job loses its second `dotnet test`).
- **Docs:** `src/server/README.md`; `.claude/rules/server.md` also mentions `TEST_CONNECTION_STRING` (line 204) and should be updated.
- No production code and no migrations change.

## 2. Data flow

**Running `dotnet test`:**
1. A database test calls `SqlServerTestDatabase.GetConnectionStringAsync()` (instead of reading `TEST_CONNECTION_STRING`).
2. The first caller in the test project starts the SQL Server container (`mssql/server:2022-latest`) and applies all real migrations once; parallel callers wait for the same start.
3. Each test passes that connection string to `ApiFactory` / its own `ServiceCollection`, creates its own unique data (random email, new ids) and cleans up only that data.
4. Without Docker the start throws `InvalidOperationException("Database tests need Docker: start Docker Desktop.")`, so the test fails instead of being skipped.
5. The Testcontainers reaper (Ryuk) removes the containers at the end of the run.

**Migration check:**
1. The test asks the fixture for a new empty database (a different name on the same container).
2. It applies all migrations with `MigrateAsync`.
3. It asserts `GetPendingMigrationsAsync()` is empty and `GetAppliedMigrationsAsync()` equals `GetMigrations()`; it also asserts `HasPendingModelChanges()` is false, so a model change without a migration fails here and not in the deploy.

**CI:** `dotnet` job → `dotnet test` (Docker is preinstalled on `ubuntu-latest`) → containers for Api.Tests and Infrastructure.Tests start; `smoke` job → Compose `sqlserver → migrator → api` plus the two curl calls only.

## 3. Alternatives

### How database tests get a database

#### Option A: Container only (`SqlServerTestDatabase`)
- **Pros:**
  - One way, the same on every machine and in CI; the tests always run.
  - Real migrations on a clean server every run, no leftover data.
- **Cons:**
  - Docker required to run any database test; slower first run (image about 1.5 GB).

#### Option B: Keep both (container, or `TEST_CONNECTION_STRING` when set)
- **Pros:**
  - Faster local runs against a running Compose database.
- **Cons:**
  - Two paths to maintain; a developer can silently skip the tests; the Compose database holds leftovers between runs.

### Isolation between tests on one shared database

#### Option A: Unique data per test (random emails and ids), no cleanup of other tests' data
- **Pros:**
  - Parallel-safe, cheap, matches how the existing fixtures already work (they delete only their own user in `DisposeAsync`).
- **Cons:**
  - Each test must be reviewed for hidden assumptions (empty table, fixed email, global counts).

#### Option B: One database (or container) per test or per class
- **Pros:**
  - Full isolation, no review of assumptions.
- **Cons:**
  - Much slower (create plus migrate per test), more memory in CI; hides tests that depend on global state instead of fixing them.

#### Option C: Respawn-style cleanup between tests
- **Pros:**
  - Clean state for every test.
- **Cons:**
  - Cannot work with parallel tests on one database; a new dependency.

### Where the migration check lives

#### Option A: A test that creates a fresh empty database in the same container
- **Pros:**
  - Really starts from empty and applies all migrations, independent of the shared database.
- **Cons:**
  - One extra database creation (a few seconds).

#### Option B: Assert on the shared database (what `SqlServerTestDatabaseTests` does now)
- **Pros:**
  - No extra cost.
- **Cons:**
  - Proves the fixture applied migrations, not that the migration set works on an empty database; the fixture could mask a problem.

### Moving `MeControllerTests` and `DataProtectionRegistrationTests` too

#### Option A: Move them in this task
- **Pros:**
  - "One way only" holds; the attribute can be deleted.
- **Cons:**
  - Slightly more than the listed files.

#### Option B: Leave them with the old attribute
- **Pros:**
  - Matches the list literally.
- **Cons:**
  - Cannot remove the attribute or `TEST_CONNECTION_STRING`, which contradicts the task.

## 4. Chosen approach and why

1. **How tests get a database: Option A (container only).**  
   **Reason:** the task asks for one way; it also makes "no tests skipped except Mailpit" true on every machine and in CI.

2. **Isolation: Option A (unique data per test).**  
   **Reason:** it keeps the suite fast and parallel and exposes tests that depend on global state. I will review each moved test for fixed emails, global counts and "empty table" assumptions and fix them (e.g. random email in sign-up tests; `DataProtectionKeys` check stays `>= 1`, which already tolerates other rows; `lastMigration` check stays a string check).

3. **Migration check: Option A (fresh empty database).**  
   **Reason:** it is the only variant that fails on a broken or missing migration. The existing shared-database test stays as a cheap fixture check.

4. **Move the two extra classes: Option A.**  
   **Reason:** needed for the attribute and the environment variable to disappear completely.

5. **Mailpit test stays opt-in** with `TEST_MAILPIT_SMTP` and `TEST_MAILPIT_URL`, as now.

6. **CI:** run the database tests in the existing `Test` step of the `dotnet` job, and remove the `setup-dotnet` and `Run the tests that need the database` steps from `smoke` (the `setup-dotnet` there is only used by that step). Add a short comment on the `dotnet` job step about Docker, and record the new `dotnet` job run time in the PR.

7. **README and rules:** replace the `TEST_CONNECTION_STRING` section with: Docker is required for `dotnet test`; the first run pulls the image (about 1.5 GB); give Docker about 4 GB or use `dotnet test -m:1`; Mailpit stays opt-in.

## 5. Risks and impact

1. **Docker memory:** two SQL Server containers start at once (Api.Tests and Infrastructure.Tests); with less than about 4 GB in Docker Desktop they can crash or time out. Mitigation: README note and `-m:1`.
2. **Slower `dotnet` job in CI:** image pull plus two container starts and a full migration add time to the job. Mitigation: measure it from the PR run and report it; the GitHub runner caches nothing by default, so the pull happens each time.
3. **Hidden shared-state assumptions:** a moved test may pass alone but fail in parallel (fixed email, a count, a unique index conflict). Mitigation: run the suite several times, and with `-m:1` and without.
4. **Tests that need an unreachable or empty database stay as they are:** negative tests (`UnreachableConnectionString`, `503` for ready) must not move to the container.
5. **Developers without Docker** can no longer run the full suite locally; the tests fail instead of skipping. This is the intended behavior, but it is a change of working agreement; the message names the action.
6. **Flaky container start in CI** (image pull or startup timeout) would fail the `dotnet` job; a re-run fixes it, no retry logic planned unless it happens.
7. **Cleanup leaks:** a test that crashes before `DisposeAsync` leaves rows; harmless because the container is removed after the run, and data is unique per test.
8. **`openapi.json` and the client are not affected.**

## 6. Technologies

- .NET SDK – 10.0.403; EF Core – 10 (`MigrateAsync`, `GetPendingMigrationsAsync`, `HasPendingModelChanges`).
- xUnit (v2, no assembly fixture, hence the static lazy start in `SqlServerTestDatabase`).
- Testcontainers.MsSql (version pinned in `Directory.Packages.props`), Ryuk resource reaper.
- SQL Server 2022 (`mcr.microsoft.com/mssql/server:2022-latest`).
- GitHub Actions on `ubuntu-latest` (Docker preinstalled), Docker Compose v2 for the smoke job.

## 7. Questions for the BA/QA intern

None

## 8. Estimate

About 5 hours:
- 1.5 h move the 10 test classes, replace the connection string, remove the two attribute files;
- 1 h review and fix tests that assume an empty table or fixed data; repeated parallel runs;
- 0.5 h fresh-database migration test and fixture change;
- 0.5 h CI workflow;
- 0.5 h README and `.claude/rules/server.md`;
- 1 h checks: run with Docker, with Docker stopped, and the PR CI run with its time.
