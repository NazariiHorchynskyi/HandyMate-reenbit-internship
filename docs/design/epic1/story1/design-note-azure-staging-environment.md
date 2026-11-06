# Design Note: Provision the Azure staging environment as code (1.1-T7)

Story: [Provision the Azure staging environment as code](https://github.com/Reenbit/camp-2026-mmartsinko/issues/8)
Author: Nazarii Horchynskyi Date: 03/11/2026

## 1. What this touches

A new `infrastructure/` folder (Bicep) at the repo root; no application code changes. One `az deployment group create` builds staging in the existing resource group `ServiceProvider`.

- `main.bicep` (resource group scope), `modules/` (`identities`, `container-apps`, `sql`, `key-vault`, `storage`, `budget`), `bicepconfig.json` (linter warnings are errors).
- `staging.bicepparam`: no secrets. The admin group and the alert emails come from environment variables (`SP_ADMIN_GROUP_NAME`, `SP_ADMIN_GROUP_OBJECT_ID`, `SP_ALERT_EMAILS`), so no company IDs or addresses are committed.

| Resource | Name | Settings |
| --- | --- | --- |
| Managed identities | `id-service-provider-api`, `-web`, `-migrator` | One per container |
| Container Apps environment, Log Analytics | `cae-service-provider`, `log-service-provider` | Consumption; logs kept 30 days, 0.15 GB/day cap |
| API | `ca-service-provider-api` | Server Dockerfile `api` target, port 8080, 0–1 replicas, 0.25 vCPU / 0.5 GiB |
| Web | `ca-service-provider-web` | Angular production build on nginx, port 8080, 0–1 replicas; `API_URL` is served to the app as `/config.json`, so one image fits every environment |
| Migrator | `caj-service-provider-migrator` | Container Apps Job, manual trigger, runs the migration bundle and exits |
| Azure SQL | `sql-service-provider-<suffix>` / `serviceprovider` | Microsoft Entra-only sign-in (admin: the developer group), TLS 1.2, "Allow Azure services"; General Purpose serverless on the free tier, pauses at the monthly limit (`AutoPause`) |
| Key Vault | `kv-svcprov-<suffix>` | Standard, RBAC, soft delete 7 days, no purge protection; holds the registry pull token |
| File storage | `stsvcprov<suffix>` | StorageV2 LRS, private `photos` and `documents` containers, no shared keys, no anonymous access |
| Alerts | `ag-service-provider`, `alert-service-provider-free-amount-low`, `budget-service-provider` | Email when less than 10% of the free database time is left; budget ($5) at 80% and 100% |

`<suffix>` is a 6-character hash of the resource group, for names that must be globally unique. Resources are tagged `environment=staging` and `project=service-provider`.

**Images(Pending)** Private packages on GitHub Container Registry: `ghcr.io/reenbit/camp-2026-mmartsinko/api`, `web` and `migrator`. Container Apps can't pull from it with a managed identity, so the apps use a read-only token (`read:packages`, owned by a service account), stored as the Key Vault secret `ghcr-pull-token` and turned on with `useGitHubContainerRegistry`. Until real images exist, public placeholders run (`mcr.microsoft.com/dotnet/samples`). Images hold no secrets; settings are passed at run time, as in Compose.

**Access without passwords.**

- The API and the migrator sign in to Azure SQL with their identities (`Authentication=Active Directory Managed Identity` in the connection string). Their database users are created once with SQL, because Bicep can't (README); the API gets read/write, only the migrator can change the schema.
- Role assignments: API: Key Vault Secrets User (vault) and Storage Blob Data Contributor (file storage). Web and migrator: Key Vault Secrets User on the pull token only.
- App settings use the Compose names: `ASPNETCORE_ENVIRONMENT`, `ConnectionStrings__Default`, `Cors__AllowedOrigins__0` (the web URL), `API_URL` (web), `AZURE_CLIENT_ID`, `Storage__BlobEndpoint`.
- HTTPS only: ingress redirects HTTP, and SQL, Key Vault and storage require TLS 1.2.

**Pricing.**

| Service | Free amount | Expected cost |
| --- | --- | --- |
| Azure SQL Database free tier | 100,000 vCore seconds, 32 GB data and 32 GB backup per month; it pauses instead of billing | $0 |
| Container Apps (Consumption, scale to zero) | 180,000 vCPU-s, 360,000 GiB-s, 2 million requests per month, shared by the subscription | $0 |
| Log Analytics | 5 GB per month, shared by the billing account | $0 |
| GitHub Container Registry | Private storage and bandwidth currently free | $0 |
| Blob Storage, Key Vault | No free plan | Cents |

One always-on replica would use far more than the Container Apps grant, so both apps scale to zero.

**Special-case parameters.** `createRoleAssignments=false` when the deployer can't assign roles; `createFreeAmountAlert=false` on the first deployment, because a new database offers the `free_amount_remaining` metric only some time later.

## 2. Data flow

Deployment (1.1-T8): CI pushes the images, starts the migrator job (it applies pending migrations with its identity; if it fails, the apps aren't updated), then updates `api` and `web`.

Runtime:
1. The browser loads Angular from `web` over HTTPS and reads the API URL from `/config.json`.
2. Angular calls the API; CORS allows only the web URL.
3. The API connects to Azure SQL with its identity. A paused database resumes on the first connection.
4. Photos and documents go to the private containers with the same identity; browsers get short-lived read-only SAS URLs.

An app scaled to zero starts a replica on the first request. Locally, Compose runs the same images against SQL Server 2022; only the connection string differs.

## 3. Alternatives

### Option A: Container Apps (API, web on nginx, migrator job) + GitHub Container Registry + Azure SQL free tier
- Pros: the same images and setting names as Compose; the migrator runs inside Azure with its own identity; managed identity and HTTPS built in; free apart from cents.
- Cons: about 55 hours of database time a month; a GitHub token to rotate; up to three cold starts; nginx needs approval and a new `web` image.

### Option B: Azure Static Web Apps (Free) for Angular
- Pros: built for single-page apps, free.
- Cons: not offered in Sweden Central.

### Option C: App Service Free (F1) for the API
- Pros: fewest resources, no images.
- Cons: 60 CPU minutes a day, runs differently from Compose, no place for the migrator in Azure.

### Option D: Azure Container Registry instead of GitHub Container Registry
- Pros: pulls with managed identity, no token; pushes need no GitHub org permission.
- Cons: Basic costs about 5 dollars a month (0.1666 a day in Sweden Central); `AcrPull` isn't among the roles the team may assign.

### Option E: Azure Database for PostgreSQL Flexible Server
- Pros: no monthly time limit.
- Cons: about $18–22 a month; Entra sign-in needs token code in the app.

### Option F: Blob Storage static website for Angular
- Pros: the simplest host, no cold start.
- Cons: deep links return 404, no security headers, a manual setup step, the API URL baked into the build.

## 4. Chosen approach and why

Option A. It runs the images the team already builds in Compose, gives the migrator its own identity inside Azure, and stays free on the company subscription. Azure SQL's free tier is the reason for the database choice (local development moved to SQL Server in #6). Angular runs on nginx so staging serves it as production will: status 200 on deep links, security headers, the API URL as run-time configuration.

Fallbacks: Option E if the database time is too short, Option F if nginx isn't approved, Option D if GitHub Container Registry can't be used.

## 5. Risks and impact

- **Free database limits.** About 55 hours online a month at 0.5 vCores; at 0 it pauses until the 1st. Any open connection (a SQL tool, a readiness probe that queries the database) stops auto-pause and burns the time, so the 1.1-T3 probe must not hit the database. The first connection after a pause can fail until it resumes (retries in 1.1-T8). No SLA; up to 10 free databases per subscription, shared with other projects. Switching to paid usage can't be undone.
- **Free amount alert.** It's added in a second deployment, once the database offers the metric. Until then nothing warns before the pause, but nothing can cost money either.
- **Two SQL editions** (SQL Server 2022 locally, Azure SQL in staging). One migration set serves both and the collation matches; staging is the final check. The local `sa` connection string must never reach Azure.
- **Registry.** If the pull token expires, new replicas and deployments fail; its expiry date goes into the README. The Reenbit org must allow private package creation: the first push failed with `permission_denied: create_package`. GitHub could start billing for the registry, with a month's notice.
- **Shared free amounts.** Other company projects use the same Container Apps grant and Log Analytics amount; the budget alert catches overruns.
- **Cold start.** The web replica, the API replica and a paused database can add up to about a minute after idle time, which breaks the 2-second target (NFR13). Acceptable for staging; production needs at least one replica and a database without auto-pause (paid).
- **Region.** Sweden Central adds 100–150 ms per round trip from the US. A US production environment needs a company policy decision. Staging holds test data only (NFR23).
- **Public network access** to SQL, Key Vault and storage, protected by TLS and Microsoft Entra ID. Private endpoints are a production decision and aren't free.
- **Naming and sizing.** No final product name yet (OQ-23); renaming means recreating resources. A second environment needs its own resource group. Sizes are for staging; SKUs and replica counts are parameters.
- **Verification.** `az bicep lint`, `build` and `build-params` pass with no warnings; `what-if` shows only the expected resources in `swedencentral`; after deployment, the checks in the README's "Verify" section.

## 6. Technologies

Bicep and Azure CLI; Azure Container Apps (two apps and a job), GitHub Container Registry, Azure SQL Database (free tier), Azure Key Vault, Azure Blob Storage, user-assigned managed identities and Azure RBAC, Log Analytics, Azure Monitor alerts, Cost Management budgets. Images from the server Dockerfile (`mcr.microsoft.com/dotnet/aspnet:10.0`, `runtime:10.0`) and the future `web` target (`nginxinc/nginx-unprivileged`).

## 7. Questions for the BA/QA intern

- Is about 55 hours of database time per month enough for QA? If it runs out, staging has no database until the next month.
- Is a cold start of up to about a minute after idle time acceptable for QA testing?

## 8. Estimate

6 hours: Bicep modules and parameters, alerts and budget, the registry token setup, linting and what-if, the first deployment with placeholder images, the database-user step, the checks, and `infrastructure/README.md`.