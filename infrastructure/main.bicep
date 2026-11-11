// Staging environment for ServiceProvider (1.1-T7), deployed into the existing resource group that the company provides.
// Deploy: az deployment group create --resource-group ServiceProvider --template-file infrastructure/main.bicep --parameters infrastructure/staging.bicepparam
// See infrastructure/README.md for prerequisites and the one-time steps after the first deployment.

targetScope = 'resourceGroup'

// ---- Environment ----

@description('Region of every resource. The company subscription allows Sweden Central only; the resource group itself may be in another region.')
param location string

@description('Environment name, used in tags and ASPNETCORE_ENVIRONMENT.')
@allowed([
  'Staging'
])
param environmentName string

@description('Project name used in resource names.')
param projectName string = 'service-provider'

@description('Short project name for resources with tight name limits (Key Vault, storage account).')
@maxLength(8)
param projectShortName string = 'svcprov'

// ---- Access and alerts ----

@description('Display name of the Microsoft Entra developer group: SQL server admin. Its Key Vault Secrets Officer role comes from the company, on the resource group.')
@minLength(1)
param adminGroupName string

@description('Object ID of that group.')
@minLength(36)
@maxLength(36)
param adminGroupObjectId string

@description('False skips every role assignment, for a deployer without permission to assign Key Vault Secrets User and Storage Blob Data Contributor to managed identities. The placeholder images still run; Key Vault, file storage and the GitHub Container Registry images need true (infrastructure/README.md).')
param createRoleAssignments bool = true

@description('Emails that receive the budget and database alerts (at least one; a budget notification allows up to 50).')
@minLength(1)
@maxLength(50)
param alertEmails string[]

@description('False skips the "free amount remaining" alert. Use false on the first deployment of a new database: Azure rejects the alert until the database offers that metric (infrastructure/README.md).')
param createFreeAmountAlert bool = true

@description('Monthly budget for the resource group, in the billing currency.')
@minValue(1)
param budgetAmount int = 5

@description('First day of the first budget month (yyyy-MM-01). Keep it fixed after the first deployment.')
param budgetStartDate string

// ---- Images ----

@description('API image. Until CI pushes the first build (1.1-T8), a public placeholder that listens on port 8080.')
param apiImage string

@description('Web (Angular + nginx) image. Until CI pushes the first build (1.1-T8), a public placeholder that listens on port 8080.')
param webImage string

@description('Migrator image. Until CI pushes the first build (1.1-T8), a public placeholder that exits right away.')
param migratorImage string

@description('True when the images come from the private GitHub Container Registry. Requires the pull-token secret in Key Vault (infrastructure/README.md).')
param useGitHubContainerRegistry bool = false

@description('GitHub service account that owns the read-only pull token. Required when useGitHubContainerRegistry is true.')
param gitHubRegistryUsername string = ''

@description('Name of the Key Vault secret with the GitHub Container Registry pull token.')
param registryPullTokenSecretName string = 'ghcr-pull-token'

@description('Repository part of the OIDC subject for the repository whose workflow runs may sign in to Azure. The Reenbit organization uses immutable subject claims, so it is owner@ownerId/name@repositoryId, not owner/name (see the "Federated token details" in the azure/login log). Case-sensitive.')
param gitHubRepository string = 'Reenbit@65241844/camp-2026-mmartsinko@1417170413'

@description('Branch whose workflow runs may sign in to Azure through OIDC; it becomes part of the federated credential subject.')
param gitHubBranch string = 'main'

// ---- Email and sign-up settings ----

@description('Where Azure Communication Services keeps its data. Europe is the closest to Sweden Central.')
param emailDataLocation string = 'Europe'

@description('Sender name shown to the recipient of an email (the product name; a placeholder until OQ-23 is decided).')
param emailSenderName string = 'Service Provider'

@description('True once the Key Vault secret jwt-signing-key exists. The API needs it to start, so the reference is added to the API only then (infrastructure/README.md).')
param jwtSigningKeySecretExists bool = false

@description('Name of the Key Vault secret with the JWT signing key (at least 32 bytes).')
param jwtSigningKeySecretName string = 'jwt-signing-key'

@description('True once an administrator has assigned the role Key Vault Crypto User on the Key Vault key data-protection to the API identity (infrastructure/README.md, step 5). The API then wraps its Data Protection keys with that key. Deploying with true before the role exists makes sending and confirming email links fail with 500.')
param wrapDataProtectionKeys bool = false

@description('Name of the Key Vault key that wraps the Data Protection keys (RSA, wrap and unwrap only).')
param dataProtectionKeyName string = 'data-protection'

@description('Network of the Container Apps ingress in CIDR form (for example 100.100.0.0/16), the only sender whose X-Forwarded-For the API trusts. Empty: the API setting is not added. Find it at the first deployment (infrastructure/README.md).')
param ingressNetwork string = ''

@description('Seconds for the Strict-Transport-Security header of the web app. Short on staging: browsers cache a wrong value for that long.')
@minValue(0)
param webHstsMaxAge int = 300

// ---- Sizing ----

@description('Log Analytics daily ingestion cap in GB (string: Bicep has no decimals). 0.15 GB x 31 days stays under the 5 GB free amount.')
param logDailyQuotaGb string = '0.15'

// ---- Names ----

var tags = {
  environment: toLower(environmentName)
  project: projectName
}

// Short, stable suffix for names that must be globally unique.
var suffix = take(uniqueString(resourceGroup().id), 6)

var names = {
  apiIdentity: 'id-${projectName}-api'
  webIdentity: 'id-${projectName}-web'
  migratorIdentity: 'id-${projectName}-migrator'
  deployIdentity: 'id-${projectName}-github'
  logAnalytics: 'log-${projectName}'
  containerAppsEnvironment: 'cae-${projectName}'
  apiApp: 'ca-${projectName}-api'
  webApp: 'ca-${projectName}-web'
  migratorJob: 'caj-${projectName}-migrator'
  keyVault: 'kv-${projectShortName}-${suffix}'
  sqlServer: 'sql-${projectName}-${suffix}'
  // Same database name as in Docker Compose (MSSQL_DB).
  database: 'serviceprovider'
  freeAmountAlert: 'alert-${projectName}-free-amount-low'
  fileStorage: 'st${projectShortName}${suffix}'
  communicationService: 'acs-${projectName}'
  emailService: 'ecs-${projectName}'
  actionGroup: 'ag-${projectName}'
  budget: 'budget-${projectName}'
}

// ---- Resources ----

module identities 'modules/identities.bicep' = {
  name: 'identities'
  params: {
    location: location
    apiIdentityName: names.apiIdentity
    webIdentityName: names.webIdentity
    migratorIdentityName: names.migratorIdentity
    deployIdentityName: names.deployIdentity
    gitHubRepository: gitHubRepository
    gitHubBranch: gitHubBranch
    tags: tags
  }
}

module keyVault 'modules/key-vault.bicep' = {
  name: 'key-vault'
  // The role assignments look the identities up by name, so they must exist first.
  dependsOn: [
    identities
  ]
  params: {
    location: location
    keyVaultName: names.keyVault
    apiIdentityName: names.apiIdentity
    pullOnlyIdentityNames: [
      names.migratorIdentity
      names.webIdentity
    ]
    registryPullTokenSecretName: registryPullTokenSecretName
    registryPullTokenSecretExists: useGitHubContainerRegistry
    createRoleAssignments: createRoleAssignments
    dataProtectionKeyName: dataProtectionKeyName
    tags: tags
  }
}

module storage 'modules/storage.bicep' = {
  name: 'storage'
  dependsOn: [
    identities
  ]
  params: {
    location: location
    storageAccountName: names.fileStorage
    apiIdentityName: names.apiIdentity
    createRoleAssignments: createRoleAssignments
    tags: tags
  }
}

module communication 'modules/communication.bicep' = {
  name: 'communication'
  dependsOn: [
    identities
  ]
  params: {
    communicationServiceName: names.communicationService
    emailServiceName: names.emailService
    dataLocation: emailDataLocation
    apiIdentityName: names.apiIdentity
    senderDisplayName: emailSenderName
    createRoleAssignments: createRoleAssignments
    tags: tags
  }
}

module sql 'modules/sql.bicep' = {
  name: 'sql'
  params: {
    location: location
    sqlServerName: names.sqlServer
    databaseName: names.database
    adminGroupName: adminGroupName
    adminGroupObjectId: adminGroupObjectId
    alertEmails: alertEmails
    actionGroupName: names.actionGroup
    freeAmountAlertName: names.freeAmountAlert
    createFreeAmountAlert: createFreeAmountAlert
    tags: tags
  }
}

module containerApps 'modules/container-apps.bicep' = {
  name: 'container-apps'
  params: {
    location: location
    logAnalyticsName: names.logAnalytics
    logDailyQuotaGb: logDailyQuotaGb
    environmentName: names.containerAppsEnvironment
    apiAppName: names.apiApp
    webAppName: names.webApp
    migratorJobName: names.migratorJob
    apiIdentityId: identities.outputs.apiIdentityId
    apiClientId: identities.outputs.apiClientId
    webIdentityId: identities.outputs.webIdentityId
    migratorIdentityId: identities.outputs.migratorIdentityId
    migratorClientId: identities.outputs.migratorClientId
    apiImage: apiImage
    webImage: webImage
    migratorImage: migratorImage
    useGitHubContainerRegistry: useGitHubContainerRegistry
    gitHubRegistryUsername: gitHubRegistryUsername
    // This output also makes the apps wait for the Key Vault role assignments they need to read the pull token.
    keyVaultUri: keyVault.outputs.keyVaultUri
    registryPullTokenSecretName: registryPullTokenSecretName
    aspNetCoreEnvironment: environmentName
    sqlServerFqdn: sql.outputs.sqlServerFqdn
    databaseName: sql.outputs.databaseName
    fileStorageBlobEndpoint: storage.outputs.blobEndpoint
    emailEndpoint: communication.outputs.endpoint
    emailFromAddress: communication.outputs.fromAddress
    emailSenderName: emailSenderName
    jwtSigningKeySecretExists: jwtSigningKeySecretExists
    jwtSigningKeySecretName: jwtSigningKeySecretName
    ingressNetwork: ingressNetwork
    dataProtectionKeyUri: wrapDataProtectionKeys ? keyVault.outputs.dataProtectionKeyUri : ''
    webHstsMaxAge: webHstsMaxAge
    tags: tags
  }
}

module budget 'modules/budget.bicep' = {
  name: 'budget'
  params: {
    budgetName: names.budget
    amount: budgetAmount
    startDate: budgetStartDate
    contactEmails: alertEmails
  }
}

// ---- Outputs (no secrets) ----

output resourceGroupName string = resourceGroup().name
output apiUrl string = containerApps.outputs.apiUrl
output apiAppName string = containerApps.outputs.apiAppName
output webUrl string = containerApps.outputs.webUrl
output webAppName string = containerApps.outputs.webAppName
output migratorJobName string = containerApps.outputs.migratorJobName
output fileStorageAccountName string = storage.outputs.storageAccountName
output communicationServiceName string = communication.outputs.communicationServiceName
output emailEndpoint string = communication.outputs.endpoint
output emailFromAddress string = communication.outputs.fromAddress
output keyVaultName string = keyVault.outputs.keyVaultName
output dataProtectionKeyUri string = keyVault.outputs.dataProtectionKeyUri
output sqlServerFqdn string = sql.outputs.sqlServerFqdn
output databaseName string = sql.outputs.databaseName
output apiIdentityName string = names.apiIdentity
output migratorIdentityName string = names.migratorIdentity
output deployIdentityName string = names.deployIdentity
output deployClientId string = identities.outputs.deployClientId
