namespace ServiceProvider.Infrastructure.DataProtection;

/// <summary>Where the Data Protection key ring is kept safe: the settings under <c>DataProtection</c>.</summary>
public sealed class DataProtectionSettings
{
    public const string SectionName = "DataProtection";

    /// <summary>
    /// One name for every environment and instance: keys and protected data (the email confirmation tokens) are
    /// valid only for the application name that created them, so a different name per environment or per container
    /// would make links from one instance fail on another.
    /// </summary>
    public const string ApplicationName = "ServiceProvider";

    /// <summary>
    /// The Key Vault key that wraps (encrypts) every key of the ring before it is stored, as its versionless URI, for example
    /// <c>https://kv-name.vault.azure.net/keys/data-protection</c>. Empty (Docker Compose, tests): the keys are stored unwrapped.
    /// </summary>
    public string? KeyVaultKeyUri { get; set; }
}