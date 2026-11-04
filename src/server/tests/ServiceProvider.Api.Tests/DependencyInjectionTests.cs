using Microsoft.AspNetCore.Mvc.Testing;

using ServiceProvider.Api.Tests.TestSupport;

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

    [Fact]
    public async Task Hsts_header_is_not_sent_in_development()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient(HttpsClient);

        using var response = await client.GetAsync("/health/live", CancellationToken.None);

        Assert.False(response.Headers.Contains("Strict-Transport-Security"));
    }
}