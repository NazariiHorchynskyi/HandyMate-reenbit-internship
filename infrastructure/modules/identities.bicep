// User-assigned managed identities: one each for the API, the web app and the migrator job.
// Separate identities let the database give the migrator schema rights and the API data rights only,
// and the web app can do nothing but pull its image.

@description('Region of the identities.')
param location string

@description('Name of the API identity.')
param apiIdentityName string

@description('Name of the web identity.')
param webIdentityName string

@description('Name of the migrator identity.')
param migratorIdentityName string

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

output apiIdentityId string = apiIdentity.id
output apiClientId string = apiIdentity.properties.clientId
output webIdentityId string = webIdentity.id
output migratorIdentityId string = migratorIdentity.id
output migratorClientId string = migratorIdentity.properties.clientId
