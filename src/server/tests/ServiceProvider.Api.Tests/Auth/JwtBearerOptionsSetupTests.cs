using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Api.Tests.Auth;

public sealed class JwtBearerOptionsSetupTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid ProviderId = Guid.NewGuid();

    private static readonly JwtSettings Settings = new() { SigningKey = ApiFactory.TestSigningKey };

    [Fact]
    public async Task Token_issued_now_is_valid_and_keeps_its_claim_names()
    {
        var token = Issue(DateTimeOffset.UtcNow);

        var result = await ValidateAsync(token);

        Assert.True(result.IsValid, result.Exception?.Message);
        Assert.Equal(UserId.ToString(), result.ClaimsIdentity.Name);
        Assert.Equal(ProviderId.ToString(), result.ClaimsIdentity.FindFirst(JwtTokenService.ProviderIdClaim)?.Value);
    }

    [Fact]
    public async Task Expired_token_is_rejected()
    {
        // Expired one minute ago: more than the 30-second clock skew.
        var token = Issue(DateTimeOffset.UtcNow - JwtSettings.AccessTokenLifetime - TimeSpan.FromMinutes(1));

        var result = await ValidateAsync(token);

        Assert.False(result.IsValid);
        Assert.IsType<SecurityTokenExpiredException>(result.Exception);
    }

    [Fact]
    public async Task Token_signed_with_another_key_is_rejected()
    {
        var otherSettings = new JwtSettings { SigningKey = "another-key-another-key-another-key-0000" };
        var token = Issue(DateTimeOffset.UtcNow, otherSettings);

        var result = await ValidateAsync(token);

        Assert.False(result.IsValid);
    }

    [Theory]
    [InlineData("other-issuer", null)]
    [InlineData(null, "other-audience")]
    public async Task Token_for_another_issuer_or_audience_is_rejected(string? issuer, string? audience)
    {
        var otherSettings = new JwtSettings
        {
            SigningKey = Settings.SigningKey,
            Issuer = issuer ?? Settings.Issuer,
            Audience = audience ?? Settings.Audience,
        };
        var token = Issue(DateTimeOffset.UtcNow, otherSettings);

        var result = await ValidateAsync(token);

        Assert.False(result.IsValid);
    }

    [Fact]
    public async Task Unsigned_token_is_rejected()
    {
        // "alg": "none": the classic attack of removing the signature.
        var header = Base64UrlEncoder.Encode("""{"alg":"none","typ":"JWT"}""");
        var expires = DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeSeconds();
        var payload = Base64UrlEncoder.Encode(
            $$"""{"sub":"{{UserId}}","iss":"{{Settings.Issuer}}","aud":"{{Settings.Audience}}","exp":{{expires}}}""");

        var result = await ValidateAsync($"{header}.{payload}.");

        Assert.False(result.IsValid);
    }

    [Fact]
    public void Clock_skew_is_30_seconds_and_claims_are_not_mapped()
    {
        var options = Configure();

        Assert.Equal(TimeSpan.FromSeconds(30), options.TokenValidationParameters.ClockSkew);
        Assert.False(options.MapInboundClaims);
        Assert.Equal([SecurityAlgorithms.HmacSha256], options.TokenValidationParameters.ValidAlgorithms);
    }

    [Fact]
    public void Other_schemes_are_not_changed()
    {
        var options = new JwtBearerOptions();
        var before = options.TokenValidationParameters;

        new JwtBearerOptionsSetup(Options.Create(Settings)).Configure("Other", options);

        Assert.Same(before, options.TokenValidationParameters);
    }

    [Fact]
    public void AddPresentation_registers_the_setup()
    {
        using var factory = ApiFactory.Shared();

        var setups = factory.Services.GetServices<IConfigureOptions<JwtBearerOptions>>();

        Assert.Contains(setups, setup => setup is JwtBearerOptionsSetup);
    }

    private static JwtBearerOptions Configure()
    {
        var options = new JwtBearerOptions();
        new JwtBearerOptionsSetup(Options.Create(Settings)).Configure(JwtBearerDefaults.AuthenticationScheme, options);
        return options;
    }

    private static string Issue(DateTimeOffset now, JwtSettings? settings = null) =>
        new JwtTokenService(Options.Create(settings ?? Settings), new FixedTimeProvider(now))
            .IssueAccessToken(UserId, ProviderId, Guid.NewGuid())
            .Token;

    private static Task<TokenValidationResult> ValidateAsync(string token) =>
        new JsonWebTokenHandler { MapInboundClaims = false }.ValidateTokenAsync(token, Configure().TokenValidationParameters);
}