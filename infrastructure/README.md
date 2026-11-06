# Azure staging environment (Bicep)

Infrastructure as code for the ServiceProvider staging environment.

| Resource | Name | Plan |
| --- | --- | --- |
| Managed identities | `id-service-provider-api`, `id-service-provider-web`, `id-service-provider-migrator`, `id-service-provider-github` (deployments from GitHub Actions) | free |
| Container Apps environment + Log Analytics | `cae-service-provider`, `log-service-provider` | Consumption, scale to zero; 0.15 GB/day log cap |
| API Container App | `ca-service-provider-api` | 0.25 vCPU / 0.5 GiB, 0–1 replicas, HTTPS only |
| Web Container App (Angular on nginx) | `ca-service-provider-web` | 0.25 vCPU / 0.5 GiB, 0–1 replicas, HTTPS only |
| Migrator job | `caj-service-provider-migrator` | manual trigger |
| Azure SQL server + database | `sql-service-provider-<suffix>` / `serviceprovider` | free tier, General Purpose serverless, pauses at the monthly limit |
| Key Vault | `kv-svcprov-<suffix>` | Standard, RBAC |
| File storage (Photos and documents) | `stsvcprov<suffix>` | StorageV2 LRS, private `photos` and `documents` containers, no shared keys |
| Alerts | `ag-service-provider`, `alert-service-provider-free-amount-low`, `budget-service-provider` | free |

`<suffix>` is a stable 6-character hash of the resource group, because those names must be globally unique.

Names don't include the environment; only the `environment=staging` tag marks them. A second environment (for example production) needs its own resource group: the other names only have to be unique within a resource group, and the suffix changes with it.

```text
infrastructure/
├── main.bicep              # resource group scope: modules, budget
├── staging.bicepparam      # staging values (no secrets)
├── bicepconfig.json        # linter rules (errors fail the build)
└── modules/
    ├── identities.bicep
    ├── container-apps.bicep
    ├── sql.bicep
    ├── key-vault.bicep
    ├── storage.bicep
    └── budget.bicep
```

## Prerequisites

- Azure CLI 2.60+ with Bicep (`az bicep install`), signed in to the company subscription: `az login`, then `az account set --subscription sub-intern-team3`.
- The resource group **`ServiceProvider`**.
- Membership in the developer group **`sg-intern-team3-dev`**.
- Resource providers registered on the subscription (once): `Microsoft.App`, `Microsoft.OperationalInsights`, `Microsoft.Sql`, `Microsoft.KeyVault`, `Microsoft.Storage`, `Microsoft.ManagedIdentity`, `Microsoft.Insights`, `Microsoft.Consumption`.

  ```bash
  for p in Microsoft.App Microsoft.OperationalInsights Microsoft.Sql Microsoft.KeyVault Microsoft.Storage Microsoft.ManagedIdentity Microsoft.Insights Microsoft.Consumption; do az provider register --namespace $p; done
  ```

## Parameters

`staging.bicepparam` holds the staging values. Three of them come from environment variables, so no company-specific IDs or addresses are committed:

| Variable | Value |
| --- | --- |
| `SP_ADMIN_GROUP_NAME` | Display name of the developer group: `sg-intern-team3-dev` |
| `SP_ADMIN_GROUP_OBJECT_ID` | Its object ID (`az ad group show --group sg-intern-team3-dev --query id -o tsv`) |
| `SP_ALERT_EMAILS` | Comma-separated emails for the budget and database alerts, for example `a@reenbit.com,b@reenbit.com` (1–50 addresses) |

## Check and deploy

From the repository root (bash):

```bash
export SP_ADMIN_GROUP_NAME="sg-intern-team3-dev"
export SP_ADMIN_GROUP_OBJECT_ID="$(az ad group show --group "$SP_ADMIN_GROUP_NAME" --query id -o tsv)"
export SP_ALERT_EMAILS="<email 1>,<email 2>"

az bicep lint --file infrastructure/main.bicep
az deployment group what-if --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam
az deployment group create  --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam --name service-provider-staging \
  --parameters createFreeAmountAlert=false
```

`createFreeAmountAlert=false` is for the first deployment only. A new database offers just a few metrics at first, and Azure rejects the "free amount remaining" alert with `Couldn't find a metric named free_amount_remaining` until that metric is available. Step 3 below turns the alert on.

`what-if` must show only the resources above, all in `swedencentral`, and no Azure Policy violations. The outputs (`az deployment group show --resource-group ServiceProvider --name service-provider-staging --query properties.outputs`) list the API and web URLs, the SQL server and the names used below.

The first deployment runs public placeholder images (`mcr.microsoft.com/dotnet/samples:aspnetapp` on port 8080 for the API and the web app, `...:dotnetapp` for the migrator), so no registry credentials are needed yet.

If a deployment fails with an authorization error right after the role assignments are created, wait a minute and run it again: new role assignments take a short time to apply.

## One-time steps after the first deployment

### 1. Switch to the GitHub Container Registry images

This needs the role assignments: deploy with `createRoleAssignments=true` (the default), not `false`.

1. Create a classic personal access token with the `read:packages` scope only, on the team's GitHub **service account** (not a personal account). Write down its expiry date here: `<expiry date>`. Rotate it before then.
2. Store it in Key Vault. A member of the developer group can do this (Key Vault Secrets Officer on the resource group). Read it from a file so it isn't on the command line or in the shell history, then delete the file:

   ```bash
   az keyvault secret set --vault-name <keyVaultName> --name ghcr-pull-token --file ghcr-token.txt --expires <yyyy-mm-ddT00:00:00Z>
   ```

3. Deploy again with the registry turned on and the real images:

   ```bash
   az deployment group create --resource-group ServiceProvider --template-file infrastructure/main.bicep --name service-provider-staging \
     --parameters infrastructure/staging.bicepparam \
     --parameters useGitHubContainerRegistry=true gitHubRegistryUsername=<service account> \
                  apiImage=ghcr.io/reenbit/camp-2026-mmartsinko/api:<tag> \
                  webImage=ghcr.io/reenbit/camp-2026-mmartsinko/web:<tag> \
                  migratorImage=ghcr.io/reenbit/camp-2026-mmartsinko/migrator:<tag>
   ```

   The `web` image (Angular on nginx) comes from the client Dockerfile's production target, which is a separate task; until it exists, keep `webImage` on the placeholder.

   Every later deployment sets the images to the parameter values again, so always pass the current tags (CI does this in 1.1-T8).

### 2. Turn on the free amount alert

Some time after the database is created, check that it offers the metric (no output means not yet):

```bash
az monitor metrics list-definitions --resource "$(az sql db show -g ServiceProvider -s <sqlServerName> -n serviceprovider --query id -o tsv)" \
  --query "[?name.value=='free_amount_remaining'].name.value" -o tsv
```

In Git Bash, set `MSYS_NO_PATHCONV=1` first, or it rewrites the resource ID as a Windows path. Once the command prints `free_amount_remaining`, deploy again without `createFreeAmountAlert=false` (the default is `true`). Only the alert is added.

### 3. Let GitHub Actions deploy

`id-service-provider-github` is the identity the deploy job signs in as (OIDC, no stored secret). Its federated credential `github-main` trusts only workflow runs of this repository on the branch `main`; the repository and branch are the parameters `gitHubRepository` and `gitHubBranch`, and the subject is case-sensitive. The Reenbit organization uses immutable subject claims, so the repository part holds numeric IDs (`Reenbit@65241844/camp-2026-mmartsinko@1417170413`); the exact subject is printed under "Federated token details" in the `azure/login` step log, and a mismatch fails with `AADSTS700213`. If the identity and the credential were created by hand earlier (same names), the deployment takes them over. Trusting a GitHub environment instead (for example `staging`, which allows required reviewers) needs a repository admin to create it and a change of the subject; it is not used yet.

1. Add three repository variables (Settings → Secrets and variables → Actions → Variables). They are identifiers, not secrets:
   - `AZURE_CLIENT_ID`: `az deployment group show --resource-group ServiceProvider --name service-provider-staging --query properties.outputs.deployClientId.value -o tsv`
   - `AZURE_TENANT_ID`: `az account show --query tenantId -o tsv`
   - `AZURE_SUBSCRIPTION_ID`: `az account show --query id -o tsv`
2. An administrator assigns the identity two roles on the resource group `ServiceProvider`: **Container Apps Contributor** (update the apps) and **Container Apps Jobs Contributor** (start the migrator job). The developer group can't: its role-assignment right covers only four other roles, so the template does not assign these.

   ```bash
   principalId=$(az identity show -g ServiceProvider -n id-service-provider-github --query principalId -o tsv)
   az role assignment create --assignee-object-id "$principalId" --assignee-principal-type ServicePrincipal --role "Container Apps Contributor" --scope "$(az group show -n ServiceProvider --query id -o tsv)"
   az role assignment create --assignee-object-id "$principalId" --assignee-principal-type ServicePrincipal --role "Container Apps Jobs Contributor" --scope "$(az group show -n ServiceProvider --query id -o tsv)"
   ```

Pushing images to GitHub Container Registry needs no Azure role: the workflow uses `GITHUB_TOKEN` with `packages: write`.

The deploy job also needs the apps set up for GitHub Container Registry (step 1 above) and the database users for the API and migrator identities (created once with SQL). Without them the apps can't pull the new image or connect to the database, so set `AZURE_CLIENT_ID` only after both are done.

## Run the migrations

```bash
az containerapp job start -g ServiceProvider -n caj-service-provider-migrator
az containerapp job execution list -g ServiceProvider -n caj-service-provider-migrator -o table
```

The job connects with its managed identity and applies pending migrations; if the database is paused, the first connection wakes it.

## Free-tier rules

- The database gets 100,000 vCore seconds a month (about 55 hours at 0.5 vCores). At 0 it **pauses until the 1st of next month**; the alert emails the team at 10% left. Don't change `freeLimitExhaustionBehavior` to `BillOverUsage`: it can't be undone.
- The database pauses after 15 minutes without connections. Close SQL tools when you're done, and never point a frequent health probe at the database.
- The web app and the API scale to zero; the first visit after idle time waits for their replicas (and maybe the database) to start. All three containers share the subscription's monthly Container Apps grant.
- The budget (5 by default) emails the team at 80% and 100%. Anything above cents means something left its free amount.

## Verify

- `az sql db show -g ServiceProvider -s <sqlServerName> -n serviceprovider --query "{free:useFreeLimit, atLimit:freeLimitExhaustionBehavior, status:status}"` shows `true`, `AutoPause`, and `Paused` 15 minutes after the last connection.
- `curl -I http://<api fqdn>` and `curl -I http://<web fqdn>` redirect to HTTPS.
- With the real web image: a deep link such as `https://<web fqdn>/some/route` returns 200 with `index.html`, and `https://<web fqdn>/config.json` contains the API URL.
- `az storage blob list --account-name <fileStorageAccountName> -c photos` (and `-c documents`) without `--auth-mode login` fails (no shared keys); anonymous access is off.
- Signing in to SQL with a SQL login fails; a member of the developer group can sign in with Entra ID.
- `az role assignment list --all --assignee <identity principal id> -o table` shows only: API: Key Vault Secrets User (vault), Storage Blob Data Contributor (file storage account); web and migrator: Key Vault Secrets User (the `ghcr-pull-token` secret, once the registry is on); the deploy identity: Container Apps Contributor and Container Apps Jobs Contributor on the resource group (assigned by an administrator).
- After a few days, Cost Management shows only cents for the resource group.

## Tear down

```bash
az resource list -g ServiceProvider --tag project=service-provider --query "[].id" -o tsv | xargs az resource delete --ids
az consumption budget delete --resource-group ServiceProvider --budget-name budget-service-provider
az keyvault purge --name <keyVaultName>   # the name stays reserved for 7 days otherwise
```

If the first command fails because one resource still depends on another (for example the Container Apps environment before its apps are gone), run it again. The role assignments are removed with their resources.