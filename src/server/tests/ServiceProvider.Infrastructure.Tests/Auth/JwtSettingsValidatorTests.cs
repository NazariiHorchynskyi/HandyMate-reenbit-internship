using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Auth;
using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Infrastructure.Tests.Auth;

public sealed class JwtSettingsValidatorTests
{
    private readonly JwtSettingsValidator _validator = new();

    [Fact]
    public void Validate_WithKeyOf32Bytes_Succeeds()
    {
        var result = _validator.Validate(null, new JwtSettings { SigningKey = new string('k', 32) });

        Assert.True(result.Succeeded);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Validate_WithoutKey_Fails(string signingKey)
    {
        var result = _validator.Validate(null, new JwtSettings { SigningKey = signingKey });

        Assert.True(result.Failed);
        Assert.Contains("Jwt:SigningKey is not configured", result.FailureMessage, StringComparison.Ordinal);
    }

    [Fact]
    public void Validate_WithKeyOf31Bytes_Fails()
    {
        var result = _validator.Validate(null, new JwtSettings { SigningKey = new string('k', 31) });

        Assert.True(result.Failed);
    }

    [Fact]
    public void Validate_WithoutIssuerOrAudience_Fails()
    {
        var settings = new JwtSettings { SigningKey = new string('k', 32), Issuer = "", Audience = "" };

        var result = _validator.Validate(null, settings);

        Assert.True(result.Failed);
        Assert.Equal(2, result.Failures!.Count());
    }

    [Fact]
    public void AddInfrastructure_WithoutSigningKey_FailsWhenSettingsAreRead()
    {
        using var services = InfrastructureServices.Build(new Dictionary<string, string?> { ["Jwt:SigningKey"] = null });

        Assert.Throws<OptionsValidationException>(() => services.GetRequiredService<IOptions<JwtSettings>>().Value);
    }

    [Fact]
    public void AddInfrastructure_RegistersTokenServiceAndBindsKey()
    {
        using var services = InfrastructureServices.Build();

        Assert.IsType<JwtTokenService>(services.GetRequiredService<ITokenService>());
        Assert.Equal(
            InfrastructureServices.TestSigningKey,
            services.GetRequiredService<IOptions<JwtSettings>>().Value.SigningKey);
    }
}