namespace ServiceProvider.Infrastructure.Auth;

/// <summary>JWT settings, bound from the "Jwt" configuration section.</summary>
/// <remarks>
/// The signing key is a secret: it comes only from configuration (Jwt__SigningKey from .env in Docker Compose,
/// user secrets for dotnet run, Azure Key Vault in Azure), never from code or committed appsettings files.
/// </remarks>
public sealed class JwtSettings
{
    public const string SectionName = "Jwt";

    /// <summary>HMAC-SHA256 needs a key of at least 256 bits.</summary>
    public const int MinSigningKeyBytes = 32;

    /// <summary>Decision D4. A constant, not a setting, so configuration cannot make it longer.</summary>
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromHours(1);

    public string Issuer { get; set; } = "service-provider-api";

    public string Audience { get; set; } = "service-provider-client";

    public string SigningKey { get; set; } = string.Empty;
}