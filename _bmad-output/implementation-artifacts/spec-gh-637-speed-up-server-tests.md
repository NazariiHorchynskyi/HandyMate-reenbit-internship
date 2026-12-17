---
title: 'CI: speed up the server tests (shared test host, fast password hasher, fail-fast order, early image pull)'
type: 'chore'
created: '2026-12-17'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context: ['{project-root}/docs/design/epic1/story1/design-note-speed-up-the-server-tests.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The CI `.NET` job's Test step takes about 4 min: `Api.Tests` builds a web host per test (about 700 per run) and hashes passwords with 100,000 PBKDF2 iterations; the SQL Server image is pulled inside the Test step; fast projects do not run first.

**Approach:** Follow the approved design note: fast hasher (`IterationCount = 1`) in `ApiFactory`, two static shared hosts (with and without database, rate limits raised, `Dispose` a no-op) for tests that use default settings, two solution filters and two test steps (fast first), and a background `docker pull` at the start of the job.

## Boundaries & Constraints

**Always:** Same tests, same counts (Api 1,049 passed + 9 skipped, Infrastructure 626 + 2 skipped). A test that reads host state (clock, email sender, settings, services, `FileStorage`, Development environment, rate limits, throttles) keeps its own host. The stored-hash test in `AuthControllerTests` keeps the real hasher. Branch/commit work is the developer's: no branches, no commits.

**Never:** Change production code. Add parallelism settings that were not measured on CI (no CI access here: do not add `xunit.runner.json`). Use a collection fixture.

</frozen-after-approval>

## Code Map

- `src/server/tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs` -- the host; gets hasher options, shared hosts, no-op Dispose.
- `src/server/tests/ServiceProvider.Api.Tests/Controllers/*Tests.cs` -- 11 arg-less `DatabaseFactoryAsync()` helpers (`new(connectionString: ...)`), 60 `new ApiFactory()` sites.
- `src/server/tests/Shared/SqlServerTestDatabase.cs` -- `Image` constant; add comment.
- `.github/workflows/ci-cd.yml` -- `dotnet` job, Test step at line ~172.
- `src/server/ServiceProvider.slnx` -- solution the filters point to.

## Tasks & Acceptance

**Execution:**
- [ ] `ApiFactory.cs` -- `IterationCount = 1`; `ApiFactory.Shared()` and `SharedWithDatabaseAsync()` (static Lazy, all `RateLimiting:*:PermitLimit` raised); `Dispose(bool)` no-op when shared
- [ ] Api test classes -- default helpers and `new ApiFactory()` sites use the shared hosts; revert those whose tests fail from shared state
- [ ] `AuthControllerTests.cs` -- stored-hash test keeps the real hasher
- [ ] `ServiceProvider.FastTests.slnf`, `ServiceProvider.DatabaseTests.slnf` -- new filters
- [ ] `ci-cd.yml` -- background pull, two test steps
- [ ] `SqlServerTestDatabase.cs` -- comment on the workflow's pull

**Acceptance Criteria:**
- Given the full suite, when run locally, then all tests pass with the counts above.
- Given a failing fast test, when CI runs, then the job stops before the database tests.

## Implementation Notes

## Spec Change Log

## Review Triage Log

- openapi.json CRLF change -- medium, patch (done): a Windows build rewrote the generated file; reverted.
- Background pull may die with the step -- low, patch (done): `setsid nohup`. Unchecked pull result: low, rejected (Testcontainers pulls on its own).
- Hard-coded rate-limit names; no check that every test project is in a filter -- medium, defer: maintenance risks, nothing broken today.
- Cached faulted Lazy<Task> -- low, rejected: same pattern as `SqlServerTestDatabase`.
- Shared host never disposed; no guard on UseKestrel/WithWebHostBuilder -- low, rejected: ends with the process; the Kestrel tests keep own hosts.
- Docs for the filters (CLAUDE.md, rules) -- deferred to flow step 6.

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes`, `dotnet build ServiceProvider.slnx -c Release`, `dotnet test ServiceProvider.slnx -c Release` -- expected: success
