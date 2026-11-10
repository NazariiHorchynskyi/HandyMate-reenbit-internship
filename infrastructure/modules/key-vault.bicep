// Key Vault (Standard) with Azure RBAC authorization.
// The developer group manages secrets through Key Vault Secrets Officer, which the company assigns on the resource group.
// At first it holds only the GitHub Container Registry pull token; the database needs no password.

@description('Region of the vault.')
param location string

@description('Globally unique vault name (3-24 characters).')
@maxLength(24)
param keyVaultName string

@description('Name of the API identity (gets Key Vault Secrets User on the whole vault).')
param apiIdentityName string

@description('Names of the identities that only pull images (migrator, web): Key Vault Secrets User on the pull-token secret only.')
param pullOnlyIdentityNames string[]

@description('Name of the secret that holds the read-only GitHub Container Registry token.')
param registryPullTokenSecretName string

@description('True when the pull-token secret exists. Its role assignment can only be created after an admin sets the secret.')
param registryPullTokenSecretExists bool

@description('False skips the role assignments (deployer without permission to create them).')
param createRoleAssignments bool

@description('Name of the RSA key that wraps the Data Protection keys of the API (email confirmation links).')
param dataProtectionKeyName string

@description('Tags for every resource.')
param tags object

// Built-in role definition IDs.
var keyVaultSecretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'

resource apiIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: apiIdentityName
}

resource pullOnlyIdentities 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = [
  for name in pullOnlyIdentityNames: {
    name: name
  }
]

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: keyVaultName
  location: location
  tags: tags
  properties: {
    tenantId: tenant().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    // Soft delete stays on; purge protection is left off so the staging vault can be deleted and recreated.
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    // Consumption Container Apps have no fixed outbound IP, so the vault stays reachable from the internet (TLS + Entra ID).
    publicNetworkAccess: 'Enabled'
    networkAcls: {
      defaultAction: 'Allow'
      bypass: 'AzureServices'
    }
  }
}

// The key that wraps the API's Data Protection keys before they are stored in the database (design note 1.3-T8). Only
// wrapKey and unwrapKey, and not exportable: nothing can read it out, the API sends keys to Key Vault to be wrapped.
// Creating a key is a management-plane action that the developer group may do. An existing key with this name is
// returned as it is (no new version) only if every parameter below matches it exactly, tags included; otherwise the
// deployment fails with KeyCreationParametersDidNotMatchExistingKey (infrastructure/README.md). The API identity needs the role Key Vault Crypto User on it: an administrator assigns it once.
resource dataProtectionKey 'Microsoft.KeyVault/vaults/keys@2023-07-01' = {
  parent: keyVault
  name: dataProtectionKeyName
  // No tags: the key was first created by hand without any, and Key Vault refuses to "create" an existing key with
  // different parameters (KeyCreationParametersDidNotMatchExistingKey), tags included.
  properties: {
    kty: 'RSA'
    keySize: 2048
    keyOps: [
      'wrapKey'
      'unwrapKey'
    ]
    attributes: {
      enabled: true
      exportable: false
    }
  }
}

resource registryPullTokenSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' existing = if (registryPullTokenSecretExists) {
  parent: keyVault
  name: registryPullTokenSecretName
}

resource apiSecretsUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (createRoleAssignments) {
  name: guid(keyVault.id, apiIdentity.id, keyVaultSecretsUserRoleId)
  scope: keyVault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', keyVaultSecretsUserRoleId)
    principalId: apiIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource pullTokenSecretsUsers 'Microsoft.Authorization/roleAssignments@2022-04-01' = [
  for (name, i) in pullOnlyIdentityNames: if (createRoleAssignments && registryPullTokenSecretExists) {
    name: guid(keyVault.id, registryPullTokenSecretName, pullOnlyIdentities[i].id, keyVaultSecretsUserRoleId)
    scope: registryPullTokenSecret
    properties: {
      roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', keyVaultSecretsUserRoleId)
      principalId: pullOnlyIdentities[i].properties.principalId
      principalType: 'ServicePrincipal'
    }
  }
]

output keyVaultName string = keyVault.name
output keyVaultUri string = keyVault.properties.vaultUri

@description('Versionless URI of the Data Protection key: a new version is used without a deployment.')
output dataProtectionKeyUri string = dataProtectionKey.properties.keyUri
