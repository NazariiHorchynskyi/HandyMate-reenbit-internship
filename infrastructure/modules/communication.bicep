// Email for the API: Communication Services, an Email Communication Service and an Azure-managed domain (SPF and DKIM ready).
// The API identity signs in without a key. A custom domain is a later change (OQ-23).

@description('Name of the Communication Services resource.')
param communicationServiceName string

@description('Name of the Email Communication Service.')
param emailServiceName string

@description('Where ACS stores its data. Both resources must use the same value. Europe is the closest to Sweden Central.')
param dataLocation string = 'Europe'

@description('Name of the API identity (gets Communication and Email Service Owner on the Communication Services resource).')
param apiIdentityName string

@description('Display name of the sender shown to the recipient (the product name, a placeholder until OQ-23).')
param senderDisplayName string

@description('False skips the role assignment (deployer without permission to create it; an administrator assigns it, see infrastructure/README.md).')
param createRoleAssignments bool

@description('Tags for every resource.')
param tags object

// Built-in role. ACS has no narrower role that can send and no custom roles, so this one is assigned on this one resource only.
var communicationAndEmailServiceOwnerRoleId = '09976791-48a7-449e-bb21-39d1a415f350'

// The default sender username that Azure creates for a managed domain.
var senderUsername = 'DoNotReply'

resource apiIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: apiIdentityName
}

// ACS resources have no region of their own: location is always global, the data location says where data is kept.
resource emailService 'Microsoft.Communication/emailServices@2023-04-01' = {
  name: emailServiceName
  location: 'global'
  tags: tags
  properties: {
    dataLocation: dataLocation
  }
}

resource managedDomain 'Microsoft.Communication/emailServices/domains@2023-04-01' = {
  parent: emailService
  // The name of an Azure-managed domain is fixed.
  name: 'AzureManagedDomain'
  location: 'global'
  tags: tags
  properties: {
    domainManagement: 'AzureManaged'
    userEngagementTracking: 'Disabled'
  }
}

// Sets the name the recipient sees next to DoNotReply@<domain>.
resource sender 'Microsoft.Communication/emailServices/domains/senderUsernames@2023-04-01' = {
  parent: managedDomain
  name: toLower(senderUsername)
  properties: {
    username: senderUsername
    displayName: senderDisplayName
  }
}

resource communicationService 'Microsoft.Communication/communicationServices@2023-04-01' = {
  name: communicationServiceName
  location: 'global'
  tags: tags
  properties: {
    dataLocation: dataLocation
    linkedDomains: [
      managedDomain.id
    ]
  }
}

resource apiCanSend 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (createRoleAssignments) {
  name: guid(communicationService.id, apiIdentity.id, communicationAndEmailServiceOwnerRoleId)
  scope: communicationService
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', communicationAndEmailServiceOwnerRoleId)
    principalId: apiIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

output communicationServiceName string = communicationService.name
output endpoint string = 'https://${communicationService.properties.hostName}'
output fromAddress string = '${senderUsername}@${managedDomain.properties.mailFromSenderDomain}'
