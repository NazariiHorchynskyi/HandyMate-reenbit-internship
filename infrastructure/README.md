# Azure staging environment (Bicep)

Infrastructure as code for the ServiceProvider staging environment.

| Resource | Name | Plan |
| --- | --- | --- |
| Managed identities | `id-service-provider-api`, `id-service-provider-web`, `id-service-provider-migrator`, `id-service-provider-github` (deployments from GitHub Actions) | free |
| Container Apps environment + Log Analytics | `cae-service-provider`, `log-service-provider` | Consumption, scale to zero; 0.15 GB/day log cap |
| API Container App | `ca-service-provider-api` | 0.25 vCPU / 0.5 GiB, 0–1 replicas, HTTPS only |
| Web Container App (Angular on nginx) | `ca-service-provider-web` | 0.25 vCPU / 0.5 GiB, 0–1 replicas, HTTPS only |
| Migrator job | `caj-service-provider-migrator` | manual trigger |
| Azure SQL server + database | `sql-service-provider-<suffix>` / `serviceprovider` | Basic (5 DTU), about $5 a month, always online (no pause, no cold start), 2 GB at most |
| Key Vault | `kv-svcprov-<suffix>`; RSA key `data-protection` (wrap and unwrap only) | Standard, RBAC |
| File storage (Company logos, Photos and documents) | `stsvcprov<suffix>` | StorageV2 LRS, private `logos`, `photos` and `documents` containers, no shared keys |
| Email (Azure Communication Services) | `acs-service-provider`, `ecs-service-provider`, domain `AzureManagedDomain` | Pay per email (cents on staging); Azure-managed sending domain `<id>.azurecomm.net`, sender `DoNotReply`; the API signs in with its identity, no key |
| Alerts | `ag-service-provider` (no alert uses it for now), `budget-service-provider` ($10 a month; emails at 80% and 100%) | free |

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
| `SP_ALERT_EMAILS` | Comma-separated emails for the budget notifications and the action group, for example `a@reenbit.com,b@reenbit.com` (1–50 addresses) |
| `SP_GHCR_USERNAME` | GitHub account that owns the read-only pull token (step 1), the same as `properties.configuration.registries[0].username` of the running apps. Required; set it locally only |
| `SP_API_IMAGE`, `SP_WEB_IMAGE`, `SP_MIGRATOR_IMAGE` | The images that run now (commands below). Required: a deployment sets the apps to these values, so without them it would stop with an error instead of putting the apps back on old images |

## Check and deploy

> **Run the Bicep deployment before the first CI deploy that contains the Company logo (Story 1.7).** CI changes only the images. The `logos` container and the web app's `BLOB_ORIGIN` setting come only from Bicep, and the new web image refuses to start without `BLOB_ORIGIN`, so a CI deploy before the Bicep run fails.

If the database is still on the free tier, do step 2 under "One-time steps after the first deployment" first: this deployment changes its SKU, and Azure can refuse that while the free offer is on.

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
az deployment group create  --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam --name service-provider-staging
```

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

   The `web` image (Angular on nginx) is built from the client Dockerfile's `web` target and pushed by CI next to `api` and `migrator`. The web app reads `API_URL` (set by Bicep to the API address), `BLOB_ORIGIN` (set by Bicep to the origin of the file storage account, without the trailing `/`; allowed in the `img-src` and `connect-src` of the Content-Security-Policy, because the Company logo is an image on that host (the reason for `connect-src` is in `src/client/nginx/default.conf.template`); `img-src` also has `blob:` on purpose, for the logo chosen on the Company profile screen before it is saved) and `HSTS_MAX_AGE` (`webHstsMaxAge`, 300 seconds on staging) when it starts. The container refuses to start without a valid `API_URL` and `BLOB_ORIGIN`.

   Every deployment sets the images to the parameter values again. CI changes only the images (`az containerapp update`), not the rest, so read the current images from Azure before each Bicep deployment ("Check and deploy").

### 2. Move the database from the free tier to Basic (once, for staging as it exists now)

Staging was created with the free serverless database. A new environment gets Basic from its first deployment and skips this step; delete this step from the README once staging is on Basic. The order is a precaution: turn the free offer off as its own update before the service tier changes (Microsoft's guide says so for Hyperscale and Business Critical; for Basic only community answers confirm it).

1. Check before anything irreversible. `az sql db list-usages -g ServiceProvider -s <sqlServerName> -n serviceprovider -o table` shows `Database Size` well under 2 GB (`2147483648` bytes), the most Basic holds. Run the `what-if` from "Check and deploy" (it only reads) and confirm it shows the database changing in place and no Azure Policy violation: step 2 cannot be undone.
2. Turn the free offer off. The database stays the same serverless database; only its billing changes. This cannot be undone:

   ```bash
   az sql db update -g ServiceProvider -s <sqlServerName> -n serviceprovider --use-free-limit false
   ```

3. Deploy as in "Check and deploy", right after step 2: until then the database is billed as serverless. `what-if` shows the database changing in place (`sku.name` to `Basic`, `maxSizeBytes` to 2 GB) and the budget amount. Connections drop for a moment while the SKU changes; the data and the database users stay. The automatic backups give a 7-day restore point. If Azure refuses the change, do not recreate the database: read the error, fix it and run the deployment again; the data stays. If Azure ever recreated the database anyway, restore it from a backup, or create the database users of the API and migrator identities again.
4. Delete the old alert. Bicep never deletes a resource that was removed from the template, and the "free amount remaining" metric does not exist on Basic:

   ```bash
   az monitor metrics alert delete -g ServiceProvider -n alert-service-provider-free-amount-low
   ```

5. Run the checks in "Verify". The action group `ag-service-provider` stays; no alert uses it for now.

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

### 5. Data Protection key: the role and the setting

The API keeps the keys that sign email confirmation links in its database. On staging each of them is wrapped with the Key Vault key `data-protection` before it is stored, so a copy of the database cannot forge links, and a link made before the API restarted or scaled to zero still works. Bicep creates the key (`Microsoft.KeyVault/vaults/keys`: RSA 2048, `wrapKey` and `unwrapKey` only, not exportable; no secret material, so Bicep never sees a secret) and, when `wrapDataProtectionKeys` is `true`, sets the API setting `DataProtection__KeyVaultKeyUri` to its versionless URI (`az deployment group show ... --query properties.outputs.dataProtectionKeyUri.value -o tsv`), so a new key version is used without a deployment.

**Current state and what is left to do.** `staging.bicepparam` has `wrapDataProtectionKeys = false`, so until an administrator assigns the role (step 2) the API stores the keys **unwrapped** in the database and the wrapping described above is not active yet. When the role exists, **set `wrapDataProtectionKeys = true` in `staging.bicepparam` and deploy again (step 3), then force a wrapped key (step 4).** Deploying with `true` before the role exists makes sending and confirming email links fail with `500`.

1. **Check the key with `what-if` before the first deployment.** The key was first created by hand with `az rest` (as the developer account, `exportable: false`). Creating a key that already exists returns it unchanged only if every parameter in `modules/key-vault.bicep` matches it exactly (the key has no tags: a tag in Bicep fails the deployment with `KeyCreationParametersDidNotMatchExistingKey`, which `what-if` does not show), and make sure `what-if` shows no second version or changed attributes for `data-protection` (the command in "Check and deploy"). If it differs, change the resource in `modules/key-vault.bicep` to match the existing key instead of deploying over it.
2. **Role.** The API identity needs `Key Vault Crypto User` on that key. It is not one of the roles the developer group may assign, and putting it in Bicep would fail the deployment of anyone without that right, so an administrator assigns it once (the same as the email role above):

   ```bash
   principalId=$(az identity show -g ServiceProvider -n id-service-provider-api --query principalId -o tsv)
   # The role is assigned on the key (without its version): scope = vault resource id + /keys/data-protection
   scope="$(az keyvault show --name <keyVaultName> --query id -o tsv)/keys/data-protection"
   az role assignment create --assignee-object-id "$principalId" --assignee-principal-type ServicePrincipal --role "Key Vault Crypto User" --scope "$scope"
   ```
3. **Setting.** Only after the role exists, set `param wrapDataProtectionKeys = true` in `staging.bicepparam` and deploy again as in "Check and deploy". Data Protection keeps using its active key for its whole lifetime (90 days) and wraps only keys it creates after the setting is on. So right after the deployment the active key stays unwrapped (a database reader can still forge links with it), and a missing role stays hidden until the next key is created, weeks later, when sending and confirming links then fail with `500` (logged); sign-in is unaffected. Step 4 forces a wrapped key now.
4. **Create a wrapped key now.** After the deployment, delete all rows of the table `DataProtectionKeys` (links sent before stop working; they expire after 60 minutes anyway), restart the API revision (`az containerapp revision restart -g ServiceProvider -n ca-service-provider-api --revision <active revision>`), then trigger one link (sign up a test user, or Resend confirmation). The API creates a new key and wraps it with Key Vault. A missing role now fails right away with `500` instead of weeks later. Check the stored key:

   ```sql
   SELECT FriendlyName, CASE WHEN Xml LIKE '%encryptedSecret%' THEN 'wrapped' ELSE 'unwrapped' END AS State FROM DataProtectionKeys
   ```

   A wrapped key has an `encryptedSecret` element naming `AzureKeyVaultXmlDecryptor`; an unwrapped one says `the key below is in an unencrypted form`. Expect one row, `wrapped`.

Links sent before the first deployment of this change stop working once (the old keys were on the containers' disks); they expire after 60 minutes anyway.

**Fallback:** if the role cannot be assigned in time, keep `wrapDataProtectionKeys = false`: the keys are then stored unwrapped in the database (links survive restarts, but a database reader could forge links). Only if even that is not acceptable, the keys can go to Blob Storage (the API identity already has `Storage Blob Data Contributor`), see the design note `docs/design/epic1/story3/design-note-post-merge-leftovers.md`, section 3.

Do not undo the wrapping by accident. Switching `wrapDataProtectionKeys` from `true` back to `false`, or disabling, deleting or rotating the Key Vault key `data-protection` (and purging it, only on purpose), makes every wrapped key unreadable: links made with them stop working, and the API creates a new unwrapped key. Do it only deliberately, and delete the unreadable rows of `DataProtectionKeys` afterwards.

## Run the migrations

```bash
az containerapp job start -g ServiceProvider -n caj-service-provider-migrator
az containerapp job execution list -g ServiceProvider -n caj-service-provider-migrator -o table
```

The job connects with its managed identity and applies pending migrations. On 5 DTU they can take longer than on the free tier.

## Cost rules

- The database is Basic (5 DTU): about $5 a month, always online, 2 GB at most. A bigger database needs Standard. It cannot go back to the free offer.
- The web app and the API scale to zero; the first visit after idle time waits for their replicas to start. All three containers share the subscription's monthly Container Apps grant.
- The budget (10 by default) emails the team at 80% and 100%. About 5 of it is the database; anything much above that means something left its free amount.

## Verify

- `az sql db show -g ServiceProvider -s <sqlServerName> -n serviceprovider --query "{sku:sku.name, status:status}"` shows `Basic` and `Online`, and `Online` again 15 minutes after the last connection.
- `curl -I http://<api fqdn>` and `curl -I http://<web fqdn>` redirect to HTTPS.
- With the real web image: a deep link such as `https://<web fqdn>/sign-up` returns 200 with `index.html`, `https://<web fqdn>/config.json` contains the API URL, `https://<web fqdn>/api/status` returns 404, and the response carries `Strict-Transport-Security` (`max-age=300` on staging) and a `Content-Security-Policy` whose `connect-src` names the API.
- `curl -I https://<api fqdn>/api/status` shows no `Strict-Transport-Security` until the API reads `X-Forwarded-Proto` from the ingress (staging then uses 5 minutes, Production a year).
- A real email: after the role is assigned, send one to a test mailbox and check `spf=pass` and `dkim=pass` in its headers (`az communication` has no send command; use the sign-up verification email once it exists).
- `az storage blob list --account-name <fileStorageAccountName> -c photos` (and `-c logos`, `-c documents`) without `--auth-mode login` fails (no shared keys); anonymous access is off.
- Company logo (Story 1.7), after the *Storage Blob Data Contributor* role is assigned: sign in to the web app, `PUT /api/providers/<id>/logo` with a PNG, open the `logoUrl` of the answer in a browser (the image shows; the link stops working after 15 minutes), and check that the web app's `Content-Security-Policy` has the storage origin in `img-src` and `connect-src`. Then check the image under the service worker, which an already installed worker may still run with the old policy: use a fresh browser profile (or tick *Update on reload* in DevTools → Application → Service Workers), reload twice so the worker controls the page, and confirm the logo shows and the console has no Content Security Policy violation for the storage host (a missing `connect-src` entry shows as a blocked image and a 504). Without the role (`createRoleAssignments = false`) every upload fails with `500`, and a logo that is already saved shows `logoUrl` `null` (a link that cannot be signed does not fail the profile; look for the warning `LogoReadLinkFailed` in the API log). The user delegation key path cannot run against Azurite, so this one real upload is its only test.
- Signing in to SQL with a SQL login fails; a member of the developer group can sign in with Entra ID.
- `az role assignment list --all --assignee <identity principal id> -o table` shows only: API: Key Vault Secrets User (vault), Storage Blob Data Contributor (file storage account), Communication and Email Service Owner (the Communication Services resource), Key Vault Crypto User (the key `data-protection`, assigned by an administrator); web and migrator: Key Vault Secrets User (the `ghcr-pull-token` secret, once the registry is on); the deploy identity: Container Apps Contributor and Container Apps Jobs Contributor on the resource group (assigned by an administrator).
- A confirmation link made before the API scaled to zero (or before `az containerapp revision restart`) still confirms; `az keyvault key show --vault-name <keyVaultName> --name data-protection --query "{ops:key.keyOps, enabled:attributes.enabled}"` shows only `wrapKey` and `unwrapKey`.
- After a few days, Cost Management shows about $5 a month for SQL Database and only cents for the rest of the resource group.

## Tear down

```bash
az resource list -g ServiceProvider --tag project=service-provider --query "[].id" -o tsv | xargs az resource delete --ids
az consumption budget delete --resource-group ServiceProvider --budget-name budget-service-provider
az keyvault purge --name <keyVaultName>   # the name stays reserved for 7 days otherwise
```

If the first command fails because one resource still depends on another (for example the Container Apps environment before its apps are gone), run it again. The role assignments are removed with their resources.