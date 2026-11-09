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
| Email (Azure Communication Services) | `acs-service-provider`, `ecs-service-provider`, domain `AzureManagedDomain` | Pay per email (cents on staging); Azure-managed sending domain `<id>.azurecomm.net`, sender `DoNotReply`; the API signs in with its identity, no key |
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
- Resource providers registered on the subscription (once): `Microsoft.App`, `Microsoft.OperationalInsights`, `Microsoft.Sql`, `Microsoft.KeyVault`, `Microsoft.Storage`, `Microsoft.ManagedIdentity`, `Microsoft.Insights`, `Microsoft.Consumption`, `Microsoft.Communication`.

  ```bash
  for p in Microsoft.App Microsoft.OperationalInsights Microsoft.Sql Microsoft.KeyVault Microsoft.Storage Microsoft.ManagedIdentity Microsoft.Insights Microsoft.Consumption Microsoft.Communication; do az provider register --namespace $p; done
  ```

## Parameters

`staging.bicepparam` holds the staging values. Some come from environment variables, so no company-specific IDs or addresses are committed, and the images are always the ones running now:

| Variable | Value |
| --- | --- |
| `SP_ADMIN_GROUP_NAME` | Display name of the developer group: `sg-intern-team3-dev` |
| `SP_ADMIN_GROUP_OBJECT_ID` | Its object ID (`az ad group show --group sg-intern-team3-dev --query id -o tsv`) |
| `SP_ALERT_EMAILS` | Comma-separated emails for the budget and database alerts, for example `a@reenbit.com,b@reenbit.com` (1–50 addresses) |
| `SP_GHCR_USERNAME` | GitHub account that owns the read-only pull token (step 1), the same as `properties.configuration.registries[0].username` of the running apps. Required; set it locally only |
| `SP_API_IMAGE`, `SP_WEB_IMAGE`, `SP_MIGRATOR_IMAGE` | The images that run now (commands below). Required: a deployment sets the apps to these values, so without them it would stop with an error instead of putting the apps back on old images |

## Check and deploy

From the repository root (bash):

```bash
export SP_ADMIN_GROUP_NAME="sg-intern-team3-dev"
export SP_ADMIN_GROUP_OBJECT_ID="$(az ad group show --group "$SP_ADMIN_GROUP_NAME" --query id -o tsv)"
export SP_ALERT_EMAILS="<email 1>,<email 2>"
export SP_GHCR_USERNAME="<owner of the pull token>"

# Keep what CI deployed last (by digest), so Bicep changes settings, not images.
export SP_API_IMAGE="$(az containerapp show -g ServiceProvider -n ca-service-provider-api --query "properties.template.containers[0].image" -o tsv)"
export SP_WEB_IMAGE="$(az containerapp show -g ServiceProvider -n ca-service-provider-web --query "properties.template.containers[0].image" -o tsv)"
export SP_MIGRATOR_IMAGE="$(az containerapp job show -g ServiceProvider -n caj-service-provider-migrator --query "properties.template.containers[0].image" -o tsv)"

az bicep lint --file infrastructure/main.bicep
az deployment group what-if --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam
az deployment group create  --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam --name service-provider-staging \
  --parameters createFreeAmountAlert=false
```

`createFreeAmountAlert=false` is for the first deployment only. A new database offers just a few metrics at first, and Azure rejects the "free amount remaining" alert with `Couldn't find a metric named free_amount_remaining` until that metric is available. Step 3 below turns the alert on.

`what-if` must show only the resources above, all in `swedencentral`, and no Azure Policy violations. The outputs (`az deployment group show --resource-group ServiceProvider --name service-provider-staging --query properties.outputs`) list the API and web URLs, the SQL server and the names used below.

A brand-new environment has no apps to read the images from and no pull token yet. Its first deployment uses public placeholder images and no registry: set `SP_API_IMAGE` and `SP_WEB_IMAGE` to `mcr.microsoft.com/dotnet/samples:aspnetapp` (port 8080), `SP_MIGRATOR_IMAGE` to `mcr.microsoft.com/dotnet/samples:dotnetapp`, and add `--parameters useGitHubContainerRegistry=false`.

If a deployment fails with an authorization error right after the role assignments are created, wait a minute and run it again: new role assignments take a short time to apply.

## One-time steps after the first deployment

### 1. Switch to the GitHub Container Registry images

This needs the role assignments: deploy with `createRoleAssignments=true` (the default), not `false`.

1. Create a classic personal access token with the `read:packages` scope only, on the team's GitHub **service account** (not a personal account). Write down its expiry date here: `<expiry date>`. Rotate it before then.
2. Store it in Key Vault. A member of the developer group can do this (Key Vault Secrets Officer on the resource group). Read it from a file so it isn't on the command line or in the shell history, then delete the file:

   ```bash
   az keyvault secret set --vault-name <keyVaultName> --name ghcr-pull-token --file ghcr-token.txt --expires <yyyy-mm-ddT00:00:00Z>
   ```

3. Deploy again as in "Check and deploy" (`staging.bicepparam` has the registry on), with the images set to GitHub Container Registry images, for example `export SP_API_IMAGE=ghcr.io/reenbit/camp-2026-mmartsinko/api:<tag>`.

   The `web` image (Angular on nginx) is built from the client Dockerfile's `web` target and pushed by CI next to `api` and `migrator`. The web app reads `API_URL` (set by Bicep to the API address) and `HSTS_MAX_AGE` (`webHstsMaxAge`, 300 seconds on staging) when it starts.

   Every deployment sets the images to the parameter values again. CI changes only the images (`az containerapp update`), not the rest, so read the current images from Azure before each Bicep deployment ("Check and deploy").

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

### 4. Sign-up settings: JWT key, email, client IP

The API validates its settings when it starts: without `Jwt__SigningKey` and the `Email__*` settings the new revision never becomes healthy. Bicep sets the `Email__*` values itself (`Email__AcsEndpoint` and `Email__FromAddress` come from the Communication Services resources). It also sets `Client__BaseUrl` (the web app URL, the address that links in emails start with). Three things need a person:

1. **JWT signing key.** Create the Key Vault secret `jwt-signing-key` (at least 32 bytes). A member of the developer group can (Key Vault Secrets Officer). The value never goes into Bicep, git or the shell history:

   ```bash
   openssl rand -base64 48 | tr -d '\n' > jwt-key.txt
   az keyvault secret set --vault-name <keyVaultName> --name jwt-signing-key --file jwt-key.txt
   rm jwt-key.txt
   ```

   Then set `param jwtSigningKeySecretExists = true` in `staging.bicepparam` and deploy again as in "Check and deploy" (it keeps the running images). Until it is `true`, the API gets no reference to the secret, so deploying before the secret exists does not fail. Keep it `true` afterwards: a deployment with `false` removes the setting and the API stops starting. Replacing the key (a new secret version, then a new API revision) signs every user out.
2. **Email role.** The API identity gets `Communication and Email Service Owner` on the Communication Services resource `acs-service-provider` (the template does it when `createRoleAssignments=true` and the deployer may assign it). The developer group probably may not, then an administrator runs it once; until then sending email fails with 401 or 403 and everything else works:

   ```bash
   principalId=$(az identity show -g ServiceProvider -n id-service-provider-api --query principalId -o tsv)
   acsId=$(az resource show -g ServiceProvider -n acs-service-provider --resource-type Microsoft.Communication/communicationServices --query id -o tsv)
   az role assignment create --assignee-object-id "$principalId" --assignee-principal-type ServicePrincipal --role "Communication and Email Service Owner" --scope "$acsId"
   ```

   The sender is `DoNotReply@<id>.azurecomm.net` (`az deployment group show ... --query properties.outputs.emailFromAddress.value -o tsv`) on the Azure-managed domain: limits are low and mail often lands in spam, so use a test mailbox. A custom domain later changes the domain resource and `Email__FromAddress`, not the code.
3. **Client IP behind the ingress.** The ingress ends TLS and forwards plain HTTP, so the API sees the ingress address unless it reads `X-Forwarded-For` from the ingress only. The parameter `ingressNetwork` (CIDR, for example `100.100.0.0/16`; empty by default) becomes the API setting `ForwardedHeaders__KnownNetworks__0`. The API reads it (`UseForwardedHeaders`, first middleware); headers from any other sender are ignored, and only the address the ingress added last counts. Staging uses `100.100.0.0/16`: right after a request to the API, `az containerapp exec -g ServiceProvider -n ca-service-provider-api --command "cat /proc/net/tcp6"` lists the open connections to port 8080 (`1F90`), and their remote addresses (`::ffff:6464xxxx`, bytes in reverse order) were `100.100.0.42` and `100.100.0.191`; the container itself is in the same `100.100.x.x` network. Check it again if forwarded addresses stop working, for example after a change of the environment.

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
- With the real web image: a deep link such as `https://<web fqdn>/sign-up` returns 200 with `index.html`, `https://<web fqdn>/config.json` contains the API URL, `https://<web fqdn>/api/status` returns 404, and the response carries `Strict-Transport-Security` (`max-age=300` on staging) and a `Content-Security-Policy` whose `connect-src` names the API.
- `curl -I https://<api fqdn>/api/status` shows no `Strict-Transport-Security` until the API reads `X-Forwarded-Proto` from the ingress (staging then uses 5 minutes, Production a year).
- A real email: after the role is assigned, send one to a test mailbox and check `spf=pass` and `dkim=pass` in its headers (`az communication` has no send command; use the sign-up verification email once it exists).
- `az storage blob list --account-name <fileStorageAccountName> -c photos` (and `-c documents`) without `--auth-mode login` fails (no shared keys); anonymous access is off.
- Signing in to SQL with a SQL login fails; a member of the developer group can sign in with Entra ID.
- `az role assignment list --all --assignee <identity principal id> -o table` shows only: API: Key Vault Secrets User (vault), Storage Blob Data Contributor (file storage account), Communication and Email Service Owner (the Communication Services resource); web and migrator: Key Vault Secrets User (the `ghcr-pull-token` secret, once the registry is on); the deploy identity: Container Apps Contributor and Container Apps Jobs Contributor on the resource group (assigned by an administrator).
- After a few days, Cost Management shows only cents for the resource group.

## Tear down

```bash
az resource list -g ServiceProvider --tag project=service-provider --query "[].id" -o tsv | xargs az resource delete --ids
az consumption budget delete --resource-group ServiceProvider --budget-name budget-service-provider
az keyvault purge --name <keyVaultName>   # the name stays reserved for 7 days otherwise
```

If the first command fails because one resource still depends on another (for example the Container Apps environment before its apps are gone), run it again. The role assignments are removed with their resources.