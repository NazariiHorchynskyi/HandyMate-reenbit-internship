# Design Note: CI runs the server tests faster (shared test host, fast password hasher, fail-fast order, early image pull)
**Task:** [CI: speed up the server tests (shared test host, fast password hasher, fail-fast order, early image pull)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/637) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-17

## 1. What this touches

The `.NET` job of `.github/workflows/ci-cd.yml` and the server test projects. The job bills 7 minutes a run: it takes 6 min 08 s, and its Test step takes 4 min 03 s (run 50042411222 on `main`, 17 Dec 2026). `Api.Tests` sets the step's time: 3 min 58 s for 1,058 tests. `Infrastructure.Tests` runs alongside it for 1 min 29 s, and Domain, Application and Architecture take 1–4 s each. After this task the Test step is shorter with the same tests. A pull request whose fast tests fail ends the job in under a minute, and the SQL Server image is pulled while the code builds.

The causes found in the code:
- **A new web host for almost every test.** There are about 700 hosts in one run: 141 `new ApiFactory(...)` call sites and 436 calls of the per-class `DatabaseFactoryAsync` helpers.
- **The real password hasher (PBKDF2, 100,000 iterations).** It runs on each of the 421 `SignUpAsync` and 33 `SignInAsync` calls. A local benchmark gives 128 ms for one hash plus one verification, and the CI runner is 2–3 times slower.
- **xUnit's default parallelism.** xUnit 2.9.3 uses the `conservative` algorithm, which starts no more tests at once than `maxParallelThreads`, the number of cores. The runner has 2 vCPU, so 2 tests run at a time, and most of them wait on SQL Server and HTTP.
- **The SQL Server image pull (1.69 GB).** It takes 19–30 s on the runner (smoke job logs of 17 Dec), inside the Test step.

Changed files:
- `.github/workflows/ci-cd.yml`: the background image pull at the start of the `.NET` job, and two test steps (fast projects first, then the database projects) instead of one.
- `src/server/ServiceProvider.FastTests.slnf`, `src/server/ServiceProvider.DatabaseTests.slnf` (new): solution filters over `ServiceProvider.slnx` that pick the test projects of each step.
- `src/server/tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs`: the fast password hasher, the two shared hosts with raised rate limits, and a `Dispose` that leaves a shared host running.
- The Api test classes whose default hosts move to the shared hosts: the `DatabaseFactoryAsync()` helpers without arguments and the `new ApiFactory()` call sites.
- `src/server/tests/ServiceProvider.Api.Tests/Controllers/AuthControllerTests.cs`: the sign-up test that checks the stored hash keeps the real hasher.
- `src/server/tests/Shared/SqlServerTestDatabase.cs`: a comment that the workflow pulls the same `Image`.
- `src/server/tests/Shared/xunit.runner.json` and `src/server/tests/Directory.Build.props`: only if the parallelism measurement keeps a setting.

## 2. Data flow

1. **Measure first.** Record the Test step time and each project's `Duration` from the CI log of a PR into `main`. Time `new ApiFactory(...)` plus the first request for a few typical tests on the runner, to see how much of a test's time is the host.
2. **Parallelism.** Run `Api.Tests` and `Infrastructure.Tests` on CI with `parallelAlgorithm: aggressive`, then with `maxParallelThreads: 2x`. Keep a setting only if the step is faster and no test fails; otherwise record the times and drop it.
3. **Fast hasher.** `ApiFactory` sets `PasswordHasherOptions.IterationCount = 1`, so each sign-up and sign-in hashes once instead of 100,000 times. The hash format (V3) and the hasher code stay the real ones.
4. **Shared hosts.** A test that needs only the default settings asks for a shared host instead of building one:
   - with the database (the `DatabaseFactoryAsync()` helpers without arguments);
   - without the database (`new ApiFactory()`).

   Each is created on the first request (a static `Lazy`, like `SqlServerTestDatabase`) and serves every test in the run. A test's `using var factory` disposes nothing, so the host stays up for the tests still running. The shared hosts raise every rate limit, because all test requests share one partition (`"unknown"`: TestServer gives no client IP). A test with its own clock, email sender, settings or services keeps its own host, as does a test that reads the fake file storage.
5. **CI job order.** At the start of the `.NET` job a background `docker pull` of the SQL Server image begins, and setup-dotnet, restore and build run alongside it. The first test step runs Domain, Application and Architecture; a failure there ends the job. The second step runs `Infrastructure.Tests` and `Api.Tests` at the same time, and by then the image is on the runner.
6. **Measure after each change.** Record the step time and the project durations with run links in the PR. Run the Api tests three times in a row on CI, and confirm the test counts: Api 1,049 passed and 9 skipped, Infrastructure 626 passed and 2 skipped.

## 3. Alternatives

### How tests share a host

#### Option A1: An xUnit collection fixture

- **Pros:**
  - The usual xUnit way to share an object, and xUnit disposes it at the end.
- **Cons:**
  - Every class that uses it joins one collection, and xUnit 2 runs the tests of one collection one after another. `Api.Tests` would lose its parallelism and get slower, not faster.

#### Option A2: An xUnit class fixture (`IClassFixture`)

- **Pros:**
  - Classes still run in parallel, and each class gets a clean host.
- **Cons:**
  - One host per class (about 46) instead of one per run, so a smaller saving.
  - Each class needs a constructor that takes the fixture: changes in every file.

#### Option A3: Static lazily created shared hosts, one with the database and one without

- **Pros:**
  - One host of each kind for the whole run; the parallelism stays as it is.
  - The same pattern as `SqlServerTestDatabase`, which the project already uses for the container.
- **Cons:**
  - The host is never disposed during the run: it ends with the test process.
  - Its state is shared by every test that uses it (rate limits, the fake storage, the recorded emails), so the tests that read that state must keep their own host.

### How a test's `using` stays safe for a shared host

#### Option B1: Remove `using` at the call sites that take a shared host

- **Pros:**
  - The code shows plainly that the host is not the test's own.
- **Cons:**
  - Hundreds of changed lines, and a later test that copies the old pattern disposes the shared host.

#### Option B2: `ApiFactory` knows it is shared, and its `Dispose` does nothing then

- **Pros:**
  - The call sites stay `using var factory = ...`; only the helpers change.
  - A test cannot close the host by mistake.
- **Cons:**
  - `Dispose` behaves differently for a shared host, which is hidden from the call site; a comment on `ApiFactory` explains it.

### How a shared host passes the rate limits

#### Option C1: The shared hosts raise every rate limit through settings

- **Pros:**
  - Uses the existing `settings` parameter and the `RateLimiting:*:PermitLimit` keys; no change to the API.
  - The rate-limit tests keep their own hosts with the real limits.
- **Cons:**
  - The tests on a shared host never meet a limit, so only the dedicated tests cover the limits.

#### Option C2: Give each test client its own IP

- **Pros:**
  - The limits stay as in production on the shared host.
- **Cons:**
  - Needs a test middleware or a TestServer hook to set `RemoteIpAddress`, and tests that make more than 20 sign-ups in one class would still need care.

### How the password hashing is made cheap

#### Option D1: A fake `IPasswordHasher<ApplicationUser>` (stores the password as it is)

- **Pros:**
  - The cheapest possible: about 0 ms.
- **Cons:**
  - The tests no longer run the real hasher or store a real hash.
  - Its speed equals option D2's in practice (see the benchmark).

#### Option D2: The real hasher with `PasswordHasherOptions.IterationCount = 1`

- **Pros:**
  - The real hasher code and the real V3 hash format; only the iteration count changes.
  - Local benchmark: 0.005 ms for a hash plus a verification, against 128 ms with the real count. All about 450 hashings of a run take about 2 ms.
- **Cons:**
  - A hash made with 1 iteration, checked by a default `new PasswordHasher<>()`, gives `SuccessRehashNeeded` instead of `Success`. So the test that checks the stored hash (`AuthControllerTests`) keeps the real count.

### How the fast projects run first

#### Option E1: One `dotnet test` call per project, one after another

- **Pros:**
  - Plain steps with nothing new.
- **Cons:**
  - `Infrastructure.Tests` and `Api.Tests` no longer run at the same time, which adds about 1.5 min to every run.

#### Option E2: Two solution filters (`.slnf`) over `ServiceProvider.slnx`, one step each

- **Pros:**
  - The fast projects run first, and the two database projects still run together, as today.
  - Checked locally: `dotnet test` with a `.slnf` that points to the `.slnx` runs only the listed projects.
- **Cons:**
  - A new test project must be added to one of the filters, or CI does not run it.

#### Option E3: Fast projects first, then the whole `ServiceProvider.slnx`

- **Pros:**
  - No new files.
- **Cons:**
  - The fast tests run twice, so the totals in the log no longer match the test counts.

### How the image pull leaves the critical path

#### Option F1: `docker pull` in the background at the start of the job

- **Pros:**
  - A pull of 19–30 s hides behind setup-dotnet, restore and build (about 105 s).
  - No wait step needed: if the pull has not finished, Docker joins the running pull instead of starting a second one, and Testcontainers pulls only a missing image.
- **Cons:**
  - Unpacking 1.7 GB takes some CPU during the build on 2 vCPU, so the saving can be smaller than the pull time.

#### Option F2: Cache the image in `actions/cache`

- **Pros:**
  - No download from the registry.
- **Cons:**
  - Out of scope in the task: 1.7 GB would crowd the npm and NuGet caches out of the 10 GB limit.

## 4. Chosen approach and why

1. **Measure before and after each change, on CI.**  
   **Reason:** the runner is 2–3 times slower than a developer machine, and the task keeps a change only if it saves time there. The host-creation timing shows whether the shared host is worth its changes.

2. **Parallelism is measured first, before the code changes.**  
   **Reason:** it is one configuration file, and with 2 tests running at once on tests that mostly wait, it may be the largest saving. It is kept only if faster: SQL Server runs on the same 2 vCPU and may become the limit.

3. **Option A3: static shared hosts, one with the database and one without.**  
   **Reason:** they save the most host builds and keep the parallelism, which a collection fixture (A1) would lose. They follow the `SqlServerTestDatabase` pattern.

4. **Option B2: a shared `ApiFactory` ignores `Dispose`.**  
   **Reason:** the call sites stay as they are, and no test can close the host for the others.

5. **Option C1: the shared hosts raise the rate limits.**  
   **Reason:** all test requests share one rate-limit partition, so a shared host with the default limit of 20 sign-ups per 15 minutes would fail on the 21st. The limits stay covered by the rate-limit tests on their own hosts.

6. **Which tests take a shared host.** The default `DatabaseFactoryAsync()` (198 calls) and `new ApiFactory()` (58 call sites).  
   These keep their own host:
   - tests with their own clock, email sender, settings or services (about 225 calls: the clock and the sender are fixed when the host is built);
   - `ProviderLogoTests`, the only class that reads `factory.FileStorage`;
   - the `Development` environment tests;
   - the rate-limit and resend-throttle tests.

   **Reason:** a shared host must not hold state that a test reads. The emails of the default sender are never read, because tests that check emails pass their own sender.

7. **Option D2: `IterationCount = 1` for the hasher; the stored-hash test in `AuthControllerTests` keeps the real hasher.**  
   **Reason:** it is as fast as a fake in practice and keeps the real code and hash format, so no test loses its meaning. The Infrastructure tests of `AccountService` are not touched and keep the real hasher.

8. **Option E2: two solution filters, the fast step first.**  
   **Reason:** a failing Domain, Application or Architecture test ends the job in under a minute, which saves about 4 billed minutes on every tests-first PR. The database projects still run together, so a green run loses only the start of one more `dotnet test` (about 5–10 s).

9. **Option F1: a background pull at the start of the job; the tag stays in `SqlServerTestDatabase.Image`, with a comment that the workflow must match it.**  
   **Reason:** it removes 19–30 s from every run with one line in the workflow.

## 5. Risks and impact

1. **A test depends on another through a shared host:** a test may see state left by another (a rate limit, a throttle, a cached value) and pass or fail by order. Every moved test creates its own data, the throttles that are keyed on an email see unique emails, and the Api tests run three times in a row on CI to catch order effects.
2. **A test loses its meaning:** a test that checks a limit or the stored hash, moved to the shared host or the fast hasher, would stop checking it. These tests keep their own host and the real hasher, and the PR names each test that changed host or hasher.
3. **Higher parallelism overloads the runner:** more tests at once on 2 vCPU, with SQL Server on the same cores, can make tests slower or time out. The setting is kept only if the step is faster and no test fails, over three runs.
4. **A test project missing from the filters:** a new test project not listed in a `.slnf` would not run on CI. The filters sit next to `ServiceProvider.slnx`, and a comment in the workflow says to add a new test project to one of them.
5. **Tests-first PRs:** their failing tests must still be shown. A failing fast test ends the job after the first step; a failing Api test fails the second step, which still runs Infrastructure and shows every failure.
6. **The pulled image and the test image differ:** if `SqlServerTestDatabase.Image` changes and the workflow does not, the early pull is wasted, but the tests still pull the right image. Nothing breaks.
7. **Production code is not changed.** The API, the rate limits and the hasher settings in production stay as they are; only test support and the CI job change.

## 6. Technologies

- .NET SDK – 10.0.403.
- xUnit – 2.9.3 (`xunit.runner.json`: `parallelAlgorithm`, `maxParallelThreads`).
- Microsoft.AspNetCore.Mvc.Testing (`WebApplicationFactory`) – 10.0.16.
- ASP.NET Core Identity (`PasswordHasher<TUser>`, `PasswordHasherOptions`) – 10.
- Testcontainers.MsSql – 4.16.0; SQL Server image `mcr.microsoft.com/mssql/server:2022-latest`.
- MSBuild solution filters (`.slnf`) over `.slnx`.
- GitHub Actions (`ubuntu-latest`, 2 vCPU).

## 7. Questions for the BA/QA intern

None.

## 8. Estimate

3 Hours.

- baseline and host-creation measurement on CI - 0.25 h;
- parallelism settings, measured on CI - 0.25 h;
- fast hasher and the real-hasher test - 0.25 h;
- shared hosts in `ApiFactory`, moving the default tests, finding the tests that must keep their own host - 1.25 h;
- solution filters, the two test steps and the early pull in the workflow - 0.4 h;
- the "How to check" runs (three Api runs, a failing Domain test, a failing Api test) and the PR measurements - 0.6 h.
