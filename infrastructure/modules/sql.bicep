@description('Region of the server and database.')
param location string

@description('Globally unique logical server name.')
param sqlServerName string

@description('Database name.')
param databaseName string

@description('Display name of the Microsoft Entra group that administers the server.')
param adminGroupName string

@description('Object ID of that group.')
param adminGroupObjectId string

@description('Emails that receive the notifications of the action group.')
param alertEmails string[]

@description('Name of the action group for alerts.')
param actionGroupName string

@description('Tags for every resource.')
param tags object

resource sqlServer 'Microsoft.Sql/servers@2023-08-01' = {
  name: sqlServerName
  location: location
  tags: tags
  properties: {
    version: '12.0'
    minimalTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'
    administrators: {
      administratorType: 'ActiveDirectory'
      azureADOnlyAuthentication: true
      principalType: 'Group'
      login: adminGroupName
      sid: adminGroupObjectId
      tenantId: tenant().tenantId
    }
  }
}

// "Allow Azure services": Consumption Container Apps have no fixed outbound IP.
resource allowAzureServices 'Microsoft.Sql/servers/firewallRules@2023-08-01' = {
  parent: sqlServer
  name: 'AllowAllWindowsAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

resource database 'Microsoft.Sql/servers/databases@2023-08-01' = {
  parent: sqlServer
  name: databaseName
  location: location
  tags: tags
  // Basic (5 DTU): about $5 a month, always online, no pause and no cold start. 5 DTU is slow, so migrations can take longer.
  sku: {
    name: 'Basic'
    tier: 'Basic'
    capacity: 5
  }
  properties: {
    // Basic holds at most 2 GB. A bigger database can't move to it.
    maxSizeBytes: 2147483648
    collation: 'SQL_Latin1_General_CP1_CI_AS'
    requestedBackupStorageRedundancy: 'Local'
    zoneRedundant: false
  }
}

resource actionGroup 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: actionGroupName
  location: 'global'
  tags: tags
  properties: {
    groupShortName: 'svcprov'
    enabled: true
    // One receiver per address; receiver names must be unique in the action group.
    emailReceivers: [
      for (email, i) in alertEmails: {
        name: 'email-${i}'
        emailAddress: email
        useCommonAlertSchema: true
      }
    ]
  }
}

output sqlServerName string = sqlServer.name
output sqlServerFqdn string = sqlServer.properties.fullyQualifiedDomainName
output databaseName string = database.name
