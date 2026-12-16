using System.Text;

using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Auth;

/// <summary>Issues HMAC-SHA256 signed JWT access tokens.</summary>
public sealed class JwtTokenService(IOptions<JwtSettings> options, TimeProvider timeProvider) : ITokenService
{
    /// <summary>Claim with the Provider id: every Provider-scoped query will filter by it (NFR8).</summary>
    public const string ProviderIdClaim = "provider_id";

    // Thread-safe and stateless, so one instance is shared.
    private static readonly JsonWebTokenHandler TokenHandler = new();

    public AccessToken IssueAccessToken(Guid userId, Guid providerId, Guid sessionId)
    {
        var settings = options.Value;

        // JWT times are whole seconds; dropping the milliseconds keeps ExpiresAt equal to the token's "exp".
        var now = DateTimeOffset.FromUnixTimeSeconds(timeProvider.GetUtcNow().ToUnixTimeSeconds());
        var expiresAt = now + JwtSettings.AccessTokenLifetime;

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = settings.Issuer,
            Audience = settings.Audience,
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = expiresAt.UtcDateTime,
            // No email or other personal data: tokens end up in logs and browser storage.
            Claims = new Dictionary<string, object>
            {
                [JwtRegisteredClaimNames.Sub] = userId.ToString(),
                [ProviderIdClaim] = providerId.ToString(),
                [JwtRegisteredClaimNames.Sid] = sessionId.ToString(),
                [JwtRegisteredClaimNames.Jti] = Guid.NewGuid().ToString(),
            },
            SigningCredentials = new SigningCredentials(CreateSigningKey(settings), SecurityAlgorithms.HmacSha256),
        };

        return new AccessToken(TokenHandler.CreateToken(descriptor), expiresAt);
    }

    /// <summary>The key used to sign tokens; the Api's JwtBearerOptionsSetup uses the same key to validate them.</summary>
    public static SymmetricSecurityKey CreateSigningKey(JwtSettings settings)
    {
        ArgumentNullException.ThrowIfNull(settings);

        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(settings.SigningKey));
    }
}