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
| `mailpit` | http://localhost:8025 (SMTP `localhost:1025`) | Local mail catcher: the API sends email to it and every message appears in its web inbox; nothing is delivered. Development only |
| `api` | http://localhost:5000 | Starts only after `migrator` succeeded and `mailpit` is healthy |
| `web` | http://localhost:4200 | Angular dev server; edits in `src/client` reload the page |

Host ports can be changed in `.env` (`MSSQL_PORT`, `API_PORT`, `WEB_PORT`, `MAILPIT_SMTP_PORT`, `MAILPIT_UI_PORT`), for example when a locally installed SQL Server already uses 1433. Without `.env`, Compose stops with "... is not set. Copy .env.example to .env".

> **Existing `.env` files:** sign-up (1.2-T1) added the required `JWT_SIGNING_KEY`. If your `.env` was created earlier, copy the `JWT_SIGNING_KEY` line from `.env.example` into it; otherwise Compose stops with "JWT_SIGNING_KEY is not set". The value in `.env.example` is a public, dev-only key. The real key for Azure comes from Key Vault and is never stored in the repository.

Useful commands:

```sh
docker compose ps -a                                # api, sqlserver, web healthy; migrator "Exited (0)"
docker compose down                                 # stop, keep the database
docker compose down -v                              # stop and delete the database; next `up` recreates it
docker compose up --build --renew-anon-volumes      # after package.json changes (refreshes the web container's node_modules)
```

If `migrator` fails (for example, a wrong password), `api` and `web` do not start; see `docker compose logs migrator`.

The API keeps the keys that sign email confirmation links in the database (table `DataProtectionKeys`, stored as they are in Compose: `DataProtection__KeyVaultKeyUri` is not set here), so a link from Mailpit still works after `docker compose restart api`. `docker compose down -v` deletes the database and with it the keys: links sent before stop working.

The `sqlserver` image is about 1.5 GB, needs at least 2 GB of memory for Docker, and is published for x64 only (on Apple Silicon it runs under emulation).

## Run without Docker

Start each project in its own terminal. The API needs a database for any endpoint that uses it; see [`src/server/README.md`](src/server/README.md#run-the-api-outside-docker). To see the emails it sends, also start the mail catcher: `docker compose up -d mailpit` (inbox at http://localhost:8025; the Development settings already point the API at it).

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

In Development the API allows browser requests from `http://localhost:4200`. The API's OpenAPI document is at http://localhost:5000/openapi/v1.json, and Swagger UI at http://localhost:5000/swagger.

## CI

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on pull requests into `main` or `feature/**`, on pushes to `main` and manually via *Run workflow*:

| Job | Steps |
| --- | --- |
| .NET | restore, `dotnet format --verify-no-changes`, build (analyzers, warnings as errors), `openapi.json` up to date, tests, `dotnet list package --vulnerable --include-transitive` |
| Angular | `npm ci`, generated API client up to date, ESLint, Prettier check, tests (headless), build, `npm audit --audit-level=high` |
| Bicep | `az bicep lint` and `build` for `infrastructure/main.bicep` |
| Smoke test | Docker Compose (`sqlserver`, `migrator`, `api`), `/health/ready`, `/api/status`, the tests that need the database |
| Web image | Builds the client Dockerfile (`dev` and `web` stages), runs the `web` image with an `API_URL` and checks a deep link, `/config.json`, the security headers, that `/api/*` is 404, and that the container refuses a missing or bad `API_URL` |
| Publish images | After a push to `main` (or *Run workflow* on `main`): pushes the `api`, `migrator` and `web` images to GitHub Container Registry. They are the images the smoke test and the web image check tested (handed over as workflow artifacts), not new builds |
| Deploy to staging | After `Publish images`, only once the variable `AZURE_CLIENT_ID` is set (see `infrastructure/README.md`): migrations, then the API, then the web app, each followed by a call. Images are deployed by digest |

The first three jobs run in parallel; the smoke test and the web image check wait for .NET and Angular.

The production client image (`web` target, nginx) needs `API_URL`, the address the browser should call. Locally it can be tried like this:

```sh
docker build --target web --tag web-local src/client
docker run --rm -p 8081:8080 -e API_URL=https://api.example.com web-local   # http://localhost:8081, /config.json shows the API URL
```

Run the same checks locally before opening a PR:

```sh
cd src/server
dotnet format ServiceProvider.slnx --verify-no-changes
dotnet build ServiceProvider.slnx -c Release
dotnet test ServiceProvider.slnx -c Release

cd ../client
npm run check
npm audit --audit-level=high
```

For tests, linting and configuration, see [`src/server/README.md`](src/server/README.md) and [`src/client/README.md`](src/client/README.md).
