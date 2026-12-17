---
paths:
  - "infrastructure/**"
  - ".github/**"
  - "docker-compose.yml"
  - ".env.example"
---

# Infrastructure rules (`infrastructure/`, CI/CD, Docker Compose)

## Tech Stack

Update these tables whenever a version changes.

### Database and local services

| Technology | Version | Notes |
| --- | --- | --- |
| SQL Server (local) | 2022 Developer, `mcr.microsoft.com/mssql/server:2022-latest` | Docker Compose |
| Azure SQL Database (staging) | Basic (5 DTU), 2 GB at most | About $5 a month, always online; moved from the free serverless tier (issue 509) |
| Docker Compose | v2 | `sqlserver`, `migrator`, `mailpit`, `azurite`, `storage-init`, `api`, `web` |
| Mailpit | v1.33.0 | Local mail catcher, development only |
| Azurite | 3.37.0, `mcr.microsoft.com/azure-storage/azurite` | Local Blob Storage, development only; port `AZURITE_BLOB_PORT` (default 10000) |
| Azure CLI (`storage-init`) | 2.92.0, `mcr.microsoft.com/azure-cli` | One-off job that creates the `logos`, `photos` and `documents` containers in Azurite |

### Azure and CI/CD

| Technology | Version | Notes |
| --- | --- | --- |
| Azure Bicep | Azure CLI on the runner | `infrastructure/main.bicep`, lint rules are errors |
| Azure Container Apps (apps, jobs, managed environment) | API `2024-03-01` | API, web, migrator job |
| Azure SQL | API `2023-08-01` | |
| Azure Communication Services (Email) | API `2023-04-01` | |
| Azure Key Vault | API `2023-07-01` | Secrets, e.g. the JWT signing key |
| Azure Storage (Blob) | API `2023-05-01` | |
| Managed identities + federated credentials | API `2023-01-31` | GitHub OIDC sign-in |
| Log Analytics workspace | API `2023-09-01` | Container Apps logs |
| Azure Monitor action groups | API `2023-01-01` | No alert uses the action group for now |
| Cost Management budgets | API `2023-11-01` | |
| GitHub Actions | `actions/checkout@v4`, `setup-dotnet@v4`, `setup-node@v4`, `upload-artifact@v4`, `download-artifact@v4`, `azure/login@v2`, `docker/setup-buildx-action@v3`, `docker/bake-action@v6`, `docker/build-push-action@v6` | `.github/workflows/ci-cd.yml`; the Docker actions build the api, migrator and web images with the `type=gha` layer cache (measured 2026-12-16: about 1.5 minutes saved on runs that build both images, 1.1 GB; kept) |
| GitHub Container Registry | — | `api`, `migrator`, `web` images |

## Project Structure

```
infrastructure/
├── main.bicep                # Entry point: the staging resource group; wires the modules together
├── staging.bicepparam        # Parameter values for staging
├── bicepconfig.json          # Linter rules; the ones that matter are errors, so CI fails on them
├── README.md                 # One-time Azure setup, deployment, GitHub variables (AZURE_CLIENT_ID, ...)
└── modules/
    ├── container-apps.bicep  # Managed environment + Log Analytics, the api and web apps, the migrator job
    ├── sql.bicep             # Azure SQL server and database (Basic, 5 DTU), firewall rule, action group
    ├── communication.bicep   # Communication Services + Email service with an Azure-managed domain
    ├── key-vault.bicep       # Key Vault (RBAC) and read access for the identities; secrets: registry pull token, JWT signing key
    ├── storage.bicep         # Private Blob Storage for uploaded files: logos, photos and documents containers (keep in line with storage-init in docker-compose.yml)
    ├── identities.bicep      # Managed identities for api, web, migrator, and the GitHub deployment identity (OIDC)
    └── budget.bicep          # Monthly cost budget on the resource group

.github/workflows/
├── ci-cd.yml                 # Jobs: changes (which check jobs a PR needs), .NET, Angular, Bicep, smoke test, web image check, publish images, deploy to staging
└── pr-assignees.yml          # Adds the logins of the repository variable PR_ASSIGNEES (comma-separated) as assignees of every PR

docker-compose.yml            # Local stack: sqlserver → migrator; api waits for migrator and mailpit; web waits for api
.env.example                  # Template for .env (ports, SQL password, JWT signing key); .env is git-ignored
```

The Dockerfiles live with their projects: `src/server/Dockerfile` (api, migrator) and `src/client/Dockerfile` (dev, web).


## Patterns

**CI runs only the checks a pull request needs** (`.github/workflows/ci-cd.yml`):

- Pull requests into `main`, `feature/**` and `task/**` trigger it (a PR into `task/**` follows the rules of one into `feature/**`). The push and pull request triggers share one `paths-ignore` list (documentation: `_bmad-output/**`, `docs/**`, `qa/**`, `layouts/**`, `.claude/**`, `_bmad/**`, `**/*.md`; no image or PDF patterns, because the app icons in `src/client/public/icons/` are shipped files), so a documentation-only change starts no run. Keep both lists equal.
- The `changes` job lists the PR's files with `git diff -z --name-only --no-renames <base sha>...<head sha>` (a moved file lists both paths; NUL-separated, so no name is ever quoted; a blobless checkout of `.github` only) and writes its decision to the run's summary page and sets one output per job: `dotnet` (`src/server/**`), `angular` (`src/client/**`, `openapi.json`, `src/server/global.json`), `bicep` (`infrastructure/**`), `smoke` (`docker-compose.yml`, `src/server/Dockerfile`, `src/server/.dockerignore`, `src/server/dotnet-tools.json`, `src/server/global.json`), `web` (`src/client/Dockerfile`, `src/client/.dockerignore`, `src/client/nginx/**`, `src/client/ngsw-config.json`), `web_dev` (the `dev` stage: `src/client/Dockerfile`, `src/client/.dockerignore`). `.github/workflows/**` turns on every job except the `dev` stage (`web_dev`), and a PR into `main` always runs `smoke`, `web` and `web_dev`. A push to `main` and Run workflow set every output to `true`. A draft PR skips `changes` and so every job; Ready for review starts the run.
- Each check job skips itself with a job-level `if:` on its output, never a `paths:` filter, so it reports "Skipped", which counts as passed. A job that `needs` a job that can be skipped guards against a bad need: `Smoke test` and `Web image` use `!cancelled() && !contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled')` (a timed-out job ends `cancelled`, which `!failure()` misses); `Publish images` and `Deploy` use `!failure() && !cancelled()` and require the jobs they need to be `success` (`Publish images`: `Smoke test`, `Web image` and `Bicep`). Never weaken these to `!failure()` alone.
- A new file type that can break a job needs a pattern in `changes`, or a task PR skips that job and the failure shows only on the PR into `main`.


## Preferences


## Commands

Run from the repository root.

**Docker Compose (local stack)**

```sh
cp .env.example .env                                  # once; set MSSQL_SA_PASSWORD (and JWT_SIGNING_KEY if missing)
docker compose config --quiet                         # validate docker-compose.yml and .env
docker compose up --build                             # whole stack
docker compose up -d sqlserver migrator               # only the database, migrated (for running the API outside Docker)
docker compose up -d mailpit                          # only the mail catcher, inbox http://localhost:8025
docker compose run --build --rm migrator              # apply new migrations
docker compose ps -a                                  # api, sqlserver, web healthy; migrator "Exited (0)"
docker compose logs -f <service>                      # for example: docker compose logs migrator
docker compose stop api                               # free port 5000 for dotnet run
docker compose up --build --renew-anon-volumes        # after package.json changes
docker compose down                                   # stop, keep the database
docker compose down -v                                # stop and delete the database (also needed to change the SA password)
```

**Smoke test** (CI builds the api and migrator images with bake and the gha layer cache first, then starts them with `--no-build`; locally `--build` does both)

```sh
docker compose up --build --detach --wait --wait-timeout 300 api
curl --fail http://localhost:5000/health/ready
curl --fail http://localhost:5000/api/status
```

**Bicep: lint and build**

```sh
az bicep install                                      # or: az bicep upgrade
az bicep lint --file infrastructure/main.bicep        # lint rules are errors, as in CI
az bicep build --file infrastructure/main.bicep --stdout > /dev/null
```

**Deploy to staging.** This changes real Azure resources, so run it only when asked. First set the `SP_*` environment variables as described in `infrastructure/README.md`.

```sh
az login && az account set --subscription <subscription>
az deployment group what-if --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam
az deployment group create  --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam --name service-provider-staging
az deployment group show --resource-group ServiceProvider --name service-provider-staging --query properties.outputs   # API and web URLs, resource names
```

**CI (GitHub Actions)**

```sh
gh workflow run ci-cd.yml --ref <branch>              # manual run
gh run list --workflow ci-cd.yml --limit 5
gh run view <run-id> --log-failed                     # logs of the failed steps
gh run watch <run-id>
```
