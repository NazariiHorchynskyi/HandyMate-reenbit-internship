// User-assigned managed identities: one each for the API, the web app and the migrator job, and one for deployments.
// Separate identities let the database give the migrator schema rights and the API data rights only,
// and the web app can do nothing but pull its image. The deployment identity is for GitHub Actions: it trusts
// jobs of one repository that run on one branch, so no secret is stored in GitHub.

@description('Region of the identities.')
param location string

@description('Name of the API identity.')
param apiIdentityName string

@description('Name of the web identity.')
param webIdentityName string

@description('Name of the migrator identity.')
param migratorIdentityName string

@description('Name of the deployment identity (GitHub Actions signs in as this identity).')
param deployIdentityName string

@description('Repository part of the OIDC subject (owner/name, or owner@id/name@id when the organization uses immutable subject claims). Case-sensitive.')
param gitHubRepository string

@description('Branch whose workflow runs may sign in as the deployment identity. The subject is case-sensitive.')
param gitHubBranch string

@description('Tags for every resource.')
param tags object

resource apiIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: apiIdentityName
  location: location
  tags: tags
}

resource webIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: webIdentityName
  location: location
  tags: tags
}

resource migratorIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: migratorIdentityName
  location: location
  tags: tags
}

resource deployIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: deployIdentityName
  location: location
  tags: tags
}

// Roles for this identity (Container Apps Contributor, Container Apps Jobs Contributor) are not assigned here:
// an administrator assigns them (infrastructure/README.md).
resource gitHubCredential 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: deployIdentity
  name: 'github-${replace(gitHubBranch, '/', '-')}'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:${gitHubRepository}:ref:refs/heads/${gitHubBranch}'
    audiences: [
      'api://AzureADTokenExchange'
    ]
  }
}

output apiIdentityId string = apiIdentity.id
output apiClientId string = apiIdentity.properties.clientId
output webIdentityId string = webIdentity.id
output migratorIdentityId string = migratorIdentity.id
output migratorClientId string = migratorIdentity.properties.clientId
output deployClientId string = deployIdentity.properties.clientId
