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

    /// <summary>
    /// Allowed clock difference when a token is validated. Smaller than the 5-minute default, so an expired token
    /// stops working soon after its "exp"; the client refreshes on 401 anyway.
    /// </summary>
    public static readonly TimeSpan ClockSkew = TimeSpan.FromSeconds(30);

    public string Issuer { get; set; } = "service-provider-api";

    public string Audience { get; set; } = "service-provider-client";

    public string SigningKey { get; set; } = string.Empty;
}