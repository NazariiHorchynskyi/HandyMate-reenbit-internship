using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

public sealed class StatusControllerTests
{
    [Fact]
    public async Task Status_when_database_is_down_returns_problem_with_stable_code_only()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/status", CancellationToken.None);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(body);
        var properties = json.RootElement.EnumerateObject().Select(property => property.Name).Order().ToArray();
        Assert.Equal(["code", "status", "title", "type"], properties);
        Assert.Equal(ErrorCodes.Unexpected, json.RootElement.GetProperty("code").GetString());
        Assert.DoesNotContain("SqlClient", body, StringComparison.Ordinal);
        Assert.DoesNotContain(" at ", body, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Status_with_migrated_database_returns_version_environment_and_last_migration()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/status", CancellationToken.None);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(body);
        Assert.False(string.IsNullOrEmpty(json.RootElement.GetProperty("version").GetString()));
        Assert.Equal("Production", json.RootElement.GetProperty("environment").GetString());
        Assert.Equal(JsonValueKind.String, json.RootElement.GetProperty("lastMigration").ValueKind);
    }
}