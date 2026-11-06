# Design Note: Replace PostgreSQL with Microsoft SQL Server

Story: [Replace PostgreSQL with Microsoft SQL Server](https://github.com/Reenbit/camp-2026-mmartsinko/issues/6)
Author: Nazarii Horchynskyi Date: 03/11/2026

## 1. What this touches

The project's only database engine becomes Microsoft SQL Server, locally and in Azure. The reason is deployment on Azure: staging uses Azure SQL Database on its free tier (see the 1.1-T7 note). With SQL Server in Docker Compose, local development runs the same engine as Azure, so the app no longer needs two providers.

This replaces the dual-provider follow-up planned in the 1.1-T7 note (PostgreSQL locally, SQL Server in Azure, a `Database__Provider` switch and two migration sets). There is one provider, one migration set and one migration bundle.

- `docker-compose.yml`:
  - The `postgres` service (`postgres:17-alpine`) becomes `sqlserver` on `mcr.microsoft.com/mssql/server:2022-latest`, the free Developer edition (`MSSQL_PID=Developer`, `ACCEPT_EULA=Y`).
  - The healthcheck uses `sqlcmd`, which ships in the image: `/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "SELECT 1"`.
    - The password comes from `SQLCMDPASSWORD`, set in the container from `MSSQL_SA_PASSWORD`, so it isn't on the command line.
    - `-C` trusts the container's self-signed certificate (tools18 encrypts by default); `-b` makes a failed query return a non-zero exit code.
    - `start_period` goes up to 30 s, because SQL Server takes longer than PostgreSQL to start.
  - The volume `postgres-data` (`/var/lib/postgresql/data`) becomes `sqlserver-data` (`/var/opt/mssql`).
  - Host port `${MSSQL_PORT:-1433}:1433`.
  - `migrator` and `api` get a SQL Server connection string: `Server=sqlserver,1433;Database=${MSSQL_DB};User Id=sa;Password=${MSSQL_SA_PASSWORD};Encrypt=True;TrustServerCertificate=True`.
  - `migrator` depends on `sqlserver: service_healthy`; the rest of the start order stays the same.
  - The header comment and the "version 17 matches Azure" comment are updated.
- `.env.example`: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_PORT` become `MSSQL_DB`, `MSSQL_SA_PASSWORD` and `MSSQL_PORT`.
  - There's no user variable: the container only has the `sa` login.
  - The placeholder password has to meet SQL Server's password policy, or the container exits on start.
- `src/server/Directory.Packages.props`:
  - `Npgsql.EntityFrameworkCore.PostgreSQL` is replaced by `Microsoft.EntityFrameworkCore.SqlServer` 10.0.14, the same version as `Microsoft.EntityFrameworkCore.Design` and the `dotnet-ef` tool.
  - The explicit `Microsoft.EntityFrameworkCore.Relational` pin and its reference in Infrastructure are removed. They were only there because Npgsql pulled in an older EF Core, and the SQL Server provider brings the matching Relational version itself.
- `ServiceProvider.Infrastructure`:
  - `ServiceProvider.Infrastructure.csproj`: the package reference changes as above.
  - `DependencyInjection.cs`: `UseNpgsql` becomes `UseSqlServer`. Reading the connection string lazily and never calling `Migrate()` stay as they are.
  - `AppDbContextFactory`: `UseSqlServer`, with the placeholder `Server=localhost,1433;Database=serviceprovider;TrustServerCertificate=True`. It still holds no password, and `migrations add` still doesn't connect.
  - `AppDbContext`: the summary comment says SQL Server instead of PostgreSQL.
  - `Persistence/Migrations/`: the three generated files are deleted and `InitialCreate` is generated again with `dotnet ef migrations add InitialCreate --output-dir Persistence/Migrations`.
    - The new snapshot uses `SqlServerModelBuilderExtensions.UseIdentityColumns` and `MaxIdentifierLength` 128 instead of the Npgsql annotations.
    - The migration file gets a new timestamp. `Up` and `Down` stay empty, because there are no entities yet.
- Documentation:
  - Root `README.md`: the service table (`sqlserver` on `localhost:1433`, SQL Server 2022 Developer, `sqlserver-data` volume), the `.env` variables, the `docker compose ps` check, and how to look at the database (`sqlcmd` in the container).
  - `src/server/README.md`: starting the database for `dotnet run` (`docker compose up -d sqlserver migrator`), the user-secrets connection string, the persistence section, `migrations remove` with a SQL Server connection string, and the configuration table.
  - 1.1-T2 note (`design-note-postgres-docker.md`): a short note at the top saying this task replaced PostgreSQL with SQL Server, with a link here. Every PostgreSQL mention is updated: §1 (Npgsql), §2 (`pg_isready`, Npgsql), Option C (`psql`), (port 5432, "Azure compatibility") and (PostgreSQL 17). The chosen approach and the reasons behind it stay the same: the migration bundle and the migrator target are kept.

## 2. Data flow

Startup order in Compose (only the database step changes):
1. `sqlserver` starts and reports healthy when `sqlcmd ... -Q "SELECT 1"` succeeds.
2. `migrator` runs the migration bundle as `sa`.
    - SQL Server has no equivalent of `POSTGRES_DB`, so the container doesn't create the database. The bundle does: EF Core's `Migrate()` creates `serviceprovider` when it doesn't exist and then applies pending migrations.
    - If it fails, the rest of the stack doesn't start, as before.
3. `api` starts and connects to `sqlserver` through EF Core and `Microsoft.Data.SqlClient`.
4. `web` starts as before.

Runtime: Browser → `web`; Browser → `api` → Application → Infrastructure `AppDbContext` → `Microsoft.Data.SqlClient` → `sqlserver` (locally) or Azure SQL Database (staging).

## 3. Alternatives

### Option A: SQL Server 2022 Developer in Docker Compose, single provider
- Pros:
    - The same engine locally and in Azure. One migration set, one migration bundle, one provider in the code.
    - Engine behavior is the same everywhere: the default collation is case-insensitive (`SQL_Latin1_General_CP1_CI_AS`) in the container and in Azure SQL, which matters for unique emails. `rowversion` concurrency tokens and the date and time types are also the same everywhere.
    - SQL Server problems show up on the developer's machine, not first on staging.
    - The Developer edition is free with all features, for development and testing only.
    - The migration is still empty, so switching now costs almost nothing.
- Cons:
    - The image is large (about 1.5 GB) and needs at least 2 GB of RAM; it starts more slowly than PostgreSQL.
    - It's published for x64 only. On Apple Silicon it runs under emulation.
    - SQL Server 2022 isn't exactly Azure SQL Database: Azure SQL runs the latest engine and lacks some instance-level features (SQL Agent, cross-database queries). EF Core doesn't use them.

### Option B: Two providers (PostgreSQL locally, SQL Server in Azure)
The follow-up planned in the 1.1-T7 note.
- Pros:
    - A smaller, faster local database that also runs on ARM without emulation.
- Cons:
    - Every schema change needs two migrations, and CI has to check both.
    - Two engines that behave differently (case sensitivity, concurrency tokens, date types), so code has to avoid relying on either engine's defaults.
    - SQL Server bugs first appear on staging.
    - A provider switch in `DependencyInjection.cs` and `AppDbContextFactory`, and a second migration bundle.

### Option C: Keep PostgreSQL everywhere (Azure Database for PostgreSQL Flexible Server)
Option E in the 1.1-T7 note.
- Pros:
    - No change to the code, Compose or the 1.1-T2 setup.
- Cons:
    - No free plan on the company subscription: about $18–22 per month in Sweden Central.
    - Microsoft Entra sign-in with managed identity needs token code in the app; Azure SQL takes it from the connection string.
    - Goes against the team's decision for Azure SQL.

### Option D: SQL Server 2025 image (`mcr.microsoft.com/mssql/server:2025-latest`)
The same as Option A with the newer engine.
- Pros:
    - Closer to the latest Azure SQL engine (compatibility level 170).
- Cons:
    - Newer, with fewer cumulative updates behind it. The Developer edition is split into Standard Developer and Enterprise Developer editions, which makes setup less obvious.
    - Also x64 only, so it doesn't help on Apple Silicon.
    - EF Core doesn't need any 2025 feature now. Changing the tag later is a one-line change.

## 4. Chosen approach and why

Option A. The team has already picked Azure SQL Database for staging, so running SQL Server locally removes the main cost of that choice, which was maintaining two engines. With one provider there's one migration set, local and staging behave the same, and engine-specific bugs show up before deployment. The 1.1-T2 setup stays the same apart from the engine: the migration bundle, the `migrator` target and the start order.

SQL Server 2022 is used because it's the established, well-documented version with the Developer edition under a single `MSSQL_PID`. Option D stays a later one-line upgrade. Option B was the fallback in the 1.1-T7 note and isn't needed now, because the only migration is still empty.

## 5. Risks and impact

What can break:
- **Existing local databases.** Each developer's PostgreSQL volume becomes unused. Run `docker compose down -v --remove-orphans` once before pulling this change (or remove the `serviceprovider_postgres-data` volume), then copy `.env.example` to `.env` again because the variable names change. The README says so. No shared or Azure database exists yet, so no data is lost.
- **Regenerated `InitialCreate`.** It gets a new migration ID. A local database that has the old ID in `__EFMigrationsHistory` would be out of sync, but it's a PostgreSQL database and is thrown away anyway. Branches that add migrations on top of the PostgreSQL `InitialCreate` (for example the sign-up endpoint work, #11) must regenerate them after merging this change.
- **SA password policy.** SQL Server needs at least 8 characters from three of these four groups: uppercase, lowercase, digits, symbols. Otherwise the container exits during startup with only a log message, and `migrator` never starts.
    - `.env.example` uses a placeholder that meets the policy.
    - The README tells developers to check `docker compose logs sqlserver` if the database doesn't become healthy.
    - `;` must not be used in the value, because it goes into a connection string (as before).
- **`sa` for everything locally.** The container has only the `sa` login, so `migrator` and `api` both connect as `sa`. That's acceptable on a developer's machine. Azure uses separate managed identities with least-privilege roles. Creating a separate app login locally would need an init script; it isn't worth it for local development.
- **`TrustServerCertificate=True`.** The container uses a self-signed certificate, so local connection strings trust it. This setting must never be used for Azure: Azure SQL presents a valid certificate, and the staging connection string leaves the setting out.
- **Port conflicts.** A locally installed SQL Server (for example Express or LocalDB with TCP on) can already use 1433; `MSSQL_PORT` in `.env` changes the host port.
- **Healthcheck tool path.** The 2022 image ships `sqlcmd` at `/opt/mssql-tools18/bin/`; older images used `/opt/mssql-tools/bin/`. Moving to another tag must check the path. The verification below catches a wrong path, because the service never becomes healthy.
- **Engine differences between SQL Server 2022 and Azure SQL Database** are small for EF Core but not zero (Azure SQL gets new engine features first). Integration tests against Azure SQL itself aren't planned, so staging remains the final check.

## 6. Technologies

- Microsoft SQL Server 2022 Developer edition (`mcr.microsoft.com/mssql/server:2022-latest`), `sqlcmd` (mssql-tools18) for the healthcheck.
- Entity Framework Core 10 with `Microsoft.EntityFrameworkCore.SqlServer` 10.0.14 (`Microsoft.Data.SqlClient`), `Microsoft.EntityFrameworkCore.Design` 10.0.14, `dotnet-ef` 10 as a local tool; EF Core migration bundles (unchanged).
- Docker, Docker Compose (healthchecks, `depends_on` conditions), the existing multi-stage server Dockerfile.
- Azure target (from 1.1-T7): Azure SQL Database.

## 7. Questions for the BA/QA intern

none

## 8. Estimate

2 hours: Compose service and healthcheck, `.env.example`, package and Infrastructure changes, regenerating `InitialCreate`, updating the root and server READMEs and the 1.1-T2 note, and a clean-start run through the checks in §5.
