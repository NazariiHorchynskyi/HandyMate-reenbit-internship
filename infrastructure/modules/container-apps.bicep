// Log Analytics, the Container Apps environment (Consumption), the API and web Container Apps and the migrator job.
// They run the images built from the server Dockerfile (targets api and migrator) and the client Dockerfile (target web).

@description('Region of every resource in this module.')
param location string

@description('Log Analytics workspace name.')
param logAnalyticsName string

@description('Daily ingestion cap in GB, as a string because Bicep has no decimal type (for example "0.15").')
param logDailyQuotaGb string

@description('Container Apps environment name.')
param environmentName string

@description('API Container App name.')
param apiAppName string

@description('Web (Angular) Container App name.')
param webAppName string

@description('Migrator Container Apps Job name.')
param migratorJobName string

@description('Resource ID of the API identity.')
param apiIdentityId string

@description('Client ID of the API identity.')
param apiClientId string

@description('Resource ID of the web identity (used only to pull the image).')
param webIdentityId string

@description('Resource ID of the migrator identity.')
param migratorIdentityId string

@description('Client ID of the migrator identity.')
param migratorClientId string

@description('API image, for example ghcr.io/reenbit/camp-2026-mmartsinko/api:<tag>.')
param apiImage string

@description('Web image, for example ghcr.io/reenbit/camp-2026-mmartsinko/web:<tag>.')
param webImage string

@description('Migrator image, for example ghcr.io/reenbit/camp-2026-mmartsinko/migrator:<tag>.')
param migratorImage string

@description('True when the images come from the private GitHub Container Registry and need the pull token.')
param useGitHubContainerRegistry bool

@description('GitHub user that owns the read-only pull token (a service account).')
param gitHubRegistryUsername string

@description('Key Vault URI (https://<vault>.vault.azure.net/).')
param keyVaultUri string

@description('Name of the Key Vault secret with the pull token.')
param registryPullTokenSecretName string

@description('ASP.NET Core environment name.')
param aspNetCoreEnvironment string

@description('Fully qualified domain name of the Azure SQL server.')
param sqlServerFqdn string

@description('Database name.')
param databaseName string

@description('Blob endpoint of the file storage account (https://<account>.blob.core.windows.net/).')
param fileStorageBlobEndpoint string

@description('Endpoint of the Azure Communication Services resource (https://<name>.<region>.communication.azure.com). The API signs in with its identity.')
param emailEndpoint string

@description('Sender address (DoNotReply@<managed domain>).')
param emailFromAddress string

@description('Sender name shown to the recipient.')
param emailSenderName string

@description('True when the Key Vault secret with the JWT signing key exists. The API gets Jwt__SigningKey only then.')
param jwtSigningKeySecretExists bool

@description('Name of the Key Vault secret with the JWT signing key.')
param jwtSigningKeySecretName string

@description('Network of the ingress (CIDR) that the API trusts for X-Forwarded-For. Empty: the setting is not added.')
param ingressNetwork string

@description('Versionless URI of the Key Vault key that wraps the API Data Protection keys. Empty: the API setting is not added and the keys are stored unwrapped.')
param dataProtectionKeyUri string

@description('Seconds for the Strict-Transport-Security header of the web app.')
param webHstsMaxAge int

@description('Tags for every resource.')
param tags object

var registrySecretName = 'ghcr-pull-token'

// Versionless Key Vault secret URL: Container Apps picks up a rotated token without a redeployment.
var registryPullTokenUrl = '${keyVaultUri}secrets/${registryPullTokenSecretName}'

// Versionless Key Vault secret URL: a new version of the signing key is used after the next revision starts.
var jwtSigningKeySecretUrl = '${keyVaultUri}secrets/${jwtSigningKeySecretName}'
var jwtSecretRefName = 'jwt-signing-key'

// Read from Key Vault with the API identity. A person creates the signing key; Bicep never sees its value.
var apiSecrets = concat(
  useGitHubContainerRegistry
    ? [
        {
          name: registrySecretName
          keyVaultUrl: registryPullTokenUrl
          identity: apiIdentityId
        }
      ]
    : [],
  jwtSigningKeySecretExists
    ? [
        {
          name: jwtSecretRefName
          keyVaultUrl: jwtSigningKeySecretUrl
          identity: apiIdentityId
        }
      ]
    : []
)

var apiEnv = concat(
  [
    {
      name: 'ASPNETCORE_ENVIRONMENT'
      value: aspNetCoreEnvironment
    }
    {
      name: 'Cors__AllowedOrigins__0'
      value: webUrl
    }
    {
      // Where the links in emails point to (the web app). The API validates it on start.
      name: 'Client__BaseUrl'
      value: webUrl
    }
    {
      name: 'ConnectionStrings__Default'
      value: '${sqlConnectionPrefix};User Id=${apiClientId}'
    }
    {
      name: 'AZURE_CLIENT_ID'
      value: apiClientId
    }
    {
      // The API signs in with its identity (AZURE_CLIENT_ID); no account key or connection string.
      name: 'Storage__BlobEndpoint'
      value: fileStorageBlobEndpoint
    }
    {
      name: 'Email__Provider'
      value: 'AzureCommunicationServices'
    }
    {
      name: 'Email__AcsEndpoint'
      value: emailEndpoint
    }
    {
      name: 'Email__FromAddress'
      value: emailFromAddress
    }
    {
      name: 'Email__SenderName'
      value: emailSenderName
    }
  ],
  jwtSigningKeySecretExists
    ? [
        {
          name: 'Jwt__SigningKey'
          secretRef: jwtSecretRefName
        }
      ]
    : [],
  empty(ingressNetwork)
    ? []
    : [
        {
          // The only sender whose X-Forwarded-For the API trusts.
          name: 'ForwardedHeaders__KnownNetworks__0'
          value: ingressNetwork
        }
      ],
  empty(dataProtectionKeyUri)
    ? []
    : [
        {
          // Wraps every key of the Data Protection key ring (email confirmation links) before it is stored in the database.
          // Needs the role Key Vault Crypto User for the API identity on the key; without it sending and confirming links
          // fails with 500 (sign-in is unaffected).
          name: 'DataProtection__KeyVaultKeyUri'
          value: dataProtectionKeyUri
        }
      ]
)

var registries = [
  {
    server: 'ghcr.io'
    username: gitHubRegistryUsername
    passwordSecretRef: registrySecretName
  }
]

// Passwordless: Microsoft.Data.SqlClient signs in with the user-assigned identity named by User Id.
var sqlConnectionPrefix = 'Server=tcp:${sqlServerFqdn},1433;Database=${databaseName};Encrypt=True;Authentication=Active Directory Managed Identity'

// Both URLs are known before the apps exist (<app name>.<environment default domain>), so the web app can get
// the API URL and the API can allow the web origin without a dependency cycle.
var apiUrl = 'https://${apiAppName}.${environment.properties.defaultDomain}'
var webUrl = 'https://${webAppName}.${environment.properties.defaultDomain}'

// The storage endpoint ends with "/" (https://<account>.blob.core.windows.net/); the web app wants the bare origin.
// "https:", "" and the host, joined again: the origin with or without a trailing "/".
var fileStorageBlobOrigin = join(take(split(fileStorageBlobEndpoint, '/'), 3), '/')

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: logAnalyticsName
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
    workspaceCapping: {
      dailyQuotaGb: json(logDailyQuotaGb)
    }
  }
}

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: environmentName
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
    zoneRedundant: false
  }
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: apiAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${apiIdentityId}': {}
    }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
        // HTTP is redirected to HTTPS; TLS uses the managed certificate of the default domain.
        allowInsecure: false
      }
      // Container Apps secrets that point to Key Vault, read with the app's own identity (see apiSecrets).
      secrets: apiSecrets
      registries: useGitHubContainerRegistry ? registries : []
    }
    template: {
      containers: [
        {
          name: 'api'
          image: apiImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: apiEnv
        }
      ]
      // Scale to zero: one always-on replica would use far more than the monthly free grant.
      // One replica also carries the live updates (Story 6.7): the SignalR hubs keep their groups in memory, so more replicas
      // need Azure SignalR Service or a Redis backplane, and the in-memory count of Customer hub connections per IP must move with it.
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: webAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${webIdentityId}': {}
    }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        // nginx-unprivileged listens on 8080.
        targetPort: 8080
        transport: 'auto'
        allowInsecure: false
      }
      secrets: useGitHubContainerRegistry
        ? [
            {
              name: registrySecretName
              keyVaultUrl: registryPullTokenUrl
              identity: webIdentityId
            }
          ]
        : []
      registries: useGitHubContainerRegistry ? registries : []
    }
    template: {
      containers: [
        {
          name: 'web'
          image: webImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            {
              // Served to the Angular app as runtime configuration, so one image works in every environment.
              name: 'API_URL'
              value: apiUrl
            }
            {
              // Allowed in the Content-Security-Policy img-src and connect-src (why: see src/client/nginx/default.conf.template): the Company logo is an <img> with a read link on this host.
              // The nginx template also lists blob: there, on purpose: the Company profile shows a chosen, not yet saved logo from a browser object URL.
              // The endpoint ends with "/"; the nginx check wants a bare origin.
              name: 'BLOB_ORIGIN'
              value: fileStorageBlobOrigin
            }
            {
              name: 'HSTS_MAX_AGE'
              value: string(webHstsMaxAge)
            }
          ]
        }
      ]
      // The live updates (Story 6.7) live in the API, not here, but the API's maxReplicas above stays 1 until the hubs have Azure
      // SignalR Service or a Redis backplane, and the in-memory count of Customer hub connections per IP moves with it.
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

resource migrator 'Microsoft.App/jobs@2024-03-01' = {
  name: migratorJobName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${migratorIdentityId}': {}
    }
  }
  properties: {
    environmentId: environment.id
    configuration: {
      // Started by CI (1.1-T8) or by hand: az containerapp job start.
      triggerType: 'Manual'
      manualTriggerConfig: {
        parallelism: 1
        replicaCompletionCount: 1
      }
      replicaTimeout: 600
      // A failed migration is not retried automatically; CI stops and the API isn't updated.
      replicaRetryLimit: 0
      // Container Apps secret that points to Key Vault, read with the app's own identity.
      secrets: useGitHubContainerRegistry
        ? [
            {
              name: registrySecretName
              keyVaultUrl: registryPullTokenUrl
              identity: migratorIdentityId
            }
          ]
        : []
      registries: useGitHubContainerRegistry ? registries : []
    }
    template: {
      containers: [
        {
          name: 'migrator'
          image: migratorImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            {
              name: 'ConnectionStrings__Default'
              value: '${sqlConnectionPrefix};User Id=${migratorClientId}'
            }
            {
              name: 'AZURE_CLIENT_ID'
              value: migratorClientId
            }
          ]
        }
      ]
    }
  }
}

output apiAppName string = api.name
output apiUrl string = 'https://${api.properties.configuration.ingress.fqdn}'
output webAppName string = web.name
output webUrl string = 'https://${web.properties.configuration.ingress.fqdn}'
output migratorJobName string = migrator.name
output environmentName string = environment.name
