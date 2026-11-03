# camp-2026-mmartsinko
BA/QA camp 2026 — MMartsinko

Two separate projects (see `docs/design/epic1/story1/design-note-init-project.md`):

| Project | Path | Stack |
| --- | --- | --- |
| API | `src/server` | ASP.NET Core Web API (.NET 10) |
| Client | `src/client` | Angular, TypeScript |

## Prerequisites

- .NET SDK 10.0.403 or later 10.0 (see `src/server/global.json`)
- Node.js 24 (see `src/client/.nvmrc`) and npm 12
- Docker Desktop (Docker Compose v2) to run the full stack with the database

## Run the full stack with Docker

From the repository root:

```sh
cp .env.example .env          # then change MSSQL_SA_PASSWORD; .env is git-ignored
docker compose up --build
```

`MSSQL_SA_PASSWORD` must meet the SQL Server password policy: at least 8 characters from three of these four groups: uppercase letters, lowercase letters, digits, symbols. Use only letters, digits and the symbols `-` `_` `.` `@` (no spaces, quotes, `;`, `$` or other shell characters): the value goes into connection strings and is read by `sh` in [`src/server/README.md`](src/server/README.md). With a weaker password the `sqlserver` container exits on start, `migrator` never starts, and `docker compose logs sqlserver` shows "Unable to set system administrator password". The password is set when the database volume is created: to change it later, run `docker compose down -v` (this deletes the database).

Services start in this order (see the design notes in `docs/design/epic1/story1/`):

| Service | URL / port | What it does |
| --- | --- | --- |
| `sqlserver` | `localhost:1433` | SQL Server 2022 Developer edition, data kept in the `sqlserver-data` volume. Staging uses Azure SQL Database |
| `migrator` | — | Applies pending EF Core migrations, then exits with code 0 |
| `api` | http://localhost:5000 | Starts only after `migrator` succeeded |
| `web` | http://localhost:4200 | Angular dev server; edits in `src/client` reload the page |

Host ports can be changed in `.env` (`MSSQL_PORT`, `API_PORT`, `WEB_PORT`), for example when a locally installed SQL Server already uses 1433. Without `.env`, Compose stops with "... is not set. Copy .env.example to .env".

Useful commands:

```sh
docker compose ps -a                                # api, sqlserver, web healthy; migrator "Exited (0)"
docker compose down                                 # stop, keep the database
docker compose down -v                              # stop and delete the database; next `up` recreates it
docker compose up --build --renew-anon-volumes      # after package.json changes (refreshes the web container's node_modules)
```

If `migrator` fails (for example, a wrong password), `api` and `web` do not start; see `docker compose logs migrator`.

The `sqlserver` image is about 1.5 GB, needs at least 2 GB of memory for Docker, and is published for x64 only (on Apple Silicon it runs under emulation).

### Look at the database

`sqlcmd` ships in the `sqlserver` container and reads the `sa` password from the container's environment:

```sh
docker compose exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -d serviceprovider -Q "SELECT MigrationId FROM __EFMigrationsHistory"
docker compose exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -d serviceprovider   # interactive; type GO after a query, exit to leave
```

Use the `MSSQL_DB` from `.env` instead of `serviceprovider` if you changed it. In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` before `docker compose exec`, or Git Bash rewrites `/opt/...` into a Windows path.

### Switching from the previous database

The stack used to run a different database engine with different `.env` variables. Once per clone:

1. Before pulling this change, stop the old stack and delete its database: `docker compose down -v --remove-orphans`. The old database held no data worth keeping.
   - Already pulled? `docker compose down -v --remove-orphans` still removes the old database container, but not its volume, which is no longer in the Compose file. List the project's volumes with `docker volume ls --filter name=serviceprovider_` and remove the old database volume (every one except `serviceprovider_sqlserver-data`) with `docker volume rm <name>`.
2. Copy `.env.example` to `.env` again (the variable names changed) and set `MSSQL_SA_PASSWORD`.
3. `docker compose up --build`.

## Run without Docker

Start each project in its own terminal. The API needs a database for any endpoint that uses it; see [`src/server/README.md`](src/server/README.md#run-the-api-outside-docker).

**API:** http://localhost:5000

```sh
cd src/server
dotnet run --project ServiceProvider.Api --launch-profile http
```

**Client:** http://localhost:4200

```sh
cd src/client
npm ci
npm start
```

In Development the API allows browser requests from `http://localhost:4200`. The API's OpenAPI document is at http://localhost:5000/openapi/v1.json.

For tests, linting and configuration, see [`src/server/README.md`](src/server/README.md) and [`src/client/README.md`](src/client/README.md).
