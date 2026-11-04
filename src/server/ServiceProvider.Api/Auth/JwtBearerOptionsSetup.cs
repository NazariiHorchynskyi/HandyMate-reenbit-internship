using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Api.Auth;

/// <summary>
/// Validates incoming access tokens with the same settings and key that <see cref="JwtTokenService"/> signs them with.
/// </summary>
/// <remarks>
/// Read when the first request is authenticated, not at startup, so it sees the final configuration.
/// In the Api, not in Infrastructure: JwtBearer needs the ASP.NET Core framework, and the migration bundle built
/// from Infrastructure runs on the plain .NET runtime image.
/// </remarks>
internal sealed class JwtBearerOptionsSetup(IOptions<JwtSettings> jwtOptions) : IConfigureNamedOptions<JwtBearerOptions>
{
    public void Configure(string? name, JwtBearerOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        if (name != JwtBearerDefaults.AuthenticationScheme)
        {
            return;
        }

        var settings = jwtOptions.Value;

        // Keep the JWT claim names as issued ("sub", "provider_id"), instead of mapping them to long .NET claim types.
        options.MapInboundClaims = false;

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = settings.Issuer,
            ValidAudience = settings.Audience,
            IssuerSigningKey = JwtTokenService.CreateSigningKey(settings),
            // Only the algorithm we sign with: a token with "alg": "none" or another algorithm is rejected.
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            RequireExpirationTime = true,
            RequireSignedTokens = true,
            ClockSkew = JwtSettings.ClockSkew,
            NameClaimType = "sub",
        };
    }

    public void Configure(JwtBearerOptions options) => Configure(Options.DefaultName, options);
}