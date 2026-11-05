# Design Note: Add PostgreSQL to Docker Compose and connect the backend (1.1-T2)
Story: [1.1-T2 postgres-docker](https://github.com/Reenbit/camp-2026-mmartsinko/issues/3)
Author: Roman Melnychuk   Date: 2026-11-02

> **Update (2026-11-03):** PostgreSQL was replaced by Microsoft SQL Server 2022 (Developer edition), the engine family of Azure SQL Database used in staging. See [Design Note: Replace PostgreSQL with Microsoft SQL Server](design-note-postgresql-replacement.md). §1, §2, Option C, §5 and §6 are updated to match; the title, the story link and the §8 estimate keep the original wording as the task's record. The decisions of this note stay the same: the migration bundle in the `migrator` target, the start order and the Angular dev server in `web`.

## 1. What this touches
- Repo root (new): `docker-compose.yml` with four services (`sqlserver`, `migrator`, `api`, `web`), `.env.example` (database name, `sa` password, host ports).
- `src/server` (new): a multi-stage `Dockerfile` with two targets: `api` (ASP.NET Core runtime image, runs as the non-root `$APP_UID` user) and `migrator` (EF Core migration bundle), plus a `.dockerignore`. Docker reads `.dockerignore` from the root of the build context, so each build context (`src/server`, `src/client`) has its own.
- `src/client` (new): a `Dockerfile` based on the Node image pinned to the major version in `.nvmrc` (`node:24-alpine`) that installs dependencies and runs the Angular dev server (`ng serve --host 0.0.0.0`) as the non-root `node` user, plus a `.dockerignore`.
- `ServiceProvider.Infrastructure`: SQL Server EF Core provider (`Microsoft.EntityFrameworkCore.SqlServer`), `AppDbContext`, a `Persistence/Migrations/` folder (next to `AppDbContext`) with the first migration `InitialCreate`, and the DbContext registration in `DependencyInjection.cs` using the `Default` connection string.
  - `AppDbContextFactory` (`IDesignTimeDbContextFactory<AppDbContext>`) lets `dotnet ef` and the migration bundle build from Infrastructure alone, without the Api project. It holds no credentials: it reads `ConnectionStrings__Default` from the environment or falls back to a password-less local placeholder (adding a migration does not connect to a database). The bundle always gets the real connection string at run time via `--connection`.
- `ServiceProvider.Api`: reads the connection string from configuration (`ConnectionStrings__Default` from the environment in Compose). No credentials in `appsettings.Development.json`. `Program.cs` does not call `Database.Migrate()`, in any environment.
- `Directory.Packages.props`: EF Core, SQL Server provider and EF design-time package versions. `dotnet-ef` is added as a local tool (`src/server/dotnet-tools.json`, the .NET 10 SDK default location) so all developers and CI use the same version.
- READMEs (root and `src/server`): how to start the stack, add a migration and apply it.
- Database: only the EF migrations history table (`__EFMigrationsHistory`); business tables arrive with Story 1.2.
- Not in scope: `/health/live` and `/health/ready` (1.1-T3), Azure provisioning (1.1-T7), migrations in CI (1.1-T8), Testcontainers.

## 2. Data flow
Startup order in Compose:
1. `sqlserver` starts and reports healthy (`sqlcmd ... -Q "SELECT 1"`).
2. `migrator` (`depends_on: sqlserver: service_healthy`) runs the migration bundle, creates the database if it does not exist, applies pending migrations and exits with code 0. If it fails, the rest of the stack does not start.
3. `api` (`depends_on: migrator: service_completed_successfully`) starts and connects to `sqlserver` through EF Core and `Microsoft.Data.SqlClient`.
4. `web` (`depends_on: api: service_healthy`) serves the Angular app with the Angular dev server.

Runtime: Browser → `web` (Angular app); Browser → `api` → Application → Infrastructure `AppDbContext` → `Microsoft.Data.SqlClient` → `sqlserver`. CORS on `api` allows the `web` origin through `Cors__AllowedOrigins__0`.

The migrator is the only component that changes the schema. The same migration bundle is used locally and later in CI (1.1-T8).

## 3. Alternatives
The task fixes that migrations run as a separate step. There are two open choices: what the `migrator` service runs (Options A–C) and how the `web` service serves the Angular app (Options D–E).

### Option A: EF Core migration bundle in a dedicated Dockerfile target
`dotnet ef migrations bundle` compiles all migrations into one executable (`efbundle`). A `migrator` stage in the server Dockerfile builds it; the final image holds only the bundle on a .NET runtime image. Compose runs `./efbundle --connection "$ConnectionStrings__Default"`.
- Pros: the same artifact locally and in CI/Azure; small image without SDK or source code; idempotent (applies only pending migrations); recommended by Microsoft for applying migrations in deployments.
- Cons: building the bundle makes the Docker build slower; `dotnet-ef` must match the EF Core version exactly.

### Option B: SDK image running `dotnet ef database update`
The `migrator` service uses the .NET SDK image with the source code and runs `dotnet ef database update`.
- Pros: simplest setup; the same command developers already use.
- Cons: large image that restores and builds the solution on every run, so it is slow; SDK and source code inside the container; not suitable for Azure, so CI would need a different mechanism and local runs would differ from CI.

### Option C: Idempotent SQL script applied with `sqlcmd`
`dotnet ef migrations script --idempotent` generates `migrations.sql`; the `migrator` is an image with `sqlcmd` running `sqlcmd -i migrations.sql`.
- Pros: plain SQL that can be reviewed in the PR; no .NET in the migrator image.
- Cons: the script must be regenerated and committed for every migration, and forgetting it lets schema and code drift apart; no C# logic in migrations; weaker error handling than the bundle.

### Option D: Angular dev server (`ng serve`) in a Node container
The `web` image installs npm dependencies and runs `ng serve --host 0.0.0.0`.
- Pros: uses only the existing Angular tooling, no new technology; the same server developers run without Docker; simple Dockerfile.
- Cons: a development server, not what runs in staging; slower startup (compiles on start); larger image with `node_modules`.

### Option E: nginx serving the production build
A multi-stage `web` image builds the app with `ng build` and serves the static files with nginx.
- Pros: production-like build and serving; small, fast image; simple healthcheck.
- Cons: nginx is not on the camp's pre-approved technology list and would need a mentor's decision; an extra config file to maintain; frontend hosting in Azure is chosen separately in 1.1-T7, so the production-like benefit is only local.

## 4. Chosen approach and why
Option A for the migrator: the migration bundle is one artifact applied the same way locally and in CI/Azure, it keeps schema changes out of the API, and a failed migration stops the startup instead of crashing a running app. Its costs (a slower Docker build and strict tool versioning) are covered by pinning `dotnet-ef` as a local tool. Option D for `web`: it needs no technology outside the approved list and matches how developers already run the client, and the production build is verified in CI (1.1-T8) and staging.

## 5. Risks and impact
What can break:
- **Dependency on the .NET 10 switch:** this note assumes the solution targets .NET 10 (LTS) (`global.json`, `TargetFramework`). The switch itself is a separate team change; if it is not merged first, package and image versions in this task will not match the solution.
- **API outside Compose:** the API now needs the `Default` connection string; `dotnet run` without a database fails on the first database call. The README explains how to start `sqlserver` and `migrator` first.
- **API healthcheck before 1.1-T3:** `/health/*` does not exist yet and the ASP.NET runtime image has no `curl`/`wget`. T2 uses a temporary TCP check on the API port, replaced by `/health/ready` in 1.1-T3.
- **Migrator healthcheck:** a one-off container cannot report "healthy"; its health is its exit code, enforced by `service_completed_successfully`.
- **Dev server in `web`:** `ng serve` is not the production build, so problems that appear only in the `ng build` output are not visible locally; they are caught by the production build in CI. The `web` healthcheck needs a longer `start_period` because the dev server compiles on start.
- **Managed identity in Azure (1.1-T7/T8):** locally the bundle uses a password connection string; in Azure the database access uses managed identity, which the DbContext configuration must support. Handled in T7/T8; noted here so T2 does not block it.
- **Port conflicts:** a locally installed SQL Server on 1433 conflicts; host ports are configurable in `.env`.
- **Secrets:** `.env` stays git-ignored; only `.env.example` with placeholders is committed.
- **Azure compatibility:** the SQL Server 2022 image runs the same engine family as Azure SQL Database, and EF Core uses none of the instance-level features (SQL Agent, cross-database queries) that Azure SQL lacks.

Blast radius: mostly new files. Changes to existing code are limited to Infrastructure DI, configuration and package versions. Existing builds and tests are not affected; running the full stack now requires Docker Desktop.

How it will be verified:
- Clean clone: copy `.env.example` to `.env`, run `docker compose up --build`; `docker compose ps` shows `sqlserver`, `api` and `web` healthy and `migrator` exited with 0.
- `sqlcmd` in the `sqlserver` container shows `InitialCreate` in `__EFMigrationsHistory`.
- `docker compose run --rm migrator` a second time is a no-op and exits with 0.
- A wrong connection string makes `migrator` fail, and `api` does not start.
- `docker compose down -v`, then `up`, recreates the database from scratch.
- Server `dotnet build` / `dotnet test` and the Angular build and tests still pass.

## 6. Technologies
All from the pre-approved list:
- ASP.NET Core Web API on .NET 10 (LTS); Docker images `mcr.microsoft.com/dotnet/sdk:10.0`, `mcr.microsoft.com/dotnet/aspnet:10.0` and `mcr.microsoft.com/dotnet/runtime:10.0`.
- Microsoft SQL Server 2022 Developer edition (`mcr.microsoft.com/mssql/server:2022-latest` image); staging uses Azure SQL Database.
- Entity Framework Core 10 with `Microsoft.EntityFrameworkCore.SqlServer` 10, `Microsoft.EntityFrameworkCore.Design` 10, `dotnet-ef` 10 as a local tool; EF Core migrations (migration bundles).
- Docker, Docker Compose (healthchecks, `depends_on` conditions), multi-stage Dockerfiles.
- Angular dev server in a Node LTS image for the `web` service.

## 7. Questions for the BA/QA intern
1. Is seed or test data needed for QA at this stage, or is an empty database enough?
2. Which checks from section 5 ("How it will be verified") should go into the QA test cases for this task?

## 8. Estimate
1 day (8 hours). Includes: server and client Dockerfiles, the Compose file with four services and healthchecks, `.env.example`, EF Core and Npgsql setup, `AppDbContext` and the first migration, the migration bundle target, README updates, and a clean-clone verification with the checks from section 5.
