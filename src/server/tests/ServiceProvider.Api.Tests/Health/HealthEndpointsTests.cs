using System.Net;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Health;

public sealed class HealthEndpointsTests
{
    [Fact]
    public async Task Live_returns_200_with_empty_body_even_when_database_is_down()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health/live", CancellationToken.None);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(string.Empty, await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Ready_when_database_is_down_returns_503_with_empty_body()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health/ready", CancellationToken.None);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(string.Empty, await response.Content.ReadAsStringAsync());
    }

    [RequiresDatabaseFact]
    public async Task Ready_with_migrated_database_returns_200()
    {
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString);
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health/ready", CancellationToken.None);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}