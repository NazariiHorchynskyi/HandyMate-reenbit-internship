using Azure.Identity;

using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.DataProtection;

internal static class DataProtectionExtensions
{
    // The key ring that signs email confirmation tokens. It lives in the database, not on the container's disk, so a link
    // made before a restart, a scale to zero or by another instance still works. Where a Key Vault key is configured
    // (staging), every key is wrapped with it before it is stored, so a copy of the database cannot be used to forge links.
    public static IServiceCollection AddDataProtectionKeys(
        this IServiceCollection services,
        IConfiguration configuration,
        bool isBuildTimeDocumentGeneration)
    {
        var dataProtection = services.AddDataProtection()
            .SetApplicationName(DataProtectionSettings.ApplicationName);

        // The build-time openapi.json generation starts the host without a database and protects nothing; reading the
        // key ring there would only fail and log an error.
        if (isBuildTimeDocumentGeneration)
        {
            dataProtection.UseEphemeralDataProtectionProvider();
            return services;
        }

        dataProtection.PersistKeysToDbContext<AppDbContext>();

        var keyUri = configuration[$"{DataProtectionSettings.SectionName}:{nameof(DataProtectionSettings.KeyVaultKeyUri)}"];
        if (string.IsNullOrWhiteSpace(keyUri))
        {
            return services;
        }

        if (!Uri.TryCreate(keyUri, UriKind.Absolute, out var keyVaultKeyUri) || keyVaultKeyUri.Scheme != Uri.UriSchemeHttps)
        {
            throw new InvalidOperationException(
                $"{DataProtectionSettings.SectionName}__{nameof(DataProtectionSettings.KeyVaultKeyUri)} must be an https URI of a Key Vault key, for example https://kv-name.vault.azure.net/keys/data-protection.");
        }

        // The managed identity of the API (AZURE_CLIENT_ID) needs the role Key Vault Crypto User on the key.
        dataProtection.ProtectKeysWithAzureKeyVault(keyVaultKeyUri, new DefaultAzureCredential());

        return services;
    }
}