using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Infrastructure.Tests.Auth;

public sealed class JwtTokenServiceTests
{
    // Milliseconds on purpose: JWT times are whole seconds.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 3, 14, 30, 15, 500, TimeSpan.Zero);
    private static readonly DateTimeOffset UtcNowSeconds = new(2026, 11, 3, 14, 30, 15, TimeSpan.Zero);
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid SessionId = Guid.NewGuid();

    private static readonly JwtSettings Settings = new() { SigningKey = InfrastructureServices.TestSigningKey };

    [Fact]
    public void IssueAccessToken_ExpiresOneHourAfterNow()
    {
        var accessToken = CreateService().IssueAccessToken(UserId, ProviderId, SessionId);
        var jwt = new JsonWebToken(accessToken.Token);

        Assert.Equal(UtcNowSeconds.AddHours(1), accessToken.ExpiresAt);
        Assert.Equal(UtcNowSeconds.UtcDateTime, jwt.IssuedAt);
        Assert.Equal(accessToken.ExpiresAt.UtcDateTime, jwt.ValidTo);
    }

    [Fact]
    public void IssueAccessToken_ContainsUserProviderSessionIssuerAndAudience()
    {
        var jwt = new JsonWebToken(CreateService().IssueAccessToken(UserId, ProviderId, SessionId).Token);

        Assert.Equal(UserId.ToString(), jwt.Subject);
        Assert.Equal(ProviderId.ToString(), jwt.GetClaim(JwtTokenService.ProviderIdClaim).Value);
        Assert.Equal(SessionId.ToString(), jwt.GetClaim(JwtRegisteredClaimNames.Sid).Value);
        Assert.Equal(Settings.Issuer, jwt.Issuer);
        Assert.Equal(Settings.Audience, Assert.Single(jwt.Audiences));
        Assert.False(string.IsNullOrEmpty(jwt.Id));
        Assert.Equal(SecurityAlgorithms.HmacSha256, jwt.Alg);
    }

    [Fact]
    public void IssueAccessToken_GivesEachTokenANewId()
    {
        var service = CreateService();

        var first = new JsonWebToken(service.IssueAccessToken(UserId, ProviderId, SessionId).Token);
        var second = new JsonWebToken(service.IssueAccessToken(UserId, ProviderId, SessionId).Token);

        Assert.NotEqual(first.Id, second.Id);
    }

    [Fact]
    public async Task IssueAccessToken_SignatureIsValid_WithConfiguredKey()
    {
        var token = CreateService().IssueAccessToken(UserId, ProviderId, SessionId).Token;

        var result = await ValidateAsync(token, Settings.SigningKey);

        Assert.True(result.IsValid, result.Exception?.Message);
    }

    [Fact]
    public async Task IssueAccessToken_SignatureIsInvalid_WithAnotherKey()
    {
        var token = CreateService().IssueAccessToken(UserId, ProviderId, SessionId).Token;

        var result = await ValidateAsync(token, "another-key-another-key-another-key-0000");

        Assert.False(result.IsValid);
        Assert.IsType<SecurityTokenSignatureKeyNotFoundException>(result.Exception);
    }

    private static JwtTokenService CreateService() =>
        new(Options.Create(Settings), new FixedTimeProvider(UtcNow));

    private static Task<TokenValidationResult> ValidateAsync(string token, string signingKey) =>
        new JsonWebTokenHandler().ValidateTokenAsync(token, new TokenValidationParameters
        {
            ValidIssuer = Settings.Issuer,
            ValidAudience = Settings.Audience,
            IssuerSigningKey = JwtTokenService.CreateSigningKey(new JwtSettings { SigningKey = signingKey }),
            // The fixed "now" is not the real time; lifetime is checked in IssueAccessToken_ExpiresOneHourAfterNow.
            ValidateLifetime = false,
        });
}