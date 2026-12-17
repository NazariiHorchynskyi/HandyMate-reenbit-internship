using System.Net;
using System.Net.Http.Headers;

using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;

namespace ServiceProvider.Api.Tests;

public sealed class DependencyInjectionTests
{
    // The default HSTS exclusion list contains localhost, so the requests go to a real-looking host name.
    private static readonly WebApplicationFactoryClientOptions HttpsClient = new()
    {
        BaseAddress = new Uri("https://api.example.com"),
        AllowAutoRedirect = false,
    };

    [Theory]
    [InlineData("Production", "max-age=31536000")]
    [InlineData("Staging", "max-age=300")]
    public async Task Hsts_header_is_sent_outside_development_with_environment_specific_max_age(string environment, string expected)
    {
        using var factory = new ApiFactory(environment);
        using var client = factory.CreateClient(HttpsClient);

        using var response = await client.GetAsync("/health/live", CancellationToken.None);

        Assert.True(response.Headers.TryGetValues("Strict-Transport-Security", out var values));
        Assert.Equal(expected, Assert.Single(values));
    }

    [Theory]
    [InlineData("Development", HttpStatusCode.OK)]
    [InlineData("Production", HttpStatusCode.NotFound)]
    public async Task Swagger_ui_and_openapi_document_are_served_only_in_development(string environment, HttpStatusCode expected)
    {
        using var factory = new ApiFactory(environment);
        using var client = factory.CreateClient();
        // Signed in: without a token an unknown path returns 401 (fallback policy), which would hide the 404.
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var ui = await client.GetAsync("/swagger/index.html", CancellationToken.None);
        using var document = await client.GetAsync("/openapi/v1.json", CancellationToken.None);

        Assert.Equal(expected, ui.StatusCode);
        Assert.Equal(expected, document.StatusCode);
    }

    [Fact]
    public async Task Swagger_ui_and_openapi_document_need_no_token_in_development()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        using var ui = await client.GetAsync("/swagger/index.html", CancellationToken.None);
        using var document = await client.GetAsync("/openapi/v1.json", CancellationToken.None);

        Assert.Equal(HttpStatusCode.OK, ui.StatusCode);
        Assert.Equal(HttpStatusCode.OK, document.StatusCode);
    }

    [Fact]
    public async Task Hsts_header_is_not_sent_in_development()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient(HttpsClient);

        using var response = await client.GetAsync("/health/live", CancellationToken.None);

        Assert.False(response.Headers.Contains("Strict-Transport-Security"));
    }
}