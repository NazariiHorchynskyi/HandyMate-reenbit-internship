using ServiceProvider.Infrastructure.Client;

namespace ServiceProvider.Infrastructure.Tests.Client;

public sealed class ClientOptionsValidatorTests
{
    [Theory]
    [InlineData("https://app.example.com")]
    [InlineData("https://app.example.com/")]
    [InlineData("https://staging.example.com/client")]
    [InlineData("http://localhost:4200")]
    [InlineData("http://127.0.0.1:4200")]
    public void Validate_UsableAddress_Succeeds(string baseUrl)
    {
        Assert.True(Validate(baseUrl).Succeeded);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Validate_NotSet_FailsAndNamesTheKey(string baseUrl)
    {
        var result = Validate(baseUrl);

        Assert.False(result.Succeeded);
        Assert.Contains("Client__BaseUrl is not set", result.FailureMessage, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("app.example.com")]
    [InlineData("/verify-email")]
    [InlineData("ftp://app.example.com")]
    [InlineData("https://app.example.com?x=1")]
    [InlineData("https://app.example.com/#top")]
    [InlineData("https://user:secret@app.example.com")]
    public void Validate_UnusableAddress_Fails(string baseUrl)
    {
        Assert.False(Validate(baseUrl).Succeeded);
    }

    [Fact]
    public void Validate_PlainHttpOutsideLocalhost_FailsBecauseLinksCarryASecret()
    {
        var result = Validate("http://app.example.com");

        Assert.False(result.Succeeded);
        Assert.Contains("https", result.FailureMessage, StringComparison.Ordinal);
    }

    private static Microsoft.Extensions.Options.ValidateOptionsResult Validate(string baseUrl) =>
        new ClientOptionsValidator().Validate(name: null, new ClientOptions { BaseUrl = baseUrl });
}