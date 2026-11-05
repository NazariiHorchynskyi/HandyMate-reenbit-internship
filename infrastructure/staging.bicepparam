// Staging values. No secrets: the database uses managed identities, and the registry pull token lives in Key Vault.
// The admin group and the alert emails come from environment variables (see infrastructure/README.md).
using 'main.bicep'

param location = 'swedencentral'
param environmentName = 'Staging'

param adminGroupName = readEnvironmentVariable('SP_ADMIN_GROUP_NAME', '')
param adminGroupObjectId = readEnvironmentVariable('SP_ADMIN_GROUP_OBJECT_ID', '')
// Comma-separated list, for example "a@reenbit.com, b@reenbit.com". Spaces and empty entries are ignored.
param alertEmails = filter(map(split(readEnvironmentVariable('SP_ALERT_EMAILS', ''), ','), email => trim(email)), email => !empty(email))

param budgetAmount = 5
param budgetStartDate = '2026-11-01'

// Public placeholders until CI pushes the first images (1.1-T8). The ASP.NET sample listens on 8080,
// like the API and the nginx web image, so the ingress probes pass.
param apiImage = 'mcr.microsoft.com/dotnet/samples:aspnetapp'
param webImage = 'mcr.microsoft.com/dotnet/samples:aspnetapp'
param migratorImage = 'mcr.microsoft.com/dotnet/samples:dotnetapp'
param useGitHubContainerRegistry = false
param gitHubRegistryUsername = ''

param logDailyQuotaGb = '0.15'
