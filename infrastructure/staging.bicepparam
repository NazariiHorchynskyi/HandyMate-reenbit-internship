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

// The images that run now (infrastructure/README.md). No default: a deployment without them would reset the apps to placeholders.
param apiImage = readEnvironmentVariable('SP_API_IMAGE')
param webImage = readEnvironmentVariable('SP_WEB_IMAGE')
param migratorImage = readEnvironmentVariable('SP_MIGRATOR_IMAGE')
// Owner of the pull token (Key Vault secret ghcr-pull-token), set locally so no account name is in git.
param useGitHubContainerRegistry = true
param gitHubRegistryUsername = readEnvironmentVariable('SP_GHCR_USERNAME')

param logDailyQuotaGb = '0.15'

// Sign-up (1.2): flip to true after the Key Vault secret jwt-signing-key exists and keep it true (infrastructure/README.md, step 4).
param jwtSigningKeySecretExists = true
// Container Apps platform network: the ingress reaches the API from 100.100.0.x (measured 2026-11-09, infrastructure/README.md, step 4).
param ingressNetwork = '100.100.0.0/16'
param emailSenderName = 'Service Provider'
// Links in emails (1.3-T8): the Data Protection keys are wrapped with the Key Vault key data-protection. true since the
// administrator assigned Key Vault Crypto User to the API identity (on the vault, 2026-11-11); do not set it back to false
// while wrapped keys exist (infrastructure/README.md, step 5).
param wrapDataProtectionKeys = true
