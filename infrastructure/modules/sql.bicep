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

@description('Emails that receive the "free amount remaining" alert.')
param alertEmails string[]

@description('Name of the action group for alerts.')
param actionGroupName string

@description('Name of the "free amount remaining" metric alert.')
param freeAmountAlertName string

@description('False skips the alert. A new database offers the free amount metrics only some time after it is created, and until then Azure rejects the alert.')
param createFreeAmountAlert bool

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
  sku: {
    name: 'GP_S_Gen5_2'
    tier: 'GeneralPurpose'
    family: 'Gen5'
    capacity: 2
  }
  properties: {
    // Free tier: 100,000 vCore seconds, 32 GB data and 32 GB backup storage per month.
    useFreeLimit: true
    // At the monthly limit the database pauses until the 1st of next month instead of billing.
    // Changing this to BillOverUsage can't be undone, so it is not a parameter.
    freeLimitExhaustionBehavior: 'AutoPause'
    minCapacity: json('0.5')
    maxSizeBytes: 34359738368
    collation: 'SQL_Latin1_General_CP1_CI_AS'
    requestedBackupStorageRedundancy: 'Local'
    zoneRedundant: false
    // The free tier pauses after a fixed 15 minutes without activity; autoPauseDelay isn't set.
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

// Emails the team when less than 10% (10,000 vCore seconds) of the monthly free amount is left.
resource freeAmountAlert 'Microsoft.Insights/metricAlerts@2018-03-01' = if (createFreeAmountAlert) {
  name: freeAmountAlertName
  location: 'global'
  tags: tags
  properties: {
    description: 'Less than 10% of the monthly free vCore seconds is left. At 0 the database pauses until the 1st of next month.'
    severity: 2
    enabled: true
    scopes: [
      database.id
    ]
    evaluationFrequency: 'PT1H'
    windowSize: 'PT1H'
    autoMitigate: true
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          criterionType: 'StaticThresholdCriterion'
          name: 'FreeAmountRemaining'
          metricNamespace: 'Microsoft.Sql/servers/databases'
          metricName: 'free_amount_remaining'
          operator: 'LessThan'
          threshold: 10000
          timeAggregation: 'Minimum'
        }
      ]
    }
    actions: [
      {
        actionGroupId: actionGroup.id
      }
    ]
  }
}

output sqlServerName string = sqlServer.name
output sqlServerFqdn string = sqlServer.properties.fullyQualifiedDomainName
output databaseName string = database.name
