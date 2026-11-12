using System.Web;

using Microsoft.Extensions.Options;

using ServiceProvider.Infrastructure.Client;

namespace ServiceProvider.Infrastructure.Tests.Client;

public sealed class ClientLinkBuilderTests
{
    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");

    [Theory]
    [InlineData("https://app.example.com")]
    [InlineData("https://app.example.com/")]
    public void EmailConfirmationLink_StartsWithTheBaseUrlAndTheVerifyEmailPath(string baseUrl)
    {
        var link = Build(baseUrl).EmailConfirmationLink(UserId, "token");

        Assert.Equal($"https://app.example.com/verify-email?userId={UserId}&token=token", link.AbsoluteUri);
    }

    [Fact]
    public void EmailConfirmationLink_KeepsAPathInTheBaseUrl()
    {
        var link = Build("https://example.com/client/").EmailConfirmationLink(UserId, "token");

        Assert.StartsWith("https://example.com/client/verify-email?", link.AbsoluteUri, StringComparison.Ordinal);
    }

    [Fact]
    public void EmailConfirmationLink_EscapesTheToken_SoTheClientReadsTheSameValue()
    {
        // Identity tokens are Base64: '+', '/' and '=' would be changed or lost in a query string.
        const string token = "CfDJ8+abc/def==&x=1 y";

        var link = Build("https://app.example.com").EmailConfirmationLink(UserId, token);

        var query = HttpUtility.ParseQueryString(link.Query);
        Assert.Equal(token, query["token"]);
        Assert.Equal(UserId.ToString(), query["userId"]);
        Assert.DoesNotContain("+", link.Query, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("https://app.example.com")]
    [InlineData("https://app.example.com/")]
    public void PasswordResetLink_StartsWithTheBaseUrlAndTheResetPasswordPath(string baseUrl)
    {
        var link = Build(baseUrl).PasswordResetLink(UserId, "token");

        Assert.Equal($"https://app.example.com/reset-password?userId={UserId}&token=token", link.AbsoluteUri);
    }

    [Fact]
    public void PasswordResetLink_EscapesTheToken_SoTheClientReadsTheSameValue()
    {
        const string token = "CfDJ8+abc/def==&x=1 y";

        var link = Build("https://app.example.com").PasswordResetLink(UserId, token);

        var query = HttpUtility.ParseQueryString(link.Query);
        Assert.Equal(token, query["token"]);
        Assert.Equal(UserId.ToString(), query["userId"]);
        Assert.DoesNotContain("+", link.Query, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("https://app.example.com", "https://app.example.com/reset-password")]
    [InlineData("https://app.example.com/", "https://app.example.com/reset-password")]
    [InlineData("https://example.com/client/", "https://example.com/client/reset-password")]
    public void ForgotPasswordLink_IsTheResetPasswordPageWithNoQuery(string baseUrl, string expected)
    {
        var link = Build(baseUrl).ForgotPasswordLink();

        Assert.Equal(expected, link.AbsoluteUri);
        Assert.Empty(link.Query);
    }

    private static ClientLinkBuilder Build(string baseUrl) =>
        new(Options.Create(new ClientOptions { BaseUrl = baseUrl }));
}